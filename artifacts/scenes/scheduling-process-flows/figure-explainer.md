# Scheduling process flows: what these pictures mean

The plain-English reading of the scheduling map's figures: what each one shows, which table and
which line of code is behind every box, and what the set adds up to.

14 figures explained · 0 stuck

## Table of contents

- [Where this sits](#where-this-sits)
- [The cast](#the-cast)
- [The pictures, in order](#the-pictures-in-order)
  - [Figure 1: A slot's spare capacity is the whole hold](#figure-1-a-slots-spare-capacity-is-the-whole-hold)
  - [Figure 2: Seven states, and the provider owns five of them](#figure-2-seven-states-and-the-provider-owns-five-of-them)
  - [Figure 3: Two doors in, one line through](#figure-3-two-doors-in-one-line-through)
  - [Figure 4: Three exits, and one state nothing can reach](#figure-4-three-exits-and-one-state-nothing-can-reach)
  - [Figure 5: Every event is written and none is sent](#figure-5-every-event-is-written-and-none-is-sent)
  - [Figure 6: One booking, two reviews, one each way](#figure-6-one-booking-two-reviews-one-each-way)
  - [The same cast, drawn as one booking's journey](#the-same-cast-drawn-as-one-bookings-journey)
  - [Figure 7: Steps 1 to 3, the search that reserves](#figure-7-steps-1-to-3-the-search-that-reserves)
  - [Figure 8: Steps 4 to 6, the ask crosses to the provider](#figure-8-steps-4-to-6-the-ask-crosses-to-the-provider)
  - [Figure 9: Steps 7 to 10, the only stretch with no timer in it](#figure-9-steps-7-to-10-the-only-stretch-with-no-timer-in-it)
  - [Figure 10: Steps 11 to 13, three ways off the line](#figure-10-steps-11-to-13-three-ways-off-the-line)
  - [Figure 11: Steps 14 to 16, the steps that never start](#figure-11-steps-14-to-16-the-steps-that-never-start)
  - [Figure 12: Steps 17 and 18, the last two clicks](#figure-12-steps-17-and-18-the-last-two-clicks)
  - [Figure 13: The whole journey, and where it stops](#figure-13-the-whole-journey-and-where-it-stops)
  - [Figure 14: The whole machine, and the half that never moves](#figure-14-the-whole-machine-and-the-half-that-never-moves)
- [How the figures connect](#how-the-figures-connect)
- [Where this touches the repo](#where-this-touches-the-repo)
- [Still open](#still-open)

## Where this sits

**What these pictures are of**

Attica's scheduling app: how time is held on a provider, how an organizer asks for a booking, how
the booking itself moves from held to completed, what happens when it changes, what the system
tries to tell the outside world, and how the two sides review each other.

**Where the prompts live**

The image prompts, the art direction and the render statuses are in
[the scheduling map](artifacts/scenes/scheduling-process-flows/diagram-prompts.md). This file never
repeats a prompt; it reads the pictures the prompts produced.

**What they were read off**

[The scheduling models](backend/main/scheduling/models.py), read on 2026-08-28. Every state name in
every picture is spelled the way the model spells it, and every `file:line` below points into that
file.

**Which piece of work opened it**

[The scheduling process flows walk](plans/.walk/scheduling-process-flows.md), layer 1. This is a
walk, not a plan scope, so the figures record what the system is rather than what someone will build.

## The cast

The shapes recur across every figure, and they mean the same thing each time.

| Drawn as | It is | Owned by |
|---|---|---|
| Cartoon person, teal top, laptop | the organizer, who runs the event and starts every ask | [Organizer](context/world/organizer.md) |
| Cartoon person, orange top, phone, with a microphone, tray and building beside them | the provider, drawn as one role because the code has one table for all three types | [Marketplace resource](context/world/marketplace-resource.md) |
| One slate-blue cylinder, three discs | the single SQLite database. Exactly one per picture, always | [Overview § Execution model](environment/overview.md#execution-model) |
| Small flat card with a monospace title | one database table | [Dictionary](context/data/02-dictionary.md) |
| Small white badge, lowercase monospace | one value of a status field, spelled as the code spells it | the model line quoted in each figure |
| Small card with a clock face and a command name | a Django management command that would drive a transition | [Overview § Execution model](environment/overview.md#execution-model) |
| Dark-red plug with a loose cord on a card's corner | nothing starts that command | [Overview § Known gaps](environment/overview.md#known-gaps--non-obvious-constraints) |
| Globe with two server boxes | whoever is on the far end of a [webhook](../../../../../Obsidian/Information%20Technology/System%20Design/Messaging/Webhook.md#where-to-learn-this)<sub>[▶1](https://www.youtube.com/watch?v=-4Lid7tBr6Y&t=320s "Hussein Nasser, Webhooks Tutorial with Discord and Vanilla Javascript (fetch api), Example, 5:20 to 15:06, Sends messages to a Discord channel through its we..."), [▶2](https://www.youtube.com/watch?v=x_jjhcDrISk&t=90s "ByteByteGo, Top 3 Things You Should Know About Webhooks!, How webhooks work, 1:30 to 2:00, The mechanism, straight after the chapter on polling and long poll..."), [◆](../../../../../goal-setting/learning/system-design/foundations/plans/20-providers-webhook-and-one-key.md "The providers, the webhook, and one key, system-design/foundations, plan 20. The fake payment provider calls back to the corner shop's payment service by web...")</sub> URL | [Figure 5](#figure-5-every-event-is-written-and-none-is-sent) |

**The colors carry the argument, so they are worth knowing before the first picture.** Blue is a
transition a person pushes, and everything blue in this set works today. Amber is a write into the
database. Muted red cut by a cross is a transition only a background job can push, where the code
exists and nothing runs it. Flat grey with no arrow at all is a state no code anywhere writes.

## The pictures, in order

### Figure 1: A slot's spare capacity is the whole hold

Navigation: 📋 [TOC](#table-of-contents) | [Figure 2](#figure-2-seven-states-and-the-provider-owns-five-of-them) ➡️

[built] · Explains: `diagrams/scheduling-flows-subject-01-holding-time-on-a-slot.png`, rendered 2026-08-28 · Read off `backend/main/scheduling/models.py` on 2026-08-28

<a href="diagrams/scheduling-flows-subject-01-holding-time-on-a-slot.png"><img src="diagrams/scheduling-flows-subject-01-holding-time-on-a-slot.png" width="800"
   alt="A slot's three capacity counters, a checkout session holding one of them for 30 minutes, and the expiry arrow cut in red"></a>

*Look at the three numbers on the slot card. Holding time changes `capacity_reserved` and nothing else.*

**What you are looking at**

An organizer picks a slot, and the system opens a checkout session against it. The slot card shows
the whole mechanism: three counters, where `capacity_reserved` has gone up by one and
`capacity_remaining` has gone down by one. On the right are the three states that session can end
in, and the arrow into `expired` is cut, because the only thing that could set it is a job nobody
runs.

**The components**

| In the picture | In the code | Read more |
|---|---|---|
| `AvailabilitySlot` with three counters | `backend/main/scheduling/models.py:206` | [Dictionary § the capacity counters](context/data/02-dictionary.md#capacity_total-capacity_reserved) |
| `CheckoutSession`, `hold_minutes 30` | `backend/main/scheduling/models.py:254`, status at `:271` | [Availability](context/world/availability.md) |
| `expire_checkout_holds` job card | a management command in `scheduling/management/commands/` | [Overview § Execution model](environment/overview.md#execution-model) |

**The flows**

The organizer pushes blue into the slot, and the session that opens writes amber back into
`capacity_reserved`: that write is the hold. From `active`, two blue arrows leave, one to
`finalized` when the booking is made and one to `released` when the organizer backs out. The third
arrow, from `expire_checkout_holds` up to `expired`, is red and cut, so a session that is simply
abandoned stays `active` and its reserved capacity is never returned.

**What it teaches**

A hold is a counter, not a lock. Because no timer runs, an abandoned checkout holds a provider's
capacity indefinitely, and the only ways back are a person finalizing, a person releasing, or
someone running the command by hand.

**What it does not show**

How slots come to exist at all. They are generated by `materialize_availability_slots` from rules
and exceptions, which is [the recipe for making a provider bookable](runbook/preparing-the-data/preparing-artist-availability.md#1-make-an-artist-bookable-from-scratch).

**Read next**

[Figure 2](#figure-2-seven-states-and-the-provider-owns-five-of-them) for the other way a booking
starts, and [the availability entry](context/world/availability.md) for what a slot means to a
provider.

### Figure 2: Seven states, and the provider owns five of them

Navigation: ⬅️ [Figure 1](#figure-1-a-slots-spare-capacity-is-the-whole-hold) | 📋 [TOC](#table-of-contents) | [Figure 3](#figure-3-two-doors-in-one-line-through) ➡️

[built] · Explains: `diagrams/scheduling-flows-subject-02-asking-and-being-answered.png`, rendered 2026-08-28 · Read off `backend/main/scheduling/models.py` on 2026-08-28

<a href="diagrams/scheduling-flows-subject-02-asking-and-being-answered.png"><img src="diagrams/scheduling-flows-subject-02-asking-and-being-answered.png" width="800"
   alt="A booking request moving draft to pending, then out through approved, declined, counter_proposed or withdrawn, with expired reachable only by a cut red arrow"></a>

*Count the arrows leaving `pending`: four are blue and the fifth is cut.*

**What you are looking at**

The organizer writes a request and sends it, which is `draft` to `pending`. From there the provider
answers in one of three ways, the organizer can pull it back, and a counter-proposal loops the
request around to `pending` again. `expired` sits apart, reachable only by the red cut arrow rising
from `expire_pending_booking_requests`.

**The components**

| In the picture | In the code | Read more |
|---|---|---|
| `BookingRequest` and its seven states | `backend/main/scheduling/models.py:300`, status at `:338` | [Booking request](context/world/booking-request.md) |
| `counter_proposed` loop back to `pending` | the same status field | [Booking request](context/world/booking-request.md) |
| `expire_pending_booking_requests` job card | a management command in `scheduling/management/commands/` | [Overview § Execution model](environment/overview.md#execution-model) |

**The flows**

Blue from the organizer into `draft` and on to `pending`, which writes amber into the
`BookingRequest` table. Blue from the provider into `approved`, `declined` and `counter_proposed`,
and blue from the organizer into `withdrawn`. The one red cut arrow means an unanswered request
never times out on its own: it sits in `pending` until somebody acts.

**What it teaches**

Every way out of `pending` except one is a click by a named person. The system has a [timeout](../../../../../Obsidian/Information%20Technology/System%20Design/Reliability/Timeout.md#where-to-learn-this)<sub>[1](../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=146 "System design interview, chapter 9, Design a web crawler, Short timeout, A crawler gives each web server a maximal wait time and, when a host does not answer..."), [2](../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=362 "System design big archive, How to Debug a Slow API?, Set aggressive timeouts and retries on third-party calls such as Stripe or Google Maps, so one slow prov..."), [▶1](https://www.youtube.com/watch?v=2GAQVXGT_Zw&t=150s "Hussein Nasser, Frontend and Backends Timeouts, Connection Timeout, 2:30 to 5:00, The first of the timeouts a backend sets, before read, wait, usage and resp..."), [▶2](https://www.youtube.com/watch?v=SHkbPm1Wrno&t=3349s "Hello Interview, Networking Essentials for System Design Interviews, Timeouts, Backoff, and Retries, 55:49 to 1:00:15, Timeouts set on calls between services..."), [◆](../../../../../goal-setting/learning/system-design/foundations/plans/14-payment-notification-and-a-timeout.md "Payment, notification, and a timeout, system-design/foundations, plan 14. The order service calls payment with httpx and a 2-second timeout; a card ending 00...")</sub> in
code and no timeout in practice.

**What it does not show**

What the two sides say to each other while deciding. Negotiation happens in the chat room with
bids, which is [what a bid is](context/world/chat-room.md#what-a-bid-is).

**Read next**

[Figure 3](#figure-3-two-doors-in-one-line-through), where an approved request becomes a booking.

### Figure 3: Two doors in, one line through

Navigation: ⬅️ [Figure 2](#figure-2-seven-states-and-the-provider-owns-five-of-them) | 📋 [TOC](#table-of-contents) | [Figure 4](#figure-4-three-exits-and-one-state-nothing-can-reach) ➡️

[built] · Explains: `diagrams/scheduling-flows-subject-03-the-booking-itself.png`, rendered 2026-08-28 · Read off `backend/main/scheduling/models.py` on 2026-08-28

<a href="diagrams/scheduling-flows-subject-03-the-booking-itself.png"><img src="diagrams/scheduling-flows-subject-03-the-booking-itself.png" width="800"
   alt="Checkout session and booking request both arriving at hold, then one line through confirmed, in_progress and completed, with an empty job band"></a>

*The lower band is empty on purpose. Nothing on this line waits for a background job.*

**What you are looking at**

Two different starts, one shared line. A checkout session (instant booking) and a booking request
(the ask-first route) both land on `hold`, and from there the booking runs `confirmed`,
`in_progress`, `completed`. The `source` card records which door it came through.

**The components**

| In the picture | In the code | Read more |
|---|---|---|
| `Booking` and its four states | `backend/main/scheduling/models.py:396`, status at `:445` | [Booking](context/world/booking.md) |
| `source`: `instant`, `request`, `admin_override` | `backend/main/scheduling/models.py:446` | [Booking § What people get wrong](context/world/booking.md#what-people-get-wrong) |
| The two arriving tables | `:254` and `:300` | [Booking request](context/world/booking-request.md) |

**The flows**

Two blue arrows converge on `hold`, one amber arrow writes the row into the `Booking` table, and
three blue arrows carry it along the line, the first pushed by the organizer and the next by the
provider. The lower band carries a title and nothing else, which is the picture saying that no job
touches this stretch at all.

**What it teaches**

Instant booking and request-then-approve are not two systems. They are two doors into one state
machine, and `source` is the only record of which one was used.

**What it does not show**

What stops two organizers booking the same provider for the same window. That protection is a
unique constraint on the slot, covered in [the architecture decisions journey](/home/molef/goal-setting/learning/attica-architecture-decisions/).

**Read next**

[Figure 4](#figure-4-three-exits-and-one-state-nothing-can-reach), for what happens after
`confirmed` when plans change.

### Figure 4: Three exits, and one state nothing can reach

Navigation: ⬅️ [Figure 3](#figure-3-two-doors-in-one-line-through) | 📋 [TOC](#table-of-contents) | [Figure 5](#figure-5-every-event-is-written-and-none-is-sent) ➡️

[built] · Explains: `diagrams/scheduling-flows-subject-04-changing-or-ending-a-booking.png`, rendered 2026-08-28 · Read off `backend/main/scheduling/models.py` on 2026-08-28

<a href="diagrams/scheduling-flows-subject-04-changing-or-ending-a-booking.png"><img src="diagrams/scheduling-flows-subject-04-changing-or-ending-a-booking.png" width="800"
   alt="Confirmed branching to reschedule_pending, cancelled and disputed, beside a grey expired pill with no arrow touching it"></a>

*The grey pill on the right has no arrow into it from anywhere. That is the whole point of the frame.*

**What you are looking at**

A confirmed booking has three ways to change: it can go up for rescheduling, be cancelled, or be
disputed. Off to the right sits `expired`, grey, with the chip `no code writes this` under it and
not a single arrow reaching it.

**The components**

| In the picture | In the code | Read more |
|---|---|---|
| `reschedule_pending`, `cancelled`, `disputed` | `backend/main/scheduling/models.py:445` | [Booking](context/world/booking.md) |
| The grey `expired` pill | declared at `:445`, written nowhere in the app | [Overview § Known gaps](environment/overview.md#known-gaps--non-obvious-constraints) |

**The flows**

Three blue arrows out of `confirmed`, each pushed by a person, and one amber arrow writing the
change into the `Booking` table. Nothing points at `expired`, which is a stronger statement than the
cut red arrows elsewhere in the set: those mark code that exists and never runs, this marks code
that was never written.

**What it teaches**

`Booking.expired` is a state the model offers and the application never sets. Anything reading
booking status has to treat it as unreachable rather than rare.

**What it does not show**

What a dispute does next. No resolution path exists in the scheduling app today.

**Read next**

[Figure 5](#figure-5-every-event-is-written-and-none-is-sent), for what the system tries to tell
anyone outside when one of these changes lands.

### Figure 5: Every event is written and none is sent

Navigation: ⬅️ [Figure 4](#figure-4-three-exits-and-one-state-nothing-can-reach) | 📋 [TOC](#table-of-contents) | [Figure 6](#figure-6-one-booking-two-reviews-one-each-way) ➡️

[built] · Explains: `diagrams/scheduling-flows-subject-05-telling-the-outside-world.png`, rendered 2026-08-28 · Read off `backend/main/scheduling/models.py` on 2026-08-28

<a href="diagrams/scheduling-flows-subject-05-telling-the-outside-world.png"><img src="diagrams/scheduling-flows-subject-05-telling-the-outside-world.png" width="800"
   alt="One blue arrow writing an outbox row, then every arrow onward to processing, sent, failed, dead_letter and the outside world cut in red"></a>

*One unbroken arrow, then five cut ones. The globe on the right is never reached.*

**What you are looking at**

Every state change writes a row into `OutboxEvent`, and that write works: it is the one solid blue
arrow on the left. Everything after it is cut. `pending` never becomes `processing`, nothing is ever
`sent`, no retry ever lands in `dead_letter`, and the [webhook](../../../../../Obsidian/Information%20Technology/System%20Design/Messaging/Webhook.md#where-to-learn-this)<sub>[▶1](https://www.youtube.com/watch?v=-4Lid7tBr6Y&t=320s "Hussein Nasser, Webhooks Tutorial with Discord and Vanilla Javascript (fetch api), Example, 5:20 to 15:06, Sends messages to a Discord channel through its we..."), [▶2](https://www.youtube.com/watch?v=x_jjhcDrISk&t=90s "ByteByteGo, Top 3 Things You Should Know About Webhooks!, How webhooks work, 1:30 to 2:00, The mechanism, straight after the chapter on polling and long poll..."), [◆](../../../../../goal-setting/learning/system-design/foundations/plans/20-providers-webhook-and-one-key.md "The providers, the webhook, and one key, system-design/foundations, plan 20. The fake payment provider calls back to the corner shop's payment service by web...")</sub> target with its five-second timeout is
never called.

**The components**

| In the picture | In the code | Read more |
|---|---|---|
| `OutboxEvent` and its five states | `backend/main/scheduling/models.py:596`, status at `:608` | [Where the data comes from](context/data/01-where-it-comes-from.md) |
| `OutboxDeadLetter` | `backend/main/scheduling/models.py:630` | [Overview § Known gaps](environment/overview.md#known-gaps--non-obvious-constraints) |
| `WebhookTarget`, `timeout 5s` | `backend/main/scheduling/models.py:656` | [Scheduling webhook contract](docs/scheduling_webhook_contract.md) |
| `dispatch_scheduling_outbox`, `run_outbox_worker`, both unplugged | management commands in `scheduling/management/commands/` | [Overview § Execution model](environment/overview.md#execution-model) |

**The flows**

Blue writes the row. Then five red cut arrows in a chain, each one a transition whose code is
written, tested and sitting on disk, waiting for a process that nothing starts. Both cards in the
lower band carry the unplugged badge, and the chip beneath them says nothing runs these.

**What it teaches**

The system records everything it means to tell the outside world and tells it nothing. The backlog
is not lost, it is queued, which is why draining it by hand recovers it rather than replaying it.

**What it does not show**

How to actually get the queued notifications out. That is a real recipe:
[drain the outbox](runbook/running-the-web-app/bringing-the-stack-up.md#4-drain-the-outbox).

**Read next**

[Figure 6](#figure-6-one-booking-two-reviews-one-each-way), the last thing that happens to a booking.

### Figure 6: One booking, two reviews, one each way

Navigation: ⬅️ [Figure 5](#figure-5-every-event-is-written-and-none-is-sent) | 📋 [TOC](#table-of-contents) | [The same cast, drawn as one booking's journey](#the-same-cast-drawn-as-one-bookings-journey) ➡️

[built] · Explains: `diagrams/scheduling-flows-subject-06-judging-it-afterwards.png`, rendered 2026-08-28 · Read off `backend/main/scheduling/models.py` on 2026-08-28

<a href="diagrams/scheduling-flows-subject-06-judging-it-afterwards.png"><img src="diagrams/scheduling-flows-subject-06-judging-it-afterwards.png" width="800"
   alt="Only the completed pill feeds the two review cards, one each way, into a Review table chipped one per side"></a>

*Follow the arrows backwards from the Review table: every path starts at `completed` and nowhere else.*

**What you are looking at**

After a booking completes, each side can review the other. The upper card is the organizer's review
of the provider, the lower one is the provider's review of the organizer, and both write into a
single `Review` table carrying the chip `one per side`.

**The components**

| In the picture | In the code | Read more |
|---|---|---|
| `Review`, rating 1 to 5 | `backend/main/scheduling/models.py:737` | [Dictionary § `rating`](context/data/02-dictionary.md#rating) |
| `reviewer_type organizer` and `reviewer_type provider` | `backend/main/scheduling/models.py:763` | [Organizer](context/world/organizer.md) |
| The `one per side` chip | the uniqueness rule at `backend/main/scheduling/models.py:776` | [Booking](context/world/booking.md) |

**The flows**

One blue arrow from `completed` into the panel, then blue from each persona into their own review
card, then amber from both cards into the `Review` table. No red and no job card appears anywhere,
because nothing about reviewing is automated.

**What it teaches**

A review hangs off a completed booking and nothing else, and the database allows exactly one from
each direction. Reviewing is not a rating system layered on top; it is a property of a finished booking.

**What it does not show**

Where reviews are displayed, or whether they affect search ranking. Neither exists yet.

**Read next**

[Figure 7](#figure-7-steps-1-to-3-the-search-that-reserves), which starts the same system again as a journey.

### The same cast, drawn as one booking's journey

Navigation: ⬅️ [Figure 6](#figure-6-one-booking-two-reviews-one-each-way) | 📋 [TOC](#table-of-contents) | [Figure 7](#figure-7-steps-1-to-3-the-search-that-reserves) ➡️

Figures 1 to 6 answer what the system is made of. The six below answer what happens, in order, to
one booking, numbered as eighteen steps from an organizer's first search to the last review. Same
glyphs, same colors, with the step badges added. A filled blue badge is a step that executes; a
hollow grey one is a step that never does.

### Figure 7: Steps 1 to 3, the search that reserves

Navigation: ⬅️ [The same cast, drawn as one booking's journey](#the-same-cast-drawn-as-one-bookings-journey) | 📋 [TOC](#table-of-contents) | [Figure 8](#figure-8-steps-4-to-6-the-ask-crosses-to-the-provider) ➡️

[built] · Explains: `diagrams/scheduling-flows-process-01-finding-and-holding.png`, rendered 2026-08-28 · Read off `backend/main/scheduling/models.py` on 2026-08-28

<a href="diagrams/scheduling-flows-process-01-finding-and-holding.png"><img src="diagrams/scheduling-flows-process-01-finding-and-holding.png" width="800"
   alt="Steps 1 to 3 along one row of tables, with capacity_reserved changing from 2 to 3 and a 30 minute hold nothing ever ends"></a>

*Step 3 is where searching stops being free: the counter under it moves from 2 to 3.*

**What you are looking at**

The organizer's first three steps, each landing on a different table. Step 1 finds the provider,
step 2 finds a slot on their calendar, and step 3 opens the checkout that reserves it. The counter
underneath is drawn twice, before and after, because that change is the only thing step 3 does that
anyone else can feel.

**The components**

| In the picture | In the code | Read more |
|---|---|---|
| Badges 1, 2, 3 on three table cards | `models.py:14`, `:206`, `:254` | [Figure 1](#figure-1-a-slots-spare-capacity-is-the-whole-hold) |
| `hold_minutes 30` countdown chip | `models.py:254` | [Availability](context/world/availability.md) |
| `expire_checkout_holds`, unplugged | a management command in `scheduling/management/commands/` | [Overview § Execution model](environment/overview.md#execution-model) |

**The flows**

Blue runs left to right through the three tables and out to the `active` pill. Amber shows
`capacity_reserved` going from 2 to 3. The one red cut arrow rises from the unplugged command toward
`expired` and stops before it.

**What it teaches**

Searching and browsing cost nobody anything. The moment the organizer starts checkout, a number on a
row changes and another organizer stops seeing that time, with no timer anywhere to change it back.

**What it does not show**

The search itself: what an organizer types, and which query returns the slots. That is
[the recipe for making availability search return anything](runbook/preparing-the-data/seeding-and-resetting-data.md#3-materialize-availability-slots).

**Read next**

[Figure 8](#figure-8-steps-4-to-6-the-ask-crosses-to-the-provider), where the request leaves the
organizer's hands.

### Figure 8: Steps 4 to 6, the ask crosses to the provider

Navigation: ⬅️ [Figure 7](#figure-7-steps-1-to-3-the-search-that-reserves) | 📋 [TOC](#table-of-contents) | [Figure 9](#figure-9-steps-7-to-10-the-only-stretch-with-no-timer-in-it) ➡️

[built] · Explains: `diagrams/scheduling-flows-process-02-asking-and-being-answered.png`, rendered 2026-08-28 · Read off `backend/main/scheduling/models.py` on 2026-08-28

<a href="diagrams/scheduling-flows-process-02-asking-and-being-answered.png"><img src="diagrams/scheduling-flows-process-02-asking-and-being-answered.png" width="800"
   alt="Steps 4 to 6 crossing from the organizer to the provider at the handover, with three live answers and one dead timeout"></a>

*Badge 5 is the last thing the organizer touches. Everything right of the handover belongs to the provider.*

**What you are looking at**

Three steps and one handover. The organizer writes the request at step 4 and sends it at step 5,
and the long arrow labelled the handover carries it across the frame. Step 6 sits on the provider's
side, where the three answers branch.

**The components**

| In the picture | In the code | Read more |
|---|---|---|
| Badges 4, 5, 6 on `draft`, `pending`, the answer | `models.py:338` | [Figure 2](#figure-2-seven-states-and-the-provider-owns-five-of-them) |
| The handover arrow | the status change from `draft` to `pending` | [Booking request](context/world/booking-request.md) |
| `expire_pending_booking_requests`, unplugged | a management command in `scheduling/management/commands/` | [Overview § Known gaps](environment/overview.md#known-gaps--non-obvious-constraints) |

**The flows**

Blue out of the organizer through `draft` and `pending`, across the handover, and into the
provider's three answers. One blue arrow branches down to `withdrawn`, the organizer's only remaining
move. Amber writes the row. The cut red arrow to `expired` is the timeout that never fires.

**What it teaches**

After step 5 the organizer cannot advance the request at all. They can pull it back, and everything
else waits on a person who may never answer, because nothing expires the ask.

**What it does not show**

How the two sides negotiate the price before or during this, which happens in the chat room as bids.

**Read next**

[Figure 9](#figure-9-steps-7-to-10-the-only-stretch-with-no-timer-in-it), the stretch after the
answer.

### Figure 9: Steps 7 to 10, the only stretch with no timer in it

Navigation: ⬅️ [Figure 8](#figure-8-steps-4-to-6-the-ask-crosses-to-the-provider) | 📋 [TOC](#table-of-contents) | [Figure 10](#figure-10-steps-11-to-13-three-ways-off-the-line) ➡️

[built] · Explains: `diagrams/scheduling-flows-process-03-hold-to-completed.png`, rendered 2026-08-28 · Read off `backend/main/scheduling/models.py` on 2026-08-28

<a href="diagrams/scheduling-flows-process-03-hold-to-completed.png"><img src="diagrams/scheduling-flows-process-03-hold-to-completed.png" width="800"
   alt="Steps 7 to 10 along one line from hold to completed, each badge tied to the person who pushes it, over an empty job band"></a>

*The empty lower band is the claim: four steps in a row, not one of them waiting on a job.*

**What you are looking at**

The booking's own line, four steps long, with a dotted leader from each badge down to whoever pushes
it. On the left, two labelled arrows show the two ways a booking arrives at `hold`. The lower band
is drawn empty and its title says so.

**The components**

| In the picture | In the code | Read more |
|---|---|---|
| Badges 7 to 10 on the four booking states | `models.py:445` | [Figure 3](#figure-3-two-doors-in-one-line-through) |
| `source instant` and `source request` labels | `models.py:446` | [Booking § What people get wrong](context/world/booking.md#what-people-get-wrong) |
| The empty job band | nothing: no command touches these states | [Overview § Execution model](environment/overview.md#execution-model) |

**The flows**

Two blue arrows in, four blue arrows along the line, one amber arrow down into the `Booking` table.
No red anywhere, which the legend states outright.

**What it teaches**

This is the stretch that works, and it works because it asks nothing of the machine. Every step is a
person clicking, which is also why a booking can sit in `in_progress` forever if nobody marks it
done.

**What it does not show**

What `in_progress` means in the world, or who is expected to move it to `completed`.

**Read next**

[Figure 10](#figure-10-steps-11-to-13-three-ways-off-the-line), the branches off this line.

### Figure 10: Steps 11 to 13, three ways off the line

Navigation: ⬅️ [Figure 9](#figure-9-steps-7-to-10-the-only-stretch-with-no-timer-in-it) | 📋 [TOC](#table-of-contents) | [Figure 11](#figure-11-steps-14-to-16-the-steps-that-never-start) ➡️

[built] · Explains: `diagrams/scheduling-flows-process-04-changing-or-ending.png`, rendered 2026-08-28 · Read off `backend/main/scheduling/models.py` on 2026-08-28

<a href="diagrams/scheduling-flows-process-04-changing-or-ending.png"><img src="diagrams/scheduling-flows-process-04-changing-or-ending.png" width="800"
   alt="Steps 11 to 13 leaving confirmed three ways, with only the reschedule branch curving back, beside a grey expired pill nothing reaches"></a>

*Follow badge 11 out and back. It is the only branch that returns.*

**What you are looking at**

Three numbered branches leaving `confirmed`, with the badges sitting on the transitions rather than
on the states they reach. The reschedule branch curves back into `confirmed`; cancelled and disputed
stop where they are. The grey pill sits off to the side, untouched.

**The components**

| In the picture | In the code | Read more |
|---|---|---|
| Badges 11, 12, 13 on the three transitions | `models.py:445` | [Figure 4](#figure-4-three-exits-and-one-state-nothing-can-reach) |
| The grey `expired` pill and its chip | declared at `models.py:445`, written nowhere | [Overview § Known gaps](environment/overview.md#known-gaps--non-obvious-constraints) |
| The empty job band | nothing: these three are all pushed by people | [Overview § Execution model](environment/overview.md#execution-model) |

**The flows**

Blue out and blue back for the reschedule, blue out and stop for the other two, amber down into the
`Booking` table. Nothing reaches the grey pill, which is the point of drawing it at all.

**What it teaches**

A confirmed booking can be knocked off its line three ways, and only rescheduling puts it back. The
other two are terminal, and neither has a resolution path after it.

**What it does not show**

What a dispute does to money already taken, which the scheduling app does not model.

**Read next**

[Figure 11](#figure-11-steps-14-to-16-the-steps-that-never-start), where the journey stops.

### Figure 11: Steps 14 to 16, the steps that never start

Navigation: ⬅️ [Figure 10](#figure-10-steps-11-to-13-three-ways-off-the-line) | 📋 [TOC](#table-of-contents) | [Figure 12](#figure-12-steps-17-and-18-the-last-two-clicks) ➡️

[built] · Explains: `diagrams/scheduling-flows-process-05-telling-the-outside-world.png`, rendered 2026-08-28 · Read off `backend/main/scheduling/models.py` on 2026-08-28

<a href="diagrams/scheduling-flows-process-05-telling-the-outside-world.png"><img src="diagrams/scheduling-flows-process-05-telling-the-outside-world.png" width="800"
   alt="Step 14 written in live blue, then steps 15 and 16 hollow and every arrow after them cut in red all the way to the globe"></a>

*Badge 14 is filled and every badge after it is hollow. That is where the journey stops.*

**What you are looking at**

One filled badge and two hollow ones. Step 14 writes the outbox row and executes. Steps 15 and 16
are drawn hollow because nothing ever runs them, and every arrow from there to the globe on the
right is cut.

**The components**

| In the picture | In the code | Read more |
|---|---|---|
| Badge 14, filled, on the write into `pending` | `models.py:596` | [Figure 5](#figure-5-every-event-is-written-and-none-is-sent) |
| Badges 15 and 16, hollow | the delivery steps in the outbox worker | [Overview § Known gaps](environment/overview.md#known-gaps--non-obvious-constraints) |
| `WebhookTarget` with `timeout 5s` | `models.py:656` | [Scheduling webhook contract](docs/scheduling_webhook_contract.md) |

**The flows**

One blue arrow writes the row. Every arrow after it is a solid muted-red line cut by a cross, all
the way out to the servers beside the globe. The two red arrows rising from the job cards are cut
before they reach the chain they would drive.

**What it teaches**

One booking's journey is eighteen steps long and stops at fourteen. Nothing is lost, because the row
is written and waiting, but nobody outside Attica hears about the booking until someone runs the
command by hand.

**What it does not show**

Who is on the far end of those webhook URLs, or what they do with the payload. That is the
[webhook contract](docs/scheduling_webhook_contract.md).

**Read next**

[Figure 12](#figure-12-steps-17-and-18-the-last-two-clicks), the two steps that do happen after this.

### Figure 12: Steps 17 and 18, the last two clicks

Navigation: ⬅️ [Figure 11](#figure-11-steps-14-to-16-the-steps-that-never-start) | 📋 [TOC](#table-of-contents) | [Figure 13](#figure-13-the-whole-journey-and-where-it-stops) ➡️

[built] · Explains: `diagrams/scheduling-flows-process-06-judging-it-afterwards.png`, rendered 2026-08-28 · Read off `backend/main/scheduling/models.py` on 2026-08-28

<a href="diagrams/scheduling-flows-process-06-judging-it-afterwards.png"><img src="diagrams/scheduling-flows-process-06-judging-it-afterwards.png" width="800"
   alt="Steps 17 and 18 branching off completed, one review each way, both writing into a Review table chipped one per side"></a>

*Both branches start at the same pill and neither has anything after it.*

**What you are looking at**

The last two steps, drawn as two parallel branches off `completed`. Step 17 is the organizer
reviewing the provider, step 18 is the provider reviewing the organizer, and both end in the same
table.

**The components**

| In the picture | In the code | Read more |
|---|---|---|
| Badges 17 and 18 on the two review writes | `models.py:737` | [Figure 6](#figure-6-one-booking-two-reviews-one-each-way) |
| The `one per side` chip on the Review card | the uniqueness rule at `models.py:776` | [Dictionary § `rating`](context/data/02-dictionary.md#rating) |
| The empty job band | nothing: both steps are clicks | [Overview § Execution model](environment/overview.md#execution-model) |

**The flows**

Blue from `completed` into each persona, blue from each persona into their review card, amber from
both cards into the `Review` table. No red and no job card, because nothing here is automated.

**What it teaches**

The journey ends on two clicks that may never come. Nothing prompts either side to review, and
nothing expires the opportunity.

**What it does not show**

Whether anyone reads these reviews, which nothing in the app does yet.

**Read next**

[Figure 13](#figure-13-the-whole-journey-and-where-it-stops), which puts all eighteen steps on one line.

### Figure 13: The whole journey, and where it stops

Navigation: ⬅️ [Figure 12](#figure-12-steps-17-and-18-the-last-two-clicks) | 📋 [TOC](#table-of-contents) | [Figure 14](#figure-14-the-whole-machine-and-the-half-that-never-moves) ➡️

[built] · Explains: `diagrams/scheduling-flows-process-07-capstone.png`, rendered 2026-08-28 · Read off `backend/main/scheduling/models.py` on 2026-08-28

<a href="diagrams/scheduling-flows-process-07-capstone.png"><img src="diagrams/scheduling-flows-process-07-capstone.png" width="800"
   alt="One continuous line of eighteen numbered steps, blue until the red stop bar at fourteen, with two hollow steps and five unplugged commands beneath"></a>

*Read the badges left to right and stop where the color does.*

**What you are looking at**

All eighteen steps on one line, running under the six phase panels the earlier figures each covered
separately. The line loops twice, once where a counter-proposal goes back for another answer and
once where a reschedule returns to `confirmed`. A red stop bar cuts the line between step 14 and
step 15.

**The components**

| In the picture | In the code | Read more |
|---|---|---|
| Badges 1 to 18 with their own labels | the four status fields across `models.py` | [Figures 7 to 12](#the-same-cast-drawn-as-one-bookings-journey) |
| The red stop bar, `no worker runs` | no process starts the outbox worker | [Overview § Execution model](environment/overview.md#execution-model) |
| Eight table cards in one cylinder | the eight models this walk covers | [Dictionary](context/data/02-dictionary.md) |
| Five unplugged commands beneath the steps they would drive | `scheduling/management/commands/` | [Overview § Known gaps](environment/overview.md#known-gaps--non-obvious-constraints) |

**The flows**

One continuous blue line carries the whole journey. Four amber arrows drop from it into the
database. Five solid red arrows rise from the job cards and every one is cut before it reaches
anything. The grey `expired` pill sits under the `change or end` panel with nothing touching it.

**What it teaches**

Thirteen steps of a booking's life are people clicking, the fourteenth writes a row, and the two
after it never run. The journey resumes at seventeen only because reviewing is a click too. Anything
that needed a machine to act on its own is drawn cut.

**What it does not show**

How long each step takes in practice, or how often a booking stalls partway. Nothing in the repo
measures either.

**Read next**

[Figure 14](#figure-14-the-whole-machine-and-the-half-that-never-moves).

### Figure 14: The whole machine, and the half that never moves

Navigation: ⬅️ [Figure 13](#figure-13-the-whole-journey-and-where-it-stops) | 📋 [TOC](#table-of-contents) | [How the figures connect](#how-the-figures-connect) ➡️

[built] · Explains: `diagrams/scheduling-flows-subject-07-capstone.png`, rendered 2026-08-29 · Read off `backend/main/scheduling/models.py` on 2026-08-28

<a href="diagrams/scheduling-flows-subject-07-capstone.png"><img src="diagrams/scheduling-flows-subject-07-capstone.png" width="800"
   alt="Six phase panels over one SQLite database, five unplugged commands in a band beneath, and the outside world cut off"></a>

*Look at the gap between the two bands, and at what crosses it.*

**What you are looking at**

The whole scheduling app in one frame, closing the first half of the set the way Figure 13 closes
the second. The six flow families run left to right as panels, each naming only how many states it
has, because Figures 1 to 6 already drew them one at a time. Under the panels sits the single
database with its eight tables. Under that, separated by a wide gap, sit the five commands.

**The components**

| In the picture | In the code | Read more |
|---|---|---|
| Six panels with state counts, 4, 7, 4, 4, 5, and 2 reviews | `CheckoutSession`, `BookingRequest`, `Booking` twice, `OutboxEvent`, `Review` | [Figures 1 to 6](#the-pictures-in-order) |
| One cylinder holding eight table cards | the eight models this walk covers | [Dictionary](context/data/02-dictionary.md) |
| The grey `expired` pill under `change or end` | `Booking.Status.EXPIRED`, declared and never written | [Figure 4](#figure-4-three-exits-and-one-state-nothing-can-reach) |
| Five unplugged commands in the lower band | `scheduling/management/commands/` | [Overview § Execution model](environment/overview.md#execution-model) |
| The globe and its two servers, reached by a cut arrow | whatever sits on a `WebhookTarget` URL | [Webhook contract](docs/scheduling_webhook_contract.md) |

**The flows**

Blue arrows carry the route panel to panel and stop at `judge it`. Amber arrows drop from every
panel into the one database. Five cut red arrows rise out of the lower band and none of them
arrives. A sixth cut red arrow is the only thing pointing at the outside world.

**What it teaches**

The system is two layers that do not meet. Everything a person touches runs, and everything a clock
would touch is written, wired, and unplugged. The band gap is the argument: nothing crosses it in
working order.

**What it does not show**

The state names inside each panel, which is deliberate. Naming all twenty-six of them here made the
frame unreadable and cost the picture its point; the counts stand in for them and Figures 1 to 6
carry the names.

**Read next**

[How the figures connect](#how-the-figures-connect).

## How the figures connect

Navigation: ⬅️ [Figure 14](#figure-13-the-whole-journey-and-where-it-stops) | 📋 [TOC](#table-of-contents) | [Where this touches the repo](#where-this-touches-the-repo) ➡️

**The set is the same system drawn twice, and the two halves answer different questions.**

Figures 1 to 6 are the parts: what a hold is, what states a request has, what a booking runs
through, what changes it, what it tries to announce, and how it is reviewed. Figures 7 to 13 are one
booking's journey through those same parts, numbered 1 to 18. Every glyph in the second half was
introduced in the first, so a reader who has seen the parts can read the journey without a legend.

**Inside the first half, each figure hands over at a state.**

Figure 1 and Figure 2 are the two ways a booking starts, and both end where Figure 3 picks up.
Figure 4 takes the confirmed booking and shows the three ways it can change. Figure 5 sits
underneath all of them, because every state change in Figures 1 to 4 writes an [outbox row](../../../../../Obsidian/Information%20Technology/System%20Design/Messaging/Outbox%20Pattern.md#where-to-learn-this)<sub>[▶1](https://www.youtube.com/watch?v=5YLpjPmsPCA&t=23s "Confluent, What is the Transactional Outbox Pattern? ∣ Designing Event-Driven Microservices, What is the dual-write problem?, 0:23 to 0:51, The problem the p..."), [▶2](https://www.youtube.com/watch?v=5YLpjPmsPCA&t=51s "Confluent, What is the Transactional Outbox Pattern?, What is the transactional outbox pattern?, 0:51 to 1:33, The pattern itself, before how its events reac..."), [◆](../../../../../goal-setting/learning/system-design/foundations/plans/19-outbox-queue-and-worker.md "The outbox, the queue and the worker, system-design/foundations, plan 19. The corner shop's order and an 'order placed' event written in one transaction, a r...")</sub>. Figure 6
hangs off the single `completed` state at the end of Figure 3.

**Inside the second half, the handover is a numbered step.**

Figure 7 ends at step 3 and Figure 8 starts at step 4, and so on to Figure 12, which ends at step
18. Figure 13 is all eighteen on one line, which is where the shape of the whole thing shows: a long
blue run, a stop bar at fourteen, and two hollow steps before it resumes.

**Read vertically, every figure makes the same argument.**

The upper band is what a person pushes and it works. The lower band is what a background job would
push, and it is either empty or entirely unplugged in every figure that has one. Counting blue
arrows against cut red ones tells you the state of the system faster than any label.

**Two failures look similar and are not.**

A red cut arrow means code exists and nothing runs it, and running the command by hand fixes it
today. A grey pill with no arrow means no code writes that state at all, and there is nothing to
run. Figures 4 and 10 are the only place the second kind appears.

## Where this touches the repo

| Figure | Points at | Why | Backlink |
|---|---|---|---|
| 1 | [Availability](context/world/availability.md) | what a slot is to a provider, and where slots come from | ✅ written |
| 1 | [Dictionary § the capacity counters](context/data/02-dictionary.md#capacity_total-capacity_reserved) | what the three numbers on the slot card mean field by field | ✅ written |
| 1 | [Making a provider bookable](runbook/preparing-the-data/preparing-artist-availability.md#1-make-an-artist-bookable-from-scratch) | the recipe that creates the slots this figure holds capacity on | ✅ written |
| 2 | [Booking request](context/world/booking-request.md) | what a request is, and how it differs from a booking | ✅ written |
| 2 | [Driving the booking flow](runbook/driving-the-app/driving-the-booking-flow.md#1-submit-a-booking-request-as-an-organizer) | walking these seven states by hand | ✅ written |
| 3 | [Booking](context/world/booking.md) | which of the five tables called Booking this one is | ✅ written |
| 4 | [Overview § Known gaps](environment/overview.md#known-gaps--non-obvious-constraints) | `expired` as an unreachable state belongs with the other known gaps | ✅ written |
| 5, 11 | [Drain the outbox](runbook/running-the-web-app/bringing-the-stack-up.md#4-drain-the-outbox) | the by-hand fix for everything these two figures draw cut | ✅ written |
| 7 | [Materialize availability slots](runbook/preparing-the-data/seeding-and-resetting-data.md#3-materialize-availability-slots) | the step before step 1: without slots there is nothing to search | ✅ written |
| 5 | [Scheduling webhook contract](docs/scheduling_webhook_contract.md) | the payload shape the never-called [webhook](../../../../../Obsidian/Information%20Technology/System%20Design/Messaging/Webhook.md#where-to-learn-this)<sub>[▶1](https://www.youtube.com/watch?v=-4Lid7tBr6Y&t=320s "Hussein Nasser, Webhooks Tutorial with Discord and Vanilla Javascript (fetch api), Example, 5:20 to 15:06, Sends messages to a Discord channel through its we..."), [▶2](https://www.youtube.com/watch?v=x_jjhcDrISk&t=90s "ByteByteGo, Top 3 Things You Should Know About Webhooks!, How webhooks work, 1:30 to 2:00, The mechanism, straight after the chapter on polling and long poll..."), [◆](../../../../../goal-setting/learning/system-design/foundations/plans/20-providers-webhook-and-one-key.md "The providers, the webhook, and one key, system-design/foundations, plan 20. The fake payment provider calls back to the corner shop's payment service by web...")</sub> would send | ✅ written |
| 5 | [Overview § Execution model](environment/overview.md#execution-model) | why no worker is running in the first place | ✅ written |
| 6 | [Dictionary § `rating`](context/data/02-dictionary.md#rating) | what a rating is elsewhere in Attica, and why a provider's stored average is not this table | ✅ written |
| all | [The scheduling models](backend/main/scheduling/models.py) | the source every state name was read off | n/a |

## Still open

Navigation: ⬅️ [Where this touches the repo](#where-this-touches-the-repo) | 📋 [TOC](#table-of-contents)

**Both capstones are drawn, and they close their lanes differently.**

Figure 13 puts the whole journey on one line so the reader sees where it stops. Figure 14 stacks the
working half over the dead half so the reader sees that they never meet. Figure 14 names no state
inside its panels: twenty-six pills in one frame made it unreadable, so it carries counts and leaves
the names to Figures 1 to 6.

**One inconsistency survives in Figure 14.** Its five commands carry a prohibition sign over the
plug rather than the hanging-cut cord the other thirteen figures use. It reads correctly and means
the same thing, and it is the one glyph in the set that is not identical across every image.

**Three questions these figures raise and do not answer.**

What happens to a provider's capacity as abandoned checkouts accumulate, which nothing measures.
Whether anything outside the scheduling app reads `Booking.expired`, which would turn Figure 4's
unreachable state from a curiosity into a bug. And how long the [outbox](../../../../../Obsidian/Information%20Technology/System%20Design/Messaging/Outbox%20Pattern.md#where-to-learn-this)<sub>[▶1](https://www.youtube.com/watch?v=5YLpjPmsPCA&t=23s "Confluent, What is the Transactional Outbox Pattern? ∣ Designing Event-Driven Microservices, What is the dual-write problem?, 0:23 to 0:51, The problem the p..."), [▶2](https://www.youtube.com/watch?v=5YLpjPmsPCA&t=51s "Confluent, What is the Transactional Outbox Pattern?, What is the transactional outbox pattern?, 0:51 to 1:33, The pattern itself, before how its events reac..."), [◆](../../../../../goal-setting/learning/system-design/foundations/plans/19-outbox-queue-and-worker.md "The outbox, the queue and the worker, system-design/foundations, plan 19. The corner shop's order and an 'order placed' event written in one transaction, a r...")</sub> backlog already is, which
[the drain recipe](runbook/running-the-web-app/bringing-the-stack-up.md#4-drain-the-outbox) would
show in one command.
