/loop Follow /home/molef/Work/attica/artifacts/notes/progress/prompts/session-design.md to its
end. Read /home/molef/Work/attica/artifacts/notes/progress/prompts/shared-rules.md on every tick.

Background
The organizer's screens need to feel efficient and considered. This loop owns board rows D-1 and
D-2, under owner code "design". It works in the git worktree /home/molef/Work/attica-loop-design
on branch loop/design, created from commit 17fb238.

Objectives
1. Walk the design system plans 01 to 05, limited to what the first-event screens use.
2. Produce one page showing every component in its normal, loading and error states.
3. Design the create flow: click an empty calendar slot, fill a quick popover, then choose More
   options to open a full editor.
4. Give the editor sections for the event, schedule, venue, artists, services and tickets.
5. Show each party's request status on the calendar, so the organizer sees who has accepted.
6. Map every field of the current wizard onto the new design, with none lost.

What to read
- plans/create-event-end-to-end/plans/the-design-system/MASTER_PLAN.md and plans 01 to 05.
- /home/molef/goal-setting/learning/ai-engineering/calendar-view-by-harness-corridor/plans/04-the-calendar-view-on-paper.md
- /home/molef/goal-setting/learning/projects/attica/event-creation/flow-map.md: every wizard field.
- /home/molef/goal-setting/learning/projects/attica/interface-craft/: tokens, motion, one cache.
- artifacts/results/how-the-whole-event-moves/: the states the design must show.

What is already known
- The stack is React 19, Vite, Material-UI and TailwindCSS.
- The user's reference is Google Calendar's create flow: slot, quick popover, More options, editor.
- The organizer brings in the venue, artists, service providers and ticket buyers.
- The first ticket is reserved, so the design shows no payment step yet.
- The wizard sends 1 attendee today, so the design must collect the real guest count.

When something is missing
- If the Design artifact type is unavailable, build the same clickable flow as a private page.
- If A-1 is not done, design from flow-map.md and mark the booking states as provisional.

Rules
- Use the Artifact tool's Design type for the clickable flow, and keep it private.
- Change no screen outside the first-event flow.
- Stop for a yes on the tokens, and again on the clickable flow.

What to hand back
- The tokens and components on branch loop/design, and the private design's link.
- A field map file with one row per wizard field and its new home.
- Proof: the field map shows 0 unplaced fields, and the user's written yes is on D-2's page.

What you will see
- Along the way: the component page, then the clickable flow to try.
- At the end: what was asked, each output's path, PASS or MISS on the field map, anything still
  open, and at most one question.

The user judges this by clicking through the design and saying yes.
