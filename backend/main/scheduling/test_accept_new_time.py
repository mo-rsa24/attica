from datetime import timedelta

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from events.models import Event, EventDraft
from events.publishable import publishable_steps
from users.models import CustomUser

from .models import AvailabilitySlot, Booking, BookingRequest, MarketplaceResource, ResourcePolicy


class AcceptNewTimeTests(TestCase):
    """The time an organizer accepts is the time that gets held and booked."""

    def setUp(self):
        self.client = APIClient()
        self.organizer = CustomUser.objects.create_user(username="counter_organizer", password="pw12345!")
        self.provider = CustomUser.objects.create_user(username="counter_provider", password="pw12345!")
        self.draft = EventDraft.objects.create(
            organizer=self.organizer,
            current_step="step3",
            data={"steps": publishable_steps(name="New Time Event")},
        )
        self.resource = MarketplaceResource.objects.create(
            owner=self.provider,
            resource_type=MarketplaceResource.ResourceType.VENUE,
            display_name="New Time Venue",
            timezone="UTC",
            city="Johannesburg",
            is_active=True,
        )
        ResourcePolicy.objects.create(
            resource=self.resource,
            booking_mode=ResourcePolicy.BookingMode.APPROVAL_REQUIRED,
            min_notice_hours=0,
            max_horizon_days=365,
            requires_deposit=False,
            checkout_hold_minutes=30,
        )
        self.asked_start = (timezone.now() + timedelta(days=14)).replace(microsecond=0)
        self.asked_end = self.asked_start + timedelta(hours=4)
        self.new_start = self.asked_start + timedelta(days=1)
        self.new_end = self.new_start + timedelta(hours=3)
        self.asked_slot = self._slot(self.asked_start, self.asked_end)
        self.new_slot = self._slot(self.new_start, self.new_end)

    def _slot(self, start_at, end_at):
        return AvailabilitySlot.objects.create(
            resource=self.resource,
            start_at=start_at,
            end_at=end_at,
            capacity_total=1,
            capacity_reserved=0,
            is_bookable=True,
        )

    def _countered(self, **link):
        self.client.force_authenticate(self.organizer)
        created = self.client.post(
            "/api/scheduling/requests/create/",
            {
                **link,
                "resource_id": self.resource.id,
                "start_at": self.asked_start.isoformat(),
                "end_at": self.asked_end.isoformat(),
                "attendee_count": 200,
            },
            format="json",
        )
        self.assertEqual(created.status_code, 201, created.data)
        self.client.force_authenticate(self.provider)
        countered = self.client.post(
            f"/api/scheduling/requests/{created.data['id']}/counter/",
            {
                "counter_start_at": self.new_start.isoformat(),
                "counter_end_at": self.new_end.isoformat(),
                "counter_rate": "6500.00",
            },
            format="json",
        )
        self.assertEqual(countered.status_code, 200, countered.data)
        self.client.force_authenticate(self.organizer)
        return created.data["id"]

    def _accept(self, request_id):
        response = self.client.post(f"/api/scheduling/requests/{request_id}/accept-counter/", {}, format="json")
        self.assertEqual(response.status_code, 200, response.data)

    def test_accepting_on_a_draft_makes_the_new_time_the_requested_time(self):
        request_id = self._countered(event_draft_id=self.draft.id)

        self._accept(request_id)

        booking_request = BookingRequest.objects.get(id=request_id)
        self.assertEqual(booking_request.status, BookingRequest.Status.APPROVED)
        self.assertEqual(booking_request.requested_start_at, self.new_start)
        self.assertEqual(booking_request.requested_end_at, self.new_end)

    def test_the_hold_takes_the_new_time_and_leaves_the_declined_time_free(self):
        request_id = self._countered(event_draft_id=self.draft.id)
        self._accept(request_id)

        held = self.client.post(
            "/api/scheduling/checkout-sessions/start/",
            {"event_draft_id": self.draft.id, "request_ids": [request_id]},
            format="json",
        )

        self.assertEqual(held.status_code, 201, held.data)
        self.new_slot.refresh_from_db()
        self.asked_slot.refresh_from_db()
        self.assertEqual(self.new_slot.capacity_reserved, 1)
        self.assertEqual(self.asked_slot.capacity_reserved, 0)

    def test_publishing_books_the_accepted_new_time(self):
        request_id = self._countered(event_draft_id=self.draft.id)
        self._accept(request_id)
        self.client.post(
            "/api/scheduling/checkout-sessions/start/",
            {"event_draft_id": self.draft.id, "request_ids": [request_id]},
            format="json",
        )

        published = self.client.post(f"/api/events/event-drafts/{self.draft.id}/publish/", format="json")

        self.assertEqual(published.status_code, 200, published.data)
        self.assertEqual(published.data["booking_publish_summary"]["finalized_request_ids"], [request_id])
        booking = Booking.objects.get(source_request_id=request_id)
        self.assertEqual(booking.start_at, self.new_start)
        self.assertEqual(booking.end_at, self.new_end)
        self.assertEqual(booking.attendee_count, 200)

    def test_accepting_on_a_published_event_records_the_agreed_time_on_the_request(self):
        event = Event.objects.create(
            user=self.organizer,
            organizer=self.organizer,
            name="Live Event",
            date=self.asked_start.date(),
            status="published",
        )
        request_id = self._countered(event_id=event.id)

        self._accept(request_id)

        booking_request = BookingRequest.objects.get(id=request_id)
        booking = Booking.objects.get(source_request_id=request_id)
        self.assertEqual(booking.start_at, self.new_start)
        self.assertEqual(booking_request.requested_start_at, self.new_start)
        self.assertEqual(booking_request.requested_end_at, self.new_end)
