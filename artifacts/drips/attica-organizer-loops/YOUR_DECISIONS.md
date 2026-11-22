# Decisions taken for the organizer loops

The owner took these on 2026-11-22. Every loop treats them as settled, and a loop that finds evidence
against one stops and shows it. The work they affect is on the
[organizer loops board](../../../report/organizer-loops/board.md).

| Decision | What was chosen | What it changes |
|---|---|---|
| Which of the five booking versions survives | scheduling, as [the open decisions](../../../ideas/enhancing-create-event-end-to-end/WHERE-WE-LANDED.md#3-open-decisions) recommend | rows P-1 to P-3 book through `scheduling`, and new work adds nothing to the chat, artist, location or `vendors.Booking` versions, whose rows and APIs stay for now |
| What slot capacity counts | how many bookings a provider can take at once, kept separate from the number of guests | a request for 200 guests uses 1 unit of capacity, and the wizard sends the real guest count. [The real accept test](../../results/can-a-provider-accept-a-booking/README.md) shows the failure this removes |
| Which role system survives | the many-to-many `roles`, because `user_type` holds one value and [the product depends on one person wearing several hats](../../../context/world/organizer.md#what-people-get-wrong) | the checks at `scheduling/permissions.py:28` and `:35` move to `roles`, and the 53 of 82 dev users with no role get one. [The role plan](../../../plans/create-event-end-to-end/plans/getting-in/plans/01-settle-what-a-role-is.md) carries it out |
