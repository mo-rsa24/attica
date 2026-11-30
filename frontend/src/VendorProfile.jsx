import React, {useEffect, useMemo, useState} from "react";
import {Link, useNavigate, useParams} from "react-router-dom";
import {FaPaperPlane, FaStar, FaCalendarPlus} from "react-icons/fa";
import "./vendor-profile.css";
import {useAuth} from "./AuthContext";
import {EventSelector, BookingModal} from "./components/booking";


export default function VendorProfile() {
    const {username} = useParams();
    const {user, tokens} = useAuth();
    const navigate = useNavigate();

    const [vendor, setVendor] = useState(null);
    const [loading, setLoading] = useState(true);
    const [fetchError, setFetchError] = useState(null);

    const [showFullBio, setShowFullBio] = useState(false);

    const [creatingRoom, setCreatingRoom] = useState(false);
    const [chatError, setChatError] = useState(null);

    // Booking flow state
    const [showEventSelector, setShowEventSelector] = useState(false);
    const [showBookingModal, setShowBookingModal] = useState(false);
    const [selectedEvent, setSelectedEvent] = useState(null);
    const [currentChatroom, setCurrentChatroom] = useState(null);

    useEffect(() => {
        let cancelled = false;

        async function load() {
            try {
                setLoading(true);
                setFetchError(null);

                const res = await fetch(`/api/vendors/by-username/${username}/`);
                if (!res.ok) throw new Error(`Failed to load vendor (${res.status})`);

                const data = await res.json();
                if (!cancelled) setVendor(data);
            } catch (e) {
                if (!cancelled) setFetchError(e?.message || "Failed to load vendor");
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        load();
        return () => {
            cancelled = true;
        };
    }, [username]);

    const bio = useMemo(() => vendor?.description || "", [vendor]);
    const listings = useMemo(() => vendor?.services || [], [vendor]);
    const reviews = useMemo(() => vendor?.reviews || [], [vendor]);

    const ensureRoom = async () => {
        setChatError(null);

        // Must have auth + vendor + user
        if (!tokens?.access) {
            setChatError("Please sign in to send a DM.");
            return null;
        }
        if (!vendor || !user) {
            setChatError("We couldn't load your account details. Please try again.");
            return null;
        }
        const vendorUserId = vendor.user_id || vendor.user?.id;
        if (!vendorUserId) {
            setChatError("This vendor can't receive messages right now.");
            return null;
        }

        // Prevent duplicate creates
        if (creatingRoom) return null;

        setCreatingRoom(true);
        try {
            const res = await fetch("/api/chat/rooms/", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${tokens.access}`,
                },
                body: JSON.stringify({
                    organizer: user.id,
                    vendor: vendorUserId,
                }),
            });

            if (!res.ok) {
                let detail = "Unable to open chat right now. Please try again.";
                try {
                    const errorData = await res.json();
                    if (errorData?.detail) detail = errorData.detail;
                } catch {
                    // ignore JSON parse errors and use default detail
                }
                setChatError(detail);
                return null;
            }

            return await res.json();
        } finally {
            setCreatingRoom(false);
        }
    };

    const handleStartChat = async () => {
        const created = await ensureRoom();
        if (created?.id) {
            navigate(`/dm/${created.id}`);
        }
    };

    const handlePlaceBid = async () => {
        // First check if user is signed in
        if (!tokens?.access) {
            setChatError("Please sign in to request a booking.");
            return;
        }
        // Show event selector to pick which event to book for
        setShowEventSelector(true);
    };

    const handleEventSelect = async (event) => {
        setShowEventSelector(false);
        setSelectedEvent(event);

        // Create or get chatroom with event context
        const vendorUserId = vendor.user_id || vendor.user?.id;
        if (!vendorUserId) {
            setChatError("This vendor can't receive bookings right now.");
            return;
        }

        setCreatingRoom(true);
        try {
            const res = await fetch("/api/chat/rooms/", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${tokens.access}`,
                },
                body: JSON.stringify({
                    organizer: user.id,
                    vendor: vendorUserId,
                    event: event.id,
                }),
            });

            if (!res.ok) {
                let detail = "Unable to create booking right now. Please try again.";
                try {
                    const errorData = await res.json();
                    if (errorData?.detail) detail = errorData.detail;
                } catch {
                    // ignore JSON parse errors
                }
                setChatError(detail);
                return;
            }

            const room = await res.json();
            setCurrentChatroom(room);
            setShowBookingModal(true);
        } catch (e) {
            setChatError("Failed to prepare booking. Please try again.");
        } finally {
            setCreatingRoom(false);
        }
    };

    const handleBookingSuccess = (booking) => {
        // Navigate to the chat room after successful booking creation
        if (booking.chatroom_id || currentChatroom?.id) {
            navigate(`/dm/${booking.chatroom_id || currentChatroom.id}?booking=${booking.id}`);
        }
    };

    if (loading) {
        return (
            <div className="vendor-profile vp-state">
                <p role="status">Loading…</p>
            </div>
        );
    }

    if (fetchError) {
        return (
            <div className="vendor-profile vp-state">
                <p className="vp-error" role="alert">{fetchError}</p>
            </div>
        );
    }

    if (!vendor) return null;

    return (
        <>
            <div className="vendor-profile">
                <div className="vp-banner" aria-hidden="true" />
                <div className="vp-column">
                    <header className="vp-header">
                        <img src={vendor.profile_image || "/static/default_profile.jpg"}
                             alt={vendor.name} className="vp-avatar" />
                        <div className="vp-identity">
                            <h1>{vendor.name}</h1>
                            <p className="vp-meta">Joined in 2021</p>
                            <div className="vp-rating"><FaStar aria-hidden="true" /><span>{vendor.rating}</span></div>
                        </div>
                        <div className="vp-actions">
                            <button onClick={handleStartChat}
                                    disabled={!tokens?.access || !user || creatingRoom}
                                    className="vp-button">
                                <FaPaperPlane aria-hidden="true" />{creatingRoom ? "Opening…" : "DM"}
                            </button>
                            {user?.user_type === "organizer" && (
                                <button onClick={handlePlaceBid}
                                        disabled={!tokens?.access || creatingRoom}
                                        className="vp-button vp-primary">
                                    <FaCalendarPlus aria-hidden="true" />{creatingRoom ? "Preparing…" : "Request Booking"}
                                </button>
                            )}
                        </div>
                    </header>
                    {chatError && <p className="vp-error" role="status">{chatError}</p>}
                    <section className="vp-section" aria-labelledby="vendor-about-heading">
                        <h2 id="vendor-about-heading">About</h2>
                        <div className="vp-about">
                            <div className="vp-bio">
                                <p>{showFullBio || bio.length < 200 ? bio : `${bio.slice(0, 200)}...`}</p>
                                {!showFullBio && bio.length > 200 && (
                                    <button className="vp-more" onClick={() => setShowFullBio(true)}>Show more</button>
                                )}
                            </div>
                            <div className="vp-details">
                                <p><span aria-hidden="true">🌍</span> From Johannesburg</p>
                                <p><span aria-hidden="true">💬</span> Speaks English</p>
                                <p><span aria-hidden="true">❤️</span> Travel, Photography</p>
                            </div>
                        </div>
                    </section>
                    <section className="vp-section" aria-labelledby="vendor-reviews-heading">
                        <h2 id="vendor-reviews-heading">Reviews</h2>
                        {reviews.length === 0 ? <p className="vp-empty">No reviews yet.</p> : (
                            <div className="vp-reviews">
                                {reviews.map((r) => (
                                    <article key={r.id} className="vp-review">
                                        <div className="vp-review-author">
                                            <img src={r.user_avatar || "/static/default_profile.jpg"} alt="avatar" />
                                            <div><h3>{r.user}</h3><p className="vp-meta">{r.date}</p></div>
                                        </div>
                                        <div className="vp-rating"><FaStar aria-hidden="true" />{r.rating}</div>
                                        <p>{r.comment}</p>
                                    </article>
                                ))}
                            </div>
                        )}
                    </section>
                    {listings.length > 0 && (
                        <section className="vp-section" aria-labelledby="vendor-services-heading">
                            <h2 id="vendor-services-heading">Services by {vendor.name}</h2>
                            <div className="vp-services">
                                {listings.map((service) => (
                                    <Link to={`/services/${service.id}`} key={service.id} className="vp-service">
                                        <img src={service.image} alt={service.name} />
                                        <div className="vp-service-body">
                                            <h3>{service.name}</h3>
                                            <div className="vp-rating"><FaStar aria-hidden="true" />
                                                <span>{service.rating}</span><span>·</span>
                                                {service.price && <span>${service.price}</span>}
                                            </div>
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        </section>
                    )}
                </div>
            </div>

            {/* Event Selector Modal */}
            <EventSelector
                open={showEventSelector}
                onClose={() => setShowEventSelector(false)}
                onSelect={handleEventSelect}
                providerName={vendor?.name}
            />

            {/* Booking Modal */}
            <BookingModal
                open={showBookingModal}
                onClose={() => {
                    setShowBookingModal(false);
                    setSelectedEvent(null);
                    setCurrentChatroom(null);
                }}
                event={selectedEvent}
                provider={{
                    id: vendor?.user_id || vendor?.user?.id,
                    name: vendor?.name,
                    entity_id: vendor?.id,
                }}
                providerType="vendor"
                chatroomId={currentChatroom?.id}
                onSuccess={handleBookingSuccess}
            />
        </>
    );
}
