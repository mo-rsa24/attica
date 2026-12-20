# Job 1, third round: F-45 and F-46 (five values, region left out)

Work only in this folder; claims are held for you on `views.py`, `serializer.py`,
`scheduling/services.py` and `backend/main/main/settings.py`. Keep everything already changed here
(F-47 and F-51 with their tests). Do not read anything outside this folder.

**Run tests with exactly this**, from `backend/main`:
`/home/molef/lobola/bin/python manage.py test events.test_fix_f47 events.test_fix_f51` and later
`/home/molef/lobola/bin/python manage.py test events scheduling`. The system `python3` has no Django;
do not use it. Five scheduling tests need Redis and cannot run in your sandbox: name them and move on.

First, run `events.test_fix_f47` and `events.test_fix_f51` with that Python and report their result.

Decision already made for you, do not stop on it: the published `Event` has no region and no
migration may be added, so check ONLY name, guest count, end date, description and address, and leave
region unchecked on both paths. Say plainly in your report that region is not checked and why.
Write each test first and show it failing, then fix, then passing, with the Python above.

## F-45: republishing keeps the required fields

Today: in `views.py`, `_reject_unpublishable` skips the required-field check whenever the event is
already live (`event is not None`), so a live event can be republished with its name, guest count,
end date, description, region or address cleared.

Wanted: republishing a live event is refused, with the same message a first publish gives for that
field (`REQUIRED_TO_PUBLISH[field]`), when the republish would CLEAR a required value the live event
currently has. An old live event that already lacks a value from before these checks existed must
still be republishable without adding it, so compare against what the live event holds now.

Tests: (1) a live event with all five values, republished from a draft whose name is blank, is refused
with the name message and the event is unchanged; (2) the same for each of the other five fields;
(3) a live event that already has no description republishes fine when the draft still has none.

## F-46: event-level publish runs the required checks

Today: `EventViewSet.publish` (`POST /api/events/events/<id>/publish/`) only checks the start date
and the price, so a missing required field is accepted there although the draft publish refuses it.

Wanted: the same five required values, with the same messages, are checked on that endpoint. Reuse the
existing message table and checks; do not copy the messages.

Tests: one event missing each of the six values returns 400 with that field's message; a complete
event publishes as before.

