from datetime import timedelta

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from events.models import Event, EventDraft
from events.publishable import publishable_steps
from users.models import CustomUser

from .models import (
    AvailabilitySlot,
    Booking,
    BookingRequest,
    CheckoutSession,
    MarketplaceResource,
    ResourcePolicy,
)
from .services import search_availability


class LapsedHoldsFreeTheirSlotTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.organizer = CustomUser.objects.create_user(username="lapse_organizer", password="pw12345!")
        self.rival = CustomUser.objects.create_user(username="lapse_rival", password="pw12345!")
        self.provider = CustomUser.objects.create_user(username="lapse_provider", password="pw12345!")
        self.draft = self._make_draft(self.organizer, "Lapsed Hold Event")
        self.resource = MarketplaceResource.objects.create(
            owner=self.provider,
            resource_type=MarketplaceResource.ResourceType.VENDOR,
            display_name="Lapse Vendor",
            timezone="UTC",
            city="Johannesburg",
            is_active=True,
        )
        ResourcePolicy.objects.update_or_create(
            resource=self.resource,
            defaults={
                "booking_mode": ResourcePolicy.BookingMode.APPROVAL_REQUIRED,
                "min_notice_hours": 0,
                "max_horizon_days": 365,
                "requires_deposit": False,
                "deposit_type": ResourcePolicy.DepositType.FIXED_AMOUNT,
                "deposit_value": "0.00",
                "checkout_hold_minutes": 30,
                "publish_requires_mock_deposit": False,
            },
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
    def _make_draft(organizer, name):
        return EventDraft.objects.create(
            organizer=organizer,
            current_step="step3",
            data={"steps": publishable_steps(name=name)},
        )

    def _accepted_request(self, organizer, draft):
        self.client.force_authenticate(organizer)
        created = self.client.post(
            "/api/scheduling/requests/create/",
            {
                "event_draft_id": draft.id,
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
        self.client.force_authenticate(organizer)
        return BookingRequest.objects.get(id=created.data["id"])

    def _hold(self, draft, booking_request):
        return self.client.post(
            "/api/scheduling/checkout-sessions/start/",
            {"event_draft_id": draft.id, "request_ids": [booking_request.id]},
            format="json",
        )

    def _held_request(self, *, lapsed=True):
        booking_request = self._accepted_request(self.organizer, self.draft)
        self.assertEqual(self._hold(self.draft, booking_request).status_code, 201)
        booking_request.refresh_from_db()
        self.slot.refresh_from_db()
        self.assertEqual(self.slot.capacity_reserved, 1)
        if lapsed:
            past = timezone.now() - timedelta(minutes=1)
            CheckoutSession.objects.filter(id=booking_request.checkout_session_id).update(hold_expires_at=past)
            BookingRequest.objects.filter(id=booking_request.id).update(draft_hold_expires_at=past)
        return booking_request

    def _assert_released(self, booking_request):
        session = CheckoutSession.objects.get(id=booking_request.checkout_session_id)
        self.assertEqual(session.status, CheckoutSession.Status.EXPIRED)
        self.assertFalse(Booking.objects.filter(source_request=booking_request).exists())

    def test_publish_releases_a_lapsed_hold(self):
        booking_request = self._held_request()

        response = self.client.post(f"/api/events/event-drafts/{self.draft.id}/publish/", format="json")

        self.assertEqual(response.status_code, 200)
        self._assert_released(booking_request)
        self.slot.refresh_from_db()
        self.assertEqual(self.slot.capacity_reserved, 0)

    def test_search_offers_the_slot_again(self):
        booking_request = self._held_request()

        results = search_availability(start_at=self.start_at, end_at=self.end_at, limit=10)

        self._assert_released(booking_request)
        windows = [window for item in results if item["resource_id"] == self.resource.id for window in item["windows"]]
        self.assertEqual([window["capacity_remaining"] for window in windows], [1])

    def test_provider_slot_list_shows_the_capacity_again(self):
        booking_request = self._held_request()
        self.client.force_authenticate(self.provider)

        response = self.client.get("/api/scheduling/availability-slots/")

        self.assertEqual(response.status_code, 200)
        rows = response.data["results"] if isinstance(response.data, dict) else response.data
        self.assertEqual([row["capacity_remaining"] for row in rows if row["id"] == self.slot.id], [1])
        self._assert_released(booking_request)

    def test_rival_can_hold_the_slot_after_a_lapse(self):
        booking_request = self._held_request()
        rival_draft = self._make_draft(self.rival, "Rival Event")
        rival_request = self._accepted_request(self.rival, rival_draft)

        response = self._hold(rival_draft, rival_request)

        self.assertEqual(response.status_code, 201)
        self._assert_released(booking_request)
        self.slot.refresh_from_db()
        self.assertEqual(self.slot.capacity_reserved, 1)

    def test_rival_can_book_directly_after_a_lapse(self):
        booking_request = self._held_request()
        rival_event = Event.objects.create(
            user=self.rival,
            organizer=self.rival,
            name="Rival Direct Event",
            date=self.start_at.date(),
        )
        ResourcePolicy.objects.filter(resource=self.resource).update(
            booking_mode=ResourcePolicy.BookingMode.INSTANT,
        )
        self.client.force_authenticate(self.rival)

        response = self.client.post(
            "/api/scheduling/bookings/create/",
            {
                "event_id": rival_event.id,
                "resource_id": self.resource.id,
                "start_at": self.start_at.isoformat(),
                "end_at": self.end_at.isoformat(),
                "attendee_count": 1,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self._assert_released(booking_request)
        self.slot.refresh_from_db()
        self.assertEqual(self.slot.capacity_reserved, 1)

    def test_a_live_hold_keeps_its_slot(self):
        booking_request = self._held_request(lapsed=False)

        search_availability(start_at=self.start_at, end_at=self.end_at, limit=10)

        session = CheckoutSession.objects.get(id=booking_request.checkout_session_id)
        self.assertEqual(session.status, CheckoutSession.Status.ACTIVE)
        self.slot.refresh_from_db()
        self.assertEqual(self.slot.capacity_reserved, 1)
