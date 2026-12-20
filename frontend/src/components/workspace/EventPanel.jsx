import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link } from 'react-router-dom';
import { ChevronDown, X } from 'lucide-react';
import { Button, Field } from '../ui';
import { focusRing } from '../ui/classes';
import { StatusChip } from './ProviderRow';
import ProviderPicker from './ProviderPicker';
import ProviderProfile from './ProviderProfile';
import useAutosave from './useAutosave';
import { useEventRequests, useReservedCount } from './useProviders';
import { isLiveStatus, proposalWords, requestByResource, requestErrorMessage, statusOfRequest } from './providerStatus';
import { clockOf, dateKey, toUtcMoment } from './weekDates';
import {
  EVENT_TYPES, FEATURES, PROVINCES, endsAfterStart, formFromDraft, hasGuests, hasPlace, joinWords, missingBySection,
  missingFrom, placesInAddress, provinceAgreedBy, provinceNamedIn, provinceOfVenue, stepsFromForm, venueAddress,
} from './draftForm';

const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
const SAVE_LABELS = { saved: 'Draft saved', saving: 'Saving', error: 'Not saved' };
const REGION_HINTS = { venue: 'Filled in from the venue.', address: 'Filled in from the address.' };
const REFUND_SHORT = { full: 'full refund', partial: 'partial refund', none: 'no refunds', custom: 'custom refund' };
const SHORT_DATE = { weekday: 'short', day: 'numeric', month: 'short' };
const ROW_NOTES = {
  pending: 'The provider has 48 hours to reply.',
  approved: 'Hold this slot before publishing, or it will not become a booking.',
  held: 'This becomes a booking when you publish. Holds last 30 minutes unless the provider sets another length.',
  deposit: 'This provider requires a deposit. There is no payment step yet, so publishing will not book them.',
  ended: 'The slot is open again. Hold it again before publishing, if it is still free.',
  expired: 'They did not reply within 48 hours.',
  withdrawn: 'You can ask for this same time again after 1 hour.',
};
// A live event has no publish step left, so its rows say what to do now.
const LIVE_ROW_NOTES = {
  approved: 'Hold this slot so it becomes a booking.',
  held: 'Held. Book it with the button at the top before the hold ends.',
  deposit: 'This provider requires a deposit. There is no payment step yet, so they cannot be booked.',
  ended: 'The slot is open again. Hold it again if it is still free.',
};
const ACCEPTED_STATUSES = ['approved', 'held', 'deposit', 'ended', 'booked'];
const REVIEW_OUTCOMES = {
  booked: 'Stays booked.',
  held: 'Becomes a booking when you publish.',
  deposit: 'Will not be booked. A deposit is needed and there is no payment step yet.',
  approved: 'Will not be booked. Hold the slot first.',
  ended: 'Will not be booked. Hold the slot again first.',
  pending: 'Still waiting. It can be booked after you publish.',
  counter: 'Needs your reply to the new time.',
  declined: 'Not taking part.',
  expired: 'No reply. Not taking part unless you ask again.',
  withdrawn: 'You withdrew this request.',
};
const money = (amount) => `R ${Number(amount).toLocaleString('en-ZA')}`;
const clockAt = (moment) => clockOf(new Date(moment));

function windowText(request, startDate) {
  const start = new Date(request.counter_start_at);
  const day = dateKey(start) === startDate ? '' : `${start.toLocaleDateString('en-GB', SHORT_DATE).replace(',', '')}, `;
  return `${day}${clockAt(request.counter_start_at)} to ${clockAt(request.counter_end_at)}`;
}

function priceText(resource, request, status, startDate) {
  const accepted = ACCEPTED_STATUSES.includes(status);
  const listed = resource.listed_price ? money(resource.listed_price) : '';
  if (accepted && request.counter_start_at) {
    const price = request.counter_rate ? money(request.counter_rate) : listed;
    return `Agreed ${price ? `${price}, ` : ''}${windowText(request, startDate)}`;
  }
  if (!listed) return '';
  return accepted ? `Agreed ${listed}` : `Listed at ${listed}`;
}

const SAVE_LOOKS = {
  saved: 'bg-status-neutral-surface text-status-neutral-content',
  saving: 'bg-status-progress-surface text-status-progress-content',
  error: 'bg-status-danger-surface text-status-danger-content',
};

