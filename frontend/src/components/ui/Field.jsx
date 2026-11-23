import { useId } from "react";
import { focusRing } from "./classes";

/**
 * A label, one control, and its hint or error, wired together so a screen
 * reader announces them and clicking the label focuses the control.
 * `as` is input, textarea or select. `state` is idle, loading or error.
 */
export default function Field({
  label,
  hint,
  error,
  state = "idle",
  loadingLabel = "Loading",
  as = "input",
  id,
  className = "",
  disabled = false,
  children,
  ...props
}) {
  const Control = as;
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const hintId = `${fieldId}-hint`;
  const messageId = `${fieldId}-message`;
  const loading = state === "loading";
  const failed = state === "error" || Boolean(error);
  const message = failed ? error || "Check this value." : loading ? loadingLabel : null;
  const describedBy = [hint && hintId, message && messageId].filter(Boolean).join(" ") || undefined;

  const edge = failed ? "border-action-danger" : "border-line-control";
  const fill = loading ? "bg-surface-muted motion-safe:animate-pulse" : "bg-surface-card";

  return (
    <div className={className}>
      <label htmlFor={fieldId} className="mb-label block text-label text-content-primary">
        {label}
      </label>
      <Control
        id={fieldId}
        disabled={disabled || loading}
        aria-invalid={failed || undefined}
        aria-busy={loading || undefined}
        aria-describedby={describedBy}
        className={`block min-h-control w-full rounded-control border px-control-x py-control-y text-body text-content-primary transition-colors duration-state ease-standard placeholder:text-content-muted disabled:cursor-not-allowed ${focusRing} ${edge} ${fill}`}
        {...props}
      >
        {children}
      </Control>
      {hint && (
        <p id={hintId} className="mt-label text-caption text-content-muted">
          {hint}
        </p>
      )}
      {message && (
        <p
          id={messageId}
          role={failed ? "alert" : "status"}
          className={`mt-label text-caption ${failed ? "text-status-danger-content" : "text-content-muted"}`}
        >
          {message}
        </p>
      )}
    </div>
  );
}
