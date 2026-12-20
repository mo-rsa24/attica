# Run log: the twelve fixes

<!-- template: exempt. Reason: a running log read by the owner on return, not a plan or a result -->

Written for: the owner, to read in one minute after being away. The block under "Read this first" is
rewritten at every check; the lines under "What happened" are added at the top and never rewritten.

## Read this first

**Last updated:** 2026-12-20, after your "yes to all" was carried out.

| Done since you last looked | Waiting on you | Calls made for you | Next |
|---|---|---|---|
| All 12 fixes merged and pushed. The region column is added and checked on every publish (migration applied to the dev database, 403 tests pass). All four Claude Design groups approved on the canvas and recorded. Explore page sketch drawn | your yes on the Explore page picture (B-23); a yes to push the two new commits | 5 (see below) | write the plan that builds the approved designs into the app |

Fixes not yet built and checked: 0 of 12.

## Calls made for you

| What | The call | Undo |
|---|---|---|
| Total Bookings on the dashboard card | counts waiting plus approved and booked requests once each; declined, withdrawn and expired are left out | tell Claude Design to redraw the card |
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
