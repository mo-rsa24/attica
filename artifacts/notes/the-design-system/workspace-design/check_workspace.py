"""Checks the create event workspace design: every wizard field has a label, and its logic behaves.

Usage: python3 check_workspace.py [path/to/Workspace.dc.html]
Needs Node. Reads the wizard's source from the loop/design worktree and changes nothing.
"""
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
MAP = HERE.parent / 'where-every-wizard-field-goes.md'
DESIGN = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / 'Workspace.dc.html'
SRC = Path('/home/molef/Work/attica-loop-design/frontend/src')


def wizard_fields():
    step1 = (SRC / 'ListingStep1.jsx').read_text()
    state = re.search(r'defaultFormState\s*=\s*\{(.*?)\};', step1, re.S)
    body = state.group(1) if state else re.search(r"eventName: ''.*?\n\s*\}", step1, re.S).group(0)
    fields = set(re.findall(r'\b([a-zA-Z]+):', body))
    step5 = (SRC / 'ListingStep5.jsx').read_text()
    block = re.search(r'base_price: basePrice,(.*?)access_type', step5, re.S).group(0)
    fields |= set(re.findall(r'\b([a-z_]+):', block)) | {'access_type', 'currency'}
    step7 = (SRC / 'ListingStep7.jsx').read_text()
    fields |= set(re.findall(r"^\s*'([^']+)':\s*[A-Z]", step7, re.M))
    return fields


def labels():
    rows = []
    for line in MAP.read_text().splitlines():
        cells = [c.strip() for c in line.strip().strip('|').split('|')]
        if line.startswith('|') and len(cells) == 4 and cells[0] not in ('Wizard step', '---'):
            rows.append(cells)
    return rows


