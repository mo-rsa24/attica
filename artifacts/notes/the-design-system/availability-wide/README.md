# Availability on a wide screen

The design the availability page is being built to. It lives on Claude Design as
[Attica Availability, wide screen](https://claude.ai/artifact/6fU5EVPeAkTQRRE7JKi414), private to the
owner. It starts from [the approved one-page screen](../other-screens-design/Availability.dc.html) and
[its build spec](../other-screens-design/build-spec.md), and uses the same colours and type.

## Availability-Wide.dc.html

The source published to the board on 2026-12-03. At 1440 pixels the page has two columns: profile and
booking rules on the left, the week and blackout dates on the right, with all four open at once. At
phone width the columns stack in that order. The header holds a readiness label and one Save button.
The approved screen was a single column, at most 1040 pixels wide, opening one section at a time.

The board has a tweak that switches between a set-up provider and a new one. Its layout has not been
checked in a browser; its logic ran in Node.

## What is left to build

| Row | Part |
|---|---|
| C-10 | One page in two columns, replacing the four steps |
| C-11 | The week as seven day columns |
| C-12 | The readiness label, missing-item notice and blackout list |
| C-13 | One Save button for profile and booking rules |
