"""Writes the five design boards for the screens around the first event."""
from pathlib import Path

OUT = Path(__file__).resolve().parent
LOGO = '/_blob/49ddd4652403449168ee88698956e687'

STATUS = r"""this.statuses = {
      none: { label: 'Not requested', surface: '#f3f4f6', content: '#374151', mark: '#9ca3af' },
      pending: { label: 'Waiting for reply', surface: '#fef3c7', content: '#92400e', mark: '#f59e0b' },
      counter: { label: 'New time proposed', surface: '#fef3c7', content: '#92400e', mark: '#f59e0b' },
      approved: { label: 'Accepted, hold needed', surface: '#e0f2fe', content: '#075985', mark: '#0ea5e9' },
      held: { label: 'Slot held', surface: '#e0f2fe', content: '#075985', mark: '#0ea5e9' },
      booked: { label: 'Booked', surface: '#dcfce7', content: '#166534', mark: '#22c55e' },
      progress: { label: 'In progress', surface: '#e0f2fe', content: '#075985', mark: '#0ea5e9' },
      declined: { label: 'Declined', surface: '#fee2e2', content: '#991b1b', mark: '#ef4444' },
      expired: { label: 'Expired', surface: '#f3f4f6', content: '#374151', mark: '#9ca3af' },
      cancelled: { label: 'Cancelled', surface: '#f3f4f6', content: '#374151', mark: '#9ca3af' },
      draft: { label: 'Draft', surface: '#f3f4f6', content: '#374151', mark: '#9ca3af' },
      live: { label: 'Live', surface: '#dcfce7', content: '#166534', mark: '#22c55e' },
      reserved: { label: 'Reserved', surface: '#e0f2fe', content: '#075985', mark: '#0ea5e9' },
      completed: { label: 'Completed', surface: '#f3f4f6', content: '#374151', mark: '#9ca3af' },
      successful: { label: 'Successful', surface: '#dcfce7', content: '#166534', mark: '#22c55e' },
      rejected: { label: 'Rejected', surface: '#fee2e2', content: '#991b1b', mark: '#ef4444' },
    };"""

CHIP = '<span class="chip" style="background: {{%s.surface}}; color: {{%s.content}}"><span class="dot" style="background: {{%s.mark}}"></span>{{%s.label}}</span>'
VIEW_SELECT = '<select class="try" aria-label="Preview a page state" value="{{view}}" onChange="{{pickView}}"><option value="normal">Preview: normal</option><option value="loading">Preview: loading</option><option value="empty">Preview: empty</option><option value="error">Preview: error</option></select>'
SKELETON = '<div class="card pad" aria-label="Loading"><i class="skeleton" style="width: 60%"></i><i class="skeleton"></i><i class="skeleton" style="width: 80%"></i><i class="skeleton" style="width: 45%"></i></div>'
TOAST = '<sc-if value="{{hasToast}}" hint-placeholder-val="{{ false }}"><div class="toast" role="status"><span>{{toast}}</span><button type="button" onClick="{{clearToast}}">Dismiss</button></div></sc-if>'


