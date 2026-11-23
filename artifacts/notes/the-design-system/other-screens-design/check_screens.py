"""Runs each design board's logic in Node: every template value exists, and the key paths behave."""
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(sys.argv[1])
STUB = "class DCLogic { constructor(props) { this.props = props || {}; } setState(next) { Object.assign(this.state, next); } }\n"
COMMON = r"""
let failed = 0;
const check = (name, ok) => { if (!ok) failed += 1; console.log((ok ? 'PASS  ' : 'MISS  ') + BOARD + ': ' + name); };
const c = new Component({});
const v = () => c.renderVals();
const ALIASES = new Set(['a','b','c','d','f','l','m','n','p','q','r','t','w','x','true','false']);
const first = v();
const unknown = HOLES.filter((h) => { const root = h.split('.')[0]; return !ALIASES.has(root) && !(root in first); });
check('every template value exists (' + HOLES.length + ' read)', unknown.length === 0);
if (unknown.length) console.log(unknown);
const nested = HOLES.filter((h) => h.includes('.') && !ALIASES.has(h.split('.')[0]) && h.split('.').reduce((o, k) => (o == null ? o : o[k]), first) === undefined);
check('every nested value exists', nested.length === 0);
if (nested.length) console.log(nested);
const rowKeys = (alias, list) => { const fields = HOLES.filter((h) => h.startsWith(alias + '.')).map((h) => h.split('.')[1]); return list.every((item) => fields.every((k) => item[k] !== undefined)); };
"""
TESTS = {
    'My-Work.dc.html': r"""
check('row fields exist', rowKeys('r', v().rows));
check('opens on all 5 events', v().rows.length === 5 && v().filters[0].count === 5);
check('needs-you counts 3', v().filters[1].count === 3);
v().filters[1].pick();
check('Needs you filters the list', v().rows.length === 3);
v().filters[2].pick();
check('Drafts shows only drafts', v().rows.length === 2 && v().sel.isDraft);
v().filters[3].pick();
check('Live shows only live events, never Delete', v().rows.length === 3 && !v().sel.isDraft && v().sel.mainLabel === 'Open event page');
v().filters[0].pick();
v().rows[2].pick();
check('picking a row fills the detail', v().sel.name === 'Jazz on the Terrace' && v().sel.people.length === 3);
const venue = () => v().sel.people[0];
check('a booked provider offers open, message, cancel', venue().actions.map((a) => a.label).join() === 'Open,Message,Cancel');
venue().actions[2].act();
check('cancel asks first', venue().actions[0].label === 'Yes, cancel' && venue().label === 'Booked');
venue().actions[1].act();
check('Keep leaves it booked', venue().label === 'Booked');
venue().actions[2].act(); venue().actions[0].act();
check('confirming cancels the booking', venue().label === 'Cancelled');
v().rows[0].pick();
v().askDelete();
check('delete asks first', v().confirmingDelete && v().rows.length === 5);
v().keepDraft();
check('Keep draft keeps it', !v().confirmingDelete && v().rows.length === 5);
v().askDelete(); v().doDelete();
check('confirming deletes only that draft', v().rows.length === 4 && !v().rows.some((r) => r.name === 'Afrobeat Summer Fest'));
for (const state of ['loading', 'empty', 'error']) { v().pickView({ target: { value: state } }); check('state shows: ' + state, !v().isNormal && v()['is' + state[0].toUpperCase() + state.slice(1)]); }
v().retry();
check('Try again returns to the list', v().isNormal);
v().filters[4].pick();
check('Requests lists every open request across events', v().isFlat && v().flatRows.length === 2 && v().flatRows.every((x) => x.line.includes(' for ')));
v().filters[5].pick();
check('Bookings lists bookings across events', v().isFlat && v().flatLabel === 'Bookings' && v().flatRows.length > 0);
v().flatRows[0].open();
check('a booking row opens the booking', /opens booking/.test(v().toast));
v().filters[0].pick();
const jazz = v().rows.findIndex((r) => r.name === 'Jazz on the Terrace');
v().rows[jazz].pick();
check('a provider with no chat says so', v().sel.people[2].actions[1].label === 'Chat unavailable' && v().sel.people[2].actions[1].blocked);
check('booking notes are kept', v().sel.people[1].note.includes('sound check'));
check('the organizer sees reserved tickets on a live event', /48 tickets reserved/.test(v().sel.guests));
""",
    'Event-Page.dc.html': r"""
check('shows a real price', v().priceLabel === 'R 150');
check('a guest count is not called attendance', v().facts.some((f) => f.label === 'Planned for'));
v().more(); v().more();
check('the total follows the quantity', v().qty === 3 && v().total === 'R 450');
for (let i = 0; i < 20; i += 1) v().more();
check('quantity stops at the buyer limit', v().qty === 10 && v().atMax);
v().reserve();
check('reserving confirms with no payment', v().isReserved && !v().canChoose && /No payment/.test(v().reservedLine));
v().pickVariant({ target: { value: 'free' } });
check('a free event reads Free and resets', v().priceLabel === 'Free' && v().qty === 1 && v().canChoose);
v().pickVariant({ target: { value: 'age' } });
check('18+ comes from the event', v().facts.find((f) => f.label === 'Age').value === 'Over 18 only');
v().pickVariant({ target: { value: 'invite' } });
check('invite-only cannot be reserved', v().isInvite && !v().canChoose);
v().pickVariant({ target: { value: 'photo' } });
check('organizer photos have a place', v().hasPhoto && v().posterCls === 'has-photo');
v().pickView({ target: { value: 'missing' } });
check('a missing event has its own state', v().isMissing && !v().isNormal);
""",
    'Provider-Work.dc.html': r"""
check('request fields exist', rowKeys('r', v().requests));
check('2 requests need a reply', /2 requests/.test(v().subline));
check('requests are grouped', v().requests[0].heading === 'Awaiting your reply' && v().requests.some((r) => r.hasHeading && r.heading === 'Previous requests'));
v().requests[0].accept();
check('Accept moves it to accepted', /1 request/.test(v().subline));
const open = () => v().requests.find((r) => r.canAnswer || r.proposing || r.declining);
open().openPropose();
check('propose opens its form', open().proposing);
v().onEnd({ target: { value: '2026-11-01T10:00' } });
open().sendPropose();
check('an end before the start is refused', v().hasFormError && open().proposing);
v().onEnd({ target: { value: '2026-12-05T19:00' } });
v().closeForm();
open().openDecline();
v().onMessage({ target: { value: 'Away that week' } });
open().sendDecline();
check('decline keeps its reason', v().requests.some((r) => r.label === 'Declined' && r.message === 'Your reason: Away that week'));
for (const [role, label] of [['ARTIST', 'My bookings'], ['SERVICE_PROVIDER', 'My offerings'], ['VENUE_MANAGER', 'My venues']]) { v().pickRole({ target: { value: role } }); check('role tab: ' + role, v().tabs[3].label === label); v().tabs[3].pick(); check('listing shows: ' + role, v().onListing && v().listing.length >= 2); }
v().tabs[1].pick(); check('bookings tab', v().onBookings && rowKeys('b', v().bookings));
check('bookings are grouped active then past', v().bookings[0].heading === 'Active bookings' && v().bookings[2].heading === 'Past bookings' && v().bookings[2].hasHeading);
v().tabs[2].pick(); check('calendar is not empty', v().onCalendar && v().calendar.length === 3);
v().pickRole({ target: { value: 'ARTIST' } });
check('an artist booking with no chat says so', v().listing !== undefined && c.roles.ARTIST.listing[2].blocked === true);
v().pickView({ target: { value: 'quiet' } });
check('no activity keeps the page and says so', v().isNormal && v().noBookings && v().noCalendar && v().noListing && v().requests.length === 0 && v().noRequests);
check('the empty listing names the role', v().listingEmpty === 'No bookings yet.');
""",
    'Availability.dc.html': r"""
check('the real booking modes and timezones', v().mode === 'approval_required' && SOURCE.includes('Africa/Lagos') && SOURCE.includes('Africa/Nairobi') && !SOURCE.includes('Europe/London'));
check('a set-up provider can be found', v().ready.label === 'Organizers can find you' && !v().showNotice);
v().pickPreset({ target: { value: 'new' } });
check('a new provider is told they are not bookable', v().ready.label === 'Not bookable yet' && v().showNotice && v().cannotFinish);
v().onName({ target: { type: 'text', value: 'New DJ' } });
check('a name alone is not enough', v().ready.label === 'Not bookable yet' && !v().cannotFinish);
v().finish();
check('saving with no window does not claim success', /not bookable/.test(v().toast));
v().onNewTo({ target: { type: 'time', value: '16:00' } });
v().addWindow();
check('a window ending first is refused', v().hasWindowError);
v().onNewTo({ target: { type: 'time', value: '23:00' } });
v().addWindow();
check('adding a window makes them findable', v().ready.label === 'Organizers can find you' && v().week[4].windows.length === 1);
v().addWindow();
check('an overlapping window is refused', v().hasWindowError && v().week[4].windows.length === 1);
v().week[4].windows[0].remove();
check('removing the last window says so', v().ready.label === 'Not bookable yet');
v().onBFrom({ target: { type: 'date', value: '2026-12-10' } }); v().onBTo({ target: { type: 'date', value: '2026-12-01' } });
v().addBlackout();
check('a backwards blackout is refused', v().hasBlackError && v().noBlackouts);
v().onBTo({ target: { type: 'date', value: '2026-12-12' } });
v().addBlackout();
check('a blackout is added', v().blackouts.length === 1);
v().blackouts[0].remove();
check('a blackout is removed', v().noBlackouts);
""",
    'My-Tickets.dc.html': r"""
check('ticket fields exist', rowKeys('t', v().tickets));
check('counts every ticket', /7 tickets across 3 events/.test(v().subline));
check('every ticket reads Reserved', v().tickets.every((t) => t.label === 'Reserved'));
for (const state of ['loading', 'empty', 'error']) { v().pickView({ target: { value: state } }); check('state shows: ' + state, !v().isNormal && v()['is' + state[0].toUpperCase() + state.slice(1)]); }
""",
}

total = missed = 0
for board, tests in TESTS.items():
    source = (ROOT / board).read_text()
    script = re.search(r'<script type="text/x-dc"[^>]*>(.*?)</script>', source, re.S).group(1)
    template = re.search(r'<x-dc>(.*?)</x-dc>', source, re.S).group(1)
    holes = sorted(set(re.findall(r'\{\{\s*([\w$.]+)\s*\}\}', template)))
    code = STUB + script + f'\nconst BOARD = {json.dumps(board.replace(".dc.html", ""))};\nconst HOLES = {json.dumps(holes)};\nconst SOURCE = {json.dumps(template)};\n' + COMMON + tests + '\nprocess.exit(failed ? 2 : 0);\n'
    with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False) as handle:
        handle.write(code)
    run = subprocess.run(['node', handle.name], capture_output=True, text=True, timeout=30)
    Path(handle.name).unlink()
    print(run.stdout, end='')
    if run.stderr:
        print(board, run.stderr[:900])
        missed += 1
    total += run.stdout.count('PASS  ') + run.stdout.count('MISS  ')
    missed += run.stdout.count('MISS  ')
print(f'checks: {total - missed} passed, {missed} missed')
sys.exit(1 if missed else 0)
