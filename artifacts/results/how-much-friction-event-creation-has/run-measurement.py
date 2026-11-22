#!/usr/bin/env python3
"""Measures the create-event wizard five times on a copy of the dev database.

Each run restores the copy, restarts the backend, drives the wizard in a fresh browser and checks
that the event row exists. The real database is only ever read, and its checksum is compared at
the end. Results go to <scratch>/baseline.json. Pass --save to copy them beside this script.
"""
import argparse
import datetime as dt
import hashlib
import json
import os
import shutil
import signal
import socket
import sqlite3
import statistics
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
BACKEND = REPO / "backend" / "main"
FRONTEND = REPO / "frontend"
REAL_DB = BACKEND / "db.sqlite3"
PYTHON = Path("/home/molef/lobola/bin/python")
DAPHNE = Path("/home/molef/lobola/bin/daphne")
PORTS = (8000, 5173)
MEASURES = ("screens", "clicks", "questions", "seconds")


def sha256(path):
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def port_in_use(port):
    for family, host in ((socket.AF_INET, "127.0.0.1"), (socket.AF_INET6, "::1")):
        with socket.socket(family, socket.SOCK_STREAM) as sock:
            sock.settimeout(0.5)
            try:
                if sock.connect_ex((host, port)) == 0:
                    return True
            except OSError:
                pass
    return False


def wait_for_port(port, seconds=90):
    deadline = time.time() + seconds
    while time.time() < deadline:
        if port_in_use(port):
            return
        time.sleep(0.25)
    raise SystemExit(f"nothing listened on port {port} within {seconds} seconds")


def wait_for_port_free(port, seconds=20):
    deadline = time.time() + seconds
    while time.time() < deadline:
        if not port_in_use(port):
            return
        time.sleep(0.2)
    raise SystemExit(f"port {port} is still in use after stopping the process this script started")


