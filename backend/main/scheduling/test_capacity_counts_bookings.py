from datetime import timedelta

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from events.models import Event, EventDraft
from events.publishable import publishable_steps
from users.models import CustomUser

from .models import AvailabilitySlot, Booking, BookingRequest, MarketplaceResource, ResourcePolicy
from .services import cancel_booking, search_availability


class CapacityCountsBookingsTests(TestCase):
    """A booking uses 1 unit of a slot's capacity, however many guests the event expects."""

    def setUp(self):
        self.client = APIClient()
        self.first = CustomUser.objects.create_user(username="capacity_first", password="pw12345!")
        self.second = CustomUser.objects.create_user(username="capacity_second", password="pw12345!")
        self.provider = CustomUser.objects.create_user(username="capacity_provider", password="pw12345!")
        self.first_draft = self._draft(self.first, "First Event")
        self.second_draft = self._draft(self.second, "Second Event")
        self.resource = MarketplaceResource.objects.create(
            owner=self.provider,
            resource_type=MarketplaceResource.ResourceType.VENUE,
            display_name="Capacity Venue",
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
            cancellation_window_hours=0,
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

    @staticmethod
    def _draft(organizer, name):
        return EventDraft.objects.create(
            organizer=organizer,
            current_step="step3",
            data={"steps": publishable_steps(name=name)},
        )

    def _accepted(self, organizer, draft, guests=200):
        self.client.force_authenticate(organizer)
        created = self.client.post(
            "/api/scheduling/requests/create/",
            {
                "event_draft_id": draft.id,
                "resource_id": self.resource.id,
                "start_at": self.start_at.isoformat(),
                "end_at": self.end_at.isoformat(),
                "attendee_count": guests,
            },
            format="json",
        )
        self.assertEqual(created.status_code, 201, created.data)
        self.client.force_authenticate(self.provider)
        approved = self.client.post(f"/api/scheduling/requests/{created.data['id']}/approve/", {}, format="json")
        self.assertEqual(approved.status_code, 200, approved.data)
        return BookingRequest.objects.get(id=created.data["id"])

    def _hold(self, organizer, draft, booking_request):
        self.client.force_authenticate(organizer)
        return self.client.post(
            "/api/scheduling/checkout-sessions/start/",
            {"event_draft_id": draft.id, "request_ids": [booking_request.id]},
            format="json",
        )

    def _reserved(self):
        self.slot.refresh_from_db()
        return self.slot.capacity_reserved

    def test_200_guests_hold_a_slot_of_capacity_one(self):
        booking_request = self._accepted(self.first, self.first_draft)

        response = self._hold(self.first, self.first_draft, booking_request)

        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(self._reserved(), 1)

    def test_publishing_books_200_guests_for_one_unit(self):
        booking_request = self._accepted(self.first, self.first_draft)
        self.assertEqual(self._hold(self.first, self.first_draft, booking_request).status_code, 201)

        published = self.client.post(f"/api/events/event-drafts/{self.first_draft.id}/publish/", format="json")

        self.assertEqual(published.status_code, 200, published.data)
        booking = Booking.objects.get(source_request=booking_request)
        self.assertEqual(booking.status, Booking.Status.CONFIRMED)
        self.assertEqual(booking.attendee_count, 200)
        self.assertEqual(booking.event_id, published.data["published_event_id"])
        self.assertEqual(self._reserved(), 1)
        self.client.force_authenticate(self.provider)
        listed = self.client.get("/api/scheduling/bookings/", {"role": "provider"})
        rows = listed.data["results"] if isinstance(listed.data, dict) else listed.data
        self.assertEqual(rows[0]["event_name"], "First Event")

    def test_a_second_organizer_cannot_hold_a_full_slot(self):
        held = self._accepted(self.first, self.first_draft)
        self.assertEqual(self._hold(self.first, self.first_draft, held).status_code, 201)
        waiting = self._accepted(self.second, self.second_draft, guests=5)

        response = self._hold(self.second, self.second_draft, waiting)

        self.assertEqual(response.status_code, 409, response.data)
        self.assertEqual(self._reserved(), 1)

    def test_letting_go_frees_the_slot_for_the_next_organizer(self):
        held = self._accepted(self.first, self.first_draft)
        session_id = self._hold(self.first, self.first_draft, held).data["id"]
        waiting = self._accepted(self.second, self.second_draft, guests=5)

        self.client.force_authenticate(self.first)
        released = self.client.post(f"/api/scheduling/checkout-sessions/{session_id}/release/", {}, format="json")

        self.assertEqual(released.status_code, 200, released.data)
        self.assertEqual(self._reserved(), 0)
        self.assertEqual(self._hold(self.second, self.second_draft, waiting).status_code, 201)
        self.assertEqual(self._reserved(), 1)

    def test_a_slot_of_capacity_two_takes_two_large_events(self):
        AvailabilitySlot.objects.filter(id=self.slot.id).update(capacity_total=2)
        first = self._accepted(self.first, self.first_draft, guests=300)
        second = self._accepted(self.second, self.second_draft, guests=400)

        self.assertEqual(self._hold(self.first, self.first_draft, first).status_code, 201)
        self.assertEqual(self._hold(self.second, self.second_draft, second).status_code, 201)

        self.assertEqual(self._reserved(), 2)

    def test_search_offers_a_free_slot_to_a_large_event(self):
        results = search_availability(
            start_at=self.start_at - timedelta(hours=1),
            end_at=self.end_at + timedelta(hours=1),
            attendee_count=200,
        )

        found = [item for item in results if item["resource_id"] == self.resource.id]
        self.assertEqual(len(found), 1)
        self.assertEqual(found[0]["windows"][0]["capacity_remaining"], 1)

    def test_cancelling_a_booking_frees_one_unit(self):
        booking_request = self._accepted(self.first, self.first_draft)
        self._hold(self.first, self.first_draft, booking_request)
        self.client.post(f"/api/events/event-drafts/{self.first_draft.id}/publish/", format="json")
        booking = Booking.objects.get(source_request=booking_request)

        cancel_booking(actor=self.first, booking=booking, reason="Plans changed")

        self.assertEqual(self._reserved(), 0)

    def test_cancelling_a_booking_that_reserved_nothing_leaves_the_slot_at_zero(self):
        event = Event.objects.create(
            user=self.first, organizer=self.first, name="Old Event", date=self.start_at.date(), status="published",
        )
        booking = Booking.objects.create(
            event=event,
            organizer=self.first,
            resource=self.resource,
            start_at=self.start_at,
            end_at=self.end_at,
            attendee_count=200,
            status=Booking.Status.CONFIRMED,
        )

        cancelled = cancel_booking(actor=self.first, booking=booking, reason="Old booking")

        self.assertEqual(cancelled[0].status if isinstance(cancelled, tuple) else cancelled.status, Booking.Status.CANCELLED)
        self.assertEqual(self._reserved(), 0)
