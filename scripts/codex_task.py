#!/usr/bin/env python3
"""Hand one coding task to Codex, then check it, printing only what a reviewer needs.

    python3 -I scripts/codex_task.py run NAME BRIEF.md [--effort medium] [--model gpt-6-astra]
    python3 -I scripts/codex_task.py check NAME [--specs tests/e2e/a.spec.ts ...] [--backend]

`run` works in its own copy, ../attica-codex-NAME on branch codex/NAME. Running it again on the same
NAME sends BRIEF as a correction. Codex stays inside its sandbox: no network, no local ports, writes
only in that folder. It can still READ files elsewhere on this machine.

`check` runs Codex's code outside the sandbox, so read the diff `run` printed before calling it.
Nothing here commits, merges, pushes or deletes.
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

PYTHON = '/home/molef/lobola/bin/python'
# Files that execute during a build or a test run, so a change in one deserves a closer look.
RUNS_ITSELF = ('package.json', 'package-lock.json', '.config.', 'settings', 'requirements', 'conftest',
               'manage.py', '.sh', 'proof')
RULES = """
Standing rules for this task. Work only inside this folder. Change as little as possible. No new
packages. Do not commit, push or delete files. Do not read databases, key files, .env files or anything
outside this folder. Browser tests cannot run in your sandbox (no local ports): say so and do not work
around it. Report each file and line changed and why, each command and its result, and anything you
noticed and left alone. Keep the report under 30 lines.

Task:
"""


def sh(args, cwd, **kw):
    return subprocess.run(args, cwd=cwd, capture_output=True, text=True, **kw)


def main_checkout():
    listing = sh(['git', 'worktree', 'list', '--porcelain'], Path(__file__).resolve().parent).stdout
    return Path(listing.splitlines()[0].split(' ', 1)[1])


def changed(tree):
    # Intent-to-add makes new files show in the diff.
    sh(['git', 'add', '-N', '.'], tree)
    return sh(['git', 'diff', '--name-only', 'HEAD'], tree).stdout.split()


def codex(tree, prompt, out, model, effort):
    out.mkdir(parents=True, exist_ok=True)
    command = [
        'codex', 'exec', '--sandbox', 'workspace-write', '-m', model,
        '-c', f'model_reasoning_effort="{effort}"', '-c', 'approval_policy="never"',
        # Apps and MCP servers run outside the sandbox.
        '--disable', 'apps', '-c', 'mcp_servers.playwright.enabled=false',
        '--json', '-o', str(out / 'report.md'), '-C', str(tree), '-',
    ]
    with open(out / 'events.jsonl', 'w') as events, open(out / 'err.log', 'w') as errors:
        return subprocess.run(command, input=prompt, text=True, stdout=events, stderr=errors,
                              timeout=1800).returncode


def usage(events):
    found = {}
    for line in events.read_text().splitlines():
        try:
            found = json.loads(line).get('usage') or found
        except ValueError:
            pass
    return found


def run(args):
    main = main_checkout()
    tree = main.parent / f'attica-codex-{args.name}'
    again = tree.exists()
    if not again:
        made = sh(['git', 'worktree', 'add', '-q', str(tree), '-b', f'codex/{args.name}', args.base], main)
        if made.returncode:
            sys.exit(made.stderr)
        # A real copy: a link out of the folder breaks the build inside the sandbox.
        shutil.copytree(main / 'frontend/node_modules', tree / 'frontend/node_modules', symlinks=True)
    brief = Path(args.brief).read_text()
    lead = 'This corrects your uncommitted change here (see `git diff`).\n' if again else ''
    out = Path(f'/tmp/codex-task/{args.name}')
    start = time.time()
    code = codex(tree, lead + RULES + brief, out, args.model, args.effort)
    spent = usage(out / 'events.jsonl')
    print(f'Codex exit {code}, {time.time() - start:.0f} s, {args.model} at {args.effort}, '
          f'{spent.get("input_tokens", "?")} tokens in, {spent.get("output_tokens", "?")} out')
    if code:
        print((out / 'err.log').read_text()[-1500:])
        sys.exit(code)
    print('\n== Report\n' + (out / 'report.md').read_text()[:3000])
    files = changed(tree)
    print('\n== Changed\n' + (sh(['git', 'diff', '--stat', 'HEAD'], tree).stdout or 'nothing\n'))
    for name in files:
        if any(mark in name for mark in RUNS_ITSELF):
            print(f'!! read before checking, this file runs during builds or tests: {name}')
    diff = sh(['git', 'diff', 'HEAD'], tree).stdout
    limit = 12000
    print(diff[:limit] + (f'\n... {len(diff) - limit} more characters: git -C {tree} diff HEAD' if len(diff) > limit else ''))
    print(f'\nNext, after reading the diff: python3 -I scripts/codex_task.py check {args.name}')


def check(args):
    main = main_checkout()
    tree = main.parent / f'attica-codex-{args.name}'
    if not tree.exists():
        sys.exit(f'no copy at {tree}')
    files = changed(tree)
    failed = False
    env = {**os.environ, 'SENTRY_DSN': ''}
    if args.backend or any(f.startswith('backend/') for f in files):
        done = sh([PYTHON, 'manage.py', 'test'], tree / 'backend/main', env=env, timeout=900)
        lines = [x for x in done.stderr.splitlines() if x.startswith(('Ran ', 'OK', 'FAILED', 'FAIL:', 'ERROR:'))]
        print('== Backend tests\n' + '\n'.join(lines[-8:]))
        failed |= done.returncode != 0
    if any(f.startswith('frontend/') for f in files):
        done = sh(['npm', 'run', 'build'], tree / 'frontend', timeout=600)
        print(f'== Build\n{"passed" if not done.returncode else done.stderr[-1000:]}')
        failed |= done.returncode != 0
    if args.specs:
        # The browser harness lives with the redesign board's records, outside version control.
        harness = main / 'artifacts/notes/work-boards/redesign-and-renovate/proof.py'
        source = harness.read_text().rsplit('\nmain()', 1)[0].replace('timeout 150', 'timeout 1500')
        space = {'__file__': str(harness), '__name__': 'harness'}
        exec(compile(source.replace('[-500:]', '[-3000:]'), str(harness), 'exec'), space)
        print('== Browser tests')
        space['run_spec'](tree, args.specs, f'codex-task-{args.name}')
    elif any(f.startswith('frontend/') for f in files):
        print('== Browser tests\nnot run: name them with --specs')
    sys.exit(1 if failed else 0)


def cli():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest='command', required=True)
    one = sub.add_parser('run')
    one.add_argument('name')
    one.add_argument('brief')
    one.add_argument('--effort', default='medium', choices=['low', 'medium', 'high', 'xhigh'])
    one.add_argument('--model', default='gpt-6-astra')
    one.add_argument('--base', default='main')
    one.set_defaults(func=run)
    two = sub.add_parser('check')
    two.add_argument('name')
    two.add_argument('--specs', nargs='*', default=[])
    two.add_argument('--backend', action='store_true')
    two.set_defaults(func=check)
    args = parser.parse_args()
    args.func(args)


if __name__ == '__main__':
    cli()
