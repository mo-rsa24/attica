import { useState } from 'react';
import { focusRing } from '../ui/classes';
import { Button } from '../ui';
import { PROVIDER_STATUS, STATUS_LOOKS } from './providerStatus';

export function StatusChip({ status, label }) {
  const meta = PROVIDER_STATUS[status];
  const look = STATUS_LOOKS[meta.look];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-pill px-[9px] py-0.5 text-caption font-medium ${look.chip}`}>
      <span aria-hidden="true" className={`h-[7px] w-[7px] flex-none rounded-pill ${look.dot}`} />
      {label || meta.label}
    </span>
  );
}

function initialsOf(name) {
  return name
    .split(/\s+/)
    .map((word) => word.match(/[\p{L}\p{N}]/u)?.[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

/** A real photo, or the provider's initials when there is none or it fails to load. */
function Face({ name, photo }) {
  const [failed, setFailed] = useState(false);
  if (photo && !failed) {
    return (
      <img
        src={photo}
        alt=""
        loading="lazy"
        onError={() => setFailed(true)}
        className="h-10 w-10 flex-none rounded-pill object-cover"
      />
    );
  }
  return (
    <span aria-hidden="true" className="inline-flex h-10 w-10 flex-none items-center justify-center rounded-pill bg-surface-inverse text-caption font-semibold text-content-inverse">
      {initialsOf(name)}
    </span>
  );
}

/**
 * One provider: its name, what it can do next, and where its request stands.
 * `photo` is a URL or null for a provider that shows a face, and left out for one that does not.
 */
export default function ProviderRow({ name, photo, status, statusLabel, detail, note, actions, onOpen, disabled = false }) {
  // Below 521 px, two or more buttons take their own line so the name keeps the full width.
  const stacked = actions.length > 1;
  const Identity = onOpen ? 'button' : 'span';
  return (
    <div data-provider={name} title={disabled ? 'Booked for this time.' : undefined} className={`${disabled ? 'bg-status-neutral-surface text-status-neutral-content grayscale' : ''} grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-1 border-t border-line-subtle py-[7px] ${stacked ? 'max-[520px]:grid-cols-1' : ''}`}>
      <Identity type={onOpen ? "button" : undefined} disabled={onOpen ? disabled : undefined} onClick={disabled ? undefined : onOpen} className={`flex min-w-0 items-center gap-2.5 text-left ${focusRing}`}>
        {photo !== undefined && <Face key={photo || 'none'} name={name} photo={photo} />}
        <span className="min-w-0 font-medium text-content-primary [overflow-wrap:anywhere]">{name}</span>
      </Identity>
      <span className={`flex flex-wrap justify-end gap-1.5 ${stacked ? 'max-[520px]:order-last max-[520px]:justify-start' : ''}`}>
        {actions.map((action) => (
          <Button
            key={action.label}
            variant={action.variant || 'secondary'}
            state={action.busy ? 'loading' : 'idle'}
            loadingLabel="Sending"
            disabled={disabled || action.disabled}
            aria-label={`${action.label}, ${name}`}
            onClick={disabled ? undefined : action.onClick}
          >
            {action.label}
          </Button>
        ))}
      </span>
      <span className="col-span-full flex flex-wrap items-center gap-1.5">
        <StatusChip status={status} label={statusLabel} />
        {detail && <span className="text-caption text-content-muted">{detail}</span>}
      </span>
      {note && <span className="col-span-full text-caption text-content-muted">{note}</span>}
    </div>
  );
}
