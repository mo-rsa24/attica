# The Attica session maps

Pictures of where each Attica session stands and how to carry on. They are saved at the repo root as
`ATTICA-00` to `ATTICA-09`, so they are the first thing seen when the project is opened.

| Picture | What it shows |
|---|---|
| `ATTICA-00` | the whole project, every session and what comes next |
| `ATTICA-01` to `ATTICA-05` | one session each: done, now, the plan to completion and how to continue it |
| `ATTICA-06` | what survives stopping the agents, and the steps to continue |
| `ATTICA-07` | the 22 steps of the Re-design and renovate plan |
| `ATTICA-08` | the whole journey as one hand-drawn road at 42 of 43 steps, rendered from [its image prompt](diagram-prompts.md) on 2026-11-23, so the script does not redraw it |
| `ATTICA-09` | Part 1 of the Re-design and renovate plan as a matte ink storyboard, one scene for each of its 11 steps, rendered from [its image prompt](diagram-prompts.md) on 2026-11-23, so the script does not redraw it |

**How they were made.** `draw_session_maps.py` reads the live progress board, git and each session's
prompt file. Redraw them with `python3 artifacts/notes/progress/session-maps/draw_session_maps.py`.

**What they cannot say.** The "Now" and "Plan to completion" words for each session are written by hand
in that script from each session's own report at 18:30 on 2026-11-23, so they go stale until updated.
The row counts and commits are read fresh on every redraw.
