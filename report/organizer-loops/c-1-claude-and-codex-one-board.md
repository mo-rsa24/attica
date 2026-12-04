# C-1: Claude and Codex work from one board

Back to the [organizer loops board](board.md).

Claude supervises and reviews; Codex takes real work in its own worktree. Who does what, and with
which MCP servers, is in [the roles file](../../artifacts/notes/progress/roles.yaml). Dot reviews
when the owner pastes it a prompt, and Gemini is parked until its API key has billing.

## Outcomes

- [x] ✅ check passed: Claude sends Codex a job and reads its reply without help · job `20261130-190209-c81bd5` in a scratch queue: queued 17:02:09, returned 17:02:22, its summary named the first board step `F-1` and it carried the exact token Claude sent `verified`
- [x] ✅ check passed: two agents can never edit the same file at once · commit `6bcf576` in the `~/.claude` repository puts the claim check and write under one lock; two claims fired at one file 30 times gave one winner every time `verified`
- [x] ✅ check passed: a row's file claims free themselves · commit `2be2e79`: on a copy of the board, `set T1 done` freed T1's 2 claims and kept another loop's claim, and `set T2 todo --hold` freed T2's claim `verified`
- [x] ✅ check passed: Codex fixes a real bug and Claude reviews it · Codex changed `'BLACKOUT'` to `'blackout'` at `frontend/src/ProviderAvailabilityPage.jsx:429` in `/home/molef/Work/attica-codex`, commit `525a699` on `codex/blackout-value`; Claude checked it against `backend/main/scheduling/models.py:180` and `:188` `verified`

## How a Codex step runs

1. Claude claims each file under the main checkout's path, with holder id `interactive-codex-<row>`.
2. Codex runs `codex exec --sandbox workspace-write` in `/home/molef/Work/attica-codex` on a branch named for the row.
3. Claude reads the diff and checks it against the code it touches.
4. Claude commits on Codex's branch and runs `set <row> done`, which frees the claims.

`codex_bridge.py enqueue` stays for learning pages and reviews; it carries the student-page
formats, so code goes through the worktree instead.
