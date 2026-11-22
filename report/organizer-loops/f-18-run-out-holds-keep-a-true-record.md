# F-18: run-out holds keep a true record

Back to the [organizer loops board](board.md).

A hold that runs out is released when someone next searches, opens the slot list, publishes or
books. That delay is accepted, so the rows it writes have to show what happened and when. Today
they do not, as the [record of one run-out hold](../../artifacts/results/how-a-lapsed-hold-frees-its-slot/README.md)
shows across its 7 writes.

## Outcomes

- [ ] ✅ check passed: a released run-out hold still shows the time it actually ran out on its session and request. Today `release_checkout_session` overwrites both with the release time (`scheduling/services.py:1712` and `:1717` at commit `ae9e672`).
- [ ] ✅ check passed: a hold released early still stops counting at once.
- [ ] ✅ check passed: the `checkout.expired` audit row names the system as actor. Today `expire_checkout_sessions` passes the organizer (`scheduling/services.py:1813`).
- [ ] ✅ check passed: neither hold-released notification names a person as sender. Today each names the other party (`scheduling/services.py:1749` and `:1759`).
