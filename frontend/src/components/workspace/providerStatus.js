export const PROVIDER_STATUS = {
  none: { label: 'Not requested', look: 'neutral' },
  pending: { label: 'Waiting for reply', look: 'waiting' },
  counter: { label: 'New time proposed', look: 'waiting' },
  approved: { label: 'Accepted, hold needed', look: 'progress' },
  held: { label: 'Slot held', look: 'progress' },
  deposit: { label: 'Held, deposit needed', look: 'waiting' },
  ended: { label: 'Hold ended', look: 'waiting' },
  booked: { label: 'Booked', look: 'success' },
  declined: { label: 'Declined', look: 'danger' },
  expired: { label: 'Expired, no reply', look: 'neutral' },
  withdrawn: { label: 'Withdrawn', look: 'neutral' },
};

export const STATUS_LOOKS = {
  neutral: { chip: 'bg-status-neutral-surface text-status-neutral-content', dot: 'bg-status-neutral-mark' },
  waiting: { chip: 'bg-status-waiting-surface text-status-waiting-content', dot: 'bg-status-waiting-mark' },
  progress: { chip: 'bg-status-progress-surface text-status-progress-content', dot: 'bg-status-progress-mark' },
  success: { chip: 'bg-status-success-surface text-status-success-content', dot: 'bg-status-success-mark' },
  danger: { chip: 'bg-status-danger-surface text-status-danger-content', dot: 'bg-status-danger-mark' },
};

const LIVE_STATUSES = ['pending', 'counter', 'approved', 'held', 'deposit', 'ended', 'booked'];

export const isLiveStatus = (status) => LIVE_STATUSES.includes(status);

const APPROVED_STATES = {
  booked: 'booked',
  ready_for_publish: 'held',
  checkout_hold_active: 'held',
  checkout_hold_expired: 'ended',
  released: 'ended',
};

/** The one word a row shows for a request, read from what the server says happened. */
export function statusOfRequest(request) {
  if (!request) return 'none';
  if (request.workflow_state === 'booked') return 'booked';
  if (request.status === 'counter_proposed') return 'counter';
  if (request.status === 'approved') {
    const state = APPROVED_STATES[request.workflow_state] || 'approved';
    return state === 'held' && request.deposit_state === 'deposit_required' ? 'deposit' : state;
  }
  return PROVIDER_STATUS[request.status] ? request.status : 'none';
}

/** Each provider's request that matters most: a live one, otherwise the newest. */
export function requestByResource(requests) {
  const chosen = new Map();
  [...requests]
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .forEach((request) => {
      const current = chosen.get(request.resource);
      if (!current || (!isLiveStatus(statusOfRequest(current)) && isLiveStatus(statusOfRequest(request)))) {
        chosen.set(request.resource, request);
      }
    });
  return chosen;
}

/** What a provider's proposal changed, in the words its row and button use. */
export function proposalWords(request, listedPrice) {
  const timeChanged = new Date(request.counter_start_at).getTime() !== new Date(request.requested_start_at).getTime()
    || new Date(request.counter_end_at).getTime() !== new Date(request.requested_end_at).getTime();
  const priceChanged = request.counter_rate !== null && request.counter_rate !== undefined
    && Number(request.counter_rate) !== Number(listedPrice);
  if (timeChanged && priceChanged) return { status: 'New time and price', accept: 'Accept both', reply: 'the new time and price' };
  if (priceChanged) return { status: 'New price proposed', accept: 'Accept new price', reply: 'the new price' };
  return { status: 'New time proposed', accept: 'Accept new time', reply: 'the new time' };
}

const PARTIES = [['Venue', 'venue', 'V'], ['Artist', 'artist', 'A'], ['Services', 'vendor', 'S']];
const STATUS_ORDER = ['booked', 'held', 'deposit', 'approved', 'ended', 'counter', 'pending', 'declined', 'expired', 'withdrawn'];

/** How each kind of provider stands on one event, best status first. */
export function partiesOf(requests) {
  return PARTIES.map(([kind, type, letter]) => {
    const statuses = requests.filter((request) => request.resource_type === type).map(statusOfRequest);
    const status = STATUS_ORDER.find((item) => statuses.includes(item)) || 'none';
    return { kind, letter, status, title: `${kind}: ${PROVIDER_STATUS[status].label}` };
  });
}

export function requestErrorMessage(error) {
  const body = error?.response?.data;
  if (typeof body?.detail === 'string') return body.detail;
  if (body && typeof body === 'object') {
    const first = Object.values(body).flat().find((value) => typeof value === 'string');
    if (first) return first;
  }
  return 'This request could not be sent. Check your connection and try again.';
}
