// The run of show is the organizer's private plan for one saved draft. Nothing in this file
// talks to bookings, holds or requests; it only shapes the schedule the owner edits and saves.

export const TITLE_MAX = 200;

export const KINDS = [
  { value: 'soundcheck', label: 'Soundcheck' },
  { value: 'set', label: 'Set' },
  { value: 'changeover', label: 'Changeover' },
  { value: 'session', label: 'Session' },
  { value: 'break', label: 'Break' },
  { value: 'other', label: 'Other' },
];
export const kindLabel = (kind) => KINDS.find((item) => item.value === kind)?.label || 'Other';

// Named zones only, never the browser's offset. South Africa first because Attica runs there.
export const ZONES = ['Africa/Johannesburg', 'UTC', 'Africa/Lagos', 'Africa/Nairobi', 'Africa/Cairo', 'Europe/London'];

export const TEMPLATES = {
  concert: {
    label: 'Concert',
    rows: [
      { title: 'Soundcheck', kind: 'soundcheck' },
      { title: 'First set', kind: 'set' },
      { title: 'Changeover', kind: 'changeover' },
      { title: 'Second set', kind: 'set' },
    ],
  },
  workshop: {
    label: 'Workshop',
    rows: [
      { title: 'Welcome', kind: 'other' },
      { title: 'Session', kind: 'session' },
      { title: 'Break', kind: 'break' },
      { title: 'Closing', kind: 'other' },
    ],
  },
};
export const TEMPLATE_VERSION = 1;

export function newId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  // randomUUID needs a secure context; getRandomValues does not.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export const blankRow = (overrides = {}) => ({
  id: newId(),
  title: '',
  kind: 'other',
  startDate: '',
  startTime: '',
  endDate: '',
  endTime: '',
  performerId: '',
  performerLabel: '',
  setlist: [],
  ...overrides,
});

export const rowsFromTemplate = (key) => TEMPLATES[key].rows.map((row) => blankRow(row));

// ---------- Time in a named zone ----------

const pad = (number) => String(number).padStart(2, '0');
const partsCache = new Map();

function formatterFor(zone) {
  if (!partsCache.has(zone)) {
    partsCache.set(zone, new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }));
  }
  return partsCache.get(zone);
}

/** The wall clock in `zone` at one instant. */
function wallParts(zone, ms) {
  const parts = Object.fromEntries(formatterFor(zone).formatToParts(new Date(ms)).map((part) => [part.type, part.value]));
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour) % 24,
    minute: Number(parts.minute),
    second: Number(parts.second),
  };
}

/** Minutes `zone` is ahead of UTC at one instant. */
export function offsetMinutes(zone, ms) {
  const wall = wallParts(zone, ms);
  const asUtc = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, wall.second);
  return Math.round((asUtc - Math.floor(ms / 1000) * 1000) / 60000);
}

export function offsetText(minutes) {
  const sign = minutes < 0 ? '-' : '+';
  const whole = Math.abs(minutes);
  return `${sign}${pad(Math.floor(whole / 60))}:${pad(whole % 60)}`;
}

export const zoneLabel = (zone) => `${zone} (UTC${offsetText(offsetMinutes(zone, Date.now()))})`;

/**
 * A day and time on the wall in `zone`, as an ISO timestamp with that zone's offset.
 * Returns null for a wall time the zone skips (a daylight-saving gap).
 */
export function wallToIso(day, time, zone) {
  const [year, month, date] = day.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  const naive = Date.UTC(year, month - 1, date, hour, minute);
  let offset = offsetMinutes(zone, naive);
  offset = offsetMinutes(zone, naive - offset * 60000);
  const instant = naive - offset * 60000;
  const back = wallParts(zone, instant);
  if (back.year !== year || back.month !== month || back.day !== date || back.hour !== hour || back.minute !== minute) return null;
  return `${day}T${pad(hour)}:${pad(minute)}:00${offsetText(offset)}`;
}

function stableIso(row, side, zone) {
  const date = row[side + 'Date'];
  const clock = row[side + 'Time'];
  const original = row[side + 'Source'];
  if (original?.zone === zone && original.date === date && original.time === clock) return original.iso;
  return wallToIso(date, clock, zone);
}

/** An ISO timestamp shown as the day and time on the wall in `zone`. */
export function isoToWall(iso, zone) {
  const ms = new Date(iso).getTime();
  if (Number.isNaN(ms)) return { date: '', time: '' };
  const wall = wallParts(zone, ms);
  return { date: `${wall.year}-${pad(wall.month)}-${pad(wall.day)}`, time: `${pad(wall.hour)}:${pad(wall.minute)}` };
}

