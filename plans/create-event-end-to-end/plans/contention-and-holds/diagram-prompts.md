# Diagram prompts: contention and holds

## Table of contents

| Lane | Pieces | Rendered |
|---|---|---|
| Subject | 5 plus a capstone | 0 of 6 |
| Process | 3 plus a capstone | 0 of 4 |

## Abstraction chain

A chain of one. `contention-and-holds` → "The defence line" (subject capstone) → "The scope, as one
journey" (process capstone) → [this file](diagram-prompts.md).

## Art direction

Inherited from [the parent map](../../diagram-prompts.md), which is the vocabulary authority. Same
style, same meaning palette, same glyph vocabulary and tiers, same reading axes. This scope declares
no new glyph, no new colour meaning and no new tier.

This map is the zoom-in on the booking-and-holds part of the parent's subject capstone. The parent
keeps it as a single glyph.

**Two of the parent's palette entries carry this scope's whole argument**, which is why it needs no
new ones. **Red is a confirmed defect**: the three mechanisms that are present and cannot fire are
drawn red, in place, connected, and unmistakably broken. **A grey dashed hedge outline with an
"unconfirmed live" tag marks anything not directly observed**: the instant-mode hold that appears to
reserve nothing is traced from code and has never been run, so it is hedged everywhere it appears
until Goal 1 settles it.

## Devices in play

The subject lane uses none of the sequencing devices. Numbered badges ① to ⑤ appear on the five
defence mechanisms, and they are identity labels carried consistently across every piece, not step
order.

## Subject lane

### Prompt 1 (Subject): The slot as inventory
[planned] ⏳ not rendered
Save as: `diagrams/contention-and-holds-01-the-slot-as-inventory.png`

```
Premium system-design infographic, clean very light gray background, glossy semi-3D icons with soft
drop shadows on subtle rounded platforms, bold title banner reading "The slot as inventory", clean
sans-serif labels, generous spacing, no clutter, no watermark.

Centre: one large glossy database-row card labelled "AvailabilitySlot", drawn solid, showing four
fields as neat rows: "resource", "start_at / end_at", "capacity_total = 1", "capacity_reserved = 0".
To its right a small derived tile labelled "capacity_remaining", connected by a thin grey line, to
show it is computed and not stored.

Below the card, two shield glyphs on their own small platforms, both solid and green-tinted because
both are enforced today: one labelled "unique (resource, start_at, end_at)", one labelled "check:
reserved <= total". A green solid arrow runs from each shield up into the card, meaning a database
write it will refuse.

Left edge: a small cartoon organizer figure with a blue dashed arrow labelled "search" pointing at
the card, and a second blue dashed arrow labelled "book" also pointing at it.

Faithfulness note: capacity_remaining must read as derived, not stored. Both shields must be solid
and green: these two constraints work today and the whole map depends on the reader seeing that.
Nothing in this piece is red. capacity_total shows 1 and capacity_reserved shows 0.
```

### Prompt 2 (Subject): The defence line
[planned] ⏳ not rendered
Save as: `diagrams/contention-and-holds-02-the-defence-line.png`

```
Premium system-design infographic, same style, bold title banner reading "The defence line", small
legend inside the image.

A horizontal barrier across the middle of the frame, drawn as five gates side by side inside one
rounded soft-tinted panel titled "what stands between a request and the slot". Two cartoon organizer
figures at the left, each with a blue dashed arrow labelled "book this window" pointing at the
barrier. The AvailabilitySlot card from piece 1 at the right, solid.

The five gates, left to right, each on its own platform with a numbered badge:

(1) "idempotency key" — RED, drawn as a gate standing open with its latch visibly missing, labelled
underneath "client mints a new key every call".
(2) "row lock" — RED, an open gate, labelled "select_for_update, inert on SQLite".
(3) "version check" — RED, an open gate, labelled "incremented, never compared".
(4) "check constraint" — GREEN and solid, a closed gate, labelled "reserved <= total".
(5) "publish transaction" — GREEN and solid, a closed gate, labelled "atomic, all or nothing".

Legend inside the image: red = confirmed defect; green solid = enforced today.

Faithfulness note: exactly three gates are red and open, exactly two are green and closed. The badge
numbers 1 to 5 must match this order and are reused identically in every later piece. The two
organizer figures both reach the barrier: this piece shows the gates, not the outcome.
```

### Prompt 3 (Subject): The hold, and its two clocks
[planned] ⏳ not rendered
Save as: `diagrams/contention-and-holds-03-the-hold-and-its-two-clocks.png`

