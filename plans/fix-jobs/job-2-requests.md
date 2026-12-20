# Job 2: requests (three fixes, scheduling backend only)

Work only in this folder, in `backend/main/scheduling/`. Claims are held for you under holder
`interactive-codex-J-2` on `services.py`, `views.py`, `serializers.py` and `exceptions.py`. If you need
to edit any other existing file, stop on that edit and name it in your report. Do not read anything
outside this folder. This folder starts from the Job 1 branch, so the event publish rules and
`EVENT_TIME_ZONE` setting already exist here.

**Run tests with exactly this**, from `backend/main`:
`/home/molef/lobola/bin/python manage.py test scheduling`. The system `python3` has no Django. Five
scheduling tests need Redis and cannot run in your sandbox (the outbox worker tests and
`test_ops_summary_includes_outbox_constraints_and_conflicts`): name them and move on. Add no migration;
if a fix needs one, stop on that fix, do the others, and say what the migration would be.

For each fix write the test first, show it FAILING for the stated reason, then fix, then show it
passing. New tests go in `backend/main/scheduling/test_fix_f<id>.py`. Line numbers are hints from today.

## F-48: a booked provider is refused when the request is sent

Owner's decision: "Refuse when sending." A provider already booked for a time cannot be asked for it
again; the screen will grey them, and the server refuses with a plain message.

Today: `create_request` in `services.py` only stops a second venue request by the same organizer. A
provider who already has a CONFIRMED booking overlapping the window can still be asked, and the clash
only appears later at the hold (the "Resource is already booked for booking #..." conflicts further
down the file).

Wanted: before a new request is saved, `create_request` refuses with the same kind of conflict error the
hold uses, and a short plain message ("This provider is already booked for that time."), when the
resource has a confirmed booking overlapping the requested window, using the same overlap rule and
capacity rule the hold uses (read `_lock_overlapping_slots` and the hold's conflict query and reuse them;
do not invent a second definition of "booked"). A pending request from someone else does NOT block; only
a confirmed booking (or whatever the hold treats as consuming capacity) does. The refusal must come
through the API view as the same HTTP status the hold's conflict returns, with that message.

Tests: a provider with a confirmed booking is refused for an overlapping window (and nothing is saved);
an adjacent window (starts exactly when the booking ends) is accepted; a provider with only a pending
request from another organizer is accepted; a resource with capacity above 1 still accepts until full.

## F-49: accepting a counter-offer asks the organizer whether to move the event time

Owner's decision: "Ask the organizer: move the event to the new time, or keep it."

Today: `accept_counter` makes the booking at the counter window but never changes the event, so the
event can say 18:00 while the booking says 20:00, and nothing says so.

Wanted, in two parts. (1) Every response from the accept-counter endpoint tells the screen whether the
event's own time now differs from the agreed window: add `event_time_differs` (boolean), plus
`event_window` and `agreed_window` (start and end, ISO strings), to the response. For a published
event compare its `start_date`/`end_date`/times; for a draft compare the draft's step 1 start and end.
(2) The endpoint accepts an optional `move_event_time` boolean in the body. When it is `true`, the
event (or the draft's step 1) is moved to the agreed window in the same transaction, using
`settings.EVENT_TIME_ZONE` to work out the local date. When absent or false the event is left alone.
Nothing else about accepting changes. The screen's question is built later; here only the API.

Tests: accepting with no flag leaves the event and returns `event_time_differs` true with both windows;
accepting with `move_event_time` true moves the event to the agreed window and returns false;
accepting a counter that equals the event's own time returns false; the same for a draft.

## F-52: a wrong-user withdraw or nudge is a clean refusal

Today: the withdraw endpoint and the nudge endpoint (`views.py`, calls to `withdraw_request` and
`nudge_organizer_checkout`) can be reached by a user who is not the request's organizer (withdraw) or
not its provider (nudge). Find out what actually happens (a 500, a leaked detail, a state change, a
notification) by running it, and report it.

Wanted: a clean refusal with a plain message and the right status (403 for a user who may not act on
it, 404 if the project already hides other users' requests that way), no state change, no audit entry
as if it succeeded, and no notification sent. Follow how the other endpoints refuse the same case.

Tests: another organizer withdrawing, an unrelated user nudging, and a provider withdrawing someone
else's request, each refused with no change in the request's status and no notification created.

## What done looks like

All new tests pass and `manage.py test scheduling` passes except the five Redis tests. Your report lists
per fix: file and function changed, the test that failed first and why, and the line where it passes.
