# Job 1, second round: finish F-47, then do F-45 and F-46

Same rules and same folder as before; claims are held for you on `views.py`, `serializer.py`,
`scheduling/services.py` and now also `backend/main/main/settings.py`. Your first round left F-51
and the F-47 test; keep both. Two decisions have been made for you, so do not stop on them.

## F-47: the project time zone is UTC, so use a dedicated setting

Your conversion uses the project time zone, which is UTC in production, so it changes nothing there.
Decision: add `EVENT_TIME_ZONE = 'Africa/Johannesburg'` to `settings.py` (beside `TIME_ZONE`, which
stays `'UTC'`), and in `_build_event_payload` convert to that zone with `zoneinfo.ZoneInfo(
settings.EVENT_TIME_ZONE)` before taking the date, for both `event_date` and `end_date`. Rewrite your
test so it does NOT override `TIME_ZONE`: with the default settings, a draft starting
2030-01-01T22:30:00Z and ending 2030-01-02T22:30:00Z must store `date` 2 January and `end_date`
3 January. Show it failing against the current code, then passing.

## F-45 and F-46: the five values the Event holds, region left out

The published `Event` has no region and no migration may be added. Decision: check name, guest count,
end date, description and address, and leave region unchecked on both paths. Use the same wording and
checks as the brief in `plans/fix-jobs/job-1-event-rules.md` (read it in this folder), restricted to
those five values:

- F-45 republish: refused, with that field's `REQUIRED_TO_PUBLISH` message, when it would clear one of
  the five values the live event holds; an old event that already lacks a value still republishes.
- F-46 `EventViewSet.publish`: the five values are checked the same way a draft publish checks them.

For each: write the tests first and show them failing, then fix, then passing. In your report say
plainly that region is not checked on either path and why.

Finish with `manage.py test events scheduling` and report any test that cannot run in your sandbox.
