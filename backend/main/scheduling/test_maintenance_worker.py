import signal
from datetime import time, timedelta
from io import StringIO
from unittest import mock

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase
from django.utils import timezone

from events.models import Event

from .models import AvailabilityRule, AvailabilitySlot, BookingRequest, MarketplaceResource

WORKER = "scheduling.management.commands.expire_and_materialize"


class MaintenanceWorkerTests(TestCase):
    def setUp(self):
        for signal_number in (signal.SIGINT, signal.SIGTERM):
            self.addCleanup(signal.signal, signal_number, signal.getsignal(signal_number))
        self.owner = get_user_model().objects.create_user(username="worker_owner", password="pw12345!")
        self.resource = MarketplaceResource.objects.create(
            owner=self.owner,
            resource_type=MarketplaceResource.ResourceType.VENDOR,
            display_name="Worker Vendor",
            timezone="UTC",
            city="Johannesburg",
            is_active=True,
        )
        self.today = timezone.localdate()
        AvailabilityRule.objects.create(
            resource=self.resource,
            name="Daily",
            timezone="UTC",
            frequency=AvailabilityRule.Frequency.DAILY,
            effective_start_date=self.today,
            local_start_time=time(9, 0),
            local_end_time=time(17, 0),
            capacity=2,
        )

    def run_one_cycle(self, *args):
        output = StringIO()
        errors = StringIO()
        with mock.patch(f"{WORKER}.time.sleep", side_effect=lambda _seconds: signal.raise_signal(signal.SIGTERM)):
            call_command("expire_and_materialize", "--interval", "1", *args, stdout=output, stderr=errors)
        return output.getvalue(), errors.getvalue()

    def slots(self):
        return AvailabilitySlot.objects.filter(resource=self.resource)

    def test_one_cycle_writes_slots_90_days_ahead(self):
        output, _errors = self.run_one_cycle()

        last = self.slots().order_by("-start_at").first()
        self.assertEqual(self.slots().count(), 91)
        self.assertEqual(last.start_at.date(), self.today + timedelta(days=90))
        self.assertIn("created 91 slots", output)

    def test_the_horizon_can_be_set(self):
        self.run_one_cycle("--slot-days", "10")

        self.assertEqual(self.slots().count(), 11)

    def test_a_second_cycle_adds_nothing(self):
        self.run_one_cycle()
        count = self.slots().count()

        output, _errors = self.run_one_cycle()

        self.assertEqual(self.slots().count(), count)
        self.assertNotIn("created", output)

    def test_a_slot_the_provider_closed_stays_closed(self):
        self.run_one_cycle()
        slot = self.slots().order_by("start_at")[3]
        AvailabilitySlot.objects.filter(id=slot.id).update(is_bookable=False, capacity_total=5)
        slot.refresh_from_db()
        version = slot.version

        self.run_one_cycle()

        slot.refresh_from_db()
        self.assertFalse(slot.is_bookable)
        self.assertEqual(slot.capacity_total, 5)
        self.assertEqual(slot.version, version)

    def test_a_slot_failure_does_not_stop_stale_requests_expiring(self):
        organizer = get_user_model().objects.create_user(username="worker_organizer", password="pw12345!")
        event = Event.objects.create(
            user=organizer,
            organizer=organizer,
            name="Worker Event",
            date=self.today + timedelta(days=30),
            status="published",
            is_draft=False,
        )
        start = timezone.now() + timedelta(days=30)
        stale = BookingRequest.objects.create(
            event=event,
            organizer=organizer,
            resource=self.resource,
            requested_start_at=start,
            requested_end_at=start + timedelta(hours=4),
            status=BookingRequest.Status.PENDING,
            expires_at=timezone.now() - timedelta(hours=1),
        )

        with mock.patch(f"{WORKER}.materialize_availability_slots", side_effect=RuntimeError("slot failure"), create=True):
            _output, errors = self.run_one_cycle()

        stale.refresh_from_db()
        self.assertEqual(stale.status, BookingRequest.Status.EXPIRED)
        self.assertIn("slot failure", errors)
