# Is "You're all set" true?

Yes, since commits `7bebff0` and `e0899c1`. Before them the finish screen said organizers could find
the provider even with no weekly window. Row
[C-8](../../../report/organizer-loops/c-8-all-set-only-when-true.md).

All four pictures were made on 2026-12-03 as `e2e-artist` on database copies seeded with `seed_e2e`,
under the app lock. At both widths the page height equalled the window height, so nothing scrolls.
`verified`

## no-window-desktop.png, no-window-phone.png

"Finish setup" with no weekly window, at 1440 and 390 pixels, on `e0899c1`: the screen names the
missing window and "Add a weekly window" leads to step 3.

## ready-desktop.png, ready-phone.png

The same button after adding one Monday window: the screen says organizers can find the provider once
the next scheduled update has opened their dates. Searchable dates come from the
`expire_and_materialize` command, so a saved window alone is not yet findable.
