import atticaTemple from './assets/attica-temple.png';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import InteractiveMap from './components/InteractiveMap';
import {useEventCreation, getStepProgress} from "./context/reactContext.jsx";
import EventBookingSummaryButton from './components/booking/EventBookingSummaryDrawer.jsx';
import {saveDraftAndExit} from './utils/wizardExit.js';


// --- Geocoding API Helper ---
const geoApi = {
    search: async (query) => {
        if (!query) return [];
        const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&countrycodes=za`);
        if (!response.ok) return [];
        return await response.json();
    },
    reverse: async (lat, lon) => {
        const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`);
        if (!response.ok) return null;
        return await response.json();
    }
};

export default function ListingStep4() {
    const navigate = useNavigate();
    const { eventId } = useParams();
    const { eventDetails, setEventDetails, saveAndExit, saveStep, getNextStep, setCurrentStep, setStepData, getStepData, event } = useEventCreation();
    const listingBase = eventId ? `/listing/${eventId}` : '/createEvent';
    const [savedLocation] = useState(() => {
        const saved = getStepData('step4', {}).location;
        return saved && saved.lat != null && saved.lon != null ? saved : null;
    });
    const [searchQuery, setSearchQuery] = useState(savedLocation?.address || '');
    const [suggestions, setSuggestions] = useState([]);
    const [selectedLocation, setSelectedLocation] = useState(savedLocation);
    const [mapCenter, setMapCenter] = useState(savedLocation ? [savedLocation.lat, savedLocation.lon] : [-28.4793, 24.6727]);
    const [mapZoom, setMapZoom] = useState(savedLocation ? 15 : 5);
    // Once the organizer has a location, the browser's auto-detected one must not replace it.
    const hasChosenLocation = useRef(Boolean(savedLocation));

    useEffect(() => {
        setCurrentStep('step4');
    }, [setCurrentStep]);

    // Auto-detect user's location on mount
    useEffect(() => {
        if (!navigator.geolocation || hasChosenLocation.current) return;
        navigator.geolocation.getCurrentPosition(
            async (position) => {
                if (hasChosenLocation.current) return;
                const { latitude, longitude } = position.coords;
                setMapCenter([latitude, longitude]);
                setMapZoom(14);
                try {
                    const data = await geoApi.reverse(latitude, longitude);
                    if (data && !hasChosenLocation.current) {
                        setSelectedLocation({ lat: latitude, lon: longitude, address: data.display_name });
                        setSearchQuery(data.display_name);
                    }
                } catch (err) {
                    console.error('Reverse geocoding failed:', err);
                }
            },
            () => {
                // Geolocation denied or unavailable — keep default view
            }
        );
    }, []);

    // Debounce search input to avoid excessive API calls
    useEffect(() => {
        const handler = setTimeout(() => {
            if (searchQuery.length > 2 && searchQuery !== selectedLocation?.address) {
                geoApi.search(searchQuery).then(setSuggestions);
            } else {
                setSuggestions([]);
            }
        }, 500); // 500ms delay
        return () => clearTimeout(handler);
    }, [searchQuery, selectedLocation?.address]);

    useEffect(() => {
        if (!selectedLocation) return;
        setStepData('step4', { location: selectedLocation });
    }, [selectedLocation, setStepData]);

    const handleSelectSuggestion = (suggestion) => {
        hasChosenLocation.current = true;
        const location = {
            lat: parseFloat(suggestion.lat),
            lon: parseFloat(suggestion.lon),
            address: suggestion.display_name,
        };
        setSelectedLocation(location);
        setSearchQuery(suggestion.display_name);
        setMapCenter([location.lat, location.lon]);
        setMapZoom(15);
        setSuggestions([]);
    };

    const handleMapInteraction = useCallback(async (latlng) => {
        hasChosenLocation.current = true;
        const { lat, lng } = latlng;
        const data = await geoApi.reverse(lat, lng);
        if (data) {
            const location = { lat, lon: lng, address: data.display_name };
            setSelectedLocation(location);
            setSearchQuery(data.display_name);
            setMapCenter([lat, lng]);
        }
    }, []);

    const handleNext = async () => {
        if (!selectedLocation) return;
        const nextStep = getNextStep('step4');
        setEventDetails({ ...eventDetails, location: selectedLocation });
        await saveStep(eventId || event?.id, 'step4', { location: selectedLocation }, nextStep);
        navigate(nextStep === 'review' ? `${listingBase}/review` : `${listingBase}/${nextStep}`);
    };

    const handleSaveAndExit = async () => {
        await saveDraftAndExit({
            saveAndExit,
            draftId: eventId || event?.id,
            navigate,
        });
    };

    return (
        <div className="bg-white min-h-screen font-sans flex flex-col">
            <header className="fixed top-[var(--strip-height)] left-[var(--rail-width)] right-0 bg-white z-20">
                 <div className="flex items-center justify-between p-6">
                    <a href="/"><img src={atticaTemple} alt="Attica" className="h-[25px] w-[45px] object-contain" /></a>
                    <div className="flex items-center space-x-4">
                        <EventBookingSummaryButton eventDraftId={eventId} />
                        <button className="px-4 py-2 text-sm font-semibold text-gray-800 bg-gray-100 rounded-full hover:bg-gray-200" onClick={handleSaveAndExit}>Save & exit</button>
                    </div>
                </div>
            </header>

            <main className="flex-grow flex flex-col items-center justify-center pt-24 pb-28">
                <div className="w-full max-w-3xl mx-auto px-4 text-center">
                    <h1 className="text-4xl font-bold text-gray-800 mb-2">Where's your event located?</h1>
                    <p className="text-gray-600 mb-8">Search for an address or click on the map to set your event's location.</p>

                    <div className="relative w-full">
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Start typing an address..."
                            className="w-full p-4 border-2 border-gray-300 rounded-lg text-lg focus:ring-2 focus:ring-pink-500 focus:border-pink-500"
                        />
                        {suggestions.length > 0 && (
                            <ul className="absolute top-full left-0 right-0 bg-white border border-gray-300 rounded-lg mt-1 z-10 shadow-lg">
                                {suggestions.map(s => (
                                    <li
                                        key={s.place_id}
                                        onClick={() => handleSelectSuggestion(s)}
                                        className="p-4 hover:bg-gray-100 cursor-pointer text-left"
                                    >
                                        {s.display_name}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>

                    <div className="w-full h-96 mt-6 rounded-2xl overflow-hidden shadow-lg">
                        <InteractiveMap
                            center={mapCenter}
                            zoom={mapZoom}
                            onMapChange={handleMapInteraction}
                            markerPosition={selectedLocation ? [selectedLocation.lat, selectedLocation.lon] : null}
                            onMarkerDragEnd={handleMapInteraction}
                        />
                    </div>
                </div>
            </main>

            <footer className="fixed bottom-0 left-[var(--rail-width)] right-0 bg-white z-20">
                <div className="w-full bg-gray-200 h-1.5"><div className="bg-black h-1.5" style={{ width: `${getStepProgress('step4')}%` }}></div></div>
                <div className="flex items-center justify-between p-4">
                    <button onClick={() => navigate(`${listingBase}/step3`)} className="font-semibold text-gray-800 underline hover:text-black">Back</button>
                    <button
                        onClick={handleNext}
                        disabled={!selectedLocation}
                        className="px-8 py-3 text-white bg-gray-800 rounded-lg font-semibold hover:bg-black disabled:bg-gray-300 disabled:cursor-not-allowed"
                    >
                        Next
                    </button>
                </div>
            </footer>
        </div>
    );
}
