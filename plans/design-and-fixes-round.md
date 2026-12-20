# Plan: the design round and the fixes beside it

<!-- template: exempt. Reason: a short working checklist for one round of work, tracked on the progress board -->

Written for: the owner, to see what is being done, in what order, and what waits on them.

**Goal.** Get the event-creation screens redesigned (calendar shell, two-step create, request
tracker), get the clean bug fixes merged, and get six product questions answered, so the next build
has settled designs and a settled rulebook.

**The pictures.** The three for the fixes are listed in Lane 3. [The whole round in four lanes](../artifacts/notes/progress/round-overview.png) and
[what waits on you](../artifacts/notes/progress/waiting-on-you.png). The
[progress board](../artifacts/notes/progress/board.json) holds one row per step below, using the same
step names. The [Claude Design
brief](../artifacts/notes/the-design-system/claude-design-brief-event-creation-and-wide-screens.md)
is the spec for the design lane.

**How this checklist is kept.** A box is ticked only when its "Done when" line is true, and the same
turn updates the board row and, if the state changed, redraws the pictures. The pictures use one
key: green is done, orange is being worked on, grey is not started. A box that needs your word
says "You:" at the start.

## Finished this round

- [x] Plain pictures and three annotated examples sent to you.
- [x] Brief for Claude Design written and extended with the calendar shell, the two-step create and the request tracker.
- [x] Brief and seven reference pictures sent to Claude Design on 2026-12-20.
- [x] Board rows added for every step below.

## Lane 1: Design (Claude Design draws, Claude checks the canvas, you say yes)

- [ ] **D-5 New calendar shell and quick create.** Top bar with a hamburger, left panel with a mini month, the quick-create popover, the published state. *Done when:* three widths and four states are drawn, the click list from an hour to Publish shows 6 or fewer, and **You:** say yes. *Now:* being drawn.
- [ ] **D-6 Full-screen More options.** One view with a Details tab and a Find a time tab, and the venue, artist and provider screens in one layout. *Done when:* same checks, and **You:** say yes.
- [ ] **D-7 Request tracking and bell list.** The tracker, "Ask someone else", the provider's matching view, the hold countdown, the bell list. *Done when:* every channel beyond in-app and chat is marked "not in the data", and **You:** say yes.
- [ ] **D-8 Dashboard event card.** Date, booked providers, counts, and empty, expired and failed states. *Done when:* **You:** say yes.

## Lane 2: Your answers

- [x] **Q-1 You answer six product questions.** Answered, recorded in the decisions log.
  - [x] Accepting a counter-offer asks the organizer whether to move the event time or keep it.
  - [x] A live event can still change its time, venue and providers (and description and photos), behind a banner and an "Update live event" button.
  - [x] Deleting a draft cancels its open requests and tells each provider.
  - [x] A booked provider is refused when the request is sent, and greyed in the picker for that time.
  - [x] Venues that cannot receive a booking show greyed with "Not on Attica yet".
  - [x] The dashboard card shows the date and time, the providers booked, the requests waiting, and the tickets sold as a count.

## Lane 3: Fixes (Claude and Codex burn down twelve fixes together)

Twelve fixes, four jobs. A job is the fixes that touch the same files, so each job is one review
and one merge from you. The pictures:

1. [The four jobs in order](../artifacts/notes/progress/fix-loop-overview.png): what runs when, and the one thing Job 4 waits for.
2. [One job in five steps](../artifacts/notes/progress/fix-loop-one-job.png): who does each step, and where a failed check goes back to Codex.
3. [How the run keeps going without you](../artifacts/notes/progress/fix-loop-run.png): the four-step cycle Claude repeats.
4. [Burndown of the twelve fixes](../artifacts/notes/progress/fix-loop-burndown.png): how many are not yet merged. It is redrawn after each job is checked with [the drawing script](../artifacts/notes/progress/draw_fix_loop_figures.py), passing how many jobs are merged.

**What you read on return.** [The run log](../artifacts/notes/progress/run-log.md). Its top block says
what was done, what waits on you and the one word to reply with, what is parked, and what is next.

### How the run goes

- **Two things run at once.** Codex builds in the background through the task script, one job at a
  time, in its own copy of the repository. Claude, in this session, wakes every 20 minutes, looks at
  the board for the next ready step, does it, writes one line in the run log and sleeps. The run lasts
  only while this session stays open.
- **It never stops to wait for you.** A step that needs your word goes on the waiting list in the run
  log, and the run carries on with the next ready step. If nothing else is ready it sleeps and checks
  again. A product choice that is cheap to change gets a stated default and the work continues; one
  that is not cheap to change is parked.
- **Jobs stack so a late yes costs nothing.** Each checked job becomes a local commit on its own
  branch, and the next job starts from the last one. Your yes then merges the stack in order whenever
  you look. This needs your standing yes to local commits on job branches, given once before the run.
- **Nothing here is ever done without your word:** merging into the working branch, pushing, applying
  a migration, deleting, or sharing. Each becomes a waiting item.
