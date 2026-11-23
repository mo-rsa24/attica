from datetime import timedelta

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from events.models import Event
from users.models import CustomUser

from .models import Booking, MarketplaceResource


class CompleteOnlyOnceStartedTests(TestCase):
    def setUp(self):
        self.organizer = CustomUser.objects.create_user(username="finish_organizer", password="pw12345!")
        self.provider = CustomUser.objects.create_user(username="finish_provider", password="pw12345!")
        self.other = CustomUser.objects.create_user(username="finish_other", password="pw12345!")
        self.event = Event.objects.create(
            user=self.organizer,
            organizer=self.organizer,
            name="Finish Event",
            date=timezone.localdate() + timedelta(days=29),
            status="published",
            is_draft=False,
        )
        self.resource = MarketplaceResource.objects.create(
            owner=self.provider,
            resource_type=MarketplaceResource.ResourceType.VENDOR,
            display_name="Finish Vendor",
            timezone="UTC",
            city="Johannesburg",
            is_active=True,
        )
        self.client = APIClient()
        self.client.force_authenticate(self.provider)

    def _booking(self, starts_in, status=Booking.Status.CONFIRMED):
        start_at = timezone.now() + starts_in
        return Booking.objects.create(
            event=self.event,
            organizer=self.organizer,
            resource=self.resource,
            start_at=start_at,
            end_at=start_at + timedelta(hours=4),
            status=status,
            source=Booking.Source.REQUEST,
        )

    def _complete(self, booking):
        return self.client.post(f"/api/scheduling/bookings/{booking.id}/complete/", {}, format="json")

    def test_confirmed_booking_cannot_complete_before_it_starts(self):
        booking = self._booking(timedelta(days=29))

        response = self._complete(booking)

        self.assertEqual(response.status_code, 400)
        self.assertIn("started", response.data["detail"])
        booking.refresh_from_db()
        self.assertEqual(booking.status, Booking.Status.CONFIRMED)

    def test_in_progress_booking_cannot_complete_before_it_starts(self):
        booking = self._booking(timedelta(minutes=5), status=Booking.Status.IN_PROGRESS)

        response = self._complete(booking)

        self.assertEqual(response.status_code, 400)
        booking.refresh_from_db()
        self.assertEqual(booking.status, Booking.Status.IN_PROGRESS)

    def test_booking_that_has_started_can_complete(self):
        booking = self._booking(timedelta(minutes=-1))

        response = self._complete(booking)

        self.assertEqual(response.status_code, 200)
        booking.refresh_from_db()
        self.assertEqual(booking.status, Booking.Status.COMPLETED)

    def test_booking_that_has_ended_can_complete(self):
        booking = self._booking(timedelta(days=-2))

        self.assertEqual(self._complete(booking).status_code, 200)

    def test_another_user_cannot_complete_a_started_booking(self):
        booking = self._booking(timedelta(minutes=-1))
        self.client.force_authenticate(self.other)

        response = self._complete(booking)

        self.assertEqual(response.status_code, 403)
        booking.refresh_from_db()
        self.assertEqual(booking.status, Booking.Status.CONFIRMED)
