#!/usr/bin/env python3
"""Draw one organizer's four requests, old code beside current branch, from the two record files.

Statuses, requests, write order and row values are read from the JSON files the spec names when this
runs. The spec holds only the words around them. Drawing helpers come from hld-diagram's draw_record.py.

    python3 one-organizer-four-requests-draw.py one-organizer-four-requests.json --out <figure.png>
"""

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path.home() / ".claude/skills/hld-diagram/scripts"))
from draw_record import C, HEAD, MONO, YEL, card, elbow, width_of  # noqa: E402

import matplotlib.pyplot as plt  # noqa: E402
from matplotlib.patches import FancyBboxPatch, Rectangle  # noqa: E402

GREEN, RED, AMBER = "#1E7B34", C["red"], C["amber"]
LEFT, CARD_W, GAP = 25, 62, 6
XS = {"old": LEFT, "new": LEFT + CARD_W + GAP}
WIDTH = LEFT + 2 * CARD_W + GAP + 8
TEXT_PT, MONO_PT, NOTE_PT = 11, 10.5, 10.5
LINE = 2.45
WRITE_H = 7.6


def wrap(text, limit, pt):
    lines, line = [], ""
    for word in text.split():
        trial = f"{line} {word}".strip()
        if width_of(trial, pt) <= limit:
            line = trial
        else:
            lines.append(line)
            line = word
    return lines + [line]


def shown(value):
    return "(blank)" if value == "" else ("null" if value is None else str(value))


def write_rows(spec, step, other):
    """One entry per write in order, plus the write only the other version made."""
    rows = []
    for write in step["write_order"]:
        verb, table = write.split()
        change = step["changes"].get(table, {})
        if verb == "INSERT":
            text = spec["row_text"][table].format(**{k: shown(v) for k, v in change["inserted"][0].items()})
        elif change.get("updated"):
            parts = [f"{k}: {shown(v['from'])} to {v['to']}" for k, v in change["updated"][0]["changed"].items()]
            text = ", ".join(parts)
        elif step["step"].startswith("1"):
            text = spec["repeat_update_text"]
        else:
            text = spec["no_change_text"]
        changed = write not in other and text != spec["no_change_text"]
        rows.append({"write": write, "text": text, "kind": "added" if changed else "same"})
    for i, write in enumerate(other):
        if write not in step["write_order"] and write.endswith(spec["missing_table"]):
            rows.insert(i, {"write": f"no {write}", "text": spec["missing_row_text"], "kind": "missing"})
    return rows


def layout(spec, data):
    cells = {}
    for key in data:
        other = "new" if key == "old" else "old"
        for s, step in enumerate(data[key]["steps"]):
            rows = write_rows(spec, step, data[other]["steps"][s]["write_order"]) if (s == 0 or step["write_order"]) else []
            note = spec["notes"][key].get(str(s))
            if s == 2:
                user = data[key]["login_user"]
                name = f"{user['first_name']} {user['last_name']}".strip() or "(blank)"
                note = spec["login_text"].format(name=name)
            lines = wrap(note, CARD_W - 4, NOTE_PT) if note else []
            height = 7.5 + WRITE_H * len(rows) + LINE * len(lines) + (1.6 if lines else 0) + 1.2
            cells[key, s] = {"step": step, "rows": rows, "lines": lines, "h": height}
    return cells


def chip(ax, x, y, status):
    colour = GREEN if status < 400 else RED
    ax.text(x, y, str(status), ha="right", va="center", fontsize=12, weight="bold", color="white", zorder=8,
            bbox=dict(boxstyle="round,pad=0.35", fc=colour, ec=colour))


