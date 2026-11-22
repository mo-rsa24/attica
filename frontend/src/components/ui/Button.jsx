import { focusRing } from "./classes";

const VARIANTS = {
  primary: "bg-action-primary text-content-inverse hover:bg-action-primary-hover",
  secondary: "border border-line-control bg-surface-card text-content-primary hover:bg-surface-muted",
  quiet: "bg-transparent text-content-body hover:bg-surface-muted",
};

const FAILED = "bg-action-danger text-content-inverse hover:bg-action-danger-hover";

/**
 * The one button. `state` is idle, loading or error. Loading always shows words
 * beside the spinner and ignores clicks, and error turns the button into a retry.
 */
export default function Button({
  variant = "primary",
  state = "idle",
  loadingLabel = "Saving",
  errorLabel = "Try again",
  children,
  className = "",
  type = "button",
  disabled = false,
  onClick,
  ...props
}) {
  const loading = state === "loading";
  const failed = state === "error";
  const look = failed ? FAILED : VARIANTS[variant];

  return (
    <button
      type={type}
      disabled={disabled}
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      onClick={loading ? (event) => event.preventDefault() : onClick}
      className={`inline-flex min-h-control items-center justify-center gap-inline rounded-pill px-control-x py-control-y text-label transition-colors duration-state ease-standard disabled:cursor-not-allowed disabled:opacity-disabled ${loading ? "cursor-wait" : ""} ${focusRing} ${look} ${className}`}
      {...props}
    >
      {loading && (
        <span aria-hidden="true" className="h-4 w-4 rounded-pill border-2 border-current border-r-transparent motion-safe:animate-spin" />
      )}
      {loading ? loadingLabel : failed ? errorLabel : children}
    </button>
  );
}
