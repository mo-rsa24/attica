"""Draw the whole event as one swimlane, and the three decisions as today beside target.

Every step names a file and a string that must be on the cited line, so a moved line stops the
drawing instead of leaving a wrong reference on the picture.
Usage: ~/.claude/venvs/figures/bin/python draw-swimlane.py
"""
import textwrap
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyArrowPatch, FancyBboxPatch

HERE = Path(__file__).parent
REPO = HERE.parents[2]
B = "backend/main/"
F = "frontend/src/"


def at(path, needle, nth=1):
    seen = 0
    for number, text in enumerate((REPO / path).read_text().splitlines(), 1):
        if needle in text:
            seen += 1
            if seen == nth:
                return f"{path.replace(B, '').replace(F, '').replace('scheduling/', '')}:{number}"
    raise SystemExit(f"not found in {path}: {needle}")


LANES = ["Organizer", "Venue", "Artist", "Service provider", "Ticket buyer", "Nobody\n(no scheduler)"]
ACCEPT = at(F + "BookingRequestPage.jsx", "const handleApprove = async () => {")
CONFIRM = at(B + "scheduling/services.py", "status=Booking.Status.CONFIRMED,")

STEPS = [
    (1, 0, 0, "Starts an event draft", at(B + "events/views.py", "class EventDraftViewSet"), "working"),
    (2, 0, 1, "Requests a venue, artist and caterer, always for 1 guest", at(F + "components/booking/ProviderCard.jsx", "attendee_count: 1"), "broken"),
    (3, 1, 2, "Accepts the request", ACCEPT, "working"),
    (4, 2, 2, "Accepts the request", ACCEPT, "working"),
    (5, 3, 2, "Accepts the request", ACCEPT, "working"),
    (6, 0, 3, "Starts a 30-minute hold, which is optional", at(F + "components/booking/MockCheckoutSheet.jsx", ".startCheckout(authToken"), "working"),
    (7, 5, 4, "Hold runs out and its slot stays taken", at(B + "scheduling/services.py", "if _request_checkout_session_is_active(request, now):"), "broken"),
    (8, 0, 4, "Review labels every accepted request Confirmed", at(F + "ListingReview.jsx", ">Confirmed<"), "broken"),
    (9, 0, 5, "Publishes the event", at(B + "events/views.py", "instance.status = EventDraft.Status.PUBLISHED"), "working"),
    (10, 0, 6, "No live hold: no booking, no message, no retry", at(B + "scheduling/services.py", "skipped_request_ids.append(request.id)"), "broken"),
    (11, 1, 6, "Live hold: booking confirmed", CONFIRM, "working"),
    (12, 2, 6, "Live hold: booking confirmed", CONFIRM, "working"),
    (13, 3, 6, "Live hold: booking confirmed", CONFIRM, "working"),
    (14, 4, 7, "Opens the published event", at(F + "App.jsx", 'path="/events/:id"'), "none"),
    (15, 4, 8, "Clicks Buy Tickets and nothing happens", at(F + "EventListingPage.jsx", "bg-blue-600 text-white font-semibold px-8 py-3"), "missing"),
    (16, 4, 9, "Reserved ticket exists through the API only", at(B + "tickets/views.py", "serializer.save(buyer=self.request.user)"), "missing"),
]
ARROWS = [
    (1, 2, "", "solid"), (2, 3, "", "solid"), (2, 4, "", "solid"), (2, 5, "", "solid"),
    (3, 6, "", "solid"), (4, 6, "", "solid"), (5, 6, "", "solid"),
    (6, 8, "", "solid"), (3, 8, "skips the hold", "red"), (6, 7, "30 minutes pass", "dashed"), (8, 9, "", "solid"),
    (9, 10, "", "red"), (9, 11, "", "solid"), (9, 12, "", "solid"), (9, 13, "", "solid"),
    (13, 14, "", "solid"), (14, 15, "", "solid"), (15, 16, "", "dashed"),
]
STYLE = {
    "working": ("#ffffff", "#1a7f37", "solid", "works"),
    "broken": ("#fff0f0", "#cf222e", "solid", "BROKEN"),
    "missing": ("#f4f4f4", "#8c8c8c", "dashed", "missing"),
    "none": ("#ffffff", "#222222", "solid", "no change"),
}

COLUMN, ROW, W, H = 2.34, 1.9, 2.08, 1.56
fig, ax = plt.subplots(figsize=(24, 12.4), dpi=100)
ax.set_xlim(-1.62, COLUMN * 10 - 0.02)
ax.set_ylim(-ROW * 6, 0.02)
ax.axis("off")
plt.rcParams["font.family"] = "monospace"

for index, lane in enumerate(LANES):
    top = -index * ROW
    ax.add_patch(plt.Rectangle((-1.6, top - ROW), COLUMN * 10 + 1.58, ROW, facecolor="#fafafa" if index % 2 else "#ffffff", edgecolor="#d0d0d0", lw=1))
    ax.text(-1.5, top - ROW / 2, lane, va="center", ha="left", fontsize=14, fontweight="bold", family="monospace")

centre = {}
for number, lane, column, title, ref, mark in STEPS:
    x, y = column * COLUMN + 0.06, -lane * ROW - (ROW - H) / 2 - H
    fill, edge, line, word = STYLE[mark]
    ax.add_patch(FancyBboxPatch((x, y), W, H, boxstyle="round,pad=0,rounding_size=0.05", facecolor=fill, edgecolor=edge, lw=2.4, linestyle=line, zorder=3))
    ax.text(x + 0.08, y + H - 0.09, f"{number}  {word}", va="top", ha="left", fontsize=10.5, fontweight="bold", color=edge, family="monospace", zorder=4)
    ax.text(x + W / 2, y + H / 2 - 0.02, "\n".join(textwrap.wrap(title, 19)), va="center", ha="center", fontsize=9.4, family="monospace", zorder=4)
    shown = ref if ref.startswith(("events/", "tickets/")) else ref.rsplit("/", 1)[-1]
    ax.text(x + W / 2, y + 0.08, shown, va="bottom", ha="center", fontsize=7, color="#444444", family="monospace", zorder=4)
    centre[number] = (x, y, lane, column)


