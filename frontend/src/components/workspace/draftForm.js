import { clockOf, dateKey, toUtcMoment } from './weekDates';

export const EVENT_TYPES = ['Concert', 'Festival', 'Wedding', 'Birthday Party', 'Conference', 'Club Night', 'Gala / Formal', 'Food & Wine', 'Workshop'];
export const FEATURES = ['Food Trucks', 'Bar Available', 'Merch Stall', 'Wheelchair Accessible', 'Outdoor Seating', 'Accepts Cards', 'Special Guest Appearance', 'VIP Area', 'Meet & Greet', 'Live Q&A', 'Photo Booth'];

export const PROVINCES = ['Gauteng', 'Western Cape', 'KwaZulu-Natal', 'Eastern Cape', 'Free State', 'Limpopo', 'Mpumalanga', 'North West', 'Northern Cape'];
const CITY_PROVINCES = { 'Cape Town': 'Western Cape', Durban: 'KwaZulu-Natal', Johannesburg: 'Gauteng', Pretoria: 'Gauteng' };
const DEFAULT_PRICE = 150;
const DEFAULT_MAX_TICKETS = 10;

const names = (text, list) => list.find((name) => text.toLowerCase().includes(name.toLowerCase()));

/** A venue's province. Its address wins, because some saved region names disagree with it. */
export function provinceOfVenue(venue) {
  const address = venue?.address || '';
  const inAddress = names(address, PROVINCES);
  if (inAddress) return inAddress;
  const city = names(address, Object.keys(CITY_PROVINCES));
  if (city) return CITY_PROVINCES[city];
  const region = venue?.region?.name || '';
  return PROVINCES.includes(region) ? region : CITY_PROVINCES[region] || '';
}

const STREET_WORDS = /\b(road|rd|street|str|st|avenue|ave|drive|dr|lane|ln|way|crescent|cres|boulevard|blvd|close|place|pl|circle|highway|hwy)\b/i;
const NOT_A_PLACE = /^(south africa|rsa|za)$/i;

/** True when the words of a place appear whole in the text, so "Durban" never matches "Durbanville". */
export const hasPlace = (text, place) => new RegExp(
  `(^|[^a-z])${place.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z])`,
).test((text || '').toLowerCase());

/** The parts of a typed address that can name a town, last first. A street can be named after a city. */
export function placesInAddress(address) {
  const parts = address.split(',').map((part) => part.replace(/\b\d{4}\b/g, '').trim()).filter(Boolean);
  return (parts.length > 1 ? parts.slice(1) : parts)
    .filter((part) => part.length >= 3 && !/\d/.test(part) && !STREET_WORDS.test(part) && !NOT_A_PLACE.test(part))
    .reverse();
}

/** The province a typed address names outright, through a province or a major city. */
export function provinceNamedIn(address) {
  for (const place of placesInAddress(address)) {
    const province = PROVINCES.find((name) => hasPlace(place, name));
    if (province) return province;
    const city = Object.keys(CITY_PROVINCES).find((name) => hasPlace(place, name));
    if (city) return CITY_PROVINCES[city];
  }
  return '';
}

/** The one province these venues agree on, or nothing when they disagree. */
export function provinceAgreedBy(venues) {
  const found = new Set(venues.map(provinceOfVenue).filter(Boolean));
  return found.size === 1 ? [...found][0] : '';
}

export const venueAddress = (venue) => (
  venue.address.toLowerCase().includes(venue.name.toLowerCase()) ? venue.address : `${venue.name}, ${venue.address}`
);

/** The event has no province column, so a published address has to carry it. */
const withProvince = (address, region) => (
  region && !address.toLowerCase().includes(region.toLowerCase()) ? `${address}, ${region}` : address
);

export const defaultTickets = () => ({
  base_price: DEFAULT_PRICE,
  currency: 'ZAR',
  max_tickets_per_buyer: DEFAULT_MAX_TICKETS,
  refund_policy: 'full',
  custom_policy: null,
  is_seated: false,
  is_age_restricted: false,
  access_type: 'public',
});

const listText = (value) => (Array.isArray(value) ? value.join(', ') : value || '');
const textList = (value) => value.split(',').map((item) => item.trim()).filter(Boolean);
const validDate = (value) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
};

