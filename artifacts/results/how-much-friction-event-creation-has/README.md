# How much friction does Attica's create-event wizard have?

A later redesign needs real numbers to beat. Publishing one event through the existing wizard takes **29 clicks** across 9 screens and 15 answered questions, in a median of 5.45 seconds of scripted machine time. The wizard enforces only 6 of those 15 questions.

## The four medians

Each number is the median of five runs at commit `0fc6dad`, measured on 2026-11-22.

| Measure | Median | Spread across five runs | What one unit is |
|---|---|---|---|
| Screens | 9 | 9 to 9 | a distinct wizard route visited |
| Clicks | 29 | 29 to 29 | a click from "Get started" through "Publish now" |
| Questions | 15 | 15 to 15 | a distinct input, select, date, toggle or choice answered on this path |
| Seconds | 5.45 s | 5.18 to 5.77 s (0.59 s range) | scripted machine time from the first click to the publish response |

**The seconds are a floor.** A script fills a field instantly and never reads, thinks or hesitates, so a person will take longer by an amount this measurement cannot tell you.

**Where the 29 clicks go.** 19 land on buttons, cards and menus, 9 go into text, date and time fields, and 1 picks the file in the system dialog. Tabbing between fields could avoid the 9 field clicks.

**What the wizard actually enforces.** A separate run answered only the required questions and still published, with 19 clicks and 6 questions in 4.44 seconds. Those 6 are event name, description, region, start date, start time and address.

## Screen by screen

Each row is the median of the five runs. Route `step3` is one route with two stages, so 9 routes make 10 rows. "Enforced" counts the questions the wizard will not let you skip. "Visible controls" counts the wizard's own fields and buttons, leaving out the site navbar and anything hidden beneath it.

| Screen | Route | Clicks | Questions | Enforced | Visible controls | Seconds | Screenshot |
|---|---|---:|---:|---:|---:|---:|---|
| Get started | `/createEvent` | 1 | 0 | 0 | 1 | 0.18 | <a href="create-event-splash.png"><img src="create-event-splash.png" width="200" alt="Landing page with three numbered steps and a Get started button"></a> |
| Event details | `step1` | 12 | 10 | 5 | 24 | 1.11 | <a href="step1-event-details.png"><img src="step1-event-details.png" width="140" alt="Long event details form with thirteen fields and nine event type cards"></a> |
| Time window | `step3` | 1 | 0 | 0 | 20 | 1.29 | <a href="step3-time-window.png"><img src="step3-time-window.png" width="200" alt="Week calendar with the event block on Wednesday 25 November"></a> |
| Choose providers | `step3` | 2 | 1 | 0 | 12 | 0.57 | <a href="step3-providers.png"><img src="step3-providers.png" width="200" alt="Day calendar beside three venue cards with Request to Book buttons"></a> |
| Location | `step4` | 3 | 1 | 1 | 5 | 1.05 | <a href="step4-location.png"><img src="step4-location.png" width="200" alt="Address search box above a map, with Next disabled"></a> |
| Ticket price | `step5` | 1 | 0 | 0 | 12 | 0.16 | <a href="step5-ticket-price.png"><img src="step5-ticket-price.png" width="200" alt="Ticket pricing, seating and access options with defaults filled in"></a> |
| Stand out | `step6` | 1 | 0 | 0 | 2 | 0.17 | <a href="step6-stand-out.png"><img src="step6-stand-out.png" width="200" alt="A page with a heading, a paragraph and a Next button and no form"></a> |
| Amenities | `step7` | 3 | 2 | 0 | 15 | 0.29 | <a href="step7-amenities.png"><img src="step7-amenities.png" width="200" alt="Eleven amenity and perk cards"></a> |
| Media | `step8` | 3 | 1 | 0 | 4 | 0.37 | <a href="step8-media.png"><img src="step8-media.png" width="200" alt="Upload drop zone with a Browse files button"></a> |
| Review and publish | `review` | 2 | 0 | 0 | 2 | 0.25 | <a href="review-and-publish.png"><img src="review-and-publish.png" width="200" alt="Review page showing event basics as not provided, beside the Publish listing button"></a> |

**The three screens with the most friction**, ranked by clicks, then questions, then visible controls:

1. Event details: 12 of the 29 clicks, 10 of the 15 questions and 24 controls.
2. Amenities: 3 clicks, 2 questions and 15 controls.
3. Location: 3 clicks, 1 question and 5 controls.

Counting the two `step3` stages as one screen gives 3 clicks and 1 question across 32 controls, which would take third place from Location. The time window is the slowest single stage at a median of 1.29 seconds.

## Defects seen on this path

None blocked the path, so every run took the route a real organizer could take.

