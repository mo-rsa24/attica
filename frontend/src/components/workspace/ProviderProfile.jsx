import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../ui';
import StateContent from '../ui/StateContent';
import ProviderRow from './ProviderRow';

export default function ProviderProfile({ api, resource, rowProps, request, requestAlert, flush, onClose }) {
  const [data, setData] = useState(null);
  const [state, setState] = useState('loading');
  const [retry, setRetry] = useState(0);
  const [messaging, setMessaging] = useState(false);
  const [error, setError] = useState('');
  const ref = useRef(null);
  const navigate = useNavigate();
  useEffect(() => { ref.current?.focus(); }, []);
  useEffect(() => {
    let live = true;
    setState('loading');
    api.get(`/api/scheduling/directory/${resource.id}/`).then(({ data: answer }) => {
      if (live) { setData(answer); setState('idle'); }
    }).catch(() => { if (live) setState('error'); });
    return () => { live = false; };
  }, [api, resource.id, retry]);
  const message = async () => {
    setMessaging(true);
    setError('');
    try {
      if (await flush() === false) throw new Error();
      const { data: room } = await api.post(`/api/chat/rooms/with/${encodeURIComponent(data.handle)}/`, {});
      if (!room.id) throw new Error();
      navigate(`/dm/${room.id}`);
    } catch { setError('The draft could not be saved or the conversation could not be opened. Try again.'); }
    finally { setMessaging(false); }
  };
  const keyDown = (event) => {
    if (event.key === 'Escape') { event.stopPropagation(); onClose(); }
    if (event.key !== 'Tab' || window.matchMedia('(min-width: 1393px)').matches) return;
    const stops = [...ref.current.querySelectorAll('button:not([disabled])')];
    const first = stops[0];
    const last = stops[stops.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  };
  const full = data ? { ...resource, ...data, id: data.resource_id, display_name: data.name, listed_price: data.price,
    venue_details: data.resource_type === 'venue' ? { id: data.venue_id, address: data.address, capacity: data.capacity, region: resource.venue_details?.region } : null } : resource;
  return (
    <section ref={ref} tabIndex={-1} role="region" aria-label="Provider profile" onKeyDown={keyDown}
      className="min-h-0 min-w-0 flex-1 overflow-y-auto border-l border-line-subtle bg-surface-card p-field max-[1392px]:absolute max-[1392px]:inset-0 max-[1392px]:z-40">
      <Button variant="quiet" onClick={onClose}>Back to providers</Button>
      {requestAlert}
      <StateContent state={state} errorMessage="This profile could not be loaded." onRetry={() => setRetry((value) => value + 1)}>
        {data && <>
          <ProviderRow {...rowProps(full, request)} photo={data.photo_url || null} />
          <p>{data.handle && `@${data.handle}`} {data.city}</p>
          <p className="my-field whitespace-pre-wrap">{data.about}</p>
          <p>{data.price == null ? 'Price not set' : `R ${Number(data.price).toLocaleString('en-ZA')}`}</p>
          {data.capacity != null && <p>Capacity: {data.capacity}</p>}
          {data.rating != null && <p>{data.rating} ({data.review_count} reviews)</p>}
          <div className="my-field grid grid-cols-3 gap-inline">{data.photos.slice(0, 9).map((photo, index) => <img key={`${photo}-${index}`} src={photo} alt={`${data.name}, photo ${index + 1}`} className="aspect-square w-full rounded-control object-cover" />)}</div>
          <Button variant="secondary" disabled={!data.handle} state={messaging ? 'loading' : 'idle'} loadingLabel="Opening conversation" onClick={message}>Message</Button>
          {error && <p role="alert">{error}</p>}
        </>}
      </StateContent>
    </section>
  );
}
