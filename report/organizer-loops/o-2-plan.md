# O-2 plan: home and navigation lead an organizer to their work

Back to [row O-2](o-2-home-and-navigation.md).

This row is done when a browser test reaches create event from home in at most 2 clicks at desktop and phone widths, and screenshots show the new navigation at both. The work happens in `/home/molef/Work/attica-loop-organizer` on `loop/organizer`, and the app runs only on the database copy in `/tmp/attica-loop-organizer/`.

The bar follows the [navigation build spec](../../artifacts/notes/the-design-system/navigation-design/build-spec.md), which the owner approved at design version `1795395860-f990` (board question 37).

## What is broken today

| What an organizer meets at commit `970f84d` | Where |
|---|---|
| The navbar has no link to create event | `frontend/src/NavBar.jsx` |
| The bar is 112 to 128 px tall and crowds at 1280 px, where Artists runs into search | `frontend/src/NavBar.jsx:126` |
| A ticket buyer falls back to the organizer's workspace, including Create event | `frontend/src/utils/roleWorkspace.js` |
| The old gradient mark and coral `#FF5A5F` remain in the wizard | the files listed in the build spec |

## The pieces

1. **Write the failing test and record the friction baseline.** `frontend/tests/e2e/organizer-navigation.spec.ts` looks for create event in the bar at 1280 and 390 px. `measure-create-event.spec.ts` runs at commit `970f84d` in `full` and `minimum` modes.
2. **Build the desktop bar.** One 64 px row from the spec, with the role table, menus, search and account menu. The root stays `nav.navbar-atmosphere`, and `index.css` loses that class's `background` and `backdrop-filter`.
3. **Build the phone bar.** A 56 px top bar, a fixed 64 px bottom bar and the four sheets, all inside the root `nav`. The bottom bar hides on `/createEvent` and `/listing/*`, and other pages get 64 px of bottom padding.
4. **Make the [changes outside the bar](../../artifacts/notes/the-design-system/navigation-design/build-spec.md#changes-outside-the-bar).** Add the ticket buyer's workspace, guard `NewPostButton.jsx`, rename the organizer's label to Create event, and take the floating button off Home.
5. **Replace the old mark and coral.** The temple logo and `action-primary` replace them in every file the spec lists, and the spec's search comes back empty.
6. **Prove it and close it.** Run the two-click test, check every role's links, click the wizard's Next at 390 px, compare friction before and after, take the screenshots, and close the row under the shared rules.

## Traps the spec names

- `measure-create-event.spec.ts:162` finds the bar by `nav.navbar-atmosphere`. Losing that class inflates the friction counts with no error.
- `backdrop-filter` on the root makes the fixed phone bar position against the navbar.
- The phone bar would cover the wizard's pinned Next button.

## Still open

The bar still covers 15 wizard controls on phone (backlog bug F-36). Row O-3 replaces that wizard.
