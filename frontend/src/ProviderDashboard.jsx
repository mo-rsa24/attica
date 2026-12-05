import { useEffect, useState } from 'react';
import './provider-dashboard.css';
import { Link } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { getActiveRole, getRoleWorkspace } from './utils/roleWorkspace';
import { schedulingApi, schedulingFormatters } from './api/schedulingApi';
import BookingStatusBadge from './components/booking/BookingStatusBadge';
import Button from './components/ui/Button';
import Card from './components/ui/Card';
import Field from './components/ui/Field';
import StateContent, { FailureNotice } from './components/ui/StateContent';

const ROLES = { ARTIST: 'Artist', SERVICE_PROVIDER: 'Service Provider', VENUE_MANAGER: 'Venue Manager' };
const linkClass = 'inline-flex min-h-control items-center justify-center rounded-pill border border-line-control px-4 py-2 text-label hover:bg-surface-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-line-focus';
const formatDT = schedulingFormatters.formatDateTime;
const hasValue = (value) => value !== null && value !== undefined && value !== '';
const money = (value, currency = 'ZAR') => hasValue(value) ? `${currency === 'ZAR' ? 'R' : currency} ${Number(value).toLocaleString('en-ZA')}` : 'Price not set';
const expired = (value, now) => Boolean(value && new Date(value).getTime() <= now);
const awaiting = (request, now) => request.status === 'pending' && !expired(request.expires_at, now);
const activeBooking = (booking, now) => ['hold', 'confirmed', 'in_progress'].includes(booking.status)
  && !expired(booking.end_at, now) && !(booking.status === 'hold' && expired(booking.hold_expires_at, now));

// Each source owns its failure state. A failed profile read is never a setup verdict.
function useList(url, token, { services = false, missingIsEmpty = false } = {}) {
  const [result, setResult] = useState({ state: 'loading', rows: [], url: null });
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!url || !token) return;
    const controller = new AbortController();
    setResult({ state: 'loading', rows: [], url });
    (async () => {
      try {
        let next = url;
        const rows = [];
        const visited = new Set();
        while (next) {
          if (visited.has(next)) throw new Error('Repeated page');
          visited.add(next);
          const response = await fetch(next, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal });
          if (missingIsEmpty && response.status === 404) break;
          if (!response.ok) throw new Error('Request failed');
          const data = await response.json();
          const page = services ? data.services : Array.isArray(data) ? data : data.results;
          if (!Array.isArray(page)) throw new Error('Unexpected response');
          rows.push(...page);
          next = !services && data.next ? new URL(data.next, window.location.origin) : null;
          if (next) {
            if (next.origin !== window.location.origin || next.pathname !== new URL(url, window.location.origin).pathname) throw new Error('Unexpected next page');
            next = `${next.pathname}${next.search}`;
          }
        }
        if (!controller.signal.aborted) setResult({ state: 'idle', rows, url });
      } catch {
        if (!controller.signal.aborted) setResult({ state: 'error', rows: [], url });
      }
    })();
    return () => controller.abort();
  }, [url, token, revision, services, missingIsEmpty]);
  return { ...(result.url === url ? result : { state: 'loading', rows: [] }), retry: () => setRevision((value) => value + 1) };
}

function SourceState({ source, name, children }) {
  return <StateContent state={source.state} loadingLabel={`Loading ${name}`} errorMessage={`Could not load ${name}. Please try again.`} onRetry={source.retry}>{children}</StateContent>;
}

