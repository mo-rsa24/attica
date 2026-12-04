import React, { useEffect, useMemo, useState } from 'react';
import { FaBolt, FaClock, FaMapMarkerAlt } from 'react-icons/fa';
import { Link } from 'react-router-dom';
import { BookingPage } from './components/booking/BookingLayout';

const SortPill = ({ isActive, label, description, onClick, icon }) => {
    const IconComponent = icon;
    return (
        <button
            onClick={onClick}
            aria-pressed={isActive}
            className={`events-sort flex items-center space-x-3 px-4 py-3 rounded-full border transition ${
                isActive
                    ? 'bg-pink-50 border-pink-500 text-pink-700 shadow-sm'
                : 'bg-white border-gray-200 text-gray-700 hover:border-pink-300'
        }`}
    >
            <div className={`events-sort-icon p-2 rounded-full ${isActive ? 'bg-pink-100 text-pink-700' : 'bg-gray-100 text-gray-600'}`}>
                <IconComponent />
            </div>
            <div className="text-left">
                <p className="font-semibold text-sm">{label}</p>
                <p className="text-xs text-gray-500">{description}</p>
            </div>
        </button>
    );
};

const EventCardSkeleton = () => (
    <div className="animate-pulse bg-white rounded-2xl shadow-md overflow-hidden">
        <div className="h-48 bg-gray-200" />
        <div className="p-4 space-y-3">
            <div className="h-4 bg-gray-200 rounded w-1/2" />
            <div className="h-3 bg-gray-200 rounded w-full" />
            <div className="h-3 bg-gray-200 rounded w-3/4" />
        </div>
    </div>
);

// The organizer's own picture when there is one that loads, and a plain dark block
// otherwise, never a stock photo.
const EventThumb = ({ src }) => {
    const [broken, setBroken] = useState(false);
    return src && !broken
        ? <img src={src} alt="" loading="lazy" onError={() => setBroken(true)} className="booking-event-thumb" />
        : <span className="booking-event-thumb" aria-hidden="true" />;
};

const SORT_OPTIONS = {
    popular: {
        label: 'Most Popular',
        description: 'Trending with the highest guest interest',
        icon: FaBolt,
    },
    recent: {
        label: 'Most Recent',
        description: 'Fresh drops happening soon',
        icon: FaClock,
    },
    closest: {
        label: 'Closest',
        description: 'Events near your current location',
        icon: FaMapMarkerAlt,
    },
};

const sortEvents = (items, sortKey) => {
    const events = [...items];
    switch (sortKey) {
        case 'popular':
            return events.sort((a, b) => (b.guest_count || 0) - (a.guest_count || 0));
        case 'closest':
            return events.sort((a, b) => {
                const aDistance = typeof a.distance_km === 'number' ? a.distance_km : Number.POSITIVE_INFINITY;
                const bDistance = typeof b.distance_km === 'number' ? b.distance_km : Number.POSITIVE_INFINITY;
                if (aDistance === bDistance) {
                    return new Date(b.date || b.created_at || 0) - new Date(a.date || a.created_at || 0);
                }
                return aDistance - bDistance;
            });
        case 'recent':
        default:
            return events.sort(
                (a, b) => new Date(b.date || b.created_at || 0) - new Date(a.date || a.created_at || 0)
            );
    }
};

