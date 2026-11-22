#!/usr/bin/env python3
"""Draw one board row (F-2) moving through one loop tick, from the files as they stand now.

Every value on the picture is read when this runs: the row and its questions from board.json, the
worktree from git (read-only, with optional locks off), the two lines that hold the login key, and
the outcome ticks on the row's report page. A stage is drawn solid only when those files show it
happened; every other stage is dashed and labelled "not happened yet".

    ~/miniconda3/bin/python -I board-row-state-vs-tick-step__f-2.py --out board-row-state-vs-tick-step__f-2.png

Writes the PNG and a .json of the values it read, beside each other. Changes nothing else.
"""

import argparse
import json
import re
import subprocess
import textwrap
from datetime import datetime
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch

ROW = "F-2"
MAIN = Path("/home/molef/Work/attica")
WORKTREE = Path("/home/molef/Work/attica-loop-bugs")
BASE = "17fb238"
BOARD = MAIN / "artifacts/notes/progress/board.json"
PAGE = MAIN / "report/organizer-loops/f-2-browser-tests-log-in.md"
SPEC = "frontend/tests/e2e/create-event.spec.ts"
AUTH = "frontend/src/AuthProvider.jsx"

INK, GREY, FAINT, LINE = "#1F2430", "#5B6472", "#8A93A1", "#AEB6C2"
BLUE, BLUE_BG, RED, RED_BG, GREEN, AMBER, AMBER_BG = (
    "#1E6FD9", "#EAF2FD", "#C81E1E", "#FDECEC", "#1B7F4B", "#8A5A00", "#FFF6DF")
STATE_COLOUR = {"todo": GREY, "doing": BLUE, "done": GREEN}
SANS, MONO = "DejaVu Sans", "DejaVu Sans Mono"


def git(*args):
    return subprocess.run(["git", "--no-optional-locks", "-C", str(WORKTREE), *args],
                          capture_output=True, text=True, check=True).stdout.rstrip("\n")


def clock(stamp):
    return datetime.fromisoformat(stamp).strftime("%H:%M:%S") if stamp else ""


def write_line(lines):
    """The line of the test helper that stores the login, with its line number."""
    number, text = next((i, l) for i, l in enumerate(lines, 1) if "localStorage.setItem" in l)
    return {"line": number, "text": text.strip()}


def stored_key(text):
    return re.search(r"Item\('(\w+)'", text).group(1)


def read_facts():
    board = json.loads(BOARD.read_text())
    steps = {s["id"]: s for s in board["steps"]}
    row = steps[ROW]
    needs = [{"id": n, "state": steps[n]["state"], "finished": steps[n].get("finished") or steps[n].get("updated")}
             for n in row["needs"]]
    questions = [q for q in board["questions"] if ROW in json.dumps(q.get("holds", ""))]
    spec_lines = (WORKTREE / SPEC).read_text().splitlines()
    auth_lines = (WORKTREE / AUTH).read_text().splitlines()
    row_commits = git("log", "--reverse", "--format=%h", f"{BASE}..HEAD", "--", SPEC).split()
    row_commit = row_commits[0] if row_commits else None
    if row_commit:  # later rows' commits and edits belong to those rows, so read only this row's commit
        numstat = [l.split("\t") for l in git("show", "--numstat", "--format=", row_commit).splitlines()]
        added = git("show", row_commit, "--", SPEC)
    else:
        numstat = [l.split("\t") for l in git("diff", "--numstat").splitlines()]
        added = git("diff", "--", SPEC)
    new_tests = re.findall(r"^\+\s*test\('([^']+)'", added, flags=re.M)
    page = PAGE.read_text()
    session = next((v for v in board["sessions"].values() if v.get("name", "").startswith("Loop 1")), {})
    return {
        "read_at": datetime.now().astimezone().isoformat(timespec="seconds"),
        "row": {k: row.get(k) for k in ("id", "label", "owner", "state", "started", "updated", "finished", "needs",
                                        "proof", "note")},
        "needs": needs,
        "questions": questions,
        "session": session,
        "branch": git("branch", "--show-current"),
        "head": git("rev-parse", "--short", "HEAD"),
        "commits_since_base": int(git("rev-list", "--count", f"{BASE}..HEAD")),
        "row_commit": row_commit,
        "status": git("status", "--short").splitlines(),
        "diff": [{"file": f, "added": a, "removed": d} for a, d, f in numstat],
        "new_tests": new_tests,
        "spec_write_at_base": write_line(git("show", f"{BASE}:{SPEC}").splitlines()),
        "spec_write_now": write_line(spec_lines),
        "auth_line_7": auth_lines[6].strip(),
        "outcomes_ticked": len(re.findall(r"^- \[x\]", page, flags=re.M | re.I)),
        "outcomes_total": len(re.findall(r"^- \[[ xX]\]", page, flags=re.M)),
    }


