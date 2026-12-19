# How do the main flows work, drawn as blueprints?

Eleven figures show how one booking and one ticket move through Attica: the whole system, the inside of scheduling, a deposit and its failures, creating and publishing an event, reserving a ticket, sending a chat message, and four of those flows beside the real screens. Each figure follows one flow, numbers its steps in order, and puts a plain verb on every arrow.

![The whole system for one booking and one ticket](1-whole-system-for-one-booking-and-one-ticket.png)

| File | What it shows |
|---|---|
| `1-whole-system-for-one-booking-and-one-ticket.png` | Nine steps from a provider approving a request to a chat message, through the gateway, the services, the tables, the outbox worker (started by hand) and Redis |
| `2-inside-scheduling-request-to-booking.png` | A zoom into the Scheduling box: requests, checkout and bookings, the table each one writes, and the slot row underneath that stops two bookings of one provider at one time |
| `3-paying-a-deposit-and-the-four-ways-it-fails.png` | The happy path of a deposit in four steps, and four failures: a declined card, a lapsed hold, holding the time again, and the expiry command nobody starts |
| `4-creating-and-publishing-an-event.png` | Nine steps from autosaving a draft to the notifications that publishing triggers |
| `5-reserving-a-ticket.png` | Seven steps, with a zoom into the ticket transaction and what the ticket code does not do (take payment, count seats, expire a reservation) |
| `6-sending-a-chat-message.png` | Five steps, with the socket's opening checks and two failure paths when the live push does not arrive |
| `7-screens-beside-the-system-reserve-a-ticket.png` | The buyer's event page and the organizer's panel, with four numbered rings tied to cards naming the file and line |
| `8-screens-beside-the-system-create-from-the-calendar.png` | The clicked hour, the review and the published panel beside what each click does on the server |
| `9-screens-beside-the-system-declined-deposit.png` | The checkout sheet after the 0002 test card is declined |
| `10-screens-beside-the-system-live-chat-message.png` | Two logged-in people: the organizer sends, the provider's open page receives it without a refresh |
| `11-what-is-still-wrong-around-event-creation.png` | Figure 4's flow with 19 markers for the 18 problems the code still shows (4 front-end, 9 back-end, 5 architecture and operations; one marker repeats because the workers and hold expiry share a problem), each listed with its file and line, plus the 12 fixed since August |
| `which-kinds-of-diagram-we-have-and-lack.png` | The diagram kinds we have drawn, the ones older than the code, and the ones not drawn yet |
| `svg/` | Figures 1 to 6 as vector files |
| `screens/` | The three screenshots captured for figures 9 and 10 |
| `source/` | The drawing scripts and the browser capture scripts that made everything above |

**How these were made**

Figures 1 to 6 are drawn by `source/blueprint.py` from facts read in the code on 2026-12-19: the publish handler at `backend/main/events/views.py:699`, the ticket serializer at `backend/main/tickets/serializers.py:55`, the chat view at `backend/main/chat/views.py:141` and the consumer at `backend/main/chat/consumers.py:55`. The drawing style comes from reading three of Uber's engineering posts: one flow per figure, numbered circles on the arrows, colour by role, a small parent box opening into a grey zoom panel, and a rule written beside the diagram. Figures 1 to 3 were drawn twice because the first set was lost when a scratch folder cleared, so they differ in detail from the first versions shown in conversation.

Figures 7 and 8 reuse screenshots already filed in [the ticket reservation results](../can-a-buyer-reserve-a-ticket/README.md) and [the calendar creation results](../can-an-organizer-create-an-event-from-the-calendar/README.md). Figures 9 and 10 use new screenshots. They were captured by `source/capture/deposit.spec.ts` and `source/capture/chat.spec.ts` against the test app on a private copy of the database (`python3 -I scripts/try_app.py`), so the committed `db.sqlite3` was not read for writing. Both captures passed: the deposit test saw a 402 answer, and the chat test saw the message appear on the second screen.

To redraw a figure, run `python3 fig5.py` then `node shoot.js fig5` from `source/`, or `python3 figs8to10.py` then `node shoot_html.js fig9` for the screens figures. Figure 5 and Figure 9 were rebuilt this way from the filed copy and came out the same size as the originals.

**How Figure 11 was checked**

A background agent read the code for 31 problems collected from the August defect list, the general backlog and the environment notes, and reported each as present, fixed or cannot tell with a file and line. I re-read six of its verdicts myself (dashboard date field, required-field check on republish, draft delete, the two HTTP clients, venue search filter, the locked live event) and all six held. The other verdicts are the agent's reading and were not re-read.

**What this does not show yet**

- Figure 11 is a compiled list, not proof that nothing else is wrong. Fourteen problems named in the two event-creation plans were not checked in code and appear only as text at its foot.
- B9 (28 of 34 venues have no booking profile) is a count from an earlier walk and was not recounted, so its marker is hollow.

- Each figure shows one flow only. Search, the provider picker, availability setup, cancelling, rescheduling and reviews are not drawn.
- The "started by hand" boxes come from the environment notes and the launcher script. They were not re-tested as separate processes.
- The Ticketmaster comparison in figure 5 comes from design write-ups and Ticketmaster's own queue page, not from its engineering documents.
- The hold-again state in figure 9 is described on its card but not shown, because it needs a hold to run out (30 minutes).
- In figure 10 the organizer's own screen also shows "e2e-organizer is typing...". The page is meant to hide your own typing. The cause is not confirmed and it may come from how the capture logged in.

**Where the ideas came from**

[Uber's domain-oriented microservice post](https://www.uber.com/blog/microservice-architecture/) and [Uber's fulfillment platform post](https://www.uber.com/blog/ubers-fulfillment-platform-ground-up-re-architecture/) gave the drawing method. The ticket, outbox and gateway comparisons came from [a hotel booking write-up](https://newsletter.systemdesign.one/p/airbnb-system-design), [Ticketmaster's queue page](https://business.ticketmaster.com/smart-queue/), [DoorDash's workflow post](https://careersatdoordash.com/blog/building-reliable-workflows-cadence-as-a-fallback-for-event-driven-processing/), [Netflix's Zuul notes](https://github.com/Netflix/zuul/wiki/How-it-Works%E3%80%82) and [a summary of Meta's TAO](https://engineeringatscale.substack.com/p/tao-metas-scalable-architecture-powering). Your own textbook chapter on [Ticket Master](http://127.0.0.1:8765/system-design/grokking-the-system-design-interview.pdf#page=12) describes the same two missing pieces as figure 5: a reservation that expires and a queue of waiting buyers.