class Harness:
    def __init__(self, scratch):
        self.scratch = scratch
        self.snapshot = scratch / "snapshot.sqlite3"
        self.working = scratch / "working.sqlite3"
        self.media = scratch / "media"
        self.logs = scratch / "logs"
        self.backend = None
        self.vite = None
        self.env = {key: value for key, value in os.environ.items() if key != "SENTRY_DSN"}
        self.env.update(
            PYTHONPATH=f"{scratch}:{BACKEND}",
            DJANGO_SETTINGS_MODULE="measure_settings",
            PYTHONDONTWRITEBYTECODE="1",
            MEASURE_WORKING_DB=str(self.working),
            MEASURE_MEDIA_ROOT=str(self.media),
        )
        self.env.pop("CI", None)

    def write_support_files(self):
        (self.scratch / "measure_settings.py").write_text(
            "import os\n"
            "from main.settings import *\n"
            "DATABASES['default']['NAME'] = os.environ['MEASURE_WORKING_DB']\n"
            "MEDIA_ROOT = os.environ['MEASURE_MEDIA_ROOT']\n"
            "CACHES = {'default': {'BACKEND': 'django.core.cache.backends.locmem.LocMemCache'}}\n"
            "CHANNEL_LAYERS = {'default': {'BACKEND': 'channels.layers.InMemoryChannelLayer'}}\n"
        )
        (self.scratch / "measure.playwright.config.ts").write_text(
            "export default {\n"
            f"  testDir: {json.dumps(str(FRONTEND / 'tests' / 'e2e'))},\n"
            "  testMatch: 'measure-create-event.spec.ts',\n"
            f"  outputDir: {json.dumps(str(self.scratch / 'playwright-output'))},\n"
            "  workers: 1,\n"
            "  retries: 0,\n"
            "  reporter: 'line',\n"
            "  use: { baseURL: 'http://localhost:5173', trace: 'off', video: 'off', screenshot: 'off' },\n"
            "  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],\n"
            "};\n"
        )

    def restore(self):
        for suffix in ("", "-wal", "-shm", "-journal"):
            Path(f"{self.working}{suffix}").unlink(missing_ok=True)
        shutil.copyfile(self.snapshot, self.working)
        shutil.rmtree(self.media, ignore_errors=True)
        self.media.mkdir(parents=True)

    def check_database_target(self):
        probe = (
            "import main.asgi\n"
            "from django.conf import settings as s\n"
            "print(s.DATABASES['default']['NAME'])\n"
            "print(s.MEDIA_ROOT)\n"
            "print(s.CACHES['default']['BACKEND'])\n"
            "print(s.CHANNEL_LAYERS['default']['BACKEND'])\n"
        )
        result = subprocess.run(
            [str(PYTHON), "-c", probe], cwd=BACKEND, env=self.env, capture_output=True, text=True, check=True
        )
        database, media, cache, channels = result.stdout.strip().splitlines()[-4:]
        print(f"resolved database: {database}", flush=True)
        if Path(database).resolve() == REAL_DB.resolve() or Path(database).resolve() != self.working.resolve():
            raise SystemExit(f"refusing to start: the database resolved to {database}")
        if Path(media).resolve() != self.media.resolve():
            raise SystemExit(f"refusing to start: media resolved to {media}")
        if "locmem" not in cache or "InMemory" not in channels:
            raise SystemExit("refusing to start: Redis is still configured")

    def start_backend(self, label):
        self.check_database_target()
        log = open(self.logs / f"backend-{label}.log", "w")
        self.backend = subprocess.Popen(
            [str(DAPHNE), "-b", "127.0.0.1", "-p", "8000", "main.asgi:application"],
            cwd=BACKEND, env=self.env, stdout=log, stderr=subprocess.STDOUT, start_new_session=True,
        )
        wait_for_port(8000)

    def start_vite(self):
        log = open(self.logs / "vite.log", "w")
        self.vite = subprocess.Popen(
            ["npm", "run", "dev", "--", "--host", "localhost", "--port", "5173", "--strictPort"],
            cwd=FRONTEND, env=self.env, stdout=log, stderr=subprocess.STDOUT, start_new_session=True,
        )
        wait_for_port(5173)

    @staticmethod
    def stop(process):
        if process is None or process.poll() is not None:
            return
        os.killpg(process.pid, signal.SIGTERM)
        try:
            process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            os.killpg(process.pid, signal.SIGKILL)
            process.wait(timeout=5)

    def stop_backend(self):
        self.stop(self.backend)
        self.backend = None
        wait_for_port_free(8000)

    def stop_all(self):
        self.stop(self.backend)
        self.stop(self.vite)
        self.backend = self.vite = None

    def drive(self, label, mode, event_date, screenshots=None):
        output = self.scratch / "runs" / f"{label}.json"
        output.parent.mkdir(exist_ok=True)
        output.unlink(missing_ok=True)
        env = dict(self.env, MEASURE_OUT=str(output), MEASURE_MODE=mode, MEASURE_EVENT_DATE=event_date)
        if screenshots:
            env["MEASURE_SCREENSHOT_DIR"] = str(screenshots)
        command = ["npx", "playwright", "test", "--config", str(self.scratch / "measure.playwright.config.ts")]
        result = subprocess.run(command, cwd=FRONTEND, env=env, capture_output=True, text=True)
        (self.logs / f"playwright-{label}.log").write_text(result.stdout + result.stderr)
        if result.returncode != 0 or not output.exists():
            tail = (result.stdout + result.stderr)[-3000:]
            raise SystemExit(f"run {label} failed:\n{tail}")
        return json.loads(output.read_text())

    def verify_published(self, run):
        connection = sqlite3.connect(f"file:{self.working}?mode=ro", uri=True)
        try:
            draft = connection.execute(
                "select status, published_at from events_eventdraft where id = ?", (run["draft_id"],)
            ).fetchone()
            event = connection.execute(
                "select id, status, name from events_event where id = ?", (run["published_event_id"],)
            ).fetchone()
        finally:
            connection.close()
        passed = (
            run["publish_status"] == 200
            and draft is not None and draft[0] == "published" and draft[1] is not None
            and event is not None and event[1] == "published"
        )
        if not passed:
            raise SystemExit(f"run did not really publish: draft={draft} event={event}")
        return {"draft_row_status": draft[0], "event_row_id": event[0], "event_row_status": event[1]}

    def one_run(self, label, mode, event_date, screenshots=None):
        self.restore()
        self.start_backend(label)
        try:
            run = self.drive(label, mode, event_date, screenshots)
        finally:
            self.stop_backend()
        run["database_check"] = self.verify_published(run)
        totals = run["totals"]
        print(
            f"{label}: {totals['screens']} screens, {totals['clicks']} clicks, "
            f"{totals['questions']} questions, {totals['seconds']:.2f} s, event {run['published_event_id']}",
            flush=True,
        )
        return run


def spread(values):
    return {
        "median": statistics.median(values),
        "min": min(values),
        "max": max(values),
        "range": round(max(values) - min(values), 3),
    }


