from datetime import timedelta

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from events.models import Event
from tickets.models import Ticket
from users.models import CustomUser

TICKETS_URL = "/api/tickets/tickets/"


class TicketTruthTests(TestCase):
    def setUp(self):
        self.organizer = CustomUser.objects.create_user(username="ticket_organizer", password="pw12345!")
        self.buyer = CustomUser.objects.create_user(username="ticket_buyer", password="pw12345!")
        self.other = CustomUser.objects.create_user(username="ticket_other", password="pw12345!")
        self.event = self._make_event("Published Event", status="published", is_draft=False)
        self.draft_event = self._make_event("Draft Event", status="draft", is_draft=True)
        self.client = APIClient()
        self.client.force_authenticate(self.buyer)

    def _make_event(self, name, *, status, is_draft):
        return Event.objects.create(
            user=self.organizer,
            organizer=self.organizer,
            name=name,
            date=timezone.now().date() + timedelta(days=30),
            status=status,
            is_draft=is_draft,
            max_tickets_per_buyer=10,
        )

    def test_reserving_needs_no_buyer_id_and_uses_the_logged_in_user(self):
        response = self.client.post(TICKETS_URL, {"event": self.event.id, "quantity": 2}, format="json")

        self.assertEqual(response.status_code, 201)
        ticket = Ticket.objects.get(id=response.data["id"])
        self.assertEqual(ticket.buyer, self.buyer)
        self.assertEqual(ticket.payment_status, "reserved")

    def test_buyer_id_in_the_body_cannot_reserve_for_someone_else(self):
        response = self.client.post(
            TICKETS_URL,
            {"event": self.event.id, "buyer": self.other.id, "quantity": 1},
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(Ticket.objects.get(id=response.data["id"]).buyer, self.buyer)

    def test_cannot_create_a_paid_ticket(self):
        response = self.client.post(
            TICKETS_URL,
            {"event": self.event.id, "quantity": 1, "payment_status": "paid"},
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(Ticket.objects.get(id=response.data["id"]).payment_status, "reserved")

    def test_cannot_mark_own_ticket_paid(self):
        ticket = Ticket.objects.create(event=self.event, buyer=self.buyer, quantity=1)

        self.client.patch(f"{TICKETS_URL}{ticket.id}/", {"payment_status": "paid"}, format="json")

        ticket.refresh_from_db()
        self.assertEqual(ticket.payment_status, "reserved")

    def test_cannot_move_ticket_to_another_account(self):
        ticket = Ticket.objects.create(event=self.event, buyer=self.buyer, quantity=1)

        self.client.patch(f"{TICKETS_URL}{ticket.id}/", {"buyer": self.other.id}, format="json")

        ticket.refresh_from_db()
        self.assertEqual(ticket.buyer, self.buyer)

    def test_draft_event_is_refused(self):
        response = self.client.post(TICKETS_URL, {"event": self.draft_event.id, "quantity": 1}, format="json")

        self.assertEqual(response.status_code, 400)
        self.assertFalse(Ticket.objects.filter(event=self.draft_event).exists())

    def test_cannot_move_a_reserved_ticket_to_a_draft_event(self):
        ticket = Ticket.objects.create(event=self.event, buyer=self.buyer, quantity=1)

        response = self.client.patch(f"{TICKETS_URL}{ticket.id}/", {"event": self.draft_event.id}, format="json")

        self.assertEqual(response.status_code, 400)
        ticket.refresh_from_db()
        self.assertEqual(ticket.event, self.event)

    def test_buyer_limit_allows_exactly_the_limit(self):
        response = self.client.post(TICKETS_URL, {"event": self.event.id, "quantity": 10}, format="json")

        self.assertEqual(response.status_code, 201)

    def test_buyer_limit_refuses_one_request_over_it(self):
        response = self.client.post(TICKETS_URL, {"event": self.event.id, "quantity": 11}, format="json")

        self.assertEqual(response.status_code, 400)

    def test_buyer_limit_counts_tickets_already_held(self):
        Ticket.objects.create(event=self.event, buyer=self.buyer, quantity=8)

        response = self.client.post(TICKETS_URL, {"event": self.event.id, "quantity": 3}, format="json")

        self.assertEqual(response.status_code, 400)

    def test_raising_quantity_cannot_pass_the_limit(self):
        ticket = Ticket.objects.create(event=self.event, buyer=self.buyer, quantity=2)

        response = self.client.patch(f"{TICKETS_URL}{ticket.id}/", {"quantity": 11}, format="json")

        self.assertEqual(response.status_code, 400)
        ticket.refresh_from_db()
        self.assertEqual(ticket.quantity, 2)

    def test_paid_ticket_cannot_change_quantity(self):
        ticket = Ticket.objects.create(event=self.event, buyer=self.buyer, quantity=1, payment_status="paid")

        response = self.client.patch(f"{TICKETS_URL}{ticket.id}/", {"quantity": 5}, format="json")

        self.assertEqual(response.status_code, 400)
        ticket.refresh_from_db()
        self.assertEqual(ticket.quantity, 1)

    def test_logged_out_list_returns_401(self):
        response = APIClient().get(TICKETS_URL)

        self.assertEqual(response.status_code, 401)

    def test_logged_out_create_returns_401(self):
        response = APIClient().post(TICKETS_URL, {"event": self.event.id, "quantity": 1}, format="json")

        self.assertEqual(response.status_code, 401)

    def test_buyer_cannot_delete_a_paid_ticket(self):
        ticket = Ticket.objects.create(event=self.event, buyer=self.buyer, quantity=1, payment_status="paid")

        response = self.client.delete(f"{TICKETS_URL}{ticket.id}/")

        self.assertEqual(response.status_code, 409)
        self.assertIn("paid", response.data["detail"])
        self.assertTrue(Ticket.objects.filter(id=ticket.id).exists())

    def test_buyer_can_still_delete_a_reserved_ticket(self):
        ticket = Ticket.objects.create(event=self.event, buyer=self.buyer, quantity=1, payment_status="reserved")

        response = self.client.delete(f"{TICKETS_URL}{ticket.id}/")

        self.assertEqual(response.status_code, 204)
        self.assertFalse(Ticket.objects.filter(id=ticket.id).exists())

    def test_another_buyer_cannot_delete_someone_elses_ticket(self):
        ticket = Ticket.objects.create(event=self.event, buyer=self.other, quantity=1, payment_status="reserved")

        response = self.client.delete(f"{TICKETS_URL}{ticket.id}/")

        self.assertEqual(response.status_code, 404)
        self.assertTrue(Ticket.objects.filter(id=ticket.id).exists())

    def test_a_ticket_for_quantity_zero_is_refused(self):
        response = self.client.post(TICKETS_URL, {"event": self.event.id, "quantity": 0}, format="json")

        self.assertEqual(response.status_code, 400)
        self.assertIn("quantity", response.data)
        self.assertFalse(Ticket.objects.filter(buyer=self.buyer).exists())

    def test_a_reserved_ticket_cannot_drop_to_quantity_zero(self):
        ticket = Ticket.objects.create(event=self.event, buyer=self.buyer, quantity=2, payment_status="reserved")

        response = self.client.patch(f"{TICKETS_URL}{ticket.id}/", {"quantity": 0}, format="json")

        self.assertEqual(response.status_code, 400)
        ticket.refresh_from_db()
        self.assertEqual(ticket.quantity, 2)

    def test_a_ticket_for_quantity_one_still_works(self):
        response = self.client.post(TICKETS_URL, {"event": self.event.id, "quantity": 1}, format="json")

        self.assertEqual(response.status_code, 201)
