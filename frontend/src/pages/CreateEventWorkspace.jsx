import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useLocation, useSearchParams } from 'react-router-dom';
import useAxios from '../utils/useAxios';
import EventPanel from '../components/workspace/EventPanel';
import EventPopover from '../components/workspace/EventPopover';
import RunOfShowDialog from '../components/workspace/RunOfShowDialog';
import WeekCalendar from '../components/workspace/WeekCalendar';
import { focusBlock, focusSlot } from '../components/workspace/focus';
import { focusRing } from '../components/ui/classes';
import { useOrganizerRequests, useResources } from '../components/workspace/useProviders';
import { partiesOf } from '../components/workspace/providerStatus';
import { defaultTickets, missingFrom, formFromDraft } from '../components/workspace/draftForm';
import { draftIdFromParam, sectionFromParam } from '../components/workspace/resumeLink';
import {
  DAY_NAMES, addDays, blockFromDraft, dateKey, firstOpenSlot, mondayOf, slotIsPast, step1FromPopover, withLanes,
} from '../components/workspace/weekDates';

const PHONE = '(max-width: 860px)';

/** The section a draft opens on: the first one still missing something, or About. */
function firstSectionOf(draft) {
  const next = missingFrom(formFromDraft(draft)).find((item) => item.section);
  return next ? next.section : 'about';
}

/** When a saved draft starts, or null when it has no readable start. */
function startOfDraft(draft) {
  const value = draft?.data?.steps?.step1?.start_date;
  if (!value) return null;
  const start = new Date(value);
  return Number.isNaN(start.getTime()) ? null : start;
}

