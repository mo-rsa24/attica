"""Compare every loop branch with the state pictures, which are drawn from commit e86185c.

A branch commit already checked is skipped. A new one is exported to this loop's temp folder and
driven through prove-every-transition.py on a fresh copy of the database at the base commit.
Writes branch-checks/<branch>-<commit>.json, what-each-branch-changes.md and its picture.
Usage: ~/.claude/venvs/figures/bin/python check-branches.py
"""
import hashlib
import json
import os
import shutil
import subprocess
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
BASE = "e86185c"
WORK = Path("/tmp/attica-loop-arch/branches")
CHECKS = HERE / "branch-checks"
PYTHON = "/home/molef/lobola/bin/python"
OWNERS = {
    "published → published with is_draft true": "F-23",
    "published → deleted": "F-11",
    "pending → approved, 200 guests": "P-1",
    "approved, hold refused → published with no booking": "P-1",
    "confirmed → completed, before it happens": "F-12",
}
TITLES = {"event": "Event", "request": "Request", "hold": "Hold", "booking": "Booking", "ticket": "Ticket"}
COLOUR = {"working": ("#e3f4e6", "#1a7f37", "works"), "broken": ("#fde8e8", "#cf222e", "BROKEN"), "missing": ("#f1f1f1", "#6e6e6e", "missing")}


def git(*args):
    return subprocess.run(["git", "-C", str(REPO), *args], check=True, capture_output=True).stdout


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


SETTINGS = """import os
from main.settings import *
DATABASES["default"]["NAME"] = os.environ["ARCH_DB"]
CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}
CHANNEL_LAYERS = {"default": {"BACKEND": "channels.layers.InMemoryChannelLayer"}}
MEDIA_ROOT = "/tmp/attica-loop-arch/media"
ALLOWED_HOSTS = ["*"]
"""


def run_branch(name, commit, out):
    (WORK.parent / "media").mkdir(parents=True, exist_ok=True)
    (WORK.parent / "loop_settings.py").write_text(SETTINGS)
    slug = name.replace("/", "-")
    root = WORK / f"{slug}-{commit}"
    code = root / "code"
    (code / "artifacts/results/how-the-whole-event-moves").mkdir(parents=True, exist_ok=True)
    (root / "moves").mkdir(parents=True, exist_ok=True)
    archive = subprocess.Popen(["git", "-C", str(REPO), "archive", commit, "backend/main", "frontend/src"], stdout=subprocess.PIPE)
    subprocess.run(["tar", "-x", "-C", str(code)], stdin=archive.stdout, check=True)
    archive.wait()
    script = code / "artifacts/results/how-the-whole-event-moves/prove-every-transition.py"
    shutil.copy(HERE / "prove-every-transition.py", script)
    database = root / "moves/db.sqlite3"
    database.write_bytes(git("show", f"{BASE}:backend/main/db.sqlite3"))
    env = {**os.environ, "ARCH_DB": str(database), "PYTHONPATH": "/tmp/attica-loop-arch:.", "DJANGO_SETTINGS_MODULE": "loop_settings"}
    cwd = code / "backend/main"
    subprocess.run([PYTHON, "-B", "manage.py", "migrate", "--noinput"], cwd=cwd, env=env, check=True, capture_output=True)
    result = subprocess.run([PYTHON, "-B", str(script), str(out)], cwd=cwd, env=env, capture_output=True, text=True)
    (root / "run.log").write_text(result.stdout + result.stderr)
    if result.returncode != 0:
        raise SystemExit(f"{name} {commit}: the proof stopped, see {root / 'run.log'}")


real = REPO / "backend/main/db.sqlite3"
before = digest(real)
CHECKS.mkdir(exist_ok=True)
refs = git("for-each-ref", "--format=%(refname:short) %(objectname:short=7)", "refs/heads/loop/").decode().split("\n")
versions = []
for line in filter(None, refs):
    name, commit = line.split()
    out = CHECKS / f"{name.replace('/', '-')}-{commit}.json"
    if not out.exists():
        print("checking", name, commit)
        run_branch(name, commit, out)
    versions.append((name, commit, json.loads(out.read_text())))
if digest(real) != before:
    raise SystemExit("the real database changed during this check")

