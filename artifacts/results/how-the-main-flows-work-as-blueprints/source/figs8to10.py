from screens import *
R = "/home/molef/Work/attica/artifacts/results/can-an-organizer-create-an-event-from-the-calendar/"
C = "../screens/"
# ---- Figure 8
S = 0.36; w = 461
parts = [
  screen(30, 112, w, R + "desktop-popover.png", "1. The clicked hour and four questions", [("ring", 823, 722, 93, 44), ("badge", 1, 985, 744)], S),
  screen(520, 112, w, R + "desktop-review.png", "2. The review, before publishing", [("ring", 1148, 268, 116, 44), ("badge", 2, 1206, 212), ("ring", 757, 198, 190, 56), ("badge", 4, 1010, 226)], S),
  screen(1010, 112, w, R + "desktop-published.png", "3. The same panel, after publishing", [("ring", 753, 160, 515, 92), ("badge", 3, 1150, 132)], S),
]
cw, ch, cy = 352, 292, 450
parts += [
  card(30, cy, cw, ch, 1, "Continue", k("WHAT THE SYSTEM DOES", "The four answers are kept on the server as a draft, an EventDraft row, not in the browser. Nothing is public yet, and Save for later leaves it a draft.") + k("WHERE", "<code>events/views.py:328</code> (EventDraftViewSet)")),
  card(402, cy, cw, ch, 2, "Publish now", k("WHAT THE SYSTEM DOES", "One request, POST event-drafts/&lt;id&gt;/publish/. In one transaction the draft becomes published, the Event row is made, and the held bookings are finalized. All three happen or none do.") + k("WHERE", "<code>events/views.py:699</code> then <code>scheduling/services.py:1922</code>") + k("HOW IT FAILS", "Only the draft's own organizer may publish (403). A draft that is not ready is refused first, and nothing changes.")),
  card(774, cy, cw, ch, 3, "Your event is live", k("WHAT THE SYSTEM DOES", "The green box and the green calendar block read the new Event row. The reply also carries the new event's id and a summary of which bookings were made and which were skipped.") + k("WHERE", "<code>events/views.py:731</code> to <code>:740</code>") + k("NEXT", "Open guest page is where Figure 7 starts.")),
  card(1146, cy, 330, ch, 4, "R 150, up to 10 each", k("WHAT THE SYSTEM DOES", "This line is where Figure 7's limit of 10 is set. It is stored on the event as max_tickets_per_buyer (10 when nothing else is chosen), then checked under a lock at every reservation.") + k("WHERE", "<code>events/views.py:553</code>, read at <code>tickets/serializers.py:55</code>") + k("CHANGE IT", "Change edits the draft before publishing."), "d"),
]
page(1500, 795, "Figure 8: Creating an event from the calendar, the screens beside the system",
     "Real screens from the browser run for row O-3. Each number on a screen matches the card below it.", parts,
     "the screens only ask and show. The draft, the publish and the ticket limit all live on the server.", 756, "fig8")
# ---- Figure 9
S = 0.62; w = 794
parts = [screen(30, 112, w, C + "checkout-sheet-after-a-declined-card.png", "The checkout sheet after a declined card (test card ending 0002)",
   [("ring", 728, 165, 528, 46), ("badge", 1, 1236, 140), ("ring", 748, 236, 95, 80), ("badge", 2, 796, 352),
    ("ring", 740, 812, 505, 162), ("badge", 3, 712, 900), ("ring", 749, 985, 217, 44), ("badge", 4, 995, 1007)], S)]
