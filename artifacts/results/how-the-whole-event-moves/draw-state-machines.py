"""Draw one Mermaid state machine per record from transitions.json.

Every row of the proof must land on exactly one arrow, so a transition cannot be left off a picture.
Usage: python3 -I draw-state-machines.py   (writes <machine>-states.mmd beside this file)
"""
import json
from pathlib import Path

HERE = Path(__file__).parent
ROWS = json.loads((HERE / "transitions.json").read_text())
INIT = (
    "%%{init: {'theme': 'base', 'themeVariables': {'fontFamily': 'monospace', 'primaryColor': '#ffffff', "
    "'primaryBorderColor': '#222222', 'primaryTextColor': '#111111', 'lineColor': '#222222'}}}%%"
)
COLOUR = {"working": "#1a7f37", "broken": "#cf222e", "missing": "#8c8c8c"}
WORD = {"working": "works", "broken": "BROKEN", "missing": "missing"}

MACHINES = {
    "event": {
        "direction": "LR",
        "nodes": {
            "W": "wizard draft<br/>EventDraft row",
            "D": "draft event<br/>Event row",
            "P": "published",
            "B": "published, is_draft true<br/>two fields disagree",
            "X": "deleted<br/>row gone",
            "C": "cancelled<br/>no such state",
        },
        "bad": ["B", "X"],
        "absent": ["C"],
        "arrows": {
            "wizard draft → published": ("W", "P", "organizer publishes"),
            "published → published (publish again)": ("P", "P", "publish again, same event"),
            "draft event → published (direct)": ("D", "P", "direct publish, no screen"),
            "published → draft (ignored)": ("P", "P", "asks for draft, ignored"),
            "published → published with is_draft true": ("P", "B", "PATCH is_draft"),
            "published → deleted": ("P", "X", "delete takes its booking and paid ticket"),
            "published → cancelled": ("P", "C", "no way to cancel"),
        },
    },
    "request": {
        "direction": "LR",
        "nodes": {
            "N": "no request",
            "DR": "draft<br/>nothing writes it",
            "PE": "pending<br/>48-hour expiry",
            "AP": "approved<br/>no booking yet",
            "BK": "approved<br/>with a booking",
            "ST": "approved, no booking, no draft<br/>STUCK for good",
            "CO": "counter_proposed",
            "DE": "declined",
            "WI": "withdrawn",
            "EX": "expired",
        },
        "bad": ["ST"],
        "absent": ["DR"],
        "arrows": {
            "none → pending": ("N", "PE", "organizer asks"),
            "none → draft": ("N", "DR", "no writer"),
            "pending → approved (draft path)": ("PE", "AP", "provider accepts, draft"),
            "pending → approved + booking (event path)": ("PE", "BK", "provider accepts, event"),
            "pending at publish → approved + booking": ("PE", "BK", "accepts after publish"),
            "pending → approved, 200 guests": ("PE", "PE", "200 guests refused, 409"),
            "pending → declined": ("PE", "DE", "provider declines"),
            "pending → counter_proposed": ("PE", "CO", "provider counters"),
            "counter_proposed → approved": ("CO", "AP", "organizer accepts"),
            "counter_proposed → declined": ("CO", "DE", "organizer rejects"),
            "pending → withdrawn": ("PE", "WI", "API only, no screen"),
            "counter_proposed → withdrawn": ("CO", "WI", "API only, no screen"),
            "pending → expired": ("PE", "EX", "command, nothing runs it"),
            "counter_proposed → expired": ("CO", "EX", "never expires"),
            "approved, no booking → withdrawn": ("AP", "WI", "no way to back out"),
            "approved, hold refused → published with no booking": ("AP", "ST", "publish after a refused hold"),
            "approved, no hold → published with no booking": ("AP", "ST", "publish with no hold"),
        },
        "extra": [("AP", "BK", "works: hold, then publish<br/>see the hold picture", "working")],
    },
    "hold": {
        "direction": "LR",
        "nodes": {
            "AP": "request approved",
            "PE": "request pending<br/>instant-mode listing",
            "A": "active<br/>slot reserved, 30 minutes",
            "F": "finalized<br/>booking confirmed",
            "R": "released<br/>slot free",
            "E": "expired<br/>slot free",
            "L": "ran out, still active<br/>slot still taken",
        },
        "bad": ["L"],
        "absent": [],
        "arrows": {
            "approved → active": ("AP", "A", "organizer starts checkout"),
            "pending → active (instant mode)": ("PE", "A", "provider accepts"),
            "active → finalized": ("A", "F", "organizer publishes"),
            "active → released": ("A", "R", "organizer lets go"),
            "active → expired": ("A", "E", "command, nothing runs it"),
            "active past its time → still active, slot still taken": ("A", "L", "30 minutes pass, nobody expires it"),
        },
    },
    "booking": {
        "direction": "LR",
        "nodes": {
            "N": "no booking",
            "C": "confirmed<br/>slot reserved",
            "CA": "cancelled<br/>slot free",
            "DO": "completed",
            "H": "hold<br/>nothing writes it",
            "IP": "in_progress<br/>nothing writes it",
            "RP": "reschedule_pending<br/>nothing writes it",
            "DI": "disputed<br/>nothing writes it",
            "EX": "expired<br/>nothing writes it",
        },
        "bad": [],
        "absent": ["H", "IP", "RP", "DI", "EX"],
        "arrows": {
            "none → confirmed (at publish)": ("N", "C", "publish with a live hold"),
            "none → confirmed (direct)": ("N", "C", "instant-mode listing"),
            "confirmed → cancelled": ("C", "CA", "organizer or provider"),
            "confirmed → cancelled, inside 24 hours (refused)": ("C", "C", "cancel inside 24 hours refused"),
            "confirmed → confirmed (rescheduled)": ("C", "C", "reschedule moves the slot"),
            "confirmed → completed, before it happens": ("C", "DO", "allowed 29 days early"),
            "completed → cancelled (refused)": ("DO", "DO", "cancel refused"),
            "none → hold": ("N", "H", "no writer"),
            "confirmed → in_progress": ("C", "IP", "no writer"),
            "confirmed → reschedule_pending": ("C", "RP", "no writer"),
            "confirmed → disputed": ("C", "DI", "no writer"),
            "confirmed → expired": ("C", "EX", "no writer"),
        },
    },
    "ticket": {
        "direction": "LR",
        "nodes": {
            "N": "no ticket",
            "R": "reserved",
            "P": "paid<br/>no money moved",
            "M": "on another account",
        },
        "bad": ["P", "M"],
        "absent": [],
        "arrows": {
            "none → reserved": ("N", "R", "API only, no screen"),
            "none → reserved, buyer id left out": ("N", "N", "400 unless the body names the buyer"),
            "none → list, not logged in": ("N", "N", "logged-out list crashes, 500"),
            "none → reserved on a draft event": ("N", "R", "allowed on a draft event"),
            "none → reserved over the buyer limit": ("N", "R", "11 allowed, limit is 10"),
            "none → paid, no payment": ("N", "P", "buyer creates it as paid"),
            "reserved → paid, no payment": ("R", "P", "buyer marks it paid"),
            "reserved → moved to another account": ("R", "M", "buyer reassigns it"),
        },
    },
}