base = json.loads((HERE / "transitions.json").read_text())
key = lambda row: (row["machine"], row["change"])
base_marks = {key(row): row for row in base}
columns = [("main", BASE, base)] + versions
marks = [{key(row): row for row in rows} for _, _, rows in columns]
shown = [row for row in base if any(m[key(row)]["mark"] == "broken" for m in marks)]

fig, ax = plt.subplots(figsize=(6.2 + 1.9 * len(columns), 0.46 * len(shown) + 1.5), dpi=130)
ax.set_xlim(0, 6.2 + 1.9 * len(columns))
ax.set_ylim(-len(shown) * 0.46 - 0.05, 0.92)
ax.axis("off")
for index, (name, commit, _) in enumerate(columns):
    x = 6.2 + 1.9 * index + 0.95
    ax.text(x, 0.58, name, ha="center", va="center", fontsize=10.5, fontweight="bold", family="monospace")
    ax.text(x, 0.26, commit, ha="center", va="center", fontsize=8.5, color="#555555", family="monospace")
for number, row in enumerate(shown):
    y = -number * 0.46
    ax.text(0.05, y - 0.2, f"{TITLES[row['machine']]}: {row['change']}", va="center", fontsize=8.6, family="monospace")
    for index, table in enumerate(marks):
        fill, edge, word = COLOUR[table[key(row)]["mark"]]
        x = 6.2 + 1.9 * index
        ax.add_patch(plt.Rectangle((x + 0.08, y - 0.4), 1.74, 0.37, facecolor=fill, edgecolor=edge, lw=1.3))
        ax.text(x + 0.95, y - 0.215, word, ha="center", va="center", fontsize=8.8, fontweight="bold", color=edge, family="monospace")
fig.savefig(HERE / "what-each-branch-changes.png", bbox_inches="tight", facecolor="white")

text = [
    "# What each loop branch changes",
    "",
    "Back to [how the whole event moves](README.md). The state pictures are drawn from commit `e86185c`.",
    "This page runs the same 50 state changes on each loop branch, with the same database and steps.",
    "",
    "<a href=\"what-each-branch-changes.png\"><img src=\"what-each-branch-changes.png\" width=\"200\" alt=\"Grid of the state changes broken on main, with each branch's result\"></a>",
    "",
    "| Version | Commit | Works | Broken | Missing | Changes against main |",
    "|---|---|---|---|---|---|",
]
for (name, commit, rows), table in zip(columns, marks):
    count = lambda mark: sum(row["mark"] == mark for row in rows)
    moved = sum(table[k]["mark"] != base_marks[k]["mark"] for k in base_marks)
    text.append(f"| `{name}` | `{commit}` | {count('working')} | {count('broken')} | {count('missing')} | {moved} |")
for (name, commit, rows), table in list(zip(columns, marks))[1:]:
    changed = [row for row in rows if row["mark"] != base_marks[key(row)]["mark"]]
    still = [row for row in rows if row["mark"] == "broken"]
    text += ["", f"## `{name}` at `{commit}`", ""]
    if changed:
        text += ["| Record | Change | On main | Here | Code | What the run showed |", "|---|---|---|---|---|---|"]
        for row in changed:
            text.append(f"| {TITLES[row['machine']]} | {row['change']} | {base_marks[key(row)]['mark']} | {row['mark']} | `{row['at']}` | {row['seen']} |")
    else:
        text.append("No state change differs from main.")
    if changed and still:
        text += ["", "**Still broken here**", "", "| Record | Change | Code | Board row |", "|---|---|---|---|"]
        for row in still:
            text.append(f"| {TITLES[row['machine']]} | {row['change']} | `{row['at']}` | {OWNERS.get(row['change'], 'none')} |")
text += [
    "",
    "## How it was made",
    "",
    "`check-branches.py` exports each loop branch's committed code to `/tmp/attica-loop-arch/branches/`, runs",
    "`prove-every-transition.py` on a fresh copy of the database at `e86185c`, and keeps each result in",
    "`branch-checks/`. A commit already checked is not run again. It reads committed code only, so a loop's",
    "uncommitted work is not in these results, and it calls the API without driving the screens.",
]
(HERE / "what-each-branch-changes.md").write_text("\n".join(text) + "\n")
for (name, commit, rows) in columns:
    print(name, commit, {m: sum(r["mark"] == m for r in rows) for m in ("working", "broken", "missing")})
