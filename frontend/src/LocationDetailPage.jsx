import React, { useState, useEffect, Fragment } from 'react';
import { useParams } from 'react-router-dom';
import useAuthFetch from './utils/useAuthFetch';
import { Dialog, DialogPanel, DialogTitle, Tab } from '@headlessui/react';
import { motion as Motion } from 'framer-motion';
import { w3cwebsocket as W3CWebSocket } from "websocket";
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { Heart, Share2, Wifi, ParkingSquare, Wind, Users, MapPin, Star } from 'lucide-react';

// Helper function to conditionally join class names
function classNames(...classes) {
  return classes.filter(Boolean).join(' ');
}

// Mock API functions - replace with your actual API calls
const api = {
  toggleWishlist: (id, isWished) => {
    console.log(`Toggling wishlist for location ${id}. Currently wished: ${isWished}`);
    // Replace with actual fetch POST/DELETE request
    return Promise.resolve({ success: true, isWished: !isWished });
  },
  joinWaitlist: (id, desiredDate) => {
    console.log(`Joining waitlist for location ${id} on ${desiredDate}`);
    return Promise.resolve({ success: true });
  },
  postQuestion: (id, text) => {
    console.log(`Posting question for location ${id}: "${text}"`);
    return Promise.resolve({ success: true });
  }
};

// The venue reads need a sign-in. A refused read must never be treated as venue data.
const readJson = async (send, url) => {
    const response = await send(url);
    if (!response.ok) throw Object.assign(new Error('Venue request failed'), { status: response.status });
    return response.json();
};
// The two side lists are extras: if either cannot be read, the venue itself still shows.
const readList = (send, url) => readJson(send, url)
    .then(data => (Array.isArray(data) ? data : data?.results || []))
    .catch(() => []);

const FeatureIcon = ({ name }) => {
    // This component maps feature names to icons.
    // In a real app, you might get the icon name directly from the API.
    switch (name.toLowerCase()) {
        case 'wifi': return <Wifi className="w-6 h-6 text-rose-500" />;
        case 'parking': return <ParkingSquare className="w-6 h-6 text-rose-500" />;
        case 'air conditioning': return <Wind className="w-6 h-6 text-rose-500" />;
        case 'capacity': return <Users className="w-6 h-6 text-rose-500" />;
        default: return <Star className="w-6 h-6 text-rose-500" />;
    }
};


const VenuePhoto = ({ photo, className }) => {
    const [failed, setFailed] = useState(false);
    return !photo.image_url || failed ? (
        <span role="img" aria-label={`${photo.caption || photo.alt || 'Venue photo'} — Image unavailable`}
            className={`flex items-center justify-center bg-gray-900 text-white text-sm ${className}`}>Image unavailable</span>
    ) : <img src={photo.image_url} alt={photo.caption || photo.alt || 'Venue photo'}
        onError={() => setFailed(true)} className={className} />;
};

