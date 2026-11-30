import { Button, Field } from '../ui';
import { Notice } from './Section';
import { TIMEZONES } from './model';

/** Display name, city, country and timezone of the provider's marketplace resource. */
export default function ProfileSection({ form, onChange, errors, saveState, saveMessage, onSave, isNew, dirty }) {
  const set = (key) => (event) => onChange({ ...form, [key]: event.target.value });
  const zones = TIMEZONES.some((zone) => zone.value === form.timezone)
    ? TIMEZONES
    : [{ value: form.timezone, label: form.timezone }, ...TIMEZONES];

  return (
    <div className="space-y-field">
      <p className="text-body text-content-body">This is how organizers see you in search results.</p>
      <div className="grid gap-field sm:grid-cols-2">
        <Field id="pa-name" label="Display name" value={form.display_name} onChange={set('display_name')} maxLength={255} required error={errors.display_name} autoComplete="organization" />
        <Field id="pa-city" label="City" value={form.city} onChange={set('city')} maxLength={100} error={errors.city} hint="Organizers can search by city." />
        <Field id="pa-country" label="Country" value={form.country} onChange={set('country')} maxLength={100} error={errors.country} />
        <Field
          id="pa-zone"
          as="select"
          label="Timezone"
          value={form.timezone}
          onChange={set('timezone')}
          error={errors.timezone}
          hint={isNew ? 'Your weekly windows are read in this timezone.' : 'Windows you already added keep the timezone they were added in.'}
        >
          {zones.map((zone) => <option key={zone.value} value={zone.value}>{zone.label}</option>)}
        </Field>
      </div>
      {saveState === 'error' && saveMessage && <Notice>{saveMessage}</Notice>}
      {saveState === 'saved' && saveMessage && <Notice tone="success">{saveMessage}</Notice>}
      <div className="flex flex-wrap items-center gap-inline">
        <Button
          variant="secondary"
          state={saveState === 'saving' ? 'loading' : 'idle'}
          disabled={!dirty && !isNew}
          onClick={onSave}
        >
          {isNew ? 'Create profile' : 'Save profile'}
        </Button>
        {dirty && !isNew && <span className="text-caption text-content-muted">Unsaved changes</span>}
      </div>
    </div>
  );
}
