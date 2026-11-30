import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useLocation } from 'react-router-dom';
import useAxios from '../utils/useAxios';
import EventPanel from '../components/workspace/EventPanel';
import EventPopover from '../components/workspace/EventPopover';
import RunOfShowDialog from '../components/workspace/RunOfShowDialog';
import WeekCalendar from '../components/workspace/WeekCalendar';
import { focusBlock, focusSlot } from '../components/workspace/focus';
import { useOrganizerRequests, useResources } from '../components/workspace/useProviders';
import { partiesOf } from '../components/workspace/providerStatus';
import { defaultTickets, missingFrom, formFromDraft } from '../components/workspace/draftForm';
import {
  DAY_NAMES, addDays, blockFromDraft, dateKey, firstOpenSlot, mondayOf, slotIsPast, step1FromPopover, withLanes,
} from '../components/workspace/weekDates';

const PHONE = '(max-width: 860px)';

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
  return { left, top: `clamp(8px, ${((hour - 10) / 14) * 100}%, calc(100% - 408px))` };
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
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelSection, setPanelSection] = useState('about');
  // The draft whose run of show is open. Held by id so another draft's schedule never shows in it.
  const [runOfShowFor, setRunOfShowFor] = useState(null);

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
        }
      } catch {
        if (live) setLoadError('Your saved events could not be loaded. Refresh to try again.');
      }
    })();
    return () => { live = false; };
  }, [api]);

  // Create event pressed while already here is a new navigation to the same page.
  const location = useLocation();
  const arrivalKey = useRef(location.key);
  useEffect(() => {
    if (location.key === arrivalKey.current) return;
    arrivalKey.current = location.key;
    const slot = slotIsPast(weekStart, phoneDay, 18) ? firstOpenSlot(weekStart) : { day: phoneDay, hour: 18 };
    setPanelOpen(false);
    setRunOfShowFor(null);
    setCursor(slot);
    setPhoneDay(slot.day);
    setOpenSlot(slot);
  }, [location.key, weekStart, phoneDay]);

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
    const next = missingFrom(formFromDraft(draft)).find((item) => item.section);
    setPanelSection(next ? next.section : 'about');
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
    <div className="design-root flex h-[calc(100dvh-65px)] flex-col overflow-hidden bg-surface-page max-[860px]:h-[calc(100dvh-57px-4rem)]">
      {loadError && <p role="alert" className="flex-none bg-status-danger-surface px-4 py-2 text-caption text-status-danger-content">{loadError}</p>}
      <div className={`relative grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] ${panelOpen ? 'min-[1161px]:grid-cols-[minmax(0,1fr)_540px]' : ''}`}>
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
          onPickSlot={pickSlot}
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
