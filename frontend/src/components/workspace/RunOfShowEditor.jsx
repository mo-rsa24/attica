import { flushSync } from 'react-dom';
import { ArrowDown, ArrowUp, X } from 'lucide-react';
import { Button, Field } from '../ui';
import { focusRing } from '../ui/classes';
import { KINDS, TITLE_MAX, dayText, newId, nextDay } from './runOfShow';

const ICON_BUTTON = `inline-flex h-control w-control flex-none items-center justify-center rounded-pill border border-line-control bg-surface-card text-content-primary hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-disabled ${focusRing}`;

const focusById = (id) => document.getElementById(id)?.focus();

/** Edits one row of the run of show. Every change stays local until the dialog's Save. */
export default function RunOfShowEditor({
  row, index, count, errors = {}, zone, onChange, onMove, onRemove,
}) {
  const name = row.title.trim() || 'Untitled row';
  const set = (key) => (event) => onChange({ [key]: event.target.value });

  const setStartDate = (event) => {
    const { value } = event.target;
    // A blank end day follows the start day, so a same-day row needs one date typed, not two.
    onChange(row.endDate ? { startDate: value } : { startDate: value, endDate: value });
  };

  const endsBeforeStartSameDay = row.startDate && row.startTime && row.endTime
    && (!row.endDate || row.endDate === row.startDate) && row.endTime <= row.startTime;

  const setTracks = (setlist) => onChange({ setlist });
  const addTrack = () => {
    const track = { id: newId(), title: '' };
    flushSync(() => setTracks([...row.setlist, track]));
    focusById(`ros-track-${track.id}`);
  };
  const moveTrack = (at, step) => {
    const to = at + step;
    if (to < 0 || to >= row.setlist.length) return;
    const next = [...row.setlist];
    [next[at], next[to]] = [next[to], next[at]];
    const moved = next[to];
    flushSync(() => setTracks(next));
    const edge = to === 0 || to === next.length - 1;
    focusById(edge ? `ros-track-${moved.id}` : `ros-track-${moved.id}-${step < 0 ? 'up' : 'down'}`);
  };
  const removeTrack = (at) => {
    const next = row.setlist.filter((_, position) => position !== at);
    flushSync(() => setTracks(next));
    const neighbour = next[Math.min(at, next.length - 1)];
    focusById(neighbour ? `ros-track-${neighbour.id}` : `ros-add-track-${row.id}`);
  };

  const showPerformer = row.kind === 'set' || row.performerLabel.trim();
  const hiddenTracks = row.kind !== 'set' && row.setlist.length;

  return (
    <div className="flex flex-col gap-field">
      <Field
        id={`ros-title-${row.id}`}
        label="Title"
        maxLength={TITLE_MAX}
        value={row.title}
        error={errors.title}
        onChange={set('title')}
      />
      <Field as="select" label="Type" value={row.kind} onChange={set('kind')}>
        {KINDS.map((kind) => <option key={kind.value} value={kind.value}>{kind.label}</option>)}
      </Field>

      <fieldset className="min-w-0">
        <legend className="mb-label block text-label text-content-primary">
          {`When${zone ? `, in ${zone}` : ''}`}
        </legend>
        <div className="grid grid-cols-2 gap-2">
          <Field id={`ros-start-date-${row.id}`} label="Start day" type="date" value={row.startDate} error={errors.times} onChange={setStartDate} style={{ padding: '8px 6px' }} />
          <Field id={`ros-start-${row.id}`} label="Start time" type="time" value={row.startTime} error={errors.start} onChange={set('startTime')} style={{ padding: '8px 6px' }} />
          <Field id={`ros-end-date-${row.id}`} label="End day" type="date" value={row.endDate} onChange={set('endDate')} style={{ padding: '8px 6px' }} />
          <Field id={`ros-end-${row.id}`} label="End time" type="time" value={row.endTime} error={errors.end} onChange={set('endTime')} style={{ padding: '8px 6px' }} />
        </div>
        {endsBeforeStartSameDay && (
          <div className="mt-label flex flex-wrap items-center gap-2 text-caption text-status-waiting-content">
            <span>The end is not after the start on the same day.</span>
            <Button variant="secondary" onClick={() => onChange({ endDate: nextDay(row.startDate) })}>
              {`End on ${dayText(nextDay(row.startDate))}`}
            </Button>
          </div>
        )}
        <p className="mt-label text-caption text-content-muted">
          Leave all four empty if the time is not known yet. Moving this row never changes its time.
        </p>
        {(row.startDate || row.startTime || row.endDate || row.endTime) && (
          <Button
            variant="quiet"
            className="-ml-2 mt-1"
            onClick={() => onChange({ startDate: '', startTime: '', endDate: '', endTime: '' })}
          >
            Clear the time
          </Button>
        )}
      </fieldset>

      {showPerformer && (
        <Field
          label="Performer (optional)"
          hint="A name for your plan only. It is not linked to a request or booking."
          maxLength={TITLE_MAX}
          value={row.performerLabel}
          error={errors.performer}
          onChange={set('performerLabel')}
        />
      )}

      {row.kind === 'set' && (
        <fieldset className="min-w-0">
          <legend className="mb-label block text-label text-content-primary">
            {`Setlist (optional)${row.setlist.length ? `, ${row.setlist.length} ${row.setlist.length === 1 ? 'track' : 'tracks'}` : ''}`}
          </legend>
          {row.setlist.length > 0 && (
            <ol className="flex flex-col gap-2">
              {row.setlist.map((track, at) => (
                <li key={track.id} className="flex items-end gap-1.5">
                  <Field
                    id={`ros-track-${track.id}`}
                    className="min-w-0 flex-1"
                    label={`Track ${at + 1}`}
                    maxLength={TITLE_MAX}
                    value={track.title}
                    error={errors[`track:${track.id}`]}
                    onChange={(event) => {
                      const { value } = event.target;
                      setTracks(row.setlist.map((item) => (item.id === track.id ? { ...item, title: value } : item)));
                    }}
                  />
                  <button id={`ros-track-${track.id}-up`} type="button" className={ICON_BUTTON} disabled={at === 0} aria-label={`Move track ${at + 1} up`} onClick={() => moveTrack(at, -1)}>
                    <ArrowUp aria-hidden="true" size={16} />
                  </button>
                  <button id={`ros-track-${track.id}-down`} type="button" className={ICON_BUTTON} disabled={at === row.setlist.length - 1} aria-label={`Move track ${at + 1} down`} onClick={() => moveTrack(at, 1)}>
                    <ArrowDown aria-hidden="true" size={16} />
                  </button>
                  <button type="button" className={ICON_BUTTON} aria-label={`Remove track ${at + 1}`} onClick={() => removeTrack(at)}>
                    <X aria-hidden="true" size={16} />
                  </button>
                </li>
              ))}
            </ol>
          )}
          <Button id={`ros-add-track-${row.id}`} variant="secondary" className="mt-2" onClick={addTrack}>+ Add track</Button>
        </fieldset>
      )}
      {hiddenTracks > 0 && (
        <p role="status" className="rounded-control bg-status-waiting-surface px-3 py-2 text-caption text-status-waiting-content">
          {`This row has ${hiddenTracks} ${hiddenTracks === 1 ? 'track' : 'tracks'}. Only sets keep a setlist, so ${hiddenTracks === 1 ? 'it is' : 'they are'} left out when you save unless the type is Set again.`}
        </p>
      )}

      <div className="flex flex-wrap gap-2 border-t border-line-subtle pt-3">
        <Button id={`ros-editor-up-${row.id}`} variant="secondary" disabled={index === 0} onClick={() => onMove(-1, `ros-editor-up-${row.id}`)}>
          Move up
        </Button>
        <Button id={`ros-editor-down-${row.id}`} variant="secondary" disabled={index === count - 1} onClick={() => onMove(1, `ros-editor-down-${row.id}`)}>
          Move down
        </Button>
        <Button variant="quiet" className="ml-auto text-status-danger-content" aria-label={`Remove row, ${name}`} onClick={onRemove}>
          Remove row
        </Button>
      </div>
    </div>
  );
}
