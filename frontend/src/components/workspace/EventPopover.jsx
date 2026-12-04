import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Button, Field, PopoverPanel } from '../ui';
import { pad } from './weekDates';

const FOCUSABLE = 'button:not([disabled]), input:not([disabled])';

function checkValues({ name, start, end, guests }) {
  if (!name.trim()) return 'Give your event a name.';
  if (!(end > start)) return 'The event must end after it starts.';
  if (guests !== '' && !(Number(guests) >= 1)) return 'Enter 1 guest or more.';
  return '';
}

/** The four questions that turn a clicked slot into a saved draft. */
export default function EventPopover({ dayLabel, hour, style, onClose, onSave }) {
  const titleId = useId();
  const panelRef = useRef(null);
  const [name, setName] = useState('');
  const [start, setStart] = useState(`${pad(hour)}:00`);
  const [end, setEnd] = useState(hour >= 23 ? '23:59' : `${pad(hour + 1)}:00`);
  const [guests, setGuests] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(null);
  const savePending = useRef(false);
  const restoreFocus = useRef(null);
  useLayoutEffect(() => {
    if (saving || !restoreFocus.current) return;
    const target = restoreFocus.current;
    restoreFocus.current = null;
    if (!panelRef.current?.contains(document.activeElement) && target.isConnected) target.focus();
  }, [saving]);

  // Measure the content again after errors and keyboard/viewport changes.
  useLayoutEffect(() => {
    const panel = panelRef.current;
    const viewport = window.visualViewport;
    const place = () => {
      const phone = window.matchMedia('(max-width: 860px)').matches;
      const bounds = panel.offsetParent?.getBoundingClientRect();
      const viewTop = viewport?.offsetTop || 0;
      const viewBottom = viewTop + (viewport?.height || window.innerHeight);
      const top = phone ? viewTop : Math.max(viewTop, bounds?.top || 0);
      const bottom = phone ? viewBottom : Math.min(viewBottom, bounds?.bottom || viewBottom);
      panel.style.maxHeight = `${Math.max(0, bottom - top - 16)}px`;
      panel.style.setProperty('--event-popover-height', `${panel.getBoundingClientRect().height}px`);
      if (phone) {
        panel.style.bottom = `${Math.max(0, window.innerHeight - viewBottom) + 8}px`;
      } else {
        panel.style.top = style.top;
        const rect = panel.getBoundingClientRect();
        const delta = Math.max(top + 8 - rect.top, Math.min(0, bottom - 8 - rect.bottom));
        panel.style.top = `${panel.offsetTop + delta}px`;
      }
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(panel);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    viewport?.addEventListener('resize', place);
    viewport?.addEventListener('scroll', place);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      viewport?.removeEventListener('resize', place);
      viewport?.removeEventListener('scroll', place);
    };
  }, [style.top, error]);

  const edit = (setter) => (event) => {
    setter(event.target.value);
    setError('');
  };

  const save = async (openPanel) => {
    if (savePending.current) return;
    const problem = checkValues({ name, start, end, guests });
    if (problem) {
      setError(problem);
      return;
    }
    restoreFocus.current = panelRef.current?.contains(document.activeElement) ? document.activeElement : null;
    savePending.current = true;
    setSaving(openPanel ? 'continue' : 'later');
    let failure;
    try {
      failure = await onSave({ name: name.trim(), start, end, guests }, openPanel);
    } catch {
      failure = 'This event could not be saved. Try again.';
    }
    if (failure) {
      savePending.current = false;
      setError(failure);
      setSaving(null);
    }
  };

  // A save already sent will create the draft, so the popover stays until it answers.
  const closeIfIdle = () => {
    if (!saving) onClose();
  };

  const onKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      closeIfIdle();
    } else if (event.key === 'Enter' && event.target.tagName === 'INPUT') {
      event.preventDefault();
      save(true);
    } else if (event.key === 'Tab') {
      const stops = [...panelRef.current.querySelectorAll(FOCUSABLE)];
      const first = stops[0];
      const last = stops[stops.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  };

  return (
    <PopoverPanel
      panelRef={panelRef}
      title={`New event, ${dayLabel}`}
      titleId={titleId}
      onClose={closeIfIdle}
      onKeyDown={onKeyDown}
      style={style}
      className="absolute z-20 overflow-auto overscroll-contain max-[860px]:fixed max-[860px]:!left-0 max-[860px]:!top-auto max-[860px]:bottom-0 max-[860px]:z-[60] max-[860px]:max-h-[88vh] max-[860px]:w-full max-[860px]:overflow-auto max-[860px]:rounded-b-none"
    >
      <div className="flex flex-col gap-field">
        <Field label="Event name" type="text" maxLength={70} autoFocus placeholder="e.g., Afrobeat Summer Fest" value={name} onChange={edit(setName)} />
        <div className="grid grid-cols-2 gap-field">
          <Field label="Starts" type="time" value={start} onChange={edit(setStart)} />
          <Field label="Ends" type="time" value={end} onChange={edit(setEnd)} />
        </div>
        <Field label="Expected guests" type="number" min="1" placeholder="e.g., 200" value={guests} onChange={edit(setGuests)} />
        {error && <p role="alert" className="text-caption text-status-danger-content">{error}</p>}
        <div className="flex flex-wrap justify-end gap-inline">
          <Button variant="quiet" state={saving === 'later' ? 'loading' : 'idle'} disabled={saving === 'continue'} onClick={() => save(false)}>
            Save for later
          </Button>
          <Button state={saving === 'continue' ? 'loading' : 'idle'} disabled={saving === 'later'} onClick={() => save(true)}>
            Continue
          </Button>
        </div>
      </div>
    </PopoverPanel>
  );
}
