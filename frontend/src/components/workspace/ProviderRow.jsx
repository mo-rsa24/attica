import { Button } from '../ui';
import { PROVIDER_STATUS, STATUS_LOOKS } from './providerStatus';

export function StatusChip({ status }) {
  const meta = PROVIDER_STATUS[status];
  const look = STATUS_LOOKS[meta.look];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-pill px-[9px] py-0.5 text-caption font-medium ${look.chip}`}>
      <span aria-hidden="true" className={`h-[7px] w-[7px] flex-none rounded-pill ${look.dot}`} />
      {meta.label}
    </span>
  );
}

/** One provider: its name, what it can do next, and where its request stands. */
export default function ProviderRow({ name, status, detail, note, actions }) {
  return (
    <div data-provider={name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-1 border-t border-line-subtle py-[7px]">
      <span className="font-medium text-content-primary [overflow-wrap:anywhere]">{name}</span>
      <span className="flex flex-wrap justify-end gap-1.5">
        {actions.map((action) => (
          <Button
            key={action.label}
            variant={action.variant || 'secondary'}
            state={action.busy ? 'loading' : 'idle'}
            loadingLabel="Sending"
            disabled={action.disabled}
            aria-label={`${action.label}, ${name}`}
            onClick={action.onClick}
          >
            {action.label}
          </Button>
        ))}
      </span>
      <span className="col-span-2 flex flex-wrap items-center gap-1.5">
        <StatusChip status={status} />
        {detail && <span className="text-caption text-content-muted">{detail}</span>}
      </span>
      {note && <span className="col-span-2 text-caption text-content-muted">{note}</span>}
    </div>
  );
}
