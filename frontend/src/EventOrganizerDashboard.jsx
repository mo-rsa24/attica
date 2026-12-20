import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from './AuthContext';
import {
  FaCalendarAlt,
  FaUsers,
  FaCheckCircle,
  FaClock,
  FaPlus,
  FaComments,
  FaChevronRight,
  FaStore,
  FaMusic,
  FaMapMarkerAlt,
  FaListAlt,
  FaUserPlus,
} from 'react-icons/fa';
import { BookingCard, BookingStatusBadge } from './components/booking';

const providerTypeIcons = {
  vendor: FaStore,
  artist: FaMusic,
  venue: FaMapMarkerAlt,
};

function SummaryCard({ icon: Icon, title, count, color, onClick }) {
  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-xl p-5 shadow-sm border border-gray-100 hover:shadow-md transition-shadow cursor-pointer ${onClick ? 'hover:border-pink-200' : ''}`}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-500 mb-1">{title}</p>
          <p className="text-2xl font-bold text-gray-900">{count}</p>
        </div>
        <div className={`p-3 rounded-xl ${color}`}>
          <Icon className="w-6 h-6 text-white" />
        </div>
      </div>
    </div>
  );
}

function matchesEvent(row, event) {
  return event.isDraft
    ? row.event_draft != null && String(row.event_draft) === String(event.id)
    : row.event != null && String(row.event) === String(event.id);
}

function eventStartLabel(event) {
  const start = event.scheduled_start_at || event.start_date || event.data?.steps?.step1?.start_date;
  const value = start || event.scheduled_date || event.date;
  if (!value) return 'Date not set';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date not set';
  const day = date.toLocaleDateString('en-GB', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  }).replace(',', '');
  return start && start.includes('T')
    ? `${day}, ${date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })}`
    : day;
}

function EventSection({ event, bookings, schedulingBookings, schedulingRequests, onCancelBooking }) {
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(true);

  const bookingsByStatus = useMemo(() => ({
    drafts: bookings.filter(b => b.status === 'draft'),
    pending: bookings.filter(b => b.status === 'pending'),
    confirmed: bookings.filter(b => b.status === 'successful'),
    rejected: bookings.filter(b => b.status === 'rejected'),
  }), [bookings]);

  const providers = schedulingBookings.filter(booking => {
    const source = schedulingRequests.find(request => String(request.id) === String(booking.source_request));
    return booking.status === 'confirmed' && (matchesEvent(booking, event) || (event.isDraft && source && matchesEvent(source, event)));
  });
  const waiting = schedulingRequests.filter(request =>
    matchesEvent(request, event) && ['pending', 'counter_proposed'].includes(request.status)
  ).length;
  const providerNames = providers.slice(0, 3).map(booking =>
    booking.resource_display_name || 'Unnamed provider'
  ).join(', ');

  return (
    <div data-testid={`event-card-${event.isDraft ? 'draft' : 'event'}-${event.id}`} className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
      {/* Event Header */}
      <div className="px-6 py-4 flex items-center justify-between">
        <button
          onClick={() => setExpanded(!expanded)}
          className="flex items-center gap-4 flex-1 text-left hover:opacity-80 transition-opacity"
        >
          <div className="p-3 bg-pink-100 rounded-xl">
            <FaCalendarAlt className="w-5 h-5 text-pink-600" />
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">
              {event.name || event.data?.name || 'Untitled Event'}
            </h3>
            <p className="text-sm text-gray-500">
              <span data-testid="event-start">{eventStartLabel(event)}</span>
              {event.isDraft && <span className="ml-2 px-1.5 py-0.5 text-xs bg-yellow-100 text-yellow-700 rounded">Draft</span>}
            </p>
            <p className="text-sm text-gray-500" data-testid="event-providers">
              {providers.length ? `${providers.length} provider${providers.length === 1 ? '' : 's'} booked: ${providerNames}${providers.length > 3 ? ` and ${providers.length - 3} more` : ''}` : 'No providers booked yet'}
            </p>
            {waiting > 0 && <p className="text-sm text-gray-500" data-testid="event-waiting">{waiting} request{waiting === 1 ? '' : 's'} waiting</p>}
            {event.reserved_ticket_count != null && <p className="text-sm text-gray-500">{event.reserved_ticket_count} tickets sold</p>}
          </div>
        </button>
        <div className="flex items-center gap-3 flex-shrink-0">
          <div className="flex gap-2">
            {bookingsByStatus.confirmed.length > 0 && (
              <span className="px-2 py-1 text-xs font-medium bg-green-100 text-green-700 rounded-full">
                {bookingsByStatus.confirmed.length} confirmed
              </span>
            )}
            {bookingsByStatus.pending.length > 0 && (
              <span className="px-2 py-1 text-xs font-medium bg-yellow-100 text-yellow-700 rounded-full">
                {bookingsByStatus.pending.length} pending
              </span>
            )}
          </div>
          {/* Manage providers — re-enters wizard step 3 for drafts, or marketplace for published */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              if (event.isDraft) {
                navigate(`/listing/${event.id}/step3`);
              } else {
                navigate(`/services?event=${event.id}`);
              }
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-pink-600 border border-pink-200 rounded-lg hover:bg-pink-50 transition-colors"
            title={event.isDraft ? 'Return to provider booking step' : 'Browse marketplace to add providers'}
          >
            <FaUserPlus className="w-3 h-3" />
            {event.isDraft ? 'Add Providers' : 'Find Providers'}
          </button>
          <button onClick={() => setExpanded(!expanded)}>
            <FaChevronRight
              className={`w-4 h-4 text-gray-400 transition-transform ${expanded ? 'rotate-90' : ''}`}
            />
          </button>
        </div>
      </div>

      {/* Bookings */}
      {expanded && bookings.length > 0 && (
        <div className="px-6 pb-6 border-t border-gray-100">
          <div className="grid gap-4 mt-4 md:grid-cols-2 lg:grid-cols-3">
            {bookings.map((booking) => (
              <BookingCard
                key={booking.id}
                booking={booking}
                userRole="organizer"
                onCancel={onCancelBooking}
              />
            ))}
          </div>
        </div>
      )}

      {expanded && bookings.length === 0 && (
        <div className="px-6 pb-6 border-t border-gray-100">
          <div className="text-center py-8 text-gray-500">
            <FaUsers className="w-12 h-12 mx-auto mb-3 text-gray-300" />
            <p>No providers booked yet.</p>
            <button
              onClick={() => navigate(`/services?event=${event.id}`)}
              className="mt-3 text-pink-600 hover:text-pink-700 font-medium"
            >
              Find Providers
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const SCHEDULING_STATUS_LABEL = {
  pending: 'Awaiting response',
  approved: 'Approved',
  declined: 'Declined',
  counter_proposed: 'Counter proposed',
  withdrawn: 'Withdrawn',
  expired: 'Expired',
};

const SCHEDULING_STATUS_COLOR = {
  pending: 'bg-yellow-100 text-yellow-700',
  approved: 'bg-emerald-100 text-emerald-700',
  declined: 'bg-red-100 text-red-700',
  counter_proposed: 'bg-violet-100 text-violet-700',
  withdrawn: 'bg-gray-100 text-gray-600',
  expired: 'bg-gray-100 text-gray-500',
};

function SchedulingRequestRow({ request }) {
  const statusColor = SCHEDULING_STATUS_COLOR[request.status] || 'bg-gray-100 text-gray-600';
  const statusLabel = SCHEDULING_STATUS_LABEL[request.status] || request.status;
  const fmtDate = (v) => v ? new Date(v).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

  return (
    <Link
      to={`/bookings/${request.id}`}
      className="flex items-center justify-between p-4 bg-white border border-gray-100 rounded-xl hover:border-pink-200 hover:shadow-sm transition-all"
    >
      <div className="min-w-0">
        <p className="font-semibold text-gray-900 truncate">
          {request.resource_display_name || `Request #${request.id}`}
        </p>
        <p className="text-sm text-gray-500 mt-0.5">
          {request.event_title ? `Event: ${request.event_title} · ` : ''}
          {fmtDate(request.requested_start_at)}
        </p>
      </div>
      <div className="flex items-center gap-3 flex-shrink-0">
        <span className={`px-2.5 py-1 text-xs font-semibold rounded-full ${statusColor}`}>
          {statusLabel}
        </span>
        <FaChevronRight className="text-gray-300 w-3 h-3" />
      </div>
    </Link>
  );
}

