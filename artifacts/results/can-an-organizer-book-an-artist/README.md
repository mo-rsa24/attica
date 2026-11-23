# Can an organizer book an artist at an agreed price?

Yes. An organizer requests an artist from the calendar workspace, the artist proposes a price from their own login, and the confirmed booking carries that price. This is commit `f3aed1d` on `loop/organizer`, and it serves [row P-2](../../../report/organizer-loops/p-2-artist.md).

| File | What it shows |
|---|---|
| `1-artist-listed-with-a-price.png` | The artist row reading Listed at R 8 500 |
| `2-artist-proposes-a-price.png` | The artist's own login proposing R 6 500 |
| `3-organizer-sees-the-price.png` | The organizer's row stating the offer before Accept |
| `4-review-before-publishing.png` | The review saying the held artist becomes a booking at that price |
| `5-artist-booked.png` | The published event with the artist reading Booked |
| `6-artist-sees-the-agreed-price.png` | The artist's Bookings list showing Agreed R 6 500 |
| `7-photo-and-initials-desktop.png` | Artist rows with a photo or initials at 1280 px |
| `8-photo-and-initials-phone.png` | The same rows at 390 px |

**What was checked**

| Outcome | Result |
|---|---|
| The artist accepts from their own login | passes in a browser with two separate logins, 3 of 3 runs |
| A price the artist proposes is on the confirmed booking | R 6,500 against a listed R 8,500 |
| An artist who accepts the listed price is booked at it | R 8,500 |
| A provider with no price has no agreed price | the API returns `null` |
| A row shows a real photo, or initials when there is none or it fails to load | passes at 1280 and 390 px, and `default_profile.jpg` never counts as a photo |
| Whole suites | Django 207 of 207, browser 99 passed and 2 skipped |

**How these were made**

Every run used the worktree's database copy, and the main database's checksum was the same before and after. The database copy holds no media files, so the coloured circle in the two photo screens is a test image served in place of the real picture. Other rows and events on the screens are left over from test runs.

**What this does not do yet**

A row says "New time proposed" and "Accept new time" even when the provider changed only the price. Blxckie appears twice, because one of its two listings has no artist linked. Both are in the backlog.
