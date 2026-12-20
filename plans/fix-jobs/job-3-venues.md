# Job 3: venues (two fixes, locations backend only)

Work only in this folder, in `backend/main/locations/` and, for a test only, nowhere else. Claims are
held for you under holder `interactive-codex-J-3` on `locations/views.py` and `locations/serializers.py`.
If you need to edit any other existing file, stop on that edit and name it in your report. Do not read
anything outside this folder. This folder starts from the Job 2 branch.

**Run tests with exactly this**, from `backend/main`:
`/home/molef/lobola/bin/python manage.py test locations scheduling events`. The system `python3` has no
Django. Five scheduling tests need Redis and cannot run in your sandbox (the outbox worker tests and
`test_ops_summary_includes_outbox_constraints_and_conflicts`): name them and move on. Add no migration;
if a fix needs one, stop on that fix, do the other, and say what the migration would be.

For each fix write the test first, show it FAILING for the stated reason, then fix, then show it
passing. New tests go in `backend/main/locations/test_fix_f<id>.py`.

## F-50: address search lists only approved venues

Today: `LocationSearchView.get` in `locations/views.py` filters venues by name or address text but not
by `is_approved`, so a venue that has not been approved by an administrator is offered to organizers.
Also check the other search action on `LocationViewSet` (`search`) and the nearby action: report whether
they have the same gap; fix them too only if they are the same kind of listing an organizer sees, and
say which you changed.

Wanted: only venues with `is_approved=True` appear in the address search results. The owner of a venue
should still see their own unapproved venue where the project already shows owners their own venues; do
not change that.

Tests: an approved and an unapproved venue with the same word in the address; the search returns the
approved one and not the other.

## F-53: every listed venue can be booked, or says why not

Owner's decision: unbookable venues "show greyed with a reason", for example "Not on Attica yet"; a
later invite flow may bring them on. A venue is bookable only when it has an active booking profile: an
active `MarketplaceResource` of type venue linked to it (see `scheduling/models.py`, the `venue`
one-to-one link and `is_active`). In the development database only 3 of 31 venues have one today, so 28
cannot be booked.

Wanted: every venue the project's venue API returns for organizers carries two new read-only fields:
`bookable` (boolean) and `bookable_reason` (empty string when bookable, otherwise exactly
"Not on Attica yet"). Add them in `locations/serializers.py` to the serializers that organizers' venue
lists and the address search use (`VenueSerializer` and any sibling a list uses), working out the value
with one query for the whole list, not one per venue. Do not change who may book, and do not hide any
venue. Add no field to the database.

Tests: a venue with an active booking profile returns `bookable` true and an empty reason; one with no
profile returns false and "Not on Attica yet"; one whose profile is inactive returns false; listing 10
venues takes no more queries than listing 1 (use `assertNumQueries` or a query counter).

## What done looks like

All new tests pass and `manage.py test locations scheduling events` passes except the five Redis tests.
Your report lists per fix: file and function changed, the test that failed first and why, and the line
where it passes.
