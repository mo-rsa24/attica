# Can an organizer book a service provider?

Yes. An organizer requests a caterer from the calendar workspace, the caterer accepts from their own login, and the event shows its venue, artist and caterer with each one's status. This is commit `4f27c21` on `loop/organizer`, and it serves [row P-3](../../../report/organizer-loops/p-3-service-provider.md).

| File | What it shows |
|---|---|
| `1-organizer-requests-the-caterer.png` | The Services group, with each provider's price |
| `2-caterer-sees-the-request.png` | The caterer's own login, with the event, its time and 200 guests |
| `3-review-names-all-three.png` | The review saying the venue, artist and caterer each become a booking |
| `4-event-shows-all-three-booked.png` | The published event, with V, A and S letters on its calendar block |
| `5-caterer-sees-the-booking.png` | The caterer's Bookings list showing Agreed R 4 200 |

**What was checked**

| Outcome | Result |
|---|---|
| The caterer accepts from their own login | passes in a browser with four separate logins, 3 of 3 runs |
| The event shows venue, artist and caterer with each one's status | the panel rows read Booked, and the block's label reads Venue, Artist and Services: Booked |
| One event holds all three parties | 3 confirmed bookings for 200 guests, each with its agreed price |
| A row names what a provider changed | time, price and both each have their own words |
| On a phone, one button stays beside the name and several stack under it | passes at 390 px |
| Whole suites | Django 208 of 208, browser 102 passed and 2 skipped |

**How these were made**

Every run used the worktree's database copy, and the main database's checksum was the same before and after. Other events on the calendar are left over from test runs on that copy.

**What this does not do yet**

A block that shares its hour with another event is too narrow for the letters, so it keeps them in its label and tooltip. The listing named R1 has no service provider or price behind it, which is in the backlog.
