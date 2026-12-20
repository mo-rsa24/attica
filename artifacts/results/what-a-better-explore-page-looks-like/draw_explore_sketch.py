"""Draws two wireframes of the Explore page side by side: how it is built today and what is proposed.
Run: ~/.claude/venvs/figures/bin/python draw_explore_sketch.py   (writes explore-now-and-proposed.png here)"""
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, Rectangle, Circle

INK, LINE, CARD = "#222222", "#bbbbbb", "#ffffff"
CORAL, SKY = "#e0576b", "#cfe6f5"

def box(ax, x, y, w, h, text="", fc=CARD, ec=LINE, lw=1.5, fs=9, color=INK, ls="-", weight="normal", ha="center"):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0,rounding_size=1.2", fc=fc, ec=ec, lw=lw, ls=ls))
    if text:
        tx = x + w / 2 if ha == "center" else x + 2
        ax.text(tx, y + h / 2, text, ha=ha, va="center", fontsize=fs, color=color, weight=weight)

def page(ax, title, proposed):
    ax.set_xlim(0, 100); ax.set_ylim(0, 100); ax.axis("off")
    ax.text(50, 98, title, ha="center", va="top", fontsize=13, weight="bold", color=INK)
    # page background
    if proposed:
        ax.add_patch(Rectangle((0, 0), 100, 93, fc="#f7f7f8", ec="none"))
    else:
        ax.add_patch(Rectangle((0, 0), 100, 93, fc="#e8d9f5", ec="none"))
        for cx, cy, r, c in [(15, 20, 14, "#f5c9d6"), (85, 70, 16, "#c9e3f5"), (60, 10, 11, "#d9f0d9")]:
            ax.add_patch(Circle((cx, cy), r, fc=c, ec="none", alpha=0.8))
    # top nav
    box(ax, 0, 86, 100, 7, "Navigation bar: Explore, Events, Messages ...", fc="#ffffff", ec=INK, fs=8)
    if proposed:
        box(ax, 3, 74, 55, 9, "Search venues, artists, service providers", fs=8, ec=INK)
        for i, t in enumerate(["All", "Venues", "Artists", "Service providers"]):
            box(ax, 3 + i * 14.5 + (i == 3) * 3, 65, 13.5 + (i == 3) * 6, 6, t, fc=CORAL if i == 0 else "#ffffff", ec=CORAL, color="#ffffff" if i == 0 else INK, fs=7.5)
        top = 60
    else:
        ax.text(4, 80, "EXPLORE", fontsize=7, color="#777")
        ax.text(4, 74, "Welcome back, Name", fontsize=13, weight="bold", color=INK)
        ax.text(4, 68, "Discover work from venues, artists ... Share your portfolio updates ...", fontsize=7, color="#555")
        top = 62
    # tabs
    for i, t in enumerate(["For You", "Following"]):
        ax.text(5 + i * 17, top - 2, t, fontsize=9, weight="bold", color=INK if i == 0 else "#888")
    ax.plot([3, 62], [top - 5, top - 5], color=LINE, lw=1)
    ax.plot([3, 14], [top - 5, top - 5], color=CORAL if proposed else INK, lw=2.5)
    # feed cards
    for k in range(2):
        y = top - 36 - k * 0 if False else top - 9 - k * 25
        box(ax, 3, y - 20, 59, 21, "", fc=CARD, ec=LINE)
        ax.add_patch(Circle((8, y - 4), 2.5, fc="#cccccc", ec="none"))
        ax.text(12, y - 3, "Provider name  ·  Venue  ·  2h", fontsize=7.5, color=INK, va="center")
        ax.add_patch(Rectangle((5, y - 17), 55, 10, fc="#e3e3e3", ec="none"))
        ax.text(32, y - 12, "post image", fontsize=7, color="#888", ha="center", va="center")
    # rail
    box(ax, 66, top - 38 if not proposed else top - 38, 31, 44 if not proposed else 44, "", fc=(SKY if not proposed else CARD), ec=LINE if proposed else "#9ac")
    ax.text(68, top + 2, "Artists to follow" if not proposed else "Artists to follow", fontsize=8.5, weight="bold", color=INK, va="center")
    for j in range(3):
        ax.add_patch(Circle((70, top - 6 - j * 11), 2.5, fc="#cccccc", ec="none"))
        ax.text(74, top - 6 - j * 11, f"Artist {j+1}", fontsize=7.5, color=INK, va="center")
        box(ax, 87, top - 8.5 - j * 11, 8, 4.5, "Follow", fc="#ffffff", ec=CORAL if proposed else "#888", fs=6.5)

fig, axes = plt.subplots(1, 2, figsize=(15, 8))
page(axes[0], "Now", False)
page(axes[1], "Proposed", True)
# callouts
axes[0].text(50, 1.5, "Gradient background with three floating blobs; a large welcome block pushes the feed down.", ha="center", fontsize=8.5, color="#a00")
axes[1].text(50, 1.5, "Plain surface; search and role chips on top; the same feed and artist list, in the app's own card style.", ha="center", fontsize=8.5, color="#060")
fig.text(0.5, 0.01, "Wireframe of frontend/src/HomePage.jsx. Same data as today: the feed posts and the artists to follow. New: the search box and the four role chips (not built; they would filter the existing feed).",
         ha="center", fontsize=8, color="#444")
plt.tight_layout(rect=(0, 0.03, 1, 1))
plt.savefig("explore-now-and-proposed.png", dpi=130)
