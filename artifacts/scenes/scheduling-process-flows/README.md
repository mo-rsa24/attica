# What holds a booking together, and what quietly does not

Attica's scheduling app has six process flows and four state machines. This folder draws all of
them twice, once as the parts and once as one booking's journey, so the question "what actually
runs here" can be answered by looking rather than by reading code. The answer the pictures give:
everything a person clicks works, and every transition that needs a machine to act on its own is
written, wired, and never started.

## What is in here

Fourteen figures, seven drawing the system's parts and seven drawing one booking moving through
them. One explainer reading all fourteen in plain English. One prompt file holding the art
direction, the meaning palette and the fourteen prompts that produced the images. One record of the
decisions and findings the walk turned up.

## The figures

The fourteen images are read one at a time in
[the figure explainer](figure-explainer.md), which says what each one shows, names the table and
line of code behind every box, and links out to the `context/`, `environment/`, `runbook/` and
`docs/` entries that own each meaning. That file is the way in; this card does not repeat it.

The two that stand on their own are the capstones.
[The whole machine](diagrams/scheduling-flows-subject-07-capstone.png) stacks the working half of
the system over the dead half so the gap between them is the first thing seen.
[The whole journey](diagrams/scheduling-flows-process-07-capstone.png) puts all eighteen steps of
one booking on a single line and marks where it stops.

**How we got these images**

We read the four state machines in `backend/main/scheduling/models.py` on 2026-08-28 and wrote one
image prompt per flow family, in the vivid-circuit art direction, into
[the map](diagram-prompts.md). Each prompt was generated through the Codex CLI's image tool, then
checked twice before being kept: a Python script testing the geometry its faithfulness note claims
(that an arrow is broken, that nothing touches the grey pill, that no invented color appears), and
a read of the image against the same note. Nine of the fourteen needed at least one correction; the
subject capstone needed five attempts and was only solved by cutting twenty-six state pills out of
the frame and letting it carry counts instead.

**What these images let you say**

That five expiry and delivery transitions in Attica's scheduling app cannot fire, because the
commands implementing them exist as Django management commands and no cron, celery or supervisor
anywhere in the repository calls them. That `Booking.Status.EXPIRED` is declared and written by no
line of code at all, which is a different failure and is drawn differently. That booking an artist,
a vendor and a venue is one code path against one `MarketplaceResource`, not three.

They do not let you say how often any of this bites in practice. Nothing in the repository measures
request rate, booking volume, or how long the [outbox](../../../../../Obsidian/Information%20Technology/System%20Design/Messaging/Outbox%20Pattern.md#where-to-learn-this)<sub>[▶1](https://www.youtube.com/watch?v=5YLpjPmsPCA&t=23s "Confluent, What is the Transactional Outbox Pattern? ∣ Designing Event-Driven Microservices, What is the dual-write problem?, 0:23 to 0:51, The problem the p..."), [▶2](https://www.youtube.com/watch?v=5YLpjPmsPCA&t=51s "Confluent, What is the Transactional Outbox Pattern?, What is the transactional outbox pattern?, 0:51 to 1:33, The pattern itself, before how its events reac..."), [◆](../../../../../goal-setting/learning/system-design/foundations/plans/19-outbox-queue-and-worker.md "The outbox, the queue and the worker, system-design/foundations, plan 19. The corner shop's order and an 'order placed' event written in one transaction, a r...")</sub> backlog is.

## The written record

[The decisions taken here](decisions-taken-here.md) carries eleven findings ranked by what each
costs if left, each with the file and line it was read off. Four of the walk's six layers end at
`needs a decision`, which is the honest state of the design work, not an unfinished one.

Finding 1 is traced from code and has not been run: it needs a test before anyone calls it a bug.