def draw_cell(ax, key, cell, x, y, h):
    step = cell["step"]
    card(ax, x, y, CARD_W, cell["h"] if step["step"].startswith("2") else h)
    ax.text(x + 2, y + 3.4, step["request"], family=MONO, fontsize=MONO_PT, weight="bold", va="center", color=C["ink"])
    chip(ax, x + CARD_W - 2.2, y + 3.4, step["http_status"])
    yy = y + 6.8
    for n, row in enumerate(cell["rows"], 1):
        fill = {"added": YEL, "missing": "#FDECEC"}.get(row["kind"], "white")
        edge = RED if row["kind"] == "missing" else "#C5CBD3"
        ax.add_patch(Rectangle((x + 1.5, yy), CARD_W - 3, WRITE_H - 0.5, fc=fill, ec=edge, lw=1.5 if row["kind"] == "missing" else 0.8,
                               ls="--" if row["kind"] == "missing" else "-", zorder=2))
        ax.text(x + 3.1, yy + 3.55, "×" if row["kind"] == "missing" else str(n), fontsize=11, weight="bold", ha="center",
                va="center", color=RED if row["kind"] == "missing" else C["grey"], zorder=3)
        ax.text(x + 5.2, yy + 2.15, row["write"], family=MONO, fontsize=MONO_PT, va="center", color=C["ink"], zorder=3)
        ax.text(x + 5.2, yy + 5.05, row["text"], fontsize=TEXT_PT - 0.5, va="center", zorder=3,
                color=RED if row["kind"] == "missing" else C["grey"], weight="bold" if row["kind"] == "missing" else "normal")
        row["box"] = (x + 1.5, yy, x + CARD_W - 1.5, yy + WRITE_H - 0.5)
        yy += WRITE_H
    yy += 0.8
    colour = RED if key == "old" and step["http_status"] >= 400 or (key == "old" and step["step"].startswith("1")) else C["ink"]
    if key == "new" and step["step"].startswith("1"):
        colour = AMBER
    for line in cell["lines"]:
        ax.text(x + 2, yy + LINE / 2, line, fontsize=NOTE_PT, va="center", color=colour, zorder=3)
        yy += LINE


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("spec")
    ap.add_argument("--out", required=True)
    args = ap.parse_args()
    spec_path = Path(args.spec).resolve()
    spec = json.loads(spec_path.read_text())
    data = {v["key"]: json.loads((spec_path.parent / v["file"]).read_text()) for v in spec["versions"]}
    cells = layout(spec, data)

    tops, y = [], 25
    for s in range(4):
        tops.append(y)
        y += max(cells["old", s]["h"], cells["new", s]["h"]) + 4
    height = y + 1

    fig = plt.figure(figsize=(WIDTH / 10, height / 10), dpi=150, facecolor="white")
    ax = fig.add_axes([0, 0, 1, 1])
    ax.set_xlim(0, WIDTH)
    ax.set_ylim(height, 0)
    ax.axis("off")
    ax.text(3, 4.2, spec["title"], fontsize=19, weight="bold", va="center", color=C["ink"])
    ax.text(3, 8.6, spec["subtitle"], fontsize=11.5, va="center", color=C["grey"])

    for v in spec["versions"]:
        x = XS[v["key"]]
        ax.add_patch(FancyBboxPatch((x, 12.5), CARD_W, 9.5, boxstyle="round,pad=0,rounding_size=1.2", fc=HEAD, ec="none"))
        ax.text(x + 2, 15.4, v["heading"], fontsize=14, weight="bold", va="center", color=C["ink"])
        ax.text(x + 2, 19.3, v.get("code", data[v["key"]]["code"]), family=MONO, fontsize=9.5, va="center", color=C["grey"])

    for s, label in enumerate(spec["step_labels"]):
        band = max(cells["old", s]["h"], cells["new", s]["h"])
        ax.text(2.5, tops[s] + 2.2, str(s + 1), fontsize=22, weight="bold", va="center", color=C["ink"])
        for i, word_line in enumerate(wrap(label, 17, 12.5)):
            ax.text(2.5, tops[s] + 6.2 + i * 2.9, word_line, fontsize=12.5, weight="bold", va="center", color=C["ink"])
        if s:
            ax.plot([2, WIDTH - 2], [tops[s] - 2, tops[s] - 2], color="#E3E6EB", lw=1, zorder=1)
        for key in ("old", "new"):
            draw_cell(ax, key, cells[key, s], XS[key], tops[s], band)

    # The missing row causes the two 404s on the old side.
    missing = next(r for r in cells["old", 0]["rows"] if r["kind"] == "missing")
    lane = LEFT - 3
    start_y = (missing["box"][1] + missing["box"][3]) / 2
    targets = [tops[1] + 3.4, tops[3] + 3.4]
    ax.plot([missing["box"][0], lane, lane], [start_y, start_y, targets[-1]], color=RED, lw=2, zorder=5)
    for t in targets:
        elbow(ax, [(lane, t), (LEFT, t)], RED, lw=2)

    # The new row is what step 4 reads on the current branch.
    added = next(r for r in cells["new", 0]["rows"] if r["write"].endswith(spec["missing_table"]))
    right = XS["new"] + CARD_W
    lane = right + 3
    start_y = (added["box"][1] + added["box"][3]) / 2
    target = tops[3] + 3.4
    elbow(ax, [(added["box"][2], start_y), (lane, start_y), (lane, target), (right, target)], GREEN, lw=2)

    # Row 2 has to happen before row 6.
    vendor = cells["new", 0]["rows"][1]["box"]
    x = vendor[2] - 2.2
    ax.annotate("", xy=(x, added["box"][1] + 0.5), xytext=(x, vendor[3] - 0.8), zorder=7,
                arrowprops=dict(arrowstyle="-|>", color=AMBER, lw=1.8, mutation_scale=13))
    ax.text(x - 0.9, (vendor[3] + added["box"][1]) / 2, "row 2 first", rotation=90, ha="right", va="center",
            fontsize=9.5, color=AMBER, weight="bold", zorder=7,
            bbox=dict(boxstyle="round,pad=0.2", fc="white", ec="none", alpha=0.9))

    Path(args.out).parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(args.out, dpi=150, facecolor="white")
    print(f"saved {args.out}: {WIDTH / 10:.1f} x {height / 10:.1f} inches")


if __name__ == "__main__":
    main()
