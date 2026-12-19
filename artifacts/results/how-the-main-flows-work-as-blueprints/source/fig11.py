from blueprint import Fig
F, B, A = "#c0392b", "#a21caf", "#0f766e"
f = Fig(1640, 1300, "Figure 11: What is still wrong around event creation, marked on the flow",
        "Same flow as Figure 4, arrows greyed. Each marker is a problem the code still shows today (checked 2026-12-19). Fixed problems are listed at the bottom, not marked.")
for x, t in [(30, "Clients"), (450, "Services, one Django process"), (830, "Tables (SQLite today)"), (1150, "Background")]:
    f.text(x, 98, t, 12, "700", "#666")
f.box(30, 110, 170, 490, "Organizer", "browser: React app", "client")
f.box(30, 640, 170, 90, "Provider", "browser: dashboard", "client")
f.bar(250, 110, 44, 680, "Gateway: /api", label_y=330)
f.box(450, 120, 220, 90, "Events", "drafts and published events")
f.box(450, 265, 220, 90, "Finalize", "turns held requests", sub2="into bookings")
f.box(450, 410, 220, 90, "Requests", "send, approve, counter, decline")
f.box(450, 555, 220, 90, "Checkout", "30 minute hold, mock deposit")
f.box(450, 690, 220, 76, "Locations", "address search", kind="service")
f.box(830, 120, 230, 90, "EventDraft, Event", "the draft, then the published event", kind="data")
f.box(830, 265, 230, 90, "Booking, AvailabilitySlot", "one confirmed booking per request", kind="data")
f.box(830, 410, 230, 90, "BookingRequest", "pending, approved, declined...", kind="data")
f.box(830, 555, 230, 90, "CheckoutSession", "and DepositAttempt", kind="data")
f.box(830, 690, 230, 76, "CI pipeline", "runs tests on each push", kind="client")
f.box(1150, 410, 190, 90, "OutboxEvent", "one row per change", kind="data")
f.box(1150, 590, 190, 90, "Outbox worker", "run_outbox_worker", sub2="started by hand", kind="fail")
f.box(1420, 590, 180, 90, "Notifications", "rows the bell reads", kind="data")
f.box(1150, 700, 190, 66, "Repository", "files committed to git", kind="client")
G, g = 294, "#9aa0a6"
for pts in ([(200,140),(G,140),(450,140)], [(200,195),(G,195),(450,195)], [(200,430),(G,430),(450,430)], [(200,575),(G,575),(450,575)], [(200,685),(G,685),(420,685),(420,480),(450,480)]):
    f.arrow(pts, None, "", color=g)
for pts in ([(560,210),(560,265)], [(670,310),(830,310)], [(670,165),(830,165)], [(670,455),(830,455)], [(670,600),(830,600)], [(1060,455),(1150,455)], [(1245,500),(1245,590)], [(1340,635),(1420,635)]):
    f.arrow(pts, None, "", color=g)
# Front end
for x, c in [(62, "F1"), (107, "F2"), (152, "F4")]: f.flag(x, 126, c, F)
f.flag(272, 150, "F3", F)
# Back end
for x, c in [(482, "B1"), (524, "B2"), (566, "B3")]: f.flag(x, 120, c, B)
for x, c in [(482, "B4"), (524, "B5"), (566, "B8")]: f.flag(x, 410, c, B)
f.flag(482, 690, "B6", B)
f.flag(862, 410, "B7", B)
f.flag(62, 640, "B9", B, hollow=True)
# Architecture
f.flag(272, 205, "A4", A)
f.flag(862, 265, "A2", A)
f.flag(482, 555, "A1", A)
f.flag(1182, 590, "A1", A)
f.flag(862, 690, "A3", A)
f.flag(1182, 700, "A5", A)
f.legend(1420, 700, [("client", "browser or file"), ("service", "code"), ("data", "table"), ("fail", "started by hand")])
# List
f.text(30, 828, "The problems, by layer. Each line gives the file and line where it shows today.", 14, "700", "#222")
cols = [
  (30, "Front-end", F, [("F1","A live event cannot be edited in the workspace","EventPanel.jsx:652"),
                       ("F2","Dashboard shows 'No date set' on every event","EventOrganizerDashboard.jsx:81"),
                       ("F3","Two HTTP clients, one hardcodes port 8000","utils/useAxios.js:10"),
                       ("F4","Dashboard counts expired requests, misses bookings","EventOrganizerDashboard.jsx:303")]),
  (425, "Back-end, publishing", B, [("B1","Republishing can clear a required field","events/views.py:573"),
                       ("B2","Event-level publish skips the required checks","events/views.py:155"),
                       ("B3","End date stored in UTC, a day early","events/views.py:536"),
                       ("B7","Deleting a draft drops its pending requests","events/views.py:375")]),
  (820, "Back-end, requests and venues", B, [("B4","A booked provider can still be asked","scheduling/services.py:477"),
                       ("B5","Accepting a counter leaves the event time as it was","scheduling/services.py:1145"),
                       ("B6","Address search lists unapproved venues","locations/views.py:27"),
                       ("B8","Wrong-user withdraw or nudge is a server error","scheduling/services.py:1887"),
                       ("B9","28 of 34 venues cannot be booked (data, not rechecked)","seed_marketplace.py:288")]),
  (1215, "Architecture and operations", A, [("A1","Outbox worker and hold expiry start by hand","no Procfile or compose file"),
                       ("A2","Overlap guard unproven on PostgreSQL","scheduling/models.py:227"),
                       ("A3","CI cache key file is git-ignored","ci.yml:62, .gitignore:45"),
                       ("A4","Tokens cannot be revoked; socket token in URL","settings.py:216, consumers.py:32"),
                       ("A5","A second stale database is committed","backend/main/db.sqlite3_")]),
]
for x, head, color, rows in cols:
    f.text(x, 860, head, 13, "700", color)
    for i, (code, txt, ev) in enumerate(rows):
        y = 890 + i * 46
        f.flag(x + 18, y - 4, code, color, hollow=(code == "B9"))
        f.text(x + 44, y, txt, 12.5, "400", "#111")
        f.text(x + 44, y + 16, ev, 11.5, "400", "#666")
f.text(30, 1150, "Fixed since the August list, 12 of them, each confirmed in the code today", 13, "700", "#2f6f3a")
f.text(30, 1170, "Dashboard and event picker load (my-events), a picked address is kept, the review shows the basics, map zoom keeps the address, the Booking Summary button clears the nav,", 12, "400", "#222")
f.text(30, 1188, "My Events resume works for organizers, the date popover keeps its error on screen, wording after publish is right, a past date is refused, an uploaded image is kept,", 12, "400", "#222")
f.text(30, 1206, "another organizer's draft is a 404 on every path, and the venue address reaches the published event.", 12, "400", "#222")
f.text(30, 1236, "Partly fixed: a negative price is refused, but there is no upper limit beyond the field's ten digits (events/views.py:79).", 12, "400", "#222")
f.text(30, 1262, "Named in the two plans, not checked in code: the browser tests log in with a wrong storage key, autosave and unsaved-changes guard, four competing booking shapes, outbox rows with no reaper,", 12, "400", "#666")
f.text(30, 1280, "an AllowAny default with no login throttle, sockets with no common reconnect, eleven type sizes, and no deployment decision.", 12, "400", "#666")
f.save("fig11")
