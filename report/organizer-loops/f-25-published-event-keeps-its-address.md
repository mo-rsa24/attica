# F-25: Published event keeps its address

Back to the [organizer loops board](board.md).

## Outcomes

- [x] ✅ check passed: an event published from a draft with a step 4 address shows that address on the published event, which today has location and venue empty while the draft still holds it · commit `d36f1ac`, `events/test_publish_address.py` and `published-address.spec.ts`. Django passes 167 of 167 and the browser suite has 37 passed and 1 skipped at `c671ccf` `verified`
