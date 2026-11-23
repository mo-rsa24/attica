export const HOURS = [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];
export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export const pad = (number) => String(number).padStart(2, '0');

export function mondayOf(date) {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return monday;
}

export function addDays(date, days) {
  const moved = new Date(date);
  moved.setDate(moved.getDate() + days);
  return moved;
}

export const dateKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const clockOf = (date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;

/** The server keeps UTC, so a local day and time are saved as one full moment. */
export const toUtcMoment = (day, time) => new Date(`${day}T${time}:00`).toISOString();

export function weekTitle(weekStart) {
  const end = addDays(weekStart, 6);
  if (weekStart.getMonth() === end.getMonth()) {
    return `${weekStart.getDate()} to ${end.getDate()} ${MONTHS[end.getMonth()]} ${end.getFullYear()}`;
  }
  if (weekStart.getFullYear() === end.getFullYear()) {
    return `${weekStart.getDate()} ${MONTHS[weekStart.getMonth()]} to ${end.getDate()} ${MONTHS[end.getMonth()]} ${end.getFullYear()}`;
  }
  return `${weekStart.getDate()} ${MONTHS[weekStart.getMonth()]} ${weekStart.getFullYear()} to ${end.getDate()} ${MONTHS[end.getMonth()]} ${end.getFullYear()}`;
}

export function slotIsPast(weekStart, day, hour, now = new Date()) {
  const slot = addDays(weekStart, day);
  slot.setHours(hour, 0, 0, 0);
  return slot <= now;
}

/** The slot the keyboard starts on: the first one still open, or Monday at 18:00. */
export function firstOpenSlot(weekStart, now = new Date()) {
  for (let day = 0; day < DAY_NAMES.length; day += 1) {
    const hour = HOURS.find((candidate) => !slotIsPast(weekStart, day, candidate, now));
    if (hour !== undefined) return { day, hour };
  }
  return { day: 0, hour: 18 };
}

export function step1FromPopover({ name, guests, day, start, end }) {
  const startAt = toUtcMoment(day, start);
  return {
    name,
    guest_count: guests === '' ? null : Number(guests),
    date: day,
    start_date: startAt,
    start_time: startAt,
    end_date: toUtcMoment(day, end),
    end_time: end,
  };
}

/** Where a saved draft sits on the visible week, or null when it is outside it. */
export function blockFromDraft(draft, weekStart) {
  const step1 = draft?.data?.steps?.step1;
  if (!step1?.start_date) return null;
  const start = new Date(step1.start_date);
  if (Number.isNaN(start.getTime())) return null;

  const startDay = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const day = Math.round((startDay - weekStart) / DAY_MS);
  if (day < 0 || day > 6) return null;

  let end = new Date(start.getTime() + HOUR_MS);
  if (String(step1.end_date || '').includes('T')) end = new Date(step1.end_date);
  else if (step1.end_time) end = new Date(`${step1.end_date || dateKey(start)}T${step1.end_time}`);
  if (Number.isNaN(end.getTime())) end = new Date(start.getTime() + HOUR_MS);

  const first = HOURS[0];
  const span = HOURS.length;
  const startHour = Math.max(first, Math.min(23, (start - startDay) / HOUR_MS));
  const endHour = Math.min(24, Math.max(startHour + 1, (end - startDay) / HOUR_MS));
  return {
    id: draft.id,
    day,
    name: step1.name || step1.eventName || 'Untitled event',
    time: `${clockOf(start)} to ${clockOf(end)}`,
    live: draft.status === 'published',
    startHour,
    endHour,
    top: `${((startHour - first) / span) * 100}%`,
    height: `${((endHour - startHour) / span) * 100}%`,
  };
}

/** Gives events that overlap on one day their own lane, so none hides another. */
export function withLanes(blocks) {
  const placed = [];
  for (let day = 0; day < DAY_NAMES.length; day += 1) {
    const ordered = blocks.filter((block) => block.day === day)
      .sort((a, b) => a.startHour - b.startHour || a.id - b.id);
    let group = [];
    let groupEnd = -Infinity;
    const closeGroup = () => {
      const lanes = Math.max(0, ...group.map((block) => block.lane + 1));
      placed.push(...group.map((block) => ({ ...block, lanes })));
      group = [];
    };
    ordered.forEach((block) => {
      if (block.startHour >= groupEnd) {
        closeGroup();
        groupEnd = -Infinity;
      }
      let lane = 0;
      while (group.some((other) => other.lane === lane && other.endHour > block.startHour)) lane += 1;
      group.push({ ...block, lane });
      groupEnd = Math.max(groupEnd, block.endHour);
    });
    closeGroup();
  }
  return placed;
}
