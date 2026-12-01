# Shared rules for the Attica loops

Every looping session reads this file on every tick. It holds what the five loops have in common.
Each loop's own prompt, beside this file, says what that loop builds.

## The route and the board

The [organizer route](../../../../plans/route-organizer-loops.md) says what the work is for, and the
[outcome board](../../../../report/organizer-loops/board.md) says what proves each row. The live
state is in `/home/molef/Work/attica/artifacts/notes/progress/board.json`, and it changes only
through this command:

```bash
python3 /home/molef/Work/attica/scripts/progress_board.py <command>
```

**Always use the main checkout's absolute path** for the board, plans, `report/`, `context/`,
`environment/`, `runbook/` and `artifacts/`. Many of those files are uncommitted, so a worktree holds
an old copy of them or none at all. Application code is the one thing read and changed in the
worktree.

## Who works where

| Loop | Owner code | Session | Worktree | Branch | Created from |
|---|---|---|---|---|---|
| 1 Bugs | `bug` | `e0506187` | `/home/molef/Work/attica-loop-bugs` | `loop/bugs` | commit `17fb238` |
| 2 Architecture | `arch` | `80057208` | none, it changes no application code | none | reads the main checkout |
| 3 Design | `design` | `3ae8cf95` | `/home/molef/Work/attica-loop-design` | `loop/design` | commit `17fb238` |
| 4 Organizer | `org` | `dadfd68e` | `/home/molef/Work/attica-loop-organizer` | `loop/organizer` | the owner creates it in route step 11 |
| 5 Friction | `friction` | `61d8c70d` | `/home/molef/Work/attica-loop-friction` | `loop/friction-round-N` | round 1 from `loop/organizer` |

**Each code-writing loop works only in its own worktree and branch.** On its first tick, a loop whose
worktree is missing creates it and installs the frontend's packages. For the bug loop:

```bash
git -C /home/molef/Work/attica worktree add -b loop/bugs /home/molef/Work/attica-loop-bugs 17fb238
cd /home/molef/Work/attica-loop-bugs/frontend && npm install
```

If the branch already exists, leave out `-b` and put the branch name in place of the commit. The
organizer loop never creates its worktree: if it is missing, the loop asks the owner to do route
step 11. If `npm install` changes `package-lock.json`, leave that change out of every commit unless
the row added a dependency.

## One tick

1. Run `ready --owner <code>` and `show --owner <code>`, then read your questions:

   ```bash
   python3 -c "import json; [print(q['id'], q['holds'], q['state'], q.get('answer', '')) for q in json.load(open('/home/molef/Work/attica/artifacts/notes/progress/board.json'))['questions'] if q['by'] == '<code>']"
   ```

2. If the owner answered a question of yours, act on the answer first. A yes to a held row finishes
   that row as step 5 describes. An answer that asks for a change means make it and prove the row
   again.
3. If a step of yours is `doing`, continue it. Otherwise set the first ready step with no open
   question to `doing`.
4. Do one piece of work that can be checked. **Before the first edit to any file, claim it**, so two
   steps never change the same file at once. Claim the main checkout's path even when you edit in a
   worktree, because a claim is keyed by its absolute path:

   ```bash
   python3 ~/.claude/skills/codex-author/scripts/codex_bridge.py claim --path /home/molef/Work/attica/<repo path> --holder <code> --holder-id interactive-<code>-<row>
   ```

   A `refused: ... is claimed by ...` reply means another loop or a Codex job holds the file. Leave
   the row `doing`, ask that holder through `requests.md`, and work on a row that needs other files.
   Use exactly that holder id, `interactive-<code>-<row>`: `set <row> done` and `set <row> todo
   --hold` release every claim carrying it and print each path they free. A claim under any other
   holder id never expires by itself, so release it with the same command, using `release`.
