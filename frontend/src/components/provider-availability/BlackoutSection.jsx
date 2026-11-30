import { useState } from 'react';
import { Button, Field } from '../ui';
import { Notice } from './Section';
import { ApiError, PATHS, apiRequest, describeError } from './api';
import { blackoutWindow, describeBlackout } from './model';

const EXCEPTION_LABELS = { start_at: 'From', end_at: 'To', reason: 'Reason', exception_type: 'Type' };

/** Blackout dates: AvailabilityException records of type blackout, as whole days in the profile's timezone. */
export default function BlackoutSection({ resource, blackouts, token, onAdded, onRemoved }) {
  const [draft, setDraft] = useState({ from: '', to: '', reason: '' });
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState(() => new Set());
  const [error, setError] = useState('');
  const [rangeError, setRangeError] = useState('');
  const [status, setStatus] = useState('');

  if (!resource) {
    return <p className="text-body text-content-body">Create your profile first. Blackout dates belong to your profile.</p>;
  }
  const zone = resource.timezone || 'UTC';

  const add = async () => {
    setStatus('');
    setError('');
    if (!draft.from || !draft.to) {
      setRangeError('Choose a start and an end date.');
      return;
    }
    if (draft.to < draft.from) {
      setRangeError('The end date must be on or after the start date.');
      return;
    }
    setRangeError('');
    setAdding(true);
    try {
      const created = await apiRequest(PATHS.exceptions, token, {
        method: 'POST',
        body: {
          resource: resource.id,
          exception_type: 'blackout',
          ...blackoutWindow(draft.from, draft.to, zone),
          reason: draft.reason.trim(),
        },
      });
      if (!created || typeof created.id !== 'number') throw new ApiError(200, created, 'The server did not confirm the blackout.');
      onAdded(created);
      setStatus(`Blocked ${describeBlackout(created, zone)}.`);
      setDraft({ from: '', to: '', reason: '' });
    } catch (failure) {
      setError(`The blackout was not added. ${describeError(failure, EXCEPTION_LABELS, '')}`.trim());
    } finally {
      setAdding(false);
    }
  };

  const remove = async (exception, label) => {
    setStatus('');
    setError('');
    setRemoving((prev) => new Set(prev).add(exception.id));
    try {
      await apiRequest(`${PATHS.exceptions}${exception.id}/`, token, { method: 'DELETE' });
      onRemoved(exception.id);
      setStatus(`Removed the blackout for ${label}.`);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 404) {
        onRemoved(exception.id);
        setStatus(`The blackout for ${label} had already been removed.`);
      } else {
        setError(`The blackout for ${label} was not removed. ${describeError(failure, EXCEPTION_LABELS, '')}`.trim());
      }
    } finally {
      setRemoving((prev) => {
        const next = new Set(prev);
        next.delete(exception.id);
        return next;
      });
    }
  };

  const sorted = [...blackouts].sort((a, b) => Date.parse(a.start_at) - Date.parse(b.start_at) || a.id - b.id);

  return (
    <div className="space-y-field">
      <p className="text-body text-content-body">Days you cannot work. Organizers will not find you on these days, even inside a weekly window.</p>
      {sorted.length === 0 ? (
        <p className="text-caption text-content-muted">No blackout dates. You are open on every weekly window.</p>
      ) : (
        <ul aria-label="Your blackout dates" className="divide-y divide-line-subtle border-y border-line-subtle">
          {sorted.map((exception) => {
            const label = describeBlackout(exception, zone);
            const busy = removing.has(exception.id);
            return (
              <li key={exception.id} data-blackout={exception.id} className="flex flex-wrap items-center justify-between gap-inline py-inline">
                <span className="min-w-0">
                  <span className="block text-label text-content-primary">{label}</span>
                  <span className="block text-caption text-content-muted">{exception.reason || 'No reason given'}</span>
                </span>
                <Button
                  variant="quiet"
                  state={busy ? 'loading' : 'idle'}
                  loadingLabel="Removing"
                  aria-label={`Remove blackout ${label}`}
                  onClick={() => remove(exception, label)}
                >
                  Remove
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      <div className="grid gap-field sm:grid-cols-3">
        <Field id="pa-bfrom" type="date" label="From" value={draft.from} onChange={(event) => setDraft({ ...draft, from: event.target.value })} />
        <Field id="pa-bto" type="date" label="To" value={draft.to} min={draft.from || undefined} onChange={(event) => setDraft({ ...draft, to: event.target.value })} />
        <Field id="pa-breason" label="Reason (optional)" value={draft.reason} maxLength={255} onChange={(event) => setDraft({ ...draft, reason: event.target.value })} />
      </div>
      {rangeError && <Notice>{rangeError}</Notice>}
      {error && <Notice>{error}</Notice>}
      {status && !error && !rangeError && <Notice tone="success">{status}</Notice>}
      <p className="text-caption text-content-muted">Whole days in {zone}.</p>
      <Button variant="secondary" state={adding ? 'loading' : 'idle'} loadingLabel="Adding" onClick={add}>Add blackout</Button>
    </div>
  );
}
