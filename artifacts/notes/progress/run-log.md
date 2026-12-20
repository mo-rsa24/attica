# Run log: the twelve fixes

<!-- template: exempt. Reason: a running log read by the owner on return, not a plan or a result -->

Written for: the owner, to read in one minute after being away. The block under "Read this first" is
rewritten at every check; the lines under "What happened" are added at the top and never rewritten.

## Read this first

**Last updated:** 2026-12-20, after Job 4 was checked and merged.

| Done since you last looked | Waiting on you | Calls made for you | Next |
|---|---|---|---|
| All four jobs (12 of 12 fixes) built, checked and merged into the working branch under your standing yes. Backend: 402 tests pass. Browser: the new specs pass | your check and yes on the calendar shell (D-5); the designs D-6 to D-8 (the screens are built on today's look and get restyled after D-8); the Explore page sketch (B-23); a yes to push; a yes to add a region column | 4 (see below) | nothing left that Claude can do without you |

Fixes not yet built and checked: 0 of 12.

## Calls made for you

| What | The call | Undo |
|---|---|---|
| F-47 time zone | a new `EVENT_TIME_ZONE = 'Africa/Johannesburg'` setting used only for an event's date and end date | delete the setting and the conversion in `events/views.py` |
| F-45 and F-46 region | five of the six required values are checked; region is not, because a region column needs a migration only you can approve | after you approve a column, add region to both checks |

Job 4 added two: the organizer's rows say "tickets sold" everywhere, and a provider held on a draft is shown as "No providers booked yet" until the event is published.

Two more were mine, on the code side: a request is refused only for a confirmed booking (a 30 minute
hold can lapse, and two older tests rely on that), and accepting a counter returns whether the event
time differs and moves it only when the screen sends `move_event_time`.

## What happened

Newest first.

- Job 3 checked: 402 tests pass; committed on `codex/fix-job-3` (F-50 approved venues only in all three organizer searches; F-53 every venue says `bookable` and, if not, "Not on Attica yet"). Dev data: 28 of 31 venues cannot be booked.
- Job 2 checked: 400 tests pass; committed on `codex/fix-job-2` (F-48, F-49; F-52 already refused correctly, now pinned by tests).
- Job 1 checked: 390 tests pass; committed on `codex/fix-job-1` (F-45, F-46 without region, F-47, F-51).
- K-1: none of the six old Codex jobs touch Attica code; closed without checking them.