def summarize(runs):
    measures = {name: spread([run["totals"][name] for run in runs]) for name in MEASURES}
    for name in ("clicks_on_controls", "clicks_into_fields", "clicks_in_file_dialog", "questions_enforced"):
        measures[name] = spread([run["totals"][name] for run in runs])
    per_screen = []
    for position, first in enumerate(runs[0]["screens"]):
        rows = [run["screens"][position] for run in runs]
        if any(row["screen"] != first["screen"] for row in rows):
            raise SystemExit("runs visited different screens, so they cannot be compared")
        per_screen.append(
            {
                "screen": first["screen"],
                "route": first["route"],
                "clicks": spread([row["clicks"] for row in rows]),
                "questions": spread([len(row["questions"]) for row in rows]),
                "questions_enforced": spread([len(row["questions_enforced"]) for row in rows]),
                "visible_controls": spread([row["visible_controls"] for row in rows]),
                "visible_fields": spread([row["visible_fields"] for row in rows]),
                "visible_buttons": spread([row["visible_buttons"] for row in rows]),
                "seconds": spread([row["seconds"] for row in rows]),
                "controls_covered_by_site_navbar": first["controls_covered_by_site_navbar"],
                "scroll_y_on_arrival": spread([row["scroll_y_on_arrival"] for row in rows]),
                "question_names": first["questions"],
                "enforced_question_names": first["questions_enforced"],
            }
        )
    return measures, per_screen


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--scratch", required=True, type=Path, help="folder outside the repo for the database copy")
    parser.add_argument("--runs", type=int, default=5)
    parser.add_argument("--event-date", default="2026-11-25", help="must fall inside the bookable slots")
    parser.add_argument("--save", action="store_true", help="copy baseline.json beside this script")
    args = parser.parse_args()

    scratch = args.scratch.resolve()
    if scratch == REPO or REPO in scratch.parents:
        raise SystemExit("--scratch must be outside the repository")
    for port in PORTS:
        if port_in_use(port):
            raise SystemExit(f"port {port} is already in use: stopping without touching it")

    scratch.mkdir(parents=True, exist_ok=True)
    harness = Harness(scratch)
    harness.logs.mkdir(exist_ok=True)
    harness.write_support_files()

    real_before = sha256(REAL_DB)
    shutil.copyfile(REAL_DB, harness.snapshot)
    if sha256(harness.snapshot) != real_before:
        raise SystemExit("the snapshot does not match the real database")
    connection = sqlite3.connect(f"file:{harness.snapshot}?mode=ro", uri=True)
    organizers = connection.execute(
        "select count(*) from users_customuser where username = 'e2e-organizer'"
    ).fetchone()[0]
    connection.close()
    if organizers != 1:
        harness.restore()
        harness.check_database_target()
        subprocess.run([str(PYTHON), "manage.py", "seed_e2e"], cwd=BACKEND, env=harness.env, check=True)
        shutil.copyfile(harness.working, harness.snapshot)

    commit = subprocess.run(["git", "rev-parse", "HEAD"], cwd=REPO, capture_output=True, text=True, check=True).stdout.strip()
    branch = subprocess.run(["git", "branch", "--show-current"], cwd=REPO, capture_output=True, text=True, check=True).stdout.strip()

    try:
        harness.start_vite()
        print("warming the dev server with one unmeasured pass", flush=True)
        harness.one_run("warm-up", "full", args.event_date)
        runs = [harness.one_run(f"run-{n}", "full", args.event_date) for n in range(1, args.runs + 1)]
        minimum = harness.one_run("minimum-answers", "minimum", args.event_date)
        harness.one_run("screenshots", "full", args.event_date, screenshots=scratch / "screens")
    finally:
        harness.stop_all()

    for port in PORTS:
        wait_for_port_free(port)
    real_after = sha256(REAL_DB)
    if real_after != real_before:
        raise SystemExit("THE REAL DATABASE CHANGED during the measurement")

    measures, per_screen = summarize(runs)
    baseline = {
        "question": "How much friction does the existing create-event wizard have?",
        "commit": commit,
        "branch": branch,
        "measured_on": dt.date.today().isoformat(),
        "event_date_used": args.event_date,
        "units": {
            "screens": "distinct wizard routes visited",
            "clicks": "clicks from Get started to Publish now",
            "questions": "distinct controls answered on the measured path",
            "seconds": "scripted machine seconds from the first click to the publish response",
        },
        "real_database_sha256": {"before": real_before, "after": real_after, "match": real_before == real_after},
        "medians_and_spread": measures,
        "per_screen_median": per_screen,
        "runs": runs,
        "check_with_only_enforced_answers": {
            "published": minimum["publish_status"] == 200,
            "totals": minimum["totals"],
            "database_check": minimum["database_check"],
        },
    }
    output = scratch / "baseline.json"
    output.write_text(json.dumps(baseline, indent=2) + "\n")
    if args.save:
        shutil.copyfile(output, HERE / "baseline.json")
    print(json.dumps({"medians": {k: measures[k] for k in MEASURES}, "db_match": real_before == real_after}, indent=2))
    print(f"ports {PORTS} free; results in {output}")


if __name__ == "__main__":
    sys.exit(main())
