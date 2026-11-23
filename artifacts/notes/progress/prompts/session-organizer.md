/loop Follow /home/molef/Work/attica/artifacts/notes/progress/prompts/session-organizer.md to its
end. Read /home/molef/Work/attica/artifacts/notes/progress/prompts/shared-rules.md on every tick.

Background
This loop builds the organizer's whole event on the approved design. It owns board rows O-1, O-2,
O-3, P-1, P-2, P-3, P-4 and E-1, under owner code "org", and works on one row at a time. It works
in the git worktree /home/molef/Work/attica-loop-organizer on branch loop/organizer, created from
the bug and design branches after the user has merged them.

Objectives
1. O-1: a new organizer signs up, is onboarded and signs back in.
2. O-2: home and navigation reach create event in at most 2 clicks.
3. O-3: the organizer creates an event from the calendar on the existing draft and publish API.
4. P-1, P-2 and P-3: the organizer books a venue, an artist and a service provider, and each
   accepts from their own login. Start by making capacity count bookings, with guests separate.
5. P-4: a ticket buyer reserves a ticket, and the organizer sees the count.
6. E-1: one Playwright test runs the whole event and checks its database rows.

What to read
- report/organizer-loops/board.md and each row's page: what proves the row.
- artifacts/results/how-the-whole-event-moves/: the flow to build.
- The private design link and field map from the design loop, named on D-2's page.
- artifacts/drips/attica-organizer-loops/YOUR_DECISIONS.md: the booking and capacity answers.
- context/purpose/03-what-working-means.md: the test this loop must pass.
- /home/molef/goal-setting/learning/projects/attica/event-creation/flow-map.md

What is already known
- ProviderCard.jsx:122 and :145 send 1 attendee, so providers never see the real guest count.
- A hold that fails today leaves publish with no booking and no message to the organizer.
- EventListingPage.jsx:120 and :127 have ticket buttons with no click handler.
- TicketBuyerDashboard.jsx is 8 lines of static text.
- The new flow must not carry over these old wizard faults:
  NavBar.jsx:120 covers the wizard's fixed headers, including Save & exit.
  ListingReview.jsx:463 sends Back to pricing to step6, and pricing is step5.
  ListingStep3.jsx:350 and ListingStep6.jsx:57 both call themselves Step 2.
  Scroll position carries between steps, so the time window opens 702 px down.
- A ticket row has quantity and payment_status, with no price or tier.
- The first ticket is reserved, and Stripe is planned only after every finish-line row is green.
- The user chose scheduling as the one booking version, on 2026-11-22.
- The user chose slot capacity as bookings at once, with the guest count stored separately.

When something is missing
- If the bug or design branch is unmerged, stop and ask the user to merge it.
- If the capacity change needs a database migration, show it to the user before running it.

Rules
- Before each row, write its plan of 4 to 6 pieces beside its board page.
- Build only the current row. A new bug goes in `artifacts/notes/progress/backlog.md`, unless it stops the whole event, as the shared rules say.
- Take no payment and add no Stripe code.
- Run the app only on the worktree's own database copy, while holding the app lock.
- Finish each row as step 5 of the shared rules says, with screenshots and its passing test: commit it once its proof is true and record the call in the decisions list, unless something on the stop list applies.

What to hand back
- Each row's outcomes ticked on its page, with screenshots and test output linked.
- Proof: the E-1 Playwright test passes, and its database check prints one event, three bookings
  and one reserved ticket.
- New facts added to the route's "What we know so far".

What you will see
- Along the way: one working screen flow per row, to try in your browser.
- At the end: what was asked, each output's path, PASS or MISS per row, anything still open, and
  at most one question.

The user judges this by running the whole event once by hand, as all five parties.