function Section({ title, summary, done, needed, open, locked, onToggle, children }) {
  const mark = done
    ? 'bg-status-success-surface text-status-success-content'
    : needed ? 'bg-status-waiting-surface' : 'border-[1.5px] border-line-subtle';
  return (
    <section className={`flex-none rounded-[10px] border bg-surface-card transition-colors duration-state ease-standard ${open ? 'border-action-primary' : 'border-line-subtle'}`}>
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className={`flex min-h-12 w-full items-center gap-2 rounded-[10px] py-1.5 pl-3 pr-2.5 text-left hover:bg-surface-page ${focusRing}`}
      >
        <span aria-hidden="true" className={`inline-flex h-[18px] w-[18px] flex-none items-center justify-center rounded-pill text-[11px] font-bold ${mark}`}>
          {done ? '✓' : needed ? <span className="h-2 w-2 rounded-pill bg-status-waiting-mark" /> : ''}
        </span>
        <span className="flex-none font-semibold text-content-primary max-[860px]:flex-1">{title}</span>
        <span className={`min-w-0 flex-1 truncate text-right text-caption text-content-muted max-[860px]:hidden ${open ? 'invisible' : ''}`}>{summary}</span>
        <ChevronDown aria-hidden="true" size={16} className={`flex-none text-content-muted transition-transform duration-state ease-standard ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <fieldset disabled={locked} className="flex min-w-0 flex-col gap-field px-3 pb-3 pt-1">{children}</fieldset>}
    </section>
  );
}

function whenSummary(form) {
  const guests = hasGuests(form) ? `${form.guests} guests` : 'guests needed';
  const day = form.startDate
    ? new Date(`${form.startDate}T12:00:00`).toLocaleDateString('en-GB', SHORT_DATE).replace(',', '')
    : 'No date';
  return `${day}, ${form.startTime} to ${form.endTime}, ${guests}`;
}

function CheckRow({ label, checked, onChange }) {
  return (
    <label className="flex min-h-control cursor-pointer items-center gap-2 rounded-control border border-line-subtle px-2.5 py-1.5 text-content-primary">
      <input type="checkbox" checked={checked} onChange={onChange} className="h-[18px] w-[18px] flex-none accent-[rgb(var(--color-action-primary))]" />
      <span>{label}</span>
    </label>
  );
}

/** Drafts autosave; live event details wait for an explicit update. */
export default function EventPanel({
  api, draft, venueResources, artistResources, serviceResources, initialSection, onSaved, onRequestsChanged, onClose,
  onOpenRunOfShow, wide, onWideChange,
}) {
  const [profile, setProfile] = useState(null);
  const profileTrigger = useRef(null);
  const closeProfile = () => {
    flushSync(() => setProfile(null));
    if (profileTrigger.current?.isConnected) profileTrigger.current.focus();
    else [...panelRef.current.querySelectorAll('[data-provider]')].find((row) => row.dataset.provider === profile?.display_name)?.querySelector('button')?.focus();
  };
  const openProfile = (resource, trigger) => {
    profileTrigger.current = trigger;
    setProfile(resource);
    onWideChange(true);
  };
  const [counterChoice, setCounterChoice] = useState(null);
  const [form, setForm] = useState(() => formFromDraft(draft));
  const [section, setSection] = useState(initialSection);
  const [moreOpen, setMoreOpen] = useState(false);
  const pendingUploads = useRef([]);
  const [uploadNotes, setUploadNotes] = useState({});
  const [venues, setVenues] = useState([]);
  const [addressOnlyVenue, setAddressOnlyVenue] = useState('');
  const [regionFrom, setRegionFrom] = useState('');
  // Only a province Attica filled in may be replaced. One the organizer chose stays.
  const regionIsFilled = useRef(false);
  const regionNow = useRef(form.region);
  regionNow.current = form.region;
  const searchTurn = useRef(0);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [updatedForm, setUpdatedForm] = useState(null);
  const [publishError, setPublishError] = useState('');
  const nameRef = useRef(null);
  const panelRef = useRef(null);
  const reviewRef = useRef(null);
  const published = draft.status === 'published';
  const liveEventId = draft?.data?.published_event_id;
  const { requests, refresh } = useEventRequests(api, draft.id, liveEventId);
  const [requestError, setRequestError] = useState('');
  const [busyProvider, setBusyProvider] = useState(null);
  const [holding, setHolding] = useState(false);
  const [bookingHeld, setBookingHeld] = useState(false);
  const reservedCount = useReservedCount(api, published ? liveEventId : null);
  const requestSignature = requests.map((item) => `${item.id}:${item.status}:${item.workflow_state}`).join(',');

  // The calendar's status letters follow every change a row makes or a provider sends.
  useEffect(() => {
    onRequestsChanged?.();
  }, [requestSignature, onRequestsChanged]);
  const stepsRef = useRef(draft?.data?.steps || {});

  const persist = useCallback(async (values) => {
    const steps = stepsFromForm(values, stepsRef.current);
    const { data } = await api.patch(`/api/events/event-drafts/${draft.id}/`, { data: { steps } });
    stepsRef.current = data?.data?.steps || steps;
    onSaved(data);
  }, [api, draft.id, onSaved]);

  // A draft from before this screen has no ticket section, so its shown defaults are saved now.
  const { status, flush } = useAutosave(form, persist, draft.status !== 'published' && !draft?.data?.steps?.step5, !published);
  const missing = useMemo(() => missingFrom(form), [form]);

  const set = (key) => (event) => {
    const { value } = event.target;
    setForm((current) => ({ ...current, [key]: value }));
  };
  const setChecked = (key) => (event) => {
    const { checked } = event.target;
    setForm((current) => ({ ...current, [key]: checked }));
  };
  const toggle = (id) => () => setSection((current) => (current === id ? '' : id));
  const toggleFeature = (name) => setForm((current) => ({
    ...current,
    features: current.features.includes(name)
      ? current.features.filter((item) => item !== name)
      : [...current.features, name],
  }));

  const close = async () => {
    if (await flush() === false) return;
    onClose();
  };

  const closeReview = () => {
    flushSync(() => setReviewOpen(false));
    // Desktop and phone each have their own button, and only one of them is showing.
    [...panelRef.current.querySelectorAll('[data-review-button]')].find((button) => button.offsetParent)?.focus();
  };

  const onKeyDown = (event) => {
    if (event.key === 'Tab' && reviewOpen) {
      // The review covers the panel, so Tab stays on what can be seen.
      const stops = [...reviewRef.current.querySelectorAll('button:not([disabled])')];
      const first = stops[0];
      const last = stops[stops.length - 1];
      const inside = reviewRef.current.contains(document.activeElement);
      if (!inside || (event.shiftKey && document.activeElement === first)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
      return;
    }
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    if (publishing) return;
    if (reviewOpen) closeReview();
    else close();
  };

  const openFromReview = (id) => {
    flushSync(() => {
      setReviewOpen(false);
      if (id) setSection(id);
    });
    if (!id) nameRef.current?.focus();
  };

  const publish = async () => {
    setPublishing(true);
    setPublishError('');
    const stored = published
      ? await persist(form).then(() => true, () => false)
      : await flush();
    setUpdatedForm(null);
    if (!stored) {
      setPublishError('Your latest changes could not be saved, so nothing was published. Try again.');
      setPublishing(false);
      return;
    }
    try {
      while (pendingUploads.current.length) {
        const { file, assetType } = pendingUploads.current[0];
        const body = new FormData();
        body.append('file', file);
        body.append('asset_type', assetType);
        await api.post(`/api/events/event-drafts/${draft.id}/assets/`, body);
        pendingUploads.current.shift();
      }
      const { data } = await api.post(`/api/events/event-drafts/${draft.id}/publish/`);
      flushSync(() => {
        onSaved(data);
        setReviewOpen(false);
        if (published) {
          setUpdatedForm(form);
          setUploadNotes({});
        }
      });
      panelRef.current?.querySelector('[data-guest-link]')?.focus();
    } catch (error) {
      const body = error.response?.data;
      const reasons = body && typeof body === 'object'
        ? Object.values(body).flat().filter((reason) => typeof reason === 'string')
        : [];
      setPublishError(reasons.join(' ') || 'This event could not be published. Try again.');
    } finally {
      setPublishing(false);
    }
  };

  // An accepted provider held after going live becomes a booking on a second publish.
  const bookHeld = async () => {
    setRequestError('');
    setBookingHeld(true);
    try {
      const { data } = await api.post(`/api/events/event-drafts/${draft.id}/publish/`);
      onSaved(data);
      await refresh();
      const skipped = data.booking_publish_summary?.skipped_request_ids?.length || 0;
      if (skipped) setRequestError(`${skipped} held ${skipped === 1 ? 'provider was' : 'providers were'} not booked.`);
    } catch (error) {
      setRequestError(requestErrorMessage(error));
    } finally {
      setBookingHeld(false);
    }
  };

  const markRegion = (source) => {
    regionIsFilled.current = Boolean(source);
    setRegionFrom(source);
  };

  const fillRegionFromAddress = (province) => {
    if (regionNow.current && !regionIsFilled.current) return;
    markRegion(province ? 'address' : '');
    setForm((current) => (current.region === province ? current : { ...current, region: province }));
  };

  // A place only counts when Attica's approved venues there all sit in one province.
  const provinceFromVenues = async (address) => {
    for (const place of placesInAddress(address)) {
      const { data } = await api.get('/api/locations/search/', { params: { q: place } });
      const here = (Array.isArray(data) ? data : [])
        .filter((venue) => venue.is_approved && hasPlace(venue.address, place));
      if (here.length) return provinceAgreedBy(here);
    }
    return '';
  };

  const onAddress = (event) => {
    const { value } = event.target;
    setAddressOnlyVenue('');
    setForm((current) => ({ ...current, address: value, venueId: null }));
    const turn = searchTurn.current + 1;
    searchTurn.current = turn;
    const named = provinceNamedIn(value);
    if (named) fillRegionFromAddress(named);
    if (value.trim().length < 2) {
      setVenues([]);
      if (!named) fillRegionFromAddress('');
      return;
    }
    setTimeout(async () => {
      if (searchTurn.current !== turn) return;
      try {
        const { data } = await api.get('/api/locations/search/', { params: { q: value.trim() } });
        // A venue that can be booked already has its own row below.
        const bookable = new Set(venueResources.map((resource) => resource.venue));
        if (searchTurn.current === turn) {
          setVenues(Array.isArray(data)
            ? data.filter((venue) => venue.is_approved && !bookable.has(venue.id)).slice(0, 5)
            : []);
        }
      } catch {
        if (searchTurn.current === turn) setVenues([]);
      }
      if (named || searchTurn.current !== turn) return;
      try {
        const province = await provinceFromVenues(value);
        if (searchTurn.current === turn) fillRegionFromAddress(province);
      } catch {
        // The organizer can still choose a province, so a failed lookup changes nothing.
      }
    }, 250);
  };

  const pickVenue = (venue) => {
    setAddressOnlyVenue(venue.name);
    searchTurn.current += 1;
    const province = provinceOfVenue(venue);
    setForm((current) => ({ ...current, address: venueAddress(venue), venueId: null, region: province || current.region }));
    markRegion(province ? 'venue' : '');
    setVenues([]);
  };

  const venuePlace = (resource) => {
    const details = resource.venue_details;
    if (!details) return null;
    return {
      id: details.id,
      address: venueAddress({ name: resource.display_name, address: details.address }),
      province: provinceOfVenue({ address: details.address, region: { name: details.region } }),
    };
  };

  const applyVenuePlace = (resource) => {
    setAddressOnlyVenue('');
    const place = venuePlace(resource);
    if (!place) return;
    searchTurn.current += 1;
    setForm((current) => ({
      ...current,
      address: place.address,
      venueId: place.id,
      region: place.province || current.region,
    }));
    markRegion(place.province ? 'venue' : '');
    setVenues([]);
  };

  const requestProvider = async (resource) => {
    setRequestError('');
    if (!hasGuests(form)) {
      setRequestError('Add the expected guests in When and guests before sending a request.');
      return;
    }
    if (!endsAfterStart(form)) {
      setRequestError('Set an end after the start in When and guests before sending a request.');
      return;
    }
    if (navigator.onLine === false) {
      setRequestError('You are offline. Your inputs are still here. Reconnect, then use Request or Request again for this provider.');
      return;
    }
    setBusyProvider(resource.id);
    try {
      const stored = await flush();
      if (stored === false) {
        setRequestError('Your latest changes could not be saved, so no request was sent. Your inputs are still here. Use Request or Request again for this provider to retry saving and sending.');
        return;
      }
      await api.post('/api/scheduling/requests/create/', {
        ...(published ? { event_id: liveEventId } : { event_draft_id: draft.id }),
        resource_id: resource.id,
        start_at: toUtcMoment(form.startDate, form.startTime),
        end_at: toUtcMoment(form.endDate, form.endTime),
        attendee_count: Number(form.guests),
      });
      if (!published && !form.address.trim()) applyVenuePlace(resource);
      await refresh();
    } catch (error) {
      setRequestError(requestErrorMessage(error));
    } finally {
      setBusyProvider(null);
    }
  };

  const answerRequest = async (request, path, body = {}) => {
    setRequestError('');
    setBusyProvider(request.resource);
    try {
      await api.post(path, body);
      if (body.move_event_time) {
        const { data } = await api.get(`/api/events/event-drafts/${draft.id}/`);
        setForm(formFromDraft(data));
        onSaved(data);
      }
      await refresh();
    } catch (error) {
      setRequestError(requestErrorMessage(error));
      await refresh();
    } finally {
      setBusyProvider(null);
    }
  };

  const withdrawRequest = (request) => answerRequest(request, `/api/scheduling/requests/${request.id}/withdraw/`);
  const acceptNewTime = (request) => {
    const differs = new Date(request.counter_start_at).getTime() !== new Date(toUtcMoment(form.startDate, form.startTime)).getTime()
      || new Date(request.counter_end_at).getTime() !== new Date(toUtcMoment(form.endDate, form.endTime)).getTime();
    if (differs) setCounterChoice(request);
    else answerRequest(request, `/api/scheduling/requests/${request.id}/accept-counter/`);
  };
  const confirmCounter = (moveEventTime) => {
    const request = counterChoice;
    setCounterChoice(null);
    answerRequest(request, `/api/scheduling/requests/${request.id}/accept-counter/`, { move_event_time: moveEventTime });
  };
  const rejectNewTime = (request) => answerRequest(request, `/api/scheduling/requests/${request.id}/reject-counter/`);
  const letGo = (request) => answerRequest(request, `/api/scheduling/checkout-sessions/${request.checkout_session}/release/`);

  // One checkout session per request, so letting go of one row leaves the others held.
  const holdRequests = async (toHold) => {
    setRequestError('');
    setHolding(true);
    const failed = [];
    for (const request of toHold) {
      try {
        await api.post('/api/scheduling/checkout-sessions/start/', {
          event_draft_id: request.event_draft,
          request_ids: [request.id],
        });
      } catch (error) {
        failed.push(`${request.resource_display_name}: ${requestErrorMessage(error)}`);
      }
    }
    await refresh();
    setHolding(false);
    if (failed.length) setRequestError(failed.join(' '));
  };

  const providerRow = (resource, request) => {
    const status = statusOfRequest(request);
    const busy = busyProvider === resource.id;
    const place = venuePlace(resource);
    const proposal = status === 'counter' ? proposalWords(request, resource.listed_price) : null;
    const actionsByStatus = {
      none: [{ label: 'Request', onClick: () => requestProvider(resource), busy }],
      pending: [{ label: 'Withdraw', onClick: () => withdrawRequest(request), busy }],
      declined: [{ label: 'Request again', onClick: () => requestProvider(resource), busy }],
      expired: [{ label: 'Request again', onClick: () => requestProvider(resource), busy }],
      withdrawn: [{ label: 'Request again', onClick: () => requestProvider(resource), disabled: true }],
      counter: [
        { label: proposal?.accept, onClick: () => acceptNewTime(request), busy },
        { label: 'Reject', onClick: () => rejectNewTime(request), disabled: busy },
        { label: 'Withdraw', variant: 'quiet', onClick: () => withdrawRequest(request), disabled: busy },
      ],
      approved: request?.event_draft && !(published && resource.requires_deposit)
        ? [{ label: 'Hold slot', onClick: () => holdRequests([request]), busy: holding }]
        : [],
      held: request?.checkout_session ? [{ label: 'Let go', onClick: () => letGo(request), busy }] : [],
      deposit: request?.checkout_session ? [{ label: 'Let go', onClick: () => letGo(request), busy }] : [],
      ended: request?.event_draft && !(published && resource.requires_deposit)
        ? [{ label: 'Hold again', onClick: () => holdRequests([request]), busy: holding }]
        : [],
    };
    const actions = [...(actionsByStatus[status] || [])];
    if (!published && place && isLiveStatus(status) && form.address.trim() !== place.address) {
      actions.push({ label: 'Use this address', variant: 'quiet', onClick: () => applyVenuePlace(resource) });
    }
    const facts = [place?.province, resource.venue_details?.capacity ? `holds ${resource.venue_details.capacity}` : ''];
    const rate = request?.counter_rate ? ` for ${money(request.counter_rate)}` : '';
    const noteKey = resource.requires_deposit && ['approved', 'ended'].includes(status) ? 'deposit' : status;
    const note = status === 'counter'
      ? `Proposes ${windowText(request, form.startDate)}${rate}.`
      : (published && LIVE_ROW_NOTES[noteKey]) || ROW_NOTES[noteKey];
    return {
      name: resource.display_name,
      photo: ['artist', 'vendor'].includes(resource.resource_type) ? resource.photo_url : undefined,
      status,
      statusLabel: proposal?.status,
      detail: [...facts, priceText(resource, request, status, form.startDate)].filter(Boolean).join(', '),
      note,
      actions,
    };
  };

  useEffect(() => () => { searchTurn.current += 1; }, []);

  const upload = (assetType) => async (event) => {
    const setUploadNote = (note) => setUploadNotes((current) => ({ ...current, [assetType]: note }));
    const files = [...event.target.files];
    event.target.value = '';
    const tooLarge = files.filter((file) => file.size > MAX_UPLOAD_BYTES);
    if (tooLarge.length) {
      setUploadNote(`${tooLarge[0].name} is over the 50 MB limit.`);
      return;
    }
    if (published) {
      pendingUploads.current.push(...files.map((file) => ({ file, assetType })));
      setUpdatedForm(null);
      setUploadNote('Ready to upload when you press Update live event.');
      return;
    }
    setUploadNote('Uploading');
    try {
      let latest = null;
      for (const file of files) {
        const body = new FormData();
        body.append('file', file);
        body.append('asset_type', assetType);
        ({ data: latest } = await api.post(`/api/events/event-drafts/${draft.id}/assets/`, body));
      }
      if (latest) onSaved(latest);
      const count = latest?.assets?.filter((asset) => asset.asset_type === assetType).length ?? files.length;
      setUploadNote(`${count} ${count === 1 ? 'file' : 'files'} uploaded.`);
    } catch {
      setUploadNote('The upload failed. Try again.');
    }
  };

  const whenDone = hasGuests(form) && endsAfterStart(form);
  const aboutDone = Boolean(form.description.trim());
  const whereDone = Boolean(form.region && form.address.trim());
  const priceWrong = Number(form.price) < 0;
  const requestsByResource = requestByResource(requests);
  const resourceById = new Map(
    [...venueResources, ...artistResources, ...serviceResources].map((resource) => [resource.id, resource]),
  );
  // Holding a provider that requires a deposit cannot produce a booking until a payment step exists.
  const unheld = [...requestsByResource.values()].filter((request) => (
    request.event_draft
    && ['approved', 'ended'].includes(statusOfRequest(request))
    && !resourceById.get(request.resource)?.requires_deposit
  ));
  // An address filled in from a venue is not a search, so the other venues stay listed.
  const liveRequests = [...requestsByResource.values()];
  const heldToBook = published
    ? liveRequests.filter((request) => request.event_draft && statusOfRequest(request) === 'held')
    : [];
  const depositHeld = liveRequests.filter((request) => statusOfRequest(request) === 'deposit').length;
  const reviewRows = liveRequests
    .map((request) => {
      const status = statusOfRequest(request);
      const resource = resourceById.get(request.resource);
      const price = request.counter_rate ?? resource?.listed_price;
      const priceWords = price ? ` for ${money(price)}` : '';
      const needsDeposit = resource?.requires_deposit && ['approved', 'ended'].includes(status);
      const proposal = status === 'counter' ? proposalWords(request, resource?.listed_price) : null;
      const outcome = proposal
        ? `Needs your reply to ${proposal.reply}.`
        : (status === 'held'
          ? `Becomes a booking ${request.counter_start_at ? `at ${windowText(request, form.startDate)}` : 'when you publish'}${priceWords}.`
          : REVIEW_OUTCOMES[needsDeposit ? 'deposit' : status]);
      // A provider's agreed time can differ from the event's, and guests only see the event's.
      const eventStart = new Date(`${form.startDate}T${form.startTime}`);
      const eventEnd = new Date(`${form.endDate}T${form.endTime}`);
      const outside = request.counter_start_at && ACCEPTED_STATUSES.includes(status)
        && (new Date(request.counter_start_at) < eventStart || new Date(request.counter_end_at) > eventEnd);
      const warning = outside
        ? `Agreed ${windowText(request, form.startDate)}, outside your event's ${form.startTime} to ${form.endTime}`
        : '';
      return { id: request.id, name: request.resource_display_name, status, statusLabel: proposal?.status, outcome, warning };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
  // A listed venue carries its own province. Any other address needs one chosen by hand.
  const typedAddress = form.address.trim().toLowerCase();
  const listedVenueMatches = venueResources.some((resource) => (
    `${resource.display_name} ${resource.venue_details?.address || ''}`.toLowerCase().includes(typedAddress)
  ));
  const peopleStatuses = [...artistResources, ...serviceResources]
    .map((resource) => statusOfRequest(requestsByResource.get(resource.id)));
  const peopleLive = peopleStatuses.filter(isLiveStatus).length;
  const peopleWaiting = peopleStatuses.filter((item) => ['pending', 'counter'].includes(item)).length;
  const peopleAccepted = peopleStatuses.filter((item) => ACCEPTED_STATUSES.includes(item)).length;
  const peopleSummary = peopleLive
    ? [peopleAccepted ? `${peopleAccepted} accepted` : '', peopleWaiting ? `${peopleWaiting} waiting` : ''].filter(Boolean).join(', ')
    : 'Optional';
  const requestAlert = requestError
    ? <p role="alert" className="rounded-control bg-status-danger-surface px-3 py-2.5 text-status-danger-content">{requestError}</p>
    : null;
  const revenue = hasGuests(form)
    ? `R ${(Number(form.guests) * Number(form.price || 0)).toLocaleString('en-ZA')}`
    : 'Add the expected guests';
  const scheduleWrong = Boolean(form.endDate && form.endTime) && !endsAfterStart(form);

  return (
    <aside
      ref={panelRef}
      aria-label="Event details"
      onKeyDown={onKeyDown}
      className="relative z-[6] flex min-h-0 min-w-0 flex-col border-l border-line-subtle bg-surface-card shadow-floating max-[1392px]:absolute max-[1392px]:inset-y-0 max-[1392px]:right-0 max-[1392px]:z-30 max-[1392px]:w-[min(540px,100%)] max-[860px]:fixed max-[860px]:inset-0 max-[860px]:z-[55] max-[860px]:w-full max-[860px]:border-l-0"
    >
      {counterChoice && <div role="dialog" aria-label="Counter-offer time" className="p-4 bg-surface-card text-content-primary">
        <p>The provider offered a different time. Move your event to it?</p>
        <Button onClick={() => confirmCounter(true)}>Move the event</Button>
        <Button variant="secondary" onClick={() => confirmCounter(false)}>Keep the event's time</Button>
        <Button variant="quiet" onClick={() => setCounterChoice(null)}>Cancel</Button>
      </div>}
      <div className="flex flex-none flex-col gap-1.5 border-b border-line-subtle py-2 pl-4 pr-3">
        <div className="flex items-center gap-2">
          <Button variant="quiet" className="max-[1392px]:hidden" onClick={() => { if (wide && profile) closeProfile(); onWideChange(!wide); }}>{wide ? 'Show the calendar' : 'Widen details'}</Button>
          <input
            ref={nameRef}
            disabled={published}
            type="text"
            maxLength={70}
            aria-label="Event name"
            placeholder="Name your event"
            value={form.name}
            onChange={set('name')}
            className={`-ml-2 min-h-control min-w-0 flex-1 rounded-control border border-transparent bg-transparent px-2 py-1 text-xl font-semibold text-content-primary hover:bg-surface-muted ${focusRing}`}
          />
          <button
            type="button"
            aria-label="Close event details"
            onClick={close}
            className={`inline-flex h-control w-control flex-none items-center justify-center rounded-pill text-content-muted hover:bg-surface-muted ${focusRing}`}
          >
            <X aria-hidden="true" size={18} />
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span role="status" className={`rounded-pill px-2.5 py-0.5 text-caption font-medium ${published ? 'bg-status-success-surface text-status-success-content' : SAVE_LOOKS[status]}`}>{published ? (updatedForm === form ? 'Updated' : 'Published') : SAVE_LABELS[status]}</span>
          {status === 'error' && <Button variant="quiet" onClick={flush}>Try again</Button>}
          {!published && (
            <button
              type="button"
              onClick={() => { if (missing[0]?.section) setSection(missing[0].section); }}
              className={`min-h-8 rounded-pill px-3 py-0.5 text-[13px] font-semibold ${missing.length ? 'bg-status-waiting-surface text-status-waiting-content' : 'cursor-default bg-status-success-surface text-status-success-content'} ${focusRing}`}
            >
              {missing.length ? `${missing.length} ${missing.length === 1 ? 'detail' : 'details'} left` : 'Ready to publish'}
            </button>
          )}
          {onOpenRunOfShow && (
            <Button data-ros-button variant="secondary" className="ml-auto" onClick={onOpenRunOfShow}>Run of show</Button>
          )}
          {(
            <Button data-review-button className={`max-[860px]:hidden ${onOpenRunOfShow ? '' : 'ml-auto'}`} state={publishing ? 'loading' : 'idle'} loadingLabel="Updating" onClick={published ? publish : () => setReviewOpen(true)}>{published ? 'Update live event' : 'Review and publish'}</Button>
          )}
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1">
      <div className={`flex min-h-0 min-w-0 flex-1 flex-col gap-1.5 overflow-y-auto px-3 pb-4 pt-2 ${profile ? 'max-[1392px]:invisible' : ''}`}>
        {status === 'error' && (
          <p role="alert" className="rounded-control bg-status-danger-surface px-3 py-2.5 text-status-danger-content">
            Your latest changes are still here but have not been saved. Check your connection, then use Try again above. Keep this panel open until the draft is saved.
          </p>
        )}
        {published && (
          <div role="status" className="flex flex-none flex-wrap items-center justify-between gap-2 rounded-[10px] bg-status-waiting-surface py-2 pl-3 pr-2 font-medium text-status-waiting-content">
            <span>You are editing a live event. Guests see your changes when you press Update live event.</span>
            {liveEventId && (
              <Link data-guest-link to={`/events/${liveEventId}`} className={`inline-flex min-h-control items-center rounded-pill border border-line-control bg-surface-card px-control-x text-label text-content-primary hover:bg-surface-muted ${focusRing}`}>
                Open guest page
              </Link>
            )}
          </div>
        )}
        {published && publishError && <p role="alert" className="rounded-control bg-status-danger-surface px-3 py-2.5 text-status-danger-content">{publishError}</p>}
        {heldToBook.length > 0 && (
          <div className="flex flex-none items-center justify-between gap-2.5 rounded-[10px] bg-status-progress-surface py-[7px] pl-3 pr-2 font-medium text-status-progress-content">
            <span>{`${heldToBook.length} held. Book ${heldToBook.length === 1 ? 'it' : 'them'} on your live event.`}</span>
            <Button state={bookingHeld ? 'loading' : 'idle'} loadingLabel="Booking" onClick={bookHeld}>
              {heldToBook.length === 1 ? 'Book held provider' : `Book ${heldToBook.length} held providers`}
            </Button>
          </div>
        )}
        {unheld.length > 0 && (
          <div className="flex flex-none items-center justify-between gap-2.5 rounded-[10px] bg-status-progress-surface py-[7px] pl-3 pr-2 font-medium text-status-progress-content">
            <span>{`${unheld.length} accepted. Hold ${unheld.length === 1 ? 'the slot' : 'their slots'} so ${unheld.length === 1 ? 'it becomes a booking' : 'they become bookings'}.`}</span>
            <Button state={holding ? 'loading' : 'idle'} loadingLabel="Holding" onClick={() => holdRequests(unheld)}>
              {unheld.length === 1 ? 'Hold slot' : `Hold all ${unheld.length}`}
            </Button>
          </div>
        )}
        <Section title="When and guests" summary={whenSummary(form)} done={whenDone} needed={!whenDone} open={section === 'when'} onToggle={toggle('when')}>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Start date" type="date" value={form.startDate} onChange={set('startDate')} style={{ padding: '8px 6px' }} />
            <Field label="Start time" type="time" value={form.startTime} onChange={set('startTime')} style={{ padding: '8px 6px' }} />
            <Field label="End date" type="date" value={form.endDate} onChange={set('endDate')} style={{ padding: '8px 6px' }} />
            <Field label="End time" type="time" value={form.endTime} onChange={set('endTime')} style={{ padding: '8px 6px' }} />
          </div>
          {published && requests.some((request) => statusOfRequest(request) === 'booked') && <p className="text-caption text-content-muted">Providers already booked keep their agreed times.</p>}
          {scheduleWrong && <p role="alert" className="text-caption text-status-danger-content">The event must end after it starts.</p>}
          <Field label="Expected guests" type="number" min="1" placeholder="e.g., 200" hint="Sent with every booking request." autoFocus={!hasGuests(form)} value={form.guests} onChange={set('guests')} />
          {!published && <div className="flex justify-end"><Button variant="secondary" onClick={() => setSection('about')}>Next: About</Button></div>}
        </Section>

        <Section title="About the event" summary={aboutDone ? form.type || form.description : 'Needed to publish'} done={aboutDone} needed={!aboutDone} open={section === 'about'} onToggle={toggle('about')}>
          <Field as="textarea" label="Description" rows={3} autoFocus placeholder="What makes your event special?" value={form.description} onChange={set('description')} />
          <div>
            <span className="mb-label block text-label text-content-primary">Event type</span>
            <div className="flex flex-wrap gap-1.5">
              {EVENT_TYPES.map((name) => {
                const on = form.type === name;
                return (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setForm((current) => ({ ...current, type: on ? '' : name }))}
                    className={`min-h-10 rounded-pill border px-3 py-1.5 text-label ${on ? 'border-action-primary bg-action-primary-subtle text-action-primary-hover' : 'border-line-control bg-surface-card text-content-primary hover:bg-surface-muted'} ${focusRing}`}
                  >
                    {name}
                  </button>
                );
              })}
            </div>
          </div>
          <Button variant="quiet" className="-ml-2 self-start" aria-expanded={moreOpen} onClick={() => setMoreOpen((open) => !open)}>
            {moreOpen ? 'Hide extras' : '+ Photos, genres and extras'}
          </Button>
          {moreOpen && (
            <>
              <div className="grid grid-cols-2 gap-field max-[420px]:grid-cols-1">
                <Field label="Photos and video" type="file" accept="image/*,video/*" multiple hint={uploadNotes.media || 'The first two images become the poster and banner. Up to 50 MB each.'} onChange={upload('media')} style={{ padding: 8 }} />
                <Field label="Promo video URL" type="url" placeholder="https://youtube.com/watch?v=..." value={form.video} onChange={set('video')} />
              </div>
              <div className="grid grid-cols-2 gap-field max-[420px]:grid-cols-1">
                <Field label="Genres" placeholder="e.g., Amapiano, R&B" value={form.genres} onChange={set('genres')} />
                <Field label="Tags or keywords" placeholder="e.g., Outdoor" value={form.tags} onChange={set('tags')} />
              </div>
              <Field label="Theme or style" placeholder="e.g., Black Tie, Bohemian" value={form.theme} onChange={set('theme')} />
              <fieldset>
                <legend className="mb-label block text-label text-content-primary">What does your event offer?</legend>
                <div className="grid grid-cols-2 gap-1.5 max-[420px]:grid-cols-1">
                  {FEATURES.map((name) => (
                    <CheckRow key={name} label={name} checked={form.features.includes(name)} onChange={() => toggleFeature(name)} />
                  ))}
                </div>
              </fieldset>
              <Field as="textarea" label="Additional notes" rows={2} placeholder="Parking, entry instructions and so on" value={form.notes} onChange={set('notes')} />
            </>
          )}
          {!published && <div className="flex justify-end"><Button variant="secondary" onClick={() => setSection('where')}>Next: Where</Button></div>}
        </Section>

        <Section title="Where" summary={whereDone ? form.address : 'Needed to publish'} done={whereDone} needed={!whereDone} open={section === 'where'} onToggle={toggle('where')}>
          <fieldset className="min-w-0">
          <div className="grid grid-cols-2 gap-field max-[420px]:grid-cols-1">
            <Field label="Address" autoFocus placeholder="Type a venue or address" autoComplete="off" hint={addressOnlyVenue ? `No request will be sent to ${addressOnlyVenue}. Choose from the venues listed for booking below to send a request.` : undefined} value={form.address} onChange={onAddress} />
            <Field as="select" label="Province" hint={REGION_HINTS[regionFrom]} value={form.region} onChange={(event) => { markRegion(''); set('region')(event); }}>
              <option value="">Select a province</option>
              {PROVINCES.map((name) => <option key={name} value={name}>{name}</option>)}
            </Field>
          </div>
          </fieldset>
          {venues.length > 0 && (
            <div role="group" aria-label="Listed venues" className="flex flex-col gap-1">
              {venues.map((venue) => (
                <button key={venue.id} type="button" onClick={() => pickVenue(venue)} className={`rounded-control border border-line-subtle px-3 py-2 text-left hover:bg-surface-muted ${focusRing}`}>
                  <span className="block text-label text-content-primary">{venue.name}</span>
                  <span className="block text-caption text-content-muted">{venue.address}</span>
                  <span className="block text-caption text-content-muted">Cannot be booked on Attica. Only fills in the address.</span>
                </button>
              ))}
            </div>
          )}
          {form.address.trim() && (
            <div role="img" aria-label={`The address on the map: ${form.address}`} className="relative h-[84px] overflow-hidden rounded-control border border-line-subtle bg-surface-muted bg-[linear-gradient(rgb(var(--color-line-subtle))_1px,transparent_1px),linear-gradient(90deg,rgb(var(--color-line-subtle))_1px,transparent_1px)] bg-[length:28px_28px]">
              <span className="absolute left-1/2 top-1/2 max-w-[92%] -translate-x-1/2 -translate-y-1/2 truncate rounded-pill bg-surface-inverse px-3 py-1 text-caption font-semibold text-content-inverse shadow-floating">{form.address}</span>
            </div>
          )}
          {typedAddress && !form.region && !form.venueId && !listedVenueMatches && (
            <p className="text-caption text-content-muted">Your own address works, so pick its province.</p>
          )}
          {requestAlert}
          <ProviderPicker api={api} initialTab="venue" form={form} resources={resourceById} requests={requestsByResource} rowProps={providerRow} onOpen={openProfile} onPickVenue={pickVenue} />
          {!published && <div className="flex justify-end"><Button variant="secondary" onClick={() => setSection('people')}>Next: Artists and services</Button></div>}
        </Section>

        <Section title="Artists and Services" summary={peopleSummary} done={peopleLive > 0} needed={false} open={section === 'people'} onToggle={toggle('people')}>
          {requestAlert}
          <p className="text-caption text-content-muted">{`Each request asks for ${hasGuests(form) ? `${form.guests} guests` : 'the guest count'} in this event's time window.`}</p>
          <ProviderPicker api={api} initialTab="artist" form={form} resources={resourceById} requests={requestsByResource} rowProps={providerRow} onOpen={openProfile} onPickVenue={pickVenue} />
          {!published && <div className="flex justify-end"><Button variant="secondary" onClick={() => setSection('tickets')}>Next: Tickets</Button></div>}
        </Section>

        <Section title="Tickets" summary={`${reservedCount !== null ? `${reservedCount} reserved, ` : ''}R ${form.price || 0}, up to ${form.maxTickets} each, ${REFUND_SHORT[form.refund] || 'refund set'}`} done needed={false} open={section === 'tickets'} locked={published} onToggle={toggle('tickets')}>
          {reservedCount !== null && (
            <div>
              <span className="mb-label block text-label text-content-primary">Tickets so far</span>
              <p className="text-xl font-bold leading-tight text-content-primary">{`${reservedCount} reserved`}</p>
            </div>
          )}
          <p className="rounded-control bg-surface-muted px-3 py-2.5 text-content-body">Buyers reserve a ticket for now. There is no payment step in this version.</p>
          <div className="grid grid-cols-2 gap-field">
            <Field label="Ticket price (ZAR)" type="number" min="0" error={priceWrong ? 'The ticket price cannot be negative.' : undefined} value={form.price} onChange={set('price')} />
            <Field label="Most tickets per buyer" type="number" min="1" value={form.maxTickets} onChange={set('maxTickets')} />
          </div>
          <div>
            <span className="mb-label block text-label text-content-primary">If every guest buys a ticket</span>
            <p className="text-xl font-bold leading-tight text-content-primary">{revenue}</p>
          </div>
          <Field as="select" label="Refund policy" value={form.refund} onChange={set('refund')}>
            <option value="full">Full refund (up to 24 hours before)</option>
            <option value="partial">Partial refund</option>
            <option value="none">No refunds</option>
            <option value="custom">Custom policy</option>
          </Field>
          {form.refund === 'custom' && <Field as="textarea" label="Your refund policy" rows={2} value={form.customPolicy} onChange={set('customPolicy')} />}
          <div className="grid grid-cols-2 gap-1.5 max-[420px]:grid-cols-1">
            <CheckRow label="Assigned seating" checked={form.seated} onChange={setChecked('seated')} />
            <CheckRow label="Age restricted (18+)" checked={form.age} onChange={setChecked('age')} />
            <CheckRow label="Invite-only access" checked={form.invite} onChange={setChecked('invite')} />
          </div>
          {form.seated && <Field label="Seating chart" type="file" accept="image/*,application/pdf" hint={uploadNotes.seating_chart || 'A PDF or image. A new chart replaces the last one.'} onChange={upload('seating_chart')} style={{ padding: 8 }} />}
        </Section>
      </div>

      {profile && <ProviderProfile key={profile.id} api={api} resource={profile} rowProps={providerRow} request={requestsByResource.get(profile.id)} requestAlert={requestAlert} flush={flush} onClose={closeProfile} />}
      </div>
      {(
        <div className="flex-none border-t border-line-subtle bg-surface-card px-3 py-2 min-[861px]:hidden">
          <Button data-review-button className="w-full" state={publishing ? 'loading' : 'idle'} loadingLabel="Updating" onClick={published ? publish : () => setReviewOpen(true)}>{published ? 'Update live event' : 'Review and publish'}</Button>
        </div>
      )}

      {reviewOpen && (
        <div ref={reviewRef} role="dialog" aria-labelledby="publish-title" className="absolute inset-0 z-10 flex flex-col gap-field overflow-y-auto bg-surface-card px-4 pb-3.5 pt-[18px]">
          <h2 id="publish-title" className="text-xl font-semibold text-content-primary">Ready to publish?</h2>
          <p>Publishing makes your event visible. You can keep booking providers afterwards.</p>
          {missing.length > 0 && (
            <div role="alert" className="rounded-control bg-status-danger-surface px-3 py-2.5 text-status-danger-content">
              <p>Add {joinWords(missing.map((item) => item.what))} before publishing.</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {missingBySection(missing).map((group) => (
                  <button key={group.section} type="button" onClick={() => openFromReview(group.section)} className={`min-h-10 rounded-pill border border-line-control bg-surface-card px-3 py-1.5 text-left text-label text-content-primary hover:bg-surface-muted ${focusRing}`}>
                    {group.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          {publishError && <p role="alert" className="rounded-control bg-status-danger-surface px-3 py-2.5 text-status-danger-content">{publishError}</p>}
          {unheld.length > 0 && (
            <div role="alert" className="rounded-control bg-status-waiting-surface px-3 py-2.5 text-status-waiting-content">
              <p>{`${unheld.length} accepted ${unheld.length === 1 ? 'provider has' : 'providers have'} no hold and will not be booked if you publish now.`}</p>
              <Button variant="secondary" className="mt-2" state={holding ? 'loading' : 'idle'} loadingLabel="Holding" onClick={() => holdRequests(unheld)}>
                {unheld.length === 1 ? 'Hold slot' : `Hold all ${unheld.length}`}
              </Button>
            </div>
          )}
          {depositHeld > 0 && (
            <p role="alert" className="rounded-control bg-status-waiting-surface px-3 py-2.5 text-status-waiting-content">
              {`${depositHeld} held ${depositHeld === 1 ? 'provider requires' : 'providers require'} a deposit and will not be booked if you publish now.`}
            </p>
          )}
          {reviewRows.map((row) => (
            <div key={row.id} data-review-provider={row.name} className="flex flex-wrap items-center justify-between gap-1.5 border-t border-line-subtle py-2">
              <div>
                <div className="font-medium text-content-primary">{row.name}</div>
                <div className="text-caption text-content-muted">{row.outcome}</div>
                {row.warning && <div className="mt-1 text-caption font-medium text-status-waiting-content">{row.warning}</div>}
              </div>
              <span className="flex flex-wrap items-center gap-2">
                <StatusChip status={row.status} label={row.statusLabel} />
                {row.warning && (
                  <Button variant="secondary" aria-label={`Change event time, ${row.name}`} onClick={() => openFromReview('when')}>
                    Change event time
                  </Button>
                )}
              </span>
            </div>
          ))}
          {reviewRows.length === 0 && <p className="rounded-control bg-surface-muted px-3 py-2.5 text-content-body">No provider has been requested yet.</p>}
          <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-line-subtle py-2">
            <div>
              <div className="font-medium text-content-primary">Tickets</div>
              <div className="text-caption text-content-muted">{`R ${form.price || 0}, up to ${form.maxTickets} each, ${REFUND_SHORT[form.refund] || 'refund set'}`}</div>
            </div>
            <Button variant="secondary" onClick={() => openFromReview('tickets')}>Change</Button>
          </div>
          <div className="flex flex-wrap justify-end gap-inline">
            <Button variant="secondary" autoFocus disabled={publishing} onClick={closeReview}>Keep editing</Button>
            <Button state={publishing ? 'loading' : 'idle'} loadingLabel="Publishing" disabled={missing.length > 0} onClick={publish}>Publish now</Button>
          </div>
        </div>
      )}
    </aside>
  );
}