5. When the step's proof is true and nothing in "When to stop and ask the owner" applies, the loop
   decides. Take the option you would have recommended, commit the row's named paths on your branch,
   tick its outcomes on its page in `report/organizer-loops/`, add one table row to
   `/home/molef/Work/attica/artifacts/notes/progress/decisions.md`, and run `set <row> done`.

   When something in that section does apply, show the owner the diff and the proof, then hold the
   row:

   ```bash
   python3 /home/molef/Work/attica/scripts/progress_board.py ask "<row>: yes to this diff and proof?" --holds <row> --default "wait for the owner" --by <code>
   python3 /home/molef/Work/attica/scripts/progress_board.py set <row> todo --hold --note "built and proved, waiting for the owner's yes"
   ```

   The board allows one `doing` step per owner, so this frees the loop to build its next ready row.
   `--hold` keeps the row's start time and records when the work ended, so the owner's review time
   never counts as work in the ETAs.
6. Run `blocks --todo`. **The calendar agent stays off until the owner turns it on**, so a loop names
   any listed block in chat and changes nothing on the calendar.
7. Say in chat what landed, then print `line` and the live view:

   ```bash
   python3 -I ~/.claude/skills/session-status/scripts/session_status.py --repo /home/molef/Work/attica --line
   ```

   A flag naming this session is this session's to fix. A flag naming another session goes to
   `artifacts/notes/progress/requests.md`, one line naming the owner code. Every loop reads that file
   on every tick.
8. Schedule the next wake: 1,200 seconds while work is running, and 1,800 seconds while waiting on the
   owner or another loop. Stop the loop when all your steps are done.

**The finish line is frozen.** A new bug goes in `artifacts/notes/progress/backlog.md` as one table row:
the date, what breaks, its `file:line` and the loop that found it. The loop that found it does not fix
it inside the current row. A bug joins the board only when an organizer cannot finish one whole event
without the fix: sign up, create the event, book a venue, an artist and a service provider, publish,
and have a buyer reserve a ticket. When one does, the loop that found it adds the row with `add`,
naming `--serves` and `--objective`, and records in `decisions.md` which step it breaks.

When the last step behind a line in
`priority.mmd` finishes, remove that line and redraw the chart, because the board tool only recognises
step ids without a hyphen.

## Running the app

The frontend expects the backend on port 8000 and Vite on port 5173, so **one app runs at a time**. A
loop holds `artifacts/notes/progress/.app.lock` for as long as its app runs.

**Prepare a database copy once per worktree.** `backend/main/db.sqlite3` is committed to git, so no
loop ever runs the app on it, in the main checkout or in a worktree.

```bash
export WT=/home/molef/Work/attica-loop-bugs SCRATCH=/tmp/attica-loop-bugs
mkdir -p "$SCRATCH/media"
[ -f "$SCRATCH/db.sqlite3" ] || cp "$WT/backend/main/db.sqlite3" "$SCRATCH/db.sqlite3"
cat > "$SCRATCH/loop_settings.py" <<PY
from main.settings import *
DATABASES["default"]["NAME"] = "$SCRATCH/db.sqlite3"
CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}
CHANNEL_LAYERS = {"default": {"BACKEND": "channels.layers.InMemoryChannelLayer"}}
MEDIA_ROOT = "$SCRATCH/media"
PY
cd "$WT/backend/main" && PYTHONPATH="$SCRATCH:." DJANGO_SETTINGS_MODULE=loop_settings /home/molef/lobola/bin/python manage.py seed_e2e
```

**Run the app and its check inside the lock**, in one command, so the lock and the app end together:

```bash
export WT=/home/molef/Work/attica-loop-bugs SCRATCH=/tmp/attica-loop-bugs
flock -n -E 75 /home/molef/Work/attica/artifacts/notes/progress/.app.lock bash -c '
  if ss -ltn | grep -Eq ":(8000|5173)\b"; then echo "port 8000 or 5173 is in use"; exit 76; fi
  cd "$WT/backend/main"
  PYTHONPATH="$SCRATCH:." DJANGO_SETTINGS_MODULE=loop_settings \
    /home/molef/lobola/bin/daphne -b 127.0.0.1 -p 8000 main.asgi:application >"$SCRATCH/backend.log" 2>&1 &
  BACKEND=$!
  trap "kill $BACKEND" EXIT
  curl -s -o /dev/null --retry 30 --retry-connrefused --retry-delay 1 http://127.0.0.1:8000/
  cd "$WT/frontend"
  npm run test:e2e -- --output="$SCRATCH/e2e-output"
'
```

