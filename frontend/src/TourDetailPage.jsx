import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import './tours.css';
import { buildTourStops, formatTourDate, hasTourContent, mapArtistToTour } from './utils/tourUtils';

const TOUR_PLACEHOLDER_IMAGE = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='900' height='600'%3E%3Crect width='900' height='600' fill='%23111827'/%3E%3Ccircle cx='450' cy='300' r='160' fill='%23374151'/%3E%3Ccircle cx='450' cy='300' r='48' fill='%23db2777'/%3E%3C/svg%3E";
const TOUR_GUIDE_IMAGE_FIELDS = ['image_url', 'image', 'url', 'src', 'photo', 'thumbnail', 'cover'];

const formatTicketPrice = (value) => {
  if (value === null || value === undefined || value === '') return 'Ticket price TBA';
  const numeric = Number(value);
  if (Number.isFinite(numeric)) return `From R${numeric.toFixed(2)}`;
  return `From R${value}`;
};

const getTourFromRouteState = (state, id) => {
  const stateTour = state?.tour;
  if (!stateTour?.artist?.id) return null;
  return String(stateTour.artist.id) === String(id) ? stateTour : null;
};

const toArrayValue = (value) => {
  if (Array.isArray(value)) return value;
  if (value && typeof value === 'object') return [value];

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return parsed;
      if (parsed && typeof parsed === 'object') return [parsed];
    } catch {
      if (!trimmed.includes(',')) return [trimmed];
      return trimmed
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
    }
  }

  return [];
};

const extractImageFromValue = (value) => {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (!value || typeof value !== 'object') return '';

  for (const key of TOUR_GUIDE_IMAGE_FIELDS) {
    const candidate = value[key];
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();

    if (candidate && typeof candidate === 'object') {
      if (typeof candidate.url === 'string' && candidate.url.trim()) return candidate.url.trim();
      if (typeof candidate.src === 'string' && candidate.src.trim()) return candidate.src.trim();
    }
  }

  return '';
};

const extractTourGuideImages = (tour, artist) => {
  const sources = [
    tour?.tour_images,
    tour?.guide_images,
    tour?.images,
    tour?.gallery,
    tour?.media,
    artist?.tour_images,
    artist?.guide_images,
    artist?.images,
    artist?.gallery,
    artist?.portfolio,
  ];

  const imageUrls = sources.flatMap((source) =>
    toArrayValue(source)
      .map((item) => extractImageFromValue(item))
      .filter(Boolean),
  );

  return [...new Set(imageUrls)];
};

