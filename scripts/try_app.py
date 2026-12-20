#!/usr/bin/env python3
"""Run the app on a private copy of the database, ready to click through.

    python3 -I scripts/try_app.py            # start; Ctrl-C stops it
    python3 -I scripts/try_app.py --fresh    # throw the test copy away first

The copy lives in ../attica-try. backend/main/db.sqlite3 is only read. Each test provider gets an
open slot every day for 90 days, so a request can be accepted without setting availability first.
"""
import os
import re
import shutil
import signal
import socket
import subprocess
import sys
import time
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
BACKEND = REPO / 'backend/main'
FRONTEND = Path(os.environ.get('ATTICA_FRONTEND') or REPO / 'frontend')  # another checkout's frontend, to try its changes
HOME = REPO.parent / 'attica-try'
PYTHON = '/home/molef/lobola/bin/python'
OPEN_SLOTS = """
from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo
from django.utils import timezone
from scheduling.models import AvailabilitySlot, MarketplaceResource
zone = ZoneInfo('Africa/Johannesburg')
today = timezone.localdate()
for resource in MarketplaceResource.objects.filter(owner__username__startswith='e2e-'):
    for offset in range(90):
        day = today + timedelta(days=offset)
        AvailabilitySlot.objects.get_or_create(
            resource=resource,
            start_at=datetime.combine(day, time(8, 0), zone),
            end_at=datetime.combine(day, time(23, 59), zone),
            defaults={'capacity_total': 1, 'is_bookable': True},
        )
"""

# Delivers notifications. Webhooks stay off, so the copy never posts to an outside address.
WORKER = """
import time, traceback
from scheduling.services import dispatch_outbox_events
while True:
    try:
        dispatch_outbox_events(consume_webhooks=False)
    except Exception:
        traceback.print_exc()
    time.sleep(5)
"""
STEPS = (
    '\nNormal window for the organizer, incognito window for everyone else.\n'
    'Switch person: http://localhost:5173/logout\n\n'
    '1. Log in as e2e-organizer.\n'
    '2. http://localhost:5173/events/new : Next week, click Saturday 18:00, name, 200 guests, Continue.\n'
    '3. Add a description. Where: request E2E Venue Hall.\n'
    '   Artists and Services: request E2E Artist and E2E Caterer.\n'
    '4. Incognito: e2e-venue, http://localhost:5173/provider-dashboard, Accept.\n'
    '   Same for e2e-artist and e2e-service.\n'
    '5. Organizer: Hold all 3, Review and publish, Publish now.\n'
    '6. Incognito: e2e-buyer, http://localhost:5173/events, search your event, Reserve a ticket.\n\n'
    'Something feels wrong? Write down the step number and what you saw.\n')


def copy_missing(source, target):
    """Copy a picture once, so uploads made while testing are never written over."""
    if not os.path.exists(target):
        shutil.copy2(source, target)


def busy(port):
    with socket.socket() as probe:
        return probe.connect_ex(('127.0.0.1', port)) == 0


def main():
    signal.signal(signal.SIGTERM, signal.default_int_handler)
    taken = [port for port in (8000, 5173) if busy(port)]
    if taken:
        sys.exit(f'Port {taken} is in use. Stop whatever is running there first.')
    database = HOME / 'db.sqlite3'
    if '--fresh' in sys.argv:
        database.unlink(missing_ok=True)
    (HOME / 'media').mkdir(parents=True, exist_ok=True)
    new = not database.exists()
    if new:
        shutil.copy(BACKEND / 'db.sqlite3', database)
    shutil.copytree(BACKEND / 'media', HOME / 'media', dirs_exist_ok=True, copy_function=copy_missing)
    (HOME / 'try_settings.py').write_text(
        'from main.settings import *\n'
        f'DATABASES["default"]["NAME"] = "{database}"\n'
        'CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}\n'
        'CHANNEL_LAYERS = {"default": {"BACKEND": "channels.layers.InMemoryChannelLayer"}}\n'
        'EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"\n'
        f'MEDIA_ROOT = "{HOME}/media"\n')
    env = {**os.environ, 'PYTHONPATH': f'{HOME}:{BACKEND}', 'DJANGO_SETTINGS_MODULE': 'try_settings', 'SENTRY_DSN': ''}
    for command in (['migrate', '--noinput'], ['seed_e2e'], ['shell', '-c', OPEN_SLOTS]):
        done = subprocess.run([PYTHON, 'manage.py', *command], cwd=BACKEND, env=env, capture_output=True, text=True)
        if done.returncode:
            sys.exit(f'{command[0]} failed:\n{done.stderr[-1500:]}')

    seed = (BACKEND / 'events/management/commands/seed_e2e.py').read_text()
    password = re.search(r'E2E_PASSWORD = "(.*)"', seed).group(1)
    logins = (
        'App: http://localhost:5173/login\n'
        f'Password for every test login: {password}\n'
        '  e2e-organizer  runs the event\n'
        '  e2e-venue      venue (use E2E Venue Hall)\n'
        '  e2e-artist     E2E Artist\n'
        '  e2e-service    E2E Caterer\n'
        '  e2e-buyer      ticket buyer\n')
    (HOME / 'logins.txt').write_text(logins + STEPS)

    with open(HOME / 'backend.log', 'w') as back_log, open(HOME / 'frontend.log', 'w') as front_log, \
            open(HOME / 'worker.log', 'w') as work_log:
        servers = [
            subprocess.Popen([PYTHON, '-m', 'daphne', '-b', '127.0.0.1', '-p', '8000', 'main.asgi:application'],
                             cwd=BACKEND, env=env, stdin=subprocess.DEVNULL, stdout=back_log, stderr=back_log),
            subprocess.Popen(['node', 'node_modules/vite/bin/vite.js', '--host', 'localhost', '--port', '5173', '--strictPort'],
                             cwd=FRONTEND, stdin=subprocess.DEVNULL, stdout=front_log, stderr=front_log),
            subprocess.Popen([PYTHON, 'manage.py', 'shell', '-c', WORKER],
                             cwd=BACKEND, env=env, stdin=subprocess.DEVNULL, stdout=work_log, stderr=work_log),
        ]
        try:
            print(f'{"New" if new else "Same"} test copy in {HOME}\n{logins}Ctrl-C stops it.', flush=True)
            while all(server.poll() is None for server in servers):
                time.sleep(1)
            sys.exit(f'A server stopped. See the .log files in {HOME}.')
        except KeyboardInterrupt:
            pass
        finally:
            for server in servers:
                server.terminate()


if __name__ == '__main__':
    main()