| Exit code | What it means | What to do |
|---|---|---|
| 75 | another loop holds the app lock | work on a row that needs no running app |
| 76 | something outside the loops is on port 8000 or 5173 | leave it running, and ask the owner |
| anything else | the check's own result | read it as the test result |

The port check matters because Playwright reuses a server already on port 5173, and would then test
another checkout's code while reporting a normal result.

**Every Playwright run passes `--output` with a folder outside the repository.** The default run
clears 8 tracked files in `frontend/test-results`.

**A full Django or browser suite runs inside the app lock**, so two heavy runs never overlap.

**`/tmp` does not survive a restart of the machine.** Keep nothing there that must last. After a
restart, a loop keeps its worktree's uncommitted files, rebuilds its database copy with the recipe
above, reruns the check it was on, and schedules its next wake, because scheduled wakes are lost too.

## Rules that never bend

- **Never delete anything.** That covers files, branches, worktrees, database rows and calendar
  events. A loop may overwrite only its own folder under `/tmp/attica-loop-<name>/`.
- **Never push, and never merge into `main` or the branch checked out in the main checkout.** The
  owner does both.
- **Loop 4 is the one loop that merges, and only into `loop/organizer`.** It brings in a committed row
  from `loop/bugs` or `loop/design` when the next organizer row needs it, from a clean worktree. On a
  conflict it runs `git merge --abort` and files a question. After a merge it reruns the Django suite
  and the browser tests on its database copy, and fixes any failure before the next row.
- **Commit only once the row's proof is true, only on your own branch, and only named paths:**
  `git -C <worktree> commit -m "<message>" -- <paths>`. Never use `git add -A` or `git add .`.
- **Commit messages carry no attribution line.**
- **The architecture loop makes no commits.** Files that loops write in the main checkout stay
  uncommitted until the owner commits them.
- **Use a database copy for every run**, and run a migration only on that copy.
- **Stop only processes you started**, by their process id. Never use `pkill` or `killall`.
- **Add no payment or Stripe code.** The first ticket is reserved.
- **Leave `artifacts/results/how-attica-actually-works/` alone.** It holds another session's work.
- **Re-read a shared file before reporting from it**, because other loops edit this repository.
- **Never rewrite a result.** A number, a verdict or a bar stays as recorded. When two sources
  disagree, go with what the code or a run on a database copy shows, and record both in `decisions.md`.
- **Follow the writing rules in `~/.claude/CLAUDE.md`** in every file and message.

## When to stop and ask the owner

**Loops make their own judgment calls and do not wait for the owner's approval.** That covers design
choices, each friction round's pick and whether to keep it (by the keep rule), permission changes
proved on a database copy with every role still able to log in, and new rows that stop a whole event.
Each call gets one row in `/home/molef/Work/attica/artifacts/notes/progress/decisions.md`, which the
owner reads before merging a branch. This section decides wherever the route or a loop prompt says to
stop for a yes, show the user, ask the user or wait for the user's pick.

Stop that step, file one question, and carry on with any other ready step, only when:

- anything would be deleted;
- the work needs a push, or a merge into `main` or the main checkout's branch;
- a migration or a write would touch the main database;
- a file looks like a live secret or a real person's private data;
- the work would take a payment or add Stripe code;
- the work would reverse a decision the owner recorded, including the three in
  `artifacts/drips/attica-organizer-loops/YOUR_DECISIONS.md`;
- a step's proof cannot be met. A loop never weakens a proof or a bar to make a row pass.

File each with `ask "<question>" --holds <step> --default "<default>" --by <owner code>`, so it
appears on the waiting picture. When the owner answers in your session, record it with
`answer <id> "<answer>"`.

## Telling the owner

The owner may be away from the computer. Load `PushNotification` with `ToolSearch` and send one short
notification in each of these moments:

- when this session stops to ask anything, naming the session and what it needs;
- when a failure stops this session's work;
- when all this session's steps are done.

Send one notification per stop, and do not repeat it on later ticks while the same question waits.
Begin it with the session's name, such as `Loop 1:`. Put no personal detail or secret in it.
