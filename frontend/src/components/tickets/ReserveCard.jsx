import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../ui';
import { focusRing } from '../ui/classes';

const money = (amount) => (amount > 0 ? `R ${amount.toLocaleString('en-ZA')}` : 'Free');
const ticketWord = (count) => `${count} ${count === 1 ? 'ticket' : 'tickets'}`;

function errorMessage(error) {
  if (error?.response?.status === 401) return 'Your login has ended. Refresh the page to log in again.';
  const body = error?.response?.data;
  if (body && typeof body === 'object') {
    const first = Object.values(body).flat().find((value) => typeof value === 'string');
    if (first) return first;
  }
  return 'Your ticket could not be reserved. Check your connection and try again.';
}

const notice = 'rounded-control bg-surface-muted px-3 py-2.5 text-content-body';

/** Reserves a place on a published event. No payment is taken in this version. */
export default function ReserveCard({ api, event, onReserved }) {
  const [quantity, setQuantity] = useState(1);
  const [choosing, setChoosing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const price = Number(event.base_price || 0);
  const limit = event.max_tickets_per_buyer;
  const held = event.your_reserved_count || 0;
  const room = Math.max(limit - held, 0);
  const isLive = event.status === 'published' && !event.is_draft;
  const isInvite = event.access_type === 'private';
  const showReserved = held > 0 && !choosing;

  const reserve = async () => {
    setSaving(true);
    setError('');
    try {
      await api.post('/api/tickets/tickets/', { event: event.id, quantity });
      onReserved(quantity);
      setQuantity(1);
      setChoosing(false);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setSaving(false);
    }
  };

  const stepButton = `inline-flex h-control w-control items-center justify-center rounded-pill border border-line-control text-content-primary hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-disabled ${focusRing}`;

  return (
    <aside aria-label="Tickets" className="design-root mb-12 flex max-w-md flex-col gap-field rounded-card border border-line-subtle bg-surface-card p-card shadow-raised">
      <p className="text-2xl font-bold text-content-primary">{money(price)}</p>
      <p className="text-caption text-content-muted">{`Up to ${ticketWord(limit)} each`}</p>

      {!isLive && <p className={notice}>Guests can reserve once the event is published.</p>}
      {isLive && isInvite && <p className={notice}>This event is by invitation, so tickets cannot be reserved here.</p>}

      {isLive && !isInvite && showReserved && (
        <>
          <p role="status" className="rounded-control bg-status-success-surface px-3 py-2.5 text-status-success-content">
            {`${ticketWord(held)} reserved. No payment is taken in this version.`}
          </p>
          <Link to="/dashboard/tickets" className={`inline-flex min-h-control items-center justify-center rounded-pill border border-line-control bg-surface-card px-control-x text-label text-content-primary hover:bg-surface-muted ${focusRing}`}>
            View my tickets
          </Link>
          {room > 0 && <Button variant="quiet" onClick={() => setChoosing(true)}>Reserve more</Button>}
        </>
      )}

      {isLive && !isInvite && !showReserved && (
        <>
          <div className="flex items-center justify-between">
            <span className="text-label text-content-primary">Tickets</span>
            <span className="flex items-center gap-3">
              <button type="button" aria-label="One ticket fewer" disabled={quantity <= 1} onClick={() => setQuantity(quantity - 1)} className={stepButton}>-</button>
              <b aria-live="polite" className="w-6 text-center text-content-primary">{quantity}</b>
              <button type="button" aria-label="One ticket more" disabled={quantity >= room} onClick={() => setQuantity(quantity + 1)} className={stepButton}>+</button>
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>Total</span>
            <b className="text-content-primary">{money(price * quantity)}</b>
          </div>
          {error && <p role="alert" className="rounded-control bg-status-danger-surface px-3 py-2.5 text-status-danger-content">{error}</p>}
          <Button state={saving ? 'loading' : 'idle'} loadingLabel="Reserving" disabled={room < 1} onClick={reserve}>
            {quantity === 1 ? 'Reserve a ticket' : `Reserve ${quantity} tickets`}
          </Button>
          <p className="text-caption text-content-muted">You reserve now. No payment is taken in this version.</p>
        </>
      )}
    </aside>
  );
}
