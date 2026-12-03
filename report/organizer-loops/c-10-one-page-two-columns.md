# C-10: One availability page in two columns

Back to the [organizer loops board](board.md).

The availability page hid three of its four sections behind steps. It now shows all four at once,
following the [wide-screen design](../../artifacts/notes/the-design-system/availability-wide/README.md).

## Outcomes

- [x] 💻 code ran: all four sections show in two columns at 1440 pixels and stacked at 390 · commit `495d113`; [the pictures](../../artifacts/results/is-availability-one-page/README.md) `verified`
- [x] 💻 code ran: each card still saves · profile 200, booking rules 200, window 201, blackout 201, and the database copy held all four `verified`
- [x] 💻 code ran: with no profile, only "Create profile" is live, and creating it unlocks the others · "Add blackout" stays off until both dates are filled `verified`

<a href="../../artifacts/results/is-availability-one-page/set-up-1440.png"><img src="../../artifacts/results/is-availability-one-page/set-up-1440.png" width="200" alt="The availability page in two columns at 1440 pixels"></a>

## What waits for a later row

| Gap | Row |
|---|---|
| The finish screen went with the steps, so nothing says whether the provider can be booked | C-12 adds the readiness label and notice |
| The page is 21 pixels taller than a 900 pixel window | C-13 replaces two card buttons with one in the header |
| The week is still a list with an add form | C-11 |
