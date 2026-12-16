import { useCallback, useEffect, useState } from 'react';

const REFRESH_MS = 10_000;
const listOf = (data) => (Array.isArray(data) ? data : data?.results || []);

async function allPages(api, url, params) {
  const rows = [];
  while (url) {
    const { data } = await api.get(url, { params });
    rows.push(...listOf(data));
    url = data.next || null;
    params = undefined;
  }
  return rows;
}

export function useResources(api, resourceType) {
  const [resources, setResources] = useState([]);
  useEffect(() => {
    let live = true;
    allPages(api, '/api/scheduling/resources/', { resource_type: resourceType })
      .then((rows) => { if (live) setResources(rows); })
      .catch(() => { if (live) setResources([]); });
    return () => { live = false; };
  }, [api, resourceType]);
  return resources;
}

/** Every request this organizer made, for the status letters on the calendar. */
export function useOrganizerRequests(api) {
  const [requests, setRequests] = useState([]);

  const reload = useCallback(async () => {
    try {
      setRequests(await allPages(api, '/api/scheduling/requests/', { role: 'organizer' }));
    } catch {
      // The last answer stays on screen until the next read succeeds.
    }
  }, [api]);

  useEffect(() => {
    reload();
    const timer = setInterval(reload, REFRESH_MS);
    window.addEventListener('focus', reload);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', reload);
    };
  }, [reload]);

  return { requests, reload };
}

/** How many tickets are reserved on a live event, which only its organizer can read. */
export function useReservedCount(api, liveEventId) {
  const [count, setCount] = useState(null);

  useEffect(() => {
    if (!liveEventId) return undefined;
    let live = true;
    const read = async () => {
      try {
        const { data } = await api.get(`/api/events/events/${liveEventId}/`);
        if (live) setCount(data.reserved_ticket_count);
      } catch {
        // The last count stays on screen until the next read succeeds.
      }
    };
    read();
    const timer = setInterval(read, REFRESH_MS);
    window.addEventListener('focus', read);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener('focus', read);
    };
  }, [api, liveEventId]);

  return count;
}

/**
 * This event's requests, read again every few seconds and whenever the tab regains
 * focus, because a provider answers from their own login.
 */
export function useEventRequests(api, draftId, liveEventId) {
  const [requests, setRequests] = useState([]);

  const refresh = useCallback(async () => {
    const queries = [{ event_draft_id: draftId }];
    if (liveEventId) queries.push({ event: liveEventId });
    try {
      const pages = await Promise.all(queries.map((params) => allPages(api, '/api/scheduling/requests/', params)));
      const byId = new Map();
      pages.forEach((rows) => rows.forEach((request) => byId.set(request.id, request)));
      setRequests([...byId.values()]);
    } catch {
      // The last answer stays on screen until the next read succeeds.
    }
  }, [api, draftId, liveEventId]);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [refresh]);

  return { requests, refresh };
}
