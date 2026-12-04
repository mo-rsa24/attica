import { Link } from 'react-router-dom';
import { focusRing } from '../ui/classes';
import { FailureNotice, SkeletonLines } from '../ui/StateContent';

const frame = 'mx-auto w-full max-w-[1184px] px-4 py-5 min-[861px]:max-w-none min-[861px]:px-8 min-[861px]:py-7';
const card = 'rounded-card border border-line-subtle bg-surface-card p-card shadow-raised';

export function EventLoading() {
  return (
    <div className={frame}>
      <div aria-busy="true" className={card}>
        <SkeletonLines lines={4} label="Loading the event" />
      </div>
    </div>
  );
}

/** The server answered 404: the event does not exist or was removed. */
export function EventMissing() {
  return (
    <div className={frame}>
      <div className={`${card} flex flex-col items-center gap-2.5 px-5 py-11 text-center`}>
        <h1 className="text-section-title text-content-primary">Event not found</h1>
        <p className="text-content-muted">We could not find this event. It may have been removed, or the link may be wrong.</p>
        <Link
          to="/events"
          className={`mt-1 inline-flex min-h-control items-center justify-center rounded-pill bg-action-primary px-control-x text-label text-content-inverse hover:bg-action-primary-hover ${focusRing}`}
        >
          Browse events
        </Link>
      </div>
    </div>
  );
}

/** Any other failure: the event may exist, so the page offers to ask again. */
export function EventLoadFailed({ message, onRetry }) {
  return (
    <div className={frame}>
      <FailureNotice message={message} onRetry={onRetry} />
    </div>
  );
}
