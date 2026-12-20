"""Draw the burndown for the fix loop.

Usage: draw_fix_loop_figures.py [JOBS_MERGED]
JOBS_MERGED is 0 to 4: how many of the four jobs are built and checked. It draws the
burndown with those steps solid and the rest dashed. Writes one PNG beside
this file.
"""
import sys
from pathlib import Path
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

HERE = Path(__file__).parent
plt.rcParams["font.family"] = "DejaVu Sans Mono"
CLAUDE, CODEX, YOU = "#eaf1ff", "#efe6ff", "#fff3b0"

# ---- Burndown -----------------------------------------------------------
merged = int(sys.argv[1]) if len(sys.argv) > 1 else 0
steps = ["Now", "Job 1\nchecked", "Job 2\nchecked", "Job 3\nchecked", "Job 4\nchecked"]
left = [12, 8, 5, 3, 0]
notes = ["12 fixes", "F-45 F-46 F-47 F-51", "F-48 F-49 F-52", "F-50 F-53", "F-41 F-42 F-44"]
fig, ax = plt.subplots(figsize=(10, 5.2))
ax.plot(range(5), left, ls="--", color="#999999", lw=2, marker="o", mfc="white")
ax.plot(range(merged + 1), left[: merged + 1], color="#222222", lw=3, marker="o", mfc="#d9f2d9", ms=10)
for i, (v, n) in enumerate(zip(left, notes)):
    ha = "left"
    dx = 10
    ax.annotate(f"{v} left", (i, v), textcoords="offset points", xytext=(dx, 24), ha=ha, fontsize=11, fontweight="bold")
    if i:
        ax.annotate("removes " + n, (i, v), textcoords="offset points", xytext=(dx, 11), ha=ha, fontsize=8.5, color="#444444")
ax.axvspan(3.05, 3.95, color="#ffe0b3", alpha=0.5)
ax.text(3.5, 10.2, "Job 4 starts only\nafter you say yes\nto the dashboard\ncard design (D-8)", ha="center", va="top", fontsize=8.5)
ax.set_xticks(range(5)); ax.set_xticklabels(steps, fontsize=10)
ax.set_xlim(-0.3, 5.1); ax.set_ylim(-0.8, 13.5); ax.set_yticks(range(0, 13, 2))
ax.set_ylabel("Fixes not yet built and checked (out of 12)")
ax.set_title("Fixes left to build and check. Solid is done, dashed is planned.", fontsize=11, loc="left")
for s in ("top", "right"): ax.spines[s].set_visible(False)
fig.savefig(HERE / "fix-loop-burndown.png", dpi=130, bbox_inches="tight", facecolor="white")
