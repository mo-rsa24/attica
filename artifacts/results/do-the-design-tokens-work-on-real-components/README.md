# Do the design tokens work on real components?

Yes for the four components the first-event screens need. The button, field, card and popover use
only the approved tokens, and each shows a normal, loading and error state. All 42 browser and source
checks pass on the uncommitted `loop/design` worktree.

## [Every component in every state](every-component-in-every-state.png)

<a href="every-component-in-every-state.png"><img src="every-component-in-every-state.png" width="320" alt="A grid of button, field, card and popover across normal, loading and error states"></a>

**What it shows.** One row per component and one column per state, at 1280 pixels wide.

**How it was made.** Vite served `frontend/design-components.html` from the `loop/design` worktree,
and a headless browser captured the page.

## [The same page on a phone](every-component-on-a-phone.png)

<a href="every-component-on-a-phone.png"><img src="every-component-on-a-phone.png" width="140" alt="The component states stacked in one column at phone width"></a>

**What it shows.** The states stacked in one column at 390 pixels wide, with no sideways scroll.

## [The wizard's fields, before and after](wizard-fields-before-and-after.png)

<a href="wizard-fields-before-and-after.png"><img src="wizard-fields-before-and-after.png" width="420" alt="The current Event Details form beside the same 13 fields built from the new components"></a>

**What it shows.** The real Event Details form on the left and the same 13 fields rebuilt on the right.
0 of the current wizard's 13 fields have a label linked to their control, and 13 of 13 rebuilt fields
do, so clicking a label focuses its field and a screen reader announces it.

**How it was made.** A browser logged in as the seeded organizer against a copy of the database,
started a draft, and captured the form with the app's fixed header hidden for the picture.

**What it cannot say.** The rebuilt form is a static comparison and is not connected to the API.
Genres and tags are plain text fields there, without the wizard's chips. The wizard's ordinary fields
are 50 to 52 pixels tall against 44 for the new ones, so the new form is denser and no claim is made
that its fields are easier to press.

## [The 42 checks](the-42-checks.txt)

**What it holds.** The terminal report: raw style values in the component files, every state rendered,
keyboard and pointer behaviour of the popover at desktop and phone widths, reduced motion, and the
comparison above. Seven unit tests prove the rules behind those checks can fail.