```
Premium system-design infographic, same style, bold title banner reading "The hold, and its two
clocks".

Left: a cartoon provider figure (artist with a small microphone glyph) on a platform labelled
"provider". Right: a cartoon organizer figure on a platform labelled "organizer". Between them, a
horizontal band running left to right representing the hold window.

At the left end of the band, a glossy clock icon labelled "starts: provider approves" with a green
solid arrow down to a small card labelled "CheckoutSession, 30 minutes". At the right end, a second
clock labelled "ends: organizer publishes" with a green solid arrow down to a card labelled
"Booking".

Along the band between the two clocks, five small greyed browser-card glyphs in a row labelled
"wizard steps 4, 5, 6, 7, 8", showing what the organizer is doing while the clock runs.

Below the band, a hedged element: a grey dashed outline box tagged "unconfirmed live" containing the
text "does this reserve capacity?" with a grey dashed arrow pointing up at the CheckoutSession card.

Faithfulness note: the two clocks belong to two different people and the picture must make that
obvious through the figures at each end. The wizard steps sit between them. The "does this reserve
capacity?" box must be visibly hedged with the unconfirmed-live tag; it is traced from code and has
never been run.
```

### Prompt 4 (Subject): Two organizers, one slot
[planned] ⏳ not rendered
Save as: `diagrams/contention-and-holds-04-two-organizers-one-slot.png`

```
Premium system-design infographic, same style, bold title banner reading "Two organizers, one slot".
The entire scene sits inside a grey dashed hedge outline with an "unconfirmed live" tag in the
corner.

Two cartoon organizer figures, A at top left and B at bottom left, each with a blue dashed arrow
labelled "request" running right into a single provider figure in the centre. From the provider, two
green solid arrows labelled "approve" run to two separate CheckoutSession cards, one per organizer,
both showing "active, 30 min".

Both session cards connect by grey dashed arrows to one single AvailabilitySlot card at the right,
showing "capacity_total = 1" and, in red, "capacity_reserved = 0".

A red callout badge over the slot card reads "one unit, two holds".

Faithfulness note: the whole frame is hedged. This is what the code appears to permit, traced and
not yet run, and Goal 1 exists to settle it. capacity_reserved must read 0 in red while two holds
are shown active. Exactly one slot card, exactly two session cards.
```

### Prompt 5 (Subject): The constraint that replaces three gates
[planned] ⏳ not rendered
Save as: `diagrams/contention-and-holds-05-the-constraint-that-replaces-three-gates.png`

```
Premium system-design infographic, same style, bold title banner reading "What the database refuses".

Left half, faded back to about 40% opacity: the three red open gates from piece 2, still carrying
badges 1, 2 and 3, with a thin grey line striking through them and a small label "checked in
application code".

Right half, full strength: one large glossy PostgreSQL elephant-logo database cylinder on a platform,
with a single closed solid gate in front of it carrying a new badge (6) and labelled "exclusion
constraint: no two confirmed bookings overlap on one resource". A green solid arrow runs from the
gate into the cylinder.

Below, two small time-range bars on a shared axis, one blue and one orange, visibly overlapping, with
a red X on the overlap and the label "unrepresentable".

Faithfulness note: gates 1, 2 and 3 are faded and struck through, not deleted from the picture. The
new gate is solid and closed. The PostgreSQL logo appears because this component is that product;
every other glyph stays generic. The two time bars must visibly overlap, and the X sits on the
overlap itself.
```

### Subject capstone: The defence line, whole
[planned] ⏳ not rendered
Save as: `diagrams/contention-and-holds-00-capstone-the-defence-line.png`

```
Premium system-design infographic, wide landscape, clean very light gray background, glossy semi-3D
icons, bold title banner reading "Contention and holds: what actually stops a double booking", small
legend inside the image, generous spacing.

Left: two cartoon organizer figures, A and B, each with a blue dashed arrow labelled "book this
window" running right.

Centre: one rounded soft-tinted panel titled "the defence line", holding the five numbered gates from
piece 2 in the same order and the same colours: (1) idempotency key, (2) row lock, (3) version check
all RED and standing open with their latches missing; (4) check constraint and (5) publish
transaction GREEN, solid and closed.

Above the panel, spanning gates 1 to 3, a faint banner label "present, cannot fire". Above gates 4
and 5, "enforced today".

Right: the AvailabilitySlot card, solid, showing "capacity_total = 1" and "capacity_reserved = ?".

Below the defence-line panel and connected up into gates 1 to 3 by a green solid arrow, a
PostgreSQL cylinder with the single closed gate (6) "exclusion constraint", drawn solid, with a
small "[planned]" tag on its platform and a dashed outline on the platform only.

Bottom left corner, in a hedged grey dashed box tagged "unconfirmed live": two small CheckoutSession
cards both pointing at the one slot, captioned "one unit, two holds?".

Legend inside the image: blue dashed = HTTP request; green solid = database write; red = confirmed
defect; grey dashed hedge = not directly observed.

Faithfulness note: exactly three red open gates, exactly two green closed gates, and one planned gate
drawn solid on a dashed platform because the component does not exist yet. The hedged corner box must
be visibly hedged and tagged. The slot's capacity_reserved shows a question mark, not a number,
because which value is correct is exactly what this scope settles. Badge numbers match pieces 2 and 5.
```

## Process lane

Version 01. The same cast as the subject lane, under operation, with the sequencing devices added:
numbered step badges, phase containers, and status chips. The five gate badges ① to ⑤ keep their
identities from the subject lane throughout.

### Prompt 1 (Process): Settling what a hold is, and what capacity counts
[planned] ⏳ not rendered
Save as: `diagrams/contention-and-holds-process-01-the-two-settlements.png`

