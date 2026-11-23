from datetime import timedelta

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from events.models import Event
from locations.models import VenueBooking
from scheduling.models import Booking, MarketplaceResource
from tickets.models import Ticket
from users.models import CustomUser


class DeleteKeepsRecordsTests(TestCase):
    def setUp(self):
        self.organizer = CustomUser.objects.create_user(username="delete_organizer", password="pw12345!")
        self.provider = CustomUser.objects.create_user(username="delete_provider", password="pw12345!")
        self.other = CustomUser.objects.create_user(username="delete_other", password="pw12345!")
        self.event = Event.objects.create(
            user=self.organizer,
            organizer=self.organizer,
            name="Delete Event",
            date=timezone.localdate() + timedelta(days=30),
            status="published",
            is_draft=False,
        )
        self.resource = MarketplaceResource.objects.create(
            owner=self.provider,
            resource_type=MarketplaceResource.ResourceType.VENDOR,
            display_name="Delete Vendor",
            timezone="UTC",
            city="Johannesburg",
            is_active=True,
        )
        self.url = f"/api/events/events/{self.event.id}/"
        self.client = APIClient()
        self.client.force_authenticate(self.organizer)

    def _booking(self, status):
        start_at = timezone.now() + timedelta(days=30)
        return Booking.objects.create(
            event=self.event,
            organizer=self.organizer,
            resource=self.resource,
            start_at=start_at,
            end_at=start_at + timedelta(hours=4),
            status=status,
            source=Booking.Source.REQUEST,
        )

    def _assert_refused(self, *kept):
        response = self.client.delete(self.url)

        self.assertEqual(response.status_code, 409)
        self.assertIn("cannot be deleted", response.data["detail"])
        self.assertTrue(Event.objects.filter(id=self.event.id).exists())
        for row in kept:
            self.assertTrue(type(row).objects.filter(pk=row.pk).exists())

    def test_event_with_a_paid_ticket_is_kept(self):
        ticket = Ticket.objects.create(event=self.event, buyer=self.other, quantity=2, payment_status="paid")
        self._assert_refused(ticket)

    def test_event_with_a_reserved_ticket_is_kept(self):
        ticket = Ticket.objects.create(event=self.event, buyer=self.other, quantity=1)
        self._assert_refused(ticket)

    def test_event_with_a_confirmed_booking_is_kept(self):
        self._assert_refused(self._booking(Booking.Status.CONFIRMED))

    def test_event_with_a_cancelled_booking_keeps_its_history(self):
        self._assert_refused(self._booking(Booking.Status.CANCELLED))

    def test_event_with_an_older_venue_booking_is_kept(self):
        booking = VenueBooking.objects.create(
            user=self.organizer,
            event=self.event,
            start_date=self.event.date,
            end_date=self.event.date,
        )
        self._assert_refused(booking)

    def test_refusal_names_what_the_event_holds(self):
        Ticket.objects.create(event=self.event, buyer=self.other, quantity=2)
        self._booking(Booking.Status.CONFIRMED)

        response = self.client.delete(self.url)

        self.assertEqual(response.data["tickets"], 1)
        self.assertEqual(response.data["bookings"], 1)

    def test_event_with_nothing_attached_can_be_deleted(self):
        response = self.client.delete(self.url)

        self.assertEqual(response.status_code, 204)
        self.assertFalse(Event.objects.filter(id=self.event.id).exists())

    def test_another_organizer_cannot_delete_the_event(self):
        self.client.force_authenticate(self.other)

        response = self.client.delete(self.url)

        self.assertEqual(response.status_code, 404)
        self.assertTrue(Event.objects.filter(id=self.event.id).exists())