function useIsPhone() {
  const [isPhone, setIsPhone] = useState(() => window.matchMedia(PHONE).matches);
  useEffect(() => {
    const query = window.matchMedia(PHONE);
    const update = () => setIsPhone(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return isPhone;
}

function popoverPosition({ day, hour }) {
  const left = day >= 4
    ? `max(8px, calc(56px + (100% - 56px) * ${day} / 7 - var(--size-popover) - 8px))`
    : `min(calc(56px + (100% - 56px) * ${day + 1} / 7 + 8px), calc(100% - var(--size-popover) - 8px))`;
  return { left, top: `clamp(8px, ${((hour - 10) / 14) * 100}%, calc(100% - var(--event-popover-height, 0px) - 8px))` };
}

/** The organizer's week: click a free hour, answer four questions, and a draft exists. */
export default function CreateEventWorkspace() {
  const api = useAxios();
  const isPhone = useIsPhone();
  // Loaded with the page, so venue rows never push a button down as someone reaches for it.
  const venueResources = useResources(api, 'venue');
  const artistResources = useResources(api, 'artist');
  const serviceResources = useResources(api, 'vendor');
  const { requests: organizerRequests, reload: reloadRequests } = useOrganizerRequests(api);
  const thisWeek = useMemo(() => mondayOf(new Date()), []);
  const [weekStart, setWeekStart] = useState(thisWeek);
  const [cursor, setCursor] = useState(() => firstOpenSlot(thisWeek));
  const [phoneDay, setPhoneDay] = useState(() => firstOpenSlot(thisWeek).day);
  const [drafts, setDrafts] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [openSlot, setOpenSlot] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [wide, setWide] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelSection, setPanelSection] = useState('about');
  // The draft whose run of show is open. Held by id so another draft's schedule never shows in it.
  const [runOfShowFor, setRunOfShowFor] = useState(null);
  // Whether the owner's saved drafts have arrived: 'loading', 'ready' or 'error'.
  const [listState, setListState] = useState('loading');
  // What happened to a draft named in the address, said on the page: { tone, text } or null.
  const [resumeNotice, setResumeNotice] = useState(null);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const found = [];
        let url = '/api/events/event-drafts/?mine=1';
        while (url) {
          const { data } = await api.get(url);
          found.push(...(Array.isArray(data) ? data : data.results || []));
          url = Array.isArray(data) ? null : data.next;
        }
        if (live) {
          // A list that answers after a save must not undo it, so what this page holds stays.
          setDrafts((current) => {
            const held = new Map(current.map((draft) => [draft.id, draft]));
            const listed = new Set(found.map((draft) => draft.id));
            return [...found.map((draft) => held.get(draft.id) || draft), ...current.filter((draft) => !listed.has(draft.id))];
          });
          setListState('ready');
        }
      } catch {
        if (live) {
          setLoadError('Your saved events could not be loaded. Refresh to try again.');
          setListState('error');
        }
      }
    })();
    return () => { live = false; };
  }, [api]);

  // Create event pressed while already here is a new navigation to the same page.
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const draftParam = searchParams.get('draft');
  const sectionParam = searchParams.get('section');
  const arrivalKey = useRef(location.key);
  useEffect(() => {
    if (location.key === arrivalKey.current) return;
    arrivalKey.current = location.key;
    // A link to one draft opens that draft below, not a new event.
    if (draftParam !== null) return;
    const slot = slotIsPast(weekStart, phoneDay, 18) ? firstOpenSlot(weekStart) : { day: phoneDay, hour: 18 };
    setPanelOpen(false);
    setRunOfShowFor(null);
    setResumeNotice(null);
    setCursor(slot);
    setPhoneDay(slot.day);
    setOpenSlot(slot);
  }, [location.key, weekStart, phoneDay, draftParam]);

  // ?draft=<id> opens that draft, found only in the owner's own saved list, on its week.
  const resumedKey = useRef(null);
  useEffect(() => {
    if (draftParam === null || resumedKey.current === location.key) return;
    const id = draftIdFromParam(draftParam);
    if (id === null) {
      resumedKey.current = location.key;
      setResumeNotice({ tone: 'error', text: 'This link does not name a saved event, so none was opened. Pick one on the calendar, or click an empty time to create one.' });
      return;
    }
    if (listState === 'loading') return;
    resumedKey.current = location.key;
    if (listState === 'error') {
      setResumeNotice({ tone: 'error', text: 'The event in this link could not be opened, because your saved events did not load. Refresh to try again.' });
      return;
    }
    const draft = drafts.find((item) => item.id === id);
    if (!draft) {
      setPanelOpen(false);
      setRunOfShowFor(null);
      setResumeNotice({ tone: 'error', text: 'The event in this link is not one of your saved events. It may have been deleted. The calendar shows this week instead.' });
      return;
    }
    const start = startOfDraft(draft);
    if (start) {
      const week = mondayOf(start);
      const block = blockFromDraft(draft, week);
      setWeekStart(week);
      if (block) {
        setCursor({ day: block.day, hour: Math.floor(block.startHour) });
        setPhoneDay(block.day);
      }
    }
    setOpenSlot(null);
    setRunOfShowFor(null);
    setSelectedId(draft.id);
    setPanelSection(sectionFromParam(sectionParam) || firstSectionOf(draft));
    setPanelOpen(true);
    setResumeNotice(start ? null : { tone: 'info', text: 'This event has no date yet, so it is not on the calendar. Set one in When and guests.' });
  }, [draftParam, sectionParam, location.key, listState, drafts]);

  const blocks = useMemo(
    () => withLanes(drafts.map((draft) => {
      const block = blockFromDraft(draft, weekStart);
      if (!block) return null;
      const liveId = draft.data?.published_event_id;
      const own = organizerRequests.filter((request) => (
        request.event_draft === draft.id || (liveId && request.event === liveId)
      ));
      return { ...block, parties: partiesOf(own) };
    }).filter(Boolean)),
    [drafts, weekStart, organizerRequests],
  );

  const changeWeek = (direction) => {
    const next = addDays(weekStart, direction * 7);
    const slot = firstOpenSlot(next);
    setWeekStart(next);
    setCursor(slot);
    setPhoneDay(slot.day);
    setOpenSlot(null);
  };

  const pickSlot = (day, hour) => {
    setResumeNotice(null);
    setCursor({ day, hour });
    setPhoneDay(day);
    setOpenSlot({ day, hour });
  };

  const closePopover = () => {
    const slot = openSlot;
    flushSync(() => setOpenSlot(null));
    if (slot) focusSlot(slot);
  };

  const onDraftSaved = useCallback((saved) => {
    setDrafts((current) => current.map((draft) => (draft.id === saved.id ? saved : draft)));
  }, []);

  const openPanelFor = (draft) => {
    setPanelSection(firstSectionOf(draft));
    setResumeNotice(null);
    if (draft.id !== selectedId) setRunOfShowFor(null);
    setSelectedId(draft.id);
    setPanelOpen(true);
  };

  const pickBlock = (id) => {
    const draft = drafts.find((item) => item.id === id);
    if (draft) openPanelFor(draft);
  };

  const closePanel = () => {
    const id = selectedId;
    flushSync(() => {
      setPanelOpen(false);
      setRunOfShowFor(null);
    });
    focusBlock(id);
  };

  const saveDraft = async ({ name, start, end, guests }, openPanel) => {
    const day = dateKey(addDays(weekStart, openSlot.day));
    try {
      const { data } = await api.post('/api/events/event-drafts/', {
        current_step: 'step1',
        data: { steps: { step1: step1FromPopover({ name, guests, day, start, end }), step5: defaultTickets() } },
      });
      // The block has to be on the page before focus can move to it.
      flushSync(() => {
        setDrafts((current) => [...current, data]);
        setSelectedId(data.id);
        setOpenSlot(null);
        if (openPanel) {
          setPanelSection(Number(guests) >= 1 ? 'about' : 'when');
          setPanelOpen(true);
        }
      });
      if (!openPanel) focusBlock(data.id);
      return '';
    } catch {
      return 'This event could not be saved. Check your connection and try again.';
    }
  };

  const openDate = openSlot ? addDays(weekStart, openSlot.day) : null;
  const selectedDraft = drafts.find((draft) => draft.id === selectedId);
  const runOfShowDraft = panelOpen && selectedDraft && selectedDraft.id === runOfShowFor ? selectedDraft : null;

  const closeRunOfShow = () => {
    flushSync(() => setRunOfShowFor(null));
    // Desktop and phone share the one button in the panel header.
    document.querySelector('[data-ros-button]')?.focus();
  };

  return (
    <div className="design-root flex h-[calc(100dvh-68px)] flex-col overflow-hidden bg-surface-page max-[860px]:h-[calc(100dvh-57px-4rem)]">
      {loadError && <p role="alert" className="flex-none bg-status-danger-surface px-4 py-2 text-caption text-status-danger-content">{loadError}</p>}
      {resumeNotice && (
        <div
          role={resumeNotice.tone === 'error' ? 'alert' : 'status'}
          data-resume-notice={resumeNotice.tone}
          className={`flex flex-none items-center justify-between gap-2 px-4 py-1.5 text-caption ${resumeNotice.tone === 'error' ? 'bg-status-danger-surface text-status-danger-content' : 'bg-status-neutral-surface text-status-neutral-content'}`}
        >
          <span>{resumeNotice.text}</span>
          <button
            type="button"
            onClick={() => setResumeNotice(null)}
            className={`min-h-8 flex-none rounded-pill px-2 font-semibold underline underline-offset-2 ${focusRing}`}
          >
            Dismiss
          </button>
        </div>
      )}
      <div className={`relative grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] ${panelOpen ? (wide ? 'min-[1393px]:grid-cols-[240px_minmax(0,1fr)]' : 'min-[1393px]:grid-cols-[minmax(0,1fr)_clamp(540px,32%,640px)]') : ''}`}>
        <WeekCalendar
          weekStart={weekStart}
          canGoBack={weekStart > thisWeek}
          onChangeWeek={changeWeek}
          hint={blocks.length ? 'Click an event to edit it, or an empty time to add another.' : 'Click an empty time to create an event.'}
          blocks={blocks}
          selectedId={selectedId}
          openSlot={openSlot}
          cursor={cursor}
          onCursor={setCursor}
          phoneDay={phoneDay}
          onPhoneDay={setPhoneDay}
          isPhone={isPhone}
          oneDay={panelOpen && wide && !isPhone}
          onPickSlot={(day, hour) => { setWide(false); pickSlot(day, hour); }}
          onPickBlock={pickBlock}
        >
          {openSlot && (
            <EventPopover
              key={`${weekStart.getTime()}-${openSlot.day}-${openSlot.hour}`}
              dayLabel={`${DAY_NAMES[openSlot.day].slice(0, 3)} ${openDate.getDate()} ${openDate.toLocaleString('en-ZA', { month: 'short' })}`}
              hour={openSlot.hour}
              style={popoverPosition(openSlot)}
              onClose={closePopover}
              onSave={saveDraft}
            />
          )}
        </WeekCalendar>
        {panelOpen && selectedDraft && (
          <EventPanel
            key={selectedDraft.id}
            api={api}
            wide={wide}
            onWideChange={(next) => {
              // The narrow calendar shows one day, so it has to be this event's.
              const block = blocks.find((item) => item.id === selectedId);
              if (next && block) setPhoneDay(block.day);
              setWide(next);
            }}
            draft={selectedDraft}
            venueResources={venueResources}
            artistResources={artistResources}
            serviceResources={serviceResources}
            onRequestsChanged={reloadRequests}
            initialSection={panelSection}
            onSaved={onDraftSaved}
            onClose={closePanel}
            onOpenRunOfShow={() => setRunOfShowFor(selectedDraft.id)}
          />
        )}
      </div>
      {runOfShowDraft && (
        <RunOfShowDialog
          key={runOfShowDraft.id}
          api={api}
          draftId={runOfShowDraft.id}
          draftName={runOfShowDraft.data?.steps?.step1?.name || ''}
          isPhone={isPhone}
          onClose={closeRunOfShow}
        />
      )}
    </div>
  );
}
