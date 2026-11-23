#!/usr/bin/env python3
"""Draws the Attica session maps from the live board and git, and saves them at the repo root.

Run: python3 artifacts/notes/progress/session-maps/draw_session_maps.py
The notes in LOOPS say what each session is doing in words, so update them when that changes.
"""
import glob
import html
import json
import os
import subprocess
import tempfile
from datetime import datetime
from pathlib import Path

REPO = Path('/home/molef/Work/attica')
BOARD = json.loads((REPO / 'artifacts/notes/progress/board.json').read_text())
PROMPTS = REPO / 'artifacts/notes/progress/prompts'
STAMP = datetime.now().strftime('%-d %b %Y, %H:%M')
NODE_MODULES = '/home/molef/Work/attica-loop-design/frontend/node_modules'

LOOPS = [
    dict(n=1, code='bug', emoji='🐛', name='Bugs', state='working', id='e0506187-ff8b-40da-a1ce-d8f51c41b35c',
         cwd='/home/molef/Work/attica-loop-bugs', branch='loop/bugs', prompt='session-bugs.md',
         job='Makes the app truthful by fixing whatever stops or falsifies a whole event.',
         extra=['Merged everything into main at 583e8c1', 'Gave all 53 accounts a role, after a verified backup',
                'Extended bookable slots through 22 May 2027', 'Fixed the deleted draft that left a date full'],
         now=['Finishing the 9 tasks you approved.', 'It is running the final full test before it commits your records.'],
         next=['You: run one event by hand, about 30 min', 'Commit the records, right after R-1',
               'Finish F-3\'s paper trail, optional', 'Later: the 11 parked bugs, when you unpark them'],
         resume='Resume it if it stops before the 9 tasks are done.'),
    dict(n=2, code='arch', emoji='🏛️', name='Architecture', state='finished', id='80057208-d575-4192-99ed-8a4f65f03e4e',
         cwd='/home/molef/Work/attica', branch='none, it changes no app code', prompt='session-architecture.md',
         job='Draws the whole event from the code and proves which of its 50 state changes work.',
         extra=['main now runs 38 of the 50 state changes, with 0 broken'], now=['Finished. It has no step left.'],
         next=['Nothing is required', 'Rerun the 50-change proof after a big change to booking'],
         resume='No need to resume it unless booking logic changes.'),
    dict(n=3, code='design', emoji='🎨', name='Design', state='finished', id='3ae8cf95-393b-4cf3-b0b0-a27a68c21b2e',
         cwd='/home/molef/Work/attica', branch='loop/design', prompt='session-design.md',
         job='Designs the product on Claude Design and reviews every build against the design.',
         extra=['Reviewed O-3, P-1, P-2, P-3, P-4 and E-1 on database copies', 'Designed 5 more screens',
                'Designed the artist, venue and service view', 'Wrote the Re-design and renovate plan'],
         now=['Its loop stopped when E-1 passed, as you asked.'],
         next=['You: decide on artist email and phone', 'You: check who can open the shared canvas',
               'Click the new screens at phone width on the canvas', 'Launch Re-design Part 1 after R-1'],
         resume='Resume it to launch or steer the Re-design and renovate plan.'),
    dict(n=4, code='org', emoji='🎟️', name='Organizer', state='finished', id='dadfd68e-18ca-4a1c-81dd-7364429fbd75',
         cwd='/home/molef/Work/attica', branch='loop/organizer', prompt='session-organizer.md',
         job='Builds the whole event: sign-up, calendar, venue, artist, service, publish and tickets.',
         extra=['Its branch is merged into main at 583e8c1'], now=['Finished. All 8 of its rows are done.'],
         next=['Nothing is required', 'Its screens get restyled in Re-design Part 1'],
         resume='No need to resume it. Its work is in main.'),
    dict(n=5, code='friction', emoji='✨', name='Friction', state='working', id='61d8c70d-8ed0-48a6-9ff9-d322f6ffc88e',
         cwd='/home/molef/Work/attica', branch='loop/friction-round-1', prompt='session-friction.md',
         job='Makes creating an event simpler, one measured round at a time.',
         extra=['Round 1 kept at f505508: 8 to 6 clicks and 7 to 6 questions, with the whole-event test passing'],
         now=['Working on round 2, the next worst friction.', 'Your choice: it finishes, then the Attica sessions close.'],
         next=['Keep a round only if a measure falls, none rises and the whole-event test passes',
               'Take the next worst friction, up to 5 rounds', 'Stop after 2 rounds in a row that improve under 10%',
               'You: merge the rounds it kept'],
         resume='Resume it if it stops before its stop rule is met.'),
]