FLOW = r"""
class DCLogic { constructor(props) { this.props = props || {}; } setState(next) { Object.assign(this.state, next); } }
const holes = %s;
%s
const c = new Component({});
let failed = 0;
const check = (name, ok) => { if (!ok) failed += 1; console.log((ok ? 'PASS  ' : 'MISS  ') + name); };
const v = () => c.renderVals();
const row = (list, name) => v()[list].find((p) => p.name.startsWith(name));
const act = (list, name, label) => row(list, name).actions.find((a) => a.label === label).act();
const labels = (list, name) => row(list, name).actions.map((a) => a.label).join(', ');
const type = (key, value, t = 'text') => v().on[key]({ target: { type: t, value } });
const aliases = new Set(['a','d','h','s','b','m','p','t','x','r','o','g','true','false']);
const first = v();
const unknown = holes.filter((h) => { const root = h.split('.')[0]; return !aliases.has(root) && !(root in first); });
check('every template value exists (' + holes.length + ' read)', unknown.length === 0);
if (unknown.length) console.log(unknown);
const deep = holes.filter((h) => /^(e|on|sWhen|sAbout|sWhere|sPeople|sTickets)\./.test(h) && first[h.split('.')[0]][h.split('.')[1]] === undefined);
check('every nested value exists', deep.length === 0);
if (deep.length) console.log(deep);
check('it opens on the calendar with no panel', !first.hasPanel && !first.hasPop && first.mainCls.trim() === 'main');

first.days[5].slots[8].pick();
check('clicking Saturday 18:00 opens the popover at 18:00 to 19:00', v().hasPop && v().popStart === '18:00' && v().popEnd === '19:00');
v().popContinue();
check('continuing with no name is refused', v().hasPop && v().popError === 'Give your event a name.');
v().onPopName({ target: { value: 'Launch Party' } });
v().onPopEnd({ target: { value: '17:00' } });
v().popContinue();
check('an end before the start is refused', v().hasPop && /end after/.test(v().popError));
v().onPopEnd({ target: { value: '23:00' } });
v().onPopGuests({ target: { value: '-3' } });
v().popContinue();
check('a negative guest count is refused', v().hasPop && /1 guest/.test(v().popError));
v().onPopGuests({ target: { value: '' } });
let prevented = 0;
v().popKeys({ key: 'Enter', target: { tagName: 'INPUT' }, preventDefault: () => { prevented += 1; } });
check('Enter in a field saves and opens the panel', v().hasPanel && !v().hasPop && prevented === 1 && v().e.name === 'Launch Party');
check('with no guests the panel opens on When and guests', v().sWhen.open && v().guestsFirst);
check('4 details are left: guests, description, province, address', v().leftLabel === '4 details left');
check('the block sits on Saturday, 18:00 to 23:00', v().days[5].blocks.length === 1 && v().days[5].blocks[0].time === '18:00 to 23:00');
check('the block spans 5 of the 14 hours', Math.abs(parseFloat(v().days[5].blocks[0].height) - (5 / 14) * 100) < 0.01);

v().sWhen.next();
check('Next moves to About', v().sAbout.open && !v().sWhen.open);
v().sAbout.next(); check('Next moves to Where', v().sWhere.open);
act('venueRows', 'Rise', 'Request');
check('a request with no guests is refused', v().whereError && row('venueRows', 'Rise').status === 'none' && v().e.address === '');
v().goMissing();
check('the details-left button opens the first missing section', v().sWhen.open);
type('guests', '200', 'number');
check('entering guests leaves 3 details', v().leftLabel === '3 details left');
v().sWhere.toggle();
act('venueRows', 'Rise', 'Request');
check('requesting a venue fills its address and province', v().e.address === 'Rise Rooftop, Sandton, Johannesburg' && v().e.region === 'Gauteng' && v().regionFilled);
check('and marks it waiting', row('venueRows', 'Rise').label === 'Waiting for reply');
check('only the description is left', v().leftLabel === '1 detail left');
type('address', '');
check('clearing the address shows all 3 venues again', v().venueRows.length === 3);
type('address', '12 My Own Road');
check('a typed address with no match keeps the requested venue only', v().venueRows.length === 1);
check('a typed address does not claim the province came from a venue', !v().regionFilled);
check('the requested venue offers its address back', labels('venueRows', 'Rise') === 'Withdraw, Use this address');
act('venueRows', 'Rise', 'Use this address');
check('Use this address restores it', v().e.address.startsWith('Rise Rooftop') && labels('venueRows', 'Rise') === 'Withdraw');
type('address', 'zzzz');
act('venueRows', 'Rise', 'Withdraw');
check('a withdrawn venue stays on the list', v().venueRows.length === 1);
check('a withdrawn request cannot ask again for 1 hour', row('venueRows', 'Rise').actions[0].blocked && /1 hour/.test(row('venueRows', 'Rise').note));
row('venueRows', 'Rise').preview({ target: { value: 'none' } });
check('no match shows the own-address hint', v().noVenueMatch);
type('address', 'Rise Rooftop, Sandton, Johannesburg');

row('venueRows', 'Rise').preview({ target: { value: 'counter' } });
check('a new time offers accept, reject and withdraw', labels('venueRows', 'Rise') === 'Accept new time, Reject, Withdraw');
act('venueRows', 'Rise', 'Reject');
check('reject a new time', row('venueRows', 'Rise').status === 'declined');
row('venueRows', 'Rise').preview({ target: { value: 'counter' } });
act('venueRows', 'Rise', 'Withdraw');
check('withdraw a new time', row('venueRows', 'Rise').status === 'withdrawn');
row('venueRows', 'Rise').preview({ target: { value: 'expired' } });
check('no reply in 48 hours', labels('venueRows', 'Rise') === 'Request again');
act('venueRows', 'Rise', 'Request again');
check('an expired request can ask again', row('venueRows', 'Rise').status === 'pending');
row('artistRows', 'Sample Live').preview({ target: { value: 'approved' } });
check('an instant listing goes straight to held', row('artistRows', 'Sample Live').status === 'held');
row('artistRows', 'Sample Live').preview({ target: { value: 'none' } });
row('venueRows', 'Rise').preview({ target: { value: 'approved' } });
row('artistRows', 'Sample DJ').preview({ target: { value: 'approved' } });
check('two accepted providers offer one Hold all', v().hasHoldAll && v().holdAllLabel === 'Hold all 2');
v().openPublish();
check('review warns about accepted providers with no hold', v().publishOpen && v().hasUnheld && /2 accepted providers/.test(v().unheldCopy));
check('publish is blocked until the description exists', v().cannotPublish && /a description/.test(v().missingCopy));
v().missingRows[0].pick();
check('a missing item opens its section', v().sAbout.open && !v().publishOpen);
type('description', 'A launch party.');
check('nothing is left', v().leftLabel === 'Ready to publish' && v().cannotPublish === false);
v().holdAll();
check('Hold all holds both', row('venueRows', 'Rise').status === 'held' && row('artistRows', 'Sample DJ').status === 'held' && !v().hasHoldAll);
act('venueRows', 'Rise', 'Let go');
check('let go of a hold', row('venueRows', 'Rise').label === 'Hold ended' && v().hasHoldAll);
act('venueRows', 'Rise', 'Hold again');
check('hold again', row('venueRows', 'Rise').status === 'held');
v().openGuest();
check('the guest page shows the draft and cannot be reserved', v().guestOpen && v().guestNotLive && !v().canReserve);
v().closeGuest();
v().openPublish();
check('review lists what publishing does', v().publishRows.length === 2 && v().publishRows[0].outcome === 'Becomes a booking when you publish.');
v().publish();
check('publish marks the event live', v().stateLabel === 'Published' && !v().publishOpen && v().notPublished === false);
check('the calendar block turns live', /block-live/.test(v().days[5].blocks[0].cls) && v().days[5].blocks[0].parties[0].title === 'Venue: Slot held');
v().openGuest();
check('a guest can reserve once live', v().canReserve);
v().reserve();
check('reserving takes no payment', v().reserved && !v().canReserve);
v().closeGuest();
v().closePanel();
check('closing the panel gives the calendar the full width', !v().hasPanel && v().mainCls.trim() === 'main');
v().days[1].slots[0].pick();
v().onPopName({ target: { value: 'Second' } });
v().popLater();
check('Save for later adds a draft and keeps the panel closed', !v().hasPanel && v().days[1].blocks.length === 1);
v().days[5].blocks[0].pick();
check('clicking an event reopens its panel', v().hasPanel && v().e.name === 'Launch Party');
type('name', '');
v().openPublish();
check('publish is blocked with no event name', v().cannotPublish === true);

const k = new Component({});
const kv = () => k.renderVals();
check('the week has one keyboard tab stop', kv().days.flatMap((d) => d.slots).filter((x) => x.tab === 0).length === 1);
kv().days[0].slots[8].keys({ key: 'ArrowRight', preventDefault() {} });
check('an arrow key moves the tab stop to the next day', kv().days[1].slots[8].tab === 0 && kv().days[0].slots[8].tab === -1);
kv().days[1].slots[8].keys({ key: 'ArrowDown', preventDefault() {} });
check('the down arrow moves one hour', kv().days[1].slots[9].tab === 0);
kv().days[6].slots[13].keys({ key: 'ArrowRight', preventDefault() {} });
check('the tab stop cannot leave the week', kv().days[6].slots[13].tab === 0);
kv().days[5].slots[8].pick();
kv().onPopName({ target: { value: 'Keys' } });
kv().onPopGuests({ target: { value: '50' } });
kv().popKeys({ key: 'Enter', target: { tagName: 'INPUT' }, preventDefault() {} });
check('the panel opens from the keyboard', kv().hasPanel);
kv().openPublish();
kv().panelKeys({ key: 'Escape', stopPropagation() {} });
check('Escape closes the review first', kv().hasPanel && !kv().publishOpen);
kv().panelKeys({ key: 'Escape', stopPropagation() {} });
check('Escape then closes the panel', !kv().hasPanel);
kv().days[5].blocks[0].pick();
if (!kv().sWhere.open) kv().sWhere.toggle();
const hall = () => kv().venueRows.find((x) => x.name.startsWith('Sample Hall'));
hall().preview({ target: { value: 'held' } });
check('a held provider with a deposit says so', hall().label === 'Held, deposit needed' && /will not book/.test(hall().note));
kv().openPublish();
check('review warns about the deposit', kv().hasDepositHeld && /deposit/.test(kv().depositCopy) && /Will not be booked/.test(kv().publishRows[0].outcome));
kv().closePublish();
hall().preview({ target: { value: 'approved' } });
check('an accepted provider has no deposit warning yet', !kv().hasDepositHeld && hall().label === 'Accepted, hold needed');
const n = new Component({});
const nv = () => n.renderVals();
const nr = (name) => nv().artistRows.find((x) => x.name.startsWith(name));
nv().days[5].slots[8].pick();
nv().onPopName({ target: { value: 'Price' } }); nv().onPopEnd({ target: { value: '23:00' } }); nv().onPopGuests({ target: { value: '100' } });
nv().popContinue();
check('a provider shows their listed price', nr('Sample DJ').detail === 'Listed at R 5,000' || /Listed at R.5/.test(nr('Sample DJ').detail));
nr('Sample DJ').preview({ target: { value: 'counter' } });
check('a new time says what the time and price are', /Proposes 19:00 to 23:00 for R.6/.test(nr('Sample DJ').note));
nr('Sample DJ').actions.find((a) => a.label === 'Accept new time').act();
check('accepting records the agreed time and price', nr('Sample DJ').status === 'approved' && /Agreed R.6.500, 19:00 to 23:00/.test(nr('Sample DJ').detail));
nv().holdAll();
n.patch({ description: 'x', region: 'Gauteng', address: 'Sandton' });
nv().openPublish();
check('review names the agreed time and price', /19:00 to 23:00 for R.6/.test(nv().publishRows[0].outcome));
nv().publish();
check('a live event shows 0 reserved', /^0 reserved/.test(nv().sTickets.summary));
nv().openGuest(); nv().reserve(); nv().closeGuest();
check('the organizer sees the reserved count rise', /^1 reserved/.test(nv().sTickets.summary));
console.log(failed ? failed + ' behaviour checks missed' : 'all behaviour checks pass');
process.exit(failed ? 2 : 0);
"""


