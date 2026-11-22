# Six context corrections

Back to [how the whole event moves](README.md). The owner approved these six on 2026-11-22 at 18:43,
and all six are applied to the context pages. Line numbers are those of the page before the edit.

## 1. Where publish settles bookings

**Page.** [Booking](../../../context/world/booking.md), lines 47 and 120.

**Old text.** "`finalize_draft_bookings` at `backend/main/scheduling/services.py:1814`"

**New text.** "`finalize_draft_bookings` at `backend/main/scheduling/services.py:1839`"

**Proof.** `grep -n "def finalize_draft_bookings" backend/main/scheduling/services.py` prints line 1839
at commit `e86185c`.

**What a reader gets wrong today.** They open line 1814 and read a different function.

## 2. The chat booking

**Page.** [Booking](../../../context/world/booking.md), line 91.

**Old text.** "`chat.Booking` | vestigial | One lazy import inside a function at `events/views.py:133`"

**New text.** "`chat.Booking` | retired, screens still use it | 0 rows.
`frontend/src/components/booking/BookingModal.jsx:98` posts to it,
`frontend/src/EventOrganizerDashboard.jsx:253` and `frontend/src/MyEventsPage.jsx:409` read it, and
`events/views.py:133` reads it for the event manifest"

**Proof.** The cited lines, and a run on a database copy: `GET /api/chat/bookings/?role=organizer`
returned 200 and `POST /api/chat/bookings/` reached validation with 400.

**What a reader gets wrong today.** They treat the table as safe to remove while screens still call it.

## 3. The vendor booking

**Page.** [Booking](../../../context/world/booking.md), line 88.

**Old text.** "`vendors.Booking` | vestigial | Referenced only by
`vendors/management/commands/load_bookings.py` and `events/admin.py`"

**New text.** "`vendors.Booking` | retired, API still live | 5 rows. Its REST API at
`vendors/api_urls.py:21`, the Django admin, `vendors/management/commands/load_bookings.py` and one
fixture use it. No frontend code calls it."

**Proof.** [What still uses the vendor booking](../what-still-uses-the-vendor-booking/README.md), and
the owner's answer to board question 9.

**What a reader gets wrong today.** They miss a live API that returns all 5 rows.

## 4. Where a request is created

**Page.** [Booking request](../../../context/world/booking-request.md), line 121.

**Old text.** "Read `backend/main/scheduling/services.py:386`"

**New text.** "Read `backend/main/scheduling/services.py:422`"

**Proof.** `grep -n "def create_request" backend/main/scheduling/services.py` prints line 422 at commit
`e86185c`.

**What a reader gets wrong today.** They open line 386 and read a different function.

## 5. When a request expires

**Page.** [Booking request](../../../context/world/booking-request.md), lines 51 to 54.

**Old text.** "It can expire on its own."

**New text.** "It expires only when someone runs a command, and only while `pending`." The paragraph
beneath it now says that nothing runs the command on a schedule and that a `counter_proposed` request
never expires.

**Proof.** Rows "pending → expired" and "counter_proposed → expired" in
[every state change with its result](transitions.md), and
`backend/main/scheduling/services.py:2661`.

**What a reader gets wrong today.** They assume an unanswered request clears itself, so its slot and
status can be trusted after 48 hours.

## 6. The ticket limit per buyer

**Page.** [Ticket](../../../context/world/ticket.md), lines 92, 93 and 105.

**Old text.** "Nothing in the `Ticket` model enforces it; whether anything else does was not checked."

**New text.** "`Event.max_tickets_per_buyer` defaults to 10, and the main checkout at commit `e86185c`
does not enforce it: the ticket API accepted 11 tickets on an event with a limit of 10. Row F-9's fix
on the `loop/bugs` branch adds the check."

**Proof.** Row "none → reserved over the buyer limit" in [every state change with its result](transitions.md).

**What a reader gets wrong today.** They treat the limit as protection a buyer cannot get past.

## What followed from these

The booking page's heading, admin paragraph and sources now match corrections 2 and 3, and
[the context index](../../../context/00-INDEX.md) marks the question about the four other booking
tables as settled.
