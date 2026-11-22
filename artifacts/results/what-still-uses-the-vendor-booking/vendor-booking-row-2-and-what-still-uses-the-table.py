#!/usr/bin/env python3
"""Draw one vendors.Booking row, its links, and the code that still reads or writes its table.

Every database value is read from SQLite in read-only mode when this runs. Every code citation is
checked against the file: the run stops if the cited line no longer holds the expected text. People
appear by role and id, and no name, email or phone column is ever selected.

    PYTHONDONTWRITEBYTECODE=1 ~/miniconda3/bin/python -I \
        vendor-booking-row-2-and-what-still-uses-the-table.py
"""

import argparse
import hashlib
import json
import sqlite3
import sys
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, Rectangle

HERE = Path(__file__).resolve().parent
REPO = Path("/home/molef/Work/attica")
DB = REPO / "backend/main/db.sqlite3"
ROW = 2

INK, GREY, LINE, BLUE, RED, AMBER = "#1F2430", "#6B7280", "#9AA3AF", "#1E6FD9", "#C81E1E", "#8A5A00"
HEAD, YELLOW, PINK, GREEN = "#E8EBF0", "#FFF3A3", "#FDE7E7", "#E6F4EA"
RH = 4.3

# (file, line, text the line must contain)
CITATIONS = [
    ("backend/main/vendors/api_urls.py", 21, 'register(r"bookings", BookingViewSet'),
    ("backend/main/vendors/views.py", 542, "class BookingViewSet"),
    ("backend/main/vendors/views.py", 544, "IsAuthenticatedOrReadOnly"),
    ("backend/main/vendors/views.py", 547, "Booking.objects"),
    ("backend/main/vendors/serializers.py", 53, "class BookingSerializer"),
    ("backend/main/vendors/admin.py", 57, "admin.site.register(Booking)"),
    ("backend/main/events/admin.py", 5, "Booking as VendorBooking"),
    ("backend/main/events/admin.py", 30, "class VendorBookingInline"),
    ("backend/main/events/admin.py", 52, "inlines = [PromoCodeInline, TicketInline]"),
    ("backend/main/vendors/management/commands/load_bookings.py", 19, "Booking.objects.create"),
    ("backend/main/data.json", 3625, '"model": "vendors.booking"'),
    ("backend/main/data.json", 3689, '"model": "vendors.booking"'),
    ("backend/main/vendors/models.py", 227, "class Booking(models.Model)"),
    ("backend/main/vendors/models.py", 233, "on_delete=models.CASCADE"),
    ("backend/main/vendors/models.py", 234, "on_delete=models.CASCADE"),
    ("backend/main/vendors/models.py", 235, "on_delete=models.CASCADE"),
    ("backend/main/vendors/views.py", 338, "class ServiceViewSet"),
    ("backend/main/vendors/views.py", 373, "Reservation.objects.filter"),
    ("backend/main/vendors/views.py", 488, "class VendorViewSet"),
    ("frontend/src/RequestToBook.jsx", 19, "/api/vendors/booking-requests/"),
    ("frontend/src/RequestToBook2.jsx", 7, "/api/services/${serviceId}/request-book/"),
    ("frontend/src/ReservationWidget.jsx", 49, "/availability/"),
    ("frontend/src/App.jsx", 93, 'path="/services/:id"'),
    ("frontend/src/App.jsx", 139, 'path="/services/:id/request"'),
]


def check_citations():
    for rel, line, text in CITATIONS:
        lines = (REPO / rel).read_text().splitlines()
        if line > len(lines) or text not in lines[line - 1]:
            sys.exit(f"{rel}:{line} no longer holds {text!r}")