/** "Sat 12 Dec" from "2026-12-12", with no zone involved. */
export function dayText(day) {
  if (!day) return '';
  const [year, month, date] = day.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, date)).toLocaleDateString('en-GB', {
    timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short',
  }).replace(',', '');
}

export function nextDay(day) {
  const [year, month, date] = day.split('-').map(Number);
  const moved = new Date(Date.UTC(year, month - 1, date + 1));
  return `${moved.getUTCFullYear()}-${pad(moved.getUTCMonth() + 1)}-${pad(moved.getUTCDate())}`;
}

export function savedAtText(iso, zone) {
  if (!iso) return '';
  const wall = isoToWall(iso, zone || 'UTC');
  return `${dayText(wall.date)}, ${wall.time}`;
}

export const isTimed = (row) => Boolean(row.startDate && row.startTime && row.endDate && row.endTime);
const isUntimed = (row) => !row.startDate && !row.startTime && !row.endDate && !row.endTime;

export function rowTimeText(row) {
  if (isUntimed(row)) return 'Time not set';
  if (!isTimed(row)) return 'Time incomplete';
  const end = row.endDate === row.startDate ? row.endTime : `${dayText(row.endDate)} ${row.endTime}`;
  return `${dayText(row.startDate)}, ${row.startTime} to ${end}`;
}

// ---------- Server shape <-> what the editor holds ----------

/** A server schedule as editable rows, with times on the wall of its own zone. */
export function rowsFromServer(schedule) {
  const zone = schedule.timezone || 'UTC';
  return (schedule.items || []).map((item) => {
    const start = item.starts_at ? isoToWall(item.starts_at, zone) : { date: '', time: '' };
    const end = item.ends_at ? isoToWall(item.ends_at, zone) : { date: '', time: '' };
    return {
      id: item.id,
      title: item.title || '',
      kind: item.kind || 'other',
      startDate: start.date,
      startTime: start.time,
      endDate: end.date,
      endTime: end.time,
      startSource: item.starts_at ? { ...start, iso: item.starts_at, zone } : null,
      endSource: item.ends_at ? { ...end, iso: item.ends_at, zone } : null,
      performerId: item.performer_ref?.id || '',
      performerLabel: item.performer_ref?.label || '',
      setlist: (item.setlist || []).map((track) => ({ id: track.id, title: track.title || '' })),
    };
  });
}

/** One string per editable state, so "unsaved" means the editor differs from the saved copy. */
export function fingerprint({ rows, zone, template }) {
  return JSON.stringify({
    zone: zone || '',
    template: template ? `${template.key}:${template.version}` : '',
    rows: rows.map((row) => [
      row.id, row.title, row.kind, row.startDate, row.startTime, row.endDate, row.endTime,
      row.performerLabel.trim() ? row.performerLabel : '',
      row.kind === 'set' ? row.setlist.map((track) => [track.id, track.title]) : [],
    ]),
  });
}

/**
 * Checks every row before a save. Returns { errors: { rowId: { field: message } }, firstRowId }.
 * Field keys: title, times, start, end, tracks (by track id under `track:<id>`).
 */
export function validate(rows, zone) {
  const errors = {};
  const add = (id, field, message) => {
    errors[id] = { ...(errors[id] || {}), [field]: message };
  };
  rows.forEach((row) => {
    const title = row.title.trim();
    if (!title) add(row.id, 'title', 'Give this row a title.');
    else if (title.length > TITLE_MAX) add(row.id, 'title', `Keep the title to ${TITLE_MAX} characters.`);
    if (row.performerLabel.trim().length > TITLE_MAX) add(row.id, 'performer', `Keep the performer to ${TITLE_MAX} characters.`);
    if (!isUntimed(row)) {
      if (!isTimed(row)) {
        add(row.id, 'times', 'Fill in the start and end day and time, or clear all four.');
      } else if (zone) {
        const start = stableIso(row, 'start', zone);
        const end = stableIso(row, 'end', zone);
        if (!start) add(row.id, 'start', `This start time does not exist in ${zone}.`);
        if (!end) add(row.id, 'end', `This end time does not exist in ${zone}.`);
        if (start && end && new Date(end) <= new Date(start)) add(row.id, 'end', 'End must be after start.');
      } else if (`${row.endDate}T${row.endTime}` <= `${row.startDate}T${row.startTime}`) {
        add(row.id, 'end', 'End must be after start.');
      }
    }
    if (row.kind === 'set') {
      row.setlist.forEach((track) => {
        const name = track.title.trim();
        if (!name) add(row.id, `track:${track.id}`, 'Give this track a title, or remove it.');
        else if (name.length > TITLE_MAX) add(row.id, `track:${track.id}`, `Keep the track title to ${TITLE_MAX} characters.`);
      });
    }
  });
  const firstRowId = rows.find((row) => errors[row.id])?.id || null;
  return { errors, firstRowId };
}

