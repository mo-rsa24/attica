import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { focusRing } from './components/ui/classes';
import useAxios from './utils/useAxios';

const ticketWord = (count) => `${count} ${count === 1 ? 'ticket' : 'tickets'}`;
const eventWord = (count) => `${count} ${count === 1 ? 'event' : 'events'}`;
const browseLink = `inline-flex min-h-control items-center justify-center rounded-pill px-control-x text-label ${focusRing}`;

function whenText(row) {
  const moment = row.event_start ? new Date(row.event_start) : new Date(`${row.event_date}T12:00:00`);
  const day = moment.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
  if (!row.event_start) return day;
  return `${day}, ${moment.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
}

function byEvent(tickets) {
  const rows = new Map();
  tickets.forEach((ticket) => {
    const row = rows.get(ticket.event);
    if (row) {
      row.quantity += ticket.quantity;
      row.paid = row.paid && ticket.payment_status === 'paid';
    } else {
      rows.set(ticket.event, { ...ticket, paid: ticket.payment_status === 'paid' });
    }
  });
  return [...rows.values()];
}

/** The events this buyer holds tickets for. */
export default function TicketBuyerDashboard() {
  const api = useAxios();
  const [tickets, setTickets] = useState([]);
  const [state, setState] = useState('loading');

  const load = useCallback(async () => {
    setState('loading');
    try {
      const { data } = await api.get('/api/tickets/tickets/');
      setTickets(Array.isArray(data) ? data : data.results || []);
      setState('ready');
    } catch {
      setState('error');
    }
  }, [api]);

  useEffect(() => { load(); }, [load]);

  const rows = useMemo(() => byEvent(tickets), [tickets]);
  const total = rows.reduce((sum, row) => sum + row.quantity, 0);

  return (
    <main className="design-root mx-auto w-full max-w-[900px] px-page py-8 page-pad">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-content-primary">My tickets</h1>
          <p className="mt-1 text-content-muted">
            {state === 'ready' && rows.length > 0 ? `${ticketWord(total)} across ${eventWord(rows.length)}.` : 'Your reserved tickets.'}
          </p>
        </div>
        <Link to="/events" className={`${browseLink} border border-line-control bg-surface-card text-content-primary hover:bg-surface-muted`}>Browse events</Link>
      </header>

      {state === 'loading' && <p role="status" className="rounded-card border border-line-subtle bg-surface-card p-card text-content-muted">Loading your tickets</p>}

      {state === 'error' && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-control bg-status-danger-surface px-3 py-2.5 text-status-danger-content">
          <span>Your tickets could not be loaded.</span>
          <button type="button" onClick={load} className={`${browseLink} border border-line-control bg-surface-card text-content-primary`}>Try again</button>
        </div>
      )}

      {state === 'ready' && rows.length === 0 && (
        <div className="flex flex-col items-center gap-2 rounded-card border border-line-subtle bg-surface-card p-8 text-center">
          <h2 className="text-xl font-semibold text-content-primary">No tickets yet</h2>
          <p className="text-content-muted">Tickets you reserve for an event show up here.</p>
          <Link to="/events" className={`${browseLink} mt-2 bg-action-primary text-content-inverse hover:bg-action-primary-hover`}>Browse events</Link>
        </div>
      )}

      {state === 'ready' && rows.length > 0 && (
        <>
          <section aria-label="Your tickets" className="ticket-list overflow-hidden rounded-card border border-line-subtle bg-surface-card">
            {rows.map((row) => {
              const date = new Date(`${row.event_date}T12:00:00`);
              return (
                <Link key={row.event} to={`/events/${row.event}`} className={`flex items-center gap-3 border-t border-line-subtle p-3 first:border-t-0 hover:bg-surface-page ${focusRing}`}>
                  <span className="flex h-12 w-12 flex-none flex-col items-center justify-center rounded-control bg-surface-muted text-caption text-content-muted">
                    {date.toLocaleDateString('en-GB', { month: 'short' })}
                    <b className="text-base leading-none text-content-primary">{date.getDate()}</b>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-content-primary">{row.event_name}</span>
                    <span className="block truncate text-caption text-content-muted">{[whenText(row), row.event_venue].filter(Boolean).join(', ')}</span>
                  </span>
                  <span className="flex flex-none flex-col items-end gap-1">
                    <span className={`rounded-pill px-[9px] py-0.5 text-caption font-medium ${row.paid ? 'bg-status-success-surface text-status-success-content' : 'bg-status-progress-surface text-status-progress-content'}`}>
                      {row.paid ? 'Paid' : 'Reserved'}
                    </span>
                    <span className="text-caption text-content-muted">{ticketWord(row.quantity)}</span>
                  </span>
                </Link>
              );
            })}
          </section>
          <p className="mt-2.5 text-caption text-content-muted">A reservation holds your place. No payment is taken in this version.</p>
        </>
      )}
    </main>
  );
}
