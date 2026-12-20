# Job 1, fourth round: put the region check back on first publish

Same folder, same claims, same Python as last round (`/home/molef/lobola/bin/python`, from
`backend/main`; the system `python3` has no Django). Do not read anything outside this folder. Keep
everything else in the diff.

**What is wrong.** In `events/views.py`, `_missing_to_publish` no longer has the `"region"` entry, so a
DRAFT with no province now publishes the first time. That is a regression: the decision was to leave
region unchecked only on (1) republishing a live event and (2) the event-level publish endpoint,
because `Event` has no region field. A first publish of a draft still requires region, exactly as
before your change.

**Do this.**
1. Restore the `region` check (from the draft's `step1`/`data`, as it was) in `_missing_to_publish`,
   and restore `REQUIRED_TO_PUBLISH` order for the returned list.
2. Make `_missing_event_values` leave region out (it already cannot see one), and make sure the
   republish comparison and the event-level publish still skip region.
3. Move `_missing_event_values` out of the `EventDraftViewSet` class to a module-level function in
   `views.py`, so `EventViewSet.publish` calls it directly instead of building a viewset. No other
   behaviour change.
4. In `test_publish_requirements.py`, bring back the tests that expect a first publish with no region
   to be refused with "Choose a province.", as they were before your edits (`git diff HEAD` shows them).
   Keep your new five-field tests. Add one test: a draft with no region is refused on first publish, but
   a live event republished from a draft with no region is accepted (region is unchecked there).

Show the restored region test FAILING before step 1, then passing. Finish with
`manage.py test events scheduling` and name any test that cannot run in your sandbox.