CSS = '''
*{box-sizing:border-box}body{margin:0;background:#fff;color:#111827;font:400 19px/1.38 "Inter","DejaVu Sans",system-ui,sans-serif}
.page{width:1800px;padding:42px 48px 40px}h1{margin:0;font-size:44px;line-height:1.1;letter-spacing:-.02em}.sub{margin:8px 0 0;color:#374151;font-size:23px}
.top{display:flex;justify-content:space-between;align-items:flex-start;gap:30px}.chip{flex:none;padding:9px 18px;border-radius:999px;font-weight:700;font-size:20px;text-transform:uppercase;letter-spacing:.03em}
.working{background:#ffedd5;color:#9a3412}.finished{background:#dcfce7;color:#166534}.waiting{background:#f3f4f6;color:#374151}
.meta{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:22px}.meta div{padding:11px 15px;border:1px solid #d1d5db;border-radius:9px;overflow-wrap:anywhere}.meta b{display:block;color:#4b5563;font-size:15px;font-weight:600;text-transform:uppercase;letter-spacing:.04em}
.bar{display:flex;align-items:center;gap:18px;margin:24px 0}.track{flex:1;height:26px;overflow:hidden;border:2px solid #222;border-radius:999px;background:#f3f4f6}.fill{height:100%;background:#22c55e}.pct{font-size:26px;font-weight:700;white-space:nowrap}
.flow{display:grid;grid-template-columns:1.45fr 34px 1fr 34px 1.2fr;align-items:stretch}.arrow{display:flex;align-items:center;justify-content:center;font-size:30px;font-weight:700}
.box{padding:18px 20px;border:2px solid #222;border-radius:12px}.box h2{margin:0 0 12px;font-size:25px}.done-box{background:#f0fdf4;border-color:#166534}.now-box{background:#fff7ed;border-color:#c2410c}.next-box{background:#f9fafb;border-color:#4b5563}
.rows{display:grid;grid-template-columns:1fr 1fr;gap:5px 18px}.rows.one{grid-template-columns:1fr}.r{font-size:17px}.r b{color:#166534}.line{margin:0 0 9px}.num{display:grid;grid-template-columns:32px 1fr;gap:5px;margin-bottom:7px}.num i{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;background:#374151;color:#fff;font-size:15px;font-style:normal;font-weight:700}
.continue{margin-top:20px;padding:18px 20px;border:2px solid #db2777;border-radius:12px;background:#fdf2f8}.continue h2{margin:0 0 7px;font-size:25px}code,pre{font-family:"DejaVu Sans Mono",monospace}pre{margin:9px 0 0;padding:13px 15px;border-radius:8px;background:#111827;color:#f9fafb;font-size:15.5px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}
.foot{margin-top:15px;color:#4b5563;font-size:15px}.stages{display:flex;align-items:stretch;gap:0;margin-top:26px}.stage{flex:1;min-width:0;padding:15px 13px;border:2px solid #222;border-radius:11px;font-size:17px}.stage b{display:block;margin-bottom:4px;font-size:20px;line-height:1.15}.stage.done{background:#dcfce7;border-color:#166534}.stage.doing{background:#ffedd5;border-color:#c2410c;box-shadow:0 0 0 4px #fdba74}.stage.todo{background:#f3f4f6;border-color:#6b7280}.stage.you{background:#fdf2f8;border-color:#db2777}.to{flex:none;width:28px;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:24px}
table{width:100%;margin-top:24px;border-collapse:collapse}th,td{padding:11px 12px;border:1.5px solid #9ca3af;text-align:left;vertical-align:top}th{background:#f3f4f6;font-size:17px}.mini{height:15px;margin-top:6px;overflow:hidden;border:1.5px solid #222;border-radius:9px;background:#f3f4f6}.mini span{display:block;height:100%;background:#22c55e}
.cols{display:grid;grid-template-columns:1fr 1fr 1fr;gap:18px;margin-top:24px}.green{background:#f0fdf4;border-color:#166534}.red{background:#fef2f2;border-color:#991b1b}.pink{background:#fdf2f8;border-color:#db2777}.steps{display:grid;grid-template-columns:repeat(11,1fr);gap:8px;margin-top:12px}.cell{min-height:145px;padding:10px 9px;border:2px solid #222;border-radius:10px;background:#fff;font-size:15.5px;line-height:1.25}.cell b{display:block;font-size:20px}.cell.gate{background:#fdf2f8;border-color:#db2777}.cell.side{background:#eaf1ff;border-color:#60a5fa}.cell.done{background:#dcfce7;border-color:#166534}.part{margin-top:24px;padding:16px;border:2px solid #222;border-radius:13px}.part h2{margin:0;font-size:27px}.key{display:flex;gap:18px;margin-top:17px;font-size:17px}.key span{display:inline-flex;align-items:center;gap:7px}.key i{width:20px;height:20px;border:2px solid #222;border-radius:5px}
'''


