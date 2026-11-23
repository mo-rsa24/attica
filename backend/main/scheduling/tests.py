import hashlib
import hmac
from decimal import Decimal
from datetime import date, datetime, time, timedelta, timezone as datetime_timezone
from urllib import error as urllib_error
from unittest.mock import patch

from django.core.cache import cache
from django.db import IntegrityError
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from events.models import Event, EventDraft
from events.publishable import publishable_steps
from notifications.models import Notification

from .models import (
    AvailabilityRule,
    AvailabilitySlot,
    BookingConflictIncident,
    Booking,
    BookingRequest,
    CheckoutSession,
    MarketplaceResource,
    OutboxDeadLetter,
    OutboxEvent,
    ResourcePolicy,
    WebhookTarget,
)
from .services import dispatch_outbox_events, expire_checkout_sessions, materialize_availability_slots, search_availability


class _DummyUrlOpenResponse:
    def __init__(self, status=200):
        self.status = status

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        return False


class SchedulingWorkflowTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.organizer = self._make_user("organizer_user", "organizer")
        self.organizer_two = self._make_user("organizer_two", "organizer")
        self.provider = self._make_user("provider_user", "vendor")

        self.event = Event.objects.create(
            user=self.organizer,
            organizer=self.organizer,
            name="Wedding Expo",
            date=timezone.now().date() + timedelta(days=45),
        )
        self.event_two = Event.objects.create(
            user=self.organizer_two,
            organizer=self.organizer_two,
            name="Private Gala",
            date=timezone.now().date() + timedelta(days=46),
        )

        self.resource = MarketplaceResource.objects.create(
            owner=self.provider,
            resource_type=MarketplaceResource.ResourceType.VENDOR,
            display_name="Premier Catering",
            timezone="UTC",
            city="Johannesburg",
            is_active=True,
        )

    @staticmethod
    def _make_user(username, user_type):
        from users.models import CustomUser

        return CustomUser.objects.create_user(
            username=username,
            password="test-pass-123",
            user_type=user_type,
            email=f"{username}@example.com",
        )

    def _time_window(self):
        start_at = timezone.now() + timedelta(days=14)
        end_at = start_at + timedelta(hours=4)
        return start_at, end_at

    def test_instant_booking_is_idempotent(self):
        ResourcePolicy.objects.create(
            resource=self.resource,
            booking_mode=ResourcePolicy.BookingMode.INSTANT,
            min_notice_hours=0,
            max_horizon_days=365,
        )

        start_at, end_at = self._time_window()
        payload = {
            "event_id": self.event.id,
            "resource_id": self.resource.id,
            "start_at": start_at.isoformat(),
            "end_at": end_at.isoformat(),
            "attendee_count": 1,
        }

        self.client.force_authenticate(self.organizer)
        response_one = self.client.post(
            "/api/scheduling/bookings/create/",
            payload,
            format="json",
            HTTP_IDEMPOTENCY_KEY="idem-booking-1",
        )
        self.assertEqual(response_one.status_code, 201)

        response_two = self.client.post(
            "/api/scheduling/bookings/create/",
            payload,
            format="json",
            HTTP_IDEMPOTENCY_KEY="idem-booking-1",
        )
        self.assertEqual(response_two.status_code, 200)
        self.assertEqual(response_one.data["id"], response_two.data["id"])
        self.assertEqual(Booking.objects.count(), 1)

    def test_request_approval_creates_booking(self):
        ResourcePolicy.objects.create(
            resource=self.resource,
            booking_mode=ResourcePolicy.BookingMode.APPROVAL_REQUIRED,
            min_notice_hours=0,
            max_horizon_days=365,
        )

        start_at, end_at = self._time_window()
        request_payload = {
            "event_id": self.event.id,
            "resource_id": self.resource.id,
            "start_at": start_at.isoformat(),
            "end_at": end_at.isoformat(),
            "attendee_count": 2,
            "message": "Need premium package",
        }

        self.client.force_authenticate(self.organizer)
        create_response = self.client.post(
            "/api/scheduling/requests/create/",
            request_payload,
            format="json",
            HTTP_IDEMPOTENCY_KEY="idem-request-1",
        )
        self.assertEqual(create_response.status_code, 201)
        request_id = create_response.data["id"]

        self.client.force_authenticate(self.provider)
        approve_response = self.client.post(
            f"/api/scheduling/requests/{request_id}/approve/",
            {"provider_message": "Approved"},
            format="json",
        )
        self.assertEqual(approve_response.status_code, 200)
        self.assertEqual(approve_response.data["request"]["status"], BookingRequest.Status.APPROVED)
        self.assertEqual(approve_response.data["booking"]["status"], Booking.Status.CONFIRMED)
        self.assertEqual(Booking.objects.count(), 1)

    def test_double_booking_same_resource_is_rejected(self):
        ResourcePolicy.objects.create(
            resource=self.resource,
            booking_mode=ResourcePolicy.BookingMode.INSTANT,
            min_notice_hours=0,
            max_horizon_days=365,
        )

        start_at, end_at = self._time_window()
        booking_payload = {
            "event_id": self.event.id,
            "resource_id": self.resource.id,
            "start_at": start_at.isoformat(),
            "end_at": end_at.isoformat(),
            "attendee_count": 1,
        }

        self.client.force_authenticate(self.organizer)
        first_response = self.client.post("/api/scheduling/bookings/create/", booking_payload, format="json")
        self.assertEqual(first_response.status_code, 201)

        self.client.force_authenticate(self.organizer_two)
        conflict_payload = {
            "event_id": self.event_two.id,
            "resource_id": self.resource.id,
            "start_at": start_at.isoformat(),
            "end_at": end_at.isoformat(),
            "attendee_count": 1,
        }
        conflict_response = self.client.post("/api/scheduling/bookings/create/", conflict_payload, format="json")
        self.assertEqual(conflict_response.status_code, 409)
        self.assertIn("already booked", str(conflict_response.data["detail"]).lower())

    def test_cancellation_window_blocks_non_admin_cancel(self):
        ResourcePolicy.objects.create(
            resource=self.resource,
            booking_mode=ResourcePolicy.BookingMode.INSTANT,
            min_notice_hours=0,
            max_horizon_days=365,
            cancellation_window_hours=24,
        )

        start_at = timezone.now() + timedelta(hours=2)
        end_at = start_at + timedelta(hours=3)
        booking_payload = {
            "event_id": self.event.id,
            "resource_id": self.resource.id,
            "start_at": start_at.isoformat(),
            "end_at": end_at.isoformat(),
            "attendee_count": 1,
        }

        self.client.force_authenticate(self.organizer)
        create_response = self.client.post("/api/scheduling/bookings/create/", booking_payload, format="json")
        self.assertEqual(create_response.status_code, 201)
        booking_id = create_response.data["id"]

        cancel_response = self.client.post(
            f"/api/scheduling/bookings/{booking_id}/cancel/",
            {"reason": "Need to cancel"},
            format="json",
        )
        self.assertEqual(cancel_response.status_code, 400)
        self.assertIn("cancellation window has passed", str(cancel_response.data["detail"]).lower())

        booking = Booking.objects.get(id=booking_id)
        self.assertEqual(booking.status, Booking.Status.CONFIRMED)

    def test_reschedule_rejects_overlapping_booking(self):
        ResourcePolicy.objects.create(
            resource=self.resource,
            booking_mode=ResourcePolicy.BookingMode.INSTANT,
            min_notice_hours=0,
            max_horizon_days=365,
            allow_reschedule=True,
        )

        first_start = timezone.now() + timedelta(days=14)
        first_end = first_start + timedelta(hours=4)
        second_start = first_end + timedelta(hours=1)
        second_end = second_start + timedelta(hours=4)

        self.client.force_authenticate(self.organizer)
        first_create = self.client.post(
            "/api/scheduling/bookings/create/",
            {
                "event_id": self.event.id,
                "resource_id": self.resource.id,
                "start_at": first_start.isoformat(),
                "end_at": first_end.isoformat(),
                "attendee_count": 1,
            },
            format="json",
        )
        self.assertEqual(first_create.status_code, 201)

        self.client.force_authenticate(self.organizer_two)
        second_create = self.client.post(
            "/api/scheduling/bookings/create/",
            {
                "event_id": self.event_two.id,
                "resource_id": self.resource.id,
                "start_at": second_start.isoformat(),
                "end_at": second_end.isoformat(),
                "attendee_count": 1,
            },
            format="json",
        )
        self.assertEqual(second_create.status_code, 201)
        second_booking_id = second_create.data["id"]

        conflict_reschedule = self.client.post(
            f"/api/scheduling/bookings/{second_booking_id}/reschedule/",
            {
                "new_start_at": (first_start + timedelta(hours=1)).isoformat(),
                "new_end_at": (first_end + timedelta(hours=1)).isoformat(),
            },
            format="json",
        )
        self.assertEqual(conflict_reschedule.status_code, 409)
        self.assertIn("conflicting booking", str(conflict_reschedule.data["detail"]).lower())

        second_booking = Booking.objects.get(id=second_booking_id)
        self.assertEqual(second_booking.start_at, second_start)
        self.assertEqual(second_booking.end_at, second_end)

    def test_db_integrity_conflict_returns_http_409(self):
        ResourcePolicy.objects.create(
            resource=self.resource,
            booking_mode=ResourcePolicy.BookingMode.INSTANT,
            min_notice_hours=0,
            max_horizon_days=365,
        )

        start_at, end_at = self._time_window()
        payload = {
            "event_id": self.event.id,
            "resource_id": self.resource.id,
            "start_at": start_at.isoformat(),
            "end_at": end_at.isoformat(),
            "attendee_count": 1,
        }

        self.client.force_authenticate(self.organizer)
        with patch("scheduling.services.Booking.objects.create", side_effect=IntegrityError("overlap")):
            response = self.client.post("/api/scheduling/bookings/create/", payload, format="json")
        self.assertEqual(response.status_code, 409)
        self.assertIn("conflicting booking", str(response.data["detail"]).lower())


class SchedulingCheckoutWorkflowTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.organizer = self._make_user("checkout_organizer", "organizer")
        self.organizer_two = self._make_user("checkout_organizer_two", "organizer")
        self.provider = self._make_user("checkout_provider", "vendor")
        self.provider_two = self._make_user("checkout_provider_two", "vendor")

        self.event_draft = EventDraft.objects.create(
            organizer=self.organizer,
            current_step="step3",
            data={"steps": publishable_steps(name="Checkout Draft")},
        )
        self.event_draft_two = EventDraft.objects.create(
            organizer=self.organizer_two,
            current_step="step3",
            data={"steps": publishable_steps(name="Competing Draft")},
        )

        self.resource = MarketplaceResource.objects.create(
            owner=self.provider,
            resource_type=MarketplaceResource.ResourceType.VENDOR,
            display_name="Checkout Vendor",
            timezone="UTC",
            city="Johannesburg",
            is_active=True,
        )
        self.resource_two = MarketplaceResource.objects.create(
            owner=self.provider_two,
            resource_type=MarketplaceResource.ResourceType.ARTIST,
            display_name="Checkout Artist",
            timezone="UTC",
            city="Cape Town",
            is_active=True,
        )

        self.start_at = timezone.now() + timedelta(days=14)
        self.end_at = self.start_at + timedelta(hours=4)

    @staticmethod
    def _make_user(username, user_type):
        from users.models import CustomUser

        return CustomUser.objects.create_user(
            username=username,
            password="test-pass-123",
            user_type=user_type,
            email=f"{username}@example.com",
        )

    def _accept_request(
        self,
        *,
        organizer,
        event_draft,
        resource,
        provider,
        requires_deposit=False,
        deposit_type=ResourcePolicy.DepositType.FIXED_AMOUNT,
        deposit_value="0.00",
        hold_minutes=30,
    ):
        ResourcePolicy.objects.update_or_create(
            resource=resource,
            defaults={
                "booking_mode": ResourcePolicy.BookingMode.APPROVAL_REQUIRED,
                "min_notice_hours": 0,
                "max_horizon_days": 365,
                "requires_deposit": requires_deposit,
                "deposit_type": deposit_type,
                "deposit_value": deposit_value,
                "checkout_hold_minutes": hold_minutes,
                "publish_requires_mock_deposit": requires_deposit,
            },
        )
        AvailabilitySlot.objects.update_or_create(
            resource=resource,
            start_at=self.start_at,
            end_at=self.end_at,
            defaults={
                "capacity_total": 1,
                "capacity_reserved": 0,
                "is_bookable": True,
            },
        )

        self.client.force_authenticate(organizer)
        create_response = self.client.post(
            "/api/scheduling/requests/create/",
            {
                "event_draft_id": event_draft.id,
                "resource_id": resource.id,
                "start_at": self.start_at.isoformat(),
                "end_at": self.end_at.isoformat(),
                "attendee_count": 1,
                "message": "Please confirm",
            },
            format="json",
        )
        self.assertEqual(create_response.status_code, 201)
        request_id = create_response.data["id"]

        self.client.force_authenticate(provider)
        approve_response = self.client.post(
            f"/api/scheduling/requests/{request_id}/approve/",
            {"provider_message": "Accepted"},
            format="json",
        )
        self.assertEqual(approve_response.status_code, 200)
        booking_request = BookingRequest.objects.select_related("resource").get(id=request_id)
        self.assertEqual(booking_request.status, BookingRequest.Status.APPROVED)
        self.assertIsNone(booking_request.checkout_session_id)
        return booking_request

    def test_start_checkout_for_single_resource_blocks_availability(self):
        booking_request = self._accept_request(
            organizer=self.organizer,
            event_draft=self.event_draft,
            resource=self.resource,
            provider=self.provider,
            requires_deposit=False,
            deposit_value="0.00",
        )

        self.client.force_authenticate(self.organizer)
        response = self.client.post(
            "/api/scheduling/checkout-sessions/start/",
            {
                "event_draft_id": self.event_draft.id,
                "request_ids": [booking_request.id],
            },
            format="json",
            HTTP_IDEMPOTENCY_KEY="checkout-single-1",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["status"], CheckoutSession.Status.ACTIVE)
        self.assertEqual(response.data["requests"][0]["workflow_state"], "ready_for_publish")

        booking_request.refresh_from_db()
        slot = AvailabilitySlot.objects.get(resource=self.resource)
        self.assertEqual(slot.capacity_reserved, 1)
        self.assertIsNotNone(booking_request.checkout_session_id)
        self.assertIsNotNone(booking_request.draft_hold_expires_at)

        availability = search_availability(
            start_at=self.start_at,
            end_at=self.end_at,
            resource_type=self.resource.resource_type,
        )
        self.assertEqual(availability, [])

    def test_start_checkout_for_multiple_resources_uses_one_session(self):
        request_one = self._accept_request(
            organizer=self.organizer,
            event_draft=self.event_draft,
            resource=self.resource,
            provider=self.provider,
            requires_deposit=True,
            deposit_value="500.00",
        )
        request_two = self._accept_request(
            organizer=self.organizer,
            event_draft=self.event_draft,
            resource=self.resource_two,
            provider=self.provider_two,
            requires_deposit=False,
            deposit_value="0.00",
        )

        self.client.force_authenticate(self.organizer)
        response = self.client.post(
            "/api/scheduling/checkout-sessions/start/",
            {
                "event_draft_id": self.event_draft.id,
                "request_ids": [request_one.id, request_two.id],
            },
            format="json",
            HTTP_IDEMPOTENCY_KEY="checkout-bundle-1",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(len(response.data["requests"]), 2)
        self.assertEqual(Decimal(str(response.data["total_deposit_due"])), Decimal("500.00"))

        request_one.refresh_from_db()
        request_two.refresh_from_db()
        self.assertEqual(request_one.checkout_session_id, request_two.checkout_session_id)

    def test_overlapping_checkout_hold_is_rejected_for_another_organizer(self):
        request_one = self._accept_request(
            organizer=self.organizer,
            event_draft=self.event_draft,
            resource=self.resource,
            provider=self.provider,
        )
        request_two = self._accept_request(
            organizer=self.organizer_two,
            event_draft=self.event_draft_two,
            resource=self.resource,
            provider=self.provider,
        )

        self.client.force_authenticate(self.organizer)
        first = self.client.post(
            "/api/scheduling/checkout-sessions/start/",
            {"event_draft_id": self.event_draft.id, "request_ids": [request_one.id]},
            format="json",
        )
        self.assertEqual(first.status_code, 201)

        self.client.force_authenticate(self.organizer_two)
        second = self.client.post(
            "/api/scheduling/checkout-sessions/start/",
            {"event_draft_id": self.event_draft_two.id, "request_ids": [request_two.id]},
            format="json",
        )
        self.assertEqual(second.status_code, 409)
        self.assertTrue(
            any(
                token in str(second.data["detail"]).lower()
                for token in ["already held", "slot capacity exceeded"]
            )
        )

    def test_expired_checkout_releases_reserved_capacity(self):
        booking_request = self._accept_request(
            organizer=self.organizer,
            event_draft=self.event_draft,
            resource=self.resource,
            provider=self.provider,
        )
        self.client.force_authenticate(self.organizer)
        response = self.client.post(
            "/api/scheduling/checkout-sessions/start/",
            {"event_draft_id": self.event_draft.id, "request_ids": [booking_request.id]},
            format="json",
        )
        self.assertEqual(response.status_code, 201)

        session = CheckoutSession.objects.get(id=response.data["id"])
        session.hold_expires_at = timezone.now() - timedelta(minutes=1)
        session.save(update_fields=["hold_expires_at"])
        BookingRequest.objects.filter(id=booking_request.id).update(
            draft_hold_expires_at=timezone.now() - timedelta(minutes=1)
        )

        expired = expire_checkout_sessions(limit=10)
        self.assertEqual(expired, 1)

        slot = AvailabilitySlot.objects.get(resource=self.resource)
        self.assertEqual(slot.capacity_reserved, 0)
        booking_request.refresh_from_db()
        session.refresh_from_db()
        self.assertEqual(session.status, CheckoutSession.Status.EXPIRED)

        availability = search_availability(
            start_at=self.start_at,
            end_at=self.end_at,
            resource_type=self.resource.resource_type,
        )
        self.assertEqual(len(availability), 1)

    @override_settings(ROOT_URLCONF="main.test_urls_cli")
    def test_publish_skips_deposit_required_hold_without_mock_payment(self):
        booking_request = self._accept_request(
            organizer=self.organizer,
            event_draft=self.event_draft,
            resource=self.resource,
            provider=self.provider,
            requires_deposit=True,
            deposit_value="300.00",
        )

        self.client.force_authenticate(self.organizer)
        start = self.client.post(
            "/api/scheduling/checkout-sessions/start/",
            {"event_draft_id": self.event_draft.id, "request_ids": [booking_request.id]},
            format="json",
        )
        self.assertEqual(start.status_code, 201)

        publish = self.client.post(f"/api/events/event-drafts/{self.event_draft.id}/publish/")
        self.assertEqual(publish.status_code, 200)
        self.assertEqual(publish.data["booking_publish_summary"]["finalized_request_ids"], [])
        self.assertEqual(publish.data["booking_publish_summary"]["released_request_ids"], [booking_request.id])
        self.assertEqual(Booking.objects.count(), 0)

        slot = AvailabilitySlot.objects.get(resource=self.resource)
        self.assertEqual(slot.capacity_reserved, 0)

    @override_settings(ROOT_URLCONF="main.test_urls_cli")
    def test_publish_allows_non_required_deposit_hold_without_payment(self):
        booking_request = self._accept_request(
            organizer=self.organizer,
            event_draft=self.event_draft,
            resource=self.resource,
            provider=self.provider,
            requires_deposit=False,
            deposit_value="0.00",
        )

        self.client.force_authenticate(self.organizer)
        start = self.client.post(
            "/api/scheduling/checkout-sessions/start/",
            {"event_draft_id": self.event_draft.id, "request_ids": [booking_request.id]},
            format="json",
        )
        self.assertEqual(start.status_code, 201)

        publish = self.client.post(f"/api/events/event-drafts/{self.event_draft.id}/publish/")
        self.assertEqual(publish.status_code, 200)
        self.assertEqual(len(publish.data["booking_publish_summary"]["finalized_request_ids"]), 1)
        booking_request.refresh_from_db()
        self.assertIsNotNone(booking_request.created_booking)

    @override_settings(ROOT_URLCONF="main.test_urls_cli")
    def test_publish_converts_mock_paid_deposit_hold_into_booking(self):
        booking_request = self._accept_request(
            organizer=self.organizer,
            event_draft=self.event_draft,
            resource=self.resource,
            provider=self.provider,
            requires_deposit=True,
            deposit_value="250.00",
        )

        self.client.force_authenticate(self.organizer)
        start = self.client.post(
            "/api/scheduling/checkout-sessions/start/",
            {"event_draft_id": self.event_draft.id, "request_ids": [booking_request.id]},
            format="json",
        )
        self.assertEqual(start.status_code, 201)
        session_id = start.data["id"]

        paid = self.client.post(
            f"/api/scheduling/checkout-sessions/{session_id}/complete-mock-deposit/",
            {
                "card_brand": "visa",
                "card_last4": "4242",
                "card_expiry_month": 12,
                "card_expiry_year": timezone.now().year + 1,
            },
            format="json",
        )
        self.assertEqual(paid.status_code, 200)
        self.assertIsNotNone(paid.data["paid_at"])

        publish = self.client.post(f"/api/events/event-drafts/{self.event_draft.id}/publish/")
        self.assertEqual(publish.status_code, 200)
        self.assertEqual(len(publish.data["booking_publish_summary"]["finalized_request_ids"]), 1)
        booking = Booking.objects.get(source_request_id=booking_request.id)
        self.assertEqual(booking.status, Booking.Status.CONFIRMED)

    def test_checkout_session_read_and_list_endpoints(self):
        """GET /checkout-sessions/<id>/ and ?event_draft_id= return session data."""
        booking_request = self._accept_request(
            organizer=self.organizer,
            event_draft=self.event_draft,
            resource=self.resource,
            provider=self.provider,
            requires_deposit=False,
            deposit_value="0.00",
        )

        self.client.force_authenticate(self.organizer)
        start = self.client.post(
            "/api/scheduling/checkout-sessions/start/",
            {"event_draft_id": self.event_draft.id, "request_ids": [booking_request.id]},
            format="json",
        )
        self.assertEqual(start.status_code, 201)
        session_id = start.data["id"]

        # GET by ID
        detail = self.client.get(f"/api/scheduling/checkout-sessions/{session_id}/")
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(detail.data["id"], session_id)
        self.assertEqual(detail.data["status"], CheckoutSession.Status.ACTIVE)

        # LIST by event_draft_id
        list_resp = self.client.get(
            f"/api/scheduling/checkout-sessions/?event_draft_id={self.event_draft.id}"
        )
        self.assertEqual(list_resp.status_code, 200)
        self.assertEqual(len(list_resp.data), 1)
        self.assertEqual(list_resp.data[0]["id"], session_id)

        # Another organizer cannot read the session
        self.client.force_authenticate(self.organizer_two)
        denied = self.client.get(f"/api/scheduling/checkout-sessions/{session_id}/")
        self.assertEqual(denied.status_code, 403)


class SchedulingTimezoneEdgeCaseTests(TestCase):
    def setUp(self):
        self.provider = self._make_user("tz_provider", "vendor")
        self.resource = MarketplaceResource.objects.create(
            owner=self.provider,
            resource_type=MarketplaceResource.ResourceType.VENDOR,
            display_name="Timezone Band",
            timezone="UTC",
            city="Global City",
            is_active=True,
        )

    @staticmethod
    def _make_user(username, user_type):
        from users.models import CustomUser

        return CustomUser.objects.create_user(
            username=username,
            password="test-pass-123",
            user_type=user_type,
            email=f"{username}@example.com",
        )

    def test_nonexistent_local_time_rule_is_skipped(self):
        rule = AvailabilityRule.objects.create(
            resource=self.resource,
            name="Spring DST gap",
            timezone="America/New_York",
            frequency=AvailabilityRule.Frequency.DAILY,
            effective_start_date=date(2026, 3, 8),
            effective_end_date=date(2026, 3, 8),
            local_start_time=time(2, 30),
            local_end_time=time(3, 30),
            capacity=5,
        )

        materialized = materialize_availability_slots(
            start_date=date(2026, 3, 8),
            end_date=date(2026, 3, 8),
            resource_id=self.resource.id,
        )
        self.assertEqual(materialized["rules_processed"], 1)
        self.assertEqual(materialized["slots_created"], 0)
        self.assertEqual(materialized["skipped_nonexistent"], 1)
        self.assertFalse(AvailabilitySlot.objects.filter(source_rule=rule).exists())

        results = search_availability(
            start_at=datetime(2026, 3, 8, 6, 0, tzinfo=datetime_timezone.utc),
            end_at=datetime(2026, 3, 8, 9, 0, tzinfo=datetime_timezone.utc),
            resource_type=MarketplaceResource.ResourceType.VENDOR,
        )
        self.assertEqual(results, [])

    def test_ambiguous_local_time_uses_earlier_fold(self):
        AvailabilityRule.objects.create(
            resource=self.resource,
            name="Fall DST overlap",
            timezone="America/New_York",
            frequency=AvailabilityRule.Frequency.DAILY,
            effective_start_date=date(2026, 11, 1),
            effective_end_date=date(2026, 11, 1),
            local_start_time=time(1, 30),
            local_end_time=time(2, 30),
            capacity=2,
        )

        results = search_availability(
            start_at=datetime(2026, 11, 1, 5, 0, tzinfo=datetime_timezone.utc),
            end_at=datetime(2026, 11, 1, 8, 0, tzinfo=datetime_timezone.utc),
            resource_type=MarketplaceResource.ResourceType.VENDOR,
        )
        self.assertEqual(len(results), 1)
        self.assertEqual(len(results[0]["windows"]), 1)

        window = results[0]["windows"][0]
        self.assertEqual(window["start_at"], datetime(2026, 11, 1, 5, 30, tzinfo=datetime_timezone.utc))
        self.assertEqual(window["end_at"], datetime(2026, 11, 1, 7, 30, tzinfo=datetime_timezone.utc))

    def test_cross_timezone_search_window_alignment(self):
        AvailabilityRule.objects.create(
            resource=self.resource,
            name="Johannesburg prime slot",
            timezone="Africa/Johannesburg",
            frequency=AvailabilityRule.Frequency.DAILY,
            effective_start_date=date(2026, 6, 1),
            effective_end_date=date(2026, 6, 1),
            local_start_time=time(10, 0),
            local_end_time=time(12, 0),
            capacity=3,
        )

        results = search_availability(
            start_at=datetime(2026, 6, 1, 7, 0, tzinfo=datetime_timezone.utc),
            end_at=datetime(2026, 6, 1, 11, 0, tzinfo=datetime_timezone.utc),
            resource_type=MarketplaceResource.ResourceType.VENDOR,
        )
        self.assertEqual(len(results), 1)
        self.assertEqual(len(results[0]["windows"]), 1)

        window = results[0]["windows"][0]
        self.assertEqual(window["start_at"], datetime(2026, 6, 1, 8, 0, tzinfo=datetime_timezone.utc))
        self.assertEqual(window["end_at"], datetime(2026, 6, 1, 10, 0, tzinfo=datetime_timezone.utc))


class SchedulingOutboxWorkerTests(TestCase):
    def setUp(self):
        cache.clear()
        self.organizer = self._make_user("outbox_organizer", "organizer")
        self.provider = self._make_user("outbox_provider", "vendor")
        self.event = Event.objects.create(
            user=self.organizer,
            organizer=self.organizer,
            name="Outbox Event",
            date=timezone.now().date() + timedelta(days=30),
        )
        self.resource = MarketplaceResource.objects.create(
            owner=self.provider,
            resource_type=MarketplaceResource.ResourceType.VENDOR,
            display_name="Outbox Vendor",
            timezone="UTC",
            city="Johannesburg",
            is_active=True,
        )

    @staticmethod
    def _make_user(username, user_type, *, is_staff=False):
        from users.models import CustomUser

        return CustomUser.objects.create_user(
            username=username,
            password="test-pass-123",
            user_type=user_type,
            email=f"{username}@example.com",
            is_staff=is_staff,
        )

    def test_dispatch_creates_notification_for_request_created(self):
        booking_request = BookingRequest.objects.create(
            event=self.event,
            organizer=self.organizer,
            resource=self.resource,
            requested_start_at=timezone.now() + timedelta(days=10),
            requested_end_at=timezone.now() + timedelta(days=10, hours=2),
            attendee_count=1,
            status=BookingRequest.Status.PENDING,
        )
        outbox_event = OutboxEvent.objects.create(
            event_type="request.created",
            aggregate_type="booking_request",
            aggregate_id=str(booking_request.id),
            payload={"request_id": booking_request.id},
        )

        result = dispatch_outbox_events(limit=10)
        self.assertEqual(result["processed"], 1)
        self.assertEqual(result["failed"], 0)
        self.assertEqual(result["dead_lettered"], 0)

        outbox_event.refresh_from_db()
        self.assertEqual(outbox_event.status, OutboxEvent.Status.SENT)
        self.assertEqual(outbox_event.attempts, 1)

        notification = Notification.objects.get(recipient=self.provider)
        self.assertEqual(notification.notification_type, Notification.NotificationType.BOOKING_REQUEST)
        self.assertEqual(notification.link_id, booking_request.id)

    @override_settings(
        SCHEDULING_OUTBOX_MAX_ATTEMPTS=2,
        SCHEDULING_OUTBOX_RETRY_BASE_SECONDS=1,
        SCHEDULING_OUTBOX_RETRY_MAX_SECONDS=2,
    )
    def test_dispatch_retries_and_dead_letters_after_max_attempts(self):
        outbox_event = OutboxEvent.objects.create(
            event_type="booking.confirmed",
            aggregate_type="booking",
            aggregate_id="9999",
            payload={"booking_id": 9999},
        )

        with patch("scheduling.services._dispatch_webhooks_for_event", side_effect=RuntimeError("webhook down")):
            first = dispatch_outbox_events(limit=10)
        self.assertEqual(first["processed"], 0)
        self.assertEqual(first["failed"], 1)
        self.assertEqual(first["dead_lettered"], 0)

        outbox_event.refresh_from_db()
        self.assertEqual(outbox_event.status, OutboxEvent.Status.FAILED)
        self.assertEqual(outbox_event.attempts, 1)

        outbox_event.next_attempt_at = timezone.now() - timedelta(seconds=1)
        outbox_event.save(update_fields=["next_attempt_at"])

        with patch("scheduling.services._dispatch_webhooks_for_event", side_effect=RuntimeError("webhook down")):
            second = dispatch_outbox_events(limit=10)
        self.assertEqual(second["processed"], 0)
        self.assertEqual(second["failed"], 0)
        self.assertEqual(second["dead_lettered"], 1)

        outbox_event.refresh_from_db()
        self.assertEqual(outbox_event.status, OutboxEvent.Status.DEAD_LETTER)
        self.assertEqual(outbox_event.attempts, 2)

        dead_letter = OutboxDeadLetter.objects.get(outbox_event=outbox_event)
        self.assertEqual(dead_letter.event_type, outbox_event.event_type)
        self.assertIn("webhook down", dead_letter.error_message)

    @override_settings(
        SCHEDULING_WEBHOOK_URLS=["https://hooks.example/signing"],
        SCHEDULING_WEBHOOK_SECRET="test-secret",
        SCHEDULING_WEBHOOK_TIMEOUT_SECONDS=7,
    )
    def test_webhook_dispatch_adds_signature_and_idempotency_headers(self):
        outbox_event = OutboxEvent.objects.create(
            event_type="booking.confirmed",
            aggregate_type="booking",
            aggregate_id="777",
            payload={"booking_id": 777},
        )

        captured = {}

        def fake_urlopen(request_obj, timeout):
            captured["request"] = request_obj
            captured["timeout"] = timeout
            return _DummyUrlOpenResponse(status=200)

        with patch("scheduling.services.urllib_request.urlopen", side_effect=fake_urlopen):
            result = dispatch_outbox_events(
                limit=10,
                consume_notifications=False,
                consume_webhooks=True,
            )

        self.assertEqual(result["processed"], 1)
        self.assertEqual(captured["timeout"], 7)

        request_obj = captured["request"]
        body = request_obj.data.decode("utf-8")
        headers = {key.lower(): value for key, value in request_obj.header_items()}

        self.assertEqual(headers["x-scheduling-delivery-id"], str(outbox_event.id))
        self.assertEqual(headers["idempotency-key"], f"scheduling-outbox-{outbox_event.id}")
        self.assertIn("x-scheduling-signature", headers)

        timestamp = headers["x-scheduling-timestamp"]
        expected_signature = hmac.new(
            b"test-secret",
            f"{timestamp}.{body}".encode("utf-8"),
            hashlib.sha256,
        ).hexdigest()
        self.assertEqual(headers["x-scheduling-signature"], f"v1={expected_signature}")

    @override_settings(
        SCHEDULING_WEBHOOK_URLS=["https://hooks.example/circuit"],
        SCHEDULING_WEBHOOK_CIRCUIT_FAILURE_THRESHOLD=2,
        SCHEDULING_WEBHOOK_CIRCUIT_OPEN_SECONDS=60,
        SCHEDULING_OUTBOX_MAX_ATTEMPTS=5,
        SCHEDULING_OUTBOX_RETRY_BASE_SECONDS=1,
        SCHEDULING_OUTBOX_RETRY_MAX_SECONDS=5,
    )
    def test_webhook_circuit_breaker_skips_without_consuming_attempt(self):
        outbox_event = OutboxEvent.objects.create(
            event_type="booking.confirmed",
            aggregate_type="booking",
            aggregate_id="888",
            payload={"booking_id": 888},
        )

        with patch("scheduling.services.urllib_request.urlopen", side_effect=urllib_error.URLError("network down")):
            first = dispatch_outbox_events(limit=10, consume_notifications=False, consume_webhooks=True)
        self.assertEqual(first["processed"], 0)
        self.assertEqual(first["failed"], 1)

        outbox_event.refresh_from_db()
        self.assertEqual(outbox_event.status, OutboxEvent.Status.FAILED)
        self.assertEqual(outbox_event.attempts, 1)

        outbox_event.next_attempt_at = timezone.now() - timedelta(seconds=1)
        outbox_event.save(update_fields=["next_attempt_at"])
        with patch("scheduling.services.urllib_request.urlopen", side_effect=urllib_error.URLError("network down")):
            second = dispatch_outbox_events(limit=10, consume_notifications=False, consume_webhooks=True)
        self.assertEqual(second["processed"], 0)
        self.assertEqual(second["failed"], 1)

        outbox_event.refresh_from_db()
        self.assertEqual(outbox_event.attempts, 2)
        self.assertIn("circuit opened", outbox_event.last_error.lower())

        outbox_event.next_attempt_at = timezone.now() - timedelta(seconds=1)
        outbox_event.save(update_fields=["next_attempt_at"])
        with patch(
            "scheduling.services.urllib_request.urlopen",
            side_effect=AssertionError("urlopen should not be called while circuit is open"),
        ):
            third = dispatch_outbox_events(limit=10, consume_notifications=False, consume_webhooks=True)

        self.assertEqual(third["processed"], 0)
        self.assertEqual(third["failed"], 1)
        self.assertEqual(third["dead_lettered"], 0)

        outbox_event.refresh_from_db()
        self.assertEqual(outbox_event.status, OutboxEvent.Status.FAILED)
        self.assertEqual(outbox_event.attempts, 2)
        self.assertIn("circuit is open", outbox_event.last_error.lower())


class SchedulingPermissionApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.organizer = self._make_user("perm_organizer", "organizer")
        self.organizer_two = self._make_user("perm_organizer_two", "organizer")
        self.provider = self._make_user("perm_provider", "vendor")
        self.provider_two = self._make_user("perm_provider_two", "vendor")
        self.admin = self._make_user("perm_admin", "organizer", is_staff=True)

        self.event = Event.objects.create(
            user=self.organizer,
            organizer=self.organizer,
            name="Permission Event",
            date=timezone.now().date() + timedelta(days=40),
        )
        self.event_two = Event.objects.create(
            user=self.organizer_two,
            organizer=self.organizer_two,
            name="Permission Event Two",
            date=timezone.now().date() + timedelta(days=41),
        )

        self.resource = MarketplaceResource.objects.create(
            owner=self.provider,
            resource_type=MarketplaceResource.ResourceType.VENDOR,
            display_name="Owner Resource",
            timezone="UTC",
            city="Johannesburg",
            is_active=True,
        )
        self.resource_two = MarketplaceResource.objects.create(
            owner=self.provider_two,
            resource_type=MarketplaceResource.ResourceType.VENDOR,
            display_name="Other Resource",
            timezone="UTC",
            city="Cape Town",
            is_active=True,
        )

    @staticmethod
    def _make_user(username, user_type, *, is_staff=False):
        from users.models import CustomUser

        return CustomUser.objects.create_user(
            username=username,
            password="test-pass-123",
            user_type=user_type,
            email=f"{username}@example.com",
            is_staff=is_staff,
        )

    def _auth(self, user):
        self.client.force_authenticate(user)

    def test_event_ownership_required_for_booking_and_request_creation(self):
        ResourcePolicy.objects.create(
            resource=self.resource,
            booking_mode=ResourcePolicy.BookingMode.INSTANT,
            min_notice_hours=0,
            max_horizon_days=365,
        )

        start_at = timezone.now() + timedelta(days=14)
        end_at = start_at + timedelta(hours=2)
        payload = {
            "event_id": self.event.id,
            "resource_id": self.resource.id,
            "start_at": start_at.isoformat(),
            "end_at": end_at.isoformat(),
            "attendee_count": 1,
        }

        self._auth(self.organizer_two)
        forbidden_booking = self.client.post("/api/scheduling/bookings/create/", payload, format="json")
        self.assertEqual(forbidden_booking.status_code, 403)

        self._auth(self.provider)
        forbidden_request = self.client.post("/api/scheduling/requests/create/", payload, format="json")
        self.assertEqual(forbidden_request.status_code, 403)

        self._auth(self.organizer)
        allowed_booking = self.client.post("/api/scheduling/bookings/create/", payload, format="json")
        self.assertEqual(allowed_booking.status_code, 201)

    def test_provider_ownership_required_for_approve_and_availability_writes(self):
        ResourcePolicy.objects.create(
            resource=self.resource,
            booking_mode=ResourcePolicy.BookingMode.APPROVAL_REQUIRED,
            min_notice_hours=0,
            max_horizon_days=365,
        )

        start_at = timezone.now() + timedelta(days=12)
        end_at = start_at + timedelta(hours=3)

        self._auth(self.organizer)
        request_response = self.client.post(
            "/api/scheduling/requests/create/",
            {
                "event_id": self.event.id,
                "resource_id": self.resource.id,
                "start_at": start_at.isoformat(),
                "end_at": end_at.isoformat(),
                "attendee_count": 2,
                "message": "Please approve",
            },
            format="json",
        )
        self.assertEqual(request_response.status_code, 201)
        request_id = request_response.data["id"]

        self._auth(self.provider_two)
        forbidden_approve = self.client.post(f"/api/scheduling/requests/{request_id}/approve/", {}, format="json")
        self.assertEqual(forbidden_approve.status_code, 403)
        forbidden_decline = self.client.post(f"/api/scheduling/requests/{request_id}/decline/", {}, format="json")
        self.assertEqual(forbidden_decline.status_code, 403)

        forbidden_rule = self.client.post(
            "/api/scheduling/availability-rules/",
            {
                "resource": self.resource.id,
                "name": "Bad write",
                "is_active": True,
                "timezone": "UTC",
                "frequency": "daily",
                "weekdays": [],
                "effective_start_date": (timezone.now().date() + timedelta(days=1)).isoformat(),
                "local_start_time": "10:00:00",
                "local_end_time": "12:00:00",
                "capacity": 1,
            },
            format="json",
        )
        self.assertEqual(forbidden_rule.status_code, 403)

        self._auth(self.provider)
        approve = self.client.post(f"/api/scheduling/requests/{request_id}/approve/", {}, format="json")
        self.assertEqual(approve.status_code, 200)

        self._auth(self.organizer)
        request_two_response = self.client.post(
            "/api/scheduling/requests/create/",
            {
                "event_id": self.event.id,
                "resource_id": self.resource.id,
                "start_at": (start_at + timedelta(days=1)).isoformat(),
                "end_at": (end_at + timedelta(days=1)).isoformat(),
                "attendee_count": 2,
                "message": "Second request",
            },
            format="json",
        )
        self.assertEqual(request_two_response.status_code, 201)
        request_two_id = request_two_response.data["id"]

        self._auth(self.provider)
        decline = self.client.post(f"/api/scheduling/requests/{request_two_id}/decline/", {}, format="json")
        self.assertEqual(decline.status_code, 200)

        allowed_rule = self.client.post(
            "/api/scheduling/availability-rules/",
            {
                "resource": self.resource.id,
                "name": "Owner write",
                "is_active": True,
                "timezone": "UTC",
                "frequency": "daily",
                "weekdays": [],
                "effective_start_date": (timezone.now().date() + timedelta(days=1)).isoformat(),
                "local_start_time": "10:00:00",
                "local_end_time": "12:00:00",
                "capacity": 1,
            },
            format="json",
        )
        self.assertEqual(allowed_rule.status_code, 201)

    def test_calendar_scope_permissions(self):
        start_at = timezone.now() - timedelta(days=1)
        end_at = timezone.now() + timedelta(days=30)

        self._auth(self.organizer)
        organizer_admin_scope = self.client.get(
            "/api/scheduling/calendar/",
            {"scope": "admin", "start_at": start_at.isoformat(), "end_at": end_at.isoformat()},
        )
        self.assertEqual(organizer_admin_scope.status_code, 403)

        self._auth(self.provider_two)
        provider_wrong_resource_scope = self.client.get(
            "/api/scheduling/calendar/",
            {
                "scope": "resource",
                "resource_id": self.resource.id,
                "start_at": start_at.isoformat(),
                "end_at": end_at.isoformat(),
            },
        )
        self.assertEqual(provider_wrong_resource_scope.status_code, 403)

        self._auth(self.admin)
        admin_scope = self.client.get(
            "/api/scheduling/calendar/",
            {"scope": "admin", "start_at": start_at.isoformat(), "end_at": end_at.isoformat()},
        )
        self.assertEqual(admin_scope.status_code, 200)

    def test_cancel_and_reschedule_permissions(self):
        ResourcePolicy.objects.create(
            resource=self.resource,
            booking_mode=ResourcePolicy.BookingMode.INSTANT,
            min_notice_hours=0,
            max_horizon_days=365,
            cancellation_window_hours=1,
            allow_reschedule=True,
        )

        start_at = timezone.now() + timedelta(days=8)
        end_at = start_at + timedelta(hours=2)
        self._auth(self.organizer)
        create = self.client.post(
            "/api/scheduling/bookings/create/",
            {
                "event_id": self.event.id,
                "resource_id": self.resource.id,
                "start_at": start_at.isoformat(),
                "end_at": end_at.isoformat(),
                "attendee_count": 1,
            },
            format="json",
        )
        self.assertEqual(create.status_code, 201)
        booking_id = create.data["id"]

        self._auth(self.organizer_two)
        forbidden_cancel = self.client.post(
            f"/api/scheduling/bookings/{booking_id}/cancel/",
            {"reason": "Not mine"},
            format="json",
        )
        self.assertEqual(forbidden_cancel.status_code, 403)

        self._auth(self.provider_two)
        forbidden_reschedule = self.client.post(
            f"/api/scheduling/bookings/{booking_id}/reschedule/",
            {
                "new_start_at": (start_at + timedelta(days=1)).isoformat(),
                "new_end_at": (end_at + timedelta(days=1)).isoformat(),
            },
            format="json",
        )
        self.assertEqual(forbidden_reschedule.status_code, 403)

        self._auth(self.provider)
        allowed_reschedule = self.client.post(
            f"/api/scheduling/bookings/{booking_id}/reschedule/",
            {
                "new_start_at": (start_at + timedelta(days=1)).isoformat(),
                "new_end_at": (end_at + timedelta(days=1)).isoformat(),
            },
            format="json",
        )
        self.assertEqual(allowed_reschedule.status_code, 200)

    def test_list_scopes_for_requests_and_bookings(self):
        ResourcePolicy.objects.create(
            resource=self.resource,
            booking_mode=ResourcePolicy.BookingMode.APPROVAL_REQUIRED,
            min_notice_hours=0,
            max_horizon_days=365,
        )
        ResourcePolicy.objects.create(
            resource=self.resource_two,
            booking_mode=ResourcePolicy.BookingMode.INSTANT,
            min_notice_hours=0,
            max_horizon_days=365,
        )

        request_start = timezone.now() + timedelta(days=9)
        request_end = request_start + timedelta(hours=2)

        self._auth(self.organizer)
        request_response = self.client.post(
            "/api/scheduling/requests/create/",
            {
                "event_id": self.event.id,
                "resource_id": self.resource.id,
                "start_at": request_start.isoformat(),
                "end_at": request_end.isoformat(),
                "attendee_count": 1,
            },
            format="json",
        )
        self.assertEqual(request_response.status_code, 201)

        booking_response = self.client.post(
            "/api/scheduling/bookings/create/",
            {
                "event_id": self.event.id,
                "resource_id": self.resource_two.id,
                "start_at": (request_start + timedelta(days=1)).isoformat(),
                "end_at": (request_end + timedelta(days=1)).isoformat(),
                "attendee_count": 1,
            },
            format="json",
        )
        self.assertEqual(booking_response.status_code, 201)

        self._auth(self.provider)
        provider_requests = self.client.get("/api/scheduling/requests/", {"role": "provider"})
        self.assertEqual(provider_requests.status_code, 200)
        self.assertEqual(len(provider_requests.data), 1)

        self._auth(self.provider_two)
        provider_two_requests = self.client.get("/api/scheduling/requests/", {"role": "provider"})
        self.assertEqual(provider_two_requests.status_code, 200)
        self.assertEqual(len(provider_two_requests.data), 0)

        provider_two_bookings = self.client.get("/api/scheduling/bookings/", {"role": "provider"})
        self.assertEqual(provider_two_bookings.status_code, 200)
        self.assertEqual(len(provider_two_bookings.data), 1)

        self._auth(self.organizer_two)
        organizer_two_requests = self.client.get("/api/scheduling/requests/", {"role": "organizer"})
        self.assertEqual(organizer_two_requests.status_code, 200)
        self.assertEqual(len(organizer_two_requests.data), 0)

    def test_availability_search_requires_authentication(self):
        start_at = timezone.now() + timedelta(days=3)
        end_at = start_at + timedelta(hours=2)

        self.client.force_authenticate(None)
        unauthenticated = self.client.get(
            "/api/scheduling/availability/search/",
            {"start_at": start_at.isoformat(), "end_at": end_at.isoformat()},
        )
        self.assertEqual(unauthenticated.status_code, 401)

        self._auth(self.organizer)
        authenticated = self.client.get(
            "/api/scheduling/availability/search/",
            {"start_at": start_at.isoformat(), "end_at": end_at.isoformat()},
        )
        self.assertEqual(authenticated.status_code, 200)


class SchedulingAdminOpsApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = self._make_user("ops_admin", "organizer", is_staff=True)
        self.organizer = self._make_user("ops_organizer", "organizer")
        self.provider = self._make_user("ops_provider", "vendor")
        self.resource = MarketplaceResource.objects.create(
            owner=self.provider,
            resource_type=MarketplaceResource.ResourceType.VENDOR,
            display_name="Ops Resource",
            timezone="UTC",
            city="Johannesburg",
            is_active=True,
        )
        self.event = Event.objects.create(
            user=self.organizer,
            organizer=self.organizer,
            name="Ops Event",
            date=timezone.now().date() + timedelta(days=12),
        )

    @staticmethod
    def _make_user(username, user_type, *, is_staff=False):
        from users.models import CustomUser

        return CustomUser.objects.create_user(
            username=username,
            password="test-pass-123",
            user_type=user_type,
            email=f"{username}@example.com",
            is_staff=is_staff,
        )

    def test_webhook_target_crud_requires_admin(self):
        self.client.force_authenticate(self.organizer)
        forbidden = self.client.get("/api/scheduling/webhook-targets/")
        self.assertEqual(forbidden.status_code, 403)

        self.client.force_authenticate(self.admin)
        created = self.client.post(
            "/api/scheduling/webhook-targets/",
            {
                "url": "https://hooks.example/ops",
                "description": "Ops hook",
                "secret": "super-secret",
                "timeout_seconds": 6,
                "failure_threshold": 3,
                "open_seconds": 45,
                "is_active": True,
            },
            format="json",
        )
        self.assertEqual(created.status_code, 201)
        self.assertNotIn("secret", created.data)
        self.assertTrue(created.data["has_secret"])

        target_id = created.data["id"]
        updated = self.client.patch(
            f"/api/scheduling/webhook-targets/{target_id}/",
            {"clear_secret": True, "is_active": False},
            format="json",
        )
        self.assertEqual(updated.status_code, 200)
        self.assertFalse(updated.data["has_secret"])
        self.assertFalse(updated.data["is_active"])

    def test_dead_letter_replay_requires_admin(self):
        dead_letter = OutboxDeadLetter.objects.create(
            event_type="booking.confirmed",
            aggregate_type="booking",
            aggregate_id="77",
            payload={"booking_id": 77},
            attempts=5,
            error_message="Permanent webhook failure",
        )

        self.client.force_authenticate(self.organizer)
        forbidden = self.client.post(f"/api/scheduling/ops/dead-letters/{dead_letter.id}/replay/", {}, format="json")
        self.assertEqual(forbidden.status_code, 403)

        self.client.force_authenticate(self.admin)
        replay = self.client.post(f"/api/scheduling/ops/dead-letters/{dead_letter.id}/replay/", {}, format="json")
        self.assertEqual(replay.status_code, 201)

        replayed_event = OutboxEvent.objects.get(id=replay.data["replayed_outbox_event_id"])
        self.assertEqual(replayed_event.status, OutboxEvent.Status.PENDING)
        self.assertEqual(replayed_event.event_type, dead_letter.event_type)

        dead_letter.refresh_from_db()
        self.assertEqual(dead_letter.metadata.get("replay_count"), 1)
        self.assertEqual(dead_letter.metadata.get("last_replayed_outbox_event_id"), replayed_event.id)

    def test_ops_summary_includes_outbox_constraints_and_conflicts(self):
        WebhookTarget.objects.create(
            url="https://hooks.example/ops-summary",
            description="Summary Hook",
            is_active=True,
            secret="ops-secret",
            timeout_seconds=5,
            failure_threshold=2,
            open_seconds=30,
            created_by=self.admin,
            updated_by=self.admin,
        )
        OutboxEvent.objects.create(
            event_type="request.created",
            aggregate_type="booking_request",
            aggregate_id="1",
            payload={"request_id": 1},
            status=OutboxEvent.Status.PENDING,
        )
        OutboxDeadLetter.objects.create(
            event_type="booking.cancelled",
            aggregate_type="booking",
            aggregate_id="9",
            payload={"booking_id": 9},
            attempts=5,
            error_message="dlq",
        )
        BookingConflictIncident.objects.create(
            operation=BookingConflictIncident.Operation.CREATE,
            conflict_source=BookingConflictIncident.ConflictSource.APPLICATION_CHECK,
            resource=self.resource,
            event=self.event,
            organizer=self.organizer,
            requested_start_at=timezone.now() + timedelta(days=1),
            requested_end_at=timezone.now() + timedelta(days=1, hours=2),
            message="Conflict sample",
        )

        self.client.force_authenticate(self.organizer)
        forbidden = self.client.get("/api/scheduling/ops/summary/")
        self.assertEqual(forbidden.status_code, 403)

        self.client.force_authenticate(self.admin)
        summary = self.client.get("/api/scheduling/ops/summary/")
        self.assertEqual(summary.status_code, 200)
        self.assertIn("outbox_counts", summary.data)
        self.assertIn("constraints", summary.data)
        self.assertIn("webhooks", summary.data)
        self.assertIn("recent_conflict_incidents", summary.data)
        self.assertGreaterEqual(summary.data.get("dead_letter_count", 0), 1)


class InstantModeHoldCapacityTests(TestCase):
    """Walk finding 1: does an instant-mode approval reserve the capacity it holds?

    `approve_request` creates a CheckoutSession inside `if is_instant_mode:` (services.py:791)
    without calling `_reserve_capacity`, whose only callers are `create_booking`,
    `start_checkout_session` and `reschedule_booking`. These tests establish what that costs.
    """

    def setUp(self):
        self.client = APIClient()
        self.organizer = self._make_user("instant_organizer", "organizer")
        self.organizer_two = self._make_user("instant_organizer_two", "organizer")
        self.provider = self._make_user("instant_provider", "vendor")

        self.event_draft = EventDraft.objects.create(
            organizer=self.organizer,
            current_step="step3",
            data={"steps": publishable_steps(name="Instant Draft")},
        )
        self.event_draft_two = EventDraft.objects.create(
            organizer=self.organizer_two,
            current_step="step3",
            data={"steps": publishable_steps(name="Approval Draft")},
        )

        self.resource = MarketplaceResource.objects.create(
            owner=self.provider,
            resource_type=MarketplaceResource.ResourceType.VENDOR,
            display_name="Instant Vendor",
            timezone="UTC",
            city="Johannesburg",
            is_active=True,
        )

        self.start_at = timezone.now() + timedelta(days=14)
        self.end_at = self.start_at + timedelta(hours=4)

    @staticmethod
    def _make_user(username, user_type):
        from users.models import CustomUser

        return CustomUser.objects.create_user(
            username=username,
            password="test-pass-123",
            user_type=user_type,
            email=f"{username}@example.com",
        )

    def _set_policy(self, booking_mode, hold_minutes=30):
        ResourcePolicy.objects.update_or_create(
            resource=self.resource,
            defaults={
                "booking_mode": booking_mode,
                "min_notice_hours": 0,
                "max_horizon_days": 365,
                "requires_deposit": False,
                "checkout_hold_minutes": hold_minutes,
            },
        )

    def _make_slot(self, capacity_total):
        slot, _ = AvailabilitySlot.objects.update_or_create(
            resource=self.resource,
            start_at=self.start_at,
            end_at=self.end_at,
            defaults={
                "capacity_total": capacity_total,
                "capacity_reserved": 0,
                "is_bookable": True,
            },
        )
        return slot

    def _request_and_approve(self, organizer, event_draft):
        self.client.force_authenticate(organizer)
        create_response = self.client.post(
            "/api/scheduling/requests/create/",
            {
                "event_draft_id": event_draft.id,
                "resource_id": self.resource.id,
                "start_at": self.start_at.isoformat(),
                "end_at": self.end_at.isoformat(),
                "attendee_count": 1,
                "message": "Please confirm",
            },
            format="json",
        )
        self.assertEqual(create_response.status_code, 201)
        request_id = create_response.data["id"]

        self.client.force_authenticate(self.provider)
        approve_response = self.client.post(
            f"/api/scheduling/requests/{request_id}/approve/",
            {"provider_message": "Accepted"},
            format="json",
        )
        self.assertEqual(approve_response.status_code, 200)
        return BookingRequest.objects.get(id=request_id)

    def test_instant_mode_approval_reserves_the_capacity_it_holds(self):
        """The hold exists and the counter moves with it."""
        self._set_policy(ResourcePolicy.BookingMode.INSTANT)
        slot = self._make_slot(capacity_total=1)

        booking_request = self._request_and_approve(self.organizer, self.event_draft)

        # The hold is real: a session exists, is active, and has a running clock.
        self.assertIsNotNone(booking_request.checkout_session_id)
        session = CheckoutSession.objects.get(id=booking_request.checkout_session_id)
        self.assertEqual(session.status, CheckoutSession.Status.ACTIVE)
        self.assertIsNotNone(booking_request.draft_hold_expires_at)

        # The capacity it is supposedly holding was never taken.
        slot.refresh_from_db()
        self.assertEqual(
            slot.capacity_reserved,
            1,
            "an instant-mode hold must reserve the capacity it holds, like any other checkout",
        )

    def test_approval_required_mode_does_reserve_when_checkout_starts(self):
        """The contrast case: the same slot, reserved properly through start_checkout."""
        self._set_policy(ResourcePolicy.BookingMode.APPROVAL_REQUIRED)
        slot = self._make_slot(capacity_total=1)

        booking_request = self._request_and_approve(self.organizer, self.event_draft)
        self.assertIsNone(booking_request.checkout_session_id)

        self.client.force_authenticate(self.organizer)
        response = self.client.post(
            "/api/scheduling/checkout-sessions/start/",
            {"event_draft_id": self.event_draft.id, "request_ids": [booking_request.id]},
            format="json",
            HTTP_IDEMPOTENCY_KEY="instant-contrast-1",
        )
        self.assertEqual(response.status_code, 201)

        slot.refresh_from_db()
        self.assertEqual(slot.capacity_reserved, 1)

    def test_expiring_an_instant_hold_releases_capacity_it_never_took(self):
        """Expiring an instant hold leaves another organizer's live reservation alone.

        The instant-mode branch of `approve_request` reserves the capacity it holds, so expiry
        releases exactly what that hold took and nothing else. This is the invariant that decides
        whether `expire_checkout_holds` is safe to schedule.
        """
        slot = self._make_slot(capacity_total=2)

        # A genuine reservation, taken the normal way, by a different organizer.
        self._set_policy(ResourcePolicy.BookingMode.APPROVAL_REQUIRED)
        genuine_request = self._request_and_approve(self.organizer_two, self.event_draft_two)
        self.client.force_authenticate(self.organizer_two)
        start_response = self.client.post(
            "/api/scheduling/checkout-sessions/start/",
            {"event_draft_id": self.event_draft_two.id, "request_ids": [genuine_request.id]},
            format="json",
            HTTP_IDEMPOTENCY_KEY="instant-genuine-1",
        )
        self.assertEqual(start_response.status_code, 201)
        slot.refresh_from_db()
        self.assertEqual(slot.capacity_reserved, 1, "the genuine checkout should hold one seat")
        genuine_session_id = genuine_request.__class__.objects.get(
            id=genuine_request.id
        ).checkout_session_id

        # An instant-mode hold on the same slot, which reserves nothing.
        self._set_policy(ResourcePolicy.BookingMode.INSTANT)
        instant_request = self._request_and_approve(self.organizer, self.event_draft)
        slot.refresh_from_db()
        self.assertEqual(
            slot.capacity_reserved, 2, "the instant hold takes the second seat"
        )

        # Let only the instant hold's clock run out, then run the command that has no runner.
        instant_session = CheckoutSession.objects.get(id=instant_request.checkout_session_id)
        CheckoutSession.objects.filter(id=instant_session.id).update(
            hold_expires_at=timezone.now() - timedelta(minutes=1)
        )
        expired = expire_checkout_sessions()
        self.assertEqual(expired, 1)

        # The genuine reservation is untouched and still active.
        genuine_session = CheckoutSession.objects.get(id=genuine_session_id)
        self.assertEqual(genuine_session.status, CheckoutSession.Status.ACTIVE)

        slot.refresh_from_db()
        self.assertEqual(
            slot.capacity_reserved,
            1,
            "expiry released only the instant hold's own seat: "
            f"capacity_reserved is {slot.capacity_reserved}, and the other organizer's active "
            "checkout must still hold one",
        )


class ResourceOwnerFilterTests(TestCase):
    def setUp(self):
        from users.models import CustomUser

        self.owner = CustomUser.objects.create_user(username="filter_owner", password="pw12345!")
        self.other = CustomUser.objects.create_user(username="filter_other", password="pw12345!")
        self.resource = MarketplaceResource.objects.create(
            owner=self.owner,
            resource_type=MarketplaceResource.ResourceType.VENDOR,
            display_name="Owner Listing",
            timezone="UTC",
            city="Johannesburg",
            is_active=True,
        )
        MarketplaceResource.objects.create(
            owner=self.other,
            resource_type=MarketplaceResource.ResourceType.VENDOR,
            display_name="Other Listing",
            timezone="UTC",
            city="Cape Town",
            is_active=True,
        )
        self.client = APIClient()
        self.client.force_authenticate(self.owner)

    def test_non_numeric_owner_id_returns_400(self):
        response = self.client.get("/api/scheduling/resources/", {"owner_id": "undefined"})

        self.assertEqual(response.status_code, 400)
        self.assertIn("owner_id", response.data)

    def test_numeric_owner_id_returns_only_that_owners_listings(self):
        response = self.client.get("/api/scheduling/resources/", {"owner_id": self.owner.id})

        self.assertEqual(response.status_code, 200)
        rows = response.data["results"] if isinstance(response.data, dict) else response.data
        self.assertEqual([row["id"] for row in rows], [self.resource.id])


class MaterializeSlotsCommandTests(TestCase):
    def setUp(self):
        from users.models import CustomUser

        self.today = timezone.localdate()
        self.owner = CustomUser.objects.create_user(username="slots_owner", password="pw12345!")
        self.covered = self._make_listing("Covered Listing")
        self.short_rule = self._make_listing("Short Rule Listing")
        self.no_rule = self._make_listing("No Rule Listing")
        self._make_rule(self.covered, effective_end_date=None)
        self._make_rule(self.short_rule, effective_end_date=self.today + timedelta(days=10))

    def _make_listing(self, name):
        return MarketplaceResource.objects.create(
            owner=self.owner,
            resource_type=MarketplaceResource.ResourceType.VENDOR,
            display_name=name,
            timezone="UTC",
            city="Johannesburg",
            is_active=True,
        )

    def _make_rule(self, resource, effective_end_date):
        return AvailabilityRule.objects.create(
            resource=resource,
            name=f"{resource.display_name} rule",
            timezone="UTC",
            frequency=AvailabilityRule.Frequency.DAILY,
            effective_start_date=self.today,
            effective_end_date=effective_end_date,
            local_start_time=time(10, 0),
            local_end_time=time(12, 0),
            capacity=1,
        )

    def test_extends_sixty_days_and_names_listings_it_cannot_reach(self):
        from io import StringIO

        from django.core.management import call_command

        output = StringIO()
        call_command("materialize_availability_slots", "--days", "60", stdout=output)

        last_slot = AvailabilitySlot.objects.filter(resource=self.covered).order_by("-start_at").first()
        self.assertEqual(last_slot.start_at.date(), self.today + timedelta(days=60))
        text = output.getvalue()
        self.assertIn(f"id={self.short_rule.id} Short Rule Listing", text)
        self.assertIn(f"id={self.no_rule.id} No Rule Listing", text)
        self.assertNotIn(f"id={self.covered.id} Covered Listing", text)
