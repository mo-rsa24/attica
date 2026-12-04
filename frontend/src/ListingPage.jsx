import React, { useEffect, useRef, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { FaStar, FaMapMarkerAlt, FaRegHeart, FaHeart, FaShareSquare, FaChevronDown, FaChevronUp } from 'react-icons/fa';
import { useAuth } from './AuthContext';
import ReservationWidget from './ReservationWidget';
import RequestToBookModal from './RequestToBook2.jsx'

// The public service gallery uses only photos from the existing detail response.
function ServicePhoto({ src, label, className }) {
    const [failed, setFailed] = useState(false);
    return failed ? (
        <span role="img" aria-label={`${label}: Image unavailable`} className={`${className} flex items-center justify-center bg-gray-800 text-white text-sm p-2`}>
            Image unavailable
        </span>
    ) : <img src={src} alt={label} className={className} onError={() => setFailed(true)} />;
}

function ImageGallery({ images, name }) {
    const [isOpen, setIsOpen] = useState(false);
    const [selectedIndex, setSelectedIndex] = useState(0);
    const dialogRef = useRef(null);
    const openerRef = useRef(null);
    const thumbnailsRef = useRef(null);
    const scrollRef = useRef(null);
    const label = index => `${name || 'Service'} — photo ${index + 1}`;
    const focusStyle = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500';

    const restorePage = () => {
        if (scrollRef.current !== null) {
            document.body.style.overflow = scrollRef.current;
            scrollRef.current = null;
        }
    };
    useEffect(() => () => {
        if (scrollRef.current !== null) document.body.style.overflow = scrollRef.current;
        openerRef.current?.focus();
    }, []);
    useEffect(() => {
        if (dialogRef.current?.open) {
            thumbnailsRef.current?.children[selectedIndex]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
    }, [selectedIndex, isOpen]);

    const openModal = (index, event) => {
        openerRef.current = event.currentTarget;
        setSelectedIndex(index);
        setIsOpen(true);
        scrollRef.current = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        dialogRef.current.showModal();
    };
    const closeModal = () => dialogRef.current.close();
    const move = delta => setSelectedIndex(index => (index + delta + images.length) % images.length);

    if (images.length === 0) {
        return <div className="h-96 bg-gray-800 rounded-xl flex items-center justify-center text-white">No photos available</div>;
    }

    return (
        <div className="relative">
            <div className="grid grid-cols-4 grid-rows-2 gap-2 h-96 rounded-2xl overflow-hidden">
                {images.slice(0, 5).map((src, index) => (
                    <button type="button" key={`${index}:${src}`} aria-label={`Open ${label(index)}`} aria-haspopup="dialog"
                        className={`${index === 0 ? 'col-span-2 row-span-2' : 'col-span-1 row-span-1'} min-h-0 min-w-0 ${focusStyle.replace('focus-visible:outline-offset-2', 'focus-visible:outline-offset-[-3px]')}`}
                        onClick={event => openModal(index, event)}>
                        <ServicePhoto src={src} label={label(index)} className="h-full w-full object-cover hover:opacity-90 transition-opacity" />
                    </button>
                ))}
            </div>
            <button type="button" onClick={event => openModal(0, event)} aria-haspopup="dialog"
                className={`absolute bottom-4 right-4 bg-white text-gray-800 px-4 py-2 rounded-lg shadow-md text-sm font-semibold hover:bg-gray-100 transition ${focusStyle}`}>
                Show all photos ({images.length})
            </button>
            <dialog ref={dialogRef} aria-label={`${name || 'Service'} photos`}
                className="fixed inset-0 m-auto bg-gray-950 text-white rounded-xl p-4 backdrop:bg-black/90"
                style={{ width: 'min(960px, 100%)', maxWidth: '100vw', maxHeight: '100dvh' }}
                onClose={() => { setIsOpen(false); restorePage(); openerRef.current?.focus(); }}
                onKeyDown={event => {
                    if (event.key === 'Tab') {
                        const buttons = [...event.currentTarget.querySelectorAll('button:not(:disabled)')];
                        const first = buttons[0];
                        const last = buttons[buttons.length - 1];
                        if (event.shiftKey && document.activeElement === first) {
                            event.preventDefault();
                            last?.focus();
                        } else if (!event.shiftKey && document.activeElement === last) {
                            event.preventDefault();
                            first?.focus();
                        }
                        return;
                    }
                    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                        event.preventDefault();
                        move(event.key === 'ArrowLeft' ? -1 : 1);
                    }
                }}>
                <div className="flex justify-end">
                    <button type="button" autoFocus onClick={closeModal} className={`px-4 py-2 rounded border ${focusStyle}`}>Close photos</button>
                </div>
                {isOpen && <>
                <div className="h-[50dvh] my-3">
                    <ServicePhoto key={images[selectedIndex]} src={images[selectedIndex]} label={label(selectedIndex)} className="h-full w-full object-contain" />
                </div>
                <p aria-live="polite" aria-atomic="true" className="text-center break-words">{selectedIndex + 1} of {images.length} · {label(selectedIndex)}</p>
                <div className="flex justify-between gap-2 my-3">
                    <button type="button" disabled={images.length === 1} onClick={() => move(-1)} className={`px-4 py-2 border rounded disabled:opacity-50 ${focusStyle}`}>Previous photo</button>
                    <button type="button" disabled={images.length === 1} onClick={() => move(1)} className={`px-4 py-2 border rounded disabled:opacity-50 ${focusStyle}`}>Next photo</button>
                </div>
                <div ref={thumbnailsRef} role="group" aria-label="Photo thumbnails" className="flex gap-2 overflow-x-auto p-1">
                    {images.map((src, index) => (
                        <button type="button" key={`${index}:${src}`} aria-label={`View ${label(index)}`} aria-pressed={selectedIndex === index}
                            onClick={() => setSelectedIndex(index)}
                            className={`shrink-0 w-20 h-16 rounded overflow-hidden border-2 ${selectedIndex === index ? 'border-white' : 'border-transparent'} ${focusStyle}`}>
                            <ServicePhoto src={src} label={label(index)} className="w-full h-full object-cover" />
                        </button>
                    ))}
                </div>
                </>}
            </dialog>
        </div>
    );
}

// 2. Title & Metadata: More detailed and styled
function TitleMetadata({ name, rating, reviewsCount, location, vendor }) {
    return (
        <div className="py-6">
            <h1 className="text-4xl font-bold text-gray-900">{name}</h1>
            <div className="flex flex-wrap items-center text-gray-600 text-md mt-2 gap-x-4 gap-y-2">
                <div className="flex items-center">
                    <FaStar className="text-yellow-500 mr-1" />
                    <span>{rating} ({reviewsCount} reviews)</span>
                </div>
                <span>·</span>
                <div className="flex items-center">
                    <FaMapMarkerAlt className="mr-1" />
                    <span>{location}</span>
                </div>
            </div>
        </div>
    );
}

// 3. Reusable Feature Grid (previously QuickFacts)
function FeatureGrid({ title, items }) {
    if (!items || items.length === 0) return null;

    return (
        <div className="py-6 border-t">
            <h2 className="text-2xl font-semibold mb-4">{title}</h2>
            <div className="grid grid-cols-2 gap-4 text-gray-700">
                {items.map((item, i) => (
                    <div key={i} className="flex items-center space-x-3">
                        {/* You can use a library like react-icons here */}
                        <span className="text-xl">✓</span>
                        <span>{item.name || item}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

// 4. Enhanced Description
function Description({ text }) {
    const [isExpanded, setIsExpanded] = useState(false);
    const isLongText = text && text.length > 300;

    return (
        <div className="py-6 border-t">
            <h2 className="text-2xl font-semibold mb-4">About this service</h2>
            <div className={`text-gray-800 leading-relaxed overflow-hidden transition-all duration-300 ${isExpanded ? 'max-h-full' : 'max-h-40'}`}>
                <p>{text}</p>
            </div>
            {isLongText && (
                <button onClick={() => setIsExpanded(!isExpanded)} className="text-blue-600 font-semibold mt-2 hover:underline">
                    {isExpanded ? 'Show less' : 'Show more'}
                </button>
            )}
        </div>
    );
}

// 5. Host Profile Card
function HostProfile({ host }) {
    if (!host) return null;
    return (
        <div className="py-6 border-t">
            <h2 className="text-2xl font-semibold mb-4">Meet your host</h2>
            <div className="flex items-center space-x-4 bg-gray-50 p-4 rounded-xl">
                <img src={host.profile_image} alt={host.name} className="w-20 h-20 rounded-full object-cover" />
                <div>
                    <h3 className="text-xl font-bold">{host.name}</h3>
                    <p className="text-sm text-gray-600">{host.service_count} services · ⭐ {host.rating}</p>
                    <Link to={`/vendor/${host.username}`} className="text-blue-600 font-semibold mt-1 inline-block">View Profile</Link>
                </div>
            </div>
        </div>
    );
}

// 6. Styled Reviews Section
function Reviews({ reviews }) {
    if (!reviews || reviews.length === 0) {
        return (
            <div className="py-6 border-t">
                <h2 className="text-2xl font-semibold mb-4">No reviews yet</h2>
                <p className="text-gray-600">Be the first to review this service after you book.</p>
            </div>
        );
    }
    return (
        <div className="py-6 border-t">
            <h2 className="text-2xl font-semibold mb-4">What guests are saying</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {reviews.slice(0, 4).map((r) => (
                    <div key={r.id}>
                        <div className="flex items-center mb-2">
                            <img src={r.user_avatar} alt={r.user_name} className="w-12 h-12 rounded-full object-cover mr-4" />
                            <div>
                                <p className="font-semibold">{r.user_name}</p>
                                <div className="text-sm text-gray-500">{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</div>
                            </div>
                        </div>
                        <p className="text-gray-700 line-clamp-3">{r.comment}</p>
                    </div>
                ))}
            </div>
        </div>
    );
}

// 7. Fixed Location Map
function LocationMap({ lat, lng, locationName }) {
    // Check for valid, non-zero coordinates
    const hasValidCoords = typeof lat === 'number' && typeof lng === 'number' && lat !== 0 && lng !== 0;
    // Check for a valid, non-empty location name as a fallback
    const hasValidName = typeof locationName === 'string' && locationName.trim() !== '';

    let mapSrc = '';
    if (hasValidCoords) {
        mapSrc = `https://maps.google.com/maps?q=${lat},${lng}&hl=es&z=14&amp;output=embed`;
    } else if (hasValidName) {
        mapSrc = `https://maps.google.com/maps?q=${encodeURIComponent(locationName)}&output=embed`;
    }


    return (
        <div className="py-6 border-t">
            <h2 className="text-2xl font-semibold mb-4">Location</h2>
            {mapSrc ? (
                <>
                    <div className="h-96 w-full rounded-2xl overflow-hidden bg-gray-200">
                        <iframe
                            title="Service Location"
                            src={mapSrc}
                            className="w-full h-full border-0"
                            loading="lazy"
                        ></iframe>
                    </div>
                    <p className="mt-4 font-semibold text-gray-800">{locationName}</p>
                    <p className="text-sm text-gray-500">Exact location is provided after booking.</p>
                </>
            ) : (
                <div className="h-96 w-full rounded-2xl bg-gray-100 flex items-center justify-center">
                    <p className="text-gray-500">Location information is not available.</p>
                </div>
            )}
        </div>
    );
}

// 8. Styled Accordion for Policies
function PoliciesAccordion({ policies }) {
    const [openIndex, setOpenIndex] = useState(null);

    const toggleItem = (index) => {
        setOpenIndex(openIndex === index ? null : index);
    };

    if (!policies || policies.length === 0) return null;

    return (
        <div className="py-6 border-t">
            <h2 className="text-2xl font-semibold mb-4">Things to know</h2>
            <div className="space-y-2">
                {policies.map((p, i) => (
                    <div key={i} className="border-b">
                        <button
                            className="w-full flex justify-between items-center py-4 text-left"
                            onClick={() => toggleItem(i)}
                        >
                            <span className="font-semibold capitalize">{p.type}</span>
                            <span>{openIndex === i ? <FaChevronUp /> : <FaChevronDown />}</span>
                        </button>
                        {openIndex === i && (
                            <div className="pb-4 text-gray-700">
                                {p.text}
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
}

// 9. Sticky Reservation Widget
function ReservationWidget2({ price, serviceId, userRole }) {
    const navigate = useNavigate();
    const [guests, setGuests] = useState(1);

    const handleBooking = () => {
        // This would navigate to a detailed booking page or open a modal
        navigate(`/services/${serviceId}/request`);
    };

    const isOrganizer = userRole === 'EVENT_ORGANIZER';

    return (
        <div className="sticky top-24">
            <div className="bg-white p-6 rounded-2xl shadow-lg border">
                <p className="text-2xl font-bold">
                    R {price} <span className="text-base font-normal text-gray-600">/ day</span>
                </p>
                <div className="mt-4 space-y-4">
                    <div>
                        <label className="block text-xs font-semibold mb-1">DATES</label>
                        <input type="text" placeholder="Select dates" className="w-full p-2 border rounded-md" />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold mb-1">GUESTS</label>
                        <input type="number" value={guests} onChange={e => setGuests(e.target.value)} min="1" className="w-full p-2 border rounded-md" />
                    </div>
                    {isOrganizer ? (
                        <button onClick={handleBooking} className="w-full bg-pink-600 text-white font-bold py-3 rounded-lg hover:bg-pink-700 transition-all">
                            Request to Book
                        </button>
                    ) : (
                        <p className="text-center text-sm text-gray-500">Log in as an event organizer to book.</p>
                    )}
                    <p className="text-center text-xs text-gray-500">You won't be charged yet</p>
                </div>
                <div className="mt-4 pt-4 border-t text-sm">
                    <div className="flex justify-between">
                        <span>R {price} x 1 day</span>
                        <span>R {price}</span>
                    </div>
                    <div className="flex justify-between font-bold mt-2">
                        <span>Total</span>
                        <span>R {price}</span>
                    </div>
                </div>
            </div>
        </div>
    );
}


// Main Listing Page Component
export default function ListingPage() {
    const { id } = useParams();
    const { user } = useAuth();
    const [service, setService] = useState(null);
    const [isLoading, setIsLoading] = useState(true);

    const [isRequestModalOpen, setRequestModalOpen] = useState(false);

    useEffect(() => {
        setIsLoading(true);
        fetch(`/api/vendors/services/${id}/`)
            .then(res => {
                if (!res.ok) throw new Error('Service not found');
                return res.json();
            })
            .then(data => {
                setService(data);
            })
            .catch(error => {
                console.error("Failed to fetch service:", error);
            })
            .finally(() => {
                setIsLoading(false);
            });
    }, [id]);

    if (isLoading) {
        return <div className="text-center py-40 text-2xl font-semibold">Loading...</div>;
    }

    if (!service) {
        return <div className="text-center py-40 text-2xl font-semibold">Service not found.</div>;
    }

    // Prepare data for child components
    const images = [service.image, ...(service.gallery?.map(g => g?.image) || [])]
        .filter(image => typeof image === 'string' && image.trim());
    const userRole = user?.roles?.includes('EVENT_ORGANIZER') ? 'EVENT_ORGANIZER' : 'GUEST';


    const handleOpenRequestModal = () => {
        setRequestModalOpen(true);
    };

    return (
        <div className="page-pad max-w-screen-lg mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <ImageGallery key={id} images={images} name={service.name} />
            <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_24rem] lg:grid-cols-[minmax(0,1fr)_400px] min-[861px]:grid-cols-[minmax(0,1fr)_clamp(340px,28%,440px)] gap-12 mt-8">
                {/* Main Content Column */}
                <div className="min-w-0 [overflow-wrap:anywhere]">
                    <TitleMetadata
                        name={service.name}
                        rating={service.rating}
                        reviewsCount={service.reviews.length}
                        location={service.location_tags}
                    />
                    <Description text={service.description} />
                    <FeatureGrid title="What this service offers" items={service.amenities} />
                    <Reviews reviews={service.reviews} />
                    <LocationMap lat={service.latitude} lng={service.longitude} locationName={service.location_tags} />
                    <PoliciesAccordion policies={service.policies} />
                    <HostProfile host={service.vendor} />
                </div>

                {/* Sticky Reservation Column */}
                <div className="min-w-0">
                     <ReservationWidget
                        service={service}
                        userRole={"organizer"} // This would be fetched dynamically
                        onRequestToBookClick={handleOpenRequestModal}
                    />
                </div>
            <RequestToBookModal
                            isOpen={isRequestModalOpen}
                            onClose={() => setRequestModalOpen(false)}
                            serviceId={service.id}
                        />

            </div>
        </div>
    );
}