def e(text):
    return html.escape(str(text))


def git(*args):
    return subprocess.run(['git', '-C', str(REPO), *args], capture_output=True, text=True).stdout.strip()


def page(body):
    return f'<!doctype html><meta charset="utf-8"><style>{CSS}</style><div class="page">{body}<p class="foot">State at {STAMP}. Drawn from the live board by artifacts/notes/progress/session-maps/draw_session_maps.py</p></div>'


def loop_prompt(name):
    return ' '.join(' '.join((PROMPTS / name).read_text().split('\n\n')[0].split()).split())


def steps_of(code):
    return [s for s in BOARD['steps'] if s.get('owner') == code]


def reopen(loop):
    """Background sessions reopen with attach. Loop 5 runs in the editor, so it reopens with --resume."""
    if loop['n'] == 5:
        return f"cd {loop['cwd']} && claude --resume {loop['id']}"
    return f"claude attach {loop['id'][:8]}"


def resume(loop):
    return f"{reopen(loop)}\n{loop_prompt(loop['prompt'])}"


def session_page(loop):
    rows = steps_of(loop['code'])
    done = [s for s in rows if s['state'] == 'done']
    pct = round(100 * len(done) / len(rows)) if rows else 0
    commit = git('log', '-1', '--format=%h %s', loop['branch'])[:58] if loop['branch'].startswith('loop/') else 'makes no commits'
    many = len(done) > 8
    items = ''.join(f'<div class="r"><b>✓</b> {e(s["label"])}</div>' for s in done)
    items += ''.join(f'<div class="r"><b>✓</b> {e(t)}</div>' for t in loop['extra'])
    if not items:
        items = '<div class="r">No row has finished yet.</div>'
    doing = ''.join(f'<p class="line"><b>{e(s["label"])}</b></p>' for s in rows if s['state'] == 'doing')
    now = doing + ''.join(f'<p class="line">{e(t)}</p>' for t in loop['now'])
    nexts = ''.join(f'<div class="num"><i>{i}</i><span>{e(t)}</span></div>' for i, t in enumerate(loop['next'], 1))
    word = {'working': 'Working', 'finished': 'Finished'}[loop['state']]
    return page(f'''<div class="top"><div><h1>{loop['emoji']} Loop {loop['n']}: {e(loop['name'])}</h1><p class="sub">{e(loop['job'])}</p></div><span class="chip {loop['state']}">{word}</span></div>
<div class="meta"><div><b>Session</b>{loop['id'][:8]}</div><div><b>Branch</b>{e(loop['branch'])}</div><div><b>Latest commit</b>{e(commit)}</div></div>
<div class="bar"><span class="pct">{len(done)} of {len(rows)} rows</span><div class="track"><div class="fill" style="width:{pct}%"></div></div><span class="pct">{pct}%</span></div>
<div class="flow"><section class="box done-box"><h2>Done</h2><div class="rows {'' if many else 'one'}">{items}</div></section><div class="arrow">→</div><section class="box now-box"><h2>Now</h2>{now}</section><div class="arrow">→</div><section class="box next-box"><h2>Plan to completion</h2>{nexts}</section></div>
<section class="continue"><h2>To continue this session</h2><span>{e(loop['resume'])}</span><pre>{e(resume(loop))}</pre></section>''')


