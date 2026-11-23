# Can an organizer reach create event from home?

Yes. Create event is one click from home at 1280 px and at 390 px, on commit `34a782f` of `loop/organizer`. It serves [row O-2](../../../report/organizer-loops/o-2-home-and-navigation.md).

| File | What it shows |
|---|---|
| `desktop-home.png` | Home at 1280 px, with the 64 px bar and Create event at the right |
| `desktop-my-work-menu.png` | The organizer's My work menu at 1280 px: My Events, My Bookings and Calendar |
| `phone-home.png` | Home at 390 px, with the bottom tab bar and its round create button |
| `phone-my-work-sheet.png` | The same three links in the phone's My work sheet |

**How these were made**

`frontend/tests/e2e/organizer-navigation.spec.ts` logged in as `e2e-organizer` on the worktree's database copy and saved each screen. The broken post images on the screens are media files that the database copy points to and the scratch media folder does not hold.

**What was checked**

| Check | Result |
|---|---|
| Clicks from home to `/createEvent` | 1 at 1280 px and 1 at 390 px, against a limit of 2 |
| Every menu link for all five roles, at both widths | all open their route |
| The wizard's Get started and Save & Continue at 390 px | both receive the click, and the bottom bar is hidden |
| Whole browser suite | 47 passed, 1 skipped |
| Django suite | 144 of 144 passed |
| Old mark and coral left in `frontend/src` | 0 matches |

**Friction before and after, median of 3 runs**

| Path through the wizard | Screens | Clicks | Questions |
|---|---|---|---|
| Every field, before and after | 9 | 29 | 15 |
| Required fields only, before and after | 9 | 19 | 6 |

The navbar still covers 15 wizard controls on phone, the same count as before. That is backlog bug F-36, and row O-3 replaces the wizard that has it.