/** The flat values the panel edits, read from the draft's saved steps. */
export function formFromDraft(draft) {
  const steps = draft?.data?.steps || {};
  const step1 = steps.step1 || {};
  const start = validDate(step1.start_date);
  const startDate = start ? dateKey(start) : step1.date || '';
  const fullEnd = String(step1.end_date || '').includes('T') ? validDate(step1.end_date) : null;
  const step5 = steps.step5 || {};
  const location = steps.step4?.location;
  const isCustom = step5.custom_policy !== null && step5.custom_policy !== undefined;
  return {
    name: step1.name || step1.eventName || '',
    startDate,
    startTime: start ? clockOf(start) : '',
    endDate: fullEnd ? dateKey(fullEnd) : step1.end_date || startDate,
    endTime: fullEnd ? clockOf(fullEnd) : step1.end_time || '',
    guests: step1.guest_count ?? step1.capacity ?? '',
    description: step1.description || '',
    type: step1.selectedEventType || step1.category || '',
    theme: step1.theme || '',
    genres: listText(step1.genres),
    tags: listText(step1.tags),
    video: step1.videoUrl || '',
    notes: step1.additionalNotes || '',
    features: Array.isArray(steps.step7?.features) ? steps.step7.features : [],
    region: step1.region || '',
    address: location?.entered ?? location?.address ?? '',
    venueId: location?.id ?? null,
    price: String(step5.base_price ?? (draft?.status === 'published' ? 0 : DEFAULT_PRICE)),
    maxTickets: String(step5.max_tickets_per_buyer ?? DEFAULT_MAX_TICKETS),
    refund: isCustom ? 'custom' : step5.refund_policy || 'full',
    customPolicy: step5.custom_policy || '',
    seated: Boolean(step5.is_seated),
    age: Boolean(step5.is_age_restricted),
    invite: step5.access_type === 'private',
  };
}

/** The whole steps object, because a save replaces every section the draft holds. */
export function stepsFromForm(form, steps = {}) {
  const startAt = form.startDate && form.startTime ? toUtcMoment(form.startDate, form.startTime) : null;
  const endAt = form.endDate && form.endTime ? toUtcMoment(form.endDate, form.endTime) : null;
  const address = form.address.trim();
  const before = steps.step4?.location;
  const sameAddress = before && (before.entered ?? before.address) === address;
  const custom = form.refund === 'custom';
  return {
    ...steps,
    step1: {
      ...steps.step1,
      name: form.name.trim(),
      guest_count: form.guests === '' ? null : Number(form.guests),
      date: form.startDate || null,
      start_date: startAt,
      start_time: startAt,
      end_date: endAt,
      end_time: form.endTime || null,
      description: form.description,
      additionalNotes: form.notes,
      notes: [form.description, form.notes].filter((text) => text.trim()).join('\n\n'),
      category: form.type || null,
      selectedEventType: form.type || null,
      theme: form.theme,
      genres: textList(form.genres),
      tags: textList(form.tags),
      videoUrl: form.video,
      region: form.region,
    },
    step4: {
      ...steps.step4,
      location: address
        ? {
          ...(sameAddress ? before : {}),
          ...(form.venueId ? { id: form.venueId } : {}),
          entered: address,
          address: withProvince(address, form.region),
        }
        : null,
    },
    step5: {
      ...steps.step5,
      base_price: form.price === '' ? 0 : form.price,
      currency: steps.step5?.currency || 'ZAR',
      max_tickets_per_buyer: Number(form.maxTickets) >= 1 ? Number(form.maxTickets) : DEFAULT_MAX_TICKETS,
      refund_policy: custom ? form.customPolicy : form.refund,
      custom_policy: custom ? form.customPolicy : null,
      is_seated: form.seated,
      is_age_restricted: form.age,
      access_type: form.invite ? 'private' : 'public',
    },
    step7: { ...steps.step7, features: form.features },
  };
}

export const endsAfterStart = (form) => Boolean(form.startDate && form.startTime && form.endDate && form.endTime)
  && `${form.endDate}T${form.endTime}` > `${form.startDate}T${form.startTime}`;

export const hasGuests = (form) => Number(form.guests) >= 1;

const SECTION_NAMES = { '': 'the title', when: 'When and guests', about: 'About', where: 'Where' };

export const joinWords = (items) => (
  items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}` : items[0] || ''
);

/** The missing values gathered by the section that holds them, for the review's buttons. */
export function missingBySection(missing) {
  const groups = [];
  missing.forEach(({ what, section }) => {
    const group = groups.find((item) => item.section === section);
    if (group) group.items.push(what);
    else groups.push({ section, items: [what] });
  });
  return groups.map(({ section, items }) => ({
    section,
    label: `Add ${joinWords(items)} in ${SECTION_NAMES[section]}`,
  }));
}

/** The six values a first publish needs, each with the section that holds it. */
export function missingFrom(form) {
  return [
    [!form.name.trim(), 'an event name', ''],
    [!hasGuests(form), 'the expected guests', 'when'],
    [!endsAfterStart(form), 'an end time after the start', 'when'],
    [!form.description.trim(), 'a description', 'about'],
    [!form.region, 'a province', 'where'],
    [!form.address.trim(), 'an address', 'where'],
  ].filter(([isMissing]) => isMissing).map(([, what, section]) => ({ what, section }));
}