def reached(f):
    state = f["row"]["state"]
    asked = bool(f["questions"])
    said_yes = any(str(q.get("answer", "")).lower().startswith("yes") for q in f["questions"])
    return {
        1: all(n["state"] == "done" for n in f["needs"]),
        2: state in ("doing", "done") or asked,
        3: bool(f["diff"]) or bool(f["row_commit"]) or asked,
        4: asked,
        5: asked,
        6: asked and state != "doing",
        7: said_yes,
        8: bool(f["row_commit"]),
        9: f["outcomes_total"] > 0 and f["outcomes_ticked"] == f["outcomes_total"],
        10: state == "done",
    }


class Canvas:
    """Units are inches from the top left, so a monospace run's width is exact."""

    def __init__(self, w, h):
        self.fig = plt.figure(figsize=(w, h), dpi=150, facecolor="white")
        self.ax = self.fig.add_axes([0, 0, 1, 1])
        self.ax.set_xlim(0, w)
        self.ax.set_ylim(h, 0)
        self.ax.axis("off")

    def text(self, x, y, s, size=10, color=INK, weight="normal", family=SANS, ha="left", va="center", style="normal"):
        self.ax.text(x, y, s, fontsize=size, color=color, fontweight=weight, family=family, ha=ha, va=va,
                     fontstyle=style, parse_math=False, zorder=5)

    def runs(self, x, y, runs, size=9.5):
        for s, color, weight in runs:
            self.text(x, y, s, size=size, color=color, weight=weight, family=MONO)
            x += len(s) * 0.602 * size / 72

    def box(self, x, y, w, h, edge, face, lw=1.3, dashed=False, radius=0.09):
        self.ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle=f"round,pad=0,rounding_size={radius}", ec=edge,
                                         fc=face, lw=lw, ls=(0, (4, 3)) if dashed else "-", zorder=2))

    def pill(self, x, y, s, color, face="white", dashed=False, size=8.5):
        w = len(s) * 0.59 * size / 72 + 0.2
        self.box(x, y - 0.115, w, 0.23, color, face, lw=1, dashed=dashed, radius=0.07)
        self.text(x + w / 2, y, s, size=size, color=color, weight="bold", ha="center")
        return x + w + 0.08

    def path(self, pts, color, dashed):
        xs, ys = zip(*pts[:-1])
        if len(pts) > 2:
            self.ax.plot(xs, ys, color=color, lw=1.6, ls=(0, (4, 3)) if dashed else "-", zorder=1,
                         solid_capstyle="round")
        self.ax.annotate("", xy=pts[-1], xytext=pts[-2], zorder=1,
                         arrowprops=dict(arrowstyle="-|>", color=color, lw=1.6, ls=(0, (4, 3)) if dashed else "-",
                                         shrinkA=0, shrinkB=0, mutation_scale=13))


def changed_files(diff, commit=None):
    """One line for this row's change, whether it touches one file or several."""
    if not diff:
        return "nothing changed yet"
    added = sum(int(d["added"]) for d in diff if d["added"].isdigit())
    removed = sum(int(d["removed"]) for d in diff if d["removed"].isdigit())
    name = Path(diff[0]["file"]).name if len(diff) == 1 else f"{len(diff)} files"
    return f"{name}: +{added} and -{removed} lines, " + (f"commit {commit}" if commit else "not committed")


