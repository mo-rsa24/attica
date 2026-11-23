# Decisions the loops made

These are the calls a loop made without stopping for the owner, oldest first. Read them before merging
a loop's branch. To reverse one, tell that loop the row and what you want instead.

| Date | Loop | Row | What it decided | Why | Commit |
|---|---|---|---|---|---|
| 2026-11-23 | Loop 3, on the owner's "all recommended" | F-27 | Fix it after E-1 and before `loop/bugs` or `loop/organizer` is merged (board question 42) | Deleting a published draft deletes its accepted booking requests, and the whole event can finish without the fix | none yet, Loop 1 builds it |
| 2026-11-23 | Loop 3, on the owner's "all recommended" | P-1 | Fix Accept new time inside P-1, so publishing books the time the organizer accepted (board question 43) | Offering it unfixed books the time the provider declined | none yet, Loop 4 builds it in P-1 |
| 2026-11-23 | Route session, on the owner's "decide autonomously" | F-37 | Bring it back to the board, required before P-1 | Booking 1 came from request 14 and booking 2 from request 15, and the notification link looks the booking number up as a request | none |
| 2026-11-23 | Route session, on the owner's "decide autonomously" | F-34, F-39 | Keep both in the backlog | The scheduling planner at `/scheduling` creates service requests, and the Request Booking button stays hidden | none |
| 2026-11-23 | Route session, on the owner's "decide autonomously" | F-30, F-32, F-33, F-35, F-36 | Keep all five in the backlog | An organizer can finish one whole event without them | none |
| 2026-11-23 | Loop 0, on the owner's "all recommended" | F-6 | Keep the 1,376 availability slots added to the main database at 18:26 on 2026-11-22, and leave the database out of every commit | Bookable dates otherwise end on 2026-11-26, before P-1 can be tested. The owner typed "Run the slots" in the Loop 1 session at 18:25, after the earlier answer to question 5, and Loop 1 ran the command at 18:26. The database as it was before the write is the committed copy in git, with 2,602 slots | none |
| 2026-11-23 | Loop 0, on the owner's "approve F-37 merge" | F-37 | Loop 4 merges F-37's commit from `loop/bugs` into `loop/organizer` before P-1, and stops on a conflict | P-1 needs notification links that open the right booking | none yet, Loop 4 runs it |
| 2026-11-23 | Loop 0, on the owner's "continually make judgments without my approval" | all rows | Loops decide without stopping for a yes. They still stop for a delete, a push, a merge into `main`, a main database write, a live secret or private data, payment code, reversing a recorded owner decision, or a proof that cannot be met | The owner handed the judgment calls to the loops, and those eight are not judgment calls about the build | the shared rules |
| 2026-11-23 | Loop 0, on the owner's "all recommended" | E-1 | Merge the 4 `loop/bugs` commits up to `67584d8` into `loop/organizer`, after O-2 is committed and before O-3 starts | E-1 must prove the code that carries these fixes, and a trial merge shows no conflicts | none yet, Loop 4 runs it |
| 2026-11-23 | Loop 4 | O-2 | Close the row on its proof, and leave the 15 wizard controls the bar covers on phone to O-3 | Create event is 1 click from home at 1280 and 390 px, all five roles reach their links, friction stays at 29 clicks and 15 questions, and O-3 replaces that wizard | `34a782f` |
