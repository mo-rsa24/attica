# P-2 plan: an organizer books an artist, and the artist accepts

Back to [row P-2](p-2-artist.md).

This row is done when an organizer requests an artist from the calendar workspace, they agree a price, the artist accepts from their own login, and the confirmed booking carries the agreed price. The work happens in `/home/molef/Work/attica-loop-organizer` on `loop/organizer`, and the app runs only on the database copy in `/tmp/attica-loop-organizer/`.

The screen follows ["What each P row needs from the design"](../../artifacts/notes/the-design-system/workspace-design/build-spec.md#what-each-p-row-needs-from-the-design) at canvas version `1795413973-2187`.

## What is broken today

| What an organizer meets at commit `40b6ec2` | Where |
|---|---|
| A confirmed booking has no price, and its model has no price column | `Booking`, `backend/main/scheduling/models.py:396` |
| The workspace has no artist rows | `frontend/src/components/workspace/EventPanel.jsx` |
| A live event's row can still say "before publishing" | `ROW_NOTES`, `EventPanel.jsx` |
| The Hold banner counts a provider that requires a deposit, although holding it cannot produce a booking | `unheld`, `EventPanel.jsx` |
| A row's buttons squeeze the provider's name on a phone | `frontend/src/components/workspace/ProviderRow.jsx` |

## The pieces

1. **Put the agreed price on the booking.** A failing test comes first. `BookingSerializer` gains a read-only `agreed_price` from `source_request.counter_rate`, falling back to the listed price, with no migration. Resources gain a read-only `listed_price`.
2. **Add the artist rows.** A new Artists and Services section uses the venue rows' logic. A row reads "Listed at" until a price is agreed and "Agreed" after.
3. **Apply the rules every provider row shares.** Below 521 px a row's buttons sit under the name. A live event's rows never say "before publishing". A provider requiring a deposit leaves the Hold banner's count. The address suggestions leave out unapproved locations, which list Metro Gardens three times.
4. **Give the test artist a listing.** `seed_e2e` adds an artist and a resource that `e2e-artist` owns, so a test can accept from that login.
5. **Show each artist's face.** A read-only `photo_url` gives a real picture or `null`, and a row shows a 40 px round photo or the artist's initials, as the [build spec](../../artifacts/notes/the-design-system/workspace-design/build-spec.md) sets out.
6. **Prove it with two logins.** A browser test has the artist propose a price, the organizer accept it, hold and publish, and checks the agreed price on the confirmed booking. A second run has the artist accept the listed price. The row closes under the shared rules.

## Trap in the existing code

`resource_price_display` reads the listed fee before `counter_rate`, so it would show the listed price after a different price was agreed. `agreed_price` reads `counter_rate` first.
