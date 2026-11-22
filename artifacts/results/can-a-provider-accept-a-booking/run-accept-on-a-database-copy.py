import datetime as dt, json, os, sys
import django
django.setup()
from django.conf import settings
from django.contrib.auth import get_user_model
from events.models import Event, EventDraft
from scheduling import services as sv
from scheduling.models import AuditLog, AvailabilitySlot, Booking, BookingConflictIncident, BookingRequest, MarketplaceResource, OutboxEvent

assert str(settings.DATABASES['default']['NAME']).endswith('/accept/db.sqlite3')
org = get_user_model().objects.get(id=72)
day = dt.date(2026, 11, 24)

def first(x): return x[0] if isinstance(x, tuple) else x
def window(res):
    s = AvailabilitySlot.objects.filter(resource=res, start_at__date=day, is_bookable=True).order_by('start_at').first()
    if not s: raise SystemExit(f'no slot for resource {res.id}')
    return s, s.start_at + dt.timedelta(hours=2), s.start_at + dt.timedelta(hours=4)
def snap(): return dict(audit=AuditLog.objects.count(), outbox=OutboxEvent.objects.count(), booking=Booking.objects.count(), conflicts=BookingConflictIncident.objects.count())
def step(log, name, fn):
    try:
        v = fn(); log.append([name, 'ok']); return v
    except Exception as e:
        log.append([name, f'{type(e).__name__}: {str(e)[:110]}']); return None

out = []
def event_door(rid, n):
    res = MarketplaceResource.objects.get(id=rid); slot, a, b = window(res); before = snap(); log = []
    req = step(log, 'request', lambda: first(sv.create_request(organizer=org, event=Event.objects.get(id=37), resource=res, start_at=a, end_at=b, attendee_count=n)))
    if req: step(log, 'provider accepts', lambda: sv.approve_request(reviewer=res.owner, booking_request=req))
    slot.refresh_from_db(); after = snap()
    out.append(dict(door='published event', resource=rid, type=res.resource_type, attendees=n, steps=log, status=BookingRequest.objects.get(id=req.id).status if req else None, slot_reserved=slot.capacity_reserved, slot_total=slot.capacity_total, added={k: after[k]-before[k] for k in after}))

def draft_door(rid, n):
    res = MarketplaceResource.objects.get(id=rid); slot, a, b = window(res); before = snap(); log = []
    draft = EventDraft.objects.create(organizer=org, current_step='step3')
    req = step(log, 'request', lambda: first(sv.create_request(organizer=org, event_draft=draft, resource=res, start_at=a, end_at=b, attendee_count=n)))
    if req:
        ok = step(log, 'provider accepts', lambda: sv.approve_request(reviewer=res.owner, booking_request=req))
        if ok is not None:
            step(log, 'organizer holds the slot', lambda: sv.start_checkout_session(organizer=org, event_draft=draft, request_ids=[req.id]))
            ev = Event.objects.get(id=37); ev.pk = None; ev.id = None
            for f in ('slug',):
                if hasattr(ev, f): setattr(ev, f, f'accept-test-{rid}-{n}')
            step(log, 'copy event for publish', lambda: ev.save())
            if ev.pk: step(log, 'publish finalizes booking', lambda: sv.finalize_draft_bookings(draft=draft, published_event=ev, organizer=org))
    slot.refresh_from_db(); after = snap()
    out.append(dict(door='wizard draft', resource=rid, type=res.resource_type, attendees=n, steps=log, status=BookingRequest.objects.get(id=req.id).status if req else None, slot_reserved=slot.capacity_reserved, slot_total=slot.capacity_total, added={k: after[k]-before[k] for k in after}))

event_door(8, 1); event_door(9, 200); draft_door(1, 1); draft_door(2, 200); draft_door(5, 1); draft_door(6, 200)
json.dump(out, open(sys.argv[1], 'w'), indent=1, default=str)
for r in out:
    print(r['door'], r['type'], 'attendees', r['attendees'], '| final', r['status'], '| slot', f"{r['slot_reserved']}/{r['slot_total']}", '| added', r['added'])
    for s in r['steps']: print('   ', s[0], '->', s[1])