def stage_text(f):
    """What each card says: the title, the state the row holds there, and its lines."""
    r, q = f["row"], (f["questions"][0] if f["questions"] else {})
    need = f["needs"][0]
    who = f["session"].get("name", r["owner"])
    proofs = [p.strip() for p in r["proof"].split(";")]
    return {
        1: ("Ready to start", "todo", [
            ("kv", "needs", f"{need['id']}, {need['state']} at {clock(need['finished'])}"),
            ("kv", "owner", f"{r['owner']} ({who})"),
            ("p", "A row is ready when it is todo and every row it needs is done."),
        ]),
        2: ("Claimed by the loop", "doing", [
            ("kv", "state now", r["state"]),
            ("kv", "started", clock(r["started"]) if r["state"] == "doing" else "cleared at stage 6"),
            ("kv", "session", f["session"].get("id", "")),
            ("p", "The board allows one doing row per owner."),
        ]),
        3: ("One piece of checkable work", "doing", [
            ("kv3", "worktree", f"{WORKTREE.name}, branch {f['branch']} at {f['head']}"),
            ("kv3", "changed", changed_files(f["diff"], f["row_commit"])),
            ("kv3", "new test", f["new_tests"][0] if f["new_tests"] else "none in the diff"),
            ("gap",),
            ("head", "The bug F-2 fixes: the test stored the login under a key the app never reads"),
            ("key", f"spec.ts:{f['spec_write_at_base']['line']}, committed", "writes", f["spec_write_at_base"]["text"]),
            ("key", f"spec.ts:{f['spec_write_now']['line']}, worktree ", "writes", f["spec_write_now"]["text"]),
            ("key", "AuthProvider.jsx:7  ", "reads ", f["auth_line_7"]),
            ("verdict",),
        ]),
        4: ("Proof checked", "doing", [("p", "All three must be true:")] + [("b", p) for p in proofs]),
        5: ("Question filed for the owner", "doing", [
            ("kv", "on board", f"{len(f['questions'])} questions hold {ROW}"),
            ("p", q.get("question") or f"The loop will ask: \"{ROW}: yes to this diff and proof?\""),
        ]),
        6: ("Back to todo while it waits", "todo", [
            ("p", "The note read: \"built and proved, waiting for the owner's yes\"." if r["state"] == "done"
             else r.get("note") or "The note will read: \"built and proved, waiting for the owner's yes\"."),
            ("p", "Setting todo clears started and frees Loop 1 for its next ready row."),
        ]),
        7: ("The owner's yes", "todo", [
            ("p", f"Answer: {q['answer'].split('. ')[0]}." if q.get("answer") else "Only the owner gives this."),
            ("p", "If the answer asks for a change, the row goes back to stage 3."),
        ]),
        8: ("Commit of named paths", "todo", [
            ("kv", "commit", f["row_commit"] or f"none for {ROW} since {BASE}"),
            ("p", "On loop/bugs only, naming each path. Never merged or pushed by the loop."),
        ]),
        9: ("Outcomes ticked", "todo", [
            ("kv", "ticked", f"{f['outcomes_ticked']} of {f['outcomes_total']}"),
            ("p", "On the F-2 page in report/organizer-loops/."),
        ]),
        10: ("Done", "done", [
            ("kv", "finished", clock(r.get("finished")) or "no time yet"),
            ("p", "Setting done records the finish time on the row."),
        ]),
    }


def draw_body(c, x, y, w, lines, ink, f):
    step, mono_w = 0.235, 0.602 * 9.5 / 72
    app_key = stored_key(f["auth_line_7"])
    previous = None
    for line in lines:
        kind = line[0]
        if kind == "gap":
            y += 0.1
        elif kind in ("kv", "kv3"):
            pad = 1.0 if kind == "kv3" else 0.86
            c.text(x, y, line[1], size=9.5, color=GREY)
            for part in textwrap.wrap(line[2], int((w - pad) / mono_w), break_on_hyphens=False):
                c.text(x + pad, y, part, size=9.5, color=ink, family=MONO)
                y += step
        elif kind in ("p", "b"):
            if kind == "p" and previous == "kv":
                y += 0.07
            prefix = "•  " if kind == "b" else ""
            for i, part in enumerate(textwrap.wrap(line[1], int(w / 0.0745) - len(prefix), break_on_hyphens=False)):
                c.text(x, y, (prefix if i == 0 else "   " if prefix else "") + part, size=10, color=ink)
                y += step
        elif kind == "head":
            c.text(x, y, line[1], size=10, weight="bold", color=RED)
            y += step + 0.03
        elif kind == "key":
            where, verb, code = line[1:]
            found = re.search(r"(localStorage\.\w+\(')(\w+)('.*)", code)
            pre, key, post = found.groups() if found else (code, "", "")
            post = post if len(post) < 16 else post[:13] + "..."
            c.runs(x, y, [(where.strip().ljust(22), GREY, "normal"), (verb + "  ", INK, "bold"), (pre, INK, "normal"),
                          (key, GREEN if key == app_key else RED, "bold"), (post, INK, "normal")])
            y += step
        elif kind == "verdict":
            same = stored_key(f["spec_write_now"]["text"]) == app_key
            proof = "The loop's proof is in its question." if f["questions"] else "No proof is on the board yet."
            c.text(x, y + 0.04, f"The keys match in the worktree. {proof}"
                   if same else "The keys still differ, so the fix is not in yet.",
                   size=10, color=GREEN if same else RED, weight="bold")
            y += step
        previous = kind
    return y