def overview():
    counts = {}
    for s in BOARD['steps']:
        counts[s['state']] = counts.get(s['state'], 0) + 1
    total = len(BOARD['steps'])
    done = counts.get('done', 0)
    stages = [('done', 'Shared board', 'Loop 0, 1 row'), ('done', 'A truthful base', 'Loop 1, 28 rows'), ('done', 'Whole event drawn', 'Loop 2, 1 row'),
              ('done', 'Design approved', 'Loop 3, 4 rows'), ('done', 'Whole event works', 'Loop 4, 8 rows'), ('done', 'Merged into main', '583e8c1'),
              ('doing', 'Simpler create event', 'Loop 5, R-1: you are here'), ('you', 'Re-design Part 1', '18 routes, you launch it'),
              ('you', 'Launch Attica', 'your call'), ('todo', 'Re-design Part 2', 'brand and 41 routes')]
    flow = '<div class="to">→</div>'.join(f'<div class="stage {k}"><b>{e(a)}</b>{e(b)}</div>' for k, a, b in stages)
    rows = ''
    for loop in LOOPS:
        mine = steps_of(loop['code'])
        ok = sum(s['state'] == 'done' for s in mine)
        pct = round(100 * ok / len(mine))
        rows += (f'<tr><td><b>{loop["emoji"]} Loop {loop["n"]}: {e(loop["name"])}</b></td><td>{ok} of {len(mine)}<div class="mini"><span style="width:{pct}%"></span></div></td>'
                 f'<td><span class="chip {loop["state"]}" style="font-size:15px;padding:4px 11px">{loop["state"]}</span></td><td>{e(loop["now"][0])}</td><td>{e(loop["next"][0])}</td>'
                 f'<td>ATTICA-0{loop["n"]}</td></tr>')
    return page(f'''<div class="top"><div><h1>Attica: where we are and the plan to completion</h1><p class="sub">Finish line: one organizer runs a whole event with all five parties. That is proved and in main.</p></div><span class="chip working">{done} of {total} steps</span></div>
<div class="bar"><div class="track"><div class="fill" style="width:{round(100 * done / total)}%"></div></div><span class="pct">{round(100 * done / total)}%</span></div>
<div class="stages">{flow}</div>
<table><tr><th>Session</th><th style="width:150px">Rows</th><th>State</th><th>Now</th><th>Next</th><th>Its map</th></tr>{rows}</table>
<div class="cols"><section class="box pink"><h2>What you do next</h2><div class="num"><i>1</i><span>Run one event by hand, about 30 min</span></div><div class="num"><i>2</i><span>Decide on artist email and phone</span></div><div class="num"><i>3</i><span>Check who can open the shared canvas</span></div></section>
<section class="box"><h2>Before launch</h2><div class="num"><i>1</i><span>Stop the public API returning unpublished drafts</span></div><div class="num"><i>2</i><span>Let R-1 finish and merge its kept rounds</span></div><div class="num"><i>3</i><span>Run Re-design Part 1</span></div></section>
<section class="box"><h2>Where the maps are</h2><div class="num"><i>0</i><span>ATTICA-00: this page</span></div><div class="num"><i>1</i><span>ATTICA-01 to 05: one per session</span></div><div class="num"><i>6</i><span>ATTICA-06: stop and continue</span></div><div class="num"><i>7</i><span>ATTICA-07: the Re-design plan</span></div></section></div>''')


