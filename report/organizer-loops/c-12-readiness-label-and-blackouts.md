# C-12: Readiness label, missing-item notice and blackout list

Back to the [organizer loops board](board.md).

With the steps gone, nothing told a provider whether they could be booked. The header now does, as
in the [wide-screen design](../../artifacts/notes/the-design-system/availability-wide/README.md).

## Outcomes

- [x] 💻 code ran: the label and notice follow the name and window rule · no profile: "Add a display name and a weekly window." · no window: "Add a weekly window." · after adding one: "Ready for organizers" `verified`
- [x] 💻 code ran: blackouts add and remove · add 201, remove 204, and a reload showed what was left `verified`
- [x] 💻 code ran: a backwards period sends nothing · "The end must be after the start." `verified`
- [x] 💻 code ran: a refused delete keeps the row, and a failed load says so · both forced with a 500; the failed load did not claim the list was empty `verified`

<a href="../../artifacts/results/does-the-header-tell-the-truth/ready-refused-remove-1440.png"><img src="../../artifacts/results/does-the-header-tell-the-truth/ready-refused-remove-1440.png" width="200" alt="The header says ready for organizers above the blackout list"></a>

[All the pictures](../../artifacts/results/does-the-header-tell-the-truth/README.md).

## What the label means

"Ready for organizers" means the profile has a name and an active weekly window. Dates become
searchable at the next scheduled update, which the line under the header says.
