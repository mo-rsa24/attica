import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { Button } from './components/ui';
import { FailureNotice, SkeletonLines } from './components/ui/StateContent';
import { ApiError, PATHS, apiRequest, describeError, listAll } from './components/provider-availability/api';
import {
  BOOKING_MODES,
  POLICY_DEFAULTS,
  dateInZone,
  policyToForm,
  readiness,
  resourceToForm,
  resourceTypeFor,
} from './components/provider-availability/model';
import Section, { Notice } from './components/provider-availability/Section';
import ProfileSection from './components/provider-availability/ProfileSection';
import PolicySection from './components/provider-availability/PolicySection';
import WeeklySection from './components/provider-availability/WeeklySection';
import BlackoutSection from './components/provider-availability/BlackoutSection';

/*
 * Availability, one page: profile (MarketplaceResource), booking rules (ResourcePolicy),
 * weekly windows (AvailabilityRule) and blackout dates (AvailabilityException).
 * Profile and booking rules save on their own buttons or on the page's final button.
 * Windows and blackouts save the moment they are added or removed.
 */

const PROFILE_LABELS = { display_name: 'Display name', city: 'City', country: 'Country', timezone: 'Timezone', resource_type: 'Profile type' };
const POLICY_LABELS = {
  booking_mode: 'Booking mode',
  min_notice_hours: 'Minimum notice',
  max_horizon_days: 'Book up to',
  cancellation_window_hours: 'Cancellation window',
  allow_reschedule: 'Allow rescheduling',
  require_message_for_request: 'Require a message',
};
const DASHBOARD = '/provider-dashboard';

const trimProfile = (form) => ({
  display_name: form.display_name.trim(),
  city: form.city.trim(),
  country: form.country.trim(),
  timezone: form.timezone,
});

function validateProfile(form) {
  const errors = {};
  if (!form.display_name.trim()) errors.display_name = 'Add the name organizers will see.';
  return errors;
}

function validatePolicy(form) {
  const errors = {};
  const whole = (value) => /^\d+$/.test(String(value).trim());
  if (!whole(form.min_notice_hours)) errors.min_notice_hours = 'Enter whole hours, 0 or more.';
  if (!whole(form.max_horizon_days) || Number(form.max_horizon_days) < 1) errors.max_horizon_days = 'Enter whole days, 1 or more.';
  if (!whole(form.cancellation_window_hours)) errors.cancellation_window_hours = 'Enter whole hours, 0 or more.';
  return errors;
}

const policyPayload = (form) => ({
  booking_mode: form.booking_mode,
  min_notice_hours: Number(form.min_notice_hours),
  max_horizon_days: Number(form.max_horizon_days),
  cancellation_window_hours: Number(form.cancellation_window_hours),
  allow_reschedule: form.allow_reschedule,
  require_message_for_request: form.require_message_for_request,
});

const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Serializer field errors that belong next to a field, keyed as the form keys them. */
function fieldErrors(error, keys) {
  if (!(error instanceof ApiError) || !error.data || typeof error.data !== 'object') return {};
  return Object.fromEntries(
    Object.entries(error.data)
      .filter(([key]) => keys.includes(key))
      .map(([key, value]) => [key, Array.isArray(value) ? value.join(' ') : String(value)]),
  );
}