def main():
    source = DESIGN.read_text()
    readable = source.replace('&amp;', '&')
    rows = labels()
    lost = [f'{r[1]} -> {r[3]}' for r in rows if r[3] not in readable]
    fields = wizard_fields()
    named = ' '.join(r[1] for r in rows)
    unplaced = sorted(f for f in fields if f not in named)
    lost += [f'no row for {f}' for f in unplaced]
    print(f'fields read from the wizard source: {len(fields)}')
    print(f'source fields with no row: {len(unplaced)} {unplaced}')
    print(f'rows in the field map: {len(rows)}')
    print(f'labels missing from the workspace: {len(lost)} {lost}')
    script = re.search(r'<script type="text/x-dc"[^>]*>(.*?)</script>', source, re.S).group(1)
    template = re.search(r'<x-dc>(.*?)</x-dc>', source, re.S).group(1)
    holes = sorted(set(re.findall(r'\{\{\s*([\w$.]+)\s*\}\}', template)))
    with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False) as flow:
        flow.write(FLOW % (json.dumps(holes), script))
    run = subprocess.run(['node', flow.name], capture_output=True, text=True, timeout=30)
    Path(flow.name).unlink()
    print(run.stdout, end='')
    if run.stderr:
        print(run.stderr[:1200])
    print(f"logic checks: {run.stdout.count('PASS  ')} passed, {run.stdout.count('MISS  ')} missed")
    ok = not lost and run.returncode == 0
    print('RESULT:', 'PASS' if ok else 'MISS')
    sys.exit(0 if ok else 2)


main()
