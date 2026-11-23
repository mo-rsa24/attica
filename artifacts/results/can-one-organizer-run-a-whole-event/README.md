# Can one organizer run a whole event?

Yes, in an automated browser test. A brand new organizer signs up, creates an event from the calendar, books a venue, an artist and a caterer who each accept from their own login, publishes, and a buyer finds the event and reserves one ticket. Nobody has run this by hand yet.

| File | What it shows |
|---|---|
| `whole-event-five-parties.png` | Each party's turn through the event, drawn from `whole-event-five-parties.mmd` with the values in the database check |
| `1-organizer-asked-all-three.png` | The new organizer's event after requesting the venue, artist and caterer |
| `2-event-published-with-all-three.png` | The published event, with V, A and S on its calendar block |
| `3-buyer-reserved.png` | The buyer's Reserve card after reserving one ticket |
| `4-buyer-my-tickets.png` | The ticket in the buyer's My tickets |
| `5-organizer-sees-one-reserved.png` | The organizer's Tickets section reading 1 reserved |
| `database-check.json` | The event, its 3 bookings and its 1 ticket, read from the database after the second run |
| `full-suite-result.txt` | The Django and browser totals, and both whole-event runs |
| `final-check-organizer-event-panel.png` | The organizer's published event with 1 ticket reserved, on the merged code |
| `final-check-buyer-my-tickets.png` | The buyer's reserved tickets, on the merged code |
| `final-check-venue-manager-dashboard.png` | The venue manager's dashboard at the end of the run, on the merged code |
| `final-check-artist-dashboard.png` | The artist's dashboard at the end of the run, on the merged code |
| `final-check-service-provider-dashboard.png` | The service provider's dashboard with the event's request approved, on the merged code |

**What was checked**

| Outcome | Result |
|---|---|
| One test logs in as each party in turn, from new organizer to reserved ticket | `frontend/tests/e2e/whole-event.spec.ts` passed on 2 runs in a row on one database copy |
| The database matches what the test entered | 1 published event, 3 confirmed bookings for 200 guests, and 1 reserved ticket for `e2e-buyer` |
| Agreed prices | artist R 8 500, caterer R 4 200. The venue has no listed price, so its price is empty |
| Whole suites | Django 215 of 215, browser 112 passed and 2 skipped |
| Whole suites on the merged code, commit `a9c050b`, with a copy of the main database after its role and slot updates | Django 221 of 221, browser 113 passed and 2 skipped, and the whole-event test passed on 2 runs |

**How to run it again**

The app must already be running on a database copy. The two variables point the check at that copy, and without them the test skips so it can never read the main database.

```bash
cd /home/molef/Work/attica-loop-organizer/frontend
E2E_DB_CHECK_SETTINGS=loop_settings E2E_DB_CHECK_PATH=/tmp/attica-loop-organizer \
  npx playwright test whole-event --output=/tmp/attica-loop-organizer/e2e-whole-event
```

You should see `Database check: 1 event, 3 bookings, 1 reserved ticket` and `1 passed`.

**How these were made**

Every run used the worktree's database copy on commit `0572660`, and the main database's checksum was the same before and after. The event is placed 30 to 79 weeks ahead so that a rerun finds the providers free.

**What this does not do yet**

The ticket is reserved and no payment is taken. Each provider's availability slot is added through the API rather than the provider's screen. Open bugs that do not stop a whole event are in the backlog, including the public event list showing unpublished drafts.
