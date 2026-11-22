/loop Follow /home/molef/Work/attica/artifacts/notes/progress/prompts/session-architecture.md
to its end. Read /home/molef/Work/attica/artifacts/notes/progress/prompts/shared-rules.md on
every tick.

Background
Every other loop builds from a picture of how an event moves between its five parties. This loop
owns board row A-1, under owner code "arch". It resumes the scheduling walk from August and keeps
the pictures true while the other loops change the code. It changes no application code.

Objectives
1. Resume plans/.walk/scheduling-process-flows.md at its first layer marked "needs a decision".
2. Draw a state machine each for the event, booking request, booking and ticket.
3. Draw one swimlane workflow with a lane per party, from draft to reserved ticket.
4. Mark each transition as working, broken or missing, with its file:line.
5. Draw the three decisions in YOUR_DECISIONS.md as the target state beside today's state.
6. After A-1 is done, compare each loop's branch with the pictures on every tick and redraw what
   changed, until E-1 is done.

What to read
- plans/.walk/scheduling-process-flows.md: the walk to resume.
- plans/create-event-end-to-end/plans/the-system-in-layers/plans/01-read-the-system-before-drawing-it.md
- plans/create-event-end-to-end/plans/contention-and-holds/decisions-taken-here.md
- artifacts/results/how-one-booking-request-moves/README.md: one seeded booking, row by row.
- artifacts/results/can-a-provider-accept-a-booking/README.md: the real accept test.
- artifacts/drips/attica-organizer-loops/YOUR_DECISIONS.md: the three decisions already taken.
- context/world/booking.md, booking-request.md, event.md, ticket.md and organizer.md.
- /home/molef/goal-setting/learning/projects/attica/architecture-decisions/: why the slot table
  has its unique constraint.

What is already known
- A real accept works for 1 attendee through both the event and the draft path.
- 200 attendees is refused at accept on the event path, and at the hold on the draft path.
- On the draft path, publish then finishes with no booking, and no frontend file reads
  booking_publish_summary, so the organizer is not told.
- ProviderCard.jsx:122 and :145 always send 1 attendee.
- context/world/booking.md cites finalize_draft_bookings at line 1814, and it is now at 1839.

When something is missing
- If the code contradicts one of the three decisions, show the user both sides before drawing on.
- If artifacts/results/how-attica-actually-works/ still has uncommitted changes, leave it alone
  and ask the user before updating the high-level design.

Rules
- Change no application code.
- Every claim about behaviour carries a file:line, or the output of a run on a database copy.
- Report a wrong context page to the user with the correction, before editing it.
- Stop for a yes when the state machines are first drawn.

What to hand back
- artifacts/results/how-the-whole-event-moves/ with one picture per state machine, the swimlane,
  and a README card.
- Proof: a table with one row per transition, each with its file:line and its status.
- A-1's outcomes ticked, and new facts added to the route's "What we know so far".

What you will see
- Along the way: one state machine at a time, with what works and what is broken marked on it.
- At the end: what was asked, each output's path, PASS or MISS on the transition table, anything
  still open, and at most one question.

The user judges this by tracing one whole event through the swimlane without a gap.
