# D-2: you have approved the calendar-style create flow

Back to the [organizer loops board](board.md).

## Outcomes

- [x] 🔗 page published: a clickable design: click a slot, quick popover, More options, full editor ([the private calendar create flow](https://claude.ai/artifact/AuXqcBhFSgK2DM9kWtUaxB), version `1795373743-1f36`)
- [x] 📝 markdown created: how each current wizard step maps onto the new editor, with nothing lost ([the field map](../../artifacts/notes/the-design-system/where-every-wizard-field-goes.md): 33 fields read from the wizard's source, 48 rows, 0 unplaced)
- [x] ✅ check passed: your written yes on the design

The owner wrote "Yes" in the design session on 2026-11-23, answering board question 20 about that
version. [A provider's status from request to booked](../../artifacts/notes/the-design-system/provider-status-from-request-to-booked.png)
shows every path the design covers.

On 2026-11-23 the owner also chose, in the architecture session, to require a description, province
and address before publishing. The canvas carries that rule from version `1795395007-ccf5`.

Two paths in the design need work when the screens are built: withdraw has an API and no screen, and
nothing runs the 48-hour request expiry on a schedule. "Hold again" was read from the backend code and
has not been run end to end.
