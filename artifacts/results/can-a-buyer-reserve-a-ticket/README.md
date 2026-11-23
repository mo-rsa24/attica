# Can a buyer reserve a ticket?

Yes. A logged-in buyer opens a published event, reserves tickets, finds them in My tickets, and the organizer sees the reserved count on the event. No payment is taken.

| File | What it shows |
|---|---|
| `1-buyer-chooses-two-tickets.png` | The event page's Reserve card with 2 tickets at R 150, total R 300 |
| `2-buyer-has-reserved.png` | The same card after reserving, with View my tickets |
| `3-my-tickets.png` | My tickets with the event, its time, its address and 2 reserved tickets |
| `4-organizer-sees-the-count.png` | The organizer's Tickets section reading 2 reserved |
| `5-phone-reserved.png` | The reserved card at 390 px wide |
| `6-phone-my-tickets.png` | My tickets at 390 px wide, across 3 events |
| `7-review-warns-about-an-outside-time.png` | The publish review warning that an artist's agreed 21:00 to 22:00 falls outside the event's 20:00 to 21:00 |
| `full-suite-result.txt` | The Django and browser totals from the run that proved the row |

**What was checked**

| Outcome | Result |
|---|---|
| The event page's button creates a `reserved` ticket for the logged-in buyer | the browser test reads a 201 response with `payment_status: reserved` |
| A buyer finds the event, reserves and sees it on their dashboard | passes in a browser with separate buyer and organizer logins, on desktop and at 390 px |
| The organizer sees the reserved count | the Tickets section reads "2 reserved" |
| The limit per buyer holds across two reservations | 8 then 2 reaches the limit of 10, and Reserve more disappears |
| An invite-only event takes no reservation | the card offers none, and the API answers 400 |
| The public event API lists no tickets or buyer ids | 7 Django tests, including one that fails when the leak is put back |
| Whole suites | Django 215 of 215, browser 110 passed and 2 skipped |

**How these were made**

Every run used the worktree's database copy on commit `0732bfa`, and the main database's checksum was the same before and after. Event names ending in a long number come from the test runs.

**What this does not do yet**

A buyer who logs in from a link to an event lands on the home page and has to find the event again. An invite-only event's card has no way to message the organizer, so its wording leaves out the design's "Message the organizer to ask for a place." Both are in the backlog.
