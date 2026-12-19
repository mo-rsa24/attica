"""Job B rows; fixtures are shared with the existing deposit retry tests."""
from datetime import timedelta
from unittest.mock import patch

from django.test import TestCase, override_settings
from django.utils import timezone

from events.models import Event
from . import services as svc
from . import test_deposit_retry as fixtures
from .exceptions import ConflictError, TransitionError
from .models import AvailabilitySlot, Booking, BookingRequest, CheckoutSession, DepositAttempt, ResourcePolicy


@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class BookingCasesTests(TestCase):
    setUp = fixtures.DepositRetryTests.setUp
    _make_draft = staticmethod(fixtures.DepositRetryTests._make_draft)
    _accepted_request = fixtures.DepositRetryTests._accepted_request
    _hold = fixtures.DepositRetryTests._hold
    _held_request = fixtures.DepositRetryTests._held_request
    _pay = fixtures.DepositRetryTests._pay

    def pending(self):
        return svc.create_request(organizer=self.organizer, event_draft=self.draft,
                                  resource=self.resource, start_at=self.start_at,
                                  end_at=self.end_at, attendee_count=1)[0]

    def status(self, row, expected):
        row.refresh_from_db()
        self.assertEqual(row.status, expected)

    def counter(self):
        request = self.pending()
        svc.counter_propose(reviewer=self.provider, booking_request=request,
                            counter_start_at=self.start_at + timedelta(days=1),
                            counter_end_at=self.end_at + timedelta(days=1))
        return request

    def publish(self):
        event = Event.objects.create(user=self.organizer, organizer=self.organizer,
                                     name="Published", date=self.start_at.date())
        return svc.finalize_draft_bookings(draft=self.draft, published_event=event, organizer=self.organizer)

    def booked(self):
        request = self._held_request(lapsed=False)
        self.assertEqual(self._pay(request.checkout_session_id, key=f"pay-{request.checkout_session_id}").status_code, 200)
        self.publish()
        return Booking.objects.get(source_request=request)

    def test_R1_send_draft_request(self):
        # R1: organizer, draft -> pending.
        self.status(self.pending(), "pending")

    def test_R2_approve_moves_pending_to_approved(self):
        # R2: provider, pending -> approved.
        request = self.pending()
        svc.approve_request(reviewer=self.provider, booking_request=request)
        self.status(request, "approved")

    def test_R3_decline(self):
        # R3: provider, pending -> declined.
        request = self.pending()
        svc.decline_request(reviewer=self.provider, booking_request=request)
        self.status(request, "declined")

    def test_R4_counter_propose(self):
        # R4: provider, pending -> counter_proposed.
        self.status(self.counter(), "counter_proposed")

    def test_R5_accept_counter(self):
        # R5: organizer, counter_proposed -> approved at the new window.
        request = self.counter()
        svc.accept_counter(organizer=self.organizer, booking_request=request)
        self.status(request, "approved")
        self.assertEqual((request.requested_start_at, request.requested_end_at),
                         (self.start_at + timedelta(days=1), self.end_at + timedelta(days=1)))

    def test_R6_reject_counter(self):
        # R6: organizer, counter_proposed -> declined.
        request = self.counter()
        svc.reject_counter(organizer=self.organizer, booking_request=request)
        self.status(request, "declined")

    def test_R7_withdraw(self):
        # R7: organizer, pending -> withdrawn.
        request = self.pending()
        svc.withdraw_request(organizer=self.organizer, booking_request=request)
        self.status(request, "withdrawn")

    def test_R8_deadline_passes(self):
        # R8: system, pending -> expired.
        request = self.pending()
        BookingRequest.objects.filter(pk=request.pk).update(expires_at=timezone.now() - timedelta(seconds=1))
        self.assertEqual(svc.expire_pending_requests(), 1)
        self.status(request, "expired")

    def test_R9_wrong_state(self):
        # R9: provider/organizer, declined/approved -> refused with unchanged status.
        request = self.pending()
        svc.decline_request(reviewer=self.provider, booking_request=request)
        with self.assertRaises(TransitionError):
            svc.approve_request(reviewer=self.provider, booking_request=request)
        self.status(request, "declined")
        request = self.pending()
        svc.approve_request(reviewer=self.provider, booking_request=request)
        with self.assertRaises(TransitionError):
            svc.withdraw_request(organizer=self.organizer, booking_request=request)
        self.status(request, "approved")

    def test_R10_other_user(self):
        # R10: other user, pending/counter_proposed -> HTTP 403, unchanged.
        request = self.pending()
        self.client.force_authenticate(self.rival)
        for action in ("approve", "decline", "withdraw", "counter"):
            response = self.client.post(f"/api/scheduling/requests/{request.pk}/{action}/", {}, format="json")
            self.assertEqual(response.status_code, 403, action)
            self.status(request, "pending")
        svc.counter_propose(reviewer=self.provider, booking_request=request,
                            counter_start_at=self.start_at, counter_end_at=self.end_at)
        for action in ("accept-counter", "reject-counter"):
            response = self.client.post(f"/api/scheduling/requests/{request.pk}/{action}/", {}, format="json")
            self.assertEqual(response.status_code, 403, action)
            self.status(request, "counter_proposed")

    def test_C1_start_checkout(self):
        # C1: organizer, approved -> 30 minute active hold with reserved slot.
        before = timezone.now()
        request = self._held_request(lapsed=False)
        session = request.checkout_session
        self.status(session, "active")
        self.assertGreaterEqual(session.hold_expires_at, before + timedelta(minutes=30))
        self.assertLessEqual(session.hold_expires_at, timezone.now() + timedelta(minutes=30))
        self.slot.refresh_from_db()
        self.assertEqual(self.slot.capacity_reserved, 1)

    def test_C2_same_checkout(self):
        # C2: organizer, active hold -> same session.
        request = self._held_request(lapsed=False)
        self.assertEqual(self._hold(self.draft, request).data["id"], request.checkout_session_id)
        self.assertEqual(CheckoutSession.objects.count(), 1)

    def test_C3_other_organizer_holds_time(self):
        # C3: organizer, time held by rival -> conflict with unchanged request.
        request = self._accepted_request(self.organizer, self.draft)
        rival_draft = self._make_draft(self.rival, "Rival")
        rival = self._accepted_request(self.rival, rival_draft)
        self.assertEqual(self._hold(rival_draft, rival).status_code, 201)
        with self.assertRaises(ConflictError):
            svc.start_checkout_session(organizer=self.organizer, event_draft=self.draft, request_ids=[request.pk])
        self.status(request, "approved")

    def test_C4_unapproved_checkout(self):
        # C4: organizer, any unapproved state -> refused with unchanged status.
        request = self.pending()
        for state in BookingRequest.Status.values:
            if state == "approved":
                continue
            BookingRequest.objects.filter(pk=request.pk).update(status=state)
            with self.assertRaises(TransitionError):
                svc.start_checkout_session(organizer=self.organizer, event_draft=self.draft, request_ids=[request.pk])
            self.status(request, state)

    def test_C5_refresh(self):
        # C5: organizer, active hold -> later expiry.
        request = self._held_request(lapsed=False)
        session = request.checkout_session
        old = session.hold_expires_at
        with patch("django.utils.timezone.now", return_value=timezone.now() + timedelta(minutes=1)):
            svc.refresh_checkout_session(organizer=self.organizer, checkout_session=session)
        session.refresh_from_db()
        self.assertGreater(session.hold_expires_at, old)

    def test_C6_release(self):
        # C6: organizer, active hold -> released and free slot.
        request = self._held_request(lapsed=False)
        svc.release_checkout_session(actor=self.organizer, checkout_session=request.checkout_session)
        self.status(request.checkout_session, "released")
        self.slot.refresh_from_db()
        self.assertEqual(self.slot.capacity_reserved, 0)

    def test_C7_lapse(self):
        # C7: system, active hold -> expired and free slot.
        request = self._held_request()
        self.assertEqual(svc.expire_checkout_sessions(), 1)
        self.status(request.checkout_session, "expired")
        self.slot.refresh_from_db()
        self.assertEqual(self.slot.capacity_reserved, 0)

    def test_D1_no_deposit(self):
        # D1: organizer, active hold without deposit policy -> publish confirmed.
        ResourcePolicy.objects.filter(resource=self.resource).update(requires_deposit=False, publish_requires_mock_deposit=False)
        request = self._held_request(lapsed=False)
        self.assertEqual(self.publish()["finalized_request_ids"], [request.pk])
        self.status(Booking.objects.get(source_request=request), "confirmed")
        self.assertFalse(DepositAttempt.objects.exists())

    def test_D7_payment_idempotency(self):
        # D7: organizer, active hold -> duplicate key records one payment.
        request = self._held_request(lapsed=False)
        for _ in range(2):
            self.assertEqual(self._pay(request.checkout_session_id, key="same").status_code, 200)
        self.assertEqual(DepositAttempt.objects.filter(status="accepted").count(), 1)

    def test_D8_other_user_payment(self):
        # D8: other user, active hold -> HTTP 403 with unchanged status.
        request = self._held_request(lapsed=False)
        self.client.force_authenticate(self.rival)
        self.assertEqual(self._pay(request.checkout_session_id).status_code, 403)
        self.status(request.checkout_session, "active")
        self.status(request, "approved")
        self.assertFalse(DepositAttempt.objects.exists())

    def test_B1_paid_publish(self):
        # B1: organizer, paid hold -> confirmed booking.
        self.status(self.booked(), "confirmed")

    def test_B2_unpaid_publish(self):
        # B2: organizer, unpaid required hold -> skipped, approved request retained.
        request = self._held_request(lapsed=False)
        self.assertEqual(self.publish()["skipped_request_ids"], [request.pk])
        self.status(request, "approved")
        self.assertEqual(request.event_draft_id, self.draft.pk)
        self.assertFalse(Booking.objects.exists())

    def test_B3_competing_organizers(self):
        # B3: both organizers, approved same slot -> one booking, rival refused.
        rival_draft = self._make_draft(self.rival, "Rival")
        rival = self._accepted_request(self.rival, rival_draft)
        self.booked()
        with self.assertRaises(ConflictError):
            svc.start_checkout_session(organizer=self.rival, event_draft=rival_draft, request_ids=[rival.pk])
        self.status(rival, "approved")
        self.assertEqual(Booking.objects.count(), 1)

    def test_B4_cancel(self):
        # B4: organizer or provider, confirmed -> cancelled, slots free.
        for actor in (self.organizer, self.provider):
            booking = self.booked()
            svc.cancel_booking(actor=actor, booking=booking)
            self.status(booking, "cancelled")
            self.slot.refresh_from_db()
            self.assertEqual(self.slot.capacity_reserved, 0)

    def test_B5_reschedule(self):
        # B5: organizer, confirmed -> new free window, refused if taken.
        booking = self.booked()
        new_start, new_end = self.start_at + timedelta(days=1), self.end_at + timedelta(days=1)
        slot = AvailabilitySlot.objects.create(resource=self.resource, start_at=new_start, end_at=new_end, capacity_total=1)
        svc.reschedule_booking(actor=self.organizer, booking=booking, new_start_at=new_start, new_end_at=new_end)
        booking.refresh_from_db()
        self.assertEqual((booking.start_at, booking.end_at), (new_start, new_end))
        other = self.booked()
        with self.assertRaises(ConflictError):
            svc.reschedule_booking(actor=self.organizer, booking=other, new_start_at=new_start, new_end_at=new_end)
        self.status(other, "confirmed")
        self.assertEqual((other.start_at, other.end_at), (self.start_at, self.end_at))
        slot.refresh_from_db()
        self.assertEqual(slot.capacity_reserved, 1)

    def test_B6_complete_only_once_started(self):
        # B6: provider, confirmed -> refused before start; completed after start.
        booking = self.booked()
        with patch("django.utils.timezone.now", return_value=booking.start_at - timedelta(seconds=1)):
            with self.assertRaises(TransitionError):
                svc.complete_booking(actor=self.provider, booking=booking)
        self.status(booking, "confirmed")
        with patch("django.utils.timezone.now", return_value=booking.start_at + timedelta(seconds=1)):
            svc.complete_booking(actor=self.provider, booking=booking)
        self.status(booking, "completed")
