# Job 1: event rules (four fixes, backend only)

Work in `backend/main/events/` (and the smallest touch anywhere else a fix truly needs). Four
separate fixes. For each one: write a test first, run it and show it FAILING for the stated reason,
then make the fix, then show it passing. Put the new tests in a new file per fix named
`backend/main/events/test_fix_<id>.py` (for example `test_fix_f45.py`), so the diff stays readable.

Run tests from `backend/main` with `/home/molef/lobola/bin/python manage.py test events`. If a test
cannot run in your sandbox (for example it needs Redis or a port), say which one and why; do not work
around it. Do not add a migration. If a fix cannot be done without one, stop on that fix, do the
others, and say what the migration would be.

Line numbers below are hints from today and may have moved. Find the code by the function names.

## Before you start

Your global rules file asks you to read two files in the main checkout and to claim files before
editing. For this job Claude has already done the claiming: `views.py`, `serializer.py` and
`scheduling/services.py` are claimed for you under holder `interactive-codex-J-1`. Do not run the claim
command and do not read anything outside this folder. If you need to edit a file other than those
three and the new test files, stop on that edit and name the file in your report so Claude can claim it.
Nothing in this folder has been changed yet; start from the beginning.

## F-45: republishing keeps the required fields

Today: in `views.py`, `_reject_unpublishable` skips the required-field check whenever the event is
already live (`event is not None`), so a live event can be republished with its name, guest count,
end date, description, region or address cleared.

Wanted: republishing a live event is refused, with the same message a first publish gives for that
field (`REQUIRED_TO_PUBLISH[field]`), when the republish would CLEAR a required value the live event
currently has. An old live event that already lacks a value from before these checks existed must
still be republishable without adding it, so compare against what the live event holds now.

Tests: (1) a live event with all six values, republished from a draft whose name is blank, is refused
with the name message and the event is unchanged; (2) the same for each of the other five fields;
(3) a live event that already has no description republishes fine when the draft still has none.

## F-46: event-level publish runs the required checks

Today: `EventViewSet.publish` (`POST /api/events/events/<id>/publish/`) only checks the start date
and the price, so a missing required field is accepted there although the draft publish refuses it.

Wanted: the same six required values, with the same messages, are checked on that endpoint. Reuse the
existing message table and checks; do not copy the messages.

Tests: one event missing each of the six values returns 400 with that field's message; a complete
event publishes as before.

## F-47: end date stored in the local day

Today: building the published event's payload sets `"end_date": end_dt.date()`. If `end_dt` is
timezone-aware in UTC, an event ending after local midnight stores the UTC date, a day early.

Wanted: the end date is the date in the project's local time zone (see `TIME_ZONE` in settings and
`timezone.localtime`). Check that the same mistake is not made for the start date or the event `date`
in the same function; fix those too if they have it, and say so.

Test: a draft ending at 00:30 local time on the day after it starts publishes with `end_date` equal to
that local day, not the UTC day.

## F-51: deleting a draft cancels its open requests and tells the providers

Owner's decision: "Cancel them and tell the providers." Each provider must see the request withdrawn,
with a short plain message.

Today: `EventDraftViewSet.destroy` refuses only when a run of show exists or a published draft has
accepted requests. A draft with pending or counter_proposed requests is simply deleted, and the
requests vanish with it, so the provider is never told.

Wanted: inside the same transaction, every pending and counter_proposed request on the draft is
withdrawn through the existing withdraw service in `scheduling/services.py` (so the audit entry, the
state change and the provider notification already written there all happen), then the draft is
deleted. The refusals that exist today stay as they are. Check what `on_delete` the request's draft
link has: if the request would be deleted by the cascade before a provider can see it as withdrawn,
the notification is what tells them, and it must be written before the delete. Needs no migration;
if it does, stop on this fix and say so.

Tests: a draft with one pending and one counter_proposed request is deleted (204); both requests'
providers each got a withdrawn notification with the message; an approved request on a draft that is
not published still follows today's behaviour (report what that is); a draft with no requests is
deleted as before.

## What done looks like

All new tests pass, `manage.py test events scheduling` passes, and your report lists per fix: the
file and function changed, the test that failed first and why, and the line where it now passes.
