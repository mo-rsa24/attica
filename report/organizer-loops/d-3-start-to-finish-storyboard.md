# D-3: the whole create-event journey in one workspace

Back to the [organizer loops board](board.md).

## Outcomes

- [x] 🔗 page published: every screen of creating an event, from empty calendar to live page, laid out in order and linked ([the Create event workspace page](https://claude.ai/artifact/AuXqcBhFSgK2DM9kWtUaxB), version `1795398261-03e8`)
- [x] ✅ check passed: your written yes on the storyboard (the owner wrote "yes" in the design session on 2026-11-23, answering board question 40)

Row O-3 builds it from [the workspace build spec](../../artifacts/notes/the-design-system/workspace-design/build-spec.md).

## What it holds

<a href="../../artifacts/notes/the-design-system/create-event-workspace.jpg"><img src="../../artifacts/notes/the-design-system/create-event-workspace.jpg" width="420" alt="The week calendar with one event on Saturday beside a panel of five sections, two accepted providers and a Hold all 2 button"></a>

An organizer clicks an empty time, answers 4 quick fields, and the event's panel slides in beside the
calendar. The panel has five sections that open one at a time: When and guests, About the event,
Where, Artists and Services, and Tickets. The review and the guest page open on top of the same screen.

On a phone the calendar shows one day, and the popover and panel rise from the bottom of the screen.

The popover's Continue button (or Enter) saves the draft and opens the panel. Save for later keeps the
draft on the calendar with the panel closed.

## How it compares with the old wizard

Both rows take the shortest path that publishes an event.

| | Screens | Clicks | Answers given |
|---|---|---|---|
| Old wizard, [scripted on the real app](../../artifacts/results/how-much-friction-event-creation-has/README.md) | 9 | 19 | 6 |
| Built workspace, [scripted by row O-3](o-3-create-event.md) | 1 | 8 | 6 |
| Built workspace, picking a listed venue, walked at 1440, 1000 and 390 pixels at commit `4f58152` | 1 | 6 | 4 |

The picture of [the built workspace](../../artifacts/notes/the-design-system/built-workspace-review.png)
shows Where and the live event at desktop width, and Where on a phone.

## What was checked

All 33 wizard fields have a home in [the field map](../../artifacts/notes/the-design-system/where-every-wizard-field-goes.md),
and the design's logic passes [52 checks](../../artifacts/notes/the-design-system/workspace-logic-checks.txt).
The map lists what was clicked on the real canvas at desktop and phone widths.

The build at commit `4f58152` [was opened and clicked](../../artifacts/results/can-an-organizer-create-an-event-from-the-calendar/README.md)
at 861, 1000 and 1160 pixels wide, where the panel slides over the calendar, and was completed by
keyboard alone. A click sent straight after another action reached its own button at 1000 and 1280
pixels.

## What has not been checked

Twice on the prototype, an automated click sent straight after another action missed its button, and one of those
opened the calendar slot behind the panel. The panel now sits above the calendar and that sequence
passed on its one rerun, but the cause is not proven.

The navigation bar in this design is a picture apart from Create event. The real bar is row O-2.
