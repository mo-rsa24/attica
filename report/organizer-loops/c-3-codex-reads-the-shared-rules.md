# C-3: Codex reads the shared rules

Back to the [organizer loops board](board.md).

`~/.codex/AGENTS.md` is empty, so a Codex run knows none of the board's rules: claim before
editing, work only in its own worktree, never commit to the working branch.

## Outcomes

- [x] 📄 file written: `~/.codex/AGENTS.md` points Codex at [the shared rules](../../artifacts/notes/progress/prompts/shared-rules.md) and [the roles file](../../artifacts/notes/progress/roles.yaml) · its rules apply only in `/home/molef/Work/attica` and `/home/molef/Work/attica-*`, so Codex in other repos is unaffected `verified`
- [x] ✅ check passed: asked cold, a `codex exec` run states the claim holder id rule and which worktree it works in · the same four questions in `/home/molef/Work/attica-codex`, read-only: with the file empty, Codex answered "no holder-ID rule was supplied or found"; with the file written, it answered `interactive-codex-C-9`, `/home/molef/Work/attica-codex`, "Claude reviews and commits my work", and "stop, report who holds the file, and do not edit it", 4 of 4 right `verified`
