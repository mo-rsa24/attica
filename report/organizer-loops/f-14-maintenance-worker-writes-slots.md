# F-14: the maintenance worker writes slots

Back to the [organizer loops board](board.md).

## Outcomes

- [x] ✅ check passed: `expire_and_materialize` extends slots on its interval, proved by a test that fails before the change · commit `2b2a6a7`, `scheduling/test_maintenance_worker.py`: 4 of its 5 tests fail on the code before the commit, and all 5 pass after `verified`
- [x] ✏️ markdown updated: the runbook's by-hand 30-day step names the worker · commit `2b2a6a7`, `runbook/preparing-the-data/seeding-and-resetting-data.md` `verified`
