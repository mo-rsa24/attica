import { useState } from 'react';
import { Button, Field } from '../ui';
import { focusRing } from '../ui/classes';
import { Notice } from './Section';
import { ApiError, PATHS, apiRequest, describeError } from './api';
import { WEEKDAYS, formatDate, hhmm, isCurrentRule, ruleDays } from './model';

const RULE_LABELS = {
  local_start_time: 'From',
  local_end_time: 'To',
  weekdays: 'Day',
  effective_start_date: 'Start date',
  timezone: 'Timezone',
  frequency: 'Repeats',
};

function ruleNote(rule, today, zone) {
  const notes = [];
  if (!rule.is_active) notes.push('paused');
  else if (rule.effective_end_date && rule.effective_end_date < today) notes.push(`ended ${formatDate(rule.effective_end_date)}`);
  else if (rule.effective_start_date && rule.effective_start_date > today) notes.push(`from ${formatDate(rule.effective_start_date)}`);
  if (rule.effective_end_date && rule.effective_end_date >= today && rule.is_active) notes.push(`until ${formatDate(rule.effective_end_date)}`);
  if (rule.timezone && rule.timezone !== zone) notes.push(rule.timezone);
  return notes.join(', ');
}

/** Weekly windows: AvailabilityRule records, created and removed one at a time. */
export default function WeeklySection({ resource, rules, token, today, onAdded, onRemoved }) {
  const [draft, setDraft] = useState({ day: '0', from: '09:00', to: '17:00' });
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState(() => new Set());
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  if (!resource) {
    return <p className="text-body text-content-body">Create your profile first. Weekly windows belong to your profile.</p>;
  }
  const zone = resource.timezone || 'UTC';

  const add = async () => {
    setStatus('');
    const day = Number(draft.day);
    const from = draft.from;
    const to = draft.to;
    if (!/^\d\d:\d\d$/.test(from) || !/^\d\d:\d\d$/.test(to)) {
      setError('Enter a start and an end time.');
      return;
    }
    if (!(to > from)) {
      setError('The window must end after it starts. For a window past midnight, add one that ends at 23:59 and one that starts at 00:00 the next day.');
      return;
    }
    const clash = rules.find((rule) => isCurrentRule(rule, today) && ruleDays(rule).includes(day)
      && from < hhmm(rule.local_end_time) && to > hhmm(rule.local_start_time));
    if (clash) {
      setError(`This overlaps your ${hhmm(clash.local_start_time)} to ${hhmm(clash.local_end_time)} window on ${WEEKDAYS[day].name}.`);
      return;
    }
    setError('');
    setAdding(true);
    try {
      const created = await apiRequest(PATHS.rules, token, {
        method: 'POST',
        body: {
          resource: resource.id,
          name: `${WEEKDAYS[day].name} ${from} to ${to}`,
          is_active: true,
          timezone: zone,
          frequency: 'weekly',
          weekdays: [day],
          effective_start_date: today,
          local_start_time: from,
          local_end_time: to,
        },
      });
      if (!created || typeof created.id !== 'number') throw new ApiError(200, created, 'The server did not confirm the new window.');
      onAdded(created);
      setStatus(`Added ${WEEKDAYS[day].name} ${from} to ${to}.`);
    } catch (failure) {
      setError(`The window was not added. ${describeError(failure, RULE_LABELS, '')}`.trim());
    } finally {
      setAdding(false);
    }
  };

  const remove = async (rule, label) => {
    setStatus('');
    setError('');
    setRemoving((prev) => new Set(prev).add(rule.id));
    try {
      await apiRequest(`${PATHS.rules}${rule.id}/`, token, { method: 'DELETE' });
      onRemoved(rule.id);
      setStatus(`Removed ${label}.`);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 404) {
        onRemoved(rule.id);
        setStatus(`${label} had already been removed.`);
      } else {
        setError(`${label} was not removed. ${describeError(failure, RULE_LABELS, '')}`.trim());
      }
    } finally {
      setRemoving((prev) => {
        const next = new Set(prev);
        next.delete(rule.id);
        return next;
      });
    }
  };

  const sorted = [...rules].sort((a, b) => hhmm(a.local_start_time).localeCompare(hhmm(b.local_start_time)) || a.id - b.id);

  return (
    <div className="space-y-field">
      <p className="text-body text-content-body">
        Times are in {zone}. An organizer finds you when the time they search for falls inside one of these windows,
        is not on a blackout date, and is not already booked.
      </p>
      <ul className="grid grid-cols-1 gap-inline sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7" aria-label="Your week">
        {WEEKDAYS.map((day) => {
          const windows = sorted.filter((rule) => ruleDays(rule).includes(day.index));
          return (
            <li key={day.index} data-day={day.short} className="min-w-0 rounded-control border border-line-subtle bg-surface-page p-inline">
              <h3 className="mb-label text-label text-content-primary">
                <abbr title={day.name} className="no-underline">{day.short}</abbr>
              </h3>
              {windows.length === 0 && <p className="text-caption text-content-muted">Not open</p>}
              <ul className="space-y-label">
                {windows.map((rule) => {
                  const days = ruleDays(rule);
                  const dayText = days.length === 7 ? 'every day' : days.map((index) => WEEKDAYS[index].name).join(', ');
                  const range = `${hhmm(rule.local_start_time)} to ${hhmm(rule.local_end_time)}`;
                  const label = `${dayText} ${range}`;
                  const note = ruleNote(rule, today, zone);
                  const current = isCurrentRule(rule, today);
                  const busy = removing.has(rule.id);
                  return (
                    <li
                      key={rule.id}
                      data-rule={rule.id}
                      className={`flex items-start justify-between gap-label rounded-control px-inline py-label text-caption ${current ? 'bg-action-primary-subtle text-content-primary' : 'bg-surface-muted text-content-muted'}`}
                    >
                      <span className="min-w-0">
                        <span className="block">{range}</span>
                        {note && <span className="block text-content-muted">{note}</span>}
                        {days.length > 1 && <span className="block text-content-muted">{days.length === 7 ? 'Every day' : `Also ${days.filter((index) => index !== day.index).map((index) => WEEKDAYS[index].short).join(', ')}`}</span>}
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove ${label}`}
                        aria-busy={busy || undefined}
                        disabled={busy}
                        onClick={() => remove(rule, label)}
                        className={`shrink-0 rounded-pill px-label text-content-body hover:bg-surface-card disabled:cursor-wait disabled:opacity-disabled ${focusRing}`}
                      >
                        {busy ? '…' : '✕'}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ul>

      <div className="grid gap-field sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
        <Field id="pa-day" as="select" label="Day" value={draft.day} onChange={(event) => setDraft({ ...draft, day: event.target.value })}>
          {WEEKDAYS.map((day) => <option key={day.index} value={String(day.index)}>{day.name}</option>)}
        </Field>
        <Field id="pa-from" type="time" label="From" value={draft.from} onChange={(event) => setDraft({ ...draft, from: event.target.value })} />
        <Field id="pa-to" type="time" label="To" value={draft.to} onChange={(event) => setDraft({ ...draft, to: event.target.value })} />
        <Button variant="secondary" state={adding ? 'loading' : 'idle'} loadingLabel="Adding" onClick={add}>Add window</Button>
      </div>
      {error && <Notice>{error}</Notice>}
      {status && !error && <Notice tone="success">{status}</Notice>}
    </div>
  );
}