def read_values(db):
    con = sqlite3.connect(f"file:{db}?mode=ro", uri=True)
    one = lambda sql, *args: con.execute(sql, args).fetchone()
    count = lambda sql, *args: one(sql, *args)[0]
    b = dict(zip(
        ("id", "user_id", "service_id", "event_id", "start_date", "end_date", "timeslot", "status", "created_at"),
        one("select id,user_id,service_id,event_id,start_date,end_date,timeslot,status,created_at "
            "from vendors_booking where id=?", ROW)))
    s = dict(zip(("id", "vendor_id", "category_id", "price", "max_capacity"),
                 one("select id,vendor_id,category_id,price,max_capacity from vendors_service where id=?",
                     b["service_id"])))
    v = dict(zip(("id", "user_id"), one("select id,user_id from vendors_vendor where id=?", s["vendor_id"])))
    tables = [r[0] for r in con.execute("select name from sqlite_master where type='table'")]
    fk_in = sum(1 for t in tables for f in con.execute(f'pragma foreign_key_list("{t}")') if f[2] == "vendors_booking")
    day = b["start_date"]
    end = b["end_date"]
    ctype = one("select id from django_content_type where app_label='vendors' and model='booking'")[0]
    inbound = {}
    for t in tables:
        for f in con.execute(f'pragma foreign_key_list("{t}")').fetchall():
            inbound.setdefault(f[2], []).append((t, f[3]))
    refs = lambda target, key: 0 if key is None else sum(
        count(f'select count(*) from "{t}" where "{c}"=?', key) for t, c in inbound.get(target, []))
    row_choice = {}
    for bid, sid, uid in con.execute("select id,service_id,user_id from vendors_booking").fetchall():
        vid = one("select vendor_id from vendors_service where id=?", sid)[0]
        account = one("select user_id from vendors_vendor where id=?", vid)[0]
        row_choice[bid] = {
            "rows_linked_to_its_user_service_and_vendor": refs("users_customuser", uid) + refs("vendors_service", sid)
            + refs("vendors_vendor", vid) - 2,
            "rows_linked_to_its_provider_account": refs("users_customuser", account),
        }
    values = {
        "row_choice": row_choice,
        "booking": b,
        "booker": {"id": b["user_id"], "role": one("select user_type from users_customuser where id=?", b["user_id"])[0]},
        "service": s,
        "vendor": {**v, "account_role": one("select user_type from users_customuser where id=?", v["user_id"])[0]},
        "table_rows": count("select count(*) from vendors_booking"),
        "points_back": {
            "foreign keys to vendors_booking, every table": fk_in,
            "notifications linking to booking 2": count(
                "select count(*) from notifications_notification where link_type='booking' and link_id=?", ROW),
            "admin log entries on this table": count(
                "select count(*) from django_admin_log where content_type_id=?", ctype),
        },
        "scheduling": {
            f"scheduling requests by organizer {b['user_id']}": count(
                "select count(*) from scheduling_bookingrequest where organizer_id=?", b["user_id"]),
            f"scheduling bookings by organizer {b['user_id']}": count(
                "select count(*) from scheduling_booking where organizer_id=?", b["user_id"]),
            f"requests or bookings touching {day}": count(
                "select count(*) from scheduling_bookingrequest where date(requested_start_at)<=? "
                "and date(requested_end_at)>=?", end, day) + count(
                "select count(*) from scheduling_booking where date(start_at)<=? and date(end_at)>=?", end, day),
        },
        "expected_missing": {
            "events_event row for event_id": 0 if b["event_id"] is None else 1,
            f"marketplace resource for vendor {v['id']}": count(
                "select count(*) from scheduling_marketplaceresource where vendor_id=?", v["id"]),
            "vendors_reservation, whole table": count("select count(*) from vendors_reservation"),
            "chat_booking, whole table": count("select count(*) from chat_booking"),
        },
    }
    con.close()
    return values


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def table(ax, x, y, title, headers, rows, widths, hits=(), boxed=(), fills=None, size=10):
    h = 6 + RH * (len(rows) + 1) + 1.5
    w = sum(widths) + 3
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0,rounding_size=1.2", fc="white", ec=LINE, lw=1.2))
    ax.text(x + 1.5, y + 3.1, title, fontsize=12, weight="bold", va="center", color=INK)
    cells = {}
    for r in range(-1, len(rows)):
        xx, yy = x + 1.5, y + 6 + (r + 1) * RH
        for c, cw in enumerate(widths):
            fc = HEAD if r == -1 else YELLOW if r in hits else "white"
            if fills and r >= 0 and (r, c) in fills:
                fc = fills[(r, c)]
            ax.add_patch(Rectangle((xx, yy), cw, RH, fc=fc, ec="#C5CBD3", lw=0.7, zorder=2))
            text = headers[c] if r == -1 else str(rows[r][c])
            ax.text(xx + 0.7, yy + RH / 2, text, fontsize=size, va="center", zorder=3,
                    weight="bold" if r == -1 else "normal", color=INK)
            cells[(r, c)] = (xx, yy, xx + cw, yy + RH)
            xx += cw
    for rc in boxed:
        x0, y0, x1, y1 = cells[rc]
        ax.add_patch(Rectangle((x0 + .15, y0 + .15), x1 - x0 - .3, y1 - y0 - .3, fill=False, ec=RED, lw=2, zorder=6))
    return cells, (x, y, x + w, y + h)


