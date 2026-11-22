import Button from "./Button";

const LINE_WIDTHS = ["w-full", "w-5/6", "w-2/3", "w-3/4"];

/** Grey lines holding the place of content that is on its way. */
export function SkeletonLines({ lines = 3, label = "Loading" }) {
  return (
    <div role="status" className="space-y-inline">
      <span className="sr-only">{label}</span>
      {Array.from({ length: lines }, (_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className={`h-4 rounded-pill bg-surface-muted motion-safe:animate-pulse ${LINE_WIDTHS[index % LINE_WIDTHS.length]}`}
        />
      ))}
    </div>
  );
}

/** Says what failed and offers the way forward. */
export function FailureNotice({ message, onRetry, retryLabel = "Try again" }) {
  return (
    <div role="alert" className="rounded-control bg-status-danger-surface p-field text-body text-status-danger-content">
      <p>{message}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry} className="mt-inline">
          {retryLabel}
        </Button>
      )}
    </div>
  );
}

/** Shows children, placeholder lines or a failure, according to `state`. */
export default function StateContent({ state, errorMessage, onRetry, skeletonLines, loadingLabel, children }) {
  if (state === "loading") return <SkeletonLines lines={skeletonLines} label={loadingLabel} />;
  if (state === "error") return <FailureNotice message={errorMessage} onRetry={onRetry} />;
  return children;
}
