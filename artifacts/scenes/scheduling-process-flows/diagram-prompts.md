# Scheduling process flows: illustrated map

The six process flows of Attica's scheduling app, drawn twice: once as what the system is, once
as how one booking moves through it. Read off the four state machines in
[the scheduling models](../../../backend/main/scheduling/models.py) on 2026-08-28.

14 prompts · 14 rendered · 0 waiting

What these pictures mean, in plain English, is in [the figure explainer](figure-explainer.md).

## Table of contents

- [Abstraction chain](#abstraction-chain)
- [Art direction](#art-direction)
- [Reference images](#reference-images)
- [Meaning palette](#meaning-palette)
- [Glyph vocabulary](#glyph-vocabulary)
- [Reading axes](#reading-axes)
- [Devices in play](#devices-in-play)
- [Subject lane](#subject-lane)
  - [Prompt 1 (Subject): A slot's spare capacity is the whole hold](#prompt-1-subject-a-slots-spare-capacity-is-the-whole-hold)
  - [Prompt 2 (Subject): Seven states, and the provider owns five of them](#prompt-2-subject-seven-states-and-the-provider-owns-five-of-them)
  - [Prompt 3 (Subject): Two doors in, one line through](#prompt-3-subject-two-doors-in-one-line-through)
  - [Prompt 4 (Subject): Three exits, and one state nothing can reach](#prompt-4-subject-three-exits-and-one-state-nothing-can-reach)
  - [Prompt 5 (Subject): Every event is written and none is sent](#prompt-5-subject-every-event-is-written-and-none-is-sent)
  - [Prompt 6 (Subject): One booking, two reviews, one each way](#prompt-6-subject-one-booking-two-reviews-one-each-way)
  - [Subject capstone: The whole machine, and the half of it that never moves](#subject-capstone-the-whole-machine-and-the-half-of-it-that-never-moves)
- [Process lane](#process-lane)
  - [Prompt 1 (Process): Steps 1 to 3: the search that reserves](#prompt-1-process-steps-1-to-3-the-search-that-reserves)
  - [Prompt 2 (Process): Steps 4 to 6: the ask crosses to the provider](#prompt-2-process-steps-4-to-6-the-ask-crosses-to-the-provider)
  - [Prompt 3 (Process): Steps 7 to 10: the only stretch with no timer in it](#prompt-3-process-steps-7-to-10-the-only-stretch-with-no-timer-in-it)
  - [Prompt 4 (Process): Steps 11 to 13: three ways off the line](#prompt-4-process-steps-11-to-13-three-ways-off-the-line)
  - [Prompt 5 (Process): Steps 14 to 16: the steps that never start](#prompt-5-process-steps-14-to-16-the-steps-that-never-start)
  - [Prompt 6 (Process): Steps 17 and 18: the last two clicks](#prompt-6-process-steps-17-and-18-the-last-two-clicks)
  - [Process capstone: Eighteen steps, and it stops at fourteen](#process-capstone-eighteen-steps-and-it-stops-at-fourteen)

## Abstraction chain

Navigation: 📋 [TOC](#table-of-contents) | [Art direction](#art-direction) ➡️

This map has no ancestors. It belongs to a walk, not to a plan tree, so its chain is one line.

1. [Scheduling process flows](diagram-prompts.md): subject "The whole machine, and the half of it that never moves", process "Eighteen steps, and it stops at fourteen"

The walk that opened it is [the scheduling process flows walk](../scheduling-process-flows.md), layer 1.

## Art direction

Navigation: ⬅️ [Abstraction chain](#abstraction-chain) | 📋 [TOC](#table-of-contents) | [Reference images](#reference-images) ➡️

**Vivid circuit.** The subject is a system topology with several interacting components and three
genuinely different kinds of traffic (a person's push, a write to storage, a job's push), which is
exactly what its color-coded arrows and in-image legend are for. Its style paragraph is embedded
verbatim at the head of every prompt below, so any single prompt survives being pasted alone into
ChatGPT.

**The third visual state, and why this map needs one.** The convention in
`~/.claude/ILLUSTRATION_STYLE_GUIDE.md` gives dash-on-outline to confidence and dash-on-arrow to
flow kind, so both are already spoken for. This map has to show a third thing that neither covers:
a transition whose code is written, tested and sitting on disk, which never fires because no
process ever calls it. It is drawn as **a solid muted-red arrow physically cut by a gap with a
dark-red cross in it**, and the job that would drive it carries **an unplugged-cord badge**. Solid,
because the code is real; cut, because the path does not complete.

A fourth case turned up while reading the code and needed its own treatment: `Booking.Status.EXPIRED`
is declared in the model's choices and **nothing anywhere writes it**. That is not dead code, it is
an absent line of code, so it is drawn as **a flat grey pill with no incoming arrow at all**,
sitting in deliberate empty space. The two failures must never look alike: red-cut means written and
never run, grey-with-no-arrow means never written.

**Marks.** Every piece in the subject lane is `[built]`: all eight tables, all four state machines,
all five management commands exist in the repository. The two failures above are properties of
particular transitions, drawn inside the pictures, and are never square-bracket marks on a piece.

## Reference images

Navigation: ⬅️ [Art direction](#art-direction) | 📋 [TOC](#table-of-contents) | [Meaning palette](#meaning-palette) ➡️

None. Every subject in this map is software with no physical form (a database, a table, a state, a
timer job), which is what the glyph vocabulary below is for. The two objects with a real silhouette
are handled in prose inside the prompts that draw them, per the style guide's rule for real-world
subjects:

**The database** is drawn as a single slate-blue cylinder of three stacked discs with a
file-with-a-feather mark on its front face. There is exactly one, and it is SQLite. No prompt in
this map may draw a second cylinder, a [replica](../../../../../Obsidian/Information%20Technology/Database%20Systems/Database%20Replication.md#where-to-learn-this)<sub>[1](../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=11 "System design interview, chapter 1, Database replication, Works the master and slave case: writes go to the master, reads to the more numerous slaves, and wh..."), [2](../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=94 "System design interview, chapter 6, Data replication and Consistency, Each key copied to N servers along the hash ring, then quorum consensus with numbers: w..."), [3](../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-big-archive.pdf#page=220 "System design big archive, How MongoDB works?, A real replica set: one primary for writes, secondaries for reads and availability, and a secondary elected wh..."), [▶1](https://www.youtube.com/watch?v=jLEp1XI_L6Q&t=62s "Hayk Simonyan, Database Replication & Sharding Explained, Leader-Follower Replication, 1:02 to 1:28, One leader taking writes and followers copying it, befor..."), [▶2](https://www.youtube.com/watch?v=_1IKwnbscQU&t=360s "ByteByteGo, 7 Must-know Strategies to Scale Your Database, Database replication, 6:00 to 6:57, Replication as one of seven ways to scale a database, just bef..."), [◆](../../../../../goal-setting/learning/system-design/foundations/plans/16-primary-replica-and-the-stale-read.md "Primary, replica, and the stale read, system-design/foundations, plan 16. A second PostgreSQL server streams a copy of the first and takes the reads, then is...")</sub>, a [cache](../../../../../Obsidian/Information%20Technology/System%20Design/Caching/Cache.md#where-to-learn-this)<sub>[1](../../../../../Obsidian/Mathematics/references/textbooks/system-design/system-design-interview.pdf#page=15 "System design interview, chapter 1, Cache, Walks one web request through a cache tier (check the cache, on a miss query the database and store the answer), t..."), [2](../../../../../Obsidian/Mathematics/references/textbooks/system-design/grokking-the-system-design-interview.pdf#page=15 "Grokking the system design interview, section 13, Caching, The three invalidation schemes (write-through, write-around and write-back), each with what it cos..."), [3](../../../../../Obsidian/Mathematics/references/textbooks/ai-engineering/ai-engineering.pdf#page=871 "AI engineering, chapter 10, Step 4, Reduce latency with caches, Exact caching and semantic caching of model answers, how long to keep a query, and how a cach..."), [▶1](https://www.youtube.com/watch?v=dGAgxozNWFE&t=239s "ByteByteGo, Cache Systems Every Developer Should Know, Distributed and backend cache, 3:59 to 4:42, The shared cache that sits between services and the datab..."), [▶2](https://www.youtube.com/watch?v=RCdAGvtTYI0&t=97s "Hayk Simonyan, The Ultimate Guide to Caching and CDNs, Cache HIT, MISS, and Ratio, 1:37 to 2:09, Names a hit, a miss and the hit ratio that measures a cache...."), [◆](../../../../../goal-setting/learning/system-design/foundations/plans/10-the-nginx-cache.md "The nginx cache: MISS, then HIT, system-design/foundations, plan 10. An nginx cache answers the corner shop's catalogue page by itself on the second request,...")</sub> or a broker.

**The outside world** is drawn as a globe with visible continent shapes plus two small rack-mounted
server boxes with front vents and a status light each, sharing one platform. Never an abstract cloud
outline, because the thing on the far end of a [webhook](../../../../../Obsidian/Information%20Technology/System%20Design/Messaging/Webhook.md#where-to-learn-this)<sub>[▶1](https://www.youtube.com/watch?v=-4Lid7tBr6Y&t=320s "Hussein Nasser, Webhooks Tutorial with Discord and Vanilla Javascript (fetch api), Example, 5:20 to 15:06, Sends messages to a Discord channel through its we..."), [▶2](https://www.youtube.com/watch?v=x_jjhcDrISk&t=90s "ByteByteGo, Top 3 Things You Should Know About Webhooks!, How webhooks work, 1:30 to 2:00, The mechanism, straight after the chapter on polling and long poll..."), [◆](../../../../../goal-setting/learning/system-design/foundations/plans/20-providers-webhook-and-one-key.md "The providers, the webhook, and one key, system-design/foundations, plan 20. The fake payment provider calls back to the corner shop's payment service by web...")</sub> is somebody's actual server.

## Meaning palette

Navigation: ⬅️ [Reference images](#reference-images) | 📋 [TOC](#table-of-contents) | [Glyph vocabulary](#glyph-vocabulary) ➡️

Four colors, each carrying exactly one meaning, the same meaning in every image.

| Color | What it means |
|---|---|
| **Deep blue** | a transition a person pushes. Everything blue in this map works today. |
| **Amber** | a write into the one database: a row created, a counter changed. |
| **Muted red, cut by a gap** | a transition only a timer job or the worker can push. The code exists; nothing runs it. |
| **Flat slate grey, no arrow** | a state no code anywhere writes. Not dead code: absent code. |

Nothing else in any image carries color meaning. Persona clothing (teal for the organizer, warm
orange for the provider) identifies who is who and never doubles as a flow color.

## Glyph vocabulary

Navigation: ⬅️ [Meaning palette](#meaning-palette) | 📋 [TOC](#table-of-contents) | [Reading axes](#reading-axes) ➡️

| Glyph | Tier | What it stands for |
|---|---|---|
| **Organizer persona**: cartoon person, teal top, laptop | primary | the person who runs the event. Starts finding, asking, and changing. |
| **Provider persona**: cartoon person, warm orange top, phone, with a microphone, serving tray and small building beside them | primary | the person who is booked. Drawn as ONE role with the three types as a label, because the code has one `MarketplaceResource`, not three models. |
| **The database**: one slate-blue cylinder, three discs, file-with-a-feather mark | primary | the single SQLite database. Exactly one per image, always. |
| **Outside world**: globe with continents plus two rack-mounted server boxes on a platform | primary | whoever is on the far end of a `WebhookTarget` URL. |
| **Table card**: small flat rounded card, monospace title | artifact | one table. The eight named in this map are `MarketplaceResource`, `AvailabilitySlot`, `CheckoutSession`, `BookingRequest`, `Booking`, `OutboxEvent`, `IdempotencyRecord`, `Review`. |
| **State pill**: small rounded badge, white fill, thin neutral blue outline, lowercase monospace | artifact | one value of a status field, spelled exactly as the code spells it. Pills never carry a fill color, because red and grey already mean something else in this map. The single grey pill is `Booking.expired`, and its grey is the meaning palette's fourth entry, not decoration. |
| **Job card**: small flat card, clock face, monospace command name | secondary | one Django management command that would drive a transition. |
| **Worker card**: small flat card, gear, monospace command name | secondary | `run_outbox_worker`, the long-running loop. |
| **Unplugged-cord badge**: small dark-red two-pin plug, cord hanging loose, on a card's top-right corner | secondary | nothing starts this command. |
| **Countdown chip**: small card with a stopwatch and a monospace value | artifact | a hold timer, with its real configured value. |
| **Numbered step badge**: small filled circle, deep blue, or hollow grey where the step never executes | secondary | position in one booking's journey. Process lane only. |

**Four command names, three distinct jobs.** `expire_draft_holds` and `expire_checkout_holds` are
the same function under two names: both call `expire_checkout_sessions` and nothing else. Both are
drawn in the capstones because both exist on disk, and a checker reading the two cards should
expect them to point at the same transition rather than at two different ones.

The provider's three-icon strip is the one place a role is expanded, and it expands into icons
inside one persona, never into three people. That is the map's single most repeated faithfulness
check, because the whole point of the walk is that booking an artist, a vendor and a venue is one
code path.

## Reading axes

Navigation: ⬅️ [Glyph vocabulary](#glyph-vocabulary) | 📋 [TOC](#table-of-contents) | [Devices in play](#devices-in-play) ➡️

**Dominant axis: left to right**, and it means the life of one booking. Left is finding a resource,
right is judging it afterwards. Every image reads this way, in both lanes.

**Secondary axis: vertical, and it carries the thesis.** The upper band is what a person pushes,
which is everything that works today. The lower band is what a job would push, which is everything
that does not. Where an image has nothing in its lower band, the band is still drawn, empty, with
its title saying so, because an empty lower band is a finding: that stretch of the system needs
nobody to start anything.

**Focal point per image**: the object the reader should notice first is named in each prompt's scene
section. In both capstones it is the band gap itself.

## Devices in play

Navigation: ⬅️ [Reading axes](#reading-axes) | 📋 [TOC](#table-of-contents) | [Subject lane](#subject-lane) ➡️

**Personas**, for the organizer and the provider, identical in every image.

**Flow color coding**, four colors, with the legend inside every image.

**Phase containers**, rounded tinted panels titled by flow family, used in both capstones and in
single-family images where the family needs a boundary.

**Status chips**, for the state pills and for the two failure chips (`nothing runs this`, `no code
writes this`).

**Callout chips**, for the configured values that make a transition make sense (`hold_minutes 30`,
`timeout 5s`, `capacity_remaining 1`).

**Truth anchors**, as the real command names in monospace and the real capacity numbers, drawn
changing rather than static where a step changes them.

**Numbered step badges**, process lane only. The subject lane carries no badge and no step number,
per the lane rule.

## Subject lane

Navigation: ⬅️ [Devices in play](#devices-in-play) | 📋 [TOC](#table-of-contents) | [Prompt 1 (Subject): A slot's spare capacity is the whole hold](#prompt-1-subject-a-slots-spare-capacity-is-the-whole-hold) ➡️

What the system IS: the cast, the tables inside the one database, the two people, the five commands,
the outside world. No sequence and no step numbers anywhere in this lane. A state machine's wiring
is structure and belongs here; one booking's journey through it is time and belongs to the process
lane.

Six pieces, one per flow family, closed by the subject capstone. Nothing was grouped and nothing was
truncated.

### Prompt 1 (Subject): A slot's spare capacity is the whole hold

Navigation: ⬅️ [Subject lane](#subject-lane) | 📋 [TOC](#table-of-contents) | [Prompt 2 (Subject): Seven states, and the provider owns five of them](#prompt-2-subject-seven-states-and-the-provider-owns-five-of-them) ➡️

[built] 🖼️ rendered 2026-08-28 (`diagrams/scheduling-flows-subject-01-holding-time-on-a-slot.png`)
Save as: `diagrams/scheduling-flows-subject-01-holding-time-on-a-slot.png`

<a href="diagrams/scheduling-flows-subject-01-holding-time-on-a-slot.png"><img src="diagrams/scheduling-flows-subject-01-holding-time-on-a-slot.png" width="800"
   alt="One SQLite database, a checkout session's four states, and the expiry arrow cut because no job runs"></a>

*The red arrow is cut on purpose: `expire_checkout_holds` exists and nothing starts it, so `active` never becomes `expired`.*

Visual thesis: One counter on one row is the only thing standing between two organizers and the same time on the same provider.

```
Style: premium system-design infographic. Clean white or very light gray background. Glossy semi-3D icons with soft drop shadows, one icon per component, sitting on subtle rounded platforms. Flows drawn as vivid color-coded directional arrows, each color meaning exactly one kind of traffic, with a small legend inside the image. Solid lines are actual transfers; dashed lines are reserved for control, acknowledgement, retry, and optional paths. Related components grouped inside rounded soft-tinted panels with a short title on the panel. A bold title banner across the top. Official product logos only on components that ARE that product; every other component gets a clean generic glyph. Small cartoon figures or vehicles for external actors (users, clients). Clean sans-serif labels under every icon, short and lowercase-friendly. Depth is relative: only the primary component icons carry dimensionality, containers stay flat and low contrast, and arrows are flat vector overlays above everything. Shadows are soft and directly beneath their object, never dramatic or angled. No glassmorphism, no neon glow, no photorealism, no heavy bevelling, no gradients except subtle material shading inside an icon. Generous spacing, no clutter, no watermark.

Format: landscape 16:9, generated at the largest size available.

Scene. One landscape frame, read left to right, split into two horizontal bands by a thin gap. The upper band, titled 'what a person pushes', holds the organizer and the database. The lower band, titled 'what a job would push', holds a single job card. A rounded soft-tinted panel titled 'holding time on a resource' encloses the whole upper band. On the left of the upper band stands the organizer persona. To their right sits one database cylinder, and inside the cylinder's tinted body sit two small rounded table cards stacked vertically, the AvailabilitySlot card above the CheckoutSession card. To the right of the cylinder, outside it, sit four small rounded state pills arranged as a fan: 'active' on the left, then 'finalized', 'released' and 'expired' stacked in a column on the right. The lower band holds one small flat job card sitting directly beneath the 'expired' pill. The upper band is filled a very light blue and the lower band a very light warm cream, the same two tints in every image of this set; band titles sit in a small rounded chip at the band's top left.

Cast. The organizer persona: a friendly cartoon person in a teal top holding a laptop, labelled by role. The database: exactly ONE glossy semi-3D cylinder, three stacked discs, in slate blue, with a small file-with-a-feather mark on its front face and a label reading 'SQLite database'. There is one database in this system and no second cylinder, no replica, no cache, no cluster. The two table cards inside it are tiny flat artifact cards with monospace titles. The AvailabilitySlot card carries three small readouts, one per line. The four state pills are small rounded artifact badges, lowercase monospace. The job card is a small flat secondary card with a clock face on its left and a monospace command name on its right, carrying the unplugged-cord badge. All state pills are drawn identically: white fill, thin neutral blue outline, dark lowercase monospace text, no colored fill. The one exception in this whole set is a pill the prompt explicitly calls flat slate grey, which means a state no code writes.

Flows. Deep blue solid arrow, meaning a transition a person pushes: from the organizer to the AvailabilitySlot card, then from the `capacity_remaining` readout down into the CheckoutSession card, then from the CheckoutSession card to the 'active' pill, and from 'active' to 'finalized' and from 'active' to 'released'. Amber solid arrow, meaning a write into the database: a short arrow from the CheckoutSession card back into the AvailabilitySlot card's `capacity_reserved` readout, labelled with its micro-label. Muted red cut arrow, meaning a transition only a job can push and no job runs: from the job card in the lower band, up across the band gap, into the 'expired' pill. A dead transition is drawn as a SOLID muted-red arrow that is physically cut in the middle by a visible gap, with a small dark-red cross sitting in the gap. It is never dashed, because a dashed arrow in this set means a control or acknowledgement path. Every job or worker card that drives a dead transition carries the unplugged-cord badge: a small dark-red two-pin plug with its cord hanging loose, sitting on the card's top-right corner. A small legend sits inside the frame, bottom left, with one row per color.

Text in the image, spelled exactly as written here and nowhere else: title banner 'Holding time is one counter'; band titles 'what a person pushes' and 'what a job would push'; panel title 'holding time on a resource'; 'organizer'; 'SQLite database'; 'AvailabilitySlot'; 'capacity_total 3'; 'capacity_reserved 2'; 'capacity_remaining 1'; 'CheckoutSession'; 'hold_minutes 30'; pills 'active', 'finalized', 'released', 'expired'; job card 'expire_checkout_holds'; chip on the job card 'nothing runs this'; arrow micro-label 'reserves capacity'; legend rows 'blue: a person pushes it', 'amber: a write to the database', 'red cut: no job runs it'.

Exclusions. No second database, no replica, no cache, no message broker. No cron icon, no calendar icon, no Celery logo, no clock tower: the only timing device is the job card named above. No payment icons and no money symbols. No states other than the four pills named. Also: no duplicated components, no orphan arrows, no arrow terminating in whitespace, no color used without a legend entry, no decorative circuitry or filigree, no invented or misapplied brand logos, no paragraphs of text, no illegible pseudo-code, no crossing arrows where routing could avoid it, no untitled containers, no icon without a label, no perspective distortion applied to arrows, no visual metaphor that contradicts the system's actual semantics, no watermark, no geometric pictogram, circuit symbol, or bare connector line standing in for a real-world physical object the prompt names.
```

Faithfulness note: The three capacity numbers must be drawn on the AvailabilitySlot card as three separate readouts reading `capacity_total 3`, `capacity_reserved 2`, `capacity_remaining 1`, and the arrow from the slot to the CheckoutSession must leave the `capacity_remaining` readout specifically, not the card as a whole. Exactly one database cylinder appears, and it carries a SQLite label. The arrow into the `expired` pill must be the cut red arrow with the cross in its gap, and the `expire_checkout_holds` card must carry the unplugged badge. The arrows into `finalized` and `released` must be blue and unbroken.

### Prompt 2 (Subject): Seven states, and the provider owns five of them

Navigation: ⬅️ [Prompt 1 (Subject): A slot's spare capacity is the whole hold](#prompt-1-subject-a-slots-spare-capacity-is-the-whole-hold) | 📋 [TOC](#table-of-contents) | [Prompt 3 (Subject): Two doors in, one line through](#prompt-3-subject-two-doors-in-one-line-through) ➡️

[built] 🖼️ rendered 2026-08-28 (`diagrams/scheduling-flows-subject-02-asking-and-being-answered.png`)
Save as: `diagrams/scheduling-flows-subject-02-asking-and-being-answered.png`

<a href="diagrams/scheduling-flows-subject-02-asking-and-being-answered.png"><img src="diagrams/scheduling-flows-subject-02-asking-and-being-answered.png" width="800"
   alt="A booking request's seven states, with the provider owning the three answers and the expiry arrow cut"></a>

*Follow the arrowheads on the right: `approved`, `declined` and `counter_proposed` all start at the provider, so once a request is `pending` the organizer's only remaining move is `withdrawn`.*

Visual thesis: A request sits between two people, and the only exit neither of them controls is the one nothing runs.

```
Style: premium system-design infographic. Clean white or very light gray background. Glossy semi-3D icons with soft drop shadows, one icon per component, sitting on subtle rounded platforms. Flows drawn as vivid color-coded directional arrows, each color meaning exactly one kind of traffic, with a small legend inside the image. Solid lines are actual transfers; dashed lines are reserved for control, acknowledgement, retry, and optional paths. Related components grouped inside rounded soft-tinted panels with a short title on the panel. A bold title banner across the top. Official product logos only on components that ARE that product; every other component gets a clean generic glyph. Small cartoon figures or vehicles for external actors (users, clients). Clean sans-serif labels under every icon, short and lowercase-friendly. Depth is relative: only the primary component icons carry dimensionality, containers stay flat and low contrast, and arrows are flat vector overlays above everything. Shadows are soft and directly beneath their object, never dramatic or angled. No glassmorphism, no neon glow, no photorealism, no heavy bevelling, no gradients except subtle material shading inside an icon. Generous spacing, no clutter, no watermark.

Format: landscape 16:9, generated at the largest size available.

Scene. One landscape frame, read left to right, two horizontal bands. The upper band, titled 'what a person pushes', is a rounded soft-tinted panel titled 'asking and being answered'. The organizer persona stands at the far left, the provider persona at the far right, facing each other. Between them, centered, sits one database cylinder holding a single table card. Above and between the two personas, the seven state pills are laid out as a state machine: 'draft' and 'pending' on the left in a short chain, then a fan of five pills on the right, 'approved', 'declined', 'counter_proposed', 'withdrawn' and 'expired', arranged in a vertical column so no arrow crosses another. The lower band, titled 'what a job would push', holds one job card directly beneath the 'expired' pill. The upper band is filled a very light blue and the lower band a very light warm cream, the same two tints in every image of this set; band titles sit in a small rounded chip at the band's top left.

Cast. The organizer persona: a friendly cartoon person in a teal top holding a laptop. The provider persona: a friendly cartoon person in a warm orange top holding a phone, with a small three-icon strip beside them showing a microphone, a serving tray and a small building, and one label naming all three roles at once. This is ONE role in the system, not three. The database: exactly ONE slate-blue cylinder labelled 'SQLite database', holding one flat table card. Seven state pills as small rounded artifact badges in lowercase monospace. One small flat job card with a clock face and a monospace command name, carrying the unplugged-cord badge. All state pills are drawn identically: white fill, thin neutral blue outline, dark lowercase monospace text, no colored fill. The one exception in this whole set is a pill the prompt explicitly calls flat slate grey, which means a state no code writes.

Flows. Deep blue solid arrows, meaning a transition a person pushes: organizer to 'draft', 'draft' to 'pending', 'pending' to 'withdrawn'; provider to 'approved', 'pending' to 'declined', 'pending' to 'counter_proposed', and a short return arrow from 'counter_proposed' back to 'pending'. Amber solid arrow, meaning a write into the database: from the pill cluster down into the BookingRequest table card. Muted red cut arrow, meaning a transition only a job can push and no job runs: from the job card up into the 'expired' pill. A dead transition is drawn as a SOLID muted-red arrow that is physically cut in the middle by a visible gap, with a small dark-red cross sitting in the gap. It is never dashed, because a dashed arrow in this set means a control or acknowledgement path. Every job or worker card that drives a dead transition carries the unplugged-cord badge: a small dark-red two-pin plug with its cord hanging loose, sitting on the card's top-right corner. Legend inside the frame, bottom left, one row per color.

Text in the image, spelled exactly as written here and nowhere else: title banner 'The answer has five doors'; band titles 'what a person pushes' and 'what a job would push'; panel title 'asking and being answered'; 'organizer'; 'provider'; 'artist, vendor or venue'; 'SQLite database'; 'BookingRequest'; pills 'draft', 'pending', 'approved', 'declined', 'counter_proposed', 'withdrawn', 'expired'; job card 'expire_pending_booking_requests'; chip on the job card 'nothing runs this'; legend rows 'blue: a person pushes it', 'amber: a write to the database', 'red cut: no job runs it'.

Exclusions. No three separate provider people and no three separate provider tables: one role, one label. No chat bubbles, no email icons, no notification bells. No cron, Celery or scheduler iconography. No second database. No states beyond the seven pills named. Also: no duplicated components, no orphan arrows, no arrow terminating in whitespace, no color used without a legend entry, no decorative circuitry or filigree, no invented or misapplied brand logos, no paragraphs of text, no illegible pseudo-code, no crossing arrows where routing could avoid it, no untitled containers, no icon without a label, no perspective distortion applied to arrows, no visual metaphor that contradicts the system's actual semantics, no watermark, no geometric pictogram, circuit symbol, or bare connector line standing in for a real-world physical object the prompt names.
```

Faithfulness note: All seven BookingRequest states appear as pills and no eighth is invented: `draft`, `pending`, `approved`, `declined`, `counter_proposed`, `withdrawn`, `expired`. The arrows into `approved`, `declined` and `counter_proposed` must originate at the provider persona; the arrows into `draft`, `pending` and `withdrawn` must originate at the organizer persona. The arrow into `expired` must be the cut red arrow from the `expire_pending_booking_requests` card, which carries the unplugged badge. The provider is drawn as ONE persona with a type label, never as three different people.

### Prompt 3 (Subject): Two doors in, one line through

Navigation: ⬅️ [Prompt 2 (Subject): Seven states, and the provider owns five of them](#prompt-2-subject-seven-states-and-the-provider-owns-five-of-them) | 📋 [TOC](#table-of-contents) | [Prompt 4 (Subject): Three exits, and one state nothing can reach](#prompt-4-subject-three-exits-and-one-state-nothing-can-reach) ➡️

[built] 🖼️ rendered 2026-08-28 (`diagrams/scheduling-flows-subject-03-the-booking-itself.png`)
Save as: `diagrams/scheduling-flows-subject-03-the-booking-itself.png`

<a href="diagrams/scheduling-flows-subject-03-the-booking-itself.png"><img src="diagrams/scheduling-flows-subject-03-the-booking-itself.png" width="800"
   alt="Checkout and booking request converging on one hold pill, then a straight line to completed"></a>

*Both doors open onto the same `hold`, and `source` is the only place the booking remembers which one it came through.*

Visual thesis: Checkout and approval are two different front doors onto the same four-state booking, and the source field is the only record of which one it came through.

```
Style: premium system-design infographic. Clean white or very light gray background. Glossy semi-3D icons with soft drop shadows, one icon per component, sitting on subtle rounded platforms. Flows drawn as vivid color-coded directional arrows, each color meaning exactly one kind of traffic, with a small legend inside the image. Solid lines are actual transfers; dashed lines are reserved for control, acknowledgement, retry, and optional paths. Related components grouped inside rounded soft-tinted panels with a short title on the panel. A bold title banner across the top. Official product logos only on components that ARE that product; every other component gets a clean generic glyph. Small cartoon figures or vehicles for external actors (users, clients). Clean sans-serif labels under every icon, short and lowercase-friendly. Depth is relative: only the primary component icons carry dimensionality, containers stay flat and low contrast, and arrows are flat vector overlays above everything. Shadows are soft and directly beneath their object, never dramatic or angled. No glassmorphism, no neon glow, no photorealism, no heavy bevelling, no gradients except subtle material shading inside an icon. Generous spacing, no clutter, no watermark.

Format: landscape 16:9, generated at the largest size available.

Scene. One landscape frame, read strictly left to right, single band (this image has no lower band because no job touches any transition on it; the band gap is still visible at the bottom as an empty strip with its title). A rounded soft-tinted panel titled 'the booking itself' spans the frame. At the far left, two small flat table cards stacked vertically, 'CheckoutSession' above 'BookingRequest', sitting inside the left edge of one database cylinder. Their two arrows converge on a single 'hold' pill. From 'hold', a straight horizontal chain of three more pills runs to the right edge: 'confirmed', 'in_progress', 'completed'. Beneath the 'hold' pill sits a small artifact card titled 'source' listing three values. The organizer persona stands beneath the 'confirmed' pill and the provider persona beneath the 'in_progress' pill, each with a short leader up to the transition they push. The upper band is filled a very light blue and the lower band a very light warm cream, the same two tints in every image of this set; band titles sit in a small rounded chip at the band's top left.

Cast. The organizer persona in a teal top with a laptop. The provider persona in a warm orange top with a phone and the three-icon role strip beside them showing a microphone, a serving tray and a small building, with one label reading 'artist, vendor or venue'. Exactly ONE slate-blue database cylinder labelled 'SQLite database', with three flat table cards visible in it: 'CheckoutSession', 'BookingRequest', 'Booking'. Four state pills in lowercase monospace. One small flat artifact card listing the three source values in monospace, one per line. All state pills are drawn identically: white fill, thin neutral blue outline, dark lowercase monospace text, no colored fill. The one exception in this whole set is a pill the prompt explicitly calls flat slate grey, which means a state no code writes.

Flows. Deep blue solid arrows, meaning a transition a person pushes: from 'CheckoutSession' to 'hold', from 'BookingRequest' to 'hold', then 'hold' to 'confirmed' to 'in_progress' to 'completed'. Amber solid arrow, meaning a write into the database: from the pill chain down into the 'Booking' table card. Dashed thin grey leaders, meaning a label pointing at a thing rather than a flow, from each persona up to the transition they push. Legend inside the frame, bottom left, one row per color, and one row reading 'no red here: people push all four'.

Text in the image, spelled exactly as written here and nowhere else: title banner 'Two doors, one line'; panel title 'the booking itself'; empty band strip title 'what a job would push: nothing on this line'; 'organizer'; 'provider'; 'SQLite database'; 'CheckoutSession'; 'BookingRequest'; 'Booking'; pills 'hold', 'confirmed', 'in_progress', 'completed'; source card 'source' with rows 'instant', 'request', 'admin_override'; legend rows 'blue: a person pushes it', 'amber: a write to the database', 'no red here: people push all four'.

Exclusions. No cancelled, reschedule_pending, disputed or expired pill on this image: those live on the next one. No job card, no clock, no unplugged badge, no cut arrow. No payment or invoice iconography. No second database. Also: no duplicated components, no orphan arrows, no arrow terminating in whitespace, no color used without a legend entry, no decorative circuitry or filigree, no invented or misapplied brand logos, no paragraphs of text, no illegible pseudo-code, no crossing arrows where routing could avoid it, no untitled containers, no icon without a label, no perspective distortion applied to arrows, no visual metaphor that contradicts the system's actual semantics, no watermark, no geometric pictogram, circuit symbol, or bare connector line standing in for a real-world physical object the prompt names.
```

Faithfulness note: The two entry arrows must converge on the SAME `hold` pill, one from CheckoutSession and one from BookingRequest, and the `source` card must show exactly the three values `instant`, `request`, `admin_override`. The line `hold` to `confirmed` to `in_progress` to `completed` must be four pills and three blue arrows with no branch drawn on this image. Exactly one database cylinder. No cut red arrow appears anywhere in this image, because every transition drawn here is one a person pushes.

### Prompt 4 (Subject): Three exits, and one state nothing can reach

Navigation: ⬅️ [Prompt 3 (Subject): Two doors in, one line through](#prompt-3-subject-two-doors-in-one-line-through) | 📋 [TOC](#table-of-contents) | [Prompt 5 (Subject): Every event is written and none is sent](#prompt-5-subject-every-event-is-written-and-none-is-sent) ➡️

[built] 🖼️ rendered 2026-08-28 (`diagrams/scheduling-flows-subject-04-changing-or-ending-a-booking.png`)
Save as: `diagrams/scheduling-flows-subject-04-changing-or-ending-a-booking.png`

<a href="diagrams/scheduling-flows-subject-04-changing-or-ending-a-booking.png"><img src="diagrams/scheduling-flows-subject-04-changing-or-ending-a-booking.png" width="800"
   alt="Three blue exits from confirmed, and a grey expired pill sitting alone with no arrow"></a>

*Look at the right third. `expired` is declared in `Booking.Status` and no line of code writes it, so it is drawn where nothing can reach it.*

Visual thesis: A confirmed booking has three ways out that people drive, and a fourth state in the code that no line of code ever writes.

```
Style: premium system-design infographic. Clean white or very light gray background. Glossy semi-3D icons with soft drop shadows, one icon per component, sitting on subtle rounded platforms. Flows drawn as vivid color-coded directional arrows, each color meaning exactly one kind of traffic, with a small legend inside the image. Solid lines are actual transfers; dashed lines are reserved for control, acknowledgement, retry, and optional paths. Related components grouped inside rounded soft-tinted panels with a short title on the panel. A bold title banner across the top. Official product logos only on components that ARE that product; every other component gets a clean generic glyph. Small cartoon figures or vehicles for external actors (users, clients). Clean sans-serif labels under every icon, short and lowercase-friendly. Depth is relative: only the primary component icons carry dimensionality, containers stay flat and low contrast, and arrows are flat vector overlays above everything. Shadows are soft and directly beneath their object, never dramatic or angled. No glassmorphism, no neon glow, no photorealism, no heavy bevelling, no gradients except subtle material shading inside an icon. Generous spacing, no clutter, no watermark.

Format: landscape 16:9, generated at the largest size available.

Scene. One landscape frame, read left to right. A rounded soft-tinted panel titled 'changing or ending a confirmed booking' spans the frame. A single 'confirmed' pill sits at the left, large and central to the panel, as the focal point. Three blue arrows fan rightward from it into three pills arranged in a vertical column: 'reschedule_pending' at the top, 'cancelled' in the middle, 'disputed' at the bottom. A single blue return arrow curves from 'reschedule_pending' back into 'confirmed'. Far to the right, deliberately separated from the fan by a wide gap of empty white space, sits a fourth pill, 'expired', in flat grey, with nothing connecting to it at all. The organizer persona sits beneath the 'cancelled' pill, the provider persona beneath 'disputed'. One database cylinder sits at the bottom left of the panel holding one table card.

Cast. The organizer persona in a teal top with a laptop. The provider persona in a warm orange top with a phone and the three-icon role strip beside them showing a microphone, a serving tray and a small building, with one label reading 'artist, vendor or venue'. Exactly ONE slate-blue cylinder labelled 'SQLite database', holding one flat 'Booking' table card. Four state pills: three of them colored to match their incoming blue arrows, and the fourth, 'expired', flat slate grey with a slightly faded edge, carrying a small grey chip beneath it. No job card appears on this image. All state pills are drawn identically: white fill, thin neutral blue outline, dark lowercase monospace text, no colored fill. The one exception in this whole set is a pill the prompt explicitly calls flat slate grey, which means a state no code writes.

Flows. Deep blue solid arrows, meaning a transition a person pushes: 'confirmed' to 'reschedule_pending', 'confirmed' to 'cancelled', 'confirmed' to 'disputed', and 'reschedule_pending' back to 'confirmed'. Amber solid arrow, meaning a write into the database, from the pill cluster down into the 'Booking' table card. Nothing whatsoever touches the grey 'expired' pill: no arrow of any color, no dotted leader, no line. The empty space around it is the point of the image and must be left empty. Legend inside the frame, bottom left, one row per color plus a row for the unreachable grey state.

Text in the image, spelled exactly as written here and nowhere else: title banner 'One state nothing can reach'; panel title 'changing or ending a confirmed booking'; 'organizer'; 'provider'; 'SQLite database'; 'Booking'; pills 'confirmed', 'reschedule_pending', 'cancelled', 'disputed', 'expired'; chip under the grey pill 'no code writes this'; legend rows 'blue: a person pushes it', 'amber: a write to the database', 'grey, no arrow: unreachable state'.

Exclusions. No arrow, leader, glow or connector of any kind reaching the grey 'expired' pill. No cut red arrow on this image: nothing here is a job's transition. No job card, no clock, no unplugged badge. No refund, money or legal iconography on 'disputed'. No second database. Also: no duplicated components, no orphan arrows, no arrow terminating in whitespace, no color used without a legend entry, no decorative circuitry or filigree, no invented or misapplied brand logos, no paragraphs of text, no illegible pseudo-code, no crossing arrows where routing could avoid it, no untitled containers, no icon without a label, no perspective distortion applied to arrows, no visual metaphor that contradicts the system's actual semantics, no watermark, no geometric pictogram, circuit symbol, or bare connector line standing in for a real-world physical object the prompt names.
```

Faithfulness note: The `expired` pill must be drawn with NO incoming arrow of any kind, in flat slate grey, carrying the chip 'no code writes this'. It must read differently from the cut red arrow used elsewhere in the set: red-cut means the code exists and nothing runs it, grey-with-no-arrow means no code exists. The legend carries the grey row; it carries no red row, because no red arrow appears in this image. `reschedule_pending` must have an arrow out of it returning to `confirmed`, because a reschedule ends back at confirmed. `cancelled` and `disputed` have no outgoing arrows.

### Prompt 5 (Subject): Every event is written and none is sent

Navigation: ⬅️ [Prompt 4 (Subject): Three exits, and one state nothing can reach](#prompt-4-subject-three-exits-and-one-state-nothing-can-reach) | 📋 [TOC](#table-of-contents) | [Prompt 6 (Subject): One booking, two reviews, one each way](#prompt-6-subject-one-booking-two-reviews-one-each-way) ➡️

[built] 🖼️ rendered 2026-08-28 (`diagrams/scheduling-flows-subject-05-telling-the-outside-world.png`)
Save as: `diagrams/scheduling-flows-subject-05-telling-the-outside-world.png`

<a href="diagrams/scheduling-flows-subject-05-telling-the-outside-world.png"><img src="diagrams/scheduling-flows-subject-05-telling-the-outside-world.png" width="800"
   alt="An outbox row written in blue, and every arrow after it cut in red before it reaches the outside world"></a>

*One unbroken arrow writes the row. Everything from `pending` onward waits on a worker nobody starts, so the globe on the right is never reached.*

Visual thesis: The outbox is complete, the worker is written, and the whole path from row to [webhook](../../../../../Obsidian/Information%20Technology/System%20Design/Messaging/Webhook.md#where-to-learn-this)<sub>[▶1](https://www.youtube.com/watch?v=-4Lid7tBr6Y&t=320s "Hussein Nasser, Webhooks Tutorial with Discord and Vanilla Javascript (fetch api), Example, 5:20 to 15:06, Sends messages to a Discord channel through its we..."), [▶2](https://www.youtube.com/watch?v=x_jjhcDrISk&t=90s "ByteByteGo, Top 3 Things You Should Know About Webhooks!, How webhooks work, 1:30 to 2:00, The mechanism, straight after the chapter on polling and long poll..."), [◆](../../../../../goal-setting/learning/system-design/foundations/plans/20-providers-webhook-and-one-key.md "The providers, the webhook, and one key, system-design/foundations, plan 20. The fake payment provider calls back to the corner shop's payment service by web...")</sub> is cut at the first step because nothing starts the worker.

```
Style: premium system-design infographic. Clean white or very light gray background. Glossy semi-3D icons with soft drop shadows, one icon per component, sitting on subtle rounded platforms. Flows drawn as vivid color-coded directional arrows, each color meaning exactly one kind of traffic, with a small legend inside the image. Solid lines are actual transfers; dashed lines are reserved for control, acknowledgement, retry, and optional paths. Related components grouped inside rounded soft-tinted panels with a short title on the panel. A bold title banner across the top. Official product logos only on components that ARE that product; every other component gets a clean generic glyph. Small cartoon figures or vehicles for external actors (users, clients). Clean sans-serif labels under every icon, short and lowercase-friendly. Depth is relative: only the primary component icons carry dimensionality, containers stay flat and low contrast, and arrows are flat vector overlays above everything. Shadows are soft and directly beneath their object, never dramatic or angled. No glassmorphism, no neon glow, no photorealism, no heavy bevelling, no gradients except subtle material shading inside an icon. Generous spacing, no clutter, no watermark.

Format: landscape 16:9, generated at the largest size available.

Scene. One landscape frame, read strictly left to right, two horizontal bands. The upper band, titled 'what a person pushes', is short and holds only the left third: any state change from the earlier flows, drawn as a small stack of three unlabelled-but-titled event chips, writing into the database cylinder. The database cylinder holds one flat table card, 'OutboxEvent'. Directly to its right, a rounded soft-tinted panel titled 'the delivery path that never starts' holds the five state pills in a left-to-right chain, 'pending', 'processing', 'sent', with 'failed' below 'sent' and 'dead_letter' to the right of 'failed'. Right of that panel sits the WebhookTarget card, and at the far right edge, outside every panel, the outside world. The lower band, titled 'what a job would push', holds two job cards side by side beneath the 'processing' pill. The upper band is filled a very light blue and the lower band a very light warm cream, the same two tints in every image of this set; band titles sit in a small rounded chip at the band's top left.

Cast. Exactly ONE slate-blue cylinder labelled 'SQLite database' holding the 'OutboxEvent' table card. Five state pills in lowercase monospace. One small flat card for WebhookTarget showing two rows, a URL placeholder in monospace and a timeout value. The outside world: a glossy semi-3D globe in soft blue-green with visible continent shapes, and beside it two small rack-mounted server boxes with front vents and a status light each, on one shared platform. Two small flat job cards, the first with a clock face and the second with a gear, each with a monospace command name and each carrying the unplugged-cord badge. All state pills are drawn identically: white fill, thin neutral blue outline, dark lowercase monospace text, no colored fill. The one exception in this whole set is a pill the prompt explicitly calls flat slate grey, which means a state no code writes.

Flows. Deep blue solid arrow, meaning a transition a person pushes: from the event chips into the 'OutboxEvent' table card and on into the 'pending' pill. This is the only unbroken arrow in the image. Muted red cut arrows, meaning a transition only a job can push and no job runs: 'pending' to 'processing', 'processing' to 'sent', 'processing' to 'failed', 'failed' back to 'processing' as the retry, 'failed' to 'dead_letter', 'sent' to WebhookTarget, and WebhookTarget out to the outside world. Every one of those is cut with the dark-red cross in its gap. Two short red cut arrows also rise from the two job cards in the lower band up to the 'processing' pill. A dead transition is drawn as a SOLID muted-red arrow that is physically cut in the middle by a visible gap, with a small dark-red cross sitting in the gap. It is never dashed, because a dashed arrow in this set means a control or acknowledgement path. Every job or worker card that drives a dead transition carries the unplugged-cord badge: a small dark-red two-pin plug with its cord hanging loose, sitting on the card's top-right corner. Legend inside the frame, bottom left.

Text in the image, spelled exactly as written here and nowhere else: title banner 'Written, never sent'; band titles 'what a person pushes' and 'what a job would push'; panel title 'the delivery path that never starts'; 'state change'; 'SQLite database'; 'OutboxEvent'; pills 'pending', 'processing', 'sent', 'failed', 'dead_letter'; 'WebhookTarget'; 'timeout 5s'; 'outside world'; job cards 'dispatch_scheduling_outbox' and 'run_outbox_worker'; one chip spanning both job cards 'nothing runs these'; legend rows 'blue: a person pushes it', 'red cut: no job runs it'.

Exclusions. No Celery, Redis, RabbitMQ, Kafka or SQS logo or glyph: none of them exists in this system. No cron icon and no calendar icon. No second database and no message broker of any kind. No abstract cloud outline standing in for the outside world. No email or bell icons. Also: no duplicated components, no orphan arrows, no arrow terminating in whitespace, no color used without a legend entry, no decorative circuitry or filigree, no invented or misapplied brand logos, no paragraphs of text, no illegible pseudo-code, no crossing arrows where routing could avoid it, no untitled containers, no icon without a label, no perspective distortion applied to arrows, no visual metaphor that contradicts the system's actual semantics, no watermark, no geometric pictogram, circuit symbol, or bare connector line standing in for a real-world physical object the prompt names.
```

Faithfulness note: The arrow from `pending` to `processing` must be the cut red arrow, and every arrow downstream of it (`processing` to `sent`, `processing` to `failed`, `failed` to `dead_letter`, WebhookTarget out to the outside world) must ALSO be drawn cut and red, because none of them can be reached. The only unbroken arrow on this image is the blue one writing a row into `pending`. Both the `dispatch_scheduling_outbox` card and the `run_outbox_worker` card carry the unplugged badge. The outside world is drawn as a recognizable globe with two small rack-mounted server boxes beside it, not as an abstract cloud outline.

### Prompt 6 (Subject): One booking, two reviews, one each way

Navigation: ⬅️ [Prompt 5 (Subject): Every event is written and none is sent](#prompt-5-subject-every-event-is-written-and-none-is-sent) | 📋 [TOC](#table-of-contents) | [Subject capstone: The whole machine, and the half of it that never moves](#subject-capstone-the-whole-machine-and-the-half-of-it-that-never-moves) ➡️

[built] 🖼️ rendered 2026-08-28 (`diagrams/scheduling-flows-subject-06-judging-it-afterwards.png`)
Save as: `diagrams/scheduling-flows-subject-06-judging-it-afterwards.png`

<a href="diagrams/scheduling-flows-subject-06-judging-it-afterwards.png"><img src="diagrams/scheduling-flows-subject-06-judging-it-afterwards.png" width="800"
   alt="Only the completed pill feeds the two review cards, one each way, into a Review table chipped one per side"></a>

*Follow the arrows backwards from the Review table: every path starts at `completed` and nowhere else, and the chip is the database refusing a second review from the same side.*

Visual thesis: A review can only hang off a completed booking, and the database allows exactly one from each side.

```
Style: premium system-design infographic. Clean white or very light gray background. Glossy semi-3D icons with soft drop shadows, one icon per component, sitting on subtle rounded platforms. Flows drawn as vivid color-coded directional arrows, each color meaning exactly one kind of traffic, with a small legend inside the image. Solid lines are actual transfers; dashed lines are reserved for control, acknowledgement, retry, and optional paths. Related components grouped inside rounded soft-tinted panels with a short title on the panel. A bold title banner across the top. Official product logos only on components that ARE that product; every other component gets a clean generic glyph. Small cartoon figures or vehicles for external actors (users, clients). Clean sans-serif labels under every icon, short and lowercase-friendly. Depth is relative: only the primary component icons carry dimensionality, containers stay flat and low contrast, and arrows are flat vector overlays above everything. Shadows are soft and directly beneath their object, never dramatic or angled. No glassmorphism, no neon glow, no photorealism, no heavy bevelling, no gradients except subtle material shading inside an icon. Generous spacing, no clutter, no watermark.

Format: landscape 16:9, generated at the largest size available.

Scene. One landscape frame, read left to right. A rounded soft-tinted panel titled 'judging it afterwards' spans the right two thirds. At the far left, outside the panel, sits a single 'completed' pill carried over from the booking line. One blue arrow crosses from it into the panel. Inside the panel, the organizer persona sits at the top left and the provider persona at the bottom left, facing each other across a vertical gap. Two small review cards sit centrally between them, the upper one flowing organizer to provider, the lower one flowing provider to organizer. To the right of the two cards sits one database cylinder holding a single 'Review' table card with a chip attached.

Cast. The organizer persona in a teal top with a laptop. The provider persona in a warm orange top with a phone and the three-icon role strip beside them showing a microphone, a serving tray and a small building, with one label reading 'artist, vendor or venue'. Two small flat review artifact cards, each showing a row of five small stars with three filled, and a short line of placeholder-free label text beneath. Exactly ONE slate-blue cylinder labelled 'SQLite database' holding the 'Review' table card, which carries a small chip on its corner. One 'completed' state pill in lowercase monospace. All state pills are drawn identically: white fill, thin neutral blue outline, dark lowercase monospace text, no colored fill. The one exception in this whole set is a pill the prompt explicitly calls flat slate grey, which means a state no code writes.

Flows. Deep blue solid arrows, meaning a transition a person pushes: from the 'completed' pill into the panel, from the organizer into the upper review card and on to the provider, from the provider into the lower review card and on to the organizer. Amber solid arrow, meaning a write into the database: from the two review cards into the 'Review' table card. Legend inside the frame, bottom left.

Text in the image, spelled exactly as written here and nowhere else: title banner 'One each way, only after completed'; panel title 'judging it afterwards'; pill 'completed'; 'organizer'; 'provider'; 'artist, vendor or venue'; 'rating 1 to 5'; 'reviewer_type organizer'; 'reviewer_type provider'; 'SQLite database'; 'Review'; chip on the Review card 'one per side'; legend rows 'blue: a person pushes it', 'amber: a write to the database'.

Exclusions. No arrow from any booking state other than 'completed'. No job card, no clock, no unplugged badge, no cut red arrow. No star rating out of ten and no percentage score. No public profile page, no search results, no ranking iconography. No second database. Also: no duplicated components, no orphan arrows, no arrow terminating in whitespace, no color used without a legend entry, no decorative circuitry or filigree, no invented or misapplied brand logos, no paragraphs of text, no illegible pseudo-code, no crossing arrows where routing could avoid it, no untitled containers, no icon without a label, no perspective distortion applied to arrows, no visual metaphor that contradicts the system's actual semantics, no watermark, no geometric pictogram, circuit symbol, or bare connector line standing in for a real-world physical object the prompt names.
```

Faithfulness note: The only pill with an arrow into the Review card is `completed`; no other booking state connects to it. Two review cards appear, one per direction, and the uniqueness rule must be visible as a chip reading 'one per side' attached to the Review table card. The rating must be shown as a 1-to-5 scale, matching the model's `PositiveSmallIntegerField` comment, not a ten-point or percentage scale. No cut red arrow and no job card appear, because no job touches a review.

### Subject capstone: The whole machine, and the half of it that never moves

Navigation: ⬅️ [Prompt 6 (Subject): One booking, two reviews, one each way](#prompt-6-subject-one-booking-two-reviews-one-each-way) | 📋 [TOC](#table-of-contents) | [Process lane](#process-lane) ➡️

[built] 🖼️ rendered 2026-08-29 (`diagrams/scheduling-flows-subject-07-capstone.png`)
Save as: `diagrams/scheduling-flows-subject-07-capstone.png`

<a href="diagrams/scheduling-flows-subject-07-capstone.png"><img src="diagrams/scheduling-flows-subject-07-capstone.png" width="800"
   alt="Six phase panels over one SQLite database, with five unplugged jobs below and the outside world cut off"></a>

*Read the band gap. Everything above it works, everything below it is written and never started, and the only thing crossing the gap is a cut arrow.*

Visual thesis: Everything a person pushes works and everything a timer would push is dead, and the two halves are stacked so the split is the first thing you see.

```
Style: premium system-design infographic. Clean white or very light gray background. Glossy semi-3D icons with soft drop shadows, one icon per component, sitting on subtle rounded platforms. Flows drawn as vivid color-coded directional arrows, each color meaning exactly one kind of traffic, with a small legend inside the image. Solid lines are actual transfers; dashed lines are reserved for control, acknowledgement, retry, and optional paths. Related components grouped inside rounded soft-tinted panels with a short title on the panel. A bold title banner across the top. Official product logos only on components that ARE that product; every other component gets a clean generic glyph. Small cartoon figures or vehicles for external actors (users, clients). Clean sans-serif labels under every icon, short and lowercase-friendly. Depth is relative: only the primary component icons carry dimensionality, containers stay flat and low contrast, and arrows are flat vector overlays above everything. Shadows are soft and directly beneath their object, never dramatic or angled. No glassmorphism, no neon glow, no photorealism, no heavy bevelling, no gradients except subtle material shading inside an icon. Generous spacing, no clutter, no watermark.

Format: landscape 16:9, generated at the largest size available.

Scene. One wide landscape frame, read left to right, split into two horizontal bands by a visibly wide gap, the upper band roughly two thirds of the height. The upper band is filled a very light blue and the lower band a very light warm cream; band titles sit in a small rounded chip at each band's top left. The upper band, titled 'what a person pushes: this all works', runs left to right through six rounded soft-tinted phase panels, in order: 'find and hold', 'ask and answer', 'the booking', 'change or end', 'tell the world', 'judge it'. Each phase panel is EMPTY except for its title and one small caption line beneath the title giving its state count, and the fourth panel additionally holds one flat grey pill. No other pills, icons, pictograms or artwork appear inside any panel. The organizer persona stands at the far left of the upper band, the provider persona sits above the second and third panels, and the outside world sits at the far right of the upper band. One long database cylinder sits beneath the panels, spanning their width, with eight small flat table cards in a row inside it. The lower band, titled 'what a job would push: none of it runs', holds five small flat cards in a row, each sitting directly beneath the panel whose transitions it would drive. A bold title banner spans the top of the frame; a legend sits inside the lower band's left.

Cast. The organizer persona in a teal top with a laptop. The provider persona in a warm orange top with a phone and the three-icon role strip beside them showing a microphone, a serving tray and a small building, with one label reading 'artist, vendor or venue'. Exactly ONE slate-blue cylinder labelled 'SQLite database' containing eight flat monospace table cards. State pills as small lowercase monospace badges inside their phase panels. The outside world as a glossy globe with two small rack-mounted server boxes beside it on one platform. Five small flat cards in the lower band, four with clock faces and one with a gear, each with a monospace command name and each carrying the unplugged-cord badge. All state pills are drawn identically: white fill, thin neutral blue outline, dark lowercase monospace text, no colored fill. The one exception in this whole set is a pill the prompt explicitly calls flat slate grey, which means a state no code writes.

Flows. Deep blue solid arrows, meaning a transition a person pushes, run left to right along the upper band from the organizer into 'find and hold' and then panel to panel, each arrow starting on one panel's right edge and ending on the next panel's left edge, finishing at the 'judge it' panel. The blue route STOPS at 'judge it' and never touches the outside world. Amber solid arrows, meaning a write into the database, drop straight down from each panel's bottom edge onto the cylinder beneath it, one per panel, each ending on the cylinder. Muted red cut arrows, meaning a transition only a job can push and no job runs: one rises from each of the five job cards, crosses the band gap, and ENDS ON THE BOTTOM EDGE OF THE PANEL ABOVE IT, touching that panel; each is cut by a gap with a dark-red cross in the gap. One further muted red cut arrow runs from the right edge of the 'tell the world' panel to the outside world, cut the same way, because no webhook is ever delivered. Every arrow in this image starts on an object and ends on an object; none stops in empty space. The grey pill in 'change or end' has no arrow of any kind reaching it, and the space around it stays empty.

Text in the image, spelled exactly as written here and nowhere else: title banner 'People push it, timers do not'; band titles 'what a person pushes: this all works' and 'what a job would push: none of it runs'; 'organizer'; 'provider'; 'artist, vendor or venue'; 'SQLite database'; 'outside world'. The six panel titles and their caption lines read: 'find and hold' with '4 states', 'ask and answer' with '7 states', 'the booking' with '4 states', 'change or end' with '4 states', 'tell the world' with '5 states', 'judge it' with '2 reviews'. The one grey pill reads 'expired' with a chip beneath it reading 'no code writes this'. The eight table cards read 'MarketplaceResource', 'AvailabilitySlot', 'CheckoutSession', 'BookingRequest', 'Booking', 'OutboxEvent', 'IdempotencyRecord', 'Review'. The five job cards read 'expire_checkout_holds', 'expire_draft_holds', 'expire_pending_booking_requests', 'dispatch_scheduling_outbox', 'run_outbox_worker'; one chip in the lower band reads 'no cron, no celery, no supervisor'; legend rows 'blue: a person pushes it', 'amber: a write to the database', 'red cut: code exists, nothing runs it', 'grey, no arrow: no code writes it', 'one database, SQLite'.

Exclusions. No state pills inside any panel except the single grey 'expired' one. No magnifier, speech bubble, calendar, clipboard, megaphone, star, refresh or cursor icon inside a panel. No arrow may end in empty space. No blue arrow may touch the outside world. No dashed red arrow: a dead transition is solid and cut. No object that did not appear in one of the six earlier images. No second database, no replica, no cache, no broker. No Celery, Redis, cron, systemd or Kubernetes logo or glyph. No blue arrow anywhere in the lower band and no red arrow inside the upper band. No arrow of any kind reaching the grey 'expired' pill. No three separate provider people. Also: no duplicated components, no orphan arrows, no arrow terminating in whitespace, no color used without a legend entry, no decorative circuitry or filigree, no invented or misapplied brand logos, no paragraphs of text, no illegible pseudo-code, no crossing arrows where routing could avoid it, no untitled containers, no icon without a label, no perspective distortion applied to arrows, no visual metaphor that contradicts the system's actual semantics, no watermark, no geometric pictogram, circuit symbol, or bare connector line standing in for a real-world physical object the prompt names.
```

Faithfulness note: Every object in this image appeared in one of the six earlier images and nothing new is introduced. Exactly one database cylinder holds all eight table cards. The upper band holds only blue arrows and the lower band holds only red cut arrows: no blue arrow crosses into the lower band and no red arrow runs inside the upper band. All four job cards and the worker card carry the unplugged badge. The grey `expired` booking pill still has no arrow reaching it. The provider is one persona with a type label. The legend carries five rows and the two failure meanings are distinguished: red cut for code that nothing runs, grey with no arrow for a state no code writes.

## Process lane

Navigation: ⬅️ [Subject capstone: The whole machine, and the half of it that never moves](#subject-capstone-the-whole-machine-and-the-half-of-it-that-never-moves) | 📋 [TOC](#table-of-contents) | [Prompt 1 (Process): Steps 1 to 3: the search that reserves](#prompt-1-process-steps-1-to-3-the-search-that-reserves) ➡️

How one booking MOVES: the same cast, the same glyphs, the same four colors, with numbered step
badges and phase containers added. The direction does not change between lanes.

History: `diagrams/process-versions/`. This lane is regenerated whole, never patched.

Six pieces, one per flow family, closed by the process capstone. The eighteen steps are one
continuous numbering across all six, so a reader who arrives at image four knows where they are.

### Prompt 1 (Process): Steps 1 to 3: the search that reserves

Navigation: ⬅️ [Process lane](#process-lane) | 📋 [TOC](#table-of-contents) | [Prompt 2 (Process): Steps 4 to 6: the ask crosses to the provider](#prompt-2-process-steps-4-to-6-the-ask-crosses-to-the-provider) ➡️

[built] 🖼️ rendered 2026-08-28 (`diagrams/scheduling-flows-process-01-finding-and-holding.png`)
Save as: `diagrams/scheduling-flows-process-01-finding-and-holding.png`

<a href="diagrams/scheduling-flows-process-01-finding-and-holding.png"><img src="diagrams/scheduling-flows-process-01-finding-and-holding.png" width="800"
   alt="Steps 1 to 3 along one row of tables, with capacity_reserved changing from 2 to 3 and a 30 minute hold nothing ever ends"></a>

*Step 3 is where searching stops being free: the counter under it moves from 2 to 3, and the only thing that would move it back is the unplugged card below.*

Visual thesis: Searching is free, but the moment the organizer starts checkout a number on a row changes and someone else stops seeing that time.

```
Style: premium system-design infographic. Clean white or very light gray background. Glossy semi-3D icons with soft drop shadows, one icon per component, sitting on subtle rounded platforms. Flows drawn as vivid color-coded directional arrows, each color meaning exactly one kind of traffic, with a small legend inside the image. Solid lines are actual transfers; dashed lines are reserved for control, acknowledgement, retry, and optional paths. Related components grouped inside rounded soft-tinted panels with a short title on the panel. A bold title banner across the top. Official product logos only on components that ARE that product; every other component gets a clean generic glyph. Small cartoon figures or vehicles for external actors (users, clients). Clean sans-serif labels under every icon, short and lowercase-friendly. Depth is relative: only the primary component icons carry dimensionality, containers stay flat and low contrast, and arrows are flat vector overlays above everything. Shadows are soft and directly beneath their object, never dramatic or angled. No glassmorphism, no neon glow, no photorealism, no heavy bevelling, no gradients except subtle material shading inside an icon. Generous spacing, no clutter, no watermark.

Format: landscape 16:9, generated at the largest size available.

Scene. One landscape frame, read strictly left to right, two horizontal bands. Upper band titled 'what a person pushes'. The organizer persona at the far left, then a route of three numbered stops running rightward, each stop a small platform carrying the table card it touches: stop 1 'MarketplaceResource', stop 2 'AvailabilitySlot', stop 3 'CheckoutSession'. All three platforms sit inside one database cylinder drawn wide and low behind them, so the route visibly runs through the single database. A countdown chip hangs beneath stop 3. To the right of stop 3, the 'active' state pill. The lower band, titled 'what a job would push', holds the one job card beneath the countdown chip, with a cut red arrow rising to a greyed 'expired' pill drawn beside 'active'. The upper band is filled a very light blue and the lower band a very light warm cream, the same two tints in every image of this set; band titles sit in a small rounded chip at the band's top left.

Cast. The organizer persona in a teal top with a laptop. Exactly ONE wide slate-blue database cylinder labelled 'SQLite database' with the three table cards sitting on platforms inside it. Numbered step badges: small deep-blue filled circles reading 1, 2 and 3, one attached to each platform's top-left corner. Two state pills. One countdown chip: a small rounded card with a stopwatch and a monospace value. One small flat job card with a clock face, a monospace command name and the unplugged-cord badge. All state pills are drawn identically: white fill, thin neutral blue outline, dark lowercase monospace text, no colored fill. The one exception in this whole set is a pill the prompt explicitly calls flat slate grey, which means a state no code writes.

Flows. Deep blue solid route arrow, meaning a transition a person pushes, running from the organizer through stop 1 to stop 2 to stop 3 and on to the 'active' pill: one continuous thick line, not three separate arrows. Amber solid arrow, meaning a write into the database: a short arrow from stop 3 back to the `capacity_reserved` readout on stop 2, with the before and after values drawn either side of it. Muted red cut arrow from the job card up to the greyed 'expired' pill. A dead transition is drawn as a SOLID muted-red arrow that is physically cut in the middle by a visible gap, with a small dark-red cross sitting in the gap. It is never dashed, because a dashed arrow in this set means a control or acknowledgement path. Every job or worker card that drives a dead transition carries the unplugged-cord badge: a small dark-red two-pin plug with its cord hanging loose, sitting on the card's top-right corner. Legend inside the frame, bottom left.

Text in the image, spelled exactly as written here and nowhere else: title banner 'Checkout is what reserves'; band titles 'what a person pushes' and 'what a job would push'; 'organizer'; 'SQLite database'; step badges '1', '2', '3'; 'MarketplaceResource'; 'AvailabilitySlot'; 'CheckoutSession'; 'capacity_reserved 2' as the before value and 'capacity_reserved 3' as the after value; countdown chip 'hold_minutes 30'; pills 'active', 'expired'; job card 'expire_checkout_holds'; chip 'nothing runs this'; legend rows 'blue: a person pushes it', 'amber: a write to the database', 'red cut: no job runs it'.

Exclusions. No second database. No search engine, index or magnifying-glass service glyph: search reads the same one database. No cron or Celery iconography. No payment step: nothing is paid at this stage. No step badge above 3 on this image. Also: no duplicated components, no orphan arrows, no arrow terminating in whitespace, no color used without a legend entry, no decorative circuitry or filigree, no invented or misapplied brand logos, no paragraphs of text, no illegible pseudo-code, no crossing arrows where routing could avoid it, no untitled containers, no icon without a label, no perspective distortion applied to arrows, no visual metaphor that contradicts the system's actual semantics, no watermark, no geometric pictogram, circuit symbol, or bare connector line standing in for a real-world physical object the prompt names.
```

Faithfulness note: Badges 1, 2 and 3 must sit in that order along the route and each must touch a named object: 1 on the MarketplaceResource card, 2 on the AvailabilitySlot card, 3 on the CheckoutSession card. The `capacity_reserved` readout must be shown changing from 2 to 3 between badge 2 and badge 3, drawn as a before value and an after value, not as a single static number. The timer starting at badge 3 must be drawn as a countdown chip reading `hold_minutes 30` with the cut red arrow leaving it, and the `expire_checkout_holds` card must carry the unplugged badge.

### Prompt 2 (Process): Steps 4 to 6: the ask crosses to the provider

Navigation: ⬅️ [Prompt 1 (Process): Steps 1 to 3: the search that reserves](#prompt-1-process-steps-1-to-3-the-search-that-reserves) | 📋 [TOC](#table-of-contents) | [Prompt 3 (Process): Steps 7 to 10: the only stretch with no timer in it](#prompt-3-process-steps-7-to-10-the-only-stretch-with-no-timer-in-it) ➡️

[built] 🖼️ rendered 2026-08-28 (`diagrams/scheduling-flows-process-02-asking-and-being-answered.png`)
Save as: `diagrams/scheduling-flows-process-02-asking-and-being-answered.png`

<a href="diagrams/scheduling-flows-process-02-asking-and-being-answered.png"><img src="diagrams/scheduling-flows-process-02-asking-and-being-answered.png" width="800"
   alt="Steps 4 to 6 crossing from the organizer to the provider at the handover, with three live answers and one dead timeout"></a>

*Badge 5 is the last thing the organizer touches. Everything right of the handover arrow belongs to the provider, and the only other way out is the cut arrow below.*

Visual thesis: The request leaves the organizer's hands at step 5 and the next move belongs entirely to the provider.

```
Style: premium system-design infographic. Clean white or very light gray background. Glossy semi-3D icons with soft drop shadows, one icon per component, sitting on subtle rounded platforms. Flows drawn as vivid color-coded directional arrows, each color meaning exactly one kind of traffic, with a small legend inside the image. Solid lines are actual transfers; dashed lines are reserved for control, acknowledgement, retry, and optional paths. Related components grouped inside rounded soft-tinted panels with a short title on the panel. A bold title banner across the top. Official product logos only on components that ARE that product; every other component gets a clean generic glyph. Small cartoon figures or vehicles for external actors (users, clients). Clean sans-serif labels under every icon, short and lowercase-friendly. Depth is relative: only the primary component icons carry dimensionality, containers stay flat and low contrast, and arrows are flat vector overlays above everything. Shadows are soft and directly beneath their object, never dramatic or angled. No glassmorphism, no neon glow, no photorealism, no heavy bevelling, no gradients except subtle material shading inside an icon. Generous spacing, no clutter, no watermark.

Format: landscape 16:9, generated at the largest size available.

Scene. One landscape frame, read left to right, two horizontal bands. Upper band titled 'what a person pushes'. The organizer persona at the far left and the provider persona at the far right. The route runs from the organizer through numbered stop 4 carrying the 'draft' pill, then stop 5 carrying the 'pending' pill, then crosses a visibly wider gap labelled 'the handover' and arrives at the provider. From the provider, numbered stop 6 fans into three pills stacked vertically: 'approved', 'declined', 'counter_proposed', with a return arrow from 'counter_proposed' back to stop 5. A 'withdrawn' pill sits below stop 5 with a short blue arrow from the organizer. One database cylinder sits low and wide behind the route with the 'BookingRequest' table card in it. Lower band, titled 'what a job would push', holds one job card beneath a greyed 'expired' pill.

Cast. The organizer persona in a teal top with a laptop. The provider persona in a warm orange top with a phone and the three-icon role strip showing a microphone, a serving tray and a small building, one label naming all three. Exactly ONE slate-blue cylinder labelled 'SQLite database' holding the 'BookingRequest' table card. Numbered step badges 4, 5 and 6 as small deep-blue filled circles. Six state pills. One small flat job card with a clock face, a monospace command name and the unplugged-cord badge. All state pills are drawn identically: white fill, thin neutral blue outline, dark lowercase monospace text, no colored fill. The one exception in this whole set is a pill the prompt explicitly calls flat slate grey, which means a state no code writes.

Flows. Deep blue solid route arrow, meaning a transition a person pushes, running organizer to stop 4 to stop 5, across the handover gap to the provider, then fanning from stop 6 into the three answer pills; plus the return arrow from 'counter_proposed' to stop 5 and the short arrow from the organizer to 'withdrawn'. Amber solid arrow, meaning a write into the database, from the route down into the 'BookingRequest' table card. Muted red cut arrow from the job card up to the greyed 'expired' pill. A dead transition is drawn as a SOLID muted-red arrow that is physically cut in the middle by a visible gap, with a small dark-red cross sitting in the gap. It is never dashed, because a dashed arrow in this set means a control or acknowledgement path. Every job or worker card that drives a dead transition carries the unplugged-cord badge: a small dark-red two-pin plug with its cord hanging loose, sitting on the card's top-right corner. Legend inside the frame, bottom left.

Text in the image, spelled exactly as written here and nowhere else: title banner 'The next move is theirs'; band titles 'what a person pushes' and 'what a job would push'; 'organizer'; 'provider'; 'artist, vendor or venue'; gap label 'the handover'; step badges '4', '5', '6'; pills 'draft', 'pending', 'approved', 'declined', 'counter_proposed', 'withdrawn', 'expired'; 'SQLite database'; 'BookingRequest'; job card 'expire_pending_booking_requests'; chip 'nothing runs this'; legend rows 'blue: a person pushes it', 'amber: a write to the database', 'red cut: no job runs it'.

Exclusions. No three separate provider people. No chat, email or push-notification iconography. No second database. No cron or Celery glyph. No step badge outside the range 4 to 6 on this image. Also: no duplicated components, no orphan arrows, no arrow terminating in whitespace, no color used without a legend entry, no decorative circuitry or filigree, no invented or misapplied brand logos, no paragraphs of text, no illegible pseudo-code, no crossing arrows where routing could avoid it, no untitled containers, no icon without a label, no perspective distortion applied to arrows, no visual metaphor that contradicts the system's actual semantics, no watermark, no geometric pictogram, circuit symbol, or bare connector line standing in for a real-world physical object the prompt names.
```

Faithfulness note: Badge 4 must sit on the `draft` pill, badge 5 on `pending`, badge 6 on the provider's three-way answer. The handover must be visible: badge 5 is the last thing the organizer touches and badge 6 is the first thing the provider touches, and the two personas sit on opposite sides of the frame with the route crossing between them. The three answers `approved`, `declined` and `counter_proposed` must all be drawn as blue live arrows from the provider. The `expired` pill takes only the cut red arrow from `expire_pending_booking_requests`, which carries the unplugged badge.

### Prompt 3 (Process): Steps 7 to 10: the only stretch with no timer in it

Navigation: ⬅️ [Prompt 2 (Process): Steps 4 to 6: the ask crosses to the provider](#prompt-2-process-steps-4-to-6-the-ask-crosses-to-the-provider) | 📋 [TOC](#table-of-contents) | [Prompt 4 (Process): Steps 11 to 13: three ways off the line](#prompt-4-process-steps-11-to-13-three-ways-off-the-line) ➡️

[built] 🖼️ rendered 2026-08-28 (`diagrams/scheduling-flows-process-03-hold-to-completed.png`)
Save as: `diagrams/scheduling-flows-process-03-hold-to-completed.png`

<a href="diagrams/scheduling-flows-process-03-hold-to-completed.png"><img src="diagrams/scheduling-flows-process-03-hold-to-completed.png" width="800"
   alt="Steps 7 to 10 along one line from hold to completed, each badge tied to the person who pushes it, over an empty job band"></a>

*The empty lower band is the claim: four steps in a row and not one of them waits on anything but a person.*

Visual thesis: From hold to completed, every step is somebody clicking something, which is exactly why this stretch works today.

```
Style: premium system-design infographic. Clean white or very light gray background. Glossy semi-3D icons with soft drop shadows, one icon per component, sitting on subtle rounded platforms. Flows drawn as vivid color-coded directional arrows, each color meaning exactly one kind of traffic, with a small legend inside the image. Solid lines are actual transfers; dashed lines are reserved for control, acknowledgement, retry, and optional paths. Related components grouped inside rounded soft-tinted panels with a short title on the panel. A bold title banner across the top. Official product logos only on components that ARE that product; every other component gets a clean generic glyph. Small cartoon figures or vehicles for external actors (users, clients). Clean sans-serif labels under every icon, short and lowercase-friendly. Depth is relative: only the primary component icons carry dimensionality, containers stay flat and low contrast, and arrows are flat vector overlays above everything. Shadows are soft and directly beneath their object, never dramatic or angled. No glassmorphism, no neon glow, no photorealism, no heavy bevelling, no gradients except subtle material shading inside an icon. Generous spacing, no clutter, no watermark.

Format: landscape 16:9, generated at the largest size available.

Scene. One landscape frame, read strictly left to right, two horizontal bands. Upper band titled 'what a person pushes'. A single continuous route runs the full width through four numbered stops carrying the pills 'hold', 'confirmed', 'in_progress', 'completed'. Two short incoming arrows join the route just before stop 7, one from a small 'CheckoutSession' card and one from a small 'BookingRequest' card. The organizer persona sits beneath stops 7 and 8, the provider persona beneath stops 9 and 10, each with a short dotted leader to the stop they push. One wide database cylinder sits low behind the route with the 'Booking' table card in it. The lower band is drawn as an empty tinted strip carrying only its title text. The upper band is filled a very light blue and the lower band a very light warm cream, the same two tints in every image of this set; band titles sit in a small rounded chip at the band's top left.

Cast. The organizer persona in a teal top with a laptop. The provider persona in a warm orange top with a phone and the three-icon role strip beside them showing a microphone, a serving tray and a small building, with one label reading 'artist, vendor or venue'. Exactly ONE slate-blue cylinder labelled 'SQLite database' holding the 'Booking' table card, with the 'CheckoutSession' and 'BookingRequest' cards visible at its left edge. Numbered step badges 7, 8, 9 and 10 as small deep-blue filled circles. Four state pills in lowercase monospace. All state pills are drawn identically: white fill, thin neutral blue outline, dark lowercase monospace text, no colored fill. The one exception in this whole set is a pill the prompt explicitly calls flat slate grey, which means a state no code writes.

Flows. Deep blue solid route arrow, meaning a transition a person pushes, running through all four stops as one continuous line, plus the two short joining arrows into stop 7. Amber solid arrow, meaning a write into the database, dropping from the route into the 'Booking' table card. Thin dotted grey leaders from each persona to the stop they push: these are labels, not flows. No red arrow of any kind appears in this image. Legend inside the frame, bottom left, including a row saying so.

Text in the image, spelled exactly as written here and nowhere else: title banner 'No timer touches this stretch'; band titles 'what a person pushes' and 'what a job would push: nothing here'; step badges '7', '8', '9', '10'; pills 'hold', 'confirmed', 'in_progress', 'completed'; joining arrow labels 'source instant' and 'source request'; 'organizer'; 'provider'; 'SQLite database'; 'Booking'; 'CheckoutSession'; 'BookingRequest'; legend rows 'blue: a person pushes it', 'amber: a write to the database', 'no red: nothing waits on a job'.

Exclusions. No job card, clock, countdown chip, unplugged badge or cut arrow anywhere on this image. No cancelled or disputed pill: they belong to the next image. No second database. No money or invoice iconography. Also: no duplicated components, no orphan arrows, no arrow terminating in whitespace, no color used without a legend entry, no decorative circuitry or filigree, no invented or misapplied brand logos, no paragraphs of text, no illegible pseudo-code, no crossing arrows where routing could avoid it, no untitled containers, no icon without a label, no perspective distortion applied to arrows, no visual metaphor that contradicts the system's actual semantics, no watermark, no geometric pictogram, circuit symbol, or bare connector line standing in for a real-world physical object the prompt names.
```

Faithfulness note: Badges 7, 8, 9 and 10 must sit on `hold`, `confirmed`, `in_progress` and `completed` in that order along one continuous route. Each badge must have a persona attached by a short leader naming who pushes it. The lower band must be visibly EMPTY apart from its title, and the title must say so: no job card appears on this image. `hold` must show its two possible origins as two short incoming arrows labelled by source.

### Prompt 4 (Process): Steps 11 to 13: three ways off the line

Navigation: ⬅️ [Prompt 3 (Process): Steps 7 to 10: the only stretch with no timer in it](#prompt-3-process-steps-7-to-10-the-only-stretch-with-no-timer-in-it) | 📋 [TOC](#table-of-contents) | [Prompt 5 (Process): Steps 14 to 16: the steps that never start](#prompt-5-process-steps-14-to-16-the-steps-that-never-start) ➡️

[built] 🖼️ rendered 2026-08-28 (`diagrams/scheduling-flows-process-04-changing-or-ending.png`)
Save as: `diagrams/scheduling-flows-process-04-changing-or-ending.png`

<a href="diagrams/scheduling-flows-process-04-changing-or-ending.png"><img src="diagrams/scheduling-flows-process-04-changing-or-ending.png" width="800"
   alt="Steps 11 to 13 leaving confirmed three ways, with only the reschedule branch curving back, beside a grey expired pill nothing reaches"></a>

*Follow badge 11 out and back: it is the only branch that returns. The grey pill on the right is reached by nothing at all.*

Visual thesis: A confirmed booking can be pushed off its line three ways, and only the reschedule comes back.

```
Style: premium system-design infographic. Clean white or very light gray background. Glossy semi-3D icons with soft drop shadows, one icon per component, sitting on subtle rounded platforms. Flows drawn as vivid color-coded directional arrows, each color meaning exactly one kind of traffic, with a small legend inside the image. Solid lines are actual transfers; dashed lines are reserved for control, acknowledgement, retry, and optional paths. Related components grouped inside rounded soft-tinted panels with a short title on the panel. A bold title banner across the top. Official product logos only on components that ARE that product; every other component gets a clean generic glyph. Small cartoon figures or vehicles for external actors (users, clients). Clean sans-serif labels under every icon, short and lowercase-friendly. Depth is relative: only the primary component icons carry dimensionality, containers stay flat and low contrast, and arrows are flat vector overlays above everything. Shadows are soft and directly beneath their object, never dramatic or angled. No glassmorphism, no neon glow, no photorealism, no heavy bevelling, no gradients except subtle material shading inside an icon. Generous spacing, no clutter, no watermark.

Format: landscape 16:9, generated at the largest size available.

Scene. One landscape frame, read left to right, two horizontal bands. Upper band titled 'what a person pushes'. The mainline route enters from the left carrying the 'confirmed' pill as the focal point. Three numbered branch arrows leave it: badge 11 curving up to 'reschedule_pending' and looping back down onto the mainline at 'confirmed', badge 12 going down to a terminating 'cancelled' pill, badge 13 going down to a terminating 'disputed' pill. Failure branches go downward, the loop goes upward. Far right, separated by a wide empty gap, the grey 'expired' pill sits alone. The organizer persona beneath badge 12, the provider persona beneath badge 13. One wide database cylinder low behind the route with the 'Booking' table card in it. Lower band drawn as an empty tinted strip carrying only its title.

Cast. The organizer persona in a teal top with a laptop. The provider persona in a warm orange top with a phone and the three-icon role strip beside them showing a microphone, a serving tray and a small building, with one label reading 'artist, vendor or venue'. Exactly ONE slate-blue cylinder labelled 'SQLite database' holding the 'Booking' table card. Numbered step badges 11, 12 and 13 as small deep-blue filled circles sitting on the arrows themselves. Five state pills, four colored to their arrows and one, 'expired', flat slate grey with a faded edge and a small grey chip beneath it. All state pills are drawn identically: white fill, thin neutral blue outline, dark lowercase monospace text, no colored fill. The one exception in this whole set is a pill the prompt explicitly calls flat slate grey, which means a state no code writes.

Flows. Deep blue solid arrows, meaning a transition a person pushes: the mainline in from the left, the reschedule loop up and back, and the two terminating branches down. Amber solid arrow, meaning a write into the database, from the route into the 'Booking' table card. Nothing at all touches the grey 'expired' pill: no arrow, no leader, no line, and the white space around it stays empty. No cut red arrow appears in this image. Legend inside the frame, bottom left.

Text in the image, spelled exactly as written here and nowhere else: title banner 'Only the reschedule comes back'; band titles 'what a person pushes' and 'what a job would push: nothing here'; step badges '11', '12', '13'; pills 'confirmed', 'reschedule_pending', 'cancelled', 'disputed', 'expired'; chip under the grey pill 'no code writes this'; 'organizer'; 'provider'; 'SQLite database'; 'Booking'; legend rows 'blue: a person pushes it', 'amber: a write to the database', 'grey, no arrow: unreachable state'.

Exclusions. No arrow, leader or connector of any kind reaching the grey 'expired' pill. No job card, clock, unplugged badge or cut red arrow. No refund, legal or money iconography. No second database. Also: no duplicated components, no orphan arrows, no arrow terminating in whitespace, no color used without a legend entry, no decorative circuitry or filigree, no invented or misapplied brand logos, no paragraphs of text, no illegible pseudo-code, no crossing arrows where routing could avoid it, no untitled containers, no icon without a label, no perspective distortion applied to arrows, no visual metaphor that contradicts the system's actual semantics, no watermark, no geometric pictogram, circuit symbol, or bare connector line standing in for a real-world physical object the prompt names.
```

Faithfulness note: Badges 11, 12 and 13 must sit on the transitions out of `confirmed`, not on the destination pills. The reschedule branch must visibly rejoin the mainline at `confirmed`; the cancelled and disputed branches must terminate. The grey `expired` pill sits off the route with no arrow reaching it and carries the chip 'no code writes this'. The lower band is empty apart from its title, because no job drives any of these three.

### Prompt 5 (Process): Steps 14 to 16: the steps that never start

Navigation: ⬅️ [Prompt 4 (Process): Steps 11 to 13: three ways off the line](#prompt-4-process-steps-11-to-13-three-ways-off-the-line) | 📋 [TOC](#table-of-contents) | [Prompt 6 (Process): Steps 17 and 18: the last two clicks](#prompt-6-process-steps-17-and-18-the-last-two-clicks) ➡️

[built] 🖼️ rendered 2026-08-28 (`diagrams/scheduling-flows-process-05-telling-the-outside-world.png`)
Save as: `diagrams/scheduling-flows-process-05-telling-the-outside-world.png`

<a href="diagrams/scheduling-flows-process-05-telling-the-outside-world.png"><img src="diagrams/scheduling-flows-process-05-telling-the-outside-world.png" width="800"
   alt="Step 14 written in live blue, then steps 15 and 16 hollow and every arrow after them cut in red all the way to the globe"></a>

*Badge 14 is filled and every badge after it is hollow. That is where one booking's journey stops, eighteen steps into an eighteen step line.*

Visual thesis: Every step so far ended in a row being written, and step 14 is where the booking stops moving, because step 15 needs a worker nobody starts.

```
Style: premium system-design infographic. Clean white or very light gray background. Glossy semi-3D icons with soft drop shadows, one icon per component, sitting on subtle rounded platforms. Flows drawn as vivid color-coded directional arrows, each color meaning exactly one kind of traffic, with a small legend inside the image. Solid lines are actual transfers; dashed lines are reserved for control, acknowledgement, retry, and optional paths. Related components grouped inside rounded soft-tinted panels with a short title on the panel. A bold title banner across the top. Official product logos only on components that ARE that product; every other component gets a clean generic glyph. Small cartoon figures or vehicles for external actors (users, clients). Clean sans-serif labels under every icon, short and lowercase-friendly. Depth is relative: only the primary component icons carry dimensionality, containers stay flat and low contrast, and arrows are flat vector overlays above everything. Shadows are soft and directly beneath their object, never dramatic or angled. No glassmorphism, no neon glow, no photorealism, no heavy bevelling, no gradients except subtle material shading inside an icon. Generous spacing, no clutter, no watermark.

Format: landscape 16:9, generated at the largest size available.

Scene. One landscape frame, read strictly left to right, two horizontal bands. Upper band titled 'what a person pushes'. The route enters from the left carrying a small stack of event chips, reaches numbered stop 14 sitting on the 'OutboxEvent' table card inside one wide database cylinder, and sets the 'pending' pill. The route then STOPS: a visible full stop, drawn as a short red bar across the route with a small label. Beyond it, greyed and faded, sit numbered stop 15 on the 'processing' pill and numbered stop 16 on the 'sent' pill, then the WebhookTarget card, then the outside world at the far right edge. Below the greyed stretch sit the 'failed' and 'dead_letter' pills, also greyed. The lower band, titled 'what a job would push', holds the two job cards beneath stop 15. The upper band is filled a very light blue and the lower band a very light warm cream, the same two tints in every image of this set; band titles sit in a small rounded chip at the band's top left.

Cast. Exactly ONE wide slate-blue cylinder labelled 'SQLite database' holding the 'OutboxEvent' table card. Five state pills, the first live and the other four greyed. Numbered step badges: 14 as a filled deep-blue circle, 15 and 16 as hollow grey circles with grey numerals. One small flat WebhookTarget card showing a URL placeholder and a timeout value in monospace. The outside world: a glossy globe in soft blue-green with visible continent shapes, and two small rack-mounted server boxes with front vents and one status light each on a shared platform, both drawn faded. Two small flat job cards, one with a clock and one with a gear, each with a monospace command name and the unplugged-cord badge. All state pills are drawn identically: white fill, thin neutral blue outline, dark lowercase monospace text, no colored fill. The one exception in this whole set is a pill the prompt explicitly calls flat slate grey, which means a state no code writes.

Flows. Deep blue solid route arrow, meaning a transition a person pushes, from the event chips through stop 14 into the 'pending' pill, ending at the red stop bar. Muted red cut arrows, meaning a transition only a job can push and no job runs, for every remaining connection: 'pending' to 'processing', 'processing' to 'sent', 'processing' to 'failed', 'failed' back to 'processing', 'failed' to 'dead_letter', 'sent' to WebhookTarget, WebhookTarget to the outside world, and both job cards up to stop 15. A dead transition is drawn as a SOLID muted-red arrow that is physically cut in the middle by a visible gap, with a small dark-red cross sitting in the gap. It is never dashed, because a dashed arrow in this set means a control or acknowledgement path. Every job or worker card that drives a dead transition carries the unplugged-cord badge: a small dark-red two-pin plug with its cord hanging loose, sitting on the card's top-right corner. Legend inside the frame, bottom left.

Text in the image, spelled exactly as written here and nowhere else: title banner 'The booking stops here'; band titles 'what a person pushes' and 'what a job would push'; step badges '14', '15', '16'; label on the red stop bar 'no worker runs'; 'state change'; 'SQLite database'; 'OutboxEvent'; pills 'pending', 'processing', 'sent', 'failed', 'dead_letter'; 'WebhookTarget'; 'timeout 5s'; 'outside world'; job cards 'dispatch_scheduling_outbox' and 'run_outbox_worker'; chip spanning both 'nothing runs these'; legend rows 'blue: a person pushes it', 'red cut: no job runs it', 'greyed step: never executes'.

Exclusions. No Celery, Redis, RabbitMQ, Kafka or SQS logo or glyph. No cron or systemd icon. No second database and no broker. No abstract cloud outline for the outside world. No live-looking green success ticks anywhere past the red stop bar. Also: no duplicated components, no orphan arrows, no arrow terminating in whitespace, no color used without a legend entry, no decorative circuitry or filigree, no invented or misapplied brand logos, no paragraphs of text, no illegible pseudo-code, no crossing arrows where routing could avoid it, no untitled containers, no icon without a label, no perspective distortion applied to arrows, no visual metaphor that contradicts the system's actual semantics, no watermark, no geometric pictogram, circuit symbol, or bare connector line standing in for a real-world physical object the prompt names.
```

Faithfulness note: Badge 14 must sit on the write into `pending` and be drawn in live blue; badges 15 and 16 must be drawn greyed out with their arrows cut in red, because those steps never execute. The visual difference between badge 14 and badges 15 and 16 must be obvious at a glance. Both the `dispatch_scheduling_outbox` and `run_outbox_worker` cards carry the unplugged badge. The outside world is a recognizable globe with two rack-mounted server boxes, never an abstract cloud.

### Prompt 6 (Process): Steps 17 and 18: the last two clicks

Navigation: ⬅️ [Prompt 5 (Process): Steps 14 to 16: the steps that never start](#prompt-5-process-steps-14-to-16-the-steps-that-never-start) | 📋 [TOC](#table-of-contents) | [Process capstone: Eighteen steps, and it stops at fourteen](#process-capstone-eighteen-steps-and-it-stops-at-fourteen) ➡️

[built] 🖼️ rendered 2026-08-28 (`diagrams/scheduling-flows-process-06-judging-it-afterwards.png`)
Save as: `diagrams/scheduling-flows-process-06-judging-it-afterwards.png`

<a href="diagrams/scheduling-flows-process-06-judging-it-afterwards.png"><img src="diagrams/scheduling-flows-process-06-judging-it-afterwards.png" width="800"
   alt="Steps 17 and 18 branching off completed, one review each way, both writing into a Review table chipped one per side"></a>

*Both branches start at the same pill and neither has anything after it. This is where one booking's journey actually ends.*

Visual thesis: The two reviews are the only steps that come after completed, and each side gets exactly one.

```
Style: premium system-design infographic. Clean white or very light gray background. Glossy semi-3D icons with soft drop shadows, one icon per component, sitting on subtle rounded platforms. Flows drawn as vivid color-coded directional arrows, each color meaning exactly one kind of traffic, with a small legend inside the image. Solid lines are actual transfers; dashed lines are reserved for control, acknowledgement, retry, and optional paths. Related components grouped inside rounded soft-tinted panels with a short title on the panel. A bold title banner across the top. Official product logos only on components that ARE that product; every other component gets a clean generic glyph. Small cartoon figures or vehicles for external actors (users, clients). Clean sans-serif labels under every icon, short and lowercase-friendly. Depth is relative: only the primary component icons carry dimensionality, containers stay flat and low contrast, and arrows are flat vector overlays above everything. Shadows are soft and directly beneath their object, never dramatic or angled. No glassmorphism, no neon glow, no photorealism, no heavy bevelling, no gradients except subtle material shading inside an icon. Generous spacing, no clutter, no watermark.

Format: landscape 16:9, generated at the largest size available.

Scene. One landscape frame, read left to right, two horizontal bands. Upper band titled 'what a person pushes'. The mainline route enters from the left and terminates in the 'completed' pill, which sits just left of centre. From it, two numbered branches: badge 17 rising to the organizer persona and on into an upper review card aimed at the provider, badge 18 dropping to the provider persona and on into a lower review card aimed at the organizer. Both review cards feed rightward into one database cylinder holding the 'Review' table card with a chip on its corner. The lower band is an empty tinted strip carrying only its title. The upper band is filled a very light blue and the lower band a very light warm cream, the same two tints in every image of this set; band titles sit in a small rounded chip at the band's top left.

Cast. The organizer persona in a teal top with a laptop. The provider persona in a warm orange top with a phone and the three-icon role strip beside them showing a microphone, a serving tray and a small building, with one label reading 'artist, vendor or venue'. Two small flat review artifact cards, each showing a row of five small stars with three filled. Exactly ONE slate-blue cylinder labelled 'SQLite database' holding the 'Review' table card with a small chip on its corner. Numbered step badges 17 and 18 as small deep-blue filled circles. One 'completed' state pill in lowercase monospace. All state pills are drawn identically: white fill, thin neutral blue outline, dark lowercase monospace text, no colored fill. The one exception in this whole set is a pill the prompt explicitly calls flat slate grey, which means a state no code writes.

Flows. Deep blue solid arrows, meaning a transition a person pushes: the mainline in from the left to 'completed', then the two numbered branches out to the personas and on into their review cards. Amber solid arrows, meaning a write into the database, from each review card into the 'Review' table card. No red arrow appears. Legend inside the frame, bottom left.

Text in the image, spelled exactly as written here and nowhere else: title banner 'One each way, and then it ends'; band titles 'what a person pushes' and 'what a job would push: nothing here'; step badges '17', '18'; pill 'completed'; 'organizer'; 'provider'; 'artist, vendor or venue'; 'rating 1 to 5'; 'reviewer_type organizer'; 'reviewer_type provider'; 'SQLite database'; 'Review'; chip 'one per side'; legend rows 'blue: a person pushes it', 'amber: a write to the database'.

Exclusions. No arrow from any booking state other than 'completed'. No job card, clock, unplugged badge or cut arrow. No ten-point or percentage rating. No public profile or ranking iconography. No second database. Also: no duplicated components, no orphan arrows, no arrow terminating in whitespace, no color used without a legend entry, no decorative circuitry or filigree, no invented or misapplied brand logos, no paragraphs of text, no illegible pseudo-code, no crossing arrows where routing could avoid it, no untitled containers, no icon without a label, no perspective distortion applied to arrows, no visual metaphor that contradicts the system's actual semantics, no watermark, no geometric pictogram, circuit symbol, or bare connector line standing in for a real-world physical object the prompt names.
```

Faithfulness note: Badges 17 and 18 must sit on the two review-writing steps, one per direction, and both must hang off `completed` and off nothing else. The 'one per side' chip must be attached to the Review table card. The rating is a 1-to-5 scale. No job card, cut arrow or unplugged badge appears, and the lower band is empty apart from its title.

### Process capstone: Eighteen steps, and it stops at fourteen

Navigation: ⬅️ [Prompt 6 (Process): Steps 17 and 18: the last two clicks](#prompt-6-process-steps-17-and-18-the-last-two-clicks) | 📋 [TOC](#table-of-contents)

[built] 🖼️ rendered 2026-08-28 (`diagrams/scheduling-flows-process-07-capstone.png`)
Save as: `diagrams/scheduling-flows-process-07-capstone.png`

<a href="diagrams/scheduling-flows-process-07-capstone.png"><img src="diagrams/scheduling-flows-process-07-capstone.png" width="800"
   alt="One continuous line of eighteen numbered steps, blue until the red stop bar at fourteen, with two hollow steps and five unplugged commands beneath"></a>

*Read the badges left to right and stop where the color does. Fourteen are filled, two are hollow, and the last two are filled again because a person pushes those.*

Visual thesis: One booking's whole journey runs on human clicks for thirteen steps, writes its last row at fourteen, and never reaches the outside world.

```
Style: premium system-design infographic. Clean white or very light gray background. Glossy semi-3D icons with soft drop shadows, one icon per component, sitting on subtle rounded platforms. Flows drawn as vivid color-coded directional arrows, each color meaning exactly one kind of traffic, with a small legend inside the image. Solid lines are actual transfers; dashed lines are reserved for control, acknowledgement, retry, and optional paths. Related components grouped inside rounded soft-tinted panels with a short title on the panel. A bold title banner across the top. Official product logos only on components that ARE that product; every other component gets a clean generic glyph. Small cartoon figures or vehicles for external actors (users, clients). Clean sans-serif labels under every icon, short and lowercase-friendly. Depth is relative: only the primary component icons carry dimensionality, containers stay flat and low contrast, and arrows are flat vector overlays above everything. Shadows are soft and directly beneath their object, never dramatic or angled. No glassmorphism, no neon glow, no photorealism, no heavy bevelling, no gradients except subtle material shading inside an icon. Generous spacing, no clutter, no watermark.

Format: landscape 16:9, generated at the largest size available.

Scene. One wide landscape frame, read strictly left to right, two horizontal bands split by a visibly wide gap. The upper band, titled 'one booking, eighteen steps', carries ONE thick continuous route line running the full width like a metro line, with circular numbered stops sitting on it from 1 at the far left to 18 at the far right. The route passes through six rounded soft-tinted phase panels in order: 'find and hold' (stops 1 to 3), 'ask and answer' (4 to 6), 'the booking' (7 to 10), 'change or end' (11 to 13), 'tell the world' (14 to 16), 'judge it' (17 to 18). Two loops are drawn as the route physically looping back: the counter-proposal loop in 'ask and answer' and the reschedule loop in 'change or end'. Between stops 14 and 15 the route crosses a red stop bar, and the segment from there to stop 16 is greyed. The organizer persona stands at the start of the route and the provider persona above the 'ask and answer' panel; the outside world sits past the end of the greyed segment. One long database cylinder runs beneath the entire route holding eight flat table cards. The lower band, titled 'what a job would push: none of it runs', holds five cards, each directly beneath the stop it would drive. A bold title banner spans the top; a legend sits inside the bottom-left corner. The upper band is filled a very light blue and the lower band a very light warm cream, the same two tints in every image of this set; band titles sit in a small rounded chip at the band's top left.

Cast. The organizer persona in a teal top with a laptop. The provider persona in a warm orange top with a phone and the three-icon role strip beside them showing a microphone, a serving tray and a small building, with one label reading 'artist, vendor or venue'. Exactly ONE long slate-blue cylinder labelled 'SQLite database' with eight flat monospace table cards inside it. Circular numbered stops 1 to 18 on the route: filled deep-blue for 1 to 14 and 17 to 18, hollow grey for 15 and 16. State pills as small lowercase monospace badges inside their phase panels, including one flat grey 'expired' pill in 'change or end' with nothing touching it. The outside world as a glossy globe with visible continent shapes and two small rack-mounted server boxes on a shared platform, drawn faded. Five small flat cards in the lower band, four with clock faces and one with a gear, each with a monospace command name and the unplugged-cord badge. All state pills are drawn identically: white fill, thin neutral blue outline, dark lowercase monospace text, no colored fill. The one exception in this whole set is a pill the prompt explicitly calls flat slate grey, which means a state no code writes.

Flows. Deep blue solid route line, meaning a transition a person pushes, running continuously through stops 1 to 14 and again through 17 and 18, with the two loops drawn as the line curving back on itself. Amber solid arrows, meaning a write into the database, dropping from each phase panel into the cylinder beneath. Muted red cut arrows, meaning a transition only a job can push and no job runs, rising from each of the five lower cards toward the stop it would drive, every one cut with a dark-red cross in its gap before reaching the route. The greyed segment past the red stop bar carries only cut red arrows. Nothing at all touches the grey 'expired' pill. A dead transition is drawn as a SOLID muted-red arrow that is physically cut in the middle by a visible gap, with a small dark-red cross sitting in the gap. It is never dashed, because a dashed arrow in this set means a control or acknowledgement path. Every job or worker card that drives a dead transition carries the unplugged-cord badge: a small dark-red two-pin plug with its cord hanging loose, sitting on the card's top-right corner.

Text in the image, spelled exactly as written here and nowhere else: title banner 'It stops at step fourteen'; band titles 'one booking, eighteen steps' and 'what a job would push: none of it runs'; phase panel titles 'find and hold', 'ask and answer', 'the booking', 'change or end', 'tell the world', 'judge it'; numbered stops '1' through '18', each carrying a short label beneath it and no two labels alike: 1 'find resource', 2 'pick slot', 3 'start checkout', 4 'draft request', 5 'send request', 6 'provider answers', 7 'hold', 8 'confirmed', 9 'in_progress', 10 'completed', 11 'reschedule', 12 'cancelled', 13 'disputed', 14 'write outbox row', 15 'processing', 16 'sent', 17 'organizer review', 18 'provider review'; label on the red stop bar 'no worker runs'; 'organizer'; 'provider'; 'artist, vendor or venue'; 'SQLite database'; table cards 'MarketplaceResource', 'AvailabilitySlot', 'CheckoutSession', 'BookingRequest', 'Booking', 'OutboxEvent', 'IdempotencyRecord', 'Review'; grey pill 'expired' with chip 'no code writes this'; job cards 'expire_checkout_holds', 'expire_draft_holds', 'expire_pending_booking_requests', 'dispatch_scheduling_outbox', 'run_outbox_worker'; chip spanning the lower band 'no cron, no celery, no supervisor'; 'outside world'; legend rows 'blue: a person pushes it', 'amber: a write to the database', 'red cut: code exists, nothing runs it', 'grey, no arrow: no code writes it', 'one database, SQLite'.

Exclusions. No two numbered stops may carry the same label, and no stop label may read 'expired'. No object that did not appear in one of the six process images. No second database, replica, cache or broker. No Celery, Redis, cron, systemd or Kubernetes logo or glyph. No blue arrow in the lower band. No green success tick past the red stop bar. No arrow of any kind reaching the grey 'expired' pill. No three separate provider people. Also: no duplicated components, no orphan arrows, no arrow terminating in whitespace, no color used without a legend entry, no decorative circuitry or filigree, no invented or misapplied brand logos, no paragraphs of text, no illegible pseudo-code, no crossing arrows where routing could avoid it, no untitled containers, no icon without a label, no perspective distortion applied to arrows, no visual metaphor that contradicts the system's actual semantics, no watermark, no geometric pictogram, circuit symbol, or bare connector line standing in for a real-world physical object the prompt names.
```

Faithfulness note: Each numbered stop carries its own distinct label, and the eighteen labels are all different. The route is ONE continuous line carrying badges 1 to 18 in order, with the loops drawn as the line physically looping back. Badges 1 to 14 and 17 to 18 are live blue; badges 15 and 16 are greyed and sit past a red stop bar labelled 'no worker runs'. Every one of the five job cards sits in the lower band beneath the step it would drive, carries the unplugged badge, and reaches the route only through a cut red arrow. Exactly one database cylinder runs beneath the whole route holding all eight table cards. Every object here appeared in one of the six process images and nothing new is introduced. The grey `expired` pill still has no arrow reaching it.
