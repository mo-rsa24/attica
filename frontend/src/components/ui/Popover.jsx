import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { focusRing } from "./classes";
import StateContent from "./StateContent";

const GAP_FROM_TRIGGER = 8;
const GAP_FROM_SCREEN_EDGE = 8;
const FOCUSABLE = 'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** The popover's visible surface, also usable on its own to show a state. */
export function PopoverPanel({
  title,
  titleId,
  state = "idle",
  errorMessage = "This could not be loaded.",
  onRetry,
  onClose,
  skeletonLines = 3,
  panelRef,
  className = "",
  children,
  ...props
}) {
  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-labelledby={titleId}
      aria-busy={state === "loading" || undefined}
      tabIndex={-1}
      className={`design-root w-popover max-w-full rounded-overlay border border-line-subtle bg-surface-card p-card shadow-floating ${className}`}
      {...props}
    >
      <div className="mb-field flex items-center justify-between gap-inline">
        <h2 id={titleId} className="text-card-title text-content-primary">{title}</h2>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={`inline-flex h-control w-control items-center justify-center rounded-pill text-content-muted transition-colors duration-state ease-standard hover:bg-surface-muted ${focusRing}`}
          >
            <X aria-hidden="true" size={18} />
          </button>
        )}
      </div>
      <StateContent state={state} errorMessage={errorMessage} onRetry={onRetry} skeletonLines={skeletonLines}>
        {children}
      </StateContent>
    </div>
  );
}

/**
 * A small panel anchored to its trigger. It stays on screen, closes on Escape or
 * an outside click, keeps keyboard focus inside, and returns focus when it closes.
 * `trigger` is a function that receives the props to spread on the trigger element.
 */
export default function Popover({ trigger, title, ...panelProps }) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState(null);
  const triggerRef = useRef(null);
  const panelRef = useRef(null);
  const titleId = useId();

  const close = useCallback(() => {
    setOpen(false);
    setPosition(null);
    triggerRef.current?.focus();
  }, []);

  const place = useCallback(() => {
    if (!triggerRef.current || !panelRef.current) return;
    const anchor = triggerRef.current.getBoundingClientRect();
    const panel = panelRef.current.getBoundingClientRect();
    const screenWidth = document.documentElement.clientWidth;
    const screenHeight = window.innerHeight;
    const furthestLeft = screenWidth - panel.width - GAP_FROM_SCREEN_EDGE;
    const left = Math.max(GAP_FROM_SCREEN_EDGE, Math.min(anchor.left, furthestLeft));
    const below = anchor.bottom + GAP_FROM_TRIGGER;
    const fitsBelow = below + panel.height <= screenHeight - GAP_FROM_SCREEN_EDGE;
    const top = fitsBelow ? below : Math.max(GAP_FROM_SCREEN_EDGE, anchor.top - panel.height - GAP_FROM_TRIGGER);
    setPosition({ left, top });
  }, []);

  useLayoutEffect(() => {
    if (open) place();
  }, [open, place, panelProps.state]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (panelRef.current?.contains(event.target) || triggerRef.current?.contains(event.target)) return;
      setOpen(false);
      setPosition(null);
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, close, place]);

  const placed = Boolean(position);
  useEffect(() => {
    if (!placed || !panelRef.current) return;
    const panel = panelRef.current;
    const firstField = panel.querySelector("input:not([disabled]), select:not([disabled]), textarea:not([disabled])");
    (firstField ?? panel.querySelector(FOCUSABLE) ?? panel).focus();
  }, [placed]);

  const keepFocusInside = (event) => {
    if (event.key !== "Tab" || !panelRef.current) return;
    const items = [...panelRef.current.querySelectorAll(FOCUSABLE)];
    if (items.length === 0) {
      event.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <>
      {trigger({
        ref: triggerRef,
        onClick: () => (open ? close() : setOpen(true)),
        "aria-haspopup": "dialog",
        "aria-expanded": open,
      })}
      {open &&
        createPortal(
          <PopoverPanel
            {...panelProps}
            title={title}
            titleId={titleId}
            panelRef={panelRef}
            onClose={close}
            onKeyDown={keepFocusInside}
            className="fixed z-50"
            style={{
              left: position?.left ?? 0,
              top: position?.top ?? 0,
              visibility: position ? "visible" : "hidden",
              maxWidth: `calc(100vw - ${GAP_FROM_SCREEN_EDGE * 2}px)`,
            }}
          />,
          document.body,
        )}
    </>
  );
}