def continue_page():
    rows = ''
    need = {1: 'If it stops before its 9 tasks finish', 2: 'Not needed', 3: 'To launch the Re-design', 4: 'Not needed', 5: 'If it stops before its stop rule'}
    for loop in LOOPS:
        rows += f'<tr><td><b>{loop["emoji"]} Loop {loop["n"]}</b></td><td>{need[loop["n"]]}</td><td><code>{e(reopen(loop))}</code></td><td><code>{e(loop["prompt"])}</code></td></tr>'
    stages = [('you', '1. Stop', 'claude stop <id>, or shut the machine down'), ('done', '2. Nothing important is lost', 'The board, commits and unsaved code stay'),
              ('you', '3. Read the board', 'It says what is done and what is next'), ('you', '4. Reopen each session', 'Only those stopped with work left'),
              ('you', '5. Paste its /loop line', 'This restarts its wake-ups'), ('doing', '6. It carries on', 'Rebuilds its database copy and reruns its last check')]
    flow = '<div class="to">→</div>'.join(f'<div class="stage {k}"><b>{e(a)}</b>{e(b)}</div>' for k, a, b in stages)
    return page(f'''<div class="top"><div><h1>How to stop the agents and continue later</h1><p class="sub">Stopping is safe. The work lives on disk, so each agent picks up from the board.</p></div></div>
<div class="stages">{flow}</div>
<div class="cols"><section class="box green"><h2>Survives a stop</h2><div class="r">✓ The progress board: what is done and next</div><div class="r">✓ Commits on every branch</div><div class="r">✓ Unsaved code in each worktree</div><div class="r">✓ decisions.md, backlog.md, requests.md</div><div class="r">✓ Every session's conversation</div></section>
<section class="box red"><h2>Is lost, and rebuilt on restart</h2><div class="r">✗ Scheduled wake-ups and monitors</div><div class="r">✗ The running app on ports 8000 and 5173</div><div class="r">✗ Database copies in /tmp</div><div class="r">✗ Test runs in progress</div><div class="r">The /loop line brings all of these back.</div></section>
<section class="box pink"><h2>Check first</h2><pre>cd /home/molef/Work/attica
python3 scripts/progress_board.py line
python3 -I ~/.claude/skills/session-status/scripts/session_status.py --repo /home/molef/Work/attica --line</pre></section></div>
<table><tr><th style="width:120px">Session</th><th style="width:300px">Reopen it</th><th>Step 4: reopen</th><th style="width:250px">Step 5: paste /loop Follow</th></tr>{rows}</table>
<section class="continue"><h2>Step 5, the line to paste, with that session's file</h2><pre>/loop Follow /home/molef/Work/attica/artifacts/notes/progress/prompts/&lt;its session file&gt; to its end. Read /home/molef/Work/attica/artifacts/notes/progress/prompts/shared-rules.md on every tick.</pre></section>
<section class="continue" style="border-color:#2563eb;background:#eff6ff"><h2>The Re-design board continues the same way</h2>Check it with this command, then run its launch command again. Finished steps stay finished, and a step a stopped worker was holding returns to the queue when its lease runs out.<pre>python3 -I ~/.claude/skills/progress-map/scripts/supervise.py status /home/molef/Work/attica/artifacts/notes/work-boards/redesign-and-renovate</pre></section>''')


