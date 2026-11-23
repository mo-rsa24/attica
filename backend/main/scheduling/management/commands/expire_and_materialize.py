"""
Periodic maintenance daemon.

Expires stale pending requests and writes missing availability slots on a fixed
interval, alongside the outbox worker, so all background scheduling jobs can be
supervised as a single process group. Slots that already exist are left as they
are, so a slot a provider closed by hand stays closed.

Usage:
    python manage.py expire_and_materialize
    python manage.py expire_and_materialize --interval 300 --slot-days 90
"""

import signal
import time

from django.core.management.base import BaseCommand
from django.utils import timezone

from scheduling.models import BookingRequest
from scheduling.services import materialize_availability_slots


class Command(BaseCommand):
    help = "Periodic maintenance: expire stale requests and materialize availability slots."

    def add_arguments(self, parser):
        parser.add_argument(
            "--interval",
            type=int,
            default=300,
            help="Seconds between maintenance cycles (default: 300 = 5 min).",
        )
        parser.add_argument(
            "--slot-days",
            type=int,
            default=90,
            help="Days ahead to keep availability slots written (default: 90).",
        )

    def handle(self, *args, **options):
        interval = options["interval"]
        slot_days = options["slot_days"]
        self._running = True

        def _stop(signum, frame):
            self.stdout.write(self.style.WARNING("Shutting down maintenance worker…"))
            self._running = False

        signal.signal(signal.SIGINT, _stop)
        signal.signal(signal.SIGTERM, _stop)

        self.stdout.write(
            self.style.SUCCESS(f"Maintenance worker started — interval={interval}s")
        )

        while self._running:
            try:
                # Expire stale PENDING requests
                expired = BookingRequest.objects.filter(
                    status=BookingRequest.Status.PENDING,
                    expires_at__lt=timezone.now(),
                ).update(status=BookingRequest.Status.EXPIRED)
                if expired:
                    self.stdout.write(f"[maintenance] expired {expired} stale requests")
            except Exception as exc:  # noqa: BLE001
                self.stderr.write(self.style.ERROR(f"[maintenance] expire error: {exc}"))

            try:
                result = materialize_availability_slots(horizon_days=slot_days, create_only=True)
                if result["slots_created"]:
                    self.stdout.write(
                        f"[maintenance] created {result['slots_created']} slots through {result['range_end']}"
                    )
            except Exception as exc:  # noqa: BLE001
                self.stderr.write(self.style.ERROR(f"[maintenance] slot error: {exc}"))

            for _ in range(interval * 2):
                if not self._running:
                    break
                time.sleep(0.5)

        self.stdout.write(self.style.SUCCESS("Maintenance worker stopped."))