def short(at):
    return at.replace("scheduling/services.py", "services.py").replace("scheduling/models.py", "models.py")


for name, spec in MACHINES.items():
    rows = [r for r in ROWS if r["machine"] == name]
    unknown = [r["change"] for r in rows if r["change"] not in spec["arrows"]]
    unused = set(spec["arrows"]) - {r["change"] for r in rows}
    if unknown or unused:
        raise SystemExit(f"{name}: rows with no arrow {unknown}, arrows with no row {sorted(unused)}")
    out = [INIT, f"flowchart {spec['direction']}"]
    out.append("  classDef plain fill:#ffffff,stroke:#222222,stroke-width:2px,color:#111111")
    out.append("  classDef bad fill:#fff0f0,stroke:#cf222e,stroke-width:3px,color:#111111")
    out.append("  classDef absent fill:#f4f4f4,stroke:#8c8c8c,stroke-width:2px,stroke-dasharray:5 4,color:#555555")
    for key, label in spec["nodes"].items():
        kind = "bad" if key in spec["bad"] else "absent" if key in spec["absent"] else "plain"
        out.append(f'  {key}["{label}"]:::{kind}')
    styles = []
    index = 0
    for row in rows:
        a, b, label = spec["arrows"][row["change"]]
        arrow = "-.->" if row["mark"] == "missing" else "-->"
        out.append(f'  {a} {arrow}|"{WORD[row["mark"]]}: {label}<br/>{short(row["at"])}"| {b}')
        styles.append(f"  linkStyle {index} stroke:{COLOUR[row['mark']]},stroke-width:2px")
        index += 1
    for a, b, label, mark in spec.get("extra", []):
        out.append(f'  {a} -->|"{label}"| {b}')
        styles.append(f"  linkStyle {index} stroke:{COLOUR[mark]},stroke-width:2px")
        index += 1
    (HERE / f"{name}-states.mmd").write_text("\n".join(out + styles) + "\n")
    print(name, len(rows), "rows")

TITLES = {"event": "Event", "request": "Booking request", "hold": "Hold", "booking": "Booking", "ticket": "Ticket"}
table = [
    "# Every state change, with its code and its result",
    "",
    "Back to [how the whole event moves](README.md). One row per state change. `Code` is relative to",
    "`backend/main/`, and `services.py` and `models.py` mean the ones in `scheduling/`.",
    "",
    "| # | Record | Change | Who | Code | Result | What the run showed |",
    "|---|---|---|---|---|---|---|",
]
for number, row in enumerate(ROWS, 1):
    table.append(
        f"| {number} | {TITLES[row['machine']]} | {row['change']} | {row['who']} | `{short(row['at'])}` "
        f"| {WORD[row['mark']]} | {row['seen']} |"
    )
(HERE / "transitions.md").write_text("\n".join(table) + "\n")