export default function TourDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const stateTour = getTourFromRouteState(location.state, id);
  const [tour, setTour] = useState(stateTour);
  const [isLoading, setIsLoading] = useState(!stateTour);
  const [error, setError] = useState('');
  const [activeStoryIndex, setActiveStoryIndex] = useState(0);

  useEffect(() => {
    let isMounted = true;
    const initialTour = getTourFromRouteState(location.state, id);

    if (initialTour && hasTourContent(initialTour)) {
      setTour(initialTour);
      setIsLoading(false);
      setError('');
      return () => {
        isMounted = false;
      };
    }

    const fetchArtistTour = async () => {
      setIsLoading(true);
      setError('');
      try {
        const response = await fetch(`/api/artists/artists/${id}/`);
        if (!response.ok) throw new Error('Unable to load this tour right now.');
        const artist = await response.json();
        const normalizedTour = mapArtistToTour(artist);

        if (!hasTourContent(normalizedTour)) {
          throw new Error('This artist has not published a tour guide yet.');
        }

        if (isMounted) {
          setTour(normalizedTour);
        }
      } catch (err) {
        if (isMounted) {
          setTour(null);
          setError(err?.message || 'Unable to load this tour right now.');
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    fetchArtistTour();

    return () => {
      isMounted = false;
    };
  }, [id, location.state]);

  const itinerary = useMemo(() => buildTourStops(tour), [tour]);
  const storyImages = useMemo(() => extractTourGuideImages(tour, tour?.artist), [tour]);
  const storyCards = useMemo(() => {
    const artistName = tour?.artist?.name || 'Featured Artist';
    const artistBio =
      tour?.artist?.bio ||
      `${artistName} is currently on tour. Check the stops below and plan your booking around the live route.`;
    const fallbackImage = tour?.artist?.profile_image || TOUR_PLACEHOLDER_IMAGE;
    const itineraryCards = itinerary.map((stop, index) => ({
      id: `stop-${stop.stopNumber}-${index}`,
      kicker: `Stop ${stop.stopNumber}`,
      title: stop.city || 'City to be announced',
      description: `Venue: ${stop.venue || 'To be announced'}`,
    }));
    const cards = itineraryCards.length > 0 ? itineraryCards : [];

    cards.push({
      id: 'artist-bio',
      kicker: 'Artist Bio',
      title: artistName,
      description: artistBio,
    });

    return cards.map((card, index) => {
      const image =
        storyImages[index] ||
        (storyImages.length > 0 ? storyImages[index % storyImages.length] : fallbackImage);

      return {
        ...card,
        image,
      };
    });
  }, [itinerary, storyImages, tour]);

  useEffect(() => {
    setActiveStoryIndex(0);
  }, [id, storyCards.length]);

  const stepStory = (direction) => {
    if (storyCards.length < 2) return;

    setActiveStoryIndex((currentIndex) => {
      const nextIndex = currentIndex + direction;
      if (nextIndex < 0) return storyCards.length - 1;
      if (nextIndex >= storyCards.length) return 0;
      return nextIndex;
    });
  };

  const handleStoryKeyDown = (event) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      stepStory(-1);
    }

    if (event.key === 'ArrowRight') {
      event.preventDefault();
      stepStory(1);
    }
  };

  if (isLoading || error || !tour?.artist) {
    return <div className="attica-tours"><div className="tours-wrap tours-heading">
      <Link className="tours-back" to="/tours">← Back to tours</Link>
      <div className="tours-panel" role={error ? 'alert' : 'status'}>
        <h1>{isLoading ? 'Loading tour…' : error ? 'We could not open this tour' : 'Tour not found'}</h1>
        {!isLoading && <p>{error || 'This tour could not be found. It may have been removed.'}</p>}
      </div>
    </div></div>;
  }

  const artist = tour.artist;
  const artistProfileRoute = artist?.id ? `/artists/${artist.id}` : '/artists';
  const displayBio = artist.bio || 'Explore the stops below and visit the artist profile to learn more.';
  const activeCard = storyCards[activeStoryIndex] || storyCards[0];
  const imageFallback = e => { e.currentTarget.onerror = null; e.currentTarget.src = TOUR_PLACEHOLDER_IMAGE; };

  return <div className="attica-tours">
    <div className="tours-wrap tours-detail">
      <nav aria-label="Tours navigation"><Link className="tours-back" to="/tours">← Back to tours</Link></nav>
      <header className="tours-detail-hero">
        <div className="tours-detail-copy">
          <p className="tours-eyebrow">Artist tour guide</p>
          <h1>{artist.name || 'Featured Artist'}<span>On tour</span></h1>
          <p>{artist.genres || 'Genre to be announced'}</p>
          <p>{tour.cities.length} {tour.cities.length === 1 ? 'city' : 'cities'} · {tour.clubs.length} {tour.clubs.length === 1 ? 'venue' : 'venues'}</p>
          <a className="tours-button" href="#tour-itinerary">Explore the stops ↓</a>
        </div>
        <img src={artist.profile_image || TOUR_PLACEHOLDER_IMAGE} alt={artist.name || 'Artist'} referrerPolicy="no-referrer" onError={imageFallback} />
      </header>
      <div className="tours-detail-grid">
        <section className="tours-panel" id="tour-itinerary" aria-labelledby="itinerary-title" tabIndex={-1}>
          <p className="tours-eyebrow">Stops & venues</p><h2 id="itinerary-title">Tour itinerary</h2>
          {itinerary.length ? <ol className="tours-stops">{itinerary.map(stop => <li key={stop.stopNumber}>
            <span className="tours-stop-number" aria-hidden="true">{String(stop.stopNumber).padStart(2, '0')}</span>
            <div><h3>{stop.city}</h3><p>{stop.venue}</p></div>
          </li>)}</ol> : <p>Stops are being finalized. Check back soon for the full route.</p>}
        </section>
        <aside className="tours-panel tours-summary" aria-labelledby="tour-overview">
          <p className="tours-eyebrow">At a glance</p><h2 id="tour-overview">Tour overview</h2>
          <dl><div><dt>Tour window</dt><dd>{formatTourDate(tour.startDate)} to {formatTourDate(tour.endDate)}</dd></div>
          <div><dt>Ticket</dt><dd>{formatTicketPrice(tour.ticketPrice)}</dd></div>
          <div><dt>Stops</dt><dd>{itinerary.length || 'TBA'}</dd></div></dl>
          <Link className="tours-button" to={artistProfileRoute}>View artist profile ↗</Link>
        </aside>
        <section className="tours-panel"><p className="tours-eyebrow">Behind the music</p><h2>About {artist.name || 'the artist'}</h2><p className="tours-bio">{displayBio}</p></section>
      </div>
      <section className="tours-stories tours-panel" aria-label="Tour stories carousel" onKeyDown={handleStoryKeyDown}>
        <div className="tours-section-heading"><div><p className="tours-eyebrow">Explore the guide</p><h2>Stories from the Circle</h2></div>
          <div className="tours-story-controls"><button aria-label="Previous story" disabled={storyCards.length <= 1} onClick={() => stepStory(-1)}>←</button><button aria-label="Next story" disabled={storyCards.length <= 1} onClick={() => stepStory(1)}>→</button></div>
        </div>
        {activeCard && <div className="tours-story" aria-live="polite" aria-atomic="true">
          <img src={activeCard.image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={imageFallback} />
          <div><p className="tours-eyebrow">{activeCard.kicker} · {activeStoryIndex + 1} / {storyCards.length}</p><h3>{activeCard.title}</h3><p>{activeCard.description}</p></div>
        </div>}
        <div className="tours-story-controls" aria-label="Select tour story">{storyCards.map((card, index) => <button key={card.id} aria-label={`Open story ${index + 1}`} aria-current={index === activeStoryIndex ? 'true' : undefined} onClick={() => setActiveStoryIndex(index)}>{index + 1}</button>)}</div>
      </section>
    </div>
  </div>;
}
