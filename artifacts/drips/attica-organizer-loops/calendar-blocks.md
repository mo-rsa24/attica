# Attica desk blocks on Google Calendar

The owner's 18 evening blocks, each 20:30 to 22:00 South Africa time. Each event's description holds
what to paste, what to do and when it is done, and ends with its `attica-block` number. Step 1 of the
[route](../../../plans/route-organizer-loops.md) copies these into the board with their event ids, so
the calendar agent updates them and never creates a second copy.

| Block | Date | Title | Board rows | Event id |
|---|---|---|---|---|
| 1 | 2026-11-22 | ✅ 🔧 Attica: Approve The Shared Loop Board | F-1 | `00237ckdemoablc4ke0cuivr6c` |
| 2 | 2026-11-23 | ✅ 🐛 Attica: Review Test Login And Party Logins | F-2, F-4 | `47kp5uu94luk8cmfp70pnneq34` |
| 3 | 2026-11-24 | ✅ 🐛 Attica: Review Dashboards And Bookable Dates | F-5, F-6 | `dem7arf0dj1o9fjaqvg2j0heks` |
| 4 | 2026-11-25 | 🏛️ Attica: Review Known Bugs And State Machines | F-3, A-1 | `fgnqjv8sqlk0ob99m9l7l9red4` |
| 18 | 2026-11-26 | 🐛 Attica: Review Required Bug Fixes | F-12, F-13, F-15, F-17, F-19, F-20, F-21, F-25, F-26, F-28 | `8f74i00h3n027li3702spevb4g` |
| 5 | 2026-11-27 | ✅ 🎨 Attica: Approve The Design Foundation | D-1 | `1vmhlop42ln1o39gqvneqg762k` |
| 6 | 2026-11-28 | 🎨 Attica: Approve Calendar Flow And Merge | D-2 | `k61amm8gnucd8q4le7f8odkkjc` |
| 7 | 2026-11-29 | 🎟️ Attica: Review Sign Up And Navigation | O-1, O-2 | `k3k7c18ak5pcr4n1mqum2gpc04` |
| 8 | 2026-11-30 | 🎟️ Attica: Review Create Event | O-3 | `l71p01dvoua5sao2bblpsqdh20` |
| 9 | 2026-12-01 | 🎟️ Attica: Review Venue And Artist Booking | P-1, P-2 | `vsfmmqo8s11qv0gdmul27usu2c` |
| 10 | 2026-12-02 | 🎟️ Attica: Review Services And Reserved Ticket | P-3, P-4 | `l2dvm8rqk8jc9b6dpqh39al264` |
| 11 | 2026-12-03 | ✅ Attica: Prove The Whole Event | E-1 | `2iidcva47fahn189dklkl9pp9s` |
| 12 | 2026-12-04 | ✨ Attica: Friction Round 1 | R-1 | `fjkhpn3af4gepd2mojko64vm64` |
| 13 | 2026-12-05 | ✨ Attica: Friction Round 2 | R-1 | `9ski6f554m3158t7to0b69kq3g` |
| 14 | 2026-12-06 | ✨ Attica: Friction Round 3 | R-1 | `tdvmn45ek6k8d1htmloobnook8` |
| 15 | 2026-12-07 | ✨ Attica: Friction Round 4 | R-1 | `b8n6gl5kseun9fud06lub3l9ks` |
| 16 | 2026-12-08 | ✨ Attica: Friction Round 5 | R-1 | `o7m0024j8dqg76ptpvau42m1q4` |
| 17 | 2026-12-09 | 🧭 Attica: Explain The Event And Route What's Next | step 7 | `spvp3uedqe04gab1l2hlg9p450` |

## The live sessions

| Session | Id | State when launched |
|---|---|---|
| 🔧 Attica Loop 0: Shared Board | `d08ed8d7` | builds the board, then waits for a yes on the shared rules |
| 🐛 Attica Loop 1: Bugs | `e0506187` | checks hourly and starts once row F-1 is done |
| 🏛️ Attica Loop 2: Architecture | `80057208` | checks hourly and starts once row F-1 is done |
| 🎨 Attica Loop 3: Design | `3ae8cf95` | parked until the owner says `go` |
| 🎟️ Attica Loop 4: Organizer | `dadfd68e` | parked until the owner says `go` |
| ✨ Attica Loop 5: Friction | `61d8c70d` | parked until the owner says `go` |