/** The PUT body. Leaves template_applied out unless this save is the one that records it. */
export function buildPayload({ rows, zone, template, expectedRevision }) {
  const body = {
    expected_revision: expectedRevision,
    timezone: zone,
    items: rows.map((row) => {
      const timed = isTimed(row);
      const label = row.performerLabel.trim();
      return {
        id: row.id,
        title: row.title.trim(),
        kind: row.kind,
        starts_at: timed ? stableIso(row, 'start', zone) : null,
        ends_at: timed ? stableIso(row, 'end', zone) : null,
        performer_ref: label ? { id: row.performerId || newId(), label } : null,
        setlist: row.kind === 'set' ? row.setlist.map((track) => ({ id: track.id, title: track.title.trim() })) : [],
      };
    }),
  };
  if (template) body.template_applied = { key: template.key, version: template.version };
  return body;
}

// ---------- Warnings: shown, never fixed for the user ----------

const startKey = (row) => `${row.startDate}T${row.startTime}`;
const endKey = (row) => `${row.endDate}T${row.endTime}`;

/** Per-row warnings computed from what is on screen now, so they follow every edit. */
export function warningsFor(rows) {
  const byRow = {};
  const add = (id, text) => {
    byRow[id] = [...(byRow[id] || []), text];
  };
  const timed = rows.filter(isTimed);
  timed.forEach((row, index) => {
    timed.slice(index + 1).forEach((other) => {
      if (startKey(row) < endKey(other) && startKey(other) < endKey(row)) {
        add(row.id, `Overlaps ${other.title.trim() || 'an untitled row'}`);
        add(other.id, `Overlaps ${row.title.trim() || 'an untitled row'}`);
      }
    });
  });
  let previous = null;
  rows.forEach((row) => {
    if (!isTimed(row)) return;
    if (previous && startKey(row) < startKey(previous)) add(row.id, 'Starts earlier than a row above');
    previous = row;
  });
  const untimed = rows.filter((row) => !isTimed(row)).length;
  return { byRow, untimed };
}

// ---------- Comparing two versions after a conflict ----------

/** Plain lines saying how the newer saved rows differ from the editor's rows. */
export function differences(mine, newer) {
  const theirs = new Map(newer.map((row) => [row.id, row]));
  const ours = new Map(mine.map((row) => [row.id, row]));
  const name = (row) => row.title.trim() || 'Untitled row';
  const lines = [];
  mine.forEach((row) => {
    const other = theirs.get(row.id);
    if (!other) lines.push(`${name(row)}: only in your edits`);
    else if (fingerprint({ rows: [row] }) !== fingerprint({ rows: [other] })) lines.push(`${name(row)}: different in the two versions`);
  });
  newer.forEach((row) => {
    if (!ours.has(row.id)) lines.push(`${name(row)}: only in the newer version`);
  });
  const sharedOrder = (list, other) => list.filter((row) => other.has(row.id)).map((row) => row.id).join(',');
  if (!lines.length && sharedOrder(mine, theirs) !== sharedOrder(newer, ours)) lines.push('The rows are in a different order');
  return lines;
}

/** Turns an error from the API into one of: conflict, unavailable, invalid, network, failed. */
export function classifyError(error) {
  const status = error?.response?.status;
  const body = error?.response?.data;
  if (status === 409 && body?.error?.code === 'revision_conflict') {
    return { kind: 'conflict', currentRevision: body.error.current_revision };
  }
  if (status === 403 || status === 404) return { kind: 'unavailable' };
  if (status === 400) {
    const messages = [];
    const walk = (value) => {
      if (typeof value === 'string') messages.push(value);
      else if (Array.isArray(value)) value.forEach(walk);
      else if (value && typeof value === 'object') Object.values(value).forEach(walk);
    };
    walk(body);
    return { kind: 'invalid', message: [...new Set(messages)].slice(0, 4).join(' ') };
  }
  if (!error?.response) return { kind: 'network' };
  return { kind: 'failed' };
}