x, cw, ch = 870, 610, 168
parts += [
  card(x, 112, cw, ch, 1, "Your card was declined. Try another card.", k("WHAT THE SYSTEM DOES", "The server answered with a 402 and a decline code, card_declined for a last four of 0002, insufficient_funds for 9995. The page shows the server's own words.") + k("WHERE", "<code>scheduling/services.py:1581</code>, answered at <code>scheduling/views.py:95</code>")),
  card(x, 290, cw, ch, 2, "Checkout hold active, 30:00", k("WHAT THE SYSTEM DOES", "A decline changes nothing about the hold. The same slot stays held, the timer keeps running and the provider is told nothing.") + k("HOW IT FAILS", "If the 30 minutes run out, paying says the session expired and records no try. The sheet then offers Hold this time again, which asks for the same slot."), ""),
  card(x, 468, cw, ch, 3, "Last 4 empty, month and year kept", k("WHAT THE SYSTEM DOES", "The page clears only the card number, so the organizer retypes one field and not four.") + k("WHERE", "<code>frontend/src/components/booking/MockCheckoutSheet.jsx:157</code>")),
  card(x, 646, cw, ch, 4, "Mark mock deposit paid", k("WHAT THE SYSTEM DOES", "Every try, declined or accepted, is stored as a DepositAttempt row with its status, decline code, card brand, last four and time. A second try with 4242 is accepted, and the sheet then reads Payment tries so far: 2.") + k("WHERE", "<code>scheduling/models.py:300</code>"), "d"),
]
page(1500, 880, "Figure 9: Paying a deposit that gets declined, the screen beside the system",
     "A real screen from the test app, captured after the browser test made the 0002 card fail. Each number matches the card beside it.", parts,
     "no real payment gateway is used and no card number or CVV is stored. Only the last four digits and the brand are kept.", 850, "fig9")
# ---- Figure 10
S = 0.55; w = 704
parts = [
  screen(30, 112, w, C + "chat-organizer-after-sending.png", "The organizer's screen", [("ring", 1160, 740, 96, 48), ("badge", 1, 1208, 700), ("ring", 804, 624, 95, 32), ("badge", 3, 945, 641)], S),
  screen(770, 112, w, C + "chat-provider-receiving-live.png", "The provider's screen, with no refresh", [("ring", 576, 590, 470, 73), ("badge", 2, 1090, 626), ("ring", 576, 675, 205, 38), ("badge", 4, 822, 694)], S),
]
cw, ch, cy = 352, 272, 580
parts += [
  card(30, cy, cw, ch, 1, "Send", k("WHAT THE SYSTEM DOES", "The page saves the message first: POST /api/chat/rooms/&lt;id&gt;/messages/ writes the Message row and stamps it delivered. Only then does the server tell the room's group on Redis.") + k("WHERE", "<code>chat/views.py:141</code>, broadcast at <code>:155</code>")),
  card(402, cy, cw, ch, 2, "The message appears", k("WHAT THE SYSTEM DOES", "The provider's page opened a socket when the room opened, using the sign-in token in the address. The pushed message is added once, matched by its id.") + k("WHERE", "<code>DirectMessagePage.jsx:207</code> and <code>chat/consumers.py:55</code>") + k("HOW IT FAILS", "With Redis down the page shows a warning and re-reads the history every 8 seconds.")),
  card(774, cy, cw, ch, 3, "Read", k("WHAT THE SYSTEM DOES", "When the message arrived in a visible tab, the provider's page reported it as read. The server stamps read_at and tells the room, so the sender's bubble says Read.") + k("WHERE", "<code>DirectMessagePage.jsx:152</code> (markAsRead), <code>chat/consumers.py:113</code>")),
  card(1146, cy, 330, ch, 4, "is typing...", k("WHAT THE SYSTEM DOES", "Typing travels over the socket only and is never saved. The page hides it when the name is its own (<code>DirectMessagePage.jsx:220</code>).") + k("SEEN IN THIS CAPTURE", "The organizer's own screen also showed e2e-organizer is typing. The cause is not confirmed."), "f"),
]
page(1500, 905, "Figure 10: One chat message arriving live, the screens beside the system",
     "Two real screens from the test app: the organizer sends, the provider's open page receives it. Each number matches the card below it.", parts,
     "the database is written before the push, so a lost push loses a live update and never the message.", 866, "fig10")
