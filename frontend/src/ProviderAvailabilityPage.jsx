import React, { useEffect, useRef, useState } from 'react';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import { FaPlus, FaSpinner } from 'react-icons/fa';
import { useAuth } from './AuthContext';

dayjs.extend(utc);
dayjs.extend(timezone);

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DAY_INDICES = { Monday: 0, Tuesday: 1, Wednesday: 2, Thursday: 3, Friday: 4, Saturday: 5, Sunday: 6 };

function deriveResourceType(user) {
  const roles = user?.roles || [];
  if (roles.includes('ARTIST')) return 'artist';
  if (roles.includes('VENUE_MANAGER') || roles.includes('VENUE')) return 'venue';
  if (roles.includes('SERVICE_PROVIDER') || roles.includes('VENDOR')) return 'vendor';
  const t = user?.user_type || '';
  if (t === 'artist') return 'artist';
  if (t === 'venue') return 'venue';
  if (t === 'vendor') return 'vendor';
  return 'artist';
}

const CONTROL_CLASS = 'mt-1 min-h-11 min-w-0 w-full border border-gray-500 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-pink-300';

const BOOKING_MODES = [
  { value: 'approval_required', label: 'You review each request' },
  { value: 'instant', label: 'Confirm automatically' },
  { value: 'hybrid', label: 'Automatic for short, review for long' },
];

function apiHeaders(token) {
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
}

