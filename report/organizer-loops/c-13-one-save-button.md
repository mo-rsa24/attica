# C-13: One Save button

Back to the [organizer loops board](board.md).

The profile and booking-rules cards each had a save button, and a new provider had to press them in
order. The header now has one "Save changes" button, which finishes the
[wide-screen design](../../artifacts/notes/the-design-system/availability-wide/README.md).

## Outcomes

- [x] 💻 code ran: one button saves both · an existing provider: profile 200 and rules 200, both still there after a reload; a new provider: both 201 from one press `verified`
- [x] 💻 code ran: a blank name sends nothing · "Add a display name before saving." `verified`
- [x] 💻 code ran: a partial failure is reported and a retry creates nothing twice · rules forced to fail, then the retry sent a profile update and one rules create `verified`
- [x] 💻 code ran: a renewed sign-in token keeps unsaved typing · the token was renewed from inside the page and the typed city stayed `verified`
- [x] 💻 code ran: a set-up provider's page fits a 1440 by 900 window with no scroll `verified`

<a href="../../artifacts/results/does-one-save-keep-both/saved-ready-1440.png"><img src="../../artifacts/results/does-one-save-keep-both/saved-ready-1440.png" width="200" alt="The finished availability page with one Save button"></a>

[All the pictures](../../artifacts/results/does-one-save-keep-both/README.md).

## What the button does not save

Weekly windows and blackouts save as they are added or removed, through their own buttons.
