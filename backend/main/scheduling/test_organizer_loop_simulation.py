"""Deterministic service walk. Only random actions contribute to coverage counts."""
import random
import time
from collections import Counter
from datetime import timedelta
from itertools import combinations
from unittest.mock import patch

from django.db import transaction
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from events.models import Event
from . import services as svc
from . import test_deposit_retry as fixtures
from . import tests as workflow_fixtures
from .exceptions import DepositDeclinedError, SchedulingError
from .models import AvailabilitySlot, Booking, BookingRequest, CheckoutSession, DepositAttempt, MarketplaceResource, ResourcePolicy

SEEDS = (3, 11, 19, 29, 41, 53, 67, 79, 97, 109, 127, 149, 163,
         181, 199, 211, 229, 251, 269, 283, 307, 331, 353, 379, 401)
ACTIONS = (
    "create_request", "approve_request", "decline_request", "counter_propose",
    "accept_counter", "reject_counter", "withdraw_request", "start_checkout_session",
    "refresh_checkout_session", "release_checkout_session", "pay_accepted", "pay_0002",
    "pay_9995", "finalize_draft_bookings", "cancel_booking", "reschedule_booking",
    "complete_booking", "let_holds_lapse",
)


@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class OrganizerLoopSimulationTests(TestCase):
    _make_draft = staticmethod(fixtures.DepositRetryTests._make_draft)

    def setUp(self):
        fixtures.DepositRetryTests.setUp(self)
        self.provider_two = workflow_fixtures.SchedulingCheckoutWorkflowTests._make_user("venue_provider", "vendor")
        self.resource.resource_type = "artist"
        self.resource.save(update_fields=["resource_type"])
        venue = MarketplaceResource.objects.create(owner=self.provider_two, resource_type="venue",
                                                    display_name="Simulation Venue", timezone="UTC", is_active=True)
        ResourcePolicy.objects.create(resource=venue, min_notice_hours=0, max_horizon_days=365,
                                      booking_mode="approval_required", requires_deposit=False)
        self.resources = [self.resource, venue]
        self.actors = [self.organizer, self.rival, self.provider, self.provider_two]
        self.drafts = []
        self.events = {}
        # Reuse the existing world and create independent windows at each lifecycle stage.
        for resource in self.resources:
            for owner in (self.organizer, self.rival):
                for stage in range(6):
                    draft = self._make_draft(owner, f"Simulation {resource.pk}/{owner.pk}/{stage}")
                    self.drafts.append(draft)
                    self.events[draft.pk] = Event.objects.create(user=owner, organizer=owner,
                                                                name="Simulation", date=self.start_at.date())
                    start = self.start_at + timedelta(days=len(self.drafts))
                    AvailabilitySlot.objects.create(resource=resource, start_at=start, end_at=start + timedelta(hours=4),
                                                    capacity_total=1, is_bookable=True)
                    request = svc.create_request(organizer=owner, event_draft=draft, resource=resource,
                                                 start_at=start, end_at=start + timedelta(hours=4), attendee_count=1)[0]
                    if stage == 1:
                        svc.counter_propose(reviewer=resource.owner, booking_request=request,
                                            counter_start_at=start, counter_end_at=start + timedelta(hours=4))
                    elif stage >= 2:
                        svc.approve_request(reviewer=resource.owner, booking_request=request)
                        if stage >= 3:
                            session = svc.start_checkout_session(organizer=owner, event_draft=draft, request_ids=[request.pk])[0]
                            if stage >= 4:
                                self.pay(owner, session, "4242")
                            if stage == 5:
                                svc.finalize_draft_bookings(draft=draft, published_event=self.events[draft.pk], organizer=owner)

    @staticmethod
    def pay(actor, session, card):
        return svc.complete_checkout_mock_deposit(organizer=actor, checkout_session=session,
                                                 card_brand="visa", card_last4=card,
                                                 card_expiry_month=12, card_expiry_year=timezone.now().year + 1)

    @staticmethod
    def snapshot():
        return tuple(tuple(model.objects.order_by("pk").values_list("pk", "status"))
                     for model in (BookingRequest, CheckoutSession, Booking)) + (
                         AvailabilitySlot.objects.filter(capacity_reserved__gt=0).count(),)

    def act(self, action, rng):
        actor = rng.choice(self.actors)
        request = rng.choice(list(BookingRequest.objects.select_related("event_draft", "resource").order_by("pk")))
        session = rng.choice(list(CheckoutSession.objects.order_by("pk")))
        booking = rng.choice(list(Booking.objects.order_by("pk")))
        slot = rng.choice(list(AvailabilitySlot.objects.order_by("pk")))
        draft = rng.choice(self.drafts)
        if action == "create_request":
            svc.create_request(organizer=actor, event_draft=draft, resource=slot.resource,
                               start_at=slot.start_at, end_at=slot.end_at, attendee_count=1)
        elif action in ("approve_request", "decline_request"):
            getattr(svc, action)(reviewer=actor, booking_request=request)
        elif action == "counter_propose":
            svc.counter_propose(reviewer=actor, booking_request=request,
                                counter_start_at=slot.start_at, counter_end_at=slot.end_at)
        elif action in ("accept_counter", "reject_counter", "withdraw_request"):
            getattr(svc, action)(organizer=actor, booking_request=request)
        elif action == "start_checkout_session":
            svc.start_checkout_session(organizer=actor, event_draft=request.event_draft or draft, request_ids=[request.pk])
        elif action == "refresh_checkout_session":
            svc.refresh_checkout_session(organizer=actor, checkout_session=session)
        elif action == "release_checkout_session":
            svc.release_checkout_session(actor=actor, checkout_session=session)
        elif action.startswith("pay_"):
            self.pay(actor, session, {"pay_accepted": "4242", "pay_0002": "0002", "pay_9995": "9995"}[action])
        elif action == "finalize_draft_bookings":
            return svc.finalize_draft_bookings(draft=draft, published_event=self.events[draft.pk], organizer=actor)
        elif action == "cancel_booking":
            svc.cancel_booking(actor=actor, booking=booking)
        elif action == "reschedule_booking":
            svc.reschedule_booking(actor=actor, booking=booking, new_start_at=slot.start_at, new_end_at=slot.end_at)
        elif action == "complete_booking":
            # Exercise completion without waiting for real time or changing booking windows.
            with patch("django.utils.timezone.now", return_value=booking.end_at + timedelta(seconds=1)):
                svc.complete_booking(actor=actor, booking=booking)
        elif action == "let_holds_lapse":
            past = timezone.now() - timedelta(seconds=1)
            CheckoutSession.objects.filter(status="active").update(hold_expires_at=past)
            BookingRequest.objects.filter(status="pending").update(expires_at=past)
            svc.expire_checkout_sessions()
            svc.expire_pending_requests()

    def invariants(self):
        bookings = list(Booking.objects.select_related("source_request__checkout_session", "resource__policy"))
        requests = list(BookingRequest.objects.select_related("checkout_session"))
        sessions = list(CheckoutSession.objects.all())
        attempts = list(DepositAttempt.objects.all())
        active_bookings = [b for b in bookings if b.status in Booking.ACTIVE_STATES]
        held = [r for r in requests if r.checkout_session_id and r.checkout_session.status == "active"
                and r.checkout_session.hold_expires_at > timezone.now() and not r.checkout_released_at
                and not any(b.source_request_id == r.pk for b in bookings)]
        errors = []
        for a, b in combinations(active_bookings, 2):
            if a.resource_id == b.resource_id and a.start_at < b.end_at and b.start_at < a.end_at:
                errors.append("2: overlapping active bookings")
        for a, b in combinations(held, 2):
            if a.resource_id == b.resource_id and a.requested_start_at < b.requested_end_at and b.requested_start_at < a.requested_end_at:
                errors.append("3: overlapping checkout holds")
        # Slots have no session FK. Account for all live owners, allowing a released
        # window to have been legitimately reserved again by another session/booking.
        for slot in AvailabilitySlot.objects.all():
            owners = sum(b.resource_id == slot.resource_id and b.start_at < slot.end_at and slot.start_at < b.end_at
                         for b in bookings if b.status in (*Booking.ACTIVE_STATES, "completed"))
            owners += sum(r.resource_id == slot.resource_id and r.requested_start_at < slot.end_at
                          and slot.start_at < r.requested_end_at for r in held)
            if slot.capacity_reserved != owners:
                errors.append(f"4: reservation accounting slot={slot.pk} reserved={slot.capacity_reserved} owners={owners}")
        for session in sessions:
            accepted = any(a.checkout_session_id == session.pk and a.status == "accepted" for a in attempts)
            if bool(session.paid_at) != accepted:
                errors.append("5: paid_at differs from accepted attempt existence")
        for booking in bookings:
            request = booking.source_request
            if request is None or request.status != "approved":
                errors.append("6: created booking lacks approved source request")
            elif booking.resource.policy.requires_deposit and not (request.checkout_session_id and request.checkout_session.paid_at):
                errors.append("6: required deposit lacks paid session")
        return errors

    def test_seeded_organizer_loop(self):
        started = time.monotonic()
        successes = Counter({action: 0 for action in ACTIONS})
        permission_refusals = 0
        failures = []
        for seed in SEEDS:
            rng = random.Random(seed)
            # Roll back each seed to the same fixture, without deleting rows explicitly.
            with transaction.atomic():
                for step in range(120):
                    action = rng.choice(ACTIONS)
                    context = f"seed={seed} step={step} action={action}"
                    before = self.snapshot()
                    attempt_ids = set(DepositAttempt.objects.values_list("pk", flat=True))
                    paid_before = dict(CheckoutSession.objects.values_list("pk", "paid_at"))
                    refused = False
                    try:
                        result = self.act(action, rng)
                    except DepositDeclinedError:
                        refused = True
                        # A processed decline is a successful exercise of this mock outcome.
                        successes[action] += 1
                        new = list(DepositAttempt.objects.exclude(pk__in=attempt_ids))
                        if len(new) != 1 or new[0].status != "declined":
                            failures.append(f"{context}: 7: decline did not record exactly one declined attempt")
                        if dict(CheckoutSession.objects.values_list("pk", "paid_at")) != paid_before:
                            failures.append(f"{context}: 7: decline changed paid_at")
                    except (SchedulingError, ValidationError):
                        refused = True
                    except PermissionError as exc:
                        if action == "withdraw_request":
                            refused = True
                            permission_refusals += 1
                        else:
                            failures.append(f"{context}: unexpected {type(exc).__name__}: {exc}")
                    except Exception as exc:
                        # Record as a failure, never as an allowed refusal; finish all seeds
                        # so the report includes every observed invariant and coverage count.
                        failures.append(f"{context}: unexpected {type(exc).__name__}: {exc}")
                    else:
                        # Idempotent no-ops and skipped publishes are not coverage successes.
                        if action == "finalize_draft_bookings":
                            successes[action] += bool(result["finalized_request_ids"])
                        elif (self.snapshot() != before or
                                set(DepositAttempt.objects.values_list("pk", flat=True)) != attempt_ids or
                                action == "refresh_checkout_session"):
                            successes[action] += 1
                    if refused and self.snapshot() != before:
                        failures.append(f"{context}: 1: refused action changed statuses/reservations")
                    failures.extend(f"{context}: {error}" for error in self.invariants())
                transaction.set_rollback(True)
        print("\nOrganizer simulation action | successes", flush=True)
        for action in ACTIONS:
            print(f"{action} | {successes[action]}", flush=True)
        print(f"refused with built-in PermissionError (should be PolicyViolationError): {permission_refusals}", flush=True)
        print(f"Organizer simulation elapsed: {time.monotonic() - started:.2f}s", flush=True)
        for failure in failures:
            print(failure, flush=True)
        missing = [action for action in ACTIONS if not successes[action]]
        self.assertFalse(missing, f"Actions never succeeded: {missing}")
        self.assertEqual(len(failures), 0, f"{len(failures)} failures; first: {failures[:1]}")