- **You hear from it twice.** A notification when everything left is waiting on you, and a final one
  when the run ends, each with the run log's top block.
- **How long.** Past Codex jobs on this repository changed files over 9 to 11 minutes for backend work and
  22 to 33 minutes for screens (measured from file times, reading time before the first edit not
  included). With Claude's checks and the 249-test suite, Jobs 1 to 3 are about three hours of working
  time; Job 4 adds about an hour and the browser walk. This is an estimate; the first job's real time
  replaces it in the run log.

- [x] **You:** gave the standing yes to local commits on job branches and said `start the fixes`.

- [x] **K-1 Check the five finished Codex jobs and the failed one.** None of the six touch Attica code (three are reading-material jobs and three are reviews from other projects), so they cannot clash with Jobs 1 and 2. They stay with the sessions that asked for them, and the failed one stays failed.

### Job 1: Event rules (events backend)

- [x] **Brief written** for F-45, F-46, F-47 and F-51, each with its failing test and done-when.
  - [x] F-45 Republishing keeps the required fields
  - [x] F-46 Event-level publish runs the required checks
  - [x] F-47 End date stored in the local day
  - [x] F-51 Deleting a draft cancels its open requests and tells each provider (your answer)
- [x] **Codex built it.** Each fix has a test shown failing, then passing.
- [x] **Claude checked it.** Diff read, new tests pass, the 249 old tests pass.
- [ ] **You:** say yes to the merge (M-1 merges Jobs 1 to 3 together, in order).
- [ ] **Merged.** Branch `codex/fix-job-1`.

### Job 2: Requests (scheduling backend)

- [x] **Brief written** for F-48, F-49 and F-52.
  - [x] F-48 A booked provider is refused when the request is sent (your answer)
  - [x] F-49 Accepting a counter-offer asks the organizer whether to move the event time (your answer)
  - [x] F-52 Wrong-user withdraw or nudge is a clean refusal
- [x] **Codex built it.**
- [x] **Claude checked it.**
- [ ] **You:** said with Job 1's yes (M-1).
- [ ] **Merged.** Branch `codex/fix-job-2`, on top of Job 1.

### Job 3: Venues (locations and seed data)

- [x] **Brief written** for F-50 and F-53.
  - [x] F-50 Address search lists only approved venues
  - [x] F-53 Venues that cannot be booked say "Not on Attica yet" (your answer). The count of 28 of 34 is re-read from the data first.
- [x] **Codex built it.**
- [x] **Claude checked it.**
- [ ] **You:** said with Job 1's yes (M-1).
- [ ] **Merged.** Branch `codex/fix-job-3`, on top of Job 2.

### Job 4: Screens (frontend), built on today's screens, restyled after you say yes to D-8

- [x] **Brief written** for F-41, F-42 and F-44, plus the counter-offer prompt, the greyed provider in the picker and the greyed venue row, built to the approved designs.
  - [x] F-41 A live event can be edited in the workspace: time, venue and providers, with the amber banner and the "Update live event" button (your answer)
  - [x] F-42 Dashboard shows each event's date
  - [x] F-44 Dashboard card shows the providers booked, the requests waiting and the tickets sold as a count (your answer)
- [x] **Codex built it.**
- [x] **Claude checked it and walked it in the browser** with the demo data, never the committed database.
- [x] **You:** your standing yes covers the merge; click through it whenever you like.
- [x] **Merged.** Burndown redrawn (0 left), under your standing yes.

## Lane 4: Finish

- [ ] **S-1 File the pictures.** The decision diagrams and plain pictures go into the blueprint folder. *Done when:* each has a card entry and one reference line in the document it serves.
- [ ] **G-1 Commit and push.** *Done when:* **You:** say yes to the push, and CI is green.

## The picture set

Each picture answers one question. A new one is added only when a question has no picture.

- [x] Whole round in four lanes: "where is everything?"
- [x] What waits on you: "what do you need from me?"
- [ ] One picture per Claude Design group once drawn: "what did the canvas show?" (after each group)
- [ ] Three annotated examples for the questions not yet drawn: "what does this question change on screen?" (before Q-1, if you ask)
- [x] The four jobs in order: "what runs when?"
- [x] One job in five steps: "who does what, and what happens when a check fails?"
- [x] How the run keeps going without you: "what happens when you are away?"
- [x] Burndown of the twelve fixes: "how many are left?" (redrawn after each merge)
- [x] Earlier rounds: [the provider picker sketch](../artifacts/notes/progress/picker-sketch.png) and [every way a booking request can go](../artifacts/notes/progress/booking-cases.png). Both have a card in [the progress pictures card](../artifacts/notes/progress/README.md).

## Not in this plan

The other six logged problems (F-43, F-54, F-55, F-56, F-57, F-58), the PostgreSQL proof of the
double-booking guard and the CI frontend job stay parked on the board. Building the new screens in
the app is a later plan, written once the four groups are approved. The Explore page sketch (B-23) is [drawn and approved](../artifacts/results/what-a-better-explore-page-looks-like/explore-now-and-proposed.png), and its build belongs to that later plan.