function SchedulingBookingRow({ booking }) {
  const fmtDate = (v) => v ? new Date(v).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
  return (
    <Link
      to={`/booking-detail/${booking.id}`}
      className="flex items-center justify-between p-4 bg-white border border-gray-100 rounded-xl hover:border-pink-200 hover:shadow-sm transition-all"
    >
      <div className="min-w-0">
        <p className="font-semibold text-gray-900 truncate">
          {booking.resource_display_name || `Booking #${booking.id}`}
        </p>
        <p className="text-sm text-gray-500 mt-0.5">
          {fmtDate(booking.start_at)} — {fmtDate(booking.end_at)}
        </p>
      </div>
      <div className="flex items-center gap-3 flex-shrink-0">
        <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-emerald-100 text-emerald-700 capitalize">
          {booking.status}
        </span>
        <FaChevronRight className="text-gray-300 w-3 h-3" />
      </div>
    </Link>
  );
}

export default function EventOrganizerDashboard() {
  const { user, tokens } = useAuth();
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [schedulingRequests, setSchedulingRequests] = useState([]);
  const [schedulingBookings, setSchedulingBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('all');

  useEffect(() => {
    const fetchData = async () => {
      if (!tokens?.access) return;

      setLoading(true);
      setError(null);

      try {
        const headers = { Authorization: `Bearer ${tokens.access}` };

        // Fetch all data in parallel
        const [eventsRes, bookingsRes, schedReqRes, schedBookRes] = await Promise.all([
          fetch('/api/events/my-events/', { headers }),
          fetch('/api/chat/bookings/?role=organizer', { headers }),
          fetch('/api/scheduling/requests/?role=organizer', { headers }),
          fetch('/api/scheduling/bookings/?role=organizer', { headers }),
        ]);

        if (!eventsRes.ok || !bookingsRes.ok) {
          throw new Error('Failed to fetch data');
        }

        const eventsData = await eventsRes.json();
        const bookingsData = await bookingsRes.json();

        const allEvents = [
          ...(eventsData.drafts || []).map(e => ({ ...e, isDraft: true })),
          ...(eventsData.published || []).map(e => ({ ...e, isDraft: false })),
        ];

        setEvents(allEvents);
        setBookings(bookingsData);

        if (schedReqRes.ok) {
          const d = await schedReqRes.json();
          setSchedulingRequests(Array.isArray(d) ? d : (d?.results ?? []));
        }
        if (schedBookRes.ok) {
          const d = await schedBookRes.json();
          setSchedulingBookings(Array.isArray(d) ? d : (d?.results ?? []));
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [tokens?.access]);

  const bookingStats = useMemo(() => ({
    drafts: bookings.filter(b => b.status === 'draft').length,
    pending: bookings.filter(b => b.status === 'pending').length,
    confirmed: bookings.filter(b => b.status === 'successful').length,
    total: bookings.length,
  }), [bookings]);

  // A request that became a booking counts once in the total, and a declined or withdrawn one not at all.
  const cardCounts = useMemo(() => ({
    pending: bookingStats.pending + schedulingRequests.filter(r => r.status === 'pending').length,
    confirmed: bookingStats.confirmed
      + schedulingBookings.filter(b => ['confirmed', 'in_progress', 'completed'].includes(b.status)).length,
    total: bookingStats.total
      + schedulingRequests.filter(r => !['declined', 'withdrawn'].includes(r.status)).length
      + schedulingBookings.filter(b => !b.source_request).length,
  }), [bookingStats, schedulingRequests, schedulingBookings]);

  const openCard = (tab) => {
    setActiveTab(schedulingRequests.length + schedulingBookings.length > 0 ? 'requests' : tab);
  };

  const filteredBookings = useMemo(() => {
    if (activeTab === 'all') return bookings;
    if (activeTab === 'drafts') return bookings.filter(b => b.status === 'draft');
    if (activeTab === 'pending') return bookings.filter(b => b.status === 'pending');
    if (activeTab === 'confirmed') return bookings.filter(b => b.status === 'successful');
    return bookings;
  }, [bookings, activeTab]);

  const bookingsByEvent = useMemo(() => {
    const map = new Map();
    filteredBookings.forEach(booking => {
      const eventId = booking.event;
      if (!map.has(eventId)) {
        map.set(eventId, []);
      }
      map.get(eventId).push(booking);
    });
    return map;
  }, [filteredBookings]);

  const handleCancelBooking = async (booking) => {
    if (!window.confirm('Are you sure you want to cancel this booking?')) return;

    // Scheduling bookings (from marketplace) use a different API than legacy chat bookings.
    const isSchedulingBooking = Boolean(booking.resource || booking.source_request);
    const url = isSchedulingBooking
      ? `/api/scheduling/bookings/${booking.id}/cancel/`
      : `/api/chat/bookings/${booking.id}/cancel/`;

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokens?.access}`,
          'Content-Type': 'application/json',
        },
        body: isSchedulingBooking ? JSON.stringify({ reason: '' }) : undefined,
      });

      if (!response.ok) {
        throw new Error('Failed to cancel booking');
      }

      if (isSchedulingBooking) {
        setSchedulingBookings(prev => prev.filter(b => b.id !== booking.id));
      } else {
        const updatedBooking = await response.json();
        setBookings(prev =>
          prev.map(b => b.id === updatedBooking.id ? updatedBooking : b)
        );
      }
    } catch (err) {
      alert(err.message);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-pink-200 border-t-pink-600 rounded-full animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 mb-4">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-pink-600 text-white rounded-lg hover:bg-pink-700"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Welcome back, {user?.username || 'Organizer'}
            </h1>
            <p className="text-gray-600 mt-1">
              Manage your events and provider bookings
            </p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => navigate('/scheduling')}
              className="px-4 py-2 text-gray-700 bg-white rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors flex items-center gap-2"
            >
              <FaCalendarAlt className="w-4 h-4" />
              Scheduling
            </button>
            <button
              onClick={() => navigate('/dm')}
              className="px-4 py-2 text-gray-700 bg-white rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors flex items-center gap-2"
            >
              <FaComments className="w-4 h-4" />
              Messages
            </button>
            <button
              onClick={() => navigate('/events/new')}
              className="px-4 py-2 bg-pink-600 text-white rounded-lg hover:bg-pink-700 transition-colors flex items-center gap-2"
            >
              <FaPlus className="w-4 h-4" />
              Create Event
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <SummaryCard
            icon={FaCalendarAlt}
            title="Total Events"
            count={events.length}
            color="bg-pink-500"
            onClick={() => navigate('/events')}
          />
          <SummaryCard
            icon={FaClock}
            title="Pending Responses"
            count={cardCounts.pending}
            color="bg-yellow-500"
            onClick={() => openCard('pending')}
          />
          <SummaryCard
            icon={FaCheckCircle}
            title="Confirmed"
            count={cardCounts.confirmed}
            color="bg-green-500"
            onClick={() => openCard('confirmed')}
          />
          <SummaryCard
            icon={FaUsers}
            title="Total Bookings"
            count={cardCounts.total}
            color="bg-blue-500"
            onClick={() => openCard('all')}
          />
        </div>

        {/* Tab Navigation */}
        <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
          {[
            { id: 'all', label: 'All Bookings' },
            { id: 'drafts', label: 'Drafts', count: bookingStats.drafts },
            { id: 'pending', label: 'Pending', count: bookingStats.pending },
            { id: 'confirmed', label: 'Confirmed', count: bookingStats.confirmed },
            { id: 'requests', label: 'Marketplace Requests', count: schedulingRequests.length + schedulingBookings.length },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-lg font-medium whitespace-nowrap transition-colors ${
                activeTab === tab.id
                  ? 'bg-pink-600 text-white'
                  : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-200'
              }`}
            >
              {tab.label}
              {tab.count !== undefined && tab.count > 0 && (
                <span className={`ml-2 px-2 py-0.5 text-xs rounded-full ${
                  activeTab === tab.id
                    ? 'bg-pink-500 text-white'
                    : 'bg-gray-100 text-gray-600'
                }`}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Marketplace Requests Tab */}
        {activeTab === 'requests' && (
          <div className="space-y-8">
            {/* Pending Requests */}
            <div>
              <h3 className="text-base font-bold text-gray-700 mb-3 flex items-center gap-2">
                <FaListAlt className="text-pink-500" /> Booking Requests
              </h3>
              {schedulingRequests.length === 0 ? (
                <div className="bg-white rounded-xl border border-gray-100 p-8 text-center text-gray-500">
                  <p className="font-medium">No booking requests yet.</p>
                  <Link to="/artists" className="mt-2 text-pink-600 hover:underline text-sm block">Browse artists</Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {schedulingRequests.map(req => <SchedulingRequestRow key={req.id} request={req} />)}
                </div>
              )}
            </div>

            {/* Confirmed Bookings */}
            <div>
              <h3 className="text-base font-bold text-gray-700 mb-3 flex items-center gap-2">
                <FaCheckCircle className="text-emerald-500" /> Confirmed Bookings
              </h3>
              {schedulingBookings.length === 0 ? (
                <div className="bg-white rounded-xl border border-gray-100 p-8 text-center text-gray-500">
                  <p className="font-medium">No confirmed bookings yet.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {schedulingBookings.map(b => <SchedulingBookingRow key={b.id} booking={b} />)}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Events with Chat Bookings */}
        {activeTab !== 'requests' && (
        <div className="space-y-6">
          {events.length === 0 ? (
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-12 text-center">
              <FaCalendarAlt className="w-16 h-16 mx-auto text-gray-300 mb-4" />
              <h3 className="text-xl font-semibold text-gray-900 mb-2">
                No events yet
              </h3>
              <p className="text-gray-600 mb-6">
                Create your first event to start booking providers.
              </p>
              <button
                onClick={() => navigate('/events/new')}
                className="px-6 py-3 bg-pink-600 text-white rounded-lg hover:bg-pink-700 transition-colors inline-flex items-center gap-2"
              >
                <FaPlus className="w-4 h-4" />
                Create Event
              </button>
            </div>
          ) : (
            events.map(event => {
              const eventBookings = bookingsByEvent.get(event.id) || [];
              // Show all events in 'all' tab, or only events with matching bookings in filtered tabs
              if (activeTab !== 'all' && eventBookings.length === 0) return null;

              return (
                <EventSection
                  key={`${event.isDraft ? 'draft' : 'event'}-${event.id}`}
                  event={event}
                  bookings={eventBookings}
                  schedulingBookings={schedulingBookings}
                  schedulingRequests={schedulingRequests}
                  onCancelBooking={handleCancelBooking}
                />
              );
            })
          )}
        </div>
        )}
      </div>
    </div>
  );
}
