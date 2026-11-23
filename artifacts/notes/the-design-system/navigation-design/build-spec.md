# Building the new navigation bar

Row O-2 builds this bar in `frontend/src/NavBar.jsx` on branch `loop/organizer`, so that every party
reaches their own work and an organizer reaches Create event in one click. The owner approved the
design at version `1795395860-f990` of [the private design canvas](https://claude.ai/artifact/AuXqcBhFSgK2DM9kWtUaxB),
on its Navigation page. The line numbers below are from commit `970f84d`.

The design's source sits beside this file: [the desktop bar](Nav-Desktop.dc.html),
[the phone bar](Nav-Phone.dc.html), [its measurements in CSS](nav.css) and
[the temple logo at bar size](attica-temple.png). The canvas files are a reference to read. Build in
React with the token classes from `frontend/tailwind.config.js`.

## The bar at each width

**Desktop, 861 px and wider**

One row, 64 px tall, on `bg-surface-card` with a `border-line-subtle` bottom edge. From left to right:
the logo, Explore, Events, Services, an Artists menu, a My work menu, search, the role's create button,
the notification bell and the account button. Links are 44 px tall. The current page's link has a 2 px
`bg-action-primary` underline.

**Phone, 860 px and narrower**

A 56 px top bar holds the logo, a search button, the bell and the account button. A fixed 64 px bottom
bar holds Explore, Events, a round create button, My work and More. My work, More, search and account
each open a sheet from the bottom of the screen.

**Motion**

Menus and hover states take 150 ms. Respect `prefers-reduced-motion`. The bar has no moving background,
so `navbar-bg-layer` and `navbar-orb` leave `NavBar.jsx`.

## What each role sees

| Active role | My work | Create button | Create goes to |
|---|---|---|---|
| `EVENT_ORGANIZER`, `ORGANIZER` | My Events `/my-events`, My Bookings `/dashboard/organizer`, Calendar `/scheduling` | Create event | `/createEvent` |
| `ARTIST` | My Bookings `/my-events`, My Dashboard `/provider-dashboard`, Availability `/provider-availability`, Calendar `/scheduling` | Create tour guide | `/create/artist` |
| `SERVICE_PROVIDER`, `VENDOR` | My Offering `/my-events`, My Dashboard, Availability, Calendar | Create offering | `/create/service` |
| `VENUE_MANAGER`, `VENUE` | My Venues `/my-events`, My Dashboard, Availability, Calendar | Provide new venue | `/create/venue` |
| `TICKET_BUYER` | My Tickets `/dashboard/tickets`, Calendar `/scheduling` | none | none |

The Artists menu holds Browse Artists `/artists` and Tours `/tours`. On a phone, More holds Services,
Browse Artists and Tours.

The account menu holds Profile `/profile`, the role switch when `user.roles.length > 1`, Scheduling Ops
`/scheduling/ops` for admins (`is_staff`, `is_superuser` or the `ADMIN` role) and Log out through
`onLogout`. Search goes to `/search?q=` and keeps the Cmd or Ctrl+K shortcut on desktop.

The bar only renders for a signed-in user (`App.jsx:84`), so it needs no signed-out design. While
`user` is still loading, leave out My work and the create button so a wrong role's links never flash.

## Changes outside the bar

1. **Add the ticket buyer's role.** `getRoleWorkspace` in `frontend/src/utils/roleWorkspace.js` falls
   back to the organizer, which would give a ticket buyer Create event. Add a `TICKET_BUYER` entry with
   `myLabel: 'My Tickets'` and an empty `createLabel` and `createRoute`.
2. **Guard the one caller that needs it.** `NewPostButton.jsx:22` shows an `alert` when there is no
   create route. Return `null` from the component in that case. `MyEventsPage.jsx` already hides its
   create link when the route is empty.
3. **Rename the organizer's label.** Change `createLabel` from `Add Event` to `Create event` for
   `EVENT_ORGANIZER` and `ORGANIZER`. The button on My Events changes with it, and no test uses the old
   label.
4. **Take the floating button off Home.** Remove `<FloatingActionButton />` at `HomePage.jsx:649` and
   its import at line 5, because the bar now carries the create action. Leave the component file.
5. **Add room for the phone bar.** Pages need 64 px of bottom padding below 861 px wherever the bottom
   bar shows.

## Three things that break if missed

**The friction test finds the bar by its class name.** `measure-create-event.spec.ts:162` leaves out
`nav.navbar-atmosphere` when it counts the wizard's controls. If that class goes, the navbar's controls
are counted as wizard controls and the friction numbers rise with no error. Keep `navbar-atmosphere` on
the root `<nav>`, and keep the top bar, bottom bar, menus and sheets all inside that one element.

**The old class blurs what is behind it, and that traps the phone bar.** The `.navbar-atmosphere` rule
at `index.css:48` sets `backdrop-filter`, which makes `position: fixed` children position against the
navbar instead of the screen. Remove `background` and `backdrop-filter` from that rule, or the bottom
bar will sit at the top of the page.

**The phone bar would cover the wizard's Next button.** Every step of the old wizard pins its footer to
the bottom of the screen. Hide the bottom bar on `/createEvent` and `/listing/*`, and leave those pages
without the extra padding.

## Replacing the old mark and coral

The owner approved replacing the gradient mark and the coral `#FF5A5F` before launch. Use the temple
logo for the mark and `action-primary` for the colour.

| Where | What is there | Reached in the app today |
|---|---|---|
| `components/AtticaMark.jsx` | the shared gradient mark | yes, through the files below |
| `CreateEventPage.jsx`, `ListingStep3.jsx`, `pages/SelectLocation.jsx`, `pages/SelectArtists.jsx`, `pages/SelectVendors.jsx` | use `AtticaMark` | yes |
| `ListingStep4.jsx`, `ListingStep6.jsx`, `ListingStep8.jsx` | the same path pasted inline | yes |
| `ListingStep1.jsx:252,276,288` | coral | yes |
| `EventsPage.jsx:25,31`, `ListingStep2.jsx:50,64` | the inline mark and coral | no, neither file has a route |

Change the two unrouted files too, so a search for the old colour and path comes back empty.

## How to prove it

1. A browser test signs in as the seeded organizer and reaches `/createEvent` from Home in at most 2
   clicks, at 1280 and 390 px wide. This is the check on row O-2.
2. Screenshots of Home and the open menus at both widths, for the row's page.
3. A browser check for each of the five roles confirms every link in the role table opens its route.
4. At 390 px, the wizard's Next button receives a click on `/createEvent` and on `/listing/<id>/step1`.
5. Run `measure-create-event.spec.ts` on the commit before the bar and on the commit after it, in both
   `MEASURE_MODE=full` and `minimum`, with `MEASURE_OUT` pointing outside the repository. Clicks and
   questions must match between the two runs. `controls_covered_by_site_navbar` may fall, because the
   bar is 65 px shorter.
6. `grep -rniE "FF5A5F|m499\.3 736\.7" frontend/src` returns nothing.

Every run uses the loop's database copy and passes `--output` outside the repository.

## Cross-references

- The mention of **changes outside the bar** in [the plan for row O-2](../../../../report/organizer-loops/o-2-plan.md#the-pieces).
