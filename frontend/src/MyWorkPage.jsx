import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Link, useNavigate, useSearchParams} from 'react-router-dom';
import {useAuth} from './AuthContext';
import {Button} from './components/ui';
import {focusRing} from './components/ui/classes';
import {SkeletonLines} from './components/ui/StateContent';
import {PROVIDER_STATUS, STATUS_LOOKS, statusOfRequest, requestByResource} from './components/workspace/providerStatus';
import {workspaceDraftPath} from './components/workspace/resumeLink';
import './my-work.css';

/*
 * The organizer's My work screen, built from the saved design
 * artifacts/notes/the-design-system/other-screens-design/My-Work.dc.html.
 * Every link goes to a route App.jsx already has.
 */

const FEEDS = {
    events: {url: '/api/events/my-events/', label: 'your events'},
    requests: {url: '/api/scheduling/requests/?role=organizer', label: 'booking requests', list: true},
    bookings: {url: '/api/scheduling/bookings/?role=organizer', label: 'bookings', list: true},
    chat: {url: '/api/chat/bookings/?role=organizer', label: 'chat bookings', list: true},
};
const FEED_NAMES = Object.keys(FEEDS);

const STATUSES = {
    ...PROVIDER_STATUS,
    draft: {label: 'Draft', look: 'neutral'},
    live: {label: 'Live', look: 'success'},
    progress: {label: 'In progress', look: 'progress'},
    completed: {label: 'Completed', look: 'neutral'},
    cancelled: {label: 'Cancelled', look: 'neutral'},
    unsent: {label: 'Not sent yet', look: 'neutral'},
    successful: {label: 'Successful', look: 'success'},
    rejected: {label: 'Rejected', look: 'danger'},
    reschedule: {label: 'New time asked', look: 'waiting'},
    disputed: {label: 'Disputed', look: 'danger'},
    lapsed: {label: 'Expired', look: 'neutral'},
    unknown: {label: 'Status unknown', look: 'neutral'},
};
// Best first: the status a provider kind shows on a row's summary.
const STATUS_ORDER = ['booked', 'successful', 'progress', 'completed', 'reschedule', 'disputed', 'held', 'deposit', 'approved',
    'ended', 'counter', 'pending', 'unsent', 'declined', 'rejected', 'expired', 'lapsed', 'withdrawn', 'cancelled', 'unknown'];

const KINDS = [['Venue', 'V'], ['Artist', 'A'], ['Services', 'S']];
const KIND_OF_TYPE = {venue: 'Venue', artist: 'Artist', vendor: 'Services', service: 'Services'};
const NEEDS = {
    approved: (name) => `${name} accepted. Hold the slot so it becomes a booking.`,
    counter: (name) => `${name} proposed a change. Accept or reject it.`,
    deposit: (name) => `${name} is held. Pay the deposit to keep it.`,
    ended: (name) => `The hold on ${name} ended. Hold the slot again to keep it.`,
};

const TABS = [['all', 'All'], ['needs', 'Needs you'], ['drafts', 'Drafts'], ['live', 'Live'], ['requests', 'Requests'], ['bookings', 'Bookings']];
const TAB_IDS = TABS.map(([id]) => id);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const BUTTON_BASE = `inline-flex min-h-control items-center justify-center gap-inline rounded-pill px-control-x py-control-y text-label whitespace-nowrap transition-colors duration-state ease-standard ${focusRing}`;
const BUTTON_LOOKS = {
    primary: 'bg-action-primary text-content-inverse hover:bg-action-primary-hover',
    secondary: 'border border-line-control bg-surface-card text-content-primary hover:bg-surface-muted',
    quiet: 'bg-transparent text-content-body hover:bg-surface-muted',
};
const linkLook = (variant = 'secondary') => `${BUTTON_BASE} ${BUTTON_LOOKS[variant]}`;

// ---------------------------------------------------------------- reading the payloads

const asList = (body) => (Array.isArray(body) ? body : Array.isArray(body?.results) ? body.results : []);
const toId = (value) => {
    if (value === null || value === undefined || value === '') return null;
    const raw = typeof value === 'object' ? value.id : value;
    const id = Number(raw);
    return Number.isFinite(id) ? id : null;
};
const first = (...values) => values.find((value) => value !== null && value !== undefined && value !== '');

/** A moment, or null. A date with no time is read as that local day, so it never moves a day. */
function readMoment(value) {
    if (!value || typeof value !== 'string') return null;
    const dayOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (dayOnly) return {date: new Date(Number(dayOnly[1]), Number(dayOnly[2]) - 1, Number(dayOnly[3])), hasTime: false};
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : {date, hasTime: true};
}

