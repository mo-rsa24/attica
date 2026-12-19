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
from notifications.models import Notification
from .models import AuditLog, DepositAttempt, IdempotencyRecord, OutboxEvent


class DepositRetryTests(TestCase):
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
                "requires_deposit": True,
                "deposit_type": ResourcePolicy.DepositType.FIXED_AMOUNT,
                "deposit_value": "250.00",
                "checkout_hold_minutes": 30,
                "publish_requires_mock_deposit": True,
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

    def _pay(self, session_id, last4="4242", key="payment-try"):
        return self.client.post(
            f"/api/scheduling/checkout-sessions/{session_id}/complete-mock-deposit/",
            {"card_brand": "visa", "card_last4": last4, "card_expiry_month": 12,
             "card_expiry_year": timezone.now().year + 1},
            format="json", HTTP_IDEMPOTENCY_KEY=key,
        )

    def test_accepted_card_pays_and_records_one_accepted_attempt(self):
        request = self._held_request(lapsed=False)
        response = self._pay(request.checkout_session_id)
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["is_paid"])
        self.assertEqual(response.data["deposit_attempts"], 1)
        self.assertEqual(response.data["last_decline_code"], "")
        attempt = DepositAttempt.objects.get(checkout_session_id=request.checkout_session_id)
        self.assertEqual((attempt.status, attempt.decline_code, attempt.card_brand, attempt.card_last4),
                         ("accepted", "", "visa", "4242"))
        replay = self._pay(request.checkout_session_id)
        self.assertEqual(replay.status_code, 200)
        self.assertEqual(DepositAttempt.objects.count(), 1)

    def test_card_0002_declines_without_changing_the_hold_requests_or_notifications(self):
        request = self._held_request(lapsed=False)
        session = CheckoutSession.objects.get(id=request.checkout_session_id)
        expires_at, request_status = session.hold_expires_at, request.status
        notifications = Notification.objects.filter(recipient=self.provider).count()
        response = self._pay(session.id, "0002")
        self.assertEqual(response.status_code, 402)
        self.assertEqual(response.data, {"detail": "Your card was declined.", "code": "card_declined", "attempts": 1})
        attempt = DepositAttempt.objects.get(checkout_session=session)
        self.assertEqual((attempt.status, attempt.decline_code, attempt.card_last4), ("declined", "card_declined", "0002"))
        session.refresh_from_db()
        request.refresh_from_db()
        self.assertEqual((session.status, session.hold_expires_at, session.paid_at), ("active", expires_at, None))
        self.assertEqual(request.status, request_status)
        self.assertEqual(Notification.objects.filter(recipient=self.provider).count(), notifications)
        self.assertFalse(IdempotencyRecord.objects.filter(endpoint="scheduling.checkout.mock_deposit").exists())
        audit = AuditLog.objects.get(action="checkout.deposit_declined", target_id=str(session.id))
        self.assertEqual(audit.after_data, {"decline_code": "card_declined", "attempts": 1})
        event = OutboxEvent.objects.get(event_type="checkout.deposit_declined", aggregate_id=str(session.id))
        self.assertEqual(event.payload, {"checkout_session_id": session.id, "decline_code": "card_declined", "attempts": 1})
        detail = self.client.get(f"/api/scheduling/checkout-sessions/{session.id}/")
        self.assertEqual((detail.data["deposit_attempts"], detail.data["last_decline_code"]), (1, "card_declined"))

    def test_card_9995_declines_with_insufficient_funds(self):
        request = self._held_request(lapsed=False)
        response = self._pay(request.checkout_session_id, "9995")
        self.assertEqual(response.status_code, 402)
        self.assertEqual(response.data["code"], "insufficient_funds")
        self.assertEqual(DepositAttempt.objects.get().decline_code, "insufficient_funds")

    def test_declined_card_then_good_card_pays_and_records_both_attempts_in_order(self):
        request = self._held_request(lapsed=False)
        self.assertEqual(self._pay(request.checkout_session_id, "0002").status_code, 402)
        response = self._pay(request.checkout_session_id, "4242")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["is_paid"])
        self.assertEqual(response.data["deposit_attempts"], 2)
        self.assertEqual(list(DepositAttempt.objects.order_by("created_at", "id").values_list("status", flat=True)),
                         ["declined", "accepted"])

    def test_lapsed_hold_refuses_payment_without_an_attempt_and_can_be_held_again(self):
        request = self._held_request()
        response = self._pay(request.checkout_session_id)
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.data["detail"], "This checkout session has already expired.")
        self.assertFalse(DepositAttempt.objects.exists())
        restarted = self._hold(self.draft, request)
        self.assertEqual(restarted.status_code, 201)
        self.assertNotEqual(restarted.data["id"], request.checkout_session_id)
        self.assertTrue(restarted.data["is_active"])

    def test_holding_again_conflicts_when_another_organizer_took_the_slot(self):
        request = self._held_request()
        rival_draft = self._make_draft(self.rival, "Rival Event")
        rival_request = self._accepted_request(self.rival, rival_draft)
        self.assertEqual(self._hold(rival_draft, rival_request).status_code, 201)
        self.client.force_authenticate(self.organizer)
        self.assertEqual(self._hold(self.draft, request).status_code, 409)

    def test_another_organizer_cannot_pay_and_records_no_attempt(self):
        request = self._held_request(lapsed=False)
        self.client.force_authenticate(self.rival)
        self.assertEqual(self._pay(request.checkout_session_id).status_code, 403)
        self.assertFalse(DepositAttempt.objects.exists())
