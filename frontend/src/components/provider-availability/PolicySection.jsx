import { Button, Field } from '../ui';
import { focusRing } from '../ui/classes';
import { Notice } from './Section';
import { BOOKING_MODES } from './model';

function Check({ id, label, checked, onChange }) {
  return (
    <label htmlFor={id} className="flex min-h-control cursor-pointer items-center gap-inline text-body text-content-primary">
      <input id={id} type="checkbox" checked={checked} onChange={onChange} className={`h-4 w-4 accent-current ${focusRing}`} />
      <span>{label}</span>
    </label>
  );
}

/** The ResourcePolicy fields the approved design shows. Other policy fields are left as they are. */
export default function PolicySection({ form, onChange, errors, saveState, saveMessage, onSave, canSave, dirty, hasPolicy }) {
  const set = (key) => (event) => onChange({ ...form, [key]: event.target.type === 'checkbox' ? event.target.checked : event.target.value });

  return (
    <div className="space-y-field">
      <Field id="pa-mode" as="select" label="Booking mode" value={form.booking_mode} onChange={set('booking_mode')} error={errors.booking_mode}>
        {BOOKING_MODES.map((mode) => <option key={mode.value} value={mode.value}>{mode.label}</option>)}
      </Field>
      <div className="grid gap-field sm:grid-cols-3">
        <Field id="pa-notice" type="number" inputMode="numeric" min="0" step="1" label="Minimum notice (hours)" value={form.min_notice_hours} onChange={set('min_notice_hours')} error={errors.min_notice_hours} />
        <Field id="pa-horizon" type="number" inputMode="numeric" min="1" step="1" label="Book up to (days ahead)" value={form.max_horizon_days} onChange={set('max_horizon_days')} error={errors.max_horizon_days} />
        <Field id="pa-cancel" type="number" inputMode="numeric" min="0" step="1" label="Cancellation window (hours)" value={form.cancellation_window_hours} onChange={set('cancellation_window_hours')} error={errors.cancellation_window_hours} />
      </div>
      <div className="grid gap-inline sm:grid-cols-2">
        <Check id="pa-reschedule" label="Allow rescheduling" checked={form.allow_reschedule} onChange={set('allow_reschedule')} />
        <Check id="pa-require" label="Require a message with each request" checked={form.require_message_for_request} onChange={set('require_message_for_request')} />
      </div>
      {!hasPolicy && (
        <p className="text-caption text-content-muted">These are the standard settings. They apply until you save your own.</p>
      )}
      {saveState === 'error' && saveMessage && <Notice>{saveMessage}</Notice>}
      {saveState === 'saved' && saveMessage && <Notice tone="success">{saveMessage}</Notice>}
      {!canSave && <p className="text-caption text-content-muted">Save your profile first. Booking rules belong to your profile.</p>}
      <div className="flex flex-wrap items-center gap-inline">
        <Button variant="secondary" state={saveState === 'saving' ? 'loading' : 'idle'} disabled={!canSave || !dirty} onClick={onSave}>
          Save booking rules
        </Button>
        {dirty && <span className="text-caption text-content-muted">Unsaved changes</span>}
      </div>
    </div>
  );
}