// ---------------------------------------------------------------------------
// Resource profile
// ---------------------------------------------------------------------------
function ResourceSection({ form, setForm, err }) {
  return (
    <section aria-labelledby="h-profile" className="bg-white border border-gray-200 rounded-xl p-4 space-y-2.5">
      <h2 id="h-profile" className="text-[17px] font-bold text-gray-900">Your profile</h2>
      {err && <p role="alert" className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{err}</p>}
      <label className="block text-sm font-medium text-gray-900">
        Display name
        <input
          value={form.display_name}
          onChange={(e) => setForm((p) => ({ ...p, display_name: e.target.value }))}
          placeholder="e.g. DJ Molefe, The Warehouse, Bloom Decor"
          className={CONTROL_CLASS}
        />
      </label>
      <div className="grid grid-cols-2 gap-2.5">
        {['city', 'country'].map((key) => (
          <label key={key} className="block min-w-0 text-sm font-medium text-gray-900">
            {key === 'city' ? 'City' : 'Country'}
            <input
              value={form[key]}
              onChange={(e) => setForm((p) => ({ ...p, [key]: e.target.value }))}
              placeholder={key === 'city' ? 'Johannesburg' : 'ZA'}
              className={CONTROL_CLASS}
            />
          </label>
        ))}
      </div>
      <label className="block text-sm font-medium text-gray-900">
        Timezone
        <select value={form.timezone} onChange={(e) => setForm((p) => ({ ...p, timezone: e.target.value }))} className={CONTROL_CLASS}>
          <option value="Africa/Johannesburg">Africa/Johannesburg (SAST)</option>
          <option value="UTC">UTC</option>
          <option value="Africa/Nairobi">Africa/Nairobi (EAT)</option>
          <option value="Africa/Lagos">Africa/Lagos (WAT)</option>
        </select>
      </label>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Booking rules
// ---------------------------------------------------------------------------
function PolicySection({ form, setForm, err }) {
  return (
    <section aria-labelledby="h-rules" className="bg-white border border-gray-200 rounded-xl p-4 space-y-2.5">
      <h2 id="h-rules" className="text-[17px] font-bold text-gray-900">How you take bookings</h2>
      {err && <p role="alert" className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{err}</p>}
      <label className="block text-sm font-medium text-gray-900">
        Booking mode
        <select value={form.booking_mode} onChange={(e) => setForm((p) => ({ ...p, booking_mode: e.target.value }))} className={CONTROL_CLASS}>
          {BOOKING_MODES.map((mode) => <option key={mode.value} value={mode.value}>{mode.label}</option>)}
        </select>
      </label>
      <div className="grid grid-cols-3 items-end gap-2.5">
        {[
          ['Notice, hours', 'min_notice_hours', 0, 720],
          ['Ahead, days', 'max_horizon_days', 1, 730],
          ['Cancel, hours', 'cancellation_window_hours', 0, 720],
        ].map(([label, key, min, max]) => (
          <label key={key} className="block min-w-0 text-sm font-medium text-gray-900">
            {label}
            <input type="number" min={min} max={max} value={form[key]} onChange={(e) => setForm((p) => ({ ...p, [key]: Number(e.target.value) }))} className={CONTROL_CLASS} />
          </label>
        ))}
      </div>
      {[
        ['Allow rescheduling', 'allow_reschedule'],
        ['Require a message with each request', 'require_message_for_request'],
      ].map(([label, key]) => (
        <label key={key} className="flex items-center gap-2.5 min-h-11 text-sm text-gray-900 cursor-pointer">
          <input type="checkbox" checked={form[key]} onChange={(e) => setForm((p) => ({ ...p, [key]: e.target.checked }))} className="w-[18px] h-[18px] accent-pink-600" />
          {label}
        </label>
      ))}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Weekly availability
// ---------------------------------------------------------------------------
function AvailabilitySection({ resource, rules, setRules, tokens }) {
  const [newRule, setNewRule] = useState({ day: 'Monday', start: '09:00', end: '17:00' });
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [err, setErr] = useState('');
  const [saved, setSaved] = useState(false);

  const activeRules = resource ? rules.filter((rule) => rule.resource === resource.id && rule.is_active) : [];
  const rulesByDay = DAYS.map((_, day) => activeRules.filter((rule) => (
    rule.frequency === 'daily' || (rule.frequency === 'weekly' && rule.weekdays?.includes(day))
  )));

  const addRule = async () => {
    if (!resource) return;
    setErr('');
    setSaved(false);
    const start = newRule.start.slice(0, 5);
    const end = newRule.end.slice(0, 5);
    if (!start || !end || end <= start) {
      setErr('The window must end after it starts.');
      return;
    }
    if (rulesByDay[DAY_INDICES[newRule.day]].some((rule) => (
      start < rule.local_end_time.slice(0, 5) && end > rule.local_start_time.slice(0, 5)
    ))) {
      setErr('This overlaps a window you already have on that day.');
      return;
    }
    setSaving(true);
    try {
      const today = new Date();
      const res = await fetch('/api/scheduling/availability-rules/', {
        method: 'POST',
        headers: apiHeaders(tokens.access),
        body: JSON.stringify({
          resource: resource.id,
          name: `${newRule.day} window`,
          timezone: resource.timezone,
          frequency: 'weekly',
          effective_start_date: `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`,
          weekdays: [DAY_INDICES[newRule.day]],
          local_start_time: newRule.start,
          local_end_time: newRule.end,
          is_active: true,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setErr(d.detail || JSON.stringify(d));
        return;
      }
      const newRuleData = await res.json();
      setRules((prev) => [...prev, newRuleData]);
      setSaved(true);
    } catch {
      setErr('Network error.');
    } finally {
      setSaving(false);
    }
  };

  const deleteRule = async (id) => {
    if (!resource) return;
    setDeleting(id);
    setErr('');
    setSaved(false);
    try {
      const res = await fetch(`/api/scheduling/availability-rules/${id}/`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${tokens.access}` },
      });
      if (!res.ok) {
        setErr('Could not remove this window.');
        return;
      }
      setRules((prev) => prev.filter((r) => r.id !== id));
    } catch {
      setErr('Could not remove this window.');
    } finally {
      setDeleting(null);
    }
  };

  return (
    <section aria-labelledby="h-week" className="bg-white border border-gray-200 rounded-xl p-4 space-y-3" onChange={() => setSaved(false)}>
      <h2 id="h-week" className="text-[17px] font-bold text-gray-900">Weekly availability</h2>
      {!resource && <p className="text-sm text-gray-500">Save your profile first.</p>}

      {err && <p role="alert" className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{err}</p>}

      <div className="grid grid-cols-[repeat(auto-fit,minmax(104px,1fr))] gap-2">
        {DAYS.map((day, index) => (
          <div key={day} className="sm:min-h-[168px] border border-gray-200 rounded-lg bg-gray-50 p-2 flex flex-col gap-1.5">
            <h3 className="text-[13px] font-semibold text-gray-900">
              <span aria-hidden="true">{day.slice(0, 3)}</span>
              <span className="sr-only">{day}</span>
            </h3>
            {rulesByDay[index].length === 0 && <span className="text-xs text-gray-600">Closed</span>}
            {rulesByDay[index].map((rule) => {
              const times = `${rule.local_start_time.slice(0, 5)} to ${rule.local_end_time.slice(0, 5)}`;
              const removeLabel = rule.frequency === 'daily' || new Set(rule.weekdays).size > 1 ? 'Remove all days' : 'Remove';
              return (
                <button
                  key={rule.id}
                  type="button"
                  onClick={() => deleteRule(rule.id)}
                  disabled={deleting !== null}
                  aria-label={`${removeLabel}: ${day}, ${times}`}
                  className="min-h-11 rounded-lg bg-pink-50 text-[#9d174d] px-2 py-1 text-xs font-semibold text-left disabled:opacity-60"
                >
                  {times}
                  <span className="block font-normal">{removeLabel}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-end gap-2.5">
        <div>
          <label htmlFor="weekly-day" className="block text-xs font-medium text-gray-500 mb-1">Day</label>
          <select
            id="weekly-day"
            value={newRule.day}
            onChange={(e) => setNewRule((p) => ({ ...p, day: e.target.value }))}
            className="h-11 min-w-0 w-full border border-gray-500 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pink-300"
          >
            {DAYS.map((d) => <option key={d}>{d}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="weekly-from" className="block text-xs font-medium text-gray-500 mb-1">From</label>
          <input
            id="weekly-from"
            type="time"
            value={newRule.start}
            onChange={(e) => setNewRule((p) => ({ ...p, start: e.target.value }))}
            className="h-11 min-w-0 w-full border border-gray-500 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pink-300"
          />
        </div>
        <div>
          <label htmlFor="weekly-to" className="block text-xs font-medium text-gray-500 mb-1">To</label>
          <input
            id="weekly-to"
            type="time"
            value={newRule.end}
            onChange={(e) => setNewRule((p) => ({ ...p, end: e.target.value }))}
            className="h-11 min-w-0 w-full border border-gray-500 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pink-300"
          />
        </div>
        <button
          type="button"
          onClick={addRule}
          disabled={!resource || saving}
          className="h-11 flex items-center gap-2 border border-gray-500 text-gray-900 font-medium px-4 py-2 rounded-full hover:bg-gray-50 disabled:opacity-60 text-sm"
        >
          {saving ? <FaSpinner className="animate-spin" /> : <FaPlus />}
          Add window
        </button>
      </div>

      {saved && <p role="status" className="text-sm text-green-700">Saved.</p>}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Blackout dates
// ---------------------------------------------------------------------------
function BlackoutSection({ resource, tokens }) {
  const [exceptions, setExceptions] = useState([]);
  const [form, setForm] = useState({ start: '', end: '', reason: '' });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [saved, setSaved] = useState(false);

  const [loadState, setLoadState] = useState('loading');
  const [deleting, setDeleting] = useState(null);

  useEffect(() => {
    if (!resource || !tokens?.access) return;
    let cancelled = false;
    setLoadState('loading');
    setExceptions([]);
    fetch(`/api/scheduling/availability-exceptions/?resource=${resource.id}`, {
      headers: { Authorization: `Bearer ${tokens.access}` },
    })
      .then((r) => {
        if (!r.ok) throw new Error('Could not load blackouts');
        return r.json();
      })
      .then((d) => {
        if (cancelled) return;
        setExceptions(Array.isArray(d) ? d : d.results || []);
        setLoadState('loaded');
      })
      .catch(() => {
        if (!cancelled) setLoadState('failed');
      });
    return () => { cancelled = true; };
  }, [resource, tokens]);

  const add = async () => {
    if (!resource) return;
    setErr('');
    setSaved(false);
    if (!form.start || !form.end || form.end <= form.start) {
      setErr('The end must be after the start.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/scheduling/availability-exceptions/', {
        method: 'POST',
        headers: apiHeaders(tokens.access),
        body: JSON.stringify({
          resource: resource.id,
          exception_type: 'blackout',
          start_at: dayjs.tz(form.start, resource.timezone).toISOString(),
          end_at: dayjs.tz(form.end, resource.timezone).toISOString(),
          reason: form.reason,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setErr(d.detail || JSON.stringify(d));
        return;
      }
      const newException = await res.json();
      setExceptions((prev) => [...prev, newException]);
      setForm({ start: '', end: '', reason: '' });
      setSaved(true);
    } catch {
      setErr('Network error.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id) => {
    if (!resource) return;
    setDeleting(id);
    setErr('');
    setSaved(false);
    try {
      const res = await fetch(`/api/scheduling/availability-exceptions/${id}/`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${tokens.access}` },
      });
      if (!res.ok) {
        setErr('Could not remove this blackout.');
        return;
      }
      setExceptions((prev) => prev.filter((e) => e.id !== id));
    } catch {
      setErr('Could not remove this blackout.');
    } finally {
      setDeleting(null);
    }
  };

  return (
    <section aria-labelledby="h-black" className="bg-white border border-gray-200 rounded-xl p-4 space-y-3" onChange={() => setSaved(false)}>
      <h2 id="h-black" className="text-[17px] font-bold text-gray-900">Blackout dates</h2>
      {!resource && <p className="text-sm text-gray-500">Save your profile first.</p>}

      {loadState === 'failed' && resource && <p role="alert" className="text-sm text-red-800">Could not load your blackout dates.</p>}
      {err && <p role="alert" className="text-sm text-red-800 bg-red-100 rounded-lg px-3 py-2">{err}</p>}

      {resource && exceptions.map((ex) => {
        const start = dayjs(ex.start_at).tz(resource.timezone).format('YYYY-MM-DD HH:mm');
        const end = dayjs(ex.end_at).tz(resource.timezone).format('YYYY-MM-DD HH:mm');
        return (
          <div key={ex.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 pt-2">
            <span className="text-sm font-medium text-gray-900">
              {start} to {end}
              {ex.reason && <>{' '}<span className="text-gray-600 font-normal">{ex.reason}</span></>}
            </span>
            <button
              type="button"
              onClick={() => remove(ex.id)}
              disabled={deleting !== null}
              aria-label={`Remove blackout starting ${start}`}
              className="min-h-11 px-3 rounded-lg text-sm text-[#991b1b] disabled:opacity-60"
            >
              Remove
            </button>
          </div>
        );
      })}
      {resource && loadState === 'loaded' && exceptions.length === 0 && (
        <p className="text-sm text-gray-600">No blackout dates. You are open on every weekly window.</p>
      )}

      <div className="flex flex-wrap items-end gap-2.5">
        <div>
          <label htmlFor="blackout-from" className="block text-xs font-medium text-gray-500 mb-1">From</label>
          <input
            id="blackout-from"
            type="datetime-local"
            value={form.start}
            onChange={(e) => setForm((p) => ({ ...p, start: e.target.value }))}
            className="h-11 min-w-0 w-full border border-gray-500 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pink-300"
          />
        </div>
        <div>
          <label htmlFor="blackout-to" className="block text-xs font-medium text-gray-500 mb-1">To</label>
          <input
            id="blackout-to"
            type="datetime-local"
            value={form.end}
            onChange={(e) => setForm((p) => ({ ...p, end: e.target.value }))}
            className="h-11 min-w-0 w-full border border-gray-500 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pink-300"
          />
        </div>
        <div className="flex-[1_1_200px] min-w-0">
          <label htmlFor="blackout-reason" className="block text-xs font-medium text-gray-500 mb-1">Reason, optional</label>
          <input
            id="blackout-reason"
            value={form.reason}
            onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))}
            className="h-11 min-w-0 w-full border border-gray-500 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pink-300"
          />
        </div>
        <button
          type="button"
          onClick={add}
          disabled={!resource || saving}
          className="h-11 flex items-center gap-2 border border-gray-500 text-gray-900 font-medium px-4 py-2 rounded-full hover:bg-gray-50 disabled:opacity-60 text-sm"
        >
          {saving ? <FaSpinner className="animate-spin" /> : <FaPlus />}
          Add blackout
        </button>
      </div>

      {saved && <p role="status" className="text-sm text-green-700">Saved.</p>}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------
function profileForm(resource, user) {
  return {
    display_name: resource?.display_name || user?.first_name || user?.username || '',
    city: resource?.city || '',
    country: resource?.country || 'ZA',
    timezone: resource?.timezone || 'Africa/Johannesburg',
  };
}

function policyForm(policy) {
  return {
    booking_mode: policy?.booking_mode || 'approval_required',
    min_notice_hours: policy?.min_notice_hours ?? 24,
    max_horizon_days: policy?.max_horizon_days ?? 365,
    cancellation_window_hours: policy?.cancellation_window_hours ?? 24,
    allow_reschedule: policy?.allow_reschedule ?? true,
    require_message_for_request: policy?.require_message_for_request ?? false,
  };
}

export default function ProviderAvailabilityPage() {
  const { tokens, user } = useAuth();
  return <AvailabilityPage key={user?.id ?? 'signed-out'} tokens={tokens} user={user} />;
}

function AvailabilityPage({ tokens, user }) {
  const [resource, setResource] = useState(null);
  const [policy, setPolicy] = useState(null);
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [profile, setProfile] = useState(() => profileForm(null, user));
  const [booking, setBooking] = useState(() => policyForm(null));
  const [saving, setSaving] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [policyError, setPolicyError] = useState('');
  const [message, setMessage] = useState(null);
  const seeded = useRef(false);
  const savingRef = useRef(false);
  const editVersion = useRef(0);

  useEffect(() => {
    if (!tokens?.access || !user?.id) return;
    let cancelled = false;
    const fetchExisting = async () => {
      try {
        const [resRes, ruleRes] = await Promise.all([
          fetch(`/api/scheduling/resources/?owner_id=${user.id}`, { headers: { Authorization: `Bearer ${tokens.access}` } }),
          fetch('/api/scheduling/availability-rules/', { headers: { Authorization: `Bearer ${tokens.access}` } }),
        ]);
        // A failed load must not count as "no profile": saving would then create a second one.
        if (!resRes.ok || !ruleRes.ok) throw new Error('load failed');
        const resData = await resRes.json();
        const myResource = (Array.isArray(resData) ? resData[0] : resData.results?.[0]) || null;
        let myPolicy = null;
        if (myResource) {
          const polRes = await fetch(`/api/scheduling/resource-policies/?resource=${myResource.id}`, {
            headers: { Authorization: `Bearer ${tokens.access}` },
          });
          if (!polRes.ok) throw new Error('load failed');
          const polData = await polRes.json();
          myPolicy = (Array.isArray(polData) ? polData[0] : polData.results?.[0]) || null;
        }
        const ruleData = await ruleRes.json();
        if (cancelled) return;
        if (!seeded.current) {
          setResource(myResource);
          setPolicy(myPolicy);
          setProfile(profileForm(myResource, user));
          setBooking(policyForm(myPolicy));
          seeded.current = true;
        }
        setRules(Array.isArray(ruleData) ? ruleData : ruleData.results || []);
        setLoadFailed(false);
      } catch {
        // Keep the current settings if a refresh fails.
        if (!cancelled && !seeded.current) setLoadFailed(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchExisting();
    return () => { cancelled = true; };
  }, [tokens, user, loadAttempt]);

  const clearMessages = () => {
    editVersion.current += 1;
    setProfileError('');
    setPolicyError('');
    setMessage(null);
  };

  const save = async () => {
    if (savingRef.current) return;
    clearMessages();
    if (!profile.display_name.trim()) {
      setProfileError('Add a display name before saving.');
      return;
    }
    savingRef.current = true;
    setSaving(true);
    const version = editVersion.current;
    let profileSaved = false;
    try {
      const res = await fetch(resource
        ? `/api/scheduling/resources/${resource.id}/`
        : '/api/scheduling/resources/', {
        method: resource ? 'PATCH' : 'POST',
        headers: apiHeaders(tokens.access),
        body: JSON.stringify(resource ? profile : { ...profile, resource_type: deriveResourceType(user) }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.detail || JSON.stringify(d));
      }
      const savedResource = await res.json();
      setResource(savedResource);
      profileSaved = true;
      const polRes = await fetch(policy
        ? `/api/scheduling/resource-policies/${policy.id}/`
        : '/api/scheduling/resource-policies/', {
        method: policy ? 'PATCH' : 'POST',
        headers: apiHeaders(tokens.access),
        body: JSON.stringify(policy ? booking : { resource: savedResource.id, ...booking }),
      });
      if (!polRes.ok) {
        const d = await polRes.json().catch(() => ({}));
        throw new Error(d.detail || JSON.stringify(d));
      }
      setPolicy(await polRes.json());
      const savedReady = Boolean(savedResource.display_name?.trim()
        && rules.some((rule) => rule.resource === savedResource.id && rule.is_active));
      if (version === editVersion.current) {
        setMessage({ type: 'success', text: savedReady
          ? 'Saved. Your dates open at the next scheduled update.'
          : 'Saved. You are not bookable yet.' });
      }
    } catch (error) {
      if (version === editVersion.current) {
        if (profileSaved) {
          setPolicyError(error instanceof TypeError ? 'Network error.' : error.message);
          setMessage({ type: 'error', text: 'Your profile was saved. Booking rules were not saved.' });
        } else {
          setProfileError(error instanceof TypeError ? 'Network error.' : error.message);
        }
      }
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const hasName = Boolean(resource?.display_name?.trim());
  const hasWindow = Boolean(resource && rules.some((rule) => rule.resource === resource.id && rule.is_active));
  const ready = hasName && hasWindow;
  const missing = !hasName && !hasWindow
    ? 'Add a display name and a weekly window.'
    : !hasName ? 'Add a display name.' : 'Add a weekly window.';

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-gray-400 gap-2">
        <FaSpinner className="animate-spin text-2xl" />
        <span>Loading your availability settings…</span>
      </div>
    );
  }

  if (loadFailed) {
    return (
      <div className="min-h-[calc(100dvh-65px)] [.has-phone-tabs_&]:min-h-[calc(100dvh-65px-4rem)] bg-gray-50 flex items-center justify-center px-4">
        <div role="alert" className="text-center space-y-3">
          <h1 className="text-[26px] font-bold text-gray-900">Could not load your availability</h1>
          <p className="text-sm text-gray-700">Nothing was changed. Check your connection and try again.</p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setLoadFailed(false);
              setLoadAttempt((attempt) => attempt + 1);
            }}
            className="min-h-11 px-5 rounded-full bg-[#db2777] text-white font-semibold"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100dvh-65px)] [.has-phone-tabs_&]:min-h-[calc(100dvh-65px-4rem)] bg-gray-50">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-5 flex flex-col gap-4">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[26px] font-bold text-gray-900">Availability</h1>
            <p className="text-sm text-gray-700">Everything organizers need to book you. All times are {resource?.timezone || 'Africa/Johannesburg'}.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span role="status" className={`inline-flex items-center min-h-8 px-3.5 rounded-full font-semibold text-sm ${ready ? 'bg-[#dcfce7] text-[#166534]' : 'bg-[#fef3c7] text-[#92400e]'}`}>
              {ready ? 'Ready for organizers' : 'Not bookable yet'}
            </span>
            <button type="button" onClick={save} disabled={saving} className="min-h-11 px-5 rounded-full bg-[#db2777] text-white font-semibold disabled:opacity-60">
              Save changes
            </button>
          </div>
        </header>
        {message && (
          <p role={message.type === 'success' ? 'status' : 'alert'} className={`text-sm rounded-lg px-3.5 py-2.5 ${message.type === 'success' ? 'bg-[#dcfce7] text-[#166534]' : 'bg-red-50 text-red-800'}`}>
            {message.text}
          </p>
        )}
        {ready ? (
          message?.type !== 'success' && <p className="text-sm">Your dates open at the next scheduled update.</p>
        ) : (
          <p role="alert" className="text-sm bg-[#fef3c7] text-[#92400e] rounded-lg px-3.5 py-2.5">{missing}</p>
        )}
        <div className="flex flex-wrap items-start gap-4">
          <div className="flex-[1_1_320px] min-w-0 flex flex-col gap-4">
            <ResourceSection form={profile} setForm={(update) => { clearMessages(); setProfile(update); }} err={profileError} />
            <PolicySection form={booking} setForm={(update) => { clearMessages(); setBooking(update); }} err={policyError} />
          </div>
          <div className="flex-[999_1_640px] min-w-0 flex flex-col gap-4">
            <AvailabilitySection resource={resource} rules={rules} setRules={setRules} tokens={tokens} />
            <BlackoutSection resource={resource} tokens={tokens} />
          </div>
        </div>
      </div>
    </div>
  );
}
