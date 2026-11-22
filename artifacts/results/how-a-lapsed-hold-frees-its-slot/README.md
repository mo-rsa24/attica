# How does a lapsed hold free its slot?

A checkout hold that has run out keeps its slot reserved until something next reaches it. This card follows one such hold through the seven database writes that one availability search makes at commit `c65dbda`, the commit behind row F-10 on the board.

## One run-out hold through six tables

<a href="lapsed-hold-through-six-tables.png"><img src="lapsed-hold-through-six-tables.png" width="200" alt="Cards listing seven database writes in order, the hold's timing, and the before and after values in six tables"></a>

**What it shows**

The top left card lists the seven writes in order. The top right card shows the hold running out at 16:27:22.289 UTC and the search by a different organizer releasing it at 16:28:22.294 UTC, 60.005 seconds later. The six cards below show each changed field with its value before and after, in write order.

| Write | Table and row | What moved |
|---|---|---|
| 1 | `scheduling_availabilityslot` 1 | `capacity_reserved` 1 to 0 |
| 2 | `scheduling_bookingrequest` 1 | `checkout_released_at` set, `draft_hold_expires_at` moved to the release time, `updated_at` |
| 3 | `scheduling_checkoutsession` 1 | `status` active to expired, `released_at` set, `hold_expires_at` moved to the release time, `updated_at` |
| 4 | `scheduling_auditlog` new row 4 | `checkout.expired`, actor `demo_organizer` |
| 5 | `scheduling_outboxevent` new row 4 | `checkout.expired`, status `pending` |
| 6 | `notifications_notification` new row 4 | to `demo_organizer`, stored sender `demo_provider` |
| 7 | `notifications_notification` new row 5 | to `demo_provider`, stored sender `demo_organizer` |

**These are test rows**

The rows come from one scripted run of the real code at `c65dbda` on a throwaway in-memory test database. The users are the fixtures `demo_organizer` (1), `demo_rival` (2) and `demo_provider` (3). Nothing here is production data, and `backend/main/db.sqlite3` was neither opened nor written.

**How we got this image**

The capture is `lapsed-hold-record.json`, an unchanged copy of the file written by the test that ran the search. `read-lapsed-hold.py` checks the picture's claims against that file and writes the small CSV tables beside it. `draw_record.py` from the `hld-diagram` skill then draws the PNG from the story spec `lapsed-hold-through-six-tables.json`. The private page is the [lapsed hold record](https://claude.ai/artifact/8bvGU28FKaWEuYJRCvs2mA), and its source is `lapsed-hold-record.html`.

To redraw it, run these from this folder:

```bash
PYTHONDONTWRITEBYTECODE=1 /home/molef/miniconda3/bin/python -I read-lapsed-hold.py
PYTHONDONTWRITEBYTECODE=1 /home/molef/miniconda3/bin/python -I ~/.claude/skills/hld-diagram/scripts/draw_record.py lapsed-hold-through-six-tables.json --id 1 --out lapsed-hold-through-six-tables.png
```

**What it lets you say**

At `c65dbda`, a GET availability search by one organizer can release another organizer's run-out hold. That single request (HTTP 200, 18 queries) made these seven writes in this order. The two notifications are created at the time of the search, so their delay after the hold ran out equals however long the hold waited for that search. The owner has decided to keep this behaviour.

**What it cannot say**

The 60 seconds is the gap the test created by moving the hold one minute into the past. It is not a measured delay from real use.

The picture covers one hold on a one-booking slot. It does not show several holds released together, a slot with spare capacity or a failed write.

The capture compares six tables, so a change to any other table would not appear in its before and after rows. Its list of writes comes from every INSERT, UPDATE and DELETE in the request, and that list names only these six tables.

**What comes from the code, outside the capture**

`search_availability` calls `release_lapsed_holds_before_read`, which calls `expire_checkout_sessions`, which calls `release_checkout_session` for each lapsed session. All seven writes sit inside that function's `transaction.atomic` block.

The other paths that can end the wait are the provider's slot list, `_reserve_slots_for_request`, `create_booking`, `finalize_draft_bookings`, `reschedule_booking`, and the hand-run commands `expire_checkout_holds` and `expire_draft_holds`. A search of the repo's YAML, TOML, shell and service files and Django settings at that commit found no schedule for those commands.

The release overwrites both expiry fields, and none of the seven writes keeps the old time. In normal use, the earlier `checkout.started` audit row stores the expiry (`services.py:1460`). This test moved the time with a direct update, so that row does not hold the 16:27:22 value.

**Where it came from and what judged it**

The commit is `c65dbda`, "Free a run-out checkout hold when its slot is next needed". No review file judges this picture.

**Held since 2026-11-22.** One line is owed on [F-10's outcome page](../../../report/organizer-loops/f-10-run-out-holds-free-their-slot.md) pointing at this picture. Another session owns the board and its pages, so it was not written here.

### Versions

**2026-11-22:** first version, seven writes across six tables.
