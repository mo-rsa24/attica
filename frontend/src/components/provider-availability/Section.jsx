import { focusRing } from '../ui/classes';

const MARKS = {
  done: { text: '✓', label: 'Done', look: 'bg-status-success-surface text-status-success-content' },
  need: { text: '!', label: 'Needed', look: 'bg-status-waiting-surface text-status-waiting-content' },
  idle: { text: '', label: '', look: 'bg-surface-muted text-content-muted' },
};

/**
 * One part of the Availability page. Its header opens and closes it; a closed part
 * stays mounted so nothing typed into it is lost.
 */
export default function Section({ id, title, summary, mark = 'idle', open, onToggle, children }) {
  const titleId = `pa-${id}-title`;
  const bodyId = `pa-${id}-body`;
  const shown = MARKS[mark] || MARKS.idle;
  return (
    <section aria-labelledby={titleId} data-section={id} className="rounded-card border border-line-subtle bg-surface-card shadow-raised">
      <h2 className="text-card-title">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={onToggle}
          className={`flex w-full min-h-control items-center gap-inline rounded-card p-card text-left ${focusRing}`}
        >
          <span aria-hidden="true" className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-pill text-caption ${shown.look}`}>
            {shown.text}
          </span>
          {shown.label && <span className="sr-only">{shown.label}: </span>}
          <span id={titleId} className="shrink-0 text-content-primary">{title}</span>
          <span className="ml-auto min-w-0 truncate text-right text-caption text-content-muted">{summary}</span>
          <span aria-hidden="true" className={`shrink-0 text-content-muted transition-transform duration-state ${open ? 'rotate-180' : ''}`}>▾</span>
        </button>
      </h2>
      <div id={bodyId} hidden={!open} className="border-t border-line-subtle p-card">
        {children}
      </div>
    </section>
  );
}

export function Notice({ tone = 'danger', children, live = true }) {
  const looks = {
    danger: 'bg-status-danger-surface text-status-danger-content',
    waiting: 'bg-status-waiting-surface text-status-waiting-content',
    success: 'bg-status-success-surface text-status-success-content',
    neutral: 'bg-status-neutral-surface text-status-neutral-content',
  };
  const role = !live ? undefined : tone === 'danger' ? 'alert' : 'status';
  return (
    <p role={role} className={`rounded-control px-control-x py-control-y text-body ${looks[tone]}`}>
      {children}
    </p>
  );
}