function RequestCard({ request, token, onRefresh, now }) {
  const [form, setForm] = useState('');
  const [message, setMessage] = useState('');
  const [start, setStart] = useState(schedulingFormatters.toLocalInputValue(request.requested_start_at));
  const [end, setEnd] = useState(schedulingFormatters.toLocalInputValue(request.requested_end_at));
  const [rate, setRate] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const canAnswer = awaiting(request, now);
  const minutes = Math.max(0, Math.ceil((new Date(request.expires_at).getTime() - now) / 60000));
  async function act(action) {
    if (busy || !awaiting(request, Date.now())) return;
    if (action === 'counter' && (!start || !end || new Date(end) <= new Date(start))) {
      setError('The proposed end must be after the start.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (action === 'approve') await schedulingApi.approveRequest(token, request.id);
      if (action === 'decline') await schedulingApi.declineRequest(token, request.id, message);
      if (action === 'counter') await schedulingApi.counterPropose(token, request.id, {
        counter_start_at: schedulingFormatters.toIsoFromLocalInput(start),
        counter_end_at: schedulingFormatters.toIsoFromLocalInput(end),
        ...(rate !== '' ? { counter_rate: Number(rate) } : {}), counter_message: message,
      });
      setForm('');
      onRefresh();
    } catch (err) {
      setError(err.message || 'Could not save your reply. Please try again.');
    } finally { setBusy(false); }
  }
  return <Card as="article" className="pd-request space-y-4 break-words">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0"><h3 className="text-card-title">{request.event_title || `Request #${request.id}`}</h3>
        {request.organizer_username && <p className="text-content-muted">From {request.organizer_username}</p>}
      </div>
      <BookingStatusBadge status={request.status === 'pending' && !canAnswer ? 'expired' : request.status} />
    </div>
    <p>{formatDT(request.requested_start_at)} to {formatDT(request.requested_end_at)}</p>
    {hasValue(request.attendee_count) && <p>{request.attendee_count} {request.attendee_count === 1 ? 'guest' : 'guests'}</p>}
    {canAnswer && request.expires_at && Number.isFinite(minutes) && <p className="text-status-waiting-content">Expires in {Math.floor(minutes / 60)}h {minutes % 60}m</p>}
    {request.message && <p className="whitespace-pre-wrap">{request.message}</p>}
    {request.provider_message && <p className="whitespace-pre-wrap">Your reply: {request.provider_message}</p>}
    {error && <FailureNotice message={error} />}
    {canAnswer && !form && <div className="flex flex-wrap gap-2">
      <Button disabled={busy} onClick={() => act('approve')}>{busy ? 'Accepting…' : 'Accept'}</Button>
      <Button variant="secondary" disabled={busy} onClick={() => { setForm('counter'); setError(''); }}>Propose different terms</Button>
      <Button variant="quiet" disabled={busy} onClick={() => { setForm('decline'); setError(''); }}>Decline</Button>
    </div>}
    {canAnswer && form && <form aria-label={form === 'decline' ? 'Decline request' : 'Propose different terms'} aria-busy={busy} className="pd-reply space-y-4 border-t border-line-subtle pt-4" onSubmit={(event) => { event.preventDefault(); act(form); }}>
      {form === 'counter' && <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Proposed start" type="datetime-local" required value={start} onChange={(e) => setStart(e.target.value)} disabled={busy} className="min-w-0" />
        <Field label="Proposed end" type="datetime-local" required value={end} onChange={(e) => setEnd(e.target.value)} disabled={busy} className="min-w-0" />
        <Field label="Rate (ZAR, optional)" type="number" min="0" step="0.01" value={rate} onChange={(e) => setRate(e.target.value)} disabled={busy} />
      </div>}
      <Field as="textarea" label={form === 'decline' ? 'Reason for the organizer (optional)' : 'Message (optional)'} value={message} onChange={(e) => setMessage(e.target.value)} disabled={busy} />
      <div className="flex flex-wrap gap-2"><Button type="submit" disabled={busy}>{busy ? 'Sending…' : form === 'decline' ? 'Confirm decline' : 'Send new terms'}</Button>
        <Button variant="quiet" disabled={busy} onClick={() => { setForm(''); setMessage(''); setError(''); }}>Cancel</Button></div>
    </form>}
    <Link className={linkClass} aria-label={`View full details: ${request.event_title || `Request #${request.id}`}`} to={`/booking-request/${request.id}`}>View full details</Link>
  </Card>;
}

function BookingRow({ booking }) {
  return <Card as="article" className="pd-booking"><div className="flex flex-wrap items-start justify-between gap-3">
    <div className="min-w-0 space-y-2 break-words"><h3 className="text-card-title">{booking.event_name || `Booking #${booking.id}`}</h3>
      <p>{formatDT(booking.start_at)} to {formatDT(booking.end_at)}</p>
      {hasValue(booking.agreed_price) && <p>Agreed {money(booking.agreed_price)}</p>}
      <Link className={linkClass} aria-label={`View booking: ${booking.event_name || `Booking #${booking.id}`}`} to={`/booking-detail/${booking.id}`}>View booking</Link></div>
    <BookingStatusBadge status={booking.status} />
  </div></Card>;
}

function CalendarView({ resources, token }) {
  const [selected, setSelected] = useState('');
  const resourceId = resources.some((r) => String(r.id) === selected) ? selected : resources[0]?.id;
  const [range] = useState(() => {
    const start = new Date();
    const end = new Date(start);
    end.setDate(end.getDate() + 30);
    return { start_at: start.toISOString(), end_at: end.toISOString() };
  });
  const query = new URLSearchParams({ scope: 'resource', resource_id: resourceId, ...range });
  const source = useList(resourceId ? `/api/scheduling/calendar/?${query}` : null, token);
  if (!resourceId) return <Card><p>Set up your availability to use your resource calendar.</p><Link className={`${linkClass} mt-4`} to="/provider-availability">Set availability</Link></Card>;
  return <Card title="Next 30 days">
    {resources.length > 1 && <Field as="select" label="Resource" value={resourceId} onChange={(e) => setSelected(e.target.value)} className="mb-4">
      {resources.map((r) => <option key={r.id} value={r.id}>{r.display_name || `Resource #${r.id}`}</option>)}
    </Field>}
    <p className="mb-4 text-content-muted">Requests and bookings, including their current status. Times are shown in your local timezone.</p>
    <SourceState source={source} name="your calendar">
      {!source.rows.length && <p>No calendar events in the next 30 days.</p>}
      <ul className="divide-y divide-line-subtle">{source.rows.map((event) => <li key={`${event.type}-${event.id}`} className="flex flex-wrap items-start justify-between gap-3 py-4">
        <div className="min-w-0 break-words"><Link className="underline focus-visible:outline" to={event.type === 'booking' ? `/booking-detail/${event.id}` : `/booking-request/${event.id}`}>{event.title || `${event.type} #${event.id}`}</Link>
          <p>{formatDT(event.start_at)} to {formatDT(event.end_at)}</p></div><BookingStatusBadge status={event.status} />
      </li>)}</ul>
    </SourceState>
  </Card>;
}

function Listings({ role, user, token }) {
  const workspace = getRoleWorkspace(role);
  const artist = role === 'ARTIST';
  const venue = role === 'VENUE_MANAGER';
  const url = artist ? '/api/chat/bookings/?role=provider&provider_type=artist'
    : venue ? `/api/locations/locations/?owner=${user.id}`
      : user.username ? `/api/vendors/by-username/${encodeURIComponent(user.username)}/` : null;
  const source = useList(url, token, { services: role === 'SERVICE_PROVIDER', missingIsEmpty: role === 'SERVICE_PROVIDER' });
  if (!url) return <FailureNotice message="Your account username is unavailable. Reload the page to try again." />;
  return <SourceState source={source} name={workspace.myLabel.toLowerCase()}>
    <div className="pd-listings pd-cards">
      {!source.rows.length && <Card><p>{artist ? 'No artist booking requests yet. Requests will appear when organizers reach out.' : venue ? 'No venues yet. Your listed venues will appear here after you add one.' : 'No offerings yet. Add your first offering.'}</p></Card>}
      {source.rows.map((row) => <Card key={row.id} as="article" className="pd-listing break-words">
        <div className="flex flex-wrap justify-between gap-4"><div className="min-w-0 space-y-2">
          <h3 className="text-card-title">{artist ? row.event_name || `Artist booking #${row.id}` : row.name || `${venue ? 'Venue' : 'Offering'} #${row.id}`}</h3>
          {artist ? <><p className="capitalize">{row.status || 'Status unavailable'}</p><p>Proposed date: {formatDT(row.proposed_date || row.event_date)}</p><p>Bid: {money(row.final_amount ?? row.bid_amount, row.currency || 'ZAR')}</p></>
            : venue ? <><p>{row.address || 'Address not set'}</p><p>Capacity: {row.capacity ?? 'Not set'}</p><p>{money(row.price)}</p></>
              : <><p>{row.category_name || 'Service'}</p><p>{money(row.price)}</p><p>Rating: {row.rating ?? 'Not available'}</p></>}
        </div><div>{artist ? row.chatroom_id ? <Link className={linkClass} to={`/dm/${row.chatroom_id}`}>Open chat</Link> : <span className="text-content-muted">Chat unavailable</span>
          : <Link className={linkClass} aria-label={`View ${row.name || `${venue ? 'Venue' : 'Offering'} #${row.id}`}`} to={`/${venue ? 'locations' : 'services'}/${row.id}`}>View</Link>}</div></div>
      </Card>)}
      <Link className={linkClass} to={workspace.createRoute}>{workspace.createLabel}</Link>
    </div>
  </SourceState>;
}

export default function ProviderDashboard() {
  const { tokens, user, currentRole } = useAuth();
  const activeRole = getActiveRole(user, currentRole);
  const role = { VENDOR: 'SERVICE_PROVIDER', VENUE: 'VENUE_MANAGER' }[activeRole] || activeRole;
  // Retain the dashboard's provider-role fallback without changing route access policy.
  const providerRole = ROLES[role] ? role : user?.roles?.find((item) => ROLES[item]);
  return <ProviderWork key={`${user?.id}-${providerRole}`} token={tokens?.access} user={user} role={providerRole} />;
}

function ProviderWork({ token, user, role }) {
  const [tab, setTab] = useState('requests');
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(timer); }, []);
  const resources = useList(user?.id ? `/api/scheduling/resources/?owner_id=${user.id}` : null, token);
  const requests = useList(user?.id ? '/api/scheduling/requests/?role=provider' : null, token);
  const bookings = useList(user?.id ? '/api/scheduling/bookings/?role=provider' : null, token);
  const pending = requests.rows.filter((r) => awaiting(r, now));
  const previous = requests.rows.filter((r) => !awaiting(r, now));
  const active = bookings.rows.filter((b) => activeBooking(b, now));
  const past = bookings.rows.filter((b) => !activeBooking(b, now));
  const tabs = [['requests', 'Requests'], ['bookings', 'Bookings'], ['calendar', 'Calendar'], ...(role ? [['listings', role === 'ARTIST' ? 'My bookings' : role === 'VENUE_MANAGER' ? 'My venues' : 'My offerings']] : [])];
  return <main className="design-root pd-dashboard min-h-[70vh] bg-surface-page text-content-body">
    <div className="pd-shell mx-auto max-w-5xl space-y-6">
      <header className="pd-header flex flex-wrap items-start justify-between gap-4">
        <div><p className="pd-eyebrow text-caption text-content-muted">{ROLES[role] || 'Provider'} Workspace</p><h1 className="text-page-title text-content-primary">{ROLES[role] || 'Provider'} work</h1>
          {requests.state === 'idle' && <p className="pd-summary mt-2">{pending.length ? `${pending.length} ${pending.length === 1 ? 'request needs' : 'requests need'} your reply.` : 'No requests awaiting your reply.'}</p>}</div>
        <Link className={`${linkClass} pd-availability`} to="/provider-availability">Set Availability</Link>
      </header>
      <SourceState source={resources} name="your marketplace profile">
        {!resources.rows.length && <Card title="Your marketplace profile is not set up yet."><p>Set up your profile and weekly availability.</p><Link className={`${linkClass} mt-4`} to="/provider-availability">Set up now</Link></Card>}
      </SourceState>
      <div role="tablist" aria-label="Your work" className="pd-tabs flex flex-wrap gap-2">
        {tabs.map(([key, label], index) => <button key={key} id={`work-tab-${key}`} role="tab" aria-selected={tab === key} aria-controls="work-panel" tabIndex={tab === key ? 0 : -1}
          onClick={() => setTab(key)} onKeyDown={(event) => {
            const next = event.key === 'ArrowRight' ? (index + 1) % tabs.length : event.key === 'ArrowLeft' ? (index + tabs.length - 1) % tabs.length : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : null;
            if (next !== null) { event.preventDefault(); setTab(tabs[next][0]); document.getElementById(`work-tab-${tabs[next][0]}`)?.focus(); }
          }} className="pd-tab">
          {label}{key === 'requests' && requests.state === 'idle' ? ` (${pending.length})` : key === 'bookings' && bookings.state === 'idle' ? ` (${active.length})` : ''}
        </button>)}
      </div>
      <section id="work-panel" role="tabpanel" aria-labelledby={`work-tab-${tab}`} tabIndex={0} className="pd-panel space-y-4 focus-visible:outline">
        {tab === 'requests' && <SourceState source={requests} name="your requests">
          {!pending.length && <Card><p>No booking requests awaiting your reply.</p></Card>}
          <div className="pd-columns">{[[pending, 'Awaiting your reply'], [previous, 'Previous requests']].map(([rows, heading]) => rows.length > 0 && <section key={heading} className="space-y-4"><h2 className="text-section-title">{heading}</h2><div className="pd-cards">{rows.map((request) => <RequestCard key={request.id} request={request} token={token} now={now} onRefresh={() => { requests.retry(); bookings.retry(); }} />)}</div></section>)}</div>
        </SourceState>}
        {tab === 'bookings' && <SourceState source={bookings} name="your bookings">
          {!active.length && <Card><p>No active bookings.</p></Card>}
          {[[active, 'Active bookings'], [past, 'Past and inactive bookings']].map(([rows, heading]) => rows.length > 0 && <section key={heading} className="space-y-4"><h2 className="text-section-title">{heading}</h2><div className="pd-cards">{rows.map((booking) => <BookingRow key={booking.id} booking={booking} />)}</div></section>)}
        </SourceState>}
        {tab === 'calendar' && resources.state === 'idle' && <CalendarView resources={resources.rows} token={token} />}
        {tab === 'listings' && role && user && <Listings role={role} user={user} token={token} />}
      </section>
    </div>
  </main>;
}
