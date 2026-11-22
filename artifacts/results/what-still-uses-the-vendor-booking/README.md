# What still uses the vendor booking?

The owner decided on 2026-11-22 that the scheduling booking is the one booking version and that `vendors.Booking` is retired. New work adds nothing to it, while its 5 rows and its API stay in place for now. This card shows what has to be dealt with before the table can be removed.

## What is in here

One picture, the values it was drawn from, and the script that draws it.

| File | What it is |
|---|---|
| `vendor-booking-row-2-and-what-still-uses-the-table.png` | the picture |
| `vendor-booking-row-2-and-what-still-uses-the-table.json` | the database values, checked citations and database checksums |
| `vendor-booking-row-2-and-what-still-uses-the-table.py` | the script that reads the database and code, then draws the picture |

## The picture

### vendor-booking-row-2-and-what-still-uses-the-table

<a href="vendor-booking-row-2-and-what-still-uses-the-table.png"><img src="vendor-booking-row-2-and-what-still-uses-the-table.png" width="200" alt="Booking row 2 with arrows to its user, service, vendor and missing event, three check tables, and a seven-step list of code that still uses the table"></a>

**What it shows**

The top left card is `vendors_booking` row 2. Blue arrows follow its foreign keys to organizer 7, service 2 and vendor 1. The red arrow shows that `event_id` is NULL.

The right column shows that no row points back at it, that scheduling holds no matching request or booking, and which expected rows do not exist. The bottom table lists every remaining reader and writer in the order to remove them.

**Why row 2**

Each row was scored by the rows holding a foreign key to its user, service or vendor, leaving out the booking's own two references. Rows 1 and 2 tie at 24. Row 2 is drawn because its provider's account links 122 rows, against 23 for row 1. Rows 3, 4 and 5 score 17, 21 and 19.

**How we got this image**

The script opens `backend/main/db.sqlite3` in SQLite read-only mode and selects ids, foreign keys, status, dates, price and capacity. It selects no name, email or phone column. It stops if any cited code line no longer holds the expected text.

```bash
cd /home/molef/Work/attica/artifacts/results/what-still-uses-the-vendor-booking
PYTHONDONTWRITEBYTECODE=1 ~/miniconda3/bin/python -I vendor-booking-row-2-and-what-still-uses-the-table.py
```

The API result came from Django's test client against a copy of the database, using GET requests with no login. `/api/vendors/vendors/999/bookings/` returned all 5 rows with status 200, although no filter uses the vendor id in the URL. `/api/vendors/booking-requests/` and `/api/services/2/request-book/` have no route and returned 404.

The database checksum was `9da4d71fa049be095cd2a4ef70509a2ac99650937febe09ddcf0d4f60e96a61a` before and after the final draw.

**What it lets you say**

No frontend code calls this table, and no table has a foreign key to it. Its live surface is the REST API, the Django admin, one seed command, one fixture and the cascade deletes from its parent rows. The import at `backend/main/events/admin.py:5` must be removed before the model, or Django fails while loading the admin.

**What it cannot say**

The claim that any logged-in user can edit or delete a row comes from reading `BookingViewSet`, which has no ownership check. No write request was sent. The removal order has not been rehearsed on a database copy.

The seed command adds 5 more rows only when run from the repository root, because its CSV path is relative to the working directory. The CSV's timeslots (such as `Evening`) differ from the database's (such as `18:00-20:00`), so the current rows did not come from this version of the CSV unchanged.

**Where it came from and what judged it**

Code was read from the main checkout at `e86185c`. `git diff e86185c loop/bugs -- backend/main/vendors frontend/src` changes three frontend files and none of the findings here. No review file judges this picture. The [booking context page](../../../context/world/booking.md) describes this table differently and has not been updated.

## Who can change a vendor listing

<a href="who-can-change-a-vendor-listing.png"><img src="who-can-change-a-vendor-listing.png" width="200" alt="Now: no login reads vendor bookings and any login deletes another account's booking, service or vendor. After F-19: 401 with no login, 403 for other accounts, and the owner can still change it."></a>

**What it shows.** The top half is what a ticket buyer did on a database copy on 2026-11-22, with every change rolled back. A status change on someone else's booking returned 200 and left the status as it was. The bottom half is what the tests for board row F-19 must prove, and none of it is built yet.
