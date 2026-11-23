from datetime import timedelta

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from events.models import Event
from tickets.models import Ticket
from users.models import CustomUser

TICKETS_URL = "/api/tickets/tickets/"


class ReserveAndPrivacyTests(TestCase):
    def setUp(self):
        self.organizer = CustomUser.objects.create_user(username="reserve_organizer", password="pw12345!")
        self.buyer = CustomUser.objects.create_user(username="reserve_buyer", password="pw12345!")
        self.other = CustomUser.objects.create_user(username="reserve_other", password="pw12345!")
        self.event = self._event("Open Event", "public")
        Ticket.objects.create(event=self.event, buyer=self.buyer, quantity=2)
        Ticket.objects.create(event=self.event, buyer=self.other, quantity=3)
        self.client = APIClient()

    def _event(self, name, access_type):
        return Event.objects.create(
            user=self.organizer,
            organizer=self.organizer,
            name=name,
            date=timezone.now().date() + timedelta(days=30),
            start_date=timezone.now() + timedelta(days=30),
            venue="12 Main Road, Sandton, Gauteng",
            status="published",
            is_draft=False,
            access_type=access_type,
            max_tickets_per_buyer=10,
        )

    def _detail(self, user=None):
        self.client.force_authenticate(user)
        response = self.client.get(f"/api/events/events/{self.event.id}/")
        self.assertEqual(response.status_code, 200)
        return response.data

    def _keys_named_buyer(self, value):
        """Every `buyer` key at any depth. `max_tickets_per_buyer` is a limit, so it does not count."""
        if isinstance(value, dict):
            found = [key for key in value if key == "buyer"]
            return found + [key for item in value.values() for key in self._keys_named_buyer(item)]
        if isinstance(value, (list, tuple)):
            return [key for item in value for key in self._keys_named_buyer(item)]
        return []

    def test_the_event_api_returns_no_tickets_or_buyer_ids(self):
        for viewer in (None, self.buyer, self.organizer):
            data = self._detail(viewer)
            self.assertNotIn("tickets", data)
            self.assertEqual(self._keys_named_buyer(data), [])

    def test_a_visitor_sees_no_counts(self):
        data = self._detail()
        self.assertIsNone(data["reserved_ticket_count"])
        self.assertEqual(data["your_reserved_count"], 0)

    def test_a_buyer_sees_only_their_own_count(self):
        data = self._detail(self.buyer)
        self.assertIsNone(data["reserved_ticket_count"])
        self.assertEqual(data["your_reserved_count"], 2)

    def test_the_organizer_sees_the_reserved_count(self):
        self.assertEqual(self._detail(self.organizer)["reserved_ticket_count"], 5)

    def test_a_ticket_names_its_event(self):
        self.client.force_authenticate(self.buyer)

        response = self.client.get(TICKETS_URL)

        rows = response.data["results"] if isinstance(response.data, dict) else response.data
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["event_name"], "Open Event")
        self.assertEqual(rows[0]["event_date"], str(self.event.date))
        self.assertEqual(rows[0]["event_venue"], "12 Main Road, Sandton, Gauteng")
        self.assertTrue(rows[0]["event_start"])

    def test_an_invite_only_event_refuses_a_reservation(self):
        private = self._event("Private Event", "private")
        self.client.force_authenticate(self.buyer)

        response = self.client.post(TICKETS_URL, {"event": private.id, "quantity": 1}, format="json")

        self.assertEqual(response.status_code, 400)
        self.assertIn("event", response.data)
        self.assertFalse(Ticket.objects.filter(event=private).exists())

    def test_a_public_event_takes_a_reservation(self):
        self.client.force_authenticate(self.other)

        response = self.client.post(TICKETS_URL, {"event": self.event.id, "quantity": 1}, format="json")

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["payment_status"], "reserved")