const pad = (number) => String(number).padStart(2, '0');
const clockOf = (date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/*
 * A start is {date, at, clock}: date is the calendar day shown, at is the full moment
 * when one is known (else null), and clock is its local time ('' when unknown).
 */
function startFrom(value) {
    const moment = readMoment(value);
    if (!moment) return null;
    return {date: moment.date, at: moment.hasTime ? moment.date : null, clock: moment.hasTime ? clockOf(moment.date) : ''};
}

/** A full moment or null. A day without a time says nothing about the clock. */
function fullMoment(value) {
    const moment = readMoment(value);
    return moment?.hasTime ? moment.date : null;
}
const endFrom = fullMoment;

/**
 * An event's start from the summary API's scheduled_date and scheduled_start_at.
 * The stored calendar day wins, so a time zone never moves the day shown.
 */
function startOf(item) {
    const day = readMoment(item.scheduled_date);
    const at = fullMoment(item.scheduled_start_at);
    if (day) return {date: day.date, at, clock: at ? clockOf(at) : ''};
    return startFrom(item.scheduled_start_at);
}

const endOf = (item) => endFrom(item.scheduled_end_at);

const dayText = (day) => {
    let text = `${WEEKDAYS[day.getDay()]} ${day.getDate()} ${MONTHS[day.getMonth()]}`;
    if (day.getFullYear() !== new Date().getFullYear()) text += ` ${day.getFullYear()}`;
    return text;
};

function formatWhen(start, end) {
    if (!start) return 'Date not set';
    let text = dayText(start.date);
    if (start.clock) text += `, ${start.clock}`;
    if (start.at && end && end > start.at) {
        text += sameDay(start.at, end) ? ` to ${clockOf(end)}` : ` to ${dayText(end)}, ${clockOf(end)}`;
    }
    return text;
}

/** A count the API sent as a whole number, or null. Anything else is unknown, never zero. */
const countOf = (value) => (Number.isSafeInteger(value) && value >= 0 ? value : null);
const guestsText = (guests) => (guests === null ? 'guest count not set' : `${guests} ${guests === 1 ? 'guest' : 'guests'}`);
const reservedText = (reserved) => `${reserved} ${reserved === 1 ? 'ticket' : 'tickets'} reserved`;

const formatMoney = (amount, currency = 'ZAR') => {
    if (amount === null || amount === undefined || amount === '') return '';
    const parsed = Number(amount);
    if (!Number.isFinite(parsed)) return '';
    try {
        return new Intl.NumberFormat('en-ZA', {style: 'currency', currency: currency || 'ZAR', minimumFractionDigits: 2, maximumFractionDigits: 2}).format(parsed);
    } catch {
        return `${currency} ${parsed.toFixed(2)}`;
    }
};

const linkedEventOf = (draft) => toId(first(draft.published_event_id, draft.linked_event_id, draft.event_id, draft.data?.published_event_id));
const linkedDraftOf = (event) => toId(first(event.draft_id, event.event_draft_id, event.source_draft_id, event.event_draft));

/**
 * One row per event. A published draft and the event it became are one live row,
 * and a draft and an event that share a number stay two rows.
 */
function buildRows(payload) {
    const drafts = Array.isArray(payload?.drafts) ? payload.drafts : [];
    const published = Array.isArray(payload?.published) ? payload.published : [];
    const eventsById = new Map(published.map((event) => [toId(event.id), event]));
    const draftToEvent = new Map();
    published.forEach((event) => {
        const draftId = linkedDraftOf(event);
        if (draftId !== null) draftToEvent.set(draftId, toId(event.id));
    });

    const used = new Set();
    const rows = [];
    const rowFrom = (base, extra) => {
        // Only the summary API's own field names are read, so nothing here is guessed or made up.
        return {
            start: startOf(base),
            end: endOf(base),
            guests: countOf(base.guest_count),
            reserved: countOf(base.reserved_ticket_count),
            updatedAt: base.updated_at || base.created_at || '',
            ...extra,
        };
    };

    drafts.forEach((draft) => {
        const draftId = toId(draft.id);
        const eventId = linkedEventOf(draft) ?? draftToEvent.get(draftId) ?? null;
        const event = eventId !== null ? eventsById.get(eventId) : undefined;
        if (event && (draft.status === 'published' || draft.lifecycle_state === 'published')) {
            if (used.has(eventId)) return;
            used.add(eventId);
            const merged = {...draft, ...Object.fromEntries(Object.entries(event).filter(([, value]) => value !== null && value !== undefined && value !== ''))};
            rows.push(rowFrom(merged, {key: `event-${eventId}`, live: true, draftId, eventId, name: event.name || draft.name}));
            return;
        }
        const isPublished = draft.status === 'published' || draft.lifecycle_state === 'published';
        rows.push(rowFrom(draft, {
            key: isPublished && eventId !== null ? `event-${eventId}` : `draft-${draftId}`,
            live: isPublished,
            draftId,
            eventId,
            name: draft.name,
        }));
    });
    published.forEach((event) => {
        const eventId = toId(event.id);
        if (used.has(eventId) || rows.some((row) => row.key === `event-${eventId}`)) return;
        rows.push(rowFrom(event, {key: `event-${eventId}`, live: true, draftId: null, eventId, name: event.name}));
    });

    rows.forEach((row) => { row.name = row.name || 'Untitled event'; });
    // Dated events in date order, then the undated ones, newest edit first.
    return rows.sort((a, b) => {
        if (a.start && b.start) return a.start.date - b.start.date;
        if (a.start || b.start) return a.start ? -1 : 1;
        return String(b.updatedAt).localeCompare(String(a.updatedAt));
    });
}

// Booking.Status in backend/main/scheduling/models.py.
const bookingStatus = (status) => ({
    hold: 'held', confirmed: 'booked', in_progress: 'progress', completed: 'completed', cancelled: 'cancelled',
    reschedule_pending: 'reschedule', disputed: 'disputed', expired: 'lapsed',
}[status] || 'unknown');
const chatStatus = (status) => ({
    draft: 'unsent', pending: 'pending', successful: 'successful', rejected: 'rejected', cancelled: 'cancelled',
}[status] || 'unknown');
const isChatBooking = (booking) => ['successful', 'cancelled'].includes(booking.status);

/** Every provider on every row, and the flat Requests and Bookings lists, matched by the record each one names. */
function matchWork(rows, requests, bookings, chat) {
    const byDraft = new Map();
    const byEvent = new Map();
    rows.forEach((row) => {
        if (row.draftId !== null) byDraft.set(row.draftId, row);
        if (row.eventId !== null) byEvent.set(row.eventId, row);
    });
    const requestById = new Map(requests.map((request) => [toId(request.id), request]));
    const rowOfRequest = (request) => {
        if (!request) return null;
        const draftId = toId(request.event_draft);
        if (draftId !== null && byDraft.has(draftId)) return byDraft.get(draftId);
        const eventId = toId(request.event);
        return eventId !== null && byEvent.has(eventId) ? byEvent.get(eventId) : null;
    };
    const rowOfBooking = (booking) => {
        const eventId = toId(booking.event);
        if (eventId !== null && byEvent.has(eventId)) return byEvent.get(eventId);
        return rowOfRequest(requestById.get(toId(booking.source_request)));
    };
    const converted = new Set(bookings.map((booking) => toId(booking.source_request)).filter((id) => id !== null));

    const people = new Map(rows.map((row) => [row.key, []]));
    const cardSummaries = new Map(rows.map((row) => [row.key, {names: [], waiting: 0}]));
    requests.forEach((request) => {
        const row = rowOfRequest(request);
        if (row && ['pending', 'counter_proposed'].includes(request.status)) cardSummaries.get(row.key).waiting++;
    });
    const requestRows = [];
    const bookingRows = [];
    const add = (row, person) => { if (row) people.get(row.key).push(person); };

    bookings.forEach((booking) => {
        const row = rowOfBooking(booking);
        if (row && booking.status === 'confirmed') {
            cardSummaries.get(row.key).names.push(booking.resource_display_name || `Booking ${booking.id}`);
        }
        const person = {
            key: `booking-${booking.id}`,
            kind: KIND_OF_TYPE[booking.resource_type] || 'Provider',
            name: booking.resource_display_name || `Booking ${booking.id}`,
            resource: toId(booking.resource),
            status: bookingStatus(booking.status),
            money: formatMoney(booking.agreed_price),
            moneyLabel: 'Agreed',
            messageUser: booking.resource_owner_username,
            open: `/booking-detail/${booking.id}`,
            cancel: booking.status === 'confirmed' ? {url: `/api/scheduling/bookings/${booking.id}/cancel/`, body: {reason: ''}, feed: 'bookings'} : null,
            when: formatWhen(startFrom(booking.start_at), endFrom(booking.end_at)),
            eventName: row?.name || booking.event_name || '',
            sortAt: booking.start_at || booking.created_at || '',
        };
        add(row, person);
        bookingRows.push(person);
    });

    const open = requests.filter((request) => !converted.has(toId(request.id)) && request.workflow_state !== 'booked');
    const grouped = new Map();
    open.forEach((request) => {
        const row = rowOfRequest(request);
        const person = {
            key: `request-${request.id}`,
            kind: KIND_OF_TYPE[request.resource_type] || 'Provider',
            name: request.resource_display_name || `Request ${request.id}`,
            resource: toId(request.resource),
            status: statusOfRequest(request),
            money: formatMoney(first(request.counter_rate, request.estimated_total_amount)),
            moneyLabel: request.counter_rate != null ? 'Counter offer' : 'Estimate',
            note: [request.provider_message, request.counter_message].filter(Boolean).join(' • '),
            messageUser: request.resource_owner_username,
            open: `/booking-request/${request.id}`,
            when: formatWhen(startFrom(request.requested_start_at), endFrom(request.requested_end_at)),
            eventName: row?.name || request.event_title || '',
            sortAt: request.created_at || '',
            request,
        };
        requestRows.push(person);
        if (row) {
            if (!grouped.has(row.key)) grouped.set(row.key, []);
            grouped.get(row.key).push(person);
        }
    });
    // On an event, each provider shows its request that matters most, and none it is already booked for.
    grouped.forEach((list, key) => {
        const booked = new Set(people.get(key).map((person) => person.resource));
        const chosen = requestByResource(list.map((person) => person.request));
        list.forEach((person) => {
            if (!booked.has(person.resource) && chosen.get(person.request.resource) === person.request) people.get(key).push(person);
        });
    });

    chat.forEach((booking) => {
        const eventId = toId(booking.event);
        const row = eventId !== null ? byEvent.get(eventId) : null;
        const person = {
            key: `chat-${booking.id}`,
            kind: KIND_OF_TYPE[booking.provider_type] || 'Provider',
            name: booking.provider_username || `Booking ${booking.id}`,
            status: chatStatus(booking.status),
            money: formatMoney(first(booking.final_amount, booking.bid_amount), booking.currency),
            moneyLabel: booking.final_amount !== null && booking.final_amount !== undefined && booking.final_amount !== '' ? 'Final' : 'Bid',
            note: booking.notes || '',
            open: `/legacy-bookings/${booking.id}`,
            chat: booking.chatroom_id ? `/dm/${booking.chatroom_id}` : null,
            noChat: !booking.chatroom_id,
            cancel: ['draft', 'pending', 'successful'].includes(booking.status) ? {url: `/api/chat/bookings/${booking.id}/cancel/`, feed: 'chat'} : null,
            when: formatWhen(startFrom(first(booking.proposed_date, booking.event_date)), null),
            eventName: row?.name || booking.event_name || '',
            sortAt: booking.updated_at || booking.created_at || '',
        };
        add(row, person);
        (isChatBooking(booking) ? bookingRows : requestRows).push(person);
    });

    const newest = (a, b) => String(b.sortAt).localeCompare(String(a.sortAt));
    return {people, cardSummaries, requestRows: requestRows.sort(newest), bookingRows: bookingRows.sort(newest)};
}

function bookedWords(names) {
    if (!names.length) return 'No providers booked yet';
    return `${names.length} ${names.length === 1 ? 'provider' : 'providers'} booked: ${names.slice(0, 3).join(', ')}${names.length > 3 ? ` and ${names.length - 3} more` : ''}`;
}

const needsOf = (people) => people
    .filter((person) => NEEDS[person.status])
    .map((person) => NEEDS[person.status](person.name));

function partiesOf(people) {
    return KINDS.map(([kind, letter]) => {
        const statuses = people.filter((person) => person.kind === kind).map((person) => person.status);
        const status = STATUS_ORDER.find((item) => statuses.includes(item)) || 'none';
        return {kind, letter, status, title: `${kind}: ${STATUSES[status].label}`};
    });
}

// ---------------------------------------------------------------- loading

async function readFeed(name, headers, signal) {
    const {url, list} = FEEDS[name];
    if (!list) {
        const response = await fetch(url, {headers, signal});
        if (!response.ok) throw new Error(String(response.status));
        return response.json();
    }
    const found = [];
    let next = url;
    for (let page = 0; next && page < 20; page += 1) {
        const response = await fetch(next, {headers, signal});
        if (!response.ok) throw new Error(String(response.status));
        const body = await response.json();
        if (!Array.isArray(body) && !Array.isArray(body?.results)) throw new Error('Invalid response');
        found.push(...asList(body));
        if (Array.isArray(body) || !body?.next) return found;
        // The API's next link names the backend host, and this page talks to it through the dev proxy.
        const nextUrl = new URL(body.next, window.location.origin);
        if (nextUrl.pathname !== new URL(url, window.location.origin).pathname) throw new Error('Invalid page');
        next = `${nextUrl.pathname}${nextUrl.search}`;
    }
    throw new Error('Incomplete response');
}

function useMyWorkFeeds(access) {
    const [feeds, setFeeds] = useState(() => Object.fromEntries(FEED_NAMES.map((name) => [name, {state: 'loading', data: null}])));
    const runs = useRef({});
    const controllers = useRef(new Set());

    const load = useCallback((names = FEED_NAMES) => {
        if (!access) return;
        const headers = {Authorization: `Bearer ${access}`};
        setFeeds((current) => ({...current, ...Object.fromEntries(names.map((name) => [name, {...current[name], state: 'loading'}]))}));
        names.forEach((name) => {
            const run = (runs.current[name] || 0) + 1;
            runs.current[name] = run;
            const controller = new AbortController();
            controllers.current.add(controller);
            readFeed(name, headers, controller.signal)
                .then((data) => {
                    if (runs.current[name] === run) setFeeds((current) => ({...current, [name]: {state: 'ok', data}}));
                })
                .catch((error) => {
                    if (error?.name === 'AbortError') return;
                    if (runs.current[name] === run) setFeeds((current) => ({...current, [name]: {...current[name], state: 'error'}}));
                })
                .finally(() => controllers.current.delete(controller));
        });
    }, [access]);

    useEffect(() => {
        const open = controllers.current;
        load();
        return () => open.forEach((controller) => controller.abort());
    }, [load]);

    const update = useCallback((name, change) => {
        setFeeds((current) => ({...current, [name]: {...current[name], data: change(current[name].data)}}));
    }, []);

    return {feeds, load, update};
}

// ---------------------------------------------------------------- pieces

function Chip({status}) {
    const meta = STATUSES[status] || STATUSES.none;
    const look = STATUS_LOOKS[meta.look] || STATUS_LOOKS.neutral;
    return (
        <span className={`mw-chip ${look.chip}`}>
            <span aria-hidden="true" className={`mw-dot ${look.dot}`}/>{meta.label}
        </span>
    );
}

function DateTile({start}) {
    if (!start) {
        return <span className="mw-tile none" aria-label="No date set"><span aria-hidden="true">No</span><b aria-hidden="true">date</b></span>;
    }
    return <span className="mw-tile">{MONTHS[start.date.getMonth()]}<b>{start.date.getDate()}</b></span>;
}

function PersonRow({person, onCancel, flat = false}) {
    const {tokens} = useAuth();
    const navigate = useNavigate();
    const [messaging, setMessaging] = useState(false);
    const [messageError, setMessageError] = useState('');
    const message = async () => {
        if (messaging) return;
        setMessaging(true);
        setMessageError('');
        try {
            const response = await fetch(`/api/chat/rooms/with/${encodeURIComponent(person.messageUser)}/`, {
                method: 'POST', headers: {Authorization: `Bearer ${tokens.access}`, 'Content-Type': 'application/json'}, body: '{}',
            });
            if (!response.ok) throw new Error();
            const room = await response.json();
            if (!room.id) throw new Error();
            navigate(`/dm/${room.id}`);
        } catch {
            setMessageError('The conversation could not be opened. Try again.');
        } finally { setMessaging(false); }
    };
    const [confirming, setConfirming] = useState(false);
    const [cancelState, setCancelState] = useState('idle');
    const [cancelError, setCancelError] = useState('');

    const cancel = async () => {
        if (cancelState === 'loading') return;
        setCancelState('loading');
        setCancelError('');
        const problem = await onCancel(person.cancel);
        if (problem) {
            setCancelState('idle');
            setCancelError(problem);
        } else {
            setConfirming(false);
            setCancelState('idle');
        }
    };

    return (
        <div className="mw-party" data-person={person.key}>
            <span>
                <span className="mw-party-name">{person.name}</span><br/>
                <span className="mw-hint">{person.kind}{person.money ? `, ${person.moneyLabel || ''} ${person.money}` : ''}</span>
            </span>
            {flat && <span className="mw-hint mw-full">{person.eventName || 'Event not in your list'}, {person.when}</span>}
            {confirming && <p className="mw-hint mw-full">Cancel this booking with {person.name}?</p>}
            <span className="mw-party-tools">
                {confirming ? (
                    <>
                        <Button variant="secondary" className="mw-danger" state={cancelState} loadingLabel="Cancelling"
                                aria-label={`Yes, cancel ${person.name}`} onClick={cancel}>Yes, cancel</Button>
                        <Button variant="secondary" disabled={cancelState === 'loading'} onClick={() => { setConfirming(false); setCancelError(''); }}
                                aria-label={`Keep ${person.name}`}>Keep</Button>
                    </>
                ) : (
                    <>
                        <Link to={person.open} className={linkLook('secondary')} aria-label={flat ? `Open ${person.name}${person.eventName ? ` for ${person.eventName}` : ''}` : `Open, ${person.name}`}>Open</Link>
                        {person.chat && <Link to={person.chat} className={linkLook('quiet')} aria-label={`Message, ${person.name}`}>Message</Link>}
                        {person.messageUser && <Button variant="quiet" state={messaging ? 'loading' : 'idle'} onClick={message} aria-label={`Message, ${person.name}`}>Message</Button>}
                        {person.noChat && <span className={`${linkLook('quiet')} mw-disabled`} aria-disabled="true">Chat unavailable</span>}
                        {person.cancel && (
                            <Button variant="quiet" aria-label={`Cancel, ${person.name}`} onClick={() => setConfirming(true)}>Cancel</Button>
                        )}
                    </>
                )}
            </span>
            <span className="mw-full"><Chip status={person.status}/></span>
            {person.note && <span className="mw-hint mw-full">{person.note}</span>}
            {messageError && <p role="alert" className="mw-notice mw-notice-error mw-full">{messageError}</p>}
            {cancelError && <p role="alert" className="mw-notice mw-notice-error mw-full">{cancelError}</p>}
        </div>
    );
}

function FlatList({label, rows, empty, failed, onRetry, onCancel}) {
    return (
        <section className="mw-card mw-rows" aria-label={label}>
            {failed && (
                <div role="alert" className="mw-notice mw-notice-error mw-line mw-between" style={{margin: 12}}>
                    <span>Some {label.toLowerCase()} could not be loaded: {failed}.</span>
                    <Button variant="secondary" onClick={onRetry}>Try again</Button>
                </div>
            )}
            {rows.map((person) => (
                <PersonRow key={person.key} person={person} onCancel={onCancel} flat/>
            ))}
            {rows.length === 0 && !failed && <div className="mw-empty"><p className="mw-sub">{empty}</p></div>}
        </section>
    );
}

// ---------------------------------------------------------------- the page

export default function MyWorkPage() {
    const {tokens} = useAuth();
    const access = tokens?.access;
    const {feeds, load, update} = useMyWorkFeeds(access);
    const [searchParams, setSearchParams] = useSearchParams();
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [deleteState, setDeleteState] = useState('idle');
    const [deleteError, setDeleteError] = useState('');
    const [toast, setToast] = useState('');
    const detailRef = useRef(null);

    const tabParam = searchParams.get('tab');
    const tab = TAB_IDS.includes(tabParam) ? tabParam : 'all';
    const selectedKey = searchParams.get('event') || '';

    const setParams = useCallback((changes) => {
        setSearchParams((current) => {
            const next = new URLSearchParams(current);
            Object.entries(changes).forEach(([key, value]) => {
                if (value) next.set(key, value); else next.delete(key);
            });
            return next;
        }, {replace: true});
    }, [setSearchParams]);

    useEffect(() => {
        if (!toast) return undefined;
        const timer = setTimeout(() => setToast(''), 6000);
        return () => clearTimeout(timer);
    }, [toast]);

    const rows = useMemo(() => buildRows(feeds.events.data), [feeds.events.data]);
    const work = useMemo(() => matchWork(
        rows,
        asList(feeds.requests.data),
        asList(feeds.bookings.data),
        asList(feeds.chat.data),
    ), [rows, feeds.requests.data, feeds.bookings.data, feeds.chat.data]);

    const failedFeeds = FEED_NAMES.filter((name) => name !== 'events' && feeds[name].state === 'error');
    const providersKnown = ['requests', 'bookings', 'chat'].every((name) => feeds[name].state === 'ok');
    const providersLoading = ['requests', 'bookings', 'chat'].some((name) => feeds[name].state === 'loading');
    const failedWords = (names) => names.map((name) => FEEDS[name].label).join(', ');

    const decorated = useMemo(() => rows.map((row) => {
        const people = work.people.get(row.key) || [];
        return {...row, people, needs: needsOf(people), parties: partiesOf(people)};
    }), [rows, work]);

    const counts = {
        all: decorated.length,
        needs: decorated.filter((row) => row.needs.length).length,
        drafts: decorated.filter((row) => !row.live).length,
        live: decorated.filter((row) => row.live).length,
        requests: work.requestRows.length,
        bookings: work.bookingRows.length,
    };
    const visible = decorated.filter((row) => (
        tab === 'all' || tab === 'requests' || tab === 'bookings'
        || (tab === 'needs' && row.needs.length) || (tab === 'drafts' && !row.live) || (tab === 'live' && row.live)
    ));
    const current = visible.find((row) => row.key === selectedKey) || visible[0] || null;

    const pickTab = (id) => {
        setConfirmDelete(false);
        setDeleteError('');
        setParams({tab: id === 'all' ? '' : id});
    };
    const pickRow = (key) => {
        setConfirmDelete(false);
        setDeleteError('');
        setParams({event: key});
        if (window.matchMedia('(max-width: 1392px)').matches) {
            requestAnimationFrame(() => detailRef.current?.scrollIntoView({block: 'start'}));
        }
    };

    const authHeaders = access ? {Authorization: `Bearer ${access}`} : {};

    const deleteDraft = async () => {
        if (!current || current.live || current.draftId === null) return;
        const draftId = current.draftId;
        setDeleteState('loading');
        setDeleteError('');
        let response;
        try {
            response = await fetch(`/api/events/event-drafts/${draftId}/`, {method: 'DELETE', headers: authHeaders});
        } catch {
            setDeleteState('idle');
            setDeleteError('The draft could not be deleted. Check your connection and try again.');
            return;
        }
        if (!response.ok && response.status !== 404) {
            const body = await response.json().catch(() => ({}));
            setDeleteState('idle');
            setDeleteError(typeof body?.detail === 'string' ? body.detail : 'The draft could not be deleted. Try again.');
            return;
        }
        update('events', (data) => ({...data, drafts: (data?.drafts || []).filter((draft) => toId(draft.id) !== draftId)}));
        try {
            const stored = JSON.parse(localStorage.getItem('eventCreationStore') || 'null');
            if (toId(stored?.event?.id) === draftId) localStorage.removeItem('eventCreationStore');
        } catch {
            // A store that cannot be read belongs to no draft we know, so it stays.
        }
        setDeleteState('idle');
        setConfirmDelete(false);
        setParams({event: ''});
        setToast(response.status === 404 ? 'That draft was already deleted.' : 'Draft deleted.');
    };

    const cancelWork = async ({url, body, feed}) => {
        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: {...authHeaders, 'Content-Type': 'application/json'},
                body: body ? JSON.stringify(body) : undefined,
            });
            if (!response.ok) {
                const answer = await response.json().catch(() => ({}));
                return typeof answer?.detail === 'string' ? answer.detail : 'This booking could not be cancelled. Try again.';
            }
        } catch {
            return 'This booking could not be cancelled. Check your connection and try again.';
        }
        load([feed]);
        setToast('Booking cancelled.');
        return '';
    };

    const eventsState = feeds.events.state;
    // What was loaded stays on screen while it reloads; only a failure replaces it.
    const eventsReady = Boolean(feeds.events.data) && eventsState !== 'error';
    const showEmpty = eventsReady && decorated.length === 0
        && providersKnown && work.requestRows.length === 0 && work.bookingRows.length === 0;
    const subline = (() => {
        if (!eventsReady) return 'Your events, and the providers working on them.';
        const base = `${counts.live} live, ${counts.drafts} in draft.`;
        if (!counts.needs) return base;
        return `${counts.needs} ${counts.needs === 1 ? 'event needs' : 'events need'} you. ${base}`;
    })();

    // A draft opens in the create workspace, found there by its own id in the owner's saved list.
    const resumePath = current && !current.live ? workspaceDraftPath(current.draftId) : null;
    const providersPath = current && !current.live ? workspaceDraftPath(current.draftId, 'people') : null;
    const guestsWords = current
        ? `${guestsText(current.guests)}${current.reserved !== null ? `, ${reservedText(current.reserved)}` : ''}`
        : '';

    return (
        <div className="mw design-root">
            <main className="mw-wrap">
                <header className="mw-head">
                    <div>
                        <h1 className="mw-title">My work</h1>
                        <p className="mw-sub">{subline}</p>
                    </div>
                    <div className="mw-line">
                        <Link to="/scheduling" className={linkLook('secondary')}>Calendar</Link>
                        <Link to="/dm" className={linkLook('secondary')}>Messages</Link>
                    </div>
                </header>

                {eventsState === 'loading' && !feeds.events.data && (
                    <div className="mw-card mw-pad" aria-busy="true"><SkeletonLines lines={4} label="Loading your events"/></div>
                )}

                {eventsState === 'error' && (
                    <div role="alert" className="mw-notice mw-notice-error mw-line mw-between">
                        <span>Your events could not be loaded.</span>
                        <Button variant="secondary" onClick={() => load(['events', ...failedFeeds])}>Try again</Button>
                    </div>
                )}

                {showEmpty && (
                    <div className="mw-card mw-empty">
                        <h2 className="mw-section-title">No events yet</h2>
                        <p className="mw-sub">Pick a time on the calendar and your first event starts there.</p>
                        <div className="mw-line">
                            <Link to="/events/new" className={linkLook('primary')}>Create event</Link>
                            <Link to="/artists" className={linkLook('secondary')}>Browse artists</Link>
                        </div>
                    </div>
                )}

                {(eventsReady || tab === 'requests' || tab === 'bookings') && !showEmpty && (
                    <>
                        {failedFeeds.length > 0 && (
                            <div role="alert" className="mw-notice mw-notice-warn mw-line mw-between mw-stack-gap">
                                <span>Some provider details could not be loaded: {failedWords(failedFeeds)}. What is shown may be incomplete.</span>
                                <Button variant="secondary" onClick={() => load(failedFeeds)}>Try again</Button>
                            </div>
                        )}

                        <div className="mw-filters" role="tablist" aria-label="Filter events">
                            {TABS.map(([id, label]) => (
                                <button
                                    key={id}
                                    type="button"
                                    role="tab"
                                    aria-selected={tab === id}
                                    className={`mw-filter ${tab === id ? 'on' : ''} ${id === 'needs' && counts.needs ? 'need' : ''}`}
                                    onClick={() => pickTab(id)}
                                >
                                    {label} <b>{(
                                        (id === 'requests' && (feeds.requests.state !== 'ok' || feeds.chat.state !== 'ok'))
                                        || (id === 'bookings' && (feeds.bookings.state !== 'ok' || feeds.chat.state !== 'ok'))
                                        || (id === 'needs' && !providersKnown)
                                    ) ? '…' : counts[id]}</b>
                                </button>
                            ))}
                        </div>

                        {tab === 'requests' && (
                            <FlatList
                                onCancel={cancelWork}
                                label="Booking requests"
                                rows={work.requestRows}
                                empty={providersLoading ? 'Loading booking requests.' : 'No booking requests yet.'}
                                failed={failedWords(['requests', 'chat'].filter((name) => feeds[name].state === 'error'))}
                                onRetry={() => load(['requests', 'chat'].filter((name) => feeds[name].state === 'error'))}
                            />
                        )}
                        {tab === 'bookings' && (
                            <FlatList
                                onCancel={cancelWork}
                                label="Bookings"
                                rows={work.bookingRows}
                                empty={providersLoading ? 'Loading bookings.' : 'No confirmed bookings yet.'}
                                failed={failedWords(['bookings', 'chat'].filter((name) => feeds[name].state === 'error'))}
                                onRetry={() => load(['bookings', 'chat'].filter((name) => feeds[name].state === 'error'))}
                            />
                        )}

                        {tab !== 'requests' && tab !== 'bookings' && (
                            <div className="mw-split">
                                <section className="mw-card mw-rows" aria-label="Your events">
                                    {visible.map((row) => (
                                        <button
                                            key={row.key}
                                            type="button"
                                            data-row={row.key}
                                            className={`mw-item ${current?.key === row.key ? 'on' : ''}`}
                                            aria-pressed={current?.key === row.key}
                                            onClick={() => pickRow(row.key)}
                                        >
                                            <DateTile start={row.start}/>
                                            <span>
                                                <span className="mw-item-name">{row.name}</span><br/>
                                                <span className="mw-hint">
                                                    {row.needs[0] || `${formatWhen(row.start, row.end)}, ${guestsText(row.guests)}${row.reserved !== null ? `, ${row.reserved} tickets sold` : ''}`}
                                                </span>
                                                {feeds.bookings.state === 'ok' && feeds.requests.state === 'ok' && (
                                                    <span className="mw-hint mw-card-summary">{bookedWords(work.cardSummaries.get(row.key).names)}</span>
                                                )}
                                                {feeds.requests.state === 'ok' && work.cardSummaries.get(row.key).waiting > 0 && (
                                                    <span className="mw-hint mw-card-summary">
                                                        {work.cardSummaries.get(row.key).waiting} {work.cardSummaries.get(row.key).waiting === 1 ? 'request' : 'requests'} waiting
                                                    </span>
                                                )}
                                            </span>
                                            <span className="mw-item-side">
                                                <Chip status={row.live ? 'live' : 'draft'}/>
                                                {providersKnown && (
                                                    <span className="mw-minis">
                                                        {row.parties.map((party) => {
                                                            const look = STATUS_LOOKS[STATUSES[party.status].look];
                                                            return <span key={party.kind} className={`mw-mini ${look.chip}`} title={party.title} aria-label={party.title}>{party.letter}</span>;
                                                        })}
                                                    </span>
                                                )}
                                            </span>
                                        </button>
                                    ))}
                                    {visible.length === 0 && <div className="mw-empty"><p className="mw-sub">Nothing here right now.</p></div>}
                                </section>

                                {current && (
                                    <aside ref={detailRef} className="mw-card mw-detail" aria-label="Event details" data-detail={current.key}>
                                        <div>
                                            <div className="mw-line mw-between">
                                                <h2 className="mw-section-title">{current.name}</h2>
                                                <Chip status={current.live ? 'live' : 'draft'}/>
                                            </div>
                                            <p className="mw-hint">{formatWhen(current.start, current.end)}, {guestsWords}</p>
                                        </div>

                                        {current.needs.length > 0 && (
                                            <div className="mw-notice mw-notice-warn">
                                                {current.needs.map((need) => <p key={need}>{need}</p>)}
                                            </div>
                                        )}

                                        <div className="mw-line">
                                            {resumePath && (
                                                <Link to={resumePath} className={linkLook('primary')}>Continue editing</Link>
                                            )}
                                            {current.live && current.eventId !== null && (
                                                <Link to={`/events/${current.eventId}`} className={linkLook('primary')}>Open event page</Link>
                                            )}
                                            {providersPath && (
                                                <Link to={providersPath} className={linkLook('secondary')}>Add providers</Link>
                                            )}
                                            {current.live && current.eventId !== null && (
                                                <Link to={`/services?event=${current.eventId}`} className={linkLook('secondary')}>Find providers</Link>
                                            )}
                                            {!current.live && (
                                                <Button variant="quiet" onClick={() => { setConfirmDelete(true); setDeleteError(''); }}>Delete draft</Button>
                                            )}
                                        </div>
                                        {!current.live && !resumePath && (
                                            <p className="mw-hint">This draft could not be identified, so it cannot be opened for editing from here.</p>
                                        )}
                                        {current.live && current.eventId === null && (
                                            <p className="mw-hint">This event is published, but its event page could not be found from here.</p>
                                        )}

                                        {confirmDelete && !current.live && (
                                            <div className="mw-notice mw-notice-error" role="alert">
                                                <p>Delete this draft? This cannot be undone.</p>
                                                {deleteError && <p style={{marginTop: 6, fontWeight: 600}}>{deleteError}</p>}
                                                <div className="mw-line" style={{marginTop: 8}}>
                                                    <Button variant="secondary" className="mw-danger" state={deleteState} loadingLabel="Deleting" onClick={deleteDraft}>Delete draft</Button>
                                                    <Button variant="secondary" onClick={() => { setConfirmDelete(false); setDeleteError(''); }}>Keep draft</Button>
                                                </div>
                                            </div>
                                        )}

                                        <div>
                                            <h3 className="mw-card-title">Who's taking part</h3>
                                            {current.people.map((person) => <PersonRow key={person.key} person={person} onCancel={cancelWork}/>)}
                                            {current.people.length === 0 && providersKnown && (
                                                <p className="mw-hint">No provider has been requested yet.</p>
                                            )}
                                            {current.people.length === 0 && providersLoading && !failedFeeds.length && (
                                                <p className="mw-hint">Loading providers.</p>
                                            )}
                                            {failedFeeds.length > 0 && (
                                                <p className="mw-hint">Provider status could not be loaded, so this list may be incomplete.</p>
                                            )}
                                        </div>
                                    </aside>
                                )}
                            </div>
                        )}
                    </>
                )}
            </main>
            {toast && (
                <div className="mw-toast" role="status">
                    <span>{toast}</span>
                    <button type="button" onClick={() => setToast('')}>Dismiss</button>
                </div>
            )}
        </div>
    );
}
