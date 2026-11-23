# P-3 plan: an organizer books a service provider, and they accept

Back to [row P-3](p-3-service-provider.md).

This row is done when an organizer requests a caterer from the calendar workspace, the caterer accepts from their own login, and the event shows its venue, artist and caterer with each one's status. The work happens in `/home/molef/Work/attica-loop-organizer` on `loop/organizer`, and the app runs only on the database copy in `/tmp/attica-loop-organizer/`.

The screen follows ["What each P row needs from the design"](../../artifacts/notes/the-design-system/workspace-design/build-spec.md#what-each-p-row-needs-from-the-design) at canvas version `1795413973-2187`.

## What is broken today

| What an organizer meets at commit `f3aed1d` | Where |
|---|---|
| The workspace has no service provider rows | `frontend/src/components/workspace/EventPanel.jsx` |
| A calendar block does not show how its venue, artist and services stand | `frontend/src/components/workspace/WeekCalendar.jsx` |
| A provider who changes only the price still reads "New time proposed" | `frontend/src/components/workspace/providerStatus.js` |
| On a phone, a row with one button stacks it under the name, which makes a long list longer | `frontend/src/components/workspace/ProviderRow.jsx` |
| The test service login owns no listing | `backend/main/events/management/commands/seed_e2e.py` |

## The pieces

1. **Add the service rows.** The Services group in Artists and Services uses the artist's row, with the same photo or initials. `seed_e2e` gives `e2e-service` a catering listing.
2. **Name what the provider changed.** A row reads "New time proposed" and "Accept new time", "New price proposed" and "Accept new price", or "New time and price" and "Accept both".
3. **Stack buttons only when there are two or more.** Below 521 px, a row with one button keeps it to the right of the name.
4. **Show each party on the calendar.** A block carries V, A and S letters coloured by each party's status, and says them to a screen reader.
5. **Prove the whole cast with four logins.** A browser test has the venue manager, the artist and the caterer each accept from their own login, then checks three confirmed bookings and each status on the panel and the calendar. The row closes under the shared rules.