def route(points, kind):
    colour = {"solid": "#222222", "dashed": "#8c8c8c", "red": "#cf222e"}[kind]
    style = "--" if kind == "dashed" else "-"
    xs, ys = zip(*points[:-1])
    ax.plot(xs, ys, color=colour, lw=1.7, linestyle=style, zorder=2, solid_capstyle="butt")
    ax.add_patch(FancyArrowPatch(points[-2], points[-1], arrowstyle="-|>", mutation_scale=15, lw=1.7, color=colour, linestyle=style, shrinkA=0, shrinkB=0, zorder=2))


for a, b, label, kind in ARROWS:
    xa, ya, la, ca = centre[a]
    xb, yb, lb, cb = centre[b]
    if (a, b) == (6, 7):
        down = xa + W / 2
        route([(down, ya), (down, yb + H / 2), (xb, yb + H / 2)], kind)
        ax.text(down - 0.07, yb + H / 2 + 0.12, label, ha="right", fontsize=9.5, color="#555555", family="monospace", zorder=5)
        continue
    if (a, b) == (3, 8):
        y = ya + 0.38
        across = xb + W / 2
        route([(xa + W, y), (across, y), (across, yb)], kind)
        ax.text(xa + W + 1.42, y - 0.2, label, fontsize=9.5, color="#555555", family="monospace", zorder=5)
        continue
    start, end = (xa + W, ya + H / 2), (xb, yb + H / 2)
    trunk = xb - (COLUMN - W) / 2
    route([start, (trunk, start[1]), (trunk, end[1]), end] if start[1] != end[1] else [start, end], kind)

fig.savefig(HERE / "whole-event-swimlane.png", bbox_inches="tight", facecolor="white")

rows = [
    "# The whole event, step by step",
    "",
    "Back to [how the whole event moves](README.md). Each row is one numbered box on",
    "[the swimlane](whole-event-swimlane.png). `Code` is relative to `backend/main/` or `frontend/src/`,",
    "and `services.py` means the one in `scheduling/`.",
    "",
    "| Step | Who | What happens | Code | Result |",
    "|---|---|---|---|---|",
]
for number, lane, _, title, ref, mark in STEPS:
    rows.append(f"| {number} | {LANES[lane].replace(chr(10), ' ')} | {title} | `{ref}` | {STYLE[mark][3]} |")
(HERE / "swimlane.md").write_text("\n".join(rows) + "\n")

R = {
    "cap": at(B + "scheduling/services.py", "if slot.capacity_remaining < attendee_count:"),
    "one": at(F + "components/booking/ProviderCard.jsx", "attendee_count: 1"),
    "ut": at(B + "scheduling/permissions.py", 'getattr(user, "user_type", None) == "organizer"'),
    "up": at(B + "scheduling/permissions.py", 'getattr(user, "user_type", None) in {"vendor", "artist", "venue"}'),
    "chat": at(F + "components/booking/BookingModal.jsx", "fetch('/api/chat/bookings/'"),
    "api": at(B + "vendors/api_urls.py", 'vendors_router.register(r"bookings"'),
}
mermaid = f"""%%{{init: {{'theme': 'base', 'themeVariables': {{'fontFamily': 'monospace', 'primaryColor': '#ffffff', 'primaryBorderColor': '#222222', 'primaryTextColor': '#111111', 'lineColor': '#222222'}}}}}}%%
flowchart LR
  classDef plain fill:#ffffff,stroke:#222222,stroke-width:2px,color:#111111
  classDef open fill:#fff8e6,stroke:#b7791f,stroke-width:2px,stroke-dasharray:5 4,color:#111111
  subgraph NOW["Today, in the code"]
    direction TB
    N1["Five booking tables, rows:<br/>scheduling 2, vendors 5, artists 3,<br/>locations 2, chat 0<br/>{R['chat']} still writes chat<br/>no screen reaches vendors booking"]:::plain
    N2["Capacity compared with guests<br/>200 guests against capacity 1: refused<br/>{R['cap']}<br/>wizard sends 1 guest, {R['one']}"]:::plain
    N3["Two role systems<br/>checks accept user_type or roles<br/>{R['ut']}, {R['up']}<br/>53 of 82 users hold no role"]:::plain
  end
  subgraph NEXT["Your decisions"]
    direction TB
    G1["scheduling is the one booking path<br/>new work adds nothing to<br/>chat, artists or locations"]:::plain
    G4["vendors booking is retired too<br/>new work adds nothing to it<br/>5 rows and API at {R['api']} stay for now"]:::plain
    G2["A slot counts bookings at once<br/>200 guests use 1 unit<br/>wizard sends the real guest count"]:::plain
    G3["roles is the one role system<br/>the 53 users get a role"]:::plain
  end
  N1 --> G1
  N1 --> G4
  N2 --> G2
  N3 --> G3
  style NEXT fill:#eaf1ff,stroke:#a8c7fa,stroke-width:3px
"""
(HERE / "decisions-today-and-target.mmd").write_text(mermaid)
print("steps", len(STEPS), "arrows", len(ARROWS))
for number, _, _, _, ref, mark in STEPS:
    print(number, mark, ref)
