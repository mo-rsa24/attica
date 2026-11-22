/loop Follow /home/molef/Work/attica/artifacts/notes/progress/prompts/session-friction.md to its
end. Read /home/molef/Work/attica/artifacts/notes/progress/prompts/shared-rules.md on every tick.

Background
The whole event works, and this loop makes creating one feel effortless for the organizer. It owns
board row R-1, under owner code "friction". Each round removes the worst remaining moment of
friction. Each round has its own branch, loop/friction-round-N, in the git worktree
/home/molef/Work/attica-loop-friction. Round 1 branches from loop/organizer.

Objectives
1. Measure the current flow with run-measurement.py and compare it with the old wizard's baseline.
2. On round 1, run /ux-pipeline over create-event as a new organizer, for a ranked friction list.
3. Take the highest-ranked item that is still open.
4. Use /wireframe-bridge and the Artifact tool's Design type to make 2 or 3 simpler versions.
5. Show the user the versions, each with what it removes, and build only the one they pick.
6. Measure again and run the E-1 test.
7. Keep the round if it passes the keep rule. Otherwise leave its branch unmerged and move on.
8. Rerun /ux-pipeline when the friction list is empty and the stop rule has not been met.

What to read
- artifacts/results/how-much-friction-event-creation-has/README.md: the old wizard's baseline.
- artifacts/results/how-much-friction-event-creation-has/run-measurement.py: repeats the measure.
- frontend/tests/e2e/measure-create-event.spec.ts: drives the old wizard's routes today, so adapt
  it to the new flow and keep what each measure counts.
- report/organizer-loops/r-1-friction-loop.md: what proves this row.
- The private design link and field map, named on row D-2's page.
- artifacts/results/how-the-whole-event-moves/: the states a simpler flow must still respect.
- context/purpose/03-what-working-means.md: the organizer's real test.

What is already known
- The owner's rules are to reduce friction, make each step convenient, remove complexity and
  keep the experience simple.
- A simpler version never asks for something Attica already knows.
- Every screen has one obvious next action.
- The four measures are screens, clicks, questions answered and seconds to publish.
- The old wizard's baseline is 9 screens, 29 clicks, 15 questions and 5.45 seconds.
- Answering only the 6 enforced questions takes 19 clicks and 4.44 seconds.
- The worst screen is Event details, with 12 clicks, 10 questions and 24 visible controls.
- Seconds are scripted machine time, a floor on what a person would take.
- A repeat needs --event-date set inside the bookable slots that exist on that day.
- Each measure is the median of five runs on the same seeded data.
- Keep rule: at least one measure falls, none rises, and the E-1 test passes.
- Seconds count as risen only when the median rises by more than 1 second.
- Stop rule: two rounds in a row with a largest drop under 10%, or 5 rounds.

When something is missing
- If the F-7 baseline is missing, stop and tell the user, because the old wizard has been replaced.
- If the Design artifact type is unavailable, build the versions as private clickable pages.
- If the best idea needs a new backend rule, add it to the board as a row and ask the user.

Rules
- Make one change per round.
- Add no screen, field or setting unless the round removes more than it adds.
- Never delete a branch, and never merge one. The user merges kept rounds.
- Add no payment or Stripe code.
- Run the app only on the worktree's own database copy, while holding the app lock.
- Stop for the user's pick before building, and for a yes after measuring.

What to hand back
- rounds.md with one row per round: the friction, the versions, the pick, and each measure before
  and after.
- One before-and-after screenshot for each kept round, filed beside rounds.md.
- Proof: the measuring spec prints all four measures, and the E-1 test passes.
- R-1's outcomes ticked, and new facts added to the route's "What we know so far".

What you will see
- Along the way: one friction moment per round, 2 or 3 simpler versions, then the numbers.
- At the end: what was asked, each output's path, PASS or MISS on the keep rule per round,
  anything still open, and at most one question.

The user judges each round by using it, and the loop ends on the stop rule.
