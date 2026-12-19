from blueprint import Fig
f = Fig(1640, 860, "Figure 2: Inside scheduling, from an approved request to a confirmed booking",
        "Zoom on the Scheduling box of Figure 1. Numbers give the order, blue outline marks what the deposit retry added.")
small = f.box(30, 330, 170, 160, "Scheduling", "one part of", kind="service", sub2="the Django process")
px, py, pw, ph = 300, 100, 1320, 700
f.wedge(small, px, py, ph)
f.panel(px, py, pw, ph, "Three services, the tables each one writes, and the guard under all of them")
rq = f.box(340, 170, 300, 110, "Requests", "create, approve, counter,", sub2="decline, withdraw")
ck = f.box(780, 170, 300, 110, "Checkout", "start hold, pay, release,", sub2="expire lapsed holds")
bk = f.box(1220, 170, 300, 110, "Bookings", "finalize at publish, cancel,", sub2="reschedule, complete")
f.arrow([(640, 225), (780, 225)], 1, "approved", seg=0)
f.arrow([(1080, 225), (1220, 225)], 2, "paid hold", seg=0)
t1 = f.box(340, 360, 300, 80, "BookingRequest", "draft, pending, approved, declined,", kind="data", sub2="counter proposed, withdrawn, expired")
t2 = f.box(780, 360, 300, 80, "CheckoutSession", "30 minute hold, paid time", kind="data")
t3 = f.box(780, 470, 300, 70, "DepositAttempt", "one row per try, accepted or declined", kind="new", tag="new")
t4 = f.box(1220, 360, 300, 80, "Booking", "hold, confirmed, in progress,", kind="data", sub2="completed, cancelled, expired")
for a, b in [((490, 280), (490, 360)), ((930, 280), (930, 360)), ((1370, 280), (1370, 360))]:
    f.arrow([a, b], None, "")
f.arrow([(930, 440), (930, 470)], None, "")
guard = f.box(340, 590, 1180, 80, "AvailabilitySlot: one provider, one time window, one row", "A unique constraint on the window is what stops two people booking the same provider at the same time.", kind="data", sub2="Requests, holds and bookings all claim or free this row.")
for x in (490, 930, 1370):
    f.arrow([(x, 540 if x == 930 else 440), (x, 590)], None, "", color="#888") if x != 930 else None
f.arrow([(930, 540), (930, 590)], None, "", color="#888")
f.box(340, 700, 1180, 70, "Every change also writes AuditLog and OutboxEvent in the same transaction", "A repeated request is answered from IdempotencyRecord instead of being done twice.", kind="note")
f.legend(30, 620, [("service", "code"), ("data", "table"), ("new", "added by the retry")])
f.save("fig2")
