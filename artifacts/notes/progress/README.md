# Progress pictures: cards

<!-- template: exempt. Reason: a card for a folder of pictures, not a plan or a result report -->

The board's own maps (`map.png`, `sessions.png`, `timeline.png`, `burnup.png`, `outcomes.png`, `waiting.png`) are drawn by `scripts/progress_board.py`. This card covers the pictures drawn by hand for the fix round and the two screen sketches.

## fix-loop-overview.png

<a href="fix-loop-overview.png"><img src="fix-loop-overview.png" width="200" alt="The four fix jobs in order"></a>

**What it shows.** The four fix jobs in order (event rules, requests, venues, screens), and that restyling the screens to the approved designs is a later plan. **How it was made.** Drawn as a Mermaid diagram (`fix-loop-overview.mmd`) from the plan's Lane 3. **Serves.** [The fix round plan](../../../plans/design-and-fixes-round.md), picture 1 of the loop set.

## fix-loop-one-job.png

<a href="fix-loop-one-job.png"><img src="fix-loop-one-job.png" width="200" alt="One fix job in five steps"></a>

**What it shows.** One job in five steps: who does each step (Claude writes the brief, Codex builds with the test first, Claude checks, a stand-in agent answers any question for the owner, Claude merges when the checks pass under the owner's standing yes) and what happens when a check fails (back to Codex). **How it was made.** Mermaid (`fix-loop-one-job.mmd`). **Serves.** The same plan, picture 2.

## fix-loop-run.png

<a href="fix-loop-run.png"><img src="fix-loop-run.png" width="200" alt="How the run keeps going without the owner"></a>

**What it shows.** What happens while the owner is away: a question goes to the stand-in agent, an owner-only question is parked and the rest carries on, and every call is logged for the owner to read in a minute. **How it was made.** Mermaid (`fix-loop-run.mmd`) from the rules in [the stand-in charter](delegate-charter.md). **Serves.** The same plan, picture 3.

## fix-loop-burndown.png

<a href="fix-loop-burndown.png"><img src="fix-loop-burndown.png" width="200" alt="Burndown of the twelve fixes"></a>

**What it shows.** Y is the number of the twelve fixes not yet built and checked; X is each job as it is merged. One point per job. **How it was made.** `draw_fix_loop_figures.py` takes the number of jobs done as its argument and redraws it (last drawn with 4, so no fixes are left). **Serves.** The same plan, picture 4.

## round-overview.png and waiting-on-you.png

<a href="round-overview.png"><img src="round-overview.png" width="200" alt="The whole round in four lanes"></a> <a href="waiting-on-you.png"><img src="waiting-on-you.png" width="200" alt="What waits on the owner"></a>

**What they show.** The whole design-and-fixes round in four lanes, and what is waiting on the owner (today: nothing, apart from a yes to push any later commits and the unwritten plan that builds the approved designs into the app). **How they were made.** Mermaid (`round-overview.mmd`, `waiting-on-you.mmd`), redrawn as steps finished. **Serves.** The first lines of [the fix round plan](../../../plans/design-and-fixes-round.md).

## picker-sketch.png

<a href="picker-sketch.png"><img src="picker-sketch.png" width="200" alt="Sketch of choosing a provider with a wide event pane"></a>

**What it shows.** The provider picker beside the event pane: a venue search with filters, rows that say "Free that night", a section for venues not yet on Attica, and a profile on the right. Five numbered callouts. The names, counts and prices are sample data. **How it was made.** Drawn as HTML (`picker-sketch.html`) and screenshotted for board row B-21; the built picker followed it. **Serves.** [The fix round plan](../../../plans/design-and-fixes-round.md), the earlier-rounds line.

## booking-cases.png

<a href="booking-cases.png"><img src="booking-cases.png" width="200" alt="Every way a booking request can go"></a>

**What it shows.** The decisions a booking request goes through: the provider answers (accepts, declines, proposes a new time or price, or does not answer), the organizer accepts or not, the slot is checked, a hold starts, and the deposit either succeeds or can be retried while the hold lasts. **How it was made.** Mermaid (`booking-cases.mmd`) from the booking state machine, for board row B-22. **Serves.** [The fix round plan](../../../plans/design-and-fixes-round.md), the earlier-rounds line.
