# C-4: A provider can add weekly availability

Back to the [organizer loops board](board.md).

The availability page posted `frequency: 'WEEKLY'` with no `effective_start_date`, and
`AvailabilityRule` accepts only `weekly` and requires the date. Codex fixed it in `028593b`: the page
sends `weekly` and today's date in the browser's own time.

## Outcomes

- [x] 💻 code ran: signed in as a provider, step 3 of the availability page adds a weekly window and `POST /api/scheduling/availability-rules/` returns 201 · as `e2e-artist` on a seeded database copy: 201 Created, rule 17 stored `weekly`, in [the weekly availability evidence](../../artifacts/results/can-a-provider-add-weekly-availability/README.md) `verified`

<a href="../../artifacts/results/can-a-provider-add-weekly-availability/window-added-201.png"><img src="../../artifacts/results/can-a-provider-add-weekly-availability/window-added-201.png" width="200" alt="Step 3 of the availability page listing the added Monday window"></a>