def redesign_page():
    run = REPO / 'artifacts/notes/work-boards/redesign-and-renovate/steps.json'
    steps = json.loads(run.read_text())
    short = {'baseline': 'You start it, then record all 59 routes', 'design-core-screens': 'Design 8 core screens', 'publish-core-screens': 'You approve, publish to canvas',
             'foundation': 'Shared parts: face, gallery, states', 'build-organizer-screens': 'My work, event page', 'build-provider-work': 'Provider work, availability',
             'build-provider-views': 'Artist, venue, service views', 'build-entry-screens': 'Home, login, sign-up, onboarding', 'build-discovery-screens': 'Search, lists, messages',
             'integrate-part-1': 'Prove all 18 routes', 'merge-part-1': 'You review and merge', 'brand-directions': 'You start Part 2: 3 brand directions', 'publish-brand-directions': 'You pick a brand',
             'design-system': 'Design system, new logo', 'design-remaining-screens': 'Design 26 routes', 'publish-remaining-designs': 'You approve, publish',
             'build-booking-screens': 'Booking, 7 routes', 'build-account-screens': 'Accounts, 12 routes', 'build-listing-and-ops-screens': 'Listings and ops, 7 routes',
             'retire-wizard': 'You approve, redirect 15 old routes', 'integrate-part-2': 'Prove all 59 routes', 'merge-part-2': 'You review and merge'}
    side = {'build-organizer-screens', 'build-provider-work', 'build-provider-views', 'build-entry-screens', 'build-discovery-screens',
            'build-booking-screens', 'build-account-screens', 'build-listing-and-ops-screens', 'retire-wizard'}
    def cell(i, s):
        kind = 'gate' if s.get('gate') else ('side' if s['id'] in side else '')
        return f'<div class="cell {kind}"><b>{i}</b>{e(short[s["id"]])}</div>'
    one = ''.join(cell(i, s) for i, s in enumerate(steps[:11], 1))
    two = ''.join(cell(i, s) for i, s in enumerate(steps[11:], 12))
    return page(f'''<div class="top"><div><h1>Re-design and renovate: the plan</h1><p class="sub">One design across all 59 routes. Nothing is running. You launch it after R-1.</p></div><span class="chip waiting">Ready to launch</span></div>
<section class="part" style="background:#f8fbff"><h2>Part 1: Renovate, before launch · 18 routes</h2><div class="steps">{one}</div></section>
<div style="text-align:center;font-size:24px;font-weight:700;margin-top:14px">↓ Attica launches, and you start Part 2 ↓</div>
<section class="part" style="margin-top:12px"><h2>Part 2: Re-design, after launch · brand and 41 routes</h2><div class="steps">{two}</div></section>
<div class="key"><span><i style="background:#fff"></i>One agent</span><span><i style="background:#eaf1ff;border-color:#60a5fa"></i>Agents side by side, 3 at a time</span><span><i style="background:#fdf2f8;border-color:#db2777"></i>Waits for you</span></div>
<div class="cols"><section class="box"><h2>Where every route goes</h2><div class="r">10 already designed</div><div class="r">8 core screens added</div><div class="r">26 others, after launch</div><div class="r">15 old wizard routes redirected</div></section>
<section class="box pink"><h2>Before you launch</h2><div class="r">✓ loop/organizer is merged into main</div><div class="r">○ R-1 finished, kept rounds merged</div><div class="r">○ Artist email and phone decided</div></section>
<section class="box"><h2>To launch</h2>Open plans/route-redesign-and-renovate.md and follow "Launching the agents": create the board, open the first gate, start the workers.</section></div>''')


def render(pages):
    with tempfile.TemporaryDirectory() as folder:
        jobs = []
        for i, (name, content) in enumerate(pages):
            path = Path(folder) / f'{i}.html'
            path.write_text(content)
            jobs.append([str(path), str(REPO / name)])
        chrome = sorted(glob.glob(os.path.expanduser('~/.cache/ms-playwright/chromium_headless_shell-*/chrome-*/*shell')))[-1]
        node = '''const {chromium}=require('playwright');(async()=>{const jobs=JSON.parse(process.argv[2]);const b=await chromium.launch({executablePath:process.argv[1]});const p=await b.newPage({viewport:{width:1800,height:1000}});for(const [src,out] of jobs){await p.goto('file://'+src);await p.waitForTimeout(150);const over=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);await p.screenshot({path:out,fullPage:true});console.log(out.split('/').pop(),'overflow',over)}await b.close()})()'''
        subprocess.run(['node', '-e', node, chrome, json.dumps(jobs)], check=True, env={**os.environ, 'NODE_PATH': NODE_MODULES})


render([('ATTICA-00-start-here-whole-project-progress-and-plan-to-completion.png', overview())]
       + [(f"ATTICA-0{l['n']}-loop-{l['n']}-{l['name'].lower()}-progress-and-plan-to-completion.png", session_page(l)) for l in LOOPS]
       + [('ATTICA-06-how-to-stop-and-continue-the-agents.png', continue_page()),
          ('ATTICA-07-redesign-and-renovate-plan.png', redesign_page())])
