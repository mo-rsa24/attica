# Job 4c: the counter-offer question, booked providers greyed, unbookable venues greyed (frontend only)

Work only in this folder. Claims are held for you under holder `interactive-codex-J-4c` on
`frontend/src/components/workspace/EventPanel.jsx`, `ProviderPicker.jsx`, `ProviderRow.jsx`,
`frontend/src/api/schedulingApi.js` and `frontend/src/LocationDetailPage.jsx`. If you must edit any other
existing file, stop on that edit and name it. Do not read anything outside this folder. Add no packages.
Keep logic apart from styling: these screens will be restyled later, so keep markup small and in the
existing token classes (no new colours, no new libraries). This folder starts from the branch that already
holds the live-event editing (Job 4a) and the dashboard card (Job 4b).

**What you can and cannot run.** Browser tests cannot run in your sandbox. Run `npm run build` from `frontend/` (it must pass) and `npx eslint` on each file you changed
(it must report no errors there; the whole-project `npm run lint` already fails with 33 errors before your
change, so do not use it as the pass test, just report that its total did not grow). Write the Playwright spec named below but do not run it;
Claude runs it.

## Part 1: accepting a counter-offer asks the organizer

Owner's decision: when the organizer accepts a counter-offer, ask whether to move the event to the new time
or keep it.

The server (already merged) takes an optional boolean `move_event_time` in the body of
`POST /api/scheduling/requests/<id>/accept-counter/`; false or missing leaves the event alone, true moves
the event (or the draft's step 1) to the agreed window. Its response also carries `event_time_differs`,
`event_window` and `agreed_window`.

Today: `EventPanel.jsx` calls `acceptNewTime(request)` (line 446) which goes through `answerRequest` with the
raw accept-counter path and an empty body, and `schedulingApi.acceptCounter(token, requestId)` (used by
`components/booking/CounterProposalModal.jsx`) posts `{}`. Make both paths able to send `move_event_time`.

Wanted: when the organizer presses the accept button on a counter-offer whose window (`counter_start_at`,
`counter_end_at` on the request) differs from the event's own start and end (the panel's `form` start and
end, compared as instants), show a small choice before calling the server: a question "The provider offered
a different time. Move your event to it?" with two buttons, "Move the event" (sends
`move_event_time: true`) and "Keep the event's time" (sends `false`), and a Cancel that sends nothing. When
the counter window equals the event's window, skip the question and accept as today. Let `acceptCounter` in
`schedulingApi.js` take an optional `{ moveEventTime }` argument and send it in the body only when given. If
the event moved, reflect the new time in the panel's form the way a saved change would appear (refetch the
draft the way the panel already refetches after answering a request).

## Part 2: a provider already booked for that time is greyed

Today: `ProviderPicker.jsx` already labels a provider "Booked that night" using `resource.availability ===
'booked'`, but the row can still be opened and requested. The server now refuses such a request.

Wanted: a provider whose `availability` is `booked` shows greyed in the list, with the badge text unchanged,
and cannot be requested from the picker or from the row's open/request action. It must still be readable
(contrast), and a title or visible line says "Booked for this time." Providers with any other availability
are unchanged. Only a confirmed booking counts (that is what the server decides); do not compute it again.

## Part 3: unbookable venues are greyed with a reason

The API now returns `bookable` (boolean) and `bookable_reason` ("Not on Attica yet" when false) on every
venue in the organizer venue lists. The picker already has a separate section "Not on Attica yet: nobody to
talk to" for off-platform venues; leave it as it is. On `LocationDetailPage.jsx`, when `bookable` is false,
show the reason in a plain line near the "Request to Book" action and disable that action (greyed, not
hidden). When `bookable` is true or missing the page is unchanged. In your report list any other place in
`frontend/src` that lists venues to an organizer and does not use the picker, but do not change them.

## Test to write (Claude runs it)

`frontend/tests/e2e/counter-and-greyed-rows.spec.ts`, in the style of the existing specs: (1) a counter-offer
whose time differs shows the question and "Keep the event's time" sends `move_event_time` false, and "Move
the event" sends true (assert the request body via Playwright's request interception); (2) a counter equal to
the event's time accepts with no question. Do not run it.

## What done looks like

`npm run build` passes and `npx eslint` on your changed files reports no errors; your report lists each file and line changed, why, the commands and
results, and anything you saw and left alone. Under 30 lines.
