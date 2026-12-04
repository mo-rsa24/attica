import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import ReserveCard from './components/tickets/ReserveCard';
import EventDetails from './components/events/EventDetails';
import EventPoster from './components/events/EventPoster';
import { EventLoadFailed, EventLoading, EventMissing } from './components/events/EventPageStates';
import { featuresOf, goodToKnow, textOf, venueOf, whenText } from './components/events/eventFacts';
import useAxios from './utils/useAxios';

/*
 * The public event page, built from the approved design
 * artifacts/notes/the-design-system/other-screens-design/Event-Page.dc.html.
 * It reads only fields EventDetailSerializer returns and never lists other buyers.
 */

function failureText(error) {
  if (error?.response?.status === 401) return 'Your login has ended. Refresh the page to log in again.';
  return 'This event could not be loaded. Check your connection and try again.';
}

export default function EventListingPage() {
  const { id } = useParams();
  const api = useAxios();
  const [event, setEvent] = useState(null);
  const [state, setState] = useState('loading');
  const [failure, setFailure] = useState('');
  const latest = useRef(0);

  const load = useCallback(async () => {
    latest.current += 1;
    const asked = latest.current;
    setState('loading');
    try {
      const { data } = await api.get(`/api/events/events/${id}/`);
      if (asked !== latest.current) return;
      if (!data || typeof data !== 'object' || data.id === undefined) {
        setEvent(null);
        setFailure(failureText(null));
        setState('error');
        return;
      }
      setEvent(data);
      setState('ready');
    } catch (error) {
      if (asked !== latest.current) return;
      setEvent(null);
      if (error?.response?.status === 404) {
        setState('missing');
      } else {
        setFailure(failureText(error));
        setState('error');
      }
    }
  }, [api, id]);

  useEffect(() => {
    load();
  }, [load]);

  const onReserved = useCallback((count) => setEvent((current) => ({
    ...current,
    your_reserved_count: (current.your_reserved_count || 0) + count,
  })), []);

  if (state === 'loading') return <main className="design-root"><EventLoading /></main>;
  if (state === 'missing') return <main className="design-root"><EventMissing /></main>;
  if (state === 'error') return <main className="design-root"><EventLoadFailed message={failure} onRetry={load} /></main>;

  const venue = venueOf(event);
  const banner = textOf(event.banner_image);
  const image = textOf(event.image_url);
  // Publishing copies the only photo into both fields, so the same picture is shown once.
  const photo = image && image !== banner ? image : '';

  return (
    <main className="design-root bg-surface-page text-content-body min-[861px]:min-h-[calc(100vh-var(--strip-height))]">
      <EventPoster
        key={banner}
        category={textOf(event.category)}
        name={event.name}
        when={whenText(event)}
        venue={venue.line}
        banner={banner}
      />
      {/* The ticket card comes first in the page so a phone shows Reserve straight after the poster. */}
      <div className="mx-auto grid w-full max-w-[1184px] grid-cols-1 items-start gap-6 px-4 pb-9 pt-5 min-[861px]:max-w-none min-[861px]:px-8 min-[861px]:pt-6 min-[1161px]:grid-cols-[minmax(0,1fr)_clamp(368px,26%,420px)]">
        <div className="min-w-0 min-[1161px]:sticky min-[1161px]:top-[84px] min-[1161px]:col-start-2 min-[1161px]:row-start-1 [&>aside]:mb-0 [&>aside]:max-w-none">
          <ReserveCard api={api} event={event} onReserved={onReserved} />
        </div>
        <EventDetails
          className="min-[1161px]:col-start-1 min-[1161px]:row-start-1"
          about={textOf(event.notes)}
          photo={photo}
          name={event.name}
          features={featuresOf(event)}
          facts={goodToKnow(event)}
          venue={venue}
        />
      </div>
    </main>
  );
}