const LocationDetailPage = () => {
    const { id } = useParams();
    const authFetch = useAuthFetch();
    const [loadError, setLoadError] = useState('');
    const [location, setLocation] = useState(null);
    const [photoIndex, setPhotoIndex] = useState(0);
    const [similarLocations, setSimilarLocations] = useState([]);
    const [recommendations, setRecommendations] = useState([]);
    const [isLightboxOpen, setIsLightboxOpen] = useState(false);
    const [isOnWaitlist, setIsOnWaitlist] = useState(false);
    const [isWished, setIsWished] = useState(false);
    const [question, setQuestion] = useState('');

    useEffect(() => {
        // Fetch all data for the location page
        let current = true;
        setLocation(null);
        setLoadError('');
        const base = `/api/locations/locations/${id}/`;
        const loadLocationData = async () => {
            try {
                const [locData, simData, recData] = await Promise.all([
                    readJson(authFetch, base),
                    readList(authFetch, `${base}similar/`),
                    readList(authFetch, `${base}recommendations/`)
                ]);
                if (!current) return;
                setLocation(locData);
                setPhotoIndex(0);
                setIsLightboxOpen(false);
                setSimilarLocations(simData);
                setRecommendations(recData);
                // In a real app, you'd fetch the user's wishlist status
                // setIsWished(locData.is_wished_by_user);
            } catch (error) {
                if (!current) return;
                setLoadError(error.status === 404 ? 'We could not find that venue.'
                    : error.status === 401 ? 'Your sign-in ended. Sign in again to see this venue.'
                    : 'We could not load this venue. Please try again.');
            }
        };
        loadLocationData();
        return () => { current = false; };
    }, [id, authFetch]);

    useEffect(() => {
        // Set up WebSocket for real-time notifications
        if (!id) return;
        const client = new W3CWebSocket(`ws://127.0.0.1:8000/ws/waitlist/${id}/`);
        client.onopen = () => console.log('WebSocket Client Connected');
        client.onmessage = (message) => {
            const data = JSON.parse(message.data);
            if (data.type === 'waitlist.notification') {
                toast.success(data.message);
            }
        };
        return () => client.close();
    }, [id]);

    const handleToggleWishlist = async () => {
        try {
            const res = await api.toggleWishlist(id, isWished);
            if (res.success) {
                setIsWished(res.isWished);
                toast.success(res.isWished ? "Added to your wishlist!" : "Removed from your wishlist.");
            }
        } catch {
            toast.error("Could not update wishlist.");
        }
    };

    const handleJoinWaitlist = async () => {
        try {
            await api.joinWaitlist(id, new Date().toISOString().split('T')[0]); // Using today as an example
            setIsOnWaitlist(true);
            toast.info("You've been added to the waitlist!");
        } catch {
            toast.error("Could not join the waitlist.");
        }
    };

    const handleAskQuestion = async (e) => {
        e.preventDefault();
        if (!question.trim()) {
            toast.warn("Please enter a question.");
            return;
        }
        try {
            await api.postQuestion(id, question);
            setQuestion('');
            toast.success("Your question has been submitted!");
        } catch {
            toast.error("Failed to submit your question.");
        }
    };

    if (loadError) {
        return <div role="alert" className="max-w-md mx-auto text-center px-4 py-24 text-gray-700">{loadError}</div>;
    }

    if (!location) {
        return <div className="flex justify-center items-center h-screen">Loading...</div>;
    }

    const galleryImages = location.images?.filter(img => img.image_type === 'gallery') || [];

    // Keep the hero once when it also occurs in the existing gallery.
    const photos = location.image_url
        ? [galleryImages.find(photo => photo.image_url === location.image_url) || { image_url: location.image_url, alt: location.name },
            ...galleryImages.filter(photo => photo.image_url !== location.image_url)]
        : galleryImages.length ? galleryImages : [{ image_url: null, alt: location.name }];
    const selectedIndex = Math.min(photoIndex, photos.length - 1);
    const photo = photos[selectedIndex];
    const movePhoto = delta => setPhotoIndex((selectedIndex + delta + photos.length) % photos.length);
    const viewerButton = 'rounded px-3 py-2 border border-white/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white disabled:opacity-40';

    return (
        <>
            <ToastContainer position="bottom-right" autoClose={5000} hideProgressBar={false} />
            <div className="page-pad max-w-screen-xl mx-auto p-4 sm:p-6 lg:p-8">
                {/* Breadcrumbs and Actions */}
                <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
                    <nav className="min-w-0 [overflow-wrap:anywhere] text-sm text-gray-500">
                        <span>Home</span> → <span>Locations</span> → <span className="font-medium text-gray-700">{location.name}</span>
                    </nav>
                    <div className="flex items-center gap-4">
                        <button onClick={handleToggleWishlist} className="flex items-center gap-2 text-gray-600 hover:text-rose-500 transition-colors">
                            <Heart className={classNames("w-5 h-5", isWished ? "text-rose-500 fill-current" : "")} />
                            <span>{isWished ? 'Wishlisted' : 'Wishlist'}</span>
                        </button>
                        <button className="flex items-center gap-2 text-gray-600 hover:text-rose-500 transition-colors">
                            <Share2 className="w-5 h-5" />
                            <span>Share</span>
                        </button>
                    </div>
                </div>

                {/* Main Content Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
                    {/* Left Column */}
                    <div className="min-w-0 lg:col-span-3 [overflow-wrap:anywhere]">
                        {/* Hero Gallery */}
                        <div className="relative">
                            <button type="button" aria-haspopup="dialog" aria-label="Open venue photos"
                                className="block w-full rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-500"
                                onClick={event => { event.currentTarget.focus(); setIsLightboxOpen(true); }}>
                                <VenuePhoto key={photo.image_url} photo={photo}
                                    className="rounded-xl shadow-lg w-full h-[450px] object-cover" />
                            </button>
                            <div className="absolute bottom-4 left-0 right-0 px-4">
                                <div className="flex gap-2 bg-black/30 backdrop-blur-sm p-2 rounded-xl overflow-x-auto">
                                    {galleryImages.slice(0, 7).map((item, index) => (
                                        <button key={item.id ?? index} type="button" aria-label={`Select venue photo ${index + 1}`}
                                            aria-pressed={photo === item} onClick={() => setPhotoIndex(photos.findIndex(candidate => candidate === item || (item.image_url && candidate.image_url === item.image_url)))}
                                            className={`shrink-0 rounded-lg border-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white ${photo === item ? 'border-rose-500' : 'border-transparent hover:border-white/50'}`}>
                                            <VenuePhoto key={item.image_url} photo={item} className="w-20 h-20 rounded-lg object-cover shadow-sm" />
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Right Column (Summary Panel) */}
                    <div className="min-w-0 lg:col-span-2 [overflow-wrap:anywhere]">
                        <div className="sticky top-8 min-[861px]:top-[88px] bg-white p-6 rounded-xl shadow-lg space-y-6">
                            <h1 className="text-3xl lg:text-4xl font-bold">{location.name}</h1>
                            <div className="flex items-center gap-2 text-gray-600">
                                <MapPin className="w-5 h-5 text-gray-400" />
                                <span>{location.address}</span>
                            </div>
                            <div className="text-4xl font-bold text-rose-600">
                                ${location.price} <span className="text-lg font-normal text-gray-500">/ event</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-gray-600 border-t border-b py-4">
                                <div className="flex items-center gap-2"><Users className="w-5 h-5 text-rose-500"/><span>Capacity: {location.capacity}</span></div>
                                <div className="flex items-center gap-2"><Star className="w-5 h-5 text-rose-500"/><span>{location.rating} ({location.reviews?.length || 0} reviews)</span></div>
                            </div>
                            {location.bookable === false && <p className="text-content-muted">{location.bookable_reason || 'Not on Attica yet'}</p>}
                            <button disabled={location.bookable === false} className="disabled:bg-status-neutral-surface disabled:text-status-neutral-content disabled:transform-none disabled:cursor-not-allowed w-full bg-rose-600 hover:bg-rose-700 text-white py-3 rounded-lg shadow-md transition transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-rose-500">
                                Request to Book
                            </button>
                            <button
                                onClick={handleJoinWaitlist}
                                disabled={isOnWaitlist}
                                className="w-full bg-gray-200 hover:bg-gray-300 text-gray-800 py-3 rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {isOnWaitlist ? 'You are on the waitlist' : 'Join Waitlist'}
                            </button>
                             {location.listed_date && <p className="text-xs text-center text-gray-400">Listed on {new Date(location.listed_date).toLocaleDateString()}</p>}
                        </div>
                    </div>
                </div>

                {/* Details Section */}
                <div className="mt-12 grid grid-cols-1 lg:grid-cols-5 gap-8">
                    <div className="min-w-0 lg:col-span-3 [overflow-wrap:anywhere]">
                        {/* Description */}
                        <div className="mb-12">
                            <h2 className="text-2xl font-bold mb-4">About this Venue</h2>
                            <p className="text-gray-700 leading-relaxed min-[861px]:max-w-[68ch]">{location.description}</p>
                        </div>

                        {/* Features */}
                         <div className="mb-12">
                            <h2 className="text-2xl font-bold mb-4">What this place offers</h2>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {location.features?.map(f => (
                                    <div key={f.id} className="flex items-center gap-3">
                                        <FeatureIcon name={f.name} />
                                        <span>{f.name}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Media Tabs */}
                        <div className="mb-12">
                             <Tab.Group as="div" className="w-full">
                                <Tab.List className="flex space-x-1 rounded-xl bg-rose-900/20 p-1">
                                    {['Gallery', 'Virtual Tour'].map((category) => (
                                        <Tab key={category} as={Fragment}>
                                        {({ selected }) => (
                                            <button className={classNames('w-full rounded-lg py-2.5 text-sm font-medium leading-5', 'ring-white/60 ring-offset-2 ring-offset-rose-400 focus:outline-none focus:ring-2', selected ? 'bg-white text-rose-700 shadow' : 'text-blue-100 hover:bg-white/[0.12] hover:text-white' )}>
                                            {category}
                                            </button>
                                        )}
                                        </Tab>
                                    ))}
                                </Tab.List>
                                <Tab.Panels className="mt-2">
                                    <Tab.Panel className="rounded-xl bg-white p-3 ring-white/60 ring-offset-2 ring-offset-blue-400 focus:outline-none focus:ring-2">
                                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                                            {galleryImages.map(img => (
                                                <Motion.img whileHover={{ scale: 1.05 }} key={img.id} src={img.image_url} alt="Gallery" className="rounded-lg shadow-md aspect-square object-cover"/>
                                            ))}
                                        </div>
                                    </Tab.Panel>
                                    <Tab.Panel className="rounded-xl bg-white p-3 ring-white/60 ring-offset-2 ring-offset-blue-400 focus:outline-none focus:ring-2">
                                        {location.virtual_tour_url ?
                                            <iframe src={location.virtual_tour_url} className="w-full h-96 border-none rounded-lg" allowFullScreen></iframe> :
                                            <p className="text-center text-gray-500 py-12">No virtual tour available.</p>}
                                    </Tab.Panel>
                                </Tab.Panels>
                            </Tab.Group>
                        </div>

                        {/* Q&A Section */}
                        <div className="my-10">
                            <h2 className="text-2xl font-bold mb-4">Questions & Answers</h2>
                            <div className="bg-gray-50 p-6 rounded-lg">
                                 {/* Display existing questions here */}
                                <form onSubmit={handleAskQuestion} className="mt-4">
                                    <textarea
                                        value={question}
                                        onChange={(e) => setQuestion(e.target.value)}
                                        className="w-full p-3 border rounded-lg focus:ring-rose-500 focus:border-rose-500 transition"
                                        placeholder="Have a question? Ask the organizer."
                                        rows="3"
                                    ></textarea>
                                    <button type="submit" className="mt-3 bg-rose-600 text-white px-6 py-2 rounded-lg hover:bg-rose-700 transition">
                                        Ask Question
                                    </button>
                                </form>
                            </div>
                        </div>

                    </div>
                    <div className="min-w-0 lg:col-span-2 [overflow-wrap:anywhere]">
                         {/* Agent Info */}
                        <div className="sticky top-8 min-[861px]:top-[88px] space-y-8">
                             {location.agent_name && (
                                 <div className="p-6 bg-white rounded-xl shadow-lg flex items-center gap-4">
                                    <img src={location.agent_avatar_url || 'https://placehold.co/80x80/e2e8f0/4a5568?text=Agent'} className="w-20 h-20 rounded-full shadow-md" alt={location.agent_name}/>
                                    <div>
                                        <h3 className="text-xl font-semibold">Hosted by {location.agent_name}</h3>
                                        <p className="text-gray-600">{location.agent_organization}</p>
                                        <button className="mt-3 text-sm bg-gray-200 hover:bg-gray-300 text-gray-800 px-4 py-2 rounded-md transition">
                                            Message Organizer
                                        </button>
                                    </div>
                                </div>
                             )}
                            {/* Embedded Map */}
                            <div className="rounded-xl shadow-lg overflow-hidden">
                                <iframe
                                    src={`https://maps.google.com/maps?q=${encodeURIComponent(location.address)}&output=embed`}
                                    className="w-full h-64 border-none"
                                    loading="lazy"
                                ></iframe>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Carousels */}
                <div className="mt-16 border-t pt-12">
                    <h2 className="text-2xl font-bold mb-6">Similar Venues</h2>
                    <div className="flex overflow-x-auto gap-6 pb-4 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
                        {similarLocations.map(item => (
                            <div key={item.id} className="flex-shrink-0 w-64 bg-white rounded-lg shadow-md transform hover:-translate-y-1 transition">
                                <img src={item.image_url || 'https://placehold.co/300x200/e2e8f0/4a5568?text=Venue'} className="h-40 w-full object-cover rounded-t-lg" alt={item.name}/>
                                <div className="p-4">
                                    <p className="font-semibold truncate">{item.name}</p>
                                    <p className="text-gray-600 text-sm">${item.price}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
                 <div className="mt-12">
                    <h2 className="text-2xl font-bold mb-6">You May Also Like</h2>
                    <div className="flex overflow-x-auto gap-6 pb-4 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
                        {recommendations.map(item => (
                            <div key={item.id} className="flex-shrink-0 w-64 bg-white rounded-lg shadow-md transform hover:-translate-y-1 transition">
                                <img src={item.image_url || 'https://placehold.co/300x200/e2e8f0/4a5568?text=Venue'} className="h-40 w-full object-cover rounded-t-lg" alt={item.name}/>
                                <div className="p-4">
                                    <p className="font-semibold truncate">{item.name}</p>
                                    <p className="text-gray-600 text-sm">${item.price}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Lightbox */}
            <Dialog open={isLightboxOpen} onClose={() => setIsLightboxOpen(false)} className="fixed inset-0 z-50"
                onKeyDown={event => {
                    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                        event.preventDefault();
                        movePhoto(event.key === 'ArrowLeft' ? -1 : 1);
                    }
                }}>
                <DialogPanel className="fixed inset-0 flex flex-col gap-3 bg-gray-950 p-4 text-white overflow-y-auto">
                    <div className="flex items-center justify-between gap-3">
                        <DialogTitle className="text-lg font-semibold">Photos of {location.name}</DialogTitle>
                        <button type="button" data-autofocus className={viewerButton} onClick={() => setIsLightboxOpen(false)}>Close photos</button>
                    </div>
                    <div className="flex-1 min-h-0 flex items-center justify-center" data-testid="venue-photo-stage">
                        <VenuePhoto key={`${selectedIndex}-${photo.image_url}`} photo={photo} className="w-full h-full min-h-24 object-contain" />
                    </div>
                    <div aria-live="polite" aria-atomic="true" className="text-center break-words">
                        <p>{selectedIndex + 1} of {photos.length}</p>
                        <p className="max-h-24 overflow-y-auto">{photo.caption || photo.alt || 'Venue photo'}</p>
                    </div>
                    <div className="flex justify-center gap-4">
                        <button type="button" className={viewerButton} disabled={photos.length < 2} onClick={() => movePhoto(-1)}>Previous photo</button>
                        <button type="button" className={viewerButton} disabled={photos.length < 2} onClick={() => movePhoto(1)}>Next photo</button>
                    </div>
                    <div aria-label="Photo thumbnails" className="flex shrink-0 gap-3 overflow-x-auto p-1">
                        {photos.map((item, index) => <button key={index} type="button" aria-label={`Show photo ${index + 1}`}
                            aria-current={index === selectedIndex ? 'true' : undefined} onClick={() => setPhotoIndex(index)}
                            className={`h-16 w-16 shrink-0 overflow-hidden rounded border-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white ${index === selectedIndex ? 'border-white' : 'border-transparent'}`}>
                            <VenuePhoto key={item.image_url} photo={item} className="w-full h-full object-cover" />
                        </button>)}
                    </div>
                </DialogPanel>
            </Dialog>
        </>
    );
};

export default LocationDetailPage;
