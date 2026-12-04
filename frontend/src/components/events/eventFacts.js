/*
 * What the public event page says about an event, read only from fields that
 * EventDetailSerializer (backend/main/events/serializer.py) returns. A value the
 * event does not hold is left out, never guessed or filled with a stand-in.
 */

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// The organizer picks one of these in the Tickets section; anything else is their own text.
const REFUNDS = {
  full: 'Full refund up to 24 hours before',
  partial: 'Partial refund',
  none: 'No refunds',
};

const pad = (number) => String(number).padStart(2, '0');
const clockOf = (date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;
const dateKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** A trimmed string, or '' for anything that is not text with content. */
export const textOf = (value) => (typeof value === 'string' ? value.trim() : '');

function calendarDay(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(textOf(value));
  if (!match) return null;
  const day = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(day.getTime()) ? null : day;
}

function moment(value) {
  const text = textOf(value);
  if (!text.includes('T')) return null;
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

const dayText = (day) => {
  const text = `${WEEKDAYS[day.getDay()]} ${day.getDate()} ${MONTHS[day.getMonth()]}`;
  return day.getFullYear() === new Date().getFullYear() ? text : `${text} ${day.getFullYear()}`;
};

/**
 * "Sat 12 Dec, 18:00 to 23:00" in the viewer's time. The start moment wins over the
 * calendar date; start_time is ignored because the model fills it with "now" by default.
 */
export function whenText(event) {
  const start = moment(event.start_date);
  if (!start) {
    const day = calendarDay(event.date);
    return day ? dayText(day) : '';
  }
  let text = `${dayText(start)}, ${clockOf(start)}`;
  const endClock = /^(\d{2}):(\d{2})/.exec(textOf(event.end_time));
  const endDay = textOf(event.end_date);
  const sameDay = !endDay || endDay === dateKey(start) || endDay === textOf(event.date);
  if (endClock && sameDay && `${endClock[1]}:${endClock[2]}` > clockOf(start)) {
    text += ` to ${endClock[1]}:${endClock[2]}`;
  }
  return text;
}

/** The venue's name and its address, each '' when the event does not hold it. */
export function venueOf(event) {
  const place = event.location && typeof event.location === 'object' ? event.location : {};
  let name = textOf(place.name) || textOf(event.venue);
  let address = textOf(place.address);
  if (name && address) {
    const lowerName = name.toLowerCase();
    const lowerAddress = address.toLowerCase();
    if (lowerAddress.includes(lowerName)) {
      name = address;
      address = '';
    } else if (lowerName.includes(lowerAddress)) {
      address = '';
    }
  }
  if (!name && address) {
    name = address;
    address = '';
  }
  return { name, address, line: [name, address].filter(Boolean).join(', ') };
}

export const featuresOf = (event) => (
  Array.isArray(event.features) ? event.features.map(textOf).filter(Boolean) : []
);

export const priceOf = (event) => {
  const price = Number(event.base_price || 0);
  return Number.isFinite(price) ? price : 0;
};

function refundText(event) {
  if (priceOf(event) <= 0) return 'No payment is taken';
  const policy = textOf(event.refund_policy);
  return REFUNDS[policy.toLowerCase()] || policy;
}

/** The Good to know rows. Each one is a field the event holds; the rest are left out. */
export function goodToKnow(event) {
  const guests = Number(event.guest_count);
  const facts = [
    ['Date and time', whenText(event)],
    ['Theme', textOf(event.theme)],
    // The stored number is the organizer's plan, not who is coming.
    ['Planned for', Number.isInteger(guests) && guests > 0 ? `About ${guests} ${guests === 1 ? 'guest' : 'guests'}` : ''],
    ['Age', typeof event.is_age_restricted === 'boolean' ? (event.is_age_restricted ? 'Age restricted' : 'All ages') : ''],
    ['Seating', typeof event.is_seated === 'boolean' ? (event.is_seated ? 'Seated' : 'Open seating') : ''],
    ['Entry', { public: 'Open to everyone', private: 'By invitation' }[event.access_type] || ''],
    ['Refunds', refundText(event)],
  ];
  return facts.filter(([, value]) => value).map(([label, value]) => ({ label, value }));
}
