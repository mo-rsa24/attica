import StateContent from "./StateContent";

/** A titled surface. `state` is idle, loading or error. */
export default function Card({
  title,
  actions,
  state = "idle",
  errorMessage = "This could not be loaded.",
  onRetry,
  skeletonLines = 3,
  as = "section",
  className = "",
  children,
  ...props
}) {
  const Tag = as;
  return (
    <Tag aria-busy={state === "loading" || undefined} className={`rounded-card border border-line-subtle bg-surface-card p-card shadow-raised ${className}`} {...props}>
      {(title || actions) && (
        <div className="mb-field flex items-start justify-between gap-inline">
          {title && <h3 className="text-card-title text-content-primary">{title}</h3>}
          {actions}
        </div>
      )}
      <StateContent state={state} errorMessage={errorMessage} onRetry={onRetry} skeletonLines={skeletonLines}>
        {children}
      </StateContent>
    </Tag>
  );
}
