/loop Follow /home/molef/Work/attica/artifacts/notes/progress/prompts/session-bugs.md to its end.
Read /home/molef/Work/attica/artifacts/notes/progress/prompts/shared-rules.md on every tick.

Background
Attica's organizer path has known bugs, and its browser tests run logged out. This loop owns board
rows F-2 to F-6, under owner code "bug". It works in the git worktree
/home/molef/Work/attica-loop-bugs on branch loop/bugs, created from commit 17fb238.

Objectives
1. Fix F-2 so the browser tests really log in, then re-classify the autosave and unsaved-changes
   tests.
2. Finish F-4 by walking the plans in getting-in, with the many-to-many roles as the one system.
   Do this straight after F-2, because F-4 releases the design loop and the organizer screens.
3. Fix F-5 so a provider dashboard survives a refresh, and a bad owner id returns 400.
4. Fix F-6 with one documented command that extends bookable dates at least 60 days.
5. Fix the rest of F-3 by walking the three plans in fixing-create-event.
6. Take F-28 before any other open row, because sign-up (O-1) cannot finish until it is done.
7. Take the rows the finish line requires in this order: F-28, F-25, F-19, F-15, F-17, F-21, F-13, F-20, F-12, F-26.
8. Rows F-18, F-24, F-27 and F-29 wait until E-1 is done. Do not start them before then.
9. Take F-37 next, because the venue booking (P-1) cannot finish until a booking notification opens that booking.

What to read
- plans/create-event-end-to-end/plans/fixing-create-event/MASTER_PLAN.md and its three plans.
- plans/create-event-end-to-end/plans/getting-in/MASTER_PLAN.md and plans 01 to 03.
- artifacts/results/can-each-party-reach-their-dashboard/README.md: the failing requests.
- artifacts/results/can-a-provider-accept-a-booking/README.md: the slot and capacity facts.
- artifacts/results/how-much-friction-event-creation-has/README.md: the old wizard's numbers.
- /home/molef/goal-setting/learning/projects/attica/event-creation/flow-map.md: the wizard's steps.
- runbook/00-INDEX.md and environment/overview.md.

What is already known
- Django passes 44 of 46. The red tests are asset upload (bug 5) and cross-organizer access (bug 6).
- frontend/tests/e2e/create-event.spec.ts:27 writes authTokens, and AuthProvider.jsx:7 reads tokens.
- EventOrganizerDashboard.jsx:252 and EventSelector.jsx:21 call /api/events/my/, which has no
  route. The working route is /api/events/my-events/.
- ProviderDashboard.jsx:318 leaves user out of its dependencies, so a direct load sends
  owner_id=undefined, and scheduling/views.py:118 raises a 500.
- ListingStep4.jsx:51 can overwrite a chosen location, and ListingReview.jsx:184 hides step 1.
- Bugs 3 and 4 (past dates and negative prices) have not been re-checked since August.
- The dev database has bookable slots through 2026-11-26 and none after.
- The user chose the many-to-many roles as the one role system, on 2026-11-22.
- F-7 is done, so the old wizard's numbers are saved before any fix changes it.
- Playwright's default run clears 8 tracked files in frontend/test-results.

When something is missing
- If moving a permission check to roles would lock out a real role, stop that row, show the user
  the check, and carry on with the other rows.
- If the app lock is held, work on a row that needs no running app.

Rules
- Change only what the row needs. A new bug goes in `artifacts/notes/progress/backlog.md`, unless it stops the whole event, as the shared rules say. It is not fixed here.
- Write a test that fails before each fix and passes after it.
- Run the app only on the worktree's own database copy, while holding the app lock.
- Give the user the slot-extending command. Run it on the main database only after a yes.
- Finish each row as step 5 of the shared rules says: commit it once its proof is true and record the call in the decisions list, unless something on the stop list applies.

What to hand back
- Each row's outcomes ticked on its page, with commit, test output or screenshot links.
- Proof: "python manage.py test" passes every test, and
  "npm run test:e2e -- --output=/tmp/attica-e2e" reports real results.
- New facts added to the route's "What we know so far".

What you will see
- Along the way: one row at a time, with its failing test, its fix and its passing test.
- At the end: what was asked, each output's path, PASS or MISS per row, anything still open, and
  at most one question.

The user judges this from the test output and the five dashboards in a browser.
