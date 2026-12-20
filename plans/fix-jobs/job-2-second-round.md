# Job 2, second round: refuse at request time only for a confirmed booking

Same folder, claims and Python as before (`/home/molef/lobola/bin/python`, from `backend/main`; the
system `python3` has no Django). Do not read anything outside this folder. Keep F-49, F-52 and their
tests exactly as they are.

**What is wrong.** Your F-48 change in `create_request` refuses a request when slot capacity is used up
by anything, including another organizer's 30 minute checkout HOLD. Two existing tests in
`test_capacity_counts_bookings.py` show that is not intended: `test_a_second_organizer_cannot_hold_a_full_slot`
and `test_letting_go_frees_the_slot_for_the_next_organizer` create a second organizer's request while
the first organizer holds the slot and expect it to be accepted (201); only the second organizer's HOLD
is refused (409). A hold can lapse, so the provider is not yet "booked". The owner's rule is about a
provider who is booked.

**Do this.**
1. Change the F-48 check so it refuses only when CONFIRMED bookings (the `Booking` rows with status
   confirmed) overlapping the window have used up the resource's capacity. An active hold or a pending
   request from another organizer must not refuse. Keep the message "This provider is already booked for
   that time." and the 409.
2. Do not edit `test_capacity_counts_bookings.py`; both tests must pass unchanged.
3. Keep your four F-48 tests and fix any whose set-up assumed holds count. Add one: a resource held (not
   confirmed) by another organizer still accepts a new request, and a resource of capacity 2 with one
   confirmed booking accepts a request, but with two confirmed bookings refuses.

Show the new hold test failing before the change and passing after. Finish with
`manage.py test scheduling`; name any test that cannot run in your sandbox.