def draw(f, out):
    W, H, M, GAP = 16.0, 11.12, 0.4, 0.32
    done = reached(f)
    words = stage_text(f)
    rows = [("The loop builds", 3.34, [(1, 1), (2, 1), (3, 2)]),
            ("The loop proves it and asks", 2.86, [(4, 1), (5, 1), (6, 1)]),
            ("After the owner's yes", 1.96, [(7, 1), (8, 1), (9, 1), (10, 1)])]
    c = Canvas(W, H)
    c.text(M, 0.38, f"One board row through one loop tick: {f['row']['label']}", size=19, weight="bold")
    read_at = datetime.fromisoformat(f["read_at"]).strftime("%H:%M:%S on %Y-%m-%d")
    c.text(M, 0.78, f"Loop 1 owns this row. Read at {read_at}. Solid cards have happened. "
                    "Dashed cards have not happened yet.", size=11.5, color=GREY)

    y, boxes, here = 1.42, {}, max(n for n, ok in done.items() if ok)
    for name, h, cards in rows:
        c.text(M + 0.5, y - 0.2, name.upper(), size=9.5, color=GREY, weight="bold")
        units = sum(u for _, u in cards)
        unit = (W - 2 * M - GAP * (len(cards) - 1)) / units
        x = M
        for n, u in cards:
            w = unit * u
            boxes[n] = (x, y, w, h)
            real = done[n]
            title, state, lines = words[n]
            is_here = n == here
            c.box(x, y, w, h, BLUE if is_here else (INK if real else LINE), BLUE_BG if is_here else "white",
                  lw=2.2 if is_here else 1.3, dashed=not real)
            ink = INK if real else GREY
            c.ax.add_patch(plt.Circle((x + 0.3, y + 0.3), 0.17, fc=(BLUE if is_here else INK) if real else "white",
                                      ec=INK if real else LINE, lw=1.1, ls="-" if real else (0, (2, 2)), zorder=3))
            c.text(x + 0.3, y + 0.303, str(n), size=10, weight="bold", color="white" if real else GREY, ha="center")
            c.text(x + 0.56, y + 0.3, title, size=12.5, weight="bold", color=ink)
            px = x + 0.18
            if real:
                px = c.pill(px, y + 0.68, f"state: {state}", STATE_COLOUR[state])
                if is_here:
                    c.pill(px, y + 0.68, f"{ROW} IS HERE", "white", face=BLUE)
            else:
                px = c.pill(px, y + 0.68, "not happened yet", AMBER, face=AMBER_BG, dashed=True)
                c.pill(px, y + 0.68, f"state will be: {state}", FAINT, dashed=True)
            draw_body(c, x + 0.2, y + 1.05, w - 0.38, lines, ink, f)
            x += w + GAP
        y += h + 0.62

    order = [n for _, _, cards in rows for n, _ in cards]
    for a, b in zip(order, order[1:]):
        ax, ay, aw, ah = boxes[a]
        bx, by, bw, bh = boxes[b]
        dashed = not done[b]
        colour = LINE if dashed else INK
        if abs(ay - by) < 0.01:
            mid = ay + 0.3
            c.path([(ax + aw + 0.02, mid), (bx - 0.02, mid)], colour, dashed)
        else:
            lane = ay + ah + 0.17
            c.path([(ax + aw / 2, ay + ah + 0.01), (ax + aw / 2, lane), (bx + 0.28, lane), (bx + 0.28, by - 0.02)],
                   colour, dashed)
    c.fig.savefig(out, dpi=150, facecolor="white")
    plt.close(c.fig)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    args = ap.parse_args()
    out = Path(args.out)
    facts = read_facts()
    draw(facts, out)
    facts["stages_reached"] = {str(k): v for k, v in reached(facts).items()}
    out.with_suffix(".json").write_text(json.dumps(facts, indent=2) + "\n")
    print(json.dumps({k: facts[k] for k in ("read_at", "stages_reached", "commits_since_base", "status")}, indent=1))
    print("state", facts["row"]["state"], "questions", len(facts["questions"]), "note", facts["row"].get("note"))


if __name__ == "__main__":
    main()
