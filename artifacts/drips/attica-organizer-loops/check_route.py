#!/usr/bin/env python3
"""Print PASS or MISS for the four checks that end the organizer loops planning walk."""
import hashlib
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
BOARD = ROOT / "report/organizer-loops/board.md"
ROUTE = ROOT / "plans/route-organizer-loops.md"
DATABASE = ROOT / "backend/main/db.sqlite3"
DATABASE_SHA256 = "a7ff87b5cf2bc8841b2eac6870b7edb034da1e532b6a7306242894bfb1e2100e"
SECTIONS = (
    "Background",
    "Objectives",
    "What to read",
    "What is already known",
    "When something is missing",
    "Rules",
    "What to hand back",
    "What you will see",
)


def board_rows():
    rows = {}
    for line in BOARD.read_text().splitlines():
        match = re.match(r"\| \[([A-Z]-\d+)\]\([^)]*\) \|", line)
        if match:
            step_cell = line.rstrip().rstrip("|").rsplit("|", 1)[-1]
            rows[match.group(1)] = set(re.findall(r"\d+", step_cell))
    return rows


def route_steps(text):
    tasks = text.split("\n## Tasks", 1)[-1].split("\n## Instructions", 1)[0]
    parts = re.split(r"^### (\d+)\. ", tasks, flags=re.M)[1:]
    return dict(zip(parts[0::2], parts[1::2]))


def report(name, misses):
    print(f"{'PASS' if not misses else 'MISS'}  {name}")
    for miss in misses:
        print(f"      {miss}")
    return not misses


def main():
    text = ROUTE.read_text()
    rows = board_rows()
    steps = route_steps(text)

    links = [f"row {row} names no step" for row, named in rows.items() if not named]
    links += [
        f"row {row} names missing step {step}"
        for row, named in rows.items()
        for step in sorted(named - set(steps))
    ]
    used = set().union(*rows.values()) if rows else set()
    links += [f"step {step} delivers no row" for step in steps if step not in used]
    if not steps:
        links.append("the route has no steps")

    sections = [] if steps else ["the route has no step prompts"]
    for step, body in steps.items():
        block = re.search(r"```text\n(.*?)```", body, flags=re.S)
        if not block:
            sections.append(f"step {step} has no prompt block")
            continue
        lines = {line.strip() for line in block.group(1).splitlines()}
        sections += [f"step {step} lacks '{name}'" for name in SECTIONS if name not in lines]

    pending = [
        f"line {number}: {line.strip()[:70]}"
        for number, line in enumerate(text.splitlines(), 1)
        if re.search(r"\bpending\b", line, flags=re.I)
        and "your decision" not in line.lower()
        and not re.search(r"`pending`|\bstatus\b", line)
    ]

    digest = hashlib.sha256(DATABASE.read_bytes()).hexdigest()
    database = [] if digest == DATABASE_SHA256 else [f"checksum is now {digest[:16]}"]

    results = [
        report(f"every board row has a step and every step has a row ({len(rows)} rows, {len(steps)} steps)", links),
        report("every step prompt has its eight sections", sections),
        report("no pending line, apart from your decisions", pending),
        report("the real database is unchanged", database),
    ]
    print(f"{sum(results)} of 4 checks pass")
    raise SystemExit(0 if all(results) else 1)


if __name__ == "__main__":
    main()