def arrow(ax, pts, text=None, at=None, colour=BLUE):
    xs, ys = zip(*pts)
    ax.plot(xs, ys, color=colour, lw=1.8, zorder=4)
    ax.annotate("", xy=pts[-1], xytext=pts[-2], zorder=5,
                arrowprops=dict(arrowstyle="-|>", color=colour, lw=1.8, mutation_scale=14))
    if text:
        ax.text(at[0], at[1], text, fontsize=8.5, ha="center", va="center", color=colour, zorder=7,
                bbox=dict(boxstyle="round,pad=0.25", fc="white", ec=colour, lw=1))


def draw(v, out):
    W, H = 212, 170
    fig = plt.figure(figsize=(W / 10, H / 10), dpi=150, facecolor="white")
    ax = fig.add_axes([0, 0, 1, 1])
    ax.set_xlim(0, W)
    ax.set_ylim(H, 0)
    ax.axis("off")
    ax.text(W / 2, 6, "The retired vendors.Booking: one row, its links, and what blocks removing the table",
            fontsize=17, weight="bold", ha="center", va="center", color=INK)
    ax.text(W / 2, 11.5, f"Booking {ROW} of {v['table_rows']}, chosen for the most linked data. Read-only, 2026-11-22. "
            "People are shown by role and id.", fontsize=10.5, ha="center", va="center", color=GREY)

    b = v["booking"]
    rows = [(k, "NULL" if b[k] is None else (str(b[k])[:19] if k == "created_at" else b[k]))
            for k in ("id", "user_id", "service_id", "event_id", "start_date", "end_date", "timeslot", "status", "created_at")]
    c0, _ = table(ax, 6, 18, f"vendors_booking: row {ROW}", ["column", "value"], rows, [19, 25], hits=range(len(rows)),
                  boxed=[(1, 1), (2, 1), (3, 1)])

    cu, bu = table(ax, 74, 18, f"the booker: users_customuser {v['booker']['id']}", ["id", "role"],
                   [(v["booker"]["id"], v["booker"]["role"])], [12, 25], hits=[0], boxed=[(0, 0)])
    s = v["service"]
    cs, bs = table(ax, 74, 36, f"what was booked: vendors_service {s['id']}", ["id", "vendor_id", "price", "max guests"],
                   [(s["id"], s["vendor_id"], s["price"], s["max_capacity"])], [7, 13, 11, 15], hits=[0],
                   boxed=[(0, 0), (0, 1)])
    cv, bv = table(ax, 74, 57, f"the provider: vendors_vendor {v['vendor']['id']}", ["id", "account id", "account role"],
                   [(v["vendor"]["id"], v["vendor"]["user_id"], v["vendor"]["account_role"])], [7, 15, 18], hits=[0],
                   boxed=[(0, 0)])
    ce, be = table(ax, 74, 76, "the event: events_event", ["id", "result"], [("NULL", "no event on this booking")],
                   [10, 30], fills={(0, 0): PINK, (0, 1): PINK})

    def row_right(r):
        x0, y0, x1, y1 = c0[(r, 1)]
        return x1, (y0 + y1) / 2

    def left_mid(cells, key):
        x0, y0, x1, y1 = cells[key]
        return x0, (y0 + y1) / 2

    for r, cells, key, gx, label in ((1, cu, (0, 0), 62, "user_id 7"), (2, cs, (0, 0), 66, "service_id 2"),
                                      (3, ce, (0, 0), 58, "event_id NULL")):
        ax0, ay = row_right(r)
        tx, ty = left_mid(cells, key)
        colour = RED if r == 3 else BLUE
        arrow(ax, [(ax0 + 1.5, ay), (gx, ay), (gx, ty), (tx - .2, ty)], label, (gx, (ay + ty) / 2), colour)
    x0, y0, x1, y1 = cs[(0, 1)]
    tx, ty = left_mid(cv, (0, 0))
    arrow(ax, [((x0 + x1) / 2, y1), ((x0 + x1) / 2, 54.6), (71, 54.6), (71, ty), (tx - .2, ty)], "vendor_id 1", (80, 54.6))

    back = list(v["points_back"].items())
    cb, bb = table(ax, 134, 18, "What points back at row 2: nothing", ["check", "rows"], back, [58, 10],
                   fills={(i, 1): GREEN for i in range(len(back))})
    sched = list(v["scheduling"].items())
    table(ax, 134, 45.5, "Same booking in scheduling? No", ["check", "rows"], sched, [58, 10],
          fills={(i, 1): PINK for i in range(len(sched))})
    missing = list(v["expected_missing"].items())
    table(ax, 134, 73, "A row was expected, none exists", ["table", "rows"], missing, [58, 10],
          fills={(i, 1): PINK for i in range(len(missing))})

    uses = [
        ("1", "REST API, reads and writes", "vendors/api_urls.py:21, views.py:542, serializers.py:53",
         "Open to anonymous reads, any login can edit", "None: no frontend call"),
        ("2", "Django admin, reads and writes", "vendors/admin.py:57", "/admin/vendors/booking/", "Staff admin only"),
        ("3", "Import, reads nothing", "events/admin.py:5 and :30", "Inline not mounted (:52); import breaks startup",
         "None"),
        ("4", "Seed command, writes", "vendors/management/commands/load_bookings.py:19",
         "A rerun adds 5 more rows", "None"),
        ("5", "Fixture, writes on loaddata", "backend/main/data.json:3625 to :3703", "Holds all 5 rows", "None"),
        ("6", "Cascade, deletes", "vendors/models.py:233 to :235",
         "Deleting its service, vendor or user deletes it", "No screen sends these deletes"),
        ("7", "The model and table", "vendors/models.py:227, then a new migration", "Remove last", "None"),
    ]
    table(ax, 6, 106, "What still reads or writes vendors_booking, in the order to remove it",
          ["step", "what", "where", "what it does", "real screen?"], uses, [10, 45, 66, 52, 26])
    ax.text(6, 153, "Frontend calls to this table: 0.", fontsize=11, weight="bold", color=INK, va="center")
    ax.text(34, 153, "Three booking-looking callers reach other tables or nothing:", fontsize=11, color=INK, va="center")
    ax.text(6, 158, "/services/:id/request  RequestToBook.jsx:19, POST returns 404     |     /services/:id modal  "
            "RequestToBook2.jsx:7, POST returns 404     |     /services/:id  ReservationWidget.jsx:49 reads "
            "vendors_reservation (views.py:373)", fontsize=9.5, color=GREY, va="center")
    picked, other = v["row_choice"][ROW], v["row_choice"][1]
    ax.text(6, 163, f"Rows 1 and 2 tie at {picked['rows_linked_to_its_user_service_and_vendor']} linked rows; row 2's "
            f"provider account links {picked['rows_linked_to_its_provider_account']} rows against "
            f"{other['rows_linked_to_its_provider_account']}. The anonymous read ran on a database copy; "
            "the edit and delete claims are read from the code.",
            fontsize=9.5, color=AMBER, style="italic", va="center")
    fig.savefig(out, dpi=150, facecolor="white")
    plt.close(fig)


def main():
    ap = argparse.ArgumentParser()
    stem = "vendor-booking-row-2-and-what-still-uses-the-table"
    ap.add_argument("--out", default=str(HERE / f"{stem}.png"))
    ap.add_argument("--values", default=str(HERE / f"{stem}.json"))
    args = ap.parse_args()
    check_citations()
    before = sha(DB)
    values = read_values(DB)
    draw(values, args.out)
    after = sha(DB)
    Path(args.values).write_text(json.dumps({
        "drawn": "2026-11-22", "database": str(DB), "sha256_before": before, "sha256_after": after,
        "citations_checked": [f"{f}:{n}" for f, n, _ in CITATIONS], "values": values}, indent=1, default=str) + "\n")
    print("before", before)
    print("after ", after)
    print("saved", args.out)


if __name__ == "__main__":
    main()