def page(title, active, body, script, create='Create event'):
    links = ''.join(f'<span class="link{" on" if name == active else ""}">{name}</span>' for name in ['Explore', 'Events', 'Services', 'Artists', 'My work'])
    create_top = f'<span class="site-create">{create}</span>' if create else ''
    create_tab = '<span class="tab-create"><span>+</span></span>' if create else '<span></span>'
    work_cls = ' on' if active == 'My work' else ''
    events_cls = ' on' if active == 'Events' else ''
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
<link rel="stylesheet" href="./screens.css">
</head>
<body>
<x-dc>
<helmet>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&amp;display=swap" rel="stylesheet">
</helmet>
<div class="app">
  <header class="site" aria-hidden="true">
    <span class="logo"><img src="{LOGO}" alt=""><span>Attica</span></span>
    <span class="links">{links}</span>
    <span class="site-search">Search artists, events</span>
    {create_top}
    <span class="face bell" style="background: var(--muted); color: var(--soft)">N</span>
    <span class="face">O</span>
  </header>
{body}
  <nav class="tabsbar" aria-hidden="true"><span class="tab">Explore</span><span class="tab{events_cls}">Events</span>{create_tab}<span class="tab{work_cls}">My work</span><span class="tab">More</span></nav>
  {TOAST}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":1440,"height":900}}}}'>
{script}
</script>
</body>
</html>
'''


MY_WORK_BODY = f'''  <main class="wrap">
    <header class="page-head">
      <div><h1 class="page-title">My work</h1><p class="sub">{{{{subline}}}}</p></div>
      <div class="head-actions">
        <button class="btn btn-secondary" type="button" onClick="{{{{goCalendar}}}}">Calendar</button>
        <button class="btn btn-secondary" type="button" onClick="{{{{goMessages}}}}">Messages</button>
      </div>
    </header>
    <sc-if value="{{{{isLoading}}}}" hint-placeholder-val="{{{{ false }}}}">{SKELETON}</sc-if>
    <sc-if value="{{{{isError}}}}" hint-placeholder-val="{{{{ false }}}}"><div class="notice notice-error row-line between" role="alert"><span>Your events could not be loaded.</span><button class="btn btn-secondary" type="button" onClick="{{{{retry}}}}">Try again</button></div></sc-if>
    <sc-if value="{{{{isEmpty}}}}" hint-placeholder-val="{{{{ false }}}}"><div class="card empty"><h2 class="section-title">No events yet</h2><p class="sub">Pick a time on the calendar and your first event starts there.</p><div class="row-line"><button class="btn btn-primary" type="button" onClick="{{{{goCreate}}}}">Create event</button><button class="btn btn-secondary" type="button" onClick="{{{{goArtists}}}}">Browse artists</button></div></div></sc-if>
    <sc-if value="{{{{isNormal}}}}" hint-placeholder-val="{{{{ true }}}}">
      <div class="filters" role="tablist" aria-label="Filter events">
        <sc-for list="{{{{filters}}}}" as="f" hint-placeholder-count="4"><button class="filter {{{{f.cls}}}}" type="button" role="tab" aria-selected="{{{{f.selected}}}}" onClick="{{{{f.pick}}}}">{{{{f.label}}}} <b>{{{{f.count}}}}</b></button></sc-for>
      </div>
      <sc-if value="{{{{isFlat}}}}" hint-placeholder-val="{{{{ false }}}}">
        <section class="card rows" aria-label="{{{{flatLabel}}}}">
          <sc-for list="{{{{flatRows}}}}" as="q" hint-placeholder-count="4">
            <div class="item" style="cursor: default; grid-template-columns: minmax(0, 1fr) auto auto">
              <span><span class="item-name">{{{{q.name}}}}</span><br><span class="hint">{{{{q.line}}}}</span></span>
              <span>{CHIP % ('q', 'q', 'q', 'q')}</span>
              <button class="btn btn-secondary" type="button" aria-label="{{{{q.aria}}}}" onClick="{{{{q.open}}}}">Open</button>
            </div>
          </sc-for>
          <sc-if value="{{{{noFlat}}}}" hint-placeholder-val="{{{{ false }}}}"><div class="empty"><p class="sub">{{{{flatEmpty}}}}</p></div></sc-if>
        </section>
      </sc-if>
      <sc-if value="{{{{isEvents}}}}" hint-placeholder-val="{{{{ true }}}}">
      <div class="split">
        <section class="card rows" aria-label="Your events">
          <sc-for list="{{{{rows}}}}" as="r" hint-placeholder-count="5">
            <button class="item {{{{r.cls}}}}" type="button" aria-pressed="{{{{r.pressed}}}}" onClick="{{{{r.pick}}}}">
              <span class="tile">{{{{r.month}}}}<b>{{{{r.day}}}}</b></span>
              <span><span class="item-name">{{{{r.name}}}}</span><br><span class="hint">{{{{r.line}}}}</span></span>
              <span class="item-side">{CHIP % ('r.state', 'r.state', 'r.state', 'r.state')}<span class="minis"><sc-for list="{{{{r.parties}}}}" as="m" hint-placeholder-count="3"><span class="mini" title="{{{{m.title}}}}" style="background: {{{{m.surface}}}}; color: {{{{m.content}}}}">{{{{m.letter}}}}</span></sc-for></span></span>
            </button>
          </sc-for>
          <sc-if value="{{{{noRows}}}}" hint-placeholder-val="{{{{ false }}}}"><div class="empty"><p class="sub">Nothing here right now.</p></div></sc-if>
        </section>
        <sc-if value="{{{{hasSelected}}}}" hint-placeholder-val="{{{{ true }}}}">
          <aside class="card detail" aria-label="Event details">
            <div>
              <div class="row-line between"><h2 class="section-title">{{{{sel.name}}}}</h2>{CHIP % ('sel.state', 'sel.state', 'sel.state', 'sel.state')}</div>
              <p class="hint">{{{{sel.when}}}}, {{{{sel.guests}}}}</p>
            </div>
            <sc-if value="{{{{sel.hasNeed}}}}" hint-placeholder-val="{{{{ false }}}}"><p class="notice notice-warn">{{{{sel.need}}}}</p></sc-if>
            <div class="row-line">
              <button class="btn btn-primary" type="button" onClick="{{{{sel.main}}}}">{{{{sel.mainLabel}}}}</button>
              <button class="btn btn-secondary" type="button" onClick="{{{{sel.find}}}}">{{{{sel.findLabel}}}}</button>
              <sc-if value="{{{{sel.isDraft}}}}" hint-placeholder-val="{{{{ false }}}}"><button class="btn btn-quiet" type="button" onClick="{{{{askDelete}}}}">Delete draft</button></sc-if>
            </div>
            <sc-if value="{{{{confirmingDelete}}}}" hint-placeholder-val="{{{{ false }}}}"><div class="notice notice-error" role="alert"><p>Delete this draft? This cannot be undone.</p><div class="row-line" style="margin-top: 8px"><button class="btn btn-danger" type="button" onClick="{{{{doDelete}}}}">Delete draft</button><button class="btn btn-secondary" type="button" onClick="{{{{keepDraft}}}}">Keep draft</button></div></div></sc-if>
            <div>
              <h3 class="card-title" style="margin-bottom: 6px">Who's taking part</h3>
              <sc-for list="{{{{sel.people}}}}" as="p" hint-placeholder-count="3">
                <div class="party">
                  <span><span class="party-name">{{{{p.name}}}}</span><br><span class="hint">{{{{p.kind}}}}{{{{p.money}}}}</span></span>
                  <span class="party-tools"><sc-for list="{{{{p.actions}}}}" as="a" hint-placeholder-count="2"><button class="btn {{{{a.cls}}}}" type="button" aria-label="{{{{a.aria}}}}" disabled="{{{{a.blocked}}}}" onClick="{{{{a.act}}}}">{{{{a.label}}}}</button></sc-for></span>
                  <span style="grid-column: 1 / -1">{CHIP % ('p', 'p', 'p', 'p')}</span>
                  <sc-if value="{{{{p.hasNote}}}}" hint-placeholder-val="{{{{ false }}}}"><span class="hint" style="grid-column: 1 / -1">{{{{p.note}}}}</span></sc-if>
                </div>
              </sc-for>
              <sc-if value="{{{{sel.noPeople}}}}" hint-placeholder-val="{{{{ false }}}}"><p class="hint">No provider has been requested yet.</p></sc-if>
            </div>
          </aside>
        </sc-if>
      </div>
      </sc-if>
    </sc-if>
  </main>
  <div class="previewbar">{VIEW_SELECT}</div>'''

MY_WORK_JS = r"""class Component extends DCLogic {
  constructor(props) {
    super(props);
    %STATUS%
    this.state = {
      view: 'normal', filter: 'all', selected: 'e1', toast: '', confirmDelete: false, confirmCancel: '',
      events: [
        { id: 'e1', name: 'Afrobeat Summer Fest', draft: true, month: 'Nov', day: '28', when: 'Sat 28 Nov, 18:00 to 23:00', guests: '200 guests', need: 'Sample Hall accepted. Hold the slot so it becomes a booking.', people: [
          { id: 'p1', kind: 'Venue', letter: 'V', name: 'Sample Hall, Rosebank', status: 'approved', ref: 412 },
          { id: 'p2', kind: 'Artist', letter: 'A', name: 'Sample DJ', status: 'pending', ref: 413 } ] },
        { id: 'e2', name: 'Garden Party Fundraiser', draft: true, month: 'Dec', day: '5', when: 'Sat 5 Dec, 12:00 to 17:00', guests: 'guest count not set', need: 'Add the guest count, a description and an address to publish.', people: [] },
        { id: 'e3', name: 'Jazz on the Terrace', draft: false, month: 'Dec', day: '11', when: 'Fri 11 Dec, 19:00 to 22:00', guests: '120 guests', reserved: 48, need: '', people: [
          { id: 'p3', kind: 'Venue', letter: 'V', name: 'Sample Terrace, Parktown', status: 'booked', ref: 88 },
          { id: 'p4', kind: 'Artist', letter: 'A', name: 'Sample Live Band', status: 'booked', ref: 89, money: 'R 6,500', note: 'Two sets, sound check at 17:00.' },
          { id: 'p5', kind: 'Service', letter: 'S', name: 'Sample Caterer', status: 'pending', ref: 420, noChat: true } ] },
        { id: 'e4', name: 'Sunday Market', draft: false, month: 'Dec', day: '13', when: 'Sun 13 Dec, 09:00 to 14:00', guests: '300 guests', reserved: 112, need: 'Sample Sound Hire proposed a new time. Accept or reject it.', people: [
          { id: 'p6', kind: 'Venue', letter: 'V', name: 'Sample Warehouse, Woodstock', status: 'booked', ref: 91 },
          { id: 'p7', kind: 'Service', letter: 'S', name: 'Sample Sound Hire', status: 'counter', ref: 431 } ] },
        { id: 'e5', name: 'Comedy Night', draft: false, month: 'Dec', day: '19', when: 'Sat 19 Dec, 20:00 to 22:30', guests: '80 guests', reserved: 31, need: '', people: [
          { id: 'p8', kind: 'Venue', letter: 'V', name: 'Sample Hall, Rosebank', status: 'booked', ref: 95 } ] },
      ],
    };
  }
  go(text) { this.setState({ toast: text }); }
  visible() {
    const { filter, events } = this.state;
    return events.filter((e) => filter === 'all' || (filter === 'needs' && e.need) || (filter === 'drafts' && e.draft) || (filter === 'live' && !e.draft));
  }
  summary(e) {
    return ['Venue', 'Artist', 'Service'].map((kind) => {
      const person = e.people.find((p) => p.kind === kind);
      const meta = this.statuses[person ? person.status : 'none'];
      return Object.assign({}, meta, { letter: kind[0], title: `${kind}: ${meta.label}` });
    });
  }
  setPerson(eventId, personId, status) {
    this.setState({ confirmCancel: '', events: this.state.events.map((e) => (e.id !== eventId ? e : Object.assign({}, e, {
      people: e.people.map((p) => (p.id === personId ? Object.assign({}, p, { status }) : p)),
    }))) });
  }
  personActions(e, p) {
    const action = (label, cls, act, blocked) => ({ label, cls, act, blocked: Boolean(blocked), aria: `${label}, ${p.name}` });
    const open = action('Open', 'btn-secondary', () => this.go(p.status === 'booked' ? `In the app this opens booking ${p.ref}.` : `In the app this opens request ${p.ref}.`));
    const message = p.noChat ? action('Chat unavailable', 'btn-quiet', () => {}, true) : action('Message', 'btn-quiet', () => this.go(`In the app this opens the chat with ${p.name}.`));
    if (this.state.confirmCancel === p.id) {
      return [action('Yes, cancel', 'btn-danger', () => this.setPerson(e.id, p.id, 'cancelled')), action('Keep', 'btn-secondary', () => this.setState({ confirmCancel: '' }))];
    }
    if (p.status === 'booked') return [open, message, action('Cancel', 'btn-quiet', () => this.setState({ confirmCancel: p.id }))];
    return [open, message];
  }
  renderVals() {
    const s = this.state;
    const rows = this.visible();
    const count = (fn) => s.events.filter(fn).length;
    const current = rows.find((e) => e.id === s.selected) || rows[0] || null;
    const everyone = s.events.flatMap((e) => e.people.map((p) => ({ e, p })));
    const isBooking = (x) => ['booked', 'cancelled'].includes(x.p.status);
    const requestRows = everyone.filter((x) => !isBooking(x));
    const bookingRows = everyone.filter(isBooking);
    const isFlat = s.filter === 'requests' || s.filter === 'bookings';
    const flat = s.filter === 'requests' ? requestRows : bookingRows;
    const filters = [['all', 'All', count(() => true)], ['needs', 'Needs you', count((e) => e.need)], ['drafts', 'Drafts', count((e) => e.draft)], ['live', 'Live', count((e) => !e.draft)], ['requests', 'Requests', requestRows.length], ['bookings', 'Bookings', bookingRows.length]]
      .map(([id, label, n]) => ({ label, count: n, selected: s.filter === id ? 'true' : 'false', cls: `${s.filter === id ? 'on' : ''} ${id === 'needs' && n ? 'need' : ''}`, pick: () => this.setState({ filter: id, confirmDelete: false, confirmCancel: '' }) }));
    const sel = current ? {
      name: current.name, when: current.when, guests: current.reserved ? `${current.guests}, ${current.reserved} tickets reserved` : current.guests, state: this.statuses[current.draft ? 'draft' : 'live'],
      hasNeed: Boolean(current.need), need: current.need, isDraft: current.draft,
      mainLabel: current.draft ? 'Continue editing' : 'Open event page',
      main: () => this.go(current.draft ? `In the app this opens ${current.name} in the create workspace.` : `In the app this opens the event page for ${current.name}.`),
      findLabel: current.draft ? 'Add providers' : 'Find providers',
      find: () => this.go(current.draft ? 'In the app this opens Artists and Services in the workspace.' : 'In the app this opens Services, filtered for this event.'),
      noPeople: current.people.length === 0,
      people: current.people.map((p) => Object.assign({}, this.statuses[p.status], { name: p.name, kind: p.kind, money: p.money ? `, ${p.money}` : '', hasNote: Boolean(p.note), note: p.note || '', actions: this.personActions(current, p) })),
    } : { name: '', when: '', guests: '', state: this.statuses.draft, hasNeed: false, need: '', isDraft: false, mainLabel: '', main: () => {}, findLabel: '', find: () => {}, noPeople: true, people: [] };
    const needs = count((e) => e.need);
    return {
      view: s.view, pickView: (event) => this.setState({ view: event.target.value }),
      isLoading: s.view === 'loading', isError: s.view === 'error', isEmpty: s.view === 'empty', isNormal: s.view === 'normal',
      retry: () => this.setState({ view: 'normal' }),
      subline: needs ? `${needs} ${needs === 1 ? 'event needs' : 'events need'} you. ${count((e) => !e.draft)} live, ${count((e) => e.draft)} in draft.` : `${count((e) => !e.draft)} live, ${count((e) => e.draft)} in draft.`,
      goCalendar: () => this.go('In the app this opens your calendar.'), goMessages: () => this.go('In the app this opens Messages.'),
      goCreate: () => this.go('In the app this opens the create event workspace.'), goArtists: () => this.go('In the app this opens Browse Artists.'),
      isFlat, isEvents: !isFlat, flatLabel: s.filter === 'requests' ? 'Booking requests' : 'Bookings', noFlat: flat.length === 0,
      flatEmpty: s.filter === 'requests' ? 'No booking requests yet.' : 'No confirmed bookings yet.',
      flatRows: flat.map(({ e, p }) => Object.assign({}, this.statuses[p.status], {
        name: p.name, line: `${p.kind} for ${e.name}, ${e.when}`, aria: `Open ${p.name} for ${e.name}`,
        open: () => this.go(p.status === 'booked' || p.status === 'cancelled' ? `In the app this opens booking ${p.ref}.` : `In the app this opens request ${p.ref}.`),
      })),
      filters, noRows: rows.length === 0, hasSelected: Boolean(current), sel,
      rows: rows.map((e) => ({
        name: e.name, month: e.month, day: e.day, line: e.need || `${e.when}, ${e.guests}${e.reserved ? `, ${e.reserved} reserved` : ''}`, state: this.statuses[e.draft ? 'draft' : 'live'],
        cls: current && current.id === e.id ? 'on' : '', pressed: current && current.id === e.id ? 'true' : 'false', parties: this.summary(e),
        pick: () => this.setState({ selected: e.id, confirmDelete: false, confirmCancel: '' }),
      })),
      confirmingDelete: s.confirmDelete, askDelete: () => this.setState({ confirmDelete: true }), keepDraft: () => this.setState({ confirmDelete: false }),
      doDelete: () => this.setState({ confirmDelete: false, selected: '', toast: 'Draft deleted.', events: s.events.filter((e) => !current || e.id !== current.id) }),
      hasToast: Boolean(s.toast), toast: s.toast, clearToast: () => this.setState({ toast: '' }),
    };
  }
}"""

EVENT_BODY = f'''  <sc-if value="{{{{isLoading}}}}" hint-placeholder-val="{{{{ false }}}}"><main class="wrap">{SKELETON}</main></sc-if>
  <sc-if value="{{{{isMissing}}}}" hint-placeholder-val="{{{{ false }}}}"><main class="wrap"><div class="card empty"><h1 class="section-title">We could not find this event</h1><p class="sub">It may have been removed, or the link may be wrong.</p><button class="btn btn-primary" type="button" onClick="{{{{goEvents}}}}">Browse events</button></div></main></sc-if>
  <sc-if value="{{{{isNormal}}}}" hint-placeholder-val="{{{{ true }}}}">
    <section class="poster {{{{posterCls}}}}">
      <span>{{{{e.category}}}}</span>
      <h1>{{{{e.name}}}}</h1>
      <p>{{{{e.when}}}}</p>
      <p>{{{{e.venue}}}}</p>
    </section>
    <main class="event-grid">
      <div class="stack" style="gap: 20px">
        <h2 class="section-title">About this event</h2>
        <p style="max-width: 68ch">{{{{e.about}}}}</p>
        <sc-if value="{{{{hasPhoto}}}}" hint-placeholder-val="{{{{ false }}}}"><div class="photo" role="img" aria-label="The organizer's event photo">The organizer's event photo</div></sc-if>
        <div><h2 class="section-title" style="margin-bottom: 8px">What's included</h2><div class="tags"><sc-for list="{{{{e.features}}}}" as="x" hint-placeholder-count="4"><span class="tag">{{{{x}}}}</span></sc-for></div></div>
        <div>
          <h2 class="section-title" style="margin-bottom: 4px">Good to know</h2>
          <sc-for list="{{{{facts}}}}" as="f" hint-placeholder-count="6"><div class="fact"><span>{{{{f.label}}}}</span><span>{{{{f.value}}}}</span></div></sc-for>
        </div>
        <div><h2 class="section-title" style="margin-bottom: 8px">Where</h2><div class="map" role="img" aria-label="Map of {{{{e.venue}}}}"><span class="pin">{{{{e.venue}}}}</span></div></div>
      </div>
      <aside class="card ticket" aria-label="Tickets">
        <p class="price">{{{{priceLabel}}}}</p>
        <p class="hint">{{{{ticketLine}}}}</p>
        <sc-if value="{{{{canChoose}}}}" hint-placeholder-val="{{{{ true }}}}">
          <div class="row-line between"><span class="field-label" style="margin: 0">Tickets</span><span class="stepper"><button type="button" aria-label="One ticket fewer" disabled="{{{{atMin}}}}" onClick="{{{{less}}}}">-</button><b aria-live="polite">{{{{qty}}}}</b><button type="button" aria-label="One ticket more" disabled="{{{{atMax}}}}" onClick="{{{{more}}}}">+</button></span></div>
          <div class="row-line between"><span>Total</span><b style="color: var(--ink)">{{{{total}}}}</b></div>
          <button class="btn btn-primary" type="button" onClick="{{{{reserve}}}}">{{{{reserveLabel}}}}</button>
          <p class="hint">You reserve now. No payment is taken in this version.</p>
        </sc-if>
        <sc-if value="{{{{isInvite}}}}" hint-placeholder-val="{{{{ false }}}}"><p class="notice">This event is by invitation. Message the organizer to ask for a place.</p><button class="btn btn-secondary" type="button" onClick="{{{{message}}}}">Message organizer</button></sc-if>
        <sc-if value="{{{{isReserved}}}}" hint-placeholder-val="{{{{ false }}}}"><p class="notice notice-good" role="status">{{{{reservedLine}}}}</p><button class="btn btn-secondary" type="button" onClick="{{{{goTickets}}}}">View my tickets</button></sc-if>
      </aside>
    </main>
  </sc-if>
  <div class="previewbar"><select class="try" aria-label="Preview a kind of event" value="{{{{variant}}}}" onChange="{{{{pickVariant}}}}"><option value="paid">Preview: paid ticket</option><option value="photo">Preview: with photos</option><option value="free">Preview: free event</option><option value="age">Preview: 18+ and seated</option><option value="invite">Preview: invite-only</option></select><select class="try" aria-label="Preview a page state" value="{{{{view}}}}" onChange="{{{{pickView}}}}"><option value="normal">Preview: normal</option><option value="loading">Preview: loading</option><option value="missing">Preview: not found</option></select></div>'''

EVENT_JS = r"""class Component extends DCLogic {
  constructor(props) {
    super(props);
    this.state = { view: 'normal', variant: 'paid', qty: 1, reserved: 0, toast: '' };
    this.event = { name: 'Afrobeat Summer Fest', category: 'Concert', when: 'Sat 28 Nov, 18:00 to 23:00', venue: 'Sample Hall, Rosebank, Johannesburg, Gauteng', about: 'An evening of Afrobeat and Amapiano, with a live band from eight and DJs until late.', features: ['Food Trucks', 'Bar Available', 'Accepts Cards', 'Wheelchair Accessible'] };
  }
  renderVals() {
    const s = this.state;
    const price = s.variant === 'free' ? 0 : 150;
    const limit = 10;
    const isInvite = s.variant === 'invite';
    const isAge = s.variant === 'age';
    const money = (n) => (n > 0 ? `R ${n.toLocaleString('en-ZA')}` : 'Free');
    const facts = [
      ['Date and time', this.event.when], ['Theme', 'Summer rooftop, smart casual'], ['Planned for', 'About 200 guests'],
      ['Age', isAge ? 'Over 18 only' : 'All ages'], ['Seating', isAge ? 'Assigned seats' : 'Open seating'],
      ['Entry', isInvite ? 'By invitation' : 'Open to everyone'],
      ['Refunds', price > 0 ? 'Full refund up to 24 hours before' : 'No payment is taken'],
    ].map(([label, value]) => ({ label, value }));
    return {
      view: s.view, pickView: (event) => this.setState({ view: event.target.value }),
      isLoading: s.view === 'loading', isMissing: s.view === 'missing', isNormal: s.view === 'normal',
      variant: s.variant, pickVariant: (event) => this.setState({ variant: event.target.value, reserved: 0, qty: 1 }),
      posterCls: s.variant === 'photo' ? 'has-photo' : '', hasPhoto: s.variant === 'photo',
      e: this.event, facts, priceLabel: money(price), ticketLine: `Up to ${limit} tickets each`,
      canChoose: !isInvite && !s.reserved, isInvite, isReserved: Boolean(s.reserved) && !isInvite,
      qty: s.qty, atMin: s.qty <= 1, atMax: s.qty >= limit,
      less: () => this.setState({ qty: Math.max(1, s.qty - 1) }), more: () => this.setState({ qty: Math.min(limit, s.qty + 1) }),
      total: money(price * s.qty), reserveLabel: s.qty === 1 ? 'Reserve a ticket' : `Reserve ${s.qty} tickets`,
      reserve: () => this.setState({ reserved: s.qty }),
      reservedLine: `${s.reserved} ${s.reserved === 1 ? 'ticket' : 'tickets'} reserved. No payment is taken in this version.`,
      goTickets: () => this.setState({ toast: 'In the app this opens My Tickets.' }), goEvents: () => this.setState({ toast: 'In the app this opens Events.' }),
      message: () => this.setState({ toast: 'In the app this opens a chat with the organizer.' }),
      hasToast: Boolean(s.toast), toast: s.toast, clearToast: () => this.setState({ toast: '' }),
    };
  }
}"""

PROVIDER_BODY = f'''  <main class="wrap">
    <header class="page-head">
      <div><h1 class="page-title">{{{{roleName}}}} work</h1><p class="sub">{{{{subline}}}}</p></div>
      <div class="head-actions">
        <button class="btn btn-secondary" type="button" onClick="{{{{goAvailability}}}}">Availability</button>
      </div>
    </header>
    <sc-if value="{{{{isLoading}}}}" hint-placeholder-val="{{{{ false }}}}">{SKELETON}</sc-if>
    <sc-if value="{{{{isError}}}}" hint-placeholder-val="{{{{ false }}}}"><div class="notice notice-error row-line between" role="alert"><span>Your requests could not be loaded. Your profile has not changed.</span><button class="btn btn-secondary" type="button" onClick="{{{{retry}}}}">Try again</button></div></sc-if>
    <sc-if value="{{{{isEmpty}}}}" hint-placeholder-val="{{{{ false }}}}"><div class="card empty"><h2 class="section-title">Finish your setup to get booked</h2><p class="sub">Organizers can find you once you have a profile and at least one weekly time.</p><button class="btn btn-primary" type="button" onClick="{{{{goAvailability}}}}">Set your availability</button></div></sc-if>
    <sc-if value="{{{{isNormal}}}}" hint-placeholder-val="{{{{ true }}}}">
      <div class="filters" role="tablist" aria-label="Your work">
        <sc-for list="{{{{tabs}}}}" as="t" hint-placeholder-count="4"><button class="filter {{{{t.cls}}}}" type="button" role="tab" aria-selected="{{{{t.selected}}}}" onClick="{{{{t.pick}}}}">{{{{t.label}}}} <b>{{{{t.count}}}}</b></button></sc-for>
      </div>
      <sc-if value="{{{{onRequests}}}}" hint-placeholder-val="{{{{ true }}}}">
        <div class="stack">
          <sc-for list="{{{{requests}}}}" as="r" hint-placeholder-count="2">
            <sc-if value="{{{{r.hasHeading}}}}" hint-placeholder-val="{{{{ false }}}}"><h2 class="section-title">{{{{r.heading}}}}</h2></sc-if>
            <article class="card pad stack">
              <div class="row-line between"><div><h2 class="card-title">{{{{r.event}}}}</h2><p class="hint">{{{{r.organizer}}}}, {{{{r.when}}}}, {{{{r.guests}}}}</p></div><div class="row-line">{CHIP % ('r', 'r', 'r', 'r')}<span class="hint">{{{{r.expiry}}}}</span></div></div>
              <sc-if value="{{{{r.hasMessage}}}}" hint-placeholder-val="{{{{ true }}}}"><p>{{{{r.message}}}}</p></sc-if>
              <sc-if value="{{{{r.canAnswer}}}}" hint-placeholder-val="{{{{ true }}}}"><div class="row-line"><button class="btn btn-primary" type="button" aria-label="Accept, {{{{r.event}}}}" onClick="{{{{r.accept}}}}">Accept</button><button class="btn btn-secondary" type="button" aria-label="Propose a new time, {{{{r.event}}}}" onClick="{{{{r.openPropose}}}}">Propose new time</button><button class="btn btn-quiet" type="button" aria-label="Decline, {{{{r.event}}}}" onClick="{{{{r.openDecline}}}}">Decline</button></div></sc-if>
              <sc-if value="{{{{r.done}}}}" hint-placeholder-val="{{{{ false }}}}"><div class="row-line"><button class="btn btn-secondary" type="button" onClick="{{{{r.open}}}}">View full details</button></div></sc-if>
              <sc-if value="{{{{r.proposing}}}}" hint-placeholder-val="{{{{ false }}}}"><div class="stack" style="border-top: 1px solid var(--line); padding-top: 12px"><div class="three"><div><label class="field-label">New start</label><input class="control" type="datetime-local" value="{{{{draftStart}}}}" onChange="{{{{onStart}}}}"></div><div><label class="field-label">New end</label><input class="control" type="datetime-local" value="{{{{draftEnd}}}}" onChange="{{{{onEnd}}}}"></div><div><label class="field-label">Rate (ZAR, optional)</label><input class="control" type="number" min="0" value="{{{{draftRate}}}}" onChange="{{{{onRate}}}}"></div></div><div><label class="field-label">Message</label><input class="control" type="text" placeholder="Why this time works better" value="{{{{draftMessage}}}}" onChange="{{{{onMessage}}}}"></div><sc-if value="{{{{hasFormError}}}}" hint-placeholder-val="{{{{ false }}}}"><p class="notice notice-error" role="alert">The new end must be after the new start.</p></sc-if><div class="row-line"><button class="btn btn-primary" type="button" onClick="{{{{r.sendPropose}}}}">Send new time</button><button class="btn btn-quiet" type="button" onClick="{{{{closeForm}}}}">Cancel</button></div></div></sc-if>
              <sc-if value="{{{{r.declining}}}}" hint-placeholder-val="{{{{ false }}}}"><div class="stack" style="border-top: 1px solid var(--line); padding-top: 12px"><div><label class="field-label">Reason for the organizer (optional)</label><input class="control" type="text" value="{{{{draftMessage}}}}" onChange="{{{{onMessage}}}}"></div><div class="row-line"><button class="btn btn-danger" type="button" onClick="{{{{r.sendDecline}}}}">Confirm decline</button><button class="btn btn-quiet" type="button" onClick="{{{{closeForm}}}}">Keep request</button></div></div></sc-if>
            </article>
          </sc-for>
          <sc-if value="{{{{noRequests}}}}" hint-placeholder-val="{{{{ false }}}}"><div class="card empty"><p class="sub">No booking requests yet.</p></div></sc-if>
        </div>
      </sc-if>
      <sc-if value="{{{{onBookings}}}}" hint-placeholder-val="{{{{ false }}}}">
        <sc-if value="{{{{noBookings}}}}" hint-placeholder-val="{{{{ false }}}}"><div class="card empty"><p class="sub">No active bookings.</p></div></sc-if><section class="rows-plain stack"><sc-for list="{{{{bookings}}}}" as="b" hint-placeholder-count="3"><sc-if value="{{{{b.hasHeading}}}}" hint-placeholder-val="{{{{ false }}}}"><h2 class="section-title">{{{{b.heading}}}}</h2></sc-if><button class="item card" type="button" onClick="{{{{b.open}}}}"><span class="tile">{{{{b.month}}}}<b>{{{{b.day}}}}</b></span><span><span class="item-name">{{{{b.event}}}}</span><br><span class="hint">{{{{b.when}}}}</span></span><span class="item-side">{CHIP % ('b', 'b', 'b', 'b')}</span></button></sc-for></section>
      </sc-if>
      <sc-if value="{{{{onCalendar}}}}" hint-placeholder-val="{{{{ false }}}}">
        <section class="card pad"><h2 class="card-title" style="margin-bottom: 6px">Next 30 days</h2><sc-for list="{{{{calendar}}}}" as="c" hint-placeholder-count="3"><div class="fact"><span>{{{{c.when}}}}</span><span>{{{{c.title}}}}</span></div></sc-for><sc-if value="{{{{noCalendar}}}}" hint-placeholder-val="{{{{ false }}}}"><p class="sub">No calendar events in the next 30 days.</p></sc-if></section>
      </sc-if>
      <sc-if value="{{{{onListing}}}}" hint-placeholder-val="{{{{ false }}}}">
        <sc-if value="{{{{noListing}}}}" hint-placeholder-val="{{{{ false }}}}"><div class="card empty"><p class="sub">{{{{listingEmpty}}}}</p><button class="btn btn-primary" type="button" onClick="{{{{goCreate}}}}">{{{{createLabel}}}}</button></div></sc-if><section class="card rows"><sc-for list="{{{{listing}}}}" as="l" hint-placeholder-count="2"><button class="item" type="button" disabled="{{{{l.blocked}}}}" style="grid-template-columns: minmax(0, 1fr) auto" onClick="{{{{l.open}}}}"><span><span class="item-name">{{{{l.name}}}}</span><br><span class="hint">{{{{l.line}}}}</span></span><span class="btn btn-secondary">{{{{l.action}}}}</span></button></sc-for></section>
      </sc-if>
    </sc-if>
  </main>
  <div class="previewbar"><select class="try" aria-label="Preview a role" value="{{{{role}}}}" onChange="{{{{pickRole}}}}"><option value="ARTIST">Preview: artist</option><option value="SERVICE_PROVIDER">Preview: service provider</option><option value="VENUE_MANAGER">Preview: venue manager</option></select>{VIEW_SELECT.replace('<option value="empty">Preview: empty</option>', '<option value="quiet">Preview: no activity</option><option value="empty">Preview: not set up</option>')}</div>'''

PROVIDER_JS = r"""class Component extends DCLogic {
  constructor(props) {
    super(props);
    %STATUS%
    this.roles = {
      ARTIST: { name: 'Artist', create: 'Create tour guide', tab: 'My bookings', empty: 'No bookings yet.', listing: [
        { name: 'Winter Sessions', line: 'Pending, Fri 18 Dec, bid R 4,000', action: 'Open chat' },
        { name: 'Corporate Year End', line: 'Successful, Wed 9 Dec, bid R 7,500', action: 'Open chat' },
        { name: 'Private Dinner', line: 'Rejected, Sat 12 Dec, bid R 2,000', action: 'Chat unavailable', blocked: true } ] },
      SERVICE_PROVIDER: { name: 'Service', create: 'Create offering', tab: 'My offerings', empty: 'No offerings yet.', listing: [
        { name: 'Full event catering', line: 'Catering, R 180 per guest, rated 4.6', action: 'View' },
        { name: 'Bar service', line: 'Catering, R 6,000, rated 4.4', action: 'View' } ] },
      VENUE_MANAGER: { name: 'Venue', create: 'Provide new venue', tab: 'My venues', empty: 'No venues yet.', listing: [
        { name: 'Sample Hall', line: 'Rosebank, Johannesburg, holds 400, R 12,000', action: 'View' },
        { name: 'Sample Terrace', line: 'Parktown, Johannesburg, holds 150, R 7,500', action: 'View' } ] },
    };
    this.state = {
      role: 'ARTIST', view: 'normal', tab: 'requests', toast: '', form: '', formId: '', draftStart: '2026-11-28T19:00', draftEnd: '2026-11-28T23:00', draftRate: '', draftMessage: '', formError: false,
      requests: [
        { id: 'r1', event: 'Afrobeat Summer Fest', organizer: 'Sample Organizer', when: 'Sat 28 Nov, 18:00 to 23:00', guests: '200 guests', status: 'pending', expiry: 'Expires in 41h 12m', message: 'We would love a two-hour set from eight.' },
        { id: 'r2', event: 'Garden Party Fundraiser', organizer: 'Sample Organizer', when: 'Sat 5 Dec, 12:00 to 17:00', guests: '80 guests', status: 'pending', expiry: 'Expires in 6h 30m', message: '' },
        { id: 'r3', event: 'Jazz on the Terrace', organizer: 'Sample Organizer', when: 'Fri 11 Dec, 19:00 to 22:00', guests: '120 guests', status: 'approved', expiry: '', message: '' },
      ],
    };
    this.bookings = [
      { month: 'Dec', day: '11', event: 'Jazz on the Terrace', when: 'Fri 11 Dec, 19:00 to 22:00', status: 'booked' },
      { month: 'Dec', day: '19', event: 'Comedy Night', when: 'Sat 19 Dec, 20:00 to 22:30', status: 'held' },
      { month: 'Nov', day: '14', event: 'Spring Social', when: 'Sat 14 Nov, 17:00 to 21:00', status: 'completed' },
    ];
  }
  go(text) { this.setState({ toast: text }); }
  setRequest(id, status, extra) {
    this.setState({ form: '', formId: '', formError: false, draftMessage: '', requests: this.state.requests.map((r) => (r.id === id ? Object.assign({}, r, { status, expiry: '' }, extra || {}) : r)) });
  }
  renderVals() {
    const s = this.state;
    const role = this.roles[s.role];
    const quiet = s.view === 'quiet';
    const sourceRequests = quiet ? [] : s.requests;
    const sourceBookings = quiet ? [] : this.bookings;
    const sourceListing = quiet ? [] : role.listing;
    const sourceCalendar = quiet ? [] : [{ when: 'Sat 28 Nov, 18:00', title: 'Request: Afrobeat Summer Fest' }, { when: 'Fri 11 Dec, 19:00', title: 'Booked: Jazz on the Terrace' }, { when: 'Sat 19 Dec, 20:00', title: 'Slot held: Comedy Night' }];
    const open = sourceRequests.filter((r) => r.status === 'pending');
    const tabs = [['requests', 'Requests', sourceRequests.length], ['bookings', 'Bookings', sourceBookings.length], ['calendar', 'Calendar', sourceCalendar.length], ['listing', role.tab, sourceListing.length]]
      .map(([id, label, count]) => ({ label, count, selected: s.tab === id ? 'true' : 'false', cls: s.tab === id ? 'on' : '', pick: () => this.setState({ tab: id, form: '', formId: '' }) }));
    const sorted = sourceRequests.slice().sort((a, b) => (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1));
    const firstDone = sorted.findIndex((r) => r.status !== 'pending');
    const requests = sorted.map((r, index) => Object.assign({}, this.statuses[r.status], {
      hasHeading: index === 0 || index === firstDone, heading: r.status === 'pending' ? 'Awaiting your reply' : 'Previous requests',
      event: r.event, organizer: r.organizer, when: r.when, guests: r.guests, expiry: r.expiry, message: r.message, hasMessage: Boolean(r.message),
      canAnswer: r.status === 'pending' && s.formId !== r.id, done: r.status !== 'pending',
      proposing: s.form === 'propose' && s.formId === r.id, declining: s.form === 'decline' && s.formId === r.id,
      accept: () => this.setRequest(r.id, 'approved'),
      openPropose: () => this.setState({ form: 'propose', formId: r.id, formError: false, draftMessage: '' }),
      openDecline: () => this.setState({ form: 'decline', formId: r.id, formError: false, draftMessage: '' }),
      sendPropose: () => { if (!(s.draftEnd > s.draftStart)) { this.setState({ formError: true }); return; } this.setRequest(r.id, 'counter', { message: s.draftMessage || r.message }); },
      sendDecline: () => this.setRequest(r.id, 'declined', { message: s.draftMessage ? `Your reason: ${s.draftMessage}` : r.message }),
      open: () => this.go(`In the app this opens the full request for ${r.event}.`),
    }));
    return {
      role: s.role, pickRole: (event) => this.setState({ role: event.target.value, tab: 'requests', form: '', formId: '' }),
      view: s.view, pickView: (event) => this.setState({ view: event.target.value }),
      isLoading: s.view === 'loading', isError: s.view === 'error', isEmpty: s.view === 'empty', isNormal: s.view === 'normal' || quiet, retry: () => this.setState({ view: 'normal' }),
      roleName: role.name, createLabel: role.create, goCreate: () => this.go(`In the app this opens ${role.create}.`), goAvailability: () => this.go('In the app this opens Availability.'),
      subline: quiet ? 'Nothing needs you yet.' : (open.length ? `${open.length} ${open.length === 1 ? 'request needs' : 'requests need'} your reply.` : 'You have replied to every request.'),
      tabs, onRequests: s.tab === 'requests', onBookings: s.tab === 'bookings', onCalendar: s.tab === 'calendar', onListing: s.tab === 'listing',
      requests, noRequests: requests.length === 0,
      draftStart: s.draftStart, draftEnd: s.draftEnd, draftRate: s.draftRate, draftMessage: s.draftMessage, hasFormError: s.formError,
      onStart: (event) => this.setState({ draftStart: event.target.value, formError: false }), onEnd: (event) => this.setState({ draftEnd: event.target.value, formError: false }),
      onRate: (event) => this.setState({ draftRate: event.target.value }), onMessage: (event) => this.setState({ draftMessage: event.target.value }),
      closeForm: () => this.setState({ form: '', formId: '', formError: false }),
      noBookings: sourceBookings.length === 0, noCalendar: sourceCalendar.length === 0, noListing: sourceListing.length === 0, listingEmpty: role.empty,
      bookings: sourceBookings.slice().sort((a, b) => (a.status === 'completed' ? 1 : 0) - (b.status === 'completed' ? 1 : 0)).map((b, index, list) => Object.assign({}, this.statuses[b.status], b, {
        hasHeading: index === 0 || index === list.findIndex((x) => x.status === 'completed'), heading: b.status === 'completed' ? 'Past bookings' : 'Active bookings',
        label: this.statuses[b.status].label, open: () => this.go(`In the app this opens the booking for ${b.event}.`),
      })),
      calendar: sourceCalendar,
      listing: sourceListing.map((l) => Object.assign({ blocked: false }, l, { open: () => { if (!l.blocked) this.go(`In the app this opens ${l.name}.`); } })),
      hasToast: Boolean(s.toast), toast: s.toast, clearToast: () => this.setState({ toast: '' }),
    };
  }
}"""

AVAIL_BODY = '''  <main class="wrap" style="max-width: 1040px">
    <header class="page-head">
      <div><h1 class="page-title">Availability</h1><p class="sub">Everything organizers need to book you, on one page.</p></div>
      <span class="chip" style="background: {{ready.surface}}; color: {{ready.content}}"><span class="dot" style="background: {{ready.mark}}"></span>{{ready.label}}</span>
    </header>
    <sc-if value="{{showNotice}}" hint-placeholder-val="{{ true }}"><p class="notice notice-warn" style="margin-bottom: 10px">{{readyLine}}</p></sc-if>
    <div class="stack" style="gap: 8px">
      <section class="sec {{sProfile.cls}}"><button class="sec-head" type="button" aria-expanded="{{sProfile.expanded}}" onClick="{{sProfile.toggle}}"><span class="mark {{sProfile.markCls}}">{{sProfile.mark}}</span><span class="sec-title">Your profile</span><span class="sec-sum">{{sProfile.summary}}</span></button>
        <sc-if value="{{sProfile.open}}" hint-placeholder-val="{{ true }}"><div class="sec-body"><div class="two"><div><label class="field-label" for="a-name">Display name</label><input id="a-name" class="control" type="text" value="{{displayName}}" onChange="{{onName}}"></div><div><label class="field-label" for="a-city">City</label><input id="a-city" class="control" type="text" value="{{city}}" onChange="{{onCity}}"></div><div><label class="field-label" for="a-country">Country</label><input id="a-country" class="control" type="text" value="{{country}}" onChange="{{onCountry}}"></div><div><label class="field-label" for="a-zone">Timezone</label><select id="a-zone" class="control" value="{{timezone}}" onChange="{{onZone}}"><option value="Africa/Johannesburg">Africa/Johannesburg (SAST)</option><option value="UTC">UTC</option><option value="Africa/Nairobi">Africa/Nairobi (EAT)</option><option value="Africa/Lagos">Africa/Lagos (WAT)</option></select></div></div></div></sc-if>
      </section>
      <section class="sec {{sPolicy.cls}}"><button class="sec-head" type="button" aria-expanded="{{sPolicy.expanded}}" onClick="{{sPolicy.toggle}}"><span class="mark {{sPolicy.markCls}}">{{sPolicy.mark}}</span><span class="sec-title">How you take bookings</span><span class="sec-sum">{{sPolicy.summary}}</span></button>
        <sc-if value="{{sPolicy.open}}" hint-placeholder-val="{{ false }}"><div class="sec-body stack"><div><label class="field-label" for="a-mode">Booking mode</label><select id="a-mode" class="control" value="{{mode}}" onChange="{{onMode}}"><option value="approval_required">Approval required: you review each request</option><option value="instant">Instant: bookings confirm automatically</option><option value="hybrid">Hybrid: instant for short, approval for long bookings</option></select></div><div class="three"><div><label class="field-label" for="a-notice">Minimum notice (hours)</label><input id="a-notice" class="control" type="number" min="0" value="{{notice}}" onChange="{{onNotice}}"></div><div><label class="field-label" for="a-horizon">Book up to (days ahead)</label><input id="a-horizon" class="control" type="number" min="1" value="{{horizon}}" onChange="{{onHorizon}}"></div><div><label class="field-label" for="a-cancel">Cancellation window (hours)</label><input id="a-cancel" class="control" type="number" min="0" value="{{cancelWindow}}" onChange="{{onCancel}}"></div></div><div class="two"><label class="check"><input type="checkbox" checked="{{allowReschedule}}" onChange="{{onReschedule}}"><span>Allow rescheduling</span></label><label class="check"><input type="checkbox" checked="{{requireMessage}}" onChange="{{onRequire}}"><span>Require a message with each request</span></label></div></div></sc-if>
      </section>
      <section class="sec {{sWeek.cls}}"><button class="sec-head" type="button" aria-expanded="{{sWeek.expanded}}" onClick="{{sWeek.toggle}}"><span class="mark {{sWeek.markCls}}">{{sWeek.mark}}</span><span class="sec-title">Weekly availability</span><span class="sec-sum">{{sWeek.summary}}</span></button>
        <sc-if value="{{sWeek.open}}" hint-placeholder-val="{{ false }}"><div class="sec-body stack"><div class="week"><sc-for list="{{week}}" as="d" hint-placeholder-count="7"><div class="dayc"><h3>{{d.name}}</h3><sc-for list="{{d.windows}}" as="w" hint-placeholder-count="1"><span class="win">{{w.label}}<button type="button" aria-label="{{w.aria}}" onClick="{{w.remove}}">x</button></span></sc-for></div></sc-for></div><div class="row-line" style="align-items: flex-end"><div><label class="field-label" for="a-day">Day</label><select id="a-day" class="control" value="{{newDay}}" onChange="{{onNewDay}}"><sc-for list="{{days}}" as="n" hint-placeholder-count="7"><option value="{{n}}">{{n}}</option></sc-for></select></div><div><label class="field-label" for="a-from">From</label><input id="a-from" class="control" type="time" value="{{newFrom}}" onChange="{{onNewFrom}}"></div><div><label class="field-label" for="a-to">To</label><input id="a-to" class="control" type="time" value="{{newTo}}" onChange="{{onNewTo}}"></div><button class="btn btn-secondary" type="button" onClick="{{addWindow}}">Add window</button></div><sc-if value="{{hasWindowError}}" hint-placeholder-val="{{ false }}"><p class="notice notice-error" role="alert">{{windowError}}</p></sc-if></div></sc-if>
      </section>
      <section class="sec {{sBlack.cls}}"><button class="sec-head" type="button" aria-expanded="{{sBlack.expanded}}" onClick="{{sBlack.toggle}}"><span class="mark {{sBlack.markCls}}">{{sBlack.mark}}</span><span class="sec-title">Blackout dates</span><span class="sec-sum">{{sBlack.summary}}</span></button>
        <sc-if value="{{sBlack.open}}" hint-placeholder-val="{{ false }}"><div class="sec-body stack"><sc-for list="{{blackouts}}" as="b" hint-placeholder-count="1"><div class="row-line between" style="border-top: 1px solid var(--line); padding-top: 6px"><span><b style="color: var(--ink); font-weight: 500">{{b.range}}</b><br><span class="hint">{{b.reason}}</span></span><button class="btn btn-quiet" type="button" aria-label="{{b.aria}}" onClick="{{b.remove}}">Remove</button></div></sc-for><sc-if value="{{noBlackouts}}" hint-placeholder-val="{{ false }}"><p class="hint">No blackout dates. You are open on every weekly window.</p></sc-if><div class="three"><div><label class="field-label" for="a-bfrom">From</label><input id="a-bfrom" class="control" type="date" value="{{bFrom}}" onChange="{{onBFrom}}"></div><div><label class="field-label" for="a-bto">To</label><input id="a-bto" class="control" type="date" value="{{bTo}}" onChange="{{onBTo}}"></div><div><label class="field-label" for="a-breason">Reason</label><input id="a-breason" class="control" type="text" placeholder="e.g., Family holiday" value="{{bReason}}" onChange="{{onBReason}}"></div></div><sc-if value="{{hasBlackError}}" hint-placeholder-val="{{ false }}"><p class="notice notice-error" role="alert">The end date must be on or after the start date.</p></sc-if><div><button class="btn btn-secondary" type="button" onClick="{{addBlackout}}">Add blackout</button></div></div></sc-if>
      </section>
    </div>
    <div class="row-line" style="justify-content: flex-end; margin-top: 12px"><button class="btn btn-primary" type="button" disabled="{{cannotFinish}}" onClick="{{finish}}">Save and go to my work</button></div>
  </main>
  <div class="previewbar"><select class="try" aria-label="Preview starting state" value="{{preset}}" onChange="{{pickPreset}}"><option value="set">Preview: set up</option><option value="new">Preview: new provider</option></select></div>'''

AVAIL_JS = r"""class Component extends DCLogic {
  constructor(props) {
    super(props);
    this.days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    this.state = Object.assign({ open: 'week', toast: '', newDay: 'Fri', newFrom: '17:00', newTo: '23:00', windowError: '', bFrom: '', bTo: '', bReason: '', blackError: false, nextId: 10 }, this.preset('set'));
  }
  preset(name) {
    if (name === 'new') return { preset: 'new', displayName: '', city: '', country: 'South Africa', timezone: 'Africa/Johannesburg', mode: 'approval_required', notice: '24', horizon: '180', cancelWindow: '48', allowReschedule: true, requireMessage: false, windows: [], blackouts: [] };
    return { preset: 'set', displayName: 'Sample DJ', city: 'Johannesburg', country: 'South Africa', timezone: 'Africa/Johannesburg', mode: 'approval_required', notice: '48', horizon: '180', cancelWindow: '72', allowReschedule: true, requireMessage: false,
      windows: [{ id: 1, day: 'Fri', from: '18:00', to: '23:59' }, { id: 2, day: 'Sat', from: '14:00', to: '23:59' }, { id: 3, day: 'Sun', from: '12:00', to: '20:00' }],
      blackouts: [{ id: 4, from: '2026-12-24', to: '2026-12-26', reason: 'Family holiday' }] };
  }
  renderVals() {
    const s = this.state;
    const field = (key) => (event) => this.setState({ [key]: event.target.type === 'checkbox' ? event.target.checked : event.target.value });
    const hasName = Boolean(s.displayName.trim());
    const hasWindow = s.windows.length > 0;
    const findable = hasName && hasWindow;
    const section = (id, done, need, summary) => {
      const isOpen = s.open === id;
      return { open: isOpen, cls: isOpen ? 'open' : '', expanded: isOpen ? 'true' : 'false', summary, markCls: done ? 'done' : (need ? 'need' : 'done'), mark: done ? '✓' : '', toggle: () => this.setState({ open: isOpen ? '' : id }) };
    };
    const modes = { approval_required: 'Approval required', instant: 'Instant', hybrid: 'Hybrid' };
    return {
      ready: findable ? { label: 'Organizers can find you', surface: '#dcfce7', content: '#166534', mark: '#22c55e' } : { label: 'Not bookable yet', surface: '#fef3c7', content: '#92400e', mark: '#f59e0b' },
      showNotice: !findable, readyLine: !hasName ? 'Add a display name and at least one weekly window so organizers can find you.' : 'Add at least one weekly window so organizers can find you.',
      sProfile: section('profile', hasName, !hasName, hasName ? `${s.displayName}, ${s.city || 'city not set'}` : 'Needed'),
      sPolicy: section('policy', true, false, `${modes[s.mode]}, ${s.notice} hours' notice`),
      sWeek: section('week', hasWindow, !hasWindow, hasWindow ? `${s.windows.length} weekly ${s.windows.length === 1 ? 'window' : 'windows'}` : 'Needed'),
      sBlack: section('black', true, false, s.blackouts.length ? `${s.blackouts.length} blocked` : 'None'),
      displayName: s.displayName, city: s.city, country: s.country, timezone: s.timezone, onName: field('displayName'), onCity: field('city'), onCountry: field('country'), onZone: field('timezone'),
      mode: s.mode, notice: s.notice, horizon: s.horizon, cancelWindow: s.cancelWindow, allowReschedule: s.allowReschedule, requireMessage: s.requireMessage,
      onMode: field('mode'), onNotice: field('notice'), onHorizon: field('horizon'), onCancel: field('cancelWindow'), onReschedule: field('allowReschedule'), onRequire: field('requireMessage'),
      days: this.days, week: this.days.map((name) => ({ name, windows: s.windows.filter((w) => w.day === name).map((w) => ({ label: `${w.from} to ${w.to}`, aria: `Remove ${name} ${w.from} to ${w.to}`, remove: () => this.setState({ windows: s.windows.filter((x) => x.id !== w.id) }) })) })),
      newDay: s.newDay, newFrom: s.newFrom, newTo: s.newTo, onNewDay: field('newDay'), onNewFrom: field('newFrom'), onNewTo: field('newTo'),
      windowError: s.windowError, hasWindowError: Boolean(s.windowError),
      addWindow: () => {
        if (!(s.newTo > s.newFrom)) { this.setState({ windowError: 'The window must end after it starts.' }); return; }
        if (s.windows.some((w) => w.day === s.newDay && s.newFrom < w.to && s.newTo > w.from)) { this.setState({ windowError: 'This overlaps a window you already have on that day.' }); return; }
        this.setState({ windowError: '', nextId: s.nextId + 1, windows: s.windows.concat({ id: s.nextId, day: s.newDay, from: s.newFrom, to: s.newTo }) });
      },
      blackouts: s.blackouts.map((b) => ({ range: b.from === b.to ? b.from : `${b.from} to ${b.to}`, reason: b.reason || 'No reason given', aria: `Remove blackout ${b.from}`, remove: () => this.setState({ blackouts: s.blackouts.filter((x) => x.id !== b.id) }) })),
      noBlackouts: s.blackouts.length === 0, bFrom: s.bFrom, bTo: s.bTo, bReason: s.bReason, onBFrom: field('bFrom'), onBTo: field('bTo'), onBReason: field('bReason'), hasBlackError: s.blackError,
      addBlackout: () => {
        if (!s.bFrom || !s.bTo || s.bTo < s.bFrom) { this.setState({ blackError: true }); return; }
        this.setState({ blackError: false, nextId: s.nextId + 1, bFrom: '', bTo: '', bReason: '', blackouts: s.blackouts.concat({ id: s.nextId, from: s.bFrom, to: s.bTo, reason: s.bReason }) });
      },
      preset: s.preset, pickPreset: (event) => this.setState(Object.assign({ windowError: '', blackError: false }, this.preset(event.target.value))),
      cannotFinish: !hasName, finish: () => this.setState({ toast: findable ? 'Saved. Organizers can now find you.' : 'Saved. You are not bookable until you add a weekly window.' }),
      hasToast: Boolean(s.toast), toast: s.toast, clearToast: () => this.setState({ toast: '' }),
    };
  }
}"""

TICKETS_BODY = f'''  <main class="wrap" style="max-width: 900px">
    <header class="page-head">
      <div><h1 class="page-title">My tickets</h1><p class="sub">{{{{subline}}}}</p></div>
      <div class="head-actions"><button class="btn btn-secondary" type="button" onClick="{{{{goEvents}}}}">Browse events</button></div>
    </header>
    <sc-if value="{{{{isLoading}}}}" hint-placeholder-val="{{{{ false }}}}">{SKELETON}</sc-if>
    <sc-if value="{{{{isError}}}}" hint-placeholder-val="{{{{ false }}}}"><div class="notice notice-error row-line between" role="alert"><span>Your tickets could not be loaded.</span><button class="btn btn-secondary" type="button" onClick="{{{{retry}}}}">Try again</button></div></sc-if>
    <sc-if value="{{{{isEmpty}}}}" hint-placeholder-val="{{{{ false }}}}"><div class="card empty"><h2 class="section-title">No tickets yet</h2><p class="sub">Tickets you reserve for an event show up here.</p><button class="btn btn-primary" type="button" onClick="{{{{goEvents}}}}">Browse events</button></div></sc-if>
    <sc-if value="{{{{isNormal}}}}" hint-placeholder-val="{{{{ true }}}}">
      <section class="card rows" aria-label="Your tickets">
        <sc-for list="{{{{tickets}}}}" as="t" hint-placeholder-count="3">
          <button class="item" type="button" onClick="{{{{t.open}}}}">
            <span class="tile">{{{{t.month}}}}<b>{{{{t.day}}}}</b></span>
            <span><span class="item-name">{{{{t.event}}}}</span><br><span class="hint">{{{{t.when}}}}, {{{{t.venue}}}}</span></span>
            <span class="item-side">{CHIP % ('t', 't', 't', 't')}<span class="hint">{{{{t.count}}}}</span></span>
          </button>
        </sc-for>
      </section>
      <p class="hint" style="margin-top: 10px">A reservation holds your place. No payment is taken in this version.</p>
    </sc-if>
  </main>
  <div class="previewbar">{VIEW_SELECT}</div>'''

TICKETS_JS = r"""class Component extends DCLogic {
  constructor(props) {
    super(props);
    %STATUS%
    this.state = { view: 'normal', toast: '' };
    this.tickets = [
      { month: 'Nov', day: '28', event: 'Afrobeat Summer Fest', when: 'Sat 28 Nov, 18:00', venue: 'Sample Hall, Rosebank', quantity: 2 },
      { month: 'Dec', day: '11', event: 'Jazz on the Terrace', when: 'Fri 11 Dec, 19:00', venue: 'Sample Terrace, Parktown', quantity: 1 },
      { month: 'Dec', day: '19', event: 'Comedy Night', when: 'Sat 19 Dec, 20:00', venue: 'Sample Hall, Rosebank', quantity: 4 },
    ];
  }
  renderVals() {
    const s = this.state;
    const total = this.tickets.reduce((n, t) => n + t.quantity, 0);
    return {
      view: s.view, pickView: (event) => this.setState({ view: event.target.value }),
      isLoading: s.view === 'loading', isError: s.view === 'error', isEmpty: s.view === 'empty', isNormal: s.view === 'normal', retry: () => this.setState({ view: 'normal' }),
      subline: s.view === 'normal' ? `${total} tickets across ${this.tickets.length} events.` : 'Your reserved tickets.',
      goEvents: () => this.setState({ toast: 'In the app this opens Events.' }),
      tickets: this.tickets.map((t) => Object.assign({}, this.statuses.reserved, t, { count: `${t.quantity} ${t.quantity === 1 ? 'ticket' : 'tickets'}`, open: () => this.setState({ toast: `In the app this opens ${t.event}.` }) })),
      hasToast: Boolean(s.toast), toast: s.toast, clearToast: () => this.setState({ toast: '' }),
    };
  }
}"""

BOARDS = {
    'My-Work.dc.html': page('Organizer My Work', 'My work', MY_WORK_BODY, MY_WORK_JS),
    'Event-Page.dc.html': page('Event Page', 'Events', EVENT_BODY, EVENT_JS, create=''),
    'Provider-Work.dc.html': page('Provider Work', 'My work', PROVIDER_BODY, PROVIDER_JS, create='{{createLabel}}'),
    'Availability.dc.html': page('Provider Availability', 'My work', AVAIL_BODY, AVAIL_JS, create=''),
    'My-Tickets.dc.html': page('My Tickets', 'My work', TICKETS_BODY, TICKETS_JS, create=''),
}

for name, html in BOARDS.items():
    (OUT / name).write_text(html.replace('%STATUS%', STATUS))
    print(name, len(html))
