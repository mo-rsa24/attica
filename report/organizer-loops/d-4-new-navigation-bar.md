# D-4: a navigation bar that leads each party to their work

Back to the [organizer loops board](board.md).

## Outcomes

- [x] 🔗 page published: a clickable navigation bar at desktop and phone widths for all five roles, keeping every current destination ([the Navigation page](https://claude.ai/artifact/AuXqcBhFSgK2DM9kWtUaxB), version `1795395860-f990`)
- [x] ✅ check passed: create event is at most 2 clicks from home (1 click at desktop and phone widths on the canvas)
- [x] ✅ check passed: your written yes on the design (the owner wrote "Yes" in the design session on 2026-11-23, answering board question 37)

Row O-2 builds it from [the navigation build spec](../../artifacts/notes/the-design-system/navigation-design/build-spec.md).

## What changes

[The before and after](../../artifacts/notes/the-design-system/navigation-before-and-after.png) shows
the real navbar at commit `17fb238` beside the design.

| | Today | Design |
|---|---|---|
| Height on desktop | 129 px | 64 px |
| Create event | no link in the navbar | one click at desktop and phone widths |
| Your own work on desktop | behind the hamburger menu | a My work menu in the bar |
| Log out, role and role switch | spread across the bar | in the account menu |
| Moving background | 3 looping animations | none |
| Phone | one long dropdown | a bottom bar with My work and More sheets |

The design keeps the current temple artwork, and every destination in `frontend/src/NavBar.jsx` still
has a place. A ticket buyer's "My Tickets" link goes to `/dashboard/tickets`, which the current bar
labels as "My Events".

The menus and Create event were clicked on the canvas at 1280 pixels wide, and the My work sheet and
Create button at phone size. The menus for the other four roles were checked by running the design's
logic. The bar is a design until row O-2 builds it in `frontend/src/NavBar.jsx`.