```
Premium system-design infographic, same inherited style, bold title banner reading "Before anything
is built: two words that mean two things", small legend inside the image.

Two phase containers side by side, each a rounded soft-tinted panel with a numbered step badge.

Panel 1, badge "step 1", titled "what a hold is": two glossy clock icons on one horizontal band, one
labelled "at request" and one labelled "at acceptance", with a status chip between them reading
"D2 open". Below, a small card for ResourcePolicy showing the three mode values instant,
approval_required and hybrid.

Panel 2, badge "step 2", titled "what capacity counts": one AvailabilitySlot card showing
"capacity_total = 1" beside a person-group glyph labelled "attendee_count = 200", with a red
question-mark badge between them and a status chip reading "D2a and the unit, open".

Both panels feed a single downstream arrow, green solid, into a small closed document glyph
labelled "context/: hold, claim, capacity".

Faithfulness note: no code changes appear in this piece, because these two steps change nothing but
what is written down. The status chips both read open, since this is the state before the work.
Exactly three mode values on the policy card.
```

### Prompt 2 (Process): The race, before and after
[planned] ⏳ not rendered
Save as: `diagrams/contention-and-holds-process-02-the-race-before-and-after.png`

```
Premium system-design infographic, same style, bold title banner reading "One test, two runs".

A left-to-right band split into two phase containers by a vertical divider.

Left container, badge "step 3", titled "before", status chip "fails": two cartoon organizer figures
racing into one AvailabilitySlot card, both arriving, the card showing "capacity_reserved = 0" in
red, and a red X chip labelled "test fails, as intended".

Right container, badge "step 4", titled "after", status chip "passes": the same two figures, one
arriving at the slot and one meeting a solid closed gate carrying badge (6) "exclusion constraint",
drawn in front of a PostgreSQL elephant-logo cylinder. A green check chip labelled "test passes".

A dashed grey arrow crosses the divider labelled "the same test, unchanged", to make clear nothing
about the test moved between the two runs.

Faithfulness note: it is the same test on both sides and the picture must say so. The left side has
no gate 6 at all; the right side has it solid and closed. capacity_reserved reads 0 in red on the
left only.
```

### Prompt 3 (Process): Three gates judged, one at a time
[planned] ⏳ not rendered
Save as: `diagrams/contention-and-holds-process-03-three-gates-judged.png`

```
Premium system-design infographic, same style, bold title banner reading "Keep, fix, or gone".

One wide phase container, badge "step 5", titled "every mechanism leaves by one of three doors".

Inside, on the left, a stack of small glyphs: twenty small padlock icons grouped under a label
"select_for_update, 20 sites", and four small counter-dial icons under "version, 4 models".

Three labelled doors on the right, each a distinct glyph: a green solid door "KEEP", an amber door
with a wrench "FIX", and a grey door with a bin "GONE". Arrows fan from the stack to all three doors
in roughly equal weight, each arrow carrying a small tag reading "with its reason".

Below, gate ① from the subject lane sits separately in its own small container with badge "step 6",
turning from red and open to green and closed, labelled "idempotency key, derived from intent".

Faithfulness note: the arrows fan to all three doors and no door is drawn as the expected answer.
Twenty padlocks and four dials, countable. Gate ① is in its own step because it is the one plan in
the scope that needs no PostgreSQL.
```

### Process capstone: The scope, as one journey
[planned] ⏳ not rendered
Save as: `diagrams/contention-and-holds-process-00-capstone-the-scope-as-one-journey.png`

```
Premium system-design infographic, wide landscape, metro-journey shaped, bold title banner reading
"Contention and holds: from three inert defences to defences that fire", small legend inside the
image, generous spacing.

One metro line running left to right with seven numbered stations, each a small rounded platform
with a step badge and a short label:

  1  what a hold is          (two clocks glyph)
  2  what capacity counts    (slot card and person-group glyph)
  3  prove the hole          (two organizers, one slot, red X chip)
  4  PostgreSQL              (elephant cylinder, gate 6 closing)
  5  keep, fix or gone       (three doors)
  6  a repeat is harmless    (gate 1 turning green)
  7  break it on purpose     (four small failure glyphs: a severed line, a paused queue,
                              a doubled arrow, a dropped envelope)

Above the line, a thin band showing the state of the five subject-lane gates at each station: gates
1, 2 and 3 start red at station 1 and are all green or absent by station 6. Gates 4 and 5 are green
throughout.

Below station 7, a small terminus glyph labelled "recall gallery", drawn as the end of the line.

Two stations carry a small person icon meaning the step cannot be done by a machine: station 3 and
station 7.

Faithfulness note: seven stations in this order. The gate band must show red only at the left and
must be free of red by station 6, since that is the whole arc. Stations 3 and 7 carry the person
icon and no others do, matching the plans whose Definition of Done criteria are marked owner: human.
Gates 4 and 5 are green at every station.
```

## Render status

0 of 10 rendered. Run `/render-diagrams` on this file when the scope is ready to be looked at.