export default function ProviderAvailabilityPage() {
  const { tokens, user, currentRole } = useAuth();
  const navigate = useNavigate();
  const token = tokens?.access;
  const userId = user?.id;

  const [load, setLoad] = useState({ state: 'loading', message: '' });
  const [resource, setResource] = useState(null);
  const [policy, setPolicy] = useState(null);
  const [rules, setRules] = useState([]);
  const [blackouts, setBlackouts] = useState([]);
  const [profileForm, setProfileForm] = useState(() => resourceToForm(null));
  const [policyForm, setPolicyForm] = useState(() => policyToForm(null));
  const [profileSave, setProfileSave] = useState({ state: 'idle', message: '', errors: {} });
  const [policySave, setPolicySave] = useState({ state: 'idle', message: '', errors: {} });
  const [finish, setFinish] = useState({ state: 'idle', message: '' });
  const [open, setOpen] = useState('');
  const loadRun = useRef(0);

  const resourceType = resourceTypeFor(user, currentRole);

  const loadAll = useCallback(async () => {
    if (!token || !userId) return;
    const run = ++loadRun.current;
    setLoad({ state: 'loading', message: '' });
    try {
      const owned = await listAll(`${PATHS.resources}?owner_id=${encodeURIComponent(userId)}`, token);
      const mine = owned.find((item) => item.resource_type === resourceType) || owned[0] || null;
      let ownPolicy = null;
      let ownRules = [];
      let ownExceptions = [];
      if (mine) {
        const [policies, allRules, allExceptions] = await Promise.all([
          listAll(PATHS.policies, token),
          listAll(PATHS.rules, token),
          listAll(PATHS.exceptions, token),
        ]);
        ownPolicy = policies.find((item) => item.resource === mine.id) || null;
        ownRules = allRules.filter((item) => item.resource === mine.id);
        ownExceptions = allExceptions.filter((item) => item.resource === mine.id && item.exception_type === 'blackout');
      }
      if (run !== loadRun.current) return;
      setResource(mine);
      setPolicy(ownPolicy);
      setRules(ownRules);
      setBlackouts(ownExceptions);
      setProfileForm(resourceToForm(mine));
      setPolicyForm(policyToForm(ownPolicy));
      setProfileSave({ state: 'idle', message: '', errors: {} });
      setPolicySave({ state: 'idle', message: '', errors: {} });
      setOpen(!mine || !mine.display_name?.trim() ? 'profile' : 'week');
      setLoad({ state: 'ready', message: '' });
    } catch (failure) {
      if (run !== loadRun.current) return;
      setLoad({ state: 'error', message: `Your availability could not be loaded. ${describeError(failure, {}, '')}`.trim() });
    }
  }, [token, userId, resourceType]);

  useEffect(() => { loadAll(); }, [loadAll]);

  const zone = resource?.timezone || profileForm.timezone || 'UTC';
  const today = dateInZone(Date.now(), zone);
  const ready = useMemo(() => readiness(resource, rules, today), [resource, rules, today]);

  const profileDirty = !resource || !sameJson(trimProfile(profileForm), trimProfile(resourceToForm(resource)));
  const policyDirty = !sameJson(policyPayload(policyForm), policyPayload(policyToForm(policy || POLICY_DEFAULTS)));
  const unsaved = load.state === 'ready'
    && Boolean((resource && profileDirty) || (!resource && profileForm.display_name.trim()) || (resource && policyDirty));

  useEffect(() => {
    if (!unsaved) return undefined;
    const warn = (event) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);

  /** Creates or updates the profile. Returns the saved resource, or null when it failed. */
  const saveProfile = async () => {
    const errors = validateProfile(profileForm);
    if (Object.keys(errors).length) {
      setProfileSave({ state: 'error', message: 'Your profile was not saved. Check the highlighted fields.', errors });
      setOpen('profile');
      return null;
    }
    setProfileSave({ state: 'saving', message: '', errors: {} });
    const isNew = !resource;
    try {
      const saved = await apiRequest(isNew ? PATHS.resources : `${PATHS.resources}${resource.id}/`, token, {
        method: isNew ? 'POST' : 'PATCH',
        body: isNew ? { ...trimProfile(profileForm), resource_type: resourceType } : trimProfile(profileForm),
      });
      if (!saved || typeof saved.id !== 'number') throw new ApiError(200, saved, 'The server did not confirm your profile.');
      setResource(saved);
      setProfileForm(resourceToForm(saved));
      setProfileSave({ state: 'saved', message: isNew ? 'Profile created. Now add your weekly windows.' : 'Profile saved.', errors: {} });
      if (isNew) setOpen('week');
      return saved;
    } catch (failure) {
      setProfileSave({
        state: 'error',
        message: `Your profile was not saved. ${describeError(failure, PROFILE_LABELS, '')}`.trim(),
        errors: fieldErrors(failure, Object.keys(PROFILE_LABELS)),
      });
      setOpen('profile');
      return null;
    }
  };

  /** Creates or updates the booking rules for a saved profile. Returns true when saved. */
  const savePolicy = async (forResource = resource) => {
    if (!forResource) return false;
    const errors = validatePolicy(policyForm);
    if (Object.keys(errors).length) {
      setPolicySave({ state: 'error', message: 'Your booking rules were not saved. Check the highlighted fields.', errors });
      setOpen('policy');
      return false;
    }
    setPolicySave({ state: 'saving', message: '', errors: {} });
    try {
      const saved = await apiRequest(policy ? `${PATHS.policies}${policy.id}/` : PATHS.policies, token, {
        method: policy ? 'PATCH' : 'POST',
        body: policy ? policyPayload(policyForm) : { resource: forResource.id, ...policyPayload(policyForm) },
      });
      if (!saved || typeof saved.id !== 'number') throw new ApiError(200, saved, 'The server did not confirm your booking rules.');
      setPolicy(saved);
      setPolicyForm(policyToForm(saved));
      setPolicySave({ state: 'saved', message: 'Booking rules saved.', errors: {} });
      return true;
    } catch (failure) {
      setPolicySave({
        state: 'error',
        message: `Your booking rules were not saved. ${describeError(failure, POLICY_LABELS, '')}`.trim(),
        errors: fieldErrors(failure, Object.keys(POLICY_LABELS)),
      });
      setOpen('policy');
      return false;
    }
  };

  const finishUp = async () => {
    setFinish({ state: 'saving', message: '' });
    let current = resource;
    if (!current || profileDirty) {
      current = await saveProfile();
      if (!current) { setFinish({ state: 'idle', message: '' }); return; }
    }
    if (policyDirty && !(await savePolicy(current))) { setFinish({ state: 'idle', message: '' }); return; }
    const after = readiness(current, rules, dateInZone(Date.now(), current.timezone || 'UTC'));
    if (after.findable) {
      navigate(DASHBOARD);
      return;
    }
    setFinish({ state: 'saved', message: 'Saved. You are not bookable until you add a weekly window.' });
    setOpen('week');
  };

  const toggle = (id) => () => setOpen((now) => (now === id ? '' : id));

  if (!token || !userId || load.state === 'loading') {
    return (
      <main className="mx-auto w-full max-w-[1040px] px-page py-section">
        <h1 className="mb-field text-page-title text-content-primary">Availability</h1>
        <SkeletonLines lines={6} label="Loading your availability" />
      </main>
    );
  }

  if (load.state === 'error') {
    return (
      <main className="mx-auto w-full max-w-[1040px] px-page py-section">
        <h1 className="mb-field text-page-title text-content-primary">Availability</h1>
        <FailureNotice message={load.message} onRetry={loadAll} />
      </main>
    );
  }

  const modeLabel = BOOKING_MODES.find((mode) => mode.value === (policy || POLICY_DEFAULTS).booking_mode)?.short || 'Approval required';
  const savedNotice = (policy || POLICY_DEFAULTS).min_notice_hours;
  const windowCount = ready.currentRules.length;
  const profileSummary = ready.hasName
    ? `${resource.display_name}, ${resource.city || 'city not set'}${profileDirty ? ' (unsaved changes)' : ''}`
    : 'Needed';
  const weekSummary = !resource
    ? 'Needs a profile'
    : windowCount
      ? `${windowCount} weekly ${windowCount === 1 ? 'window' : 'windows'}`
      : 'Needed';
  const readyLine = !resource || !ready.hasName
    ? 'Add a display name and at least one weekly window so organizers can find you.'
    : !ready.active
      ? 'Your profile is switched off, so organizers cannot find you.'
      : 'Add at least one weekly window so organizers can find you.';

  return (
    <main className="mx-auto w-full max-w-[1040px] px-page py-section">
      <header className="mb-field flex flex-wrap items-start justify-between gap-field">
        <div className="min-w-0">
          <h1 className="text-page-title text-content-primary">Availability</h1>
          <p className="text-body text-content-body">Everything organizers need to book you, on one page.</p>
        </div>
        <p
          role="status"
          data-readiness={ready.findable ? 'findable' : 'not-bookable'}
          className={`inline-flex items-center gap-inline rounded-pill px-control-x py-label text-label ${ready.findable ? 'bg-status-success-surface text-status-success-content' : 'bg-status-waiting-surface text-status-waiting-content'}`}
        >
          <span aria-hidden="true" className={`h-2 w-2 rounded-pill ${ready.findable ? 'bg-status-success-mark' : 'bg-status-waiting-mark'}`} />
          {ready.findable ? 'Organizers can find you' : 'Not bookable yet'}
        </p>
      </header>

      {!ready.findable && <div className="mb-field"><Notice tone="waiting" live={false}>{readyLine}</Notice></div>}

      <div className="space-y-inline">
        <Section id="profile" title="Your profile" summary={profileSummary} mark={ready.hasName ? 'done' : 'need'} open={open === 'profile'} onToggle={toggle('profile')}>
          <ProfileSection
            form={profileForm}
            onChange={(next) => { setProfileForm(next); if (profileSave.state !== 'saving') setProfileSave({ state: 'idle', message: '', errors: {} }); }}
            errors={profileSave.errors}
            saveState={profileSave.state}
            saveMessage={profileSave.message}
            onSave={saveProfile}
            isNew={!resource}
            dirty={profileDirty}
          />
        </Section>
        <Section
          id="policy"
          title="How you take bookings"
          summary={`${modeLabel}, ${savedNotice} hours' notice${resource && policyDirty ? ' (unsaved changes)' : ''}`}
          mark="done"
          open={open === 'policy'}
          onToggle={toggle('policy')}
        >
          <PolicySection
            form={policyForm}
            onChange={(next) => { setPolicyForm(next); if (policySave.state !== 'saving') setPolicySave({ state: 'idle', message: '', errors: {} }); }}
            errors={policySave.errors}
            saveState={policySave.state}
            saveMessage={policySave.message}
            onSave={() => savePolicy()}
            canSave={Boolean(resource)}
            dirty={policyDirty}
            hasPolicy={Boolean(policy)}
          />
        </Section>
        <Section id="week" title="Weekly availability" summary={weekSummary} mark={windowCount ? 'done' : 'need'} open={open === 'week'} onToggle={toggle('week')}>
          <WeeklySection
            resource={resource}
            rules={rules}
            token={token}
            today={today}
            onAdded={(rule) => setRules((prev) => [...prev, rule])}
            onRemoved={(id) => setRules((prev) => prev.filter((rule) => rule.id !== id))}
          />
        </Section>
        <Section
          id="blackout"
          title="Blackout dates"
          summary={blackouts.length ? `${blackouts.length} blocked` : 'None'}
          mark="done"
          open={open === 'blackout'}
          onToggle={toggle('blackout')}
        >
          <BlackoutSection
            resource={resource}
            blackouts={blackouts}
            token={token}
            onAdded={(exception) => setBlackouts((prev) => [...prev, exception])}
            onRemoved={(id) => setBlackouts((prev) => prev.filter((exception) => exception.id !== id))}
          />
        </Section>
      </div>

      <div className="mt-field flex flex-col items-stretch gap-inline sm:flex-row sm:items-center sm:justify-end">
        {finish.state === 'saved' && finish.message && (
          <div className="sm:mr-auto">
            <Notice tone="waiting">
              {finish.message} <Link to={DASHBOARD} className="underline">Go to my work anyway</Link>
            </Notice>
          </div>
        )}
        <Button
          state={finish.state === 'saving' ? 'loading' : 'idle'}
          disabled={!profileForm.display_name.trim()}
          onClick={finishUp}
        >
          Save and go to my work
        </Button>
      </div>
    </main>
  );
}
