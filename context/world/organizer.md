# 🌍 Organizer, and the other roles a user can hold

An organizer is **the person planning an event**. They are Attica's primary user and the reader
everything is arranged around. But "organizer" is not a kind of account, it is one of the hats an
account can wear, and the system currently records which hats a user wears **twice, in two
incompatible ways**.

## Table of contents

- [Words this file uses](#words-this-file-uses)
- [What an organizer is](#what-an-organizer-is)
- [Why the project cares](#why-the-project-cares)
- [How it shows up in the data](#how-it-shows-up-in-the-data)
- [What people get wrong](#what-people-get-wrong)
- [Where this came from](#where-this-came-from)

## Words this file uses

Navigation: 📋 [TOC](#table-of-contents) | [Next](#what-an-organizer-is) ➡️

- **role**: a hat a user wears, determining what they may do. In this codebase the word refers to
  two different mechanisms, which is the problem this file describes.
- **provider**: an artist, venue or service provider, meaning anyone on the selling side.

## What an organizer is

Navigation: ⬅️ [Words this file uses](#words-this-file-uses) | 📋 [TOC](#table-of-contents) | [Next](#why-the-project-cares) ➡️

**Whoever is planning the event, for as long as they are planning it.** ✍️

Not a separate class of user. An artist booking a rehearsal space is an organizer that afternoon.
A venue manager running their own launch party is an organizer that week. The platform is designed
so one account can be on either side of a transaction depending on the day.

**The five hats the system knows about.** ✅

Event organizer, artist, service provider, venue manager, and ticket buyer. Those are the five
values on the `Role` model. A second field on the user lists five slightly different ones, which is
the problem below.

## Why the project cares

Navigation: ⬅️ [What an organizer is](#what-an-organizer-is) | 📋 [TOC](#table-of-contents) | [Next](#how-it-shows-up-in-the-data) ➡️

**Everyone being both buyer and seller is the premise, not a convenience.** ✍️

A platform where organizers and providers were separate account types would be a directory. The
interoperability (one account, many hats) is what the product is for, and it is why a user carries
a set of roles rather than a type.

**Permission checks are the place this becomes load-bearing.** ✅

Who may create an event, who may answer a booking request, who may post as a vendor: all of it
reads the user's roles. Which means a system that stores roles two ways has permission checks that
disagree with each other depending on which app you are in.

## How it shows up in the data

Navigation: ⬅️ [Why the project cares](#why-the-project-cares) | 📋 [TOC](#table-of-contents) | [Next](#what-people-get-wrong) ➡️

| Column | Stands for | Example | Entry |
|---|---|---|---|
| `user_type` | a single hat, on the user row itself | `organizer` (one of five) | [Dictionary § user_type](../data/02-dictionary.md#user_type) |
| `roles` | many hats, through a join table to `users_role` | a user holding both `EVENT_ORGANIZER` and `ARTIST` | [Dictionary § roles](../data/02-dictionary.md#roles) |

## What people get wrong

Navigation: ⬅️ [How it shows up in the data](#how-it-shows-up-in-the-data) | 📋 [TOC](#table-of-contents) | [Next](#where-this-came-from) ➡️

**There are two role systems in the schema, and `roles` is the one that survives.** ✅

`CustomUser.user_type` is a single `CharField` with the values `organizer`, `vendor`, `artist`,
`venue`, `attendee`, defaulting to `organizer`. `CustomUser.roles` is a many-to-many to `Role`,
whose values are `EVENT_ORGANIZER`, `ARTIST`, `SERVICE_PROVIDER`, `VENUE_MANAGER`, `TICKET_BUYER`.

The lists overlap without matching. One is singular and one is plural, which means they cannot even
express the same thing: `user_type` cannot say a user is both an artist and an organizer, and that
is the case the product is built around.

The product owner chose the many-to-many `roles` on 2026-11-22, because `user_type` holds one value
and the product depends on one person wearing several hats. Permission work reads `roles`.

**`user_type` is still read in a few live places.** ✅

`chat/views.py:31` and `:38` choose the side in a [chat room](chat-room.md#what-a-chat-room-is) from
`roles`, and read `user_type` only for an account with no role. `VendorProfile.jsx:231` reads it in
the browser, and `ProviderAvailabilityPage.jsx:13` reads it after checking `roles`. It is always
missing there because the login and `/me` responses do not carry it. `scheduling/permissions.py:28`
and `:35` also read it, inside `is_organizer` and `is_provider`, which nothing calls.
`artists/views.py:48` and `vendors/views.py` gate on `has_role()`, which reads the many-to-many.

**All 82 development users hold a role.** ✅

Each account's role matches its `user_type`: `organizer` is `EVENT_ORGANIZER`, `artist` is `ARTIST`,
`vendor` is `SERVICE_PROVIDER`, `venue` and `venue_manager` are `VENUE_MANAGER`, and `attendee` is
`TICKET_BUYER`.

**`CLAUDE.md` describes a third list that matches neither.** ✅

It names "organizer, vendor, artist, service_provider". `user_type` has no `service_provider` and
`Role` has no `vendor`. Anyone orienting from that document starts with a list that exists nowhere
in the schema.

**Ten permission checks reference role constants that do not exist.** ✅

Code in `vendors/views.py` (7 call sites) and `common/permissions.py` (3) writes
`Role.SERVICE_PROVIDER`, `Role.EVENT_ORGANIZER` and `Role.ARTIST`. Those attributes are on the
nested `Role.Names` class, not on `Role`. Checked live: `hasattr(Role, "SERVICE_PROVIDER")` returns
`False`, so each of those lines raises `AttributeError` when reached. The three in
`common/permissions.py` are never reached, because nothing imports that module.

This is a defect, not a meaning. It is named here because the meaning of "role" in this codebase
cannot be described honestly without it, and it is recorded properly in [the environment
overview](../../environment/overview.md).

**Two profile pictures per user.** ✅

`CustomUser.profile_picture` uploads to `profiles/` and `UserProfile.profile_picture` uploads to
`profile_pics/`. Both exist, both are populated, and which one a given screen reads is not
established. The two directories are visible under `backend/main/media/`.

## Where this came from

Navigation: ⬅️ [What people get wrong](#what-people-get-wrong) | 📋 [TOC](#table-of-contents)

| What | How it was established | When |
|---|---|---|
| Everyone is both buyer and seller; that is the premise | Stated by the product owner in conversation | 2026-08-22 |
| Two role systems exist with different value lists | Read `backend/main/users/models.py:9-40` | 2026-08-22 |
| `is_organizer` and `is_provider` have no callers; chat falls back on `user_type` and two pages read it | Searched `backend/main` and `frontend/src` for every caller and read | 2026-11-23 |
| Artists and vendors gate on `has_role()` | Read `artists/views.py:48`, `vendors/views.py:68` | 2026-11-23 |
| All 82 development users hold a role | Counted on `backend/main/db.sqlite3` | 2026-11-23 |
| `Role.SERVICE_PROVIDER` does not exist | Ran `hasattr(Role, "SERVICE_PROVIDER")` in the project's Django shell; returned `False` | 2026-11-23 |
| `common/permissions.py` is imported nowhere | Grepped the tree for importers; no results | 2026-08-22 |
| Two profile picture fields exist on different models | Read `backend/main/users/models.py:34,51`; both media directories exist on disk | 2026-08-22 |
| The many-to-many `roles` is the role system that survives | Decided by the product owner, recorded in [the organizer loop decisions](../../artifacts/drips/attica-organizer-loops/YOUR_DECISIONS.md) | 2026-11-22 |
