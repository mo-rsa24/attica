from datetime import timedelta

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from events.models import Event, EventDraft
from events.publishable import publishable_steps
from users.models import CustomUser

from .models import AvailabilitySlot, Booking, BookingRequest, MarketplaceResource, ResourcePolicy


class PublishKeepsAcceptedRequestsTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.organizer = CustomUser.objects.create_user(username="keep_organizer", password="pw12345!")
        self.provider = CustomUser.objects.create_user(username="keep_provider", password="pw12345!")
        self.draft = EventDraft.objects.create(
            organizer=self.organizer,
            current_step="step3",
            data={"steps": publishable_steps(name="Keep Requests Event")},
        )
        self.resource = MarketplaceResource.objects.create(
            owner=self.provider,
            resource_type=MarketplaceResource.ResourceType.VENDOR,
            display_name="Keep Vendor",
            timezone="UTC",
            city="Johannesburg",
            is_active=True,
        )
        self.start_at = timezone.now() + timedelta(days=14)
        self.end_at = self.start_at + timedelta(hours=4)
        self.slot = AvailabilitySlot.objects.create(
            resource=self.resource,
            start_at=self.start_at,
            end_at=self.end_at,
            capacity_total=1,
            capacity_reserved=0,
            is_bookable=True,
        )

    def _accepted_request(self, *, requires_deposit=False):
        ResourcePolicy.objects.update_or_create(
            resource=self.resource,
            defaults={
                "booking_mode": ResourcePolicy.BookingMode.APPROVAL_REQUIRED,
                "min_notice_hours": 0,
                "max_horizon_days": 365,
                "requires_deposit": requires_deposit,
                "deposit_type": ResourcePolicy.DepositType.FIXED_AMOUNT,
                "deposit_value": "100.00" if requires_deposit else "0.00",
                "checkout_hold_minutes": 30,
                "publish_requires_mock_deposit": requires_deposit,
            },
        )
        self.client.force_authenticate(self.organizer)
        created = self.client.post(
            "/api/scheduling/requests/create/",
            {
                "event_draft_id": self.draft.id,
                "resource_id": self.resource.id,
                "start_at": self.start_at.isoformat(),
                "end_at": self.end_at.isoformat(),
                "attendee_count": 1,
                "message": "Please confirm",
            },
            format="json",
        )
        self.assertEqual(created.status_code, 201)
        self.client.force_authenticate(self.provider)
        approved = self.client.post(
            f"/api/scheduling/requests/{created.data['id']}/approve/",
            {"provider_message": "Accepted"},
            format="json",
        )
        self.assertEqual(approved.status_code, 200)
        self.client.force_authenticate(self.organizer)
        return BookingRequest.objects.get(id=created.data["id"])

    def _publish(self):
        response = self.client.post(f"/api/events/event-drafts/{self.draft.id}/publish/", format="json")
        self.assertEqual(response.status_code, 200)
        return response

    def _hold(self, booking_request):
        return self.client.post(
            "/api/scheduling/checkout-sessions/start/",
            {"event_draft_id": self.draft.id, "request_ids": [booking_request.id]},
            format="json",
        )

    def test_request_accepted_without_a_hold_can_still_become_a_booking(self):
        booking_request = self._accepted_request()

        first_publish = self._publish()
        self.assertEqual(first_publish.data["booking_publish_summary"]["skipped_request_ids"], [booking_request.id])
        self.assertFalse(Booking.objects.filter(source_request=booking_request).exists())

        self.assertEqual(self._hold(booking_request).status_code, 201)
        second_publish = self._publish()

        self.assertEqual(second_publish.data["booking_publish_summary"]["finalized_request_ids"], [booking_request.id])
        booking = Booking.objects.get(source_request=booking_request)
        self.assertEqual(booking.status, Booking.Status.CONFIRMED)
        self.assertEqual(booking.event_id, first_publish.data["published_event_id"])
        self.assertEqual(Event.objects.filter(id=first_publish.data["published_event_id"]).count(), 1)
        self.slot.refresh_from_db()
        self.assertEqual(self.slot.capacity_reserved, 1)

    def test_retry_still_requires_the_deposit(self):
        booking_request = self._accepted_request(requires_deposit=True)
        self._publish()

        self.assertEqual(self._hold(booking_request).status_code, 201)
        retry_publish = self._publish()

        self.assertEqual(retry_publish.data["booking_publish_summary"]["finalized_request_ids"], [])
        self.assertFalse(Booking.objects.filter(source_request=booking_request).exists())
        self.slot.refresh_from_db()
        self.assertEqual(self.slot.capacity_reserved, 0)
