# Job 4a: a live event can still be edited (F-41), frontend only

Work only in this folder, in `frontend/src/components/workspace/EventPanel.jsx` (claimed for you under
holder `interactive-codex-J-4a`) and, if truly needed, the small helper files beside it in the same
folder (`draftForm.js`, `useAutosave.js`). If you must edit any other existing file, stop on that edit and
name it in your report. Do not read anything outside this folder. Add no packages. Keep logic apart from
styling: the screens will be restyled later, so keep the new markup small and in the existing
Tailwind/token style (use the existing status token classes; no new colours, no new components library).

**What you can and cannot run.** Browser tests cannot run in your sandbox (no local ports). You can run
`npm run lint` and `npm run build` from `frontend/`; run both and report. Write one Playwright spec
(below) but do not try to run it; Claude runs it.

## Owner's decision

"Time, venue and providers can still change" on a live event, and its description and photos too, behind
an amber banner "You are editing a live event" and an "Update live event" button.

## Today

When `draft.status === 'published'`, `EventPanel.jsx` shows a green status "Your event is live. Its
details are locked here.", sets `locked={published}` on each `Section`, disables the venue fieldset,
disables autosave, and hides the Review and publish button. Republishing already works on the server:
`POST /api/events/event-drafts/<id>/publish/` updates the existing event (it refuses clearing a required
value with the same messages as a first publish, in the existing `publishError` display).

## Wanted

1. For a published draft, replace the locked state with editing: the sections (When and guests, About,
   Where, Artists and services, and photos where they exist) are unlocked and their fields editable.
2. Replace the green "details are locked" status with an amber banner reading exactly
   "You are editing a live event. Guests see your changes when you press Update live event." Keep the
   "Open guest page" link. Use the existing "progress" status tokens (the orange/amber ones already used
   for the "held, book them" bars) for the banner.
3. Add an "Update live event" button, shown only for a published draft, in the place the Review and publish
   button occupies for a draft. Pressing it saves the current form into the draft (the same persist step the
   Review and publish flow runs first), then calls the existing publish endpoint, and shows the server's
   refusal messages the way the publish error already shows. On success show a short "Updated" status and
   keep the panel open. Autosave stays off for a published draft: nothing is saved until the button is pressed.
4. Changing the time on a live event with providers already booked leaves their bookings at their agreed
   times. When the event has any confirmed booking (the panel already tracks reserved/booked providers),
   show one plain line under the When fields: "Providers already booked keep their agreed times." Nothing
   else about bookings changes.
5. Remove or rewrite any existing check in the frontend or the browser tests that expects the locked text or
   locked fields (grep `frontend/src` and `frontend/tests/e2e` for "locked", "Its details are locked",
   `disabled` expectations on a published draft). Report each one you changed.

## Test to write (Claude runs it)

`frontend/tests/e2e/live-event-edit.spec.ts`, following the style of
`frontend/tests/e2e/create-event-workspace.spec.ts` and its helpers: publish a draft, reopen it, see the
amber banner text, change the description, press "Update live event", and see "Updated"; then clear the
guest count and press it again and see the server's refusal message. Do not run it.

## What done looks like

`npm run lint` and `npm run build` pass; your report lists each file and line changed, why, the commands
and results, and anything you saw and left alone. Under 30 lines.
