# Loop brief: finish the Attica organizer route

Read this whole file at every wake-up. Do the first unticked piece, tick it, add one line to the log
and carry on. The loop ends when `check_route.py` prints 4 of 4, or at the time limit.

**Started:** 2026-11-22 06:57 South Africa time. **Time limit:** 08:27.

**The check that ends it**, run from the repository root:

```bash
python3 -I artifacts/drips/attica-organizer-loops/check_route.py
```

## What this loop produces

The finished [route](../../../plans/route-organizer-loops.md), its [outcome board](../../../report/organizer-loops/board.md),
the progress maps, and [the decisions only the owner can take](YOUR_DECISIONS.md).

## Pieces

- [x] 1. Run one real provider accept on a database copy, for 1 attendee and for 200 attendees. File the result under `artifacts/results/can-a-provider-accept-a-booking/`.
- [x] 2. Write route step 1: the shared board and rules (row F-1).
- [x] 3. Write route step 2: the bug loop (rows F-2, F-3, F-4, F-5, F-6).
- [x] 4. Write route step 3: the architecture loop (row A-1), resuming the scheduling walk.
- [x] 5. Write route step 4: the design loop (rows D-1, D-2).
- [x] 6. Write route step 5: the organizer loop (rows O-1 to O-3, P-1 to P-4, E-1).
- [x] 7. Write route step 6: explain the finished event, then route the next stretch (rows L-1 to L-5).
- [x] 8. Fill the route's achieve table, chain, two lanes, instructions, quizzes and next step.
- [x] 9. Estimate the time and draft the schedule in the 20:30 to 22:00 windows.
- [x] 10. Fill the board's Step column, redraw the board, chain and maps, and run the check.

## Rules

- Write only to the route files, `report/organizer-loops/`, `artifacts/notes/progress/`, this folder and the new results folder.
- Change no application code. Make no commit, push or calendar event.
- Run the app and any accept only against a copy of `backend/main/db.sqlite3`, with Redis replaced by in-memory settings.
- Leave `artifacts/results/how-attica-actually-works/` alone, because it holds another session's uncommitted work.
- A choice that belongs to the owner goes into `YOUR_DECISIONS.md` with a recommendation, and the prompts name it as waiting on that decision.
- Every prompt follows `~/.claude/PROMPT_FORMAT.md`, in its eight sections, wrapped at 100 columns.
- A check that fails at the time limit is reported as failed. It is never edited to pass.

## Log

| Time | Piece | Result |
|---|---|---|
| 06:57 | started | check prints 1 of 4: the database is unchanged, and the route has no steps yet |
| 07:00 | 1 | a real accept works for 1 attendee; 200 is refused or dropped; bookable dates end on 2026-11-26, so row F-6 is added |
| 07:05 | 2 to 10 | route written with 6 AI steps and 4 manual steps; check prints 4 of 4; loop stopped |
