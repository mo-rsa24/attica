/*
 * Pure helpers for the Availability page: weekdays, time zones, and the readiness rule.
 * Weekday numbers follow Python's date.weekday(), which the backend's
 * _iter_rule_dates uses: Monday is 0 and Sunday is 6.
 */

export const WEEKDAYS = [
  { index: 0, short: 'Mon', name: 'Monday' },
  { index: 1, short: 'Tue', name: 'Tuesday' },
  { index: 2, short: 'Wed', name: 'Wednesday' },
  { index: 3, short: 'Thu', name: 'Thursday' },
  { index: 4, short: 'Fri', name: 'Friday' },
  { index: 5, short: 'Sat', name: 'Saturday' },
  { index: 6, short: 'Sun', name: 'Sunday' },
];

export const TIMEZONES = [
  { value: 'Africa/Johannesburg', label: 'Africa/Johannesburg (SAST)' },
  { value: 'UTC', label: 'UTC' },
  { value: 'Africa/Nairobi', label: 'Africa/Nairobi (EAT)' },
  { value: 'Africa/Lagos', label: 'Africa/Lagos (WAT)' },
];

export const BOOKING_MODES = [
  { value: 'approval_required', short: 'Approval required', label: 'Approval required: you review each request' },
  { value: 'instant', short: 'Instant', label: 'Instant: bookings confirm automatically' },
  { value: 'hybrid', short: 'Hybrid', label: 'Hybrid: instant for short, approval for long bookings' },
];

// ResourcePolicy's model defaults, used until the provider saves a policy of their own.
export const POLICY_DEFAULTS = {
  booking_mode: 'approval_required',
  min_notice_hours: 24,
  max_horizon_days: 365,
  cancellation_window_hours: 24,
  allow_reschedule: true,
  require_message_for_request: false,
};

export function isValidTimeZone(zone) {
  if (!zone) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

const safeZone = (zone) => (isValidTimeZone(zone) ? zone : 'UTC');

function zoneParts(ms, zone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: safeZone(zone), hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(new Date(ms));
  return Object.fromEntries(parts.map((part) => [part.type, part.value]));
}

function zoneOffsetMs(ms, zone) {
  const p = zoneParts(ms, zone);
  const asUtc = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute), Number(p.second));
  return asUtc - Math.floor(ms / 1000) * 1000;
}

/** The calendar date, YYYY-MM-DD, at this moment in a zone. */
export function dateInZone(ms, zone) {
  const p = zoneParts(ms, zone);
  return `${p.year}-${p.month}-${p.day}`;
}

function timeInZone(ms, zone) {
  const p = zoneParts(ms, zone);
  return `${p.hour}:${p.minute}`;
}

export function addDays(isoDate, days) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** The UTC instant of midnight starting a calendar date in a zone. */
export function zonedMidnight(isoDate, zone) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const wall = Date.UTC(y, m - 1, d);
  let ms = wall - zoneOffsetMs(wall, zone);
  ms = wall - zoneOffsetMs(ms, zone);
  return new Date(ms).toISOString();
}

/** A blackout of whole days, from the first date's midnight to the midnight after the last date. */
export function blackoutWindow(fromDate, toDate, zone) {
  return { start_at: zonedMidnight(fromDate, zone), end_at: zonedMidnight(addDays(toDate, 1), zone) };
}

export function formatDate(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(Date.UTC(y, m - 1, d)));
}

/** How a stored exception reads in the provider's zone, as whole days when it is whole days. */
export function describeBlackout(exception, zone) {
  const start = Date.parse(exception.start_at);
  const end = Date.parse(exception.end_at);
  if (Number.isNaN(start) || Number.isNaN(end)) return 'Dates could not be read';
  const wholeDays = timeInZone(start, zone) === '00:00' && timeInZone(end, zone) === '00:00';
  if (wholeDays) {
    const first = dateInZone(start, zone);
    const last = dateInZone(end - 1, zone);
    return first === last ? formatDate(first) : `${formatDate(first)} to ${formatDate(last)}`;
  }
  return `${formatDate(dateInZone(start, zone))} ${timeInZone(start, zone)} to ${formatDate(dateInZone(end, zone))} ${timeInZone(end, zone)}`;
}

export const hhmm = (value) => (typeof value === 'string' ? value.slice(0, 5) : '');

/** The weekday indexes a rule covers. A daily rule covers all seven. */
export function ruleDays(rule) {
  if (rule.frequency === 'daily') return WEEKDAYS.map((day) => day.index);
  return Array.isArray(rule.weekdays) ? rule.weekdays.filter((day) => Number.isInteger(day) && day >= 0 && day <= 6) : [];
}

/**
 * A rule that search_availability would read for some date from today on:
 * active, not ended, a valid time range, and at least one day.
 */
export function isCurrentRule(rule, today) {
  if (!rule.is_active) return false;
  if (rule.effective_end_date && rule.effective_end_date < today) return false;
  if (!(hhmm(rule.local_end_time) > hhmm(rule.local_start_time))) return false;
  return ruleDays(rule).length > 0;
}

/**
 * Whether the organizer search (scheduling services.search_availability) can list this
 * provider: an active resource with a display name and at least one current window.
 * A listing still depends on the searched time falling inside a window and not on a
 * blackout or an existing booking, which the page says in words.
 */
export function readiness(resource, rules, today) {
  const hasName = Boolean(resource?.display_name?.trim());
  const active = Boolean(resource) && resource.is_active !== false;
  const currentRules = rules.filter((rule) => isCurrentRule(rule, today));
  return { hasName, active, currentRules, findable: hasName && active && currentRules.length > 0 };
}

export function policyToForm(policy) {
  const source = policy || POLICY_DEFAULTS;
  return {
    booking_mode: source.booking_mode,
    min_notice_hours: String(source.min_notice_hours),
    max_horizon_days: String(source.max_horizon_days),
    cancellation_window_hours: String(source.cancellation_window_hours),
    allow_reschedule: Boolean(source.allow_reschedule),
    require_message_for_request: Boolean(source.require_message_for_request),
  };
}

export function resourceToForm(resource) {
  return {
    display_name: resource?.display_name || '',
    city: resource?.city || '',
    country: resource ? resource.country || '' : 'South Africa',
    timezone: resource?.timezone || 'Africa/Johannesburg',
  };
}

/** The resource type a new profile gets, from the role the provider is working in. */
export function resourceTypeFor(user, currentRole) {
  const byRole = { ARTIST: 'artist', VENUE_MANAGER: 'venue', VENUE: 'venue', SERVICE_PROVIDER: 'vendor', VENDOR: 'vendor' };
  if (byRole[currentRole]) return byRole[currentRole];
  const roles = user?.roles || [];
  for (const role of ['ARTIST', 'VENUE_MANAGER', 'VENUE', 'SERVICE_PROVIDER', 'VENDOR']) {
    if (roles.includes(role)) return byRole[role];
  }
  const legacy = user?.user_type;
  if (legacy === 'venue' || legacy === 'vendor' || legacy === 'artist') return legacy;
  return 'artist';
}