**The site navbar covers the wizard's own header.** `frontend/src/NavBar.jsx:120` is sticky at z-index 50, and the wizard's fixed headers sit below it (`frontend/src/ListingStep1.jsx:247`, `ListingStep3.jsx:310`, `ListingStep4.jsx:123`, `ListingStep5.jsx:159`, `ListingStep6.jsx:37`, `ListingStep8.jsx:116`, `CreateEventPage.jsx:104`). A mouse click at the centre of "Save & exit" lands on the navbar on routes `step1`, `step3`, `step4`, `step5`, `step6` and `step8`. The same is true of "Booking Summary" on all of those except `step1`, and of "Exit" on the Get started page. These controls are left out of the visible counts. The click count is unaffected because the path never uses them.

**The review page shows entered details as missing.** It reads from `eventDetails`, which by then holds only the location (`frontend/src/ListingReview.jsx:159`), and its fallback to the step 1 data runs only when that value is not an object (`:184`), which it always is. Title, date, category and capacity therefore read "Pending" or "Not provided" (`:319` to `:331`). The published event row has the right values, so the counts are unaffected, but an organizer cannot check their details before publishing.

**Pages keep the previous page's scroll position.** Only `frontend/src/ListingStep7.jsx:50` resets it. The time window opens 702 pixels down with its heading out of view, and the provider stage opens 457 pixels down. Playwright scrolls by itself, so the scrolling a person would need is missing from these numbers.

**The venue request sends 1 attendee.** `frontend/src/components/booking/ProviderCard.jsx:122` hardcodes `attendee_count: 1`. The stored request says 1 while the event says 250.

**"Back to pricing (Step 6)" goes to the wrong page.** `frontend/src/ListingReview.jsx:463` navigates to route `step6`, the page with no form. Pricing is route `step5`.

**The step numbering repeats.** The time window says "Step 2 of 8" (`frontend/src/ListingStep3.jsx:350`), and four screens later the stand-out page says "Step 2" (`frontend/src/ListingStep6.jsx:57`).

## How it was run

**The data.** The app ran on a copy of `backend/main/db.sqlite3`, restored from one snapshot and followed by a backend restart before every run. Uploads went to a scratch folder, and Redis was replaced by in-memory equivalents. The real database's sha256 was `a7ff87b5cf2bc8841b2eac6870b7edb034da1e532b6a7306242894bfb1e2100e` before and after.

**The browser.** Headless Chromium at 1440 by 900 in the Johannesburg time zone, logged in as `e2e-organizer` through the real `/login` form. Every run opened a fresh browser, logged in, loaded `/createEvent` and paused 1 second. One unmeasured pass beforehand filled the dev server's cache.

**The outside world.** Geocoding and map tiles were answered with fixed responses, geolocation was denied, and every other outside request (fonts, stock photos, placeholder images) was stubbed. No address left the machine. The purple blocks in the screenshots are those stubbed images.

**The path.** It follows [the recorded event-creation flow](../../../../../goal-setting/learning/projects/attica/event-creation/flow-map.md): event on 2026-11-25 from 18:00 to 22:00, one Request to Book for Rise Rooftop in Sandton, the address "Sandton", default pricing, two amenities and one image. Each run counted as published only when the publish response was 200 and both the draft row and the event row read `published` in the database copy.

**To repeat it**, with ports 8000 and 5173 free:

```bash
cd /home/molef/Work/attica
/home/molef/lobola/bin/python artifacts/results/how-much-friction-event-creation-has/run-measurement.py --scratch /tmp/attica-friction-measure
```

Results go to `baseline.json` in the scratch folder. Adding `--save` overwrites the [saved baseline](baseline.json). The driving code is `frontend/tests/e2e/measure-create-event.spec.ts`, which skips itself unless this script launches it.

## What these numbers cannot tell you

**How long a person takes.** There is no reading, typing, deciding or recovering from a mistake in 5.45 seconds.

**Small differences in seconds.** A second set of five runs from an empty folder gave a median of 5.61 seconds with a 1.07 second range. Clicks, questions and screens came out identical. Treat a change under about 1 second as noise.

**Whether the event is really booked.** The venue request stays `pending` at publish, because approving it is the provider's half of the flow and was not run.

**Anything off this path.** There is one organizer, one venue and no validation errors, back-tracking, artists, vendors, seating chart or custom pricing.

**Production speed.** The app ran on the Vite dev server, Daphne and SQLite on one machine, on a desktop viewport, with no real network calls for maps or images.

**How this behaves after 2026-11-26.** Bookable slots in the dev database end that day. A later repeat needs `--event-date` set inside whatever slots then exist.

## Where this came from

**Held since 2026-11-22.** The baseline for board row F-7, and the "before" side of the comparison with the calendar redesign. `baseline.json` holds all five runs, the per-screen breakdown and every control's name.

All ten screenshots were checked, and none shows a real email address, phone number or secret. Each one was taken in a separate pass after the five timed runs, so taking them added nothing to the seconds. The time window image cuts off the lower edge of its "Find Available Providers" button.