export default function Events() {
    const [events, setEvents] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedSort, setSelectedSort] = useState('popular');
    const [userLocation, setUserLocation] = useState(null);
    const [locationStatus, setLocationStatus] = useState('');

    const filteredEvents = useMemo(() => {
        if (!searchTerm) return events;
        const query = searchTerm.toLowerCase();
        return events.filter(event => {
            const locationName =
                event.location_detail?.name ||
                event.location?.name ||
                event.location?.address ||
                '';
            return (
                event.name?.toLowerCase().includes(query) ||
                locationName.toLowerCase().includes(query) ||
                event.category?.toLowerCase().includes(query)
            );
        });
    }, [events, searchTerm]);

    useEffect(() => {
        if (selectedSort !== 'closest' || userLocation) return;

        if (typeof navigator === 'undefined' || !navigator.geolocation) {
            setLocationStatus('Location access is not supported in this browser.');
            return;
        }

        setLocationStatus('Fetching your location to find nearby events...');
        navigator.geolocation.getCurrentPosition(
            position => {
                setUserLocation({
                    lat: position.coords.latitude,
                    lng: position.coords.longitude,
                });
                setLocationStatus('');
            },
            () => {
                setLocationStatus('We could not access your location. Showing recent events instead.');
            }
        );
    }, [selectedSort, userLocation]);

    useEffect(() => {
        let isMounted = true;
        const controller = new AbortController();

        const fetchEvents = async () => {
            setIsLoading(true);
            setError('');
            const shouldUseLocation = selectedSort === 'closest' && userLocation;
            const url = shouldUseLocation
                ? `/api/events/events/?lat=${userLocation.lat}&lng=${userLocation.lng}`
                : '/api/events/events/';

            try {
                const response = await fetch(url, { signal: controller.signal });
                if (!response.ok) {
                    throw new Error('Unable to load events');
                }
                const payload = await response.json();
                const rawEvents = Array.isArray(payload) ? payload : payload?.results || [];
                const activeSort = selectedSort === 'closest' && !userLocation ? 'recent' : selectedSort;
                const sortedEvents = sortEvents(rawEvents, activeSort);
                if (isMounted) {
                    setEvents(sortedEvents);
                }
            } catch (err) {
                if (isMounted && err.name !== 'AbortError') {
                    setError('We ran into an issue loading events. Please try again.');
                    console.error(err);
                }
            } finally {
                if (isMounted) {
                    setIsLoading(false);
                }
            }
        };

        fetchEvents();

        return () => {
            isMounted = false;
            controller.abort();
        };
    }, [selectedSort, userLocation]);

    return (
        <BookingPage>
            <header>
                <h1>Events</h1>
                <p className="text-gray-600 mt-2">Discover live events, explore the details, and find your next experience.</p>
            </header>
            <div className="events-controls">
            <div className="events-search mt-5 max-w-md">
                <label htmlFor="events-search" className="block text-sm font-medium mb-1">Search events</label>
                <input id="events-search" value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
                    placeholder="Event name, location, or category" className="w-full border px-3 py-2" />
            </div>
            <div className="booking-event-toolbar" aria-label="Sort events">
                {Object.entries(SORT_OPTIONS).map(([key, option]) => <SortPill key={key}
                    isActive={selectedSort === key} {...option} onClick={() => setSelectedSort(key)} />)}
            </div>
            </div>
            {locationStatus && <p role="status" className="text-sm text-gray-600 mb-4">{locationStatus}</p>}
            <section aria-label="Discovered events">
                <p role="status" className="text-sm text-gray-600 mb-4">{isLoading ? 'Loading events…' : `Showing ${filteredEvents.length} events`}</p>
                {error && (
                    <div role="alert" className="mb-6 p-4 rounded-lg bg-rose-50 border border-rose-200 text-rose-700">
                        {error}
                    </div>
                )}

                {isLoading ? (
                    <div className="events-skeletons grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {Array.from({ length: 6 }).map((_, idx) => (
                            <EventCardSkeleton key={idx} />
                        ))}
                    </div>
                ) : filteredEvents.length === 0 ? (
                    <div className="bg-white rounded-2xl p-10 text-center shadow-sm">
                        <p className="text-lg font-semibold text-gray-800 mb-2">No events match your search.</p>
                        <p className="text-gray-500 mb-4">
                            Try adjusting your search terms or switching to a different sorting option.
                        </p>
                        <button
                            onClick={() => {
                                setSearchTerm('');
                                setSelectedSort('popular');
                            }}
                            className="px-4 py-2 bg-pink-600 text-white rounded-lg font-semibold hover:bg-pink-700 transition"
                        >
                            Clear filters
                        </button>
                    </div>
                ) : (
                    <div className="booking-event-list">
                        {filteredEvents.map(event => {
                            const date = new Date(event.date);
                            const validDate = !Number.isNaN(date.getTime());
                            const location = event.location_detail?.name || event.location?.name || event.location?.address || event.venue || (typeof event.location === 'string' ? event.location : 'Location to be announced');
                            return <Link className="booking-event-row" key={event.id} to={`/events/${event.id}`}>
                                <span className="booking-event-date" aria-hidden="true">
                                    {validDate ? date.toLocaleDateString('en-US', {month: 'short'}) : 'Date'}
                                    <b>{validDate ? date.getDate() : '—'}</b>
                                </span>
                                <EventThumb src={event.banner_image || event.image_url} />
                                <span><span className="block font-semibold text-gray-900">{event.name}</span>
                                    <span className="text-sm text-gray-600">{event.category || 'Event'} · {location}</span>
                                    <span className="sr-only">{validDate ? date.toLocaleDateString('en-US') : 'Date to be announced'}</span>
                                </span>
                                <span className="booking-event-side">
                                    {event.guest_count != null && <span className="block">About {event.guest_count} guests planned</span>}
                                    {typeof event.distance_km === 'number' && <span>{event.distance_km.toFixed(1)} km away</span>}
                                </span>
                            </Link>;
                        })}
                    </div>
                )}
            </section>
        </BookingPage>
    );
}