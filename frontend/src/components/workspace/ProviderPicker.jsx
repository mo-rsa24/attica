import { useEffect, useRef, useState } from 'react';
import { Button, Field } from '../ui';
import StateContent from '../ui/StateContent';
import ProviderRow from './ProviderRow';
import { endsAfterStart, hasGuests } from './draftForm';
import { toUtcMoment } from './weekDates';

const TABS = [['venue', 'Venue'], ['artist', 'Artists'], ['vendor', 'Services']];

export default function ProviderPicker({ api, initialTab, form, resources, requests, rowProps, onOpen, onPickVenue }) {
  const [tab, setTab] = useState(initialTab);
  const [q, setQ] = useState('');
  const [free, setFree] = useState(false);
  const [fits, setFits] = useState(true);
  const [city, setCity] = useState('');
  const [price, setPrice] = useState('');
  const [sort, setSort] = useState('match');
  const [offset, setOffset] = useState(0);
  const [retry, setRetry] = useState(0);
  const [state, setState] = useState('loading');
  const [data, setData] = useState({ results: [], count: 0, cities: [], off_platform: [] });
  const turn = useRef(0);
  const previousQuery = useRef(null);
  const valid = endsAfterStart(form)
    && Number.isFinite(new Date(`${form.startDate}T${form.startTime}`).getTime())
    && Number.isFinite(new Date(`${form.endDate}T${form.endTime}`).getTime());
  const start = valid ? toUtcMoment(form.startDate, form.startTime) : '';
  const end = valid ? toUtcMoment(form.endDate, form.endTime) : '';
  const guests = fits && hasGuests(form) && tab === 'venue' ? Number(form.guests) : '';
  const query = JSON.stringify({ resource_type: tab, q, city, sort, ...(price ? { max_price: price } : {}),
    ...(start ? { start_at: start, end_at: end, free } : {}), ...(guests ? { guests } : {}) });

  useEffect(() => {
    const current = ++turn.current;
    let live = true;
    if (previousQuery.current !== query) {
      previousQuery.current = query;
      if (offset) { setOffset(0); return undefined; }
    }
    setState('loading');
    const timer = setTimeout(async () => {
      try {
        const { data: answer } = await api.get('/api/scheduling/directory/', { params: { ...JSON.parse(query), limit: 20, offset } });
        if (!live || current !== turn.current) return;
        if (!Array.isArray(answer.results) || !Array.isArray(answer.cities) || !Array.isArray(answer.off_platform)) throw new Error('Invalid directory response');
        setData((previous) => ({ ...answer, results: offset ? [...previous.results, ...answer.results] : answer.results }));
        setState('idle');
      } catch {
        if (live && current === turn.current) setState('error');
      }
    }, 250);
    return () => { live = false; clearTimeout(timer); };
  }, [api, query, offset, retry]);

  const change = (setter) => (event) => { turn.current += 1; setter(event.target.value); setOffset(0); };
  const normalize = (item) => ({ ...item, id: item.resource_id, display_name: item.name, listed_price: item.price,
    venue: item.venue_id, venue_details: item.resource_type === 'venue' ? { id: item.venue_id, address: item.address, capacity: item.capacity, region: resources.get(item.resource_id)?.venue_details?.region } : null });
  const row = (resource, directory = false) => {
    const props = rowProps(resource, requests.get(resource.id));
    const facts = directory ? [resource.handle && `@${resource.handle}`, resource.city,
      props.detail, resource.capacity === 0 && '0 guests', resource.price == null && 'Price not set',
      resource.rating != null && `${resource.rating} (${resource.review_count} reviews)`].filter(Boolean).join(' · ') : props.detail;
    const badge = { free: 'Free that night', booked: 'Booked that night', not_listed: 'No open times that night' }[resource.availability];
    return <ProviderRow key={resource.id} {...props} photo={resource.photo_url || null} detail={facts} disabled={resource.availability === 'booked'}
      note={<>{badge && <span className="mr-2 inline-block rounded-pill bg-status-neutral-surface px-2 py-1 text-status-neutral-content">{badge}</span>}{props.note}</>}
      onOpen={(event) => onOpen(resource, event.currentTarget)} />;
  };
  const own = [...requests.values()].filter((request) => request.resource_type === tab);
  return (
    <div className="flex min-w-0 flex-col gap-field">
      <div role="tablist" aria-label="Provider type" className="flex flex-wrap gap-inline">
        {TABS.map(([type, label]) => <Button key={type} role="tab" aria-selected={tab === type} variant={tab === type ? 'primary' : 'secondary'}
          onClick={() => { turn.current += 1; setTab(type); setCity(''); setOffset(0); }}>{label}</Button>)}
      </div>
      <section aria-label="Your requests">
        <h3 className="text-card-title text-content-primary">Your requests</h3>
        {own.map((request) => row(resources.get(request.resource) || { id: request.resource, display_name: request.resource_display_name, resource_type: request.resource_type }))}
        {!own.length && <p className="text-caption text-content-muted">No requests yet.</p>}
      </section>
      <Field label="Search by name, @handle or city" value={q} onChange={change(setQ)} type="search" />
      <div className="flex flex-wrap gap-field">
        <label><input type="checkbox" checked={free && valid} disabled={!valid} onChange={(event) => { turn.current += 1; setFree(event.target.checked); setOffset(0); }} /> Free on {form.startDate || 'event date'}</label>
        {tab === 'venue' && <label><input type="checkbox" checked={fits && hasGuests(form)} disabled={!hasGuests(form)} onChange={(event) => { turn.current += 1; setFits(event.target.checked); setOffset(0); }} /> Fits {form.guests || 'expected'} guests</label>}
      </div>
      <div className="grid grid-cols-3 gap-inline max-[420px]:grid-cols-1">
        <Field as="select" label="City" value={city} onChange={change(setCity)}><option value="">Any</option>{data.cities.map((name) => <option key={name}>{name}</option>)}</Field>
        <Field as="select" label="Price" value={price} onChange={change(setPrice)}><option value="">Any</option>{[1000, 5000, 10000, 25000].map((amount) => <option key={amount} value={amount}>Up to R {amount}</option>)}</Field>
        <Field as="select" label="Sort" value={sort} onChange={change(setSort)}><option value="match">Best match</option><option value="price_low">Price: low first</option><option value="price_high">Price: high first</option><option value="rating">Rating</option></Field>
      </div>
      <StateContent state={state} loadingLabel="Loading providers" errorMessage="Providers could not be loaded." onRetry={() => setRetry((value) => value + 1)}>
        <div>{data.results.filter((item) => !requests.has(item.resource_id)).map((item) => row(normalize(item), true))}</div>
        {!data.count && <p>No providers match. Try changing your search or filters.</p>}
        <p role="status">Showing {data.results.length} of {data.count}</p>
        {data.results.length < data.count && <Button variant="secondary" onClick={() => setOffset(data.results.length)}>Show 20 more</Button>}
        {tab === 'venue' && <section aria-label="Not on Attica yet: nobody to talk to">
          <h3 className="text-card-title">Not on Attica yet: nobody to talk to</h3>
          {data.off_platform.map((venue) => <Button key={venue.venue_id} variant="quiet" onClick={() => onPickVenue(venue)}>{venue.name}, {venue.address}</Button>)}
          {!data.off_platform.length && <p className="text-caption text-content-muted">No other venues found.</p>}
        </section>}
      </StateContent>
    </div>
  );
}
