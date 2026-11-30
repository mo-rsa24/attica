import React, { useEffect, useMemo, useState } from 'react';
import './tours.css';
import { Link } from 'react-router-dom';
import { formatTourDate, hasTourContent, mapArtistToTour } from './utils/tourUtils';

export default function Tours() {
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');
    const [query, setQuery] = useState('');
    const [tours, setTours] = useState([]);

    useEffect(() => {
        let isMounted = true;

        const fetchTours = async () => {
            setIsLoading(true);
            setError('');
            try {
                const artistsRes = await fetch('/api/artists/artists/');
                if (!artistsRes.ok) throw new Error('Failed to fetch artists');

                const artistsPayload = await artistsRes.json();
                const artists = Array.isArray(artistsPayload)
                    ? artistsPayload
                    : artistsPayload?.results || [];

                const normalizedTours = artists
                    .map(mapArtistToTour)
                    .filter(hasTourContent)
                    .sort((a, b) => {
                        const aDate = a.startDate ? new Date(a.startDate).getTime() : Number.MAX_SAFE_INTEGER;
                        const bDate = b.startDate ? new Date(b.startDate).getTime() : Number.MAX_SAFE_INTEGER;
                        return aDate - bDate;
                    });

                if (isMounted) {
                    setTours(normalizedTours);
                }
            } catch (err) {
                if (isMounted) {
                    setError('Unable to load tours right now. Please try again.');
                    console.error(err);
                }
            } finally {
                if (isMounted) setIsLoading(false);
            }
        };

        fetchTours();

        return () => {
            isMounted = false;
        };
    }, []);

    const filteredPosts = useMemo(() => {
        const term = query.trim().toLowerCase();
        if (!term) return tours;

        return tours.filter((tour) => {
            const artistName = tour.artist?.name?.toLowerCase() || '';
            const genres = tour.artist?.genres?.toLowerCase() || '';
            const cities = tour.cities.join(' ').toLowerCase();
            const clubs = tour.clubs.join(' ').toLowerCase();
            return artistName.includes(term) || genres.includes(term) || cities.includes(term) || clubs.includes(term);
        });
    }, [tours, query]);

    return (
        <div className="attica-tours">
            <header className="tours-heading tours-wrap">
                <p className="tours-eyebrow">Discover / Tours</p>
                <h1>Follow the music.</h1>
                <p>Explore artist tours, discover the stops and find your next live experience.</p>
                <div className="tours-search" role="search">
                    <label htmlFor="tour-search">Search tours</label>
                    <input id="tour-search" type="search" value={query} onChange={e => setQuery(e.target.value)}
                        placeholder="Artist, genre, city or venue" aria-describedby="tour-search-hint" />
                    <p id="tour-search-hint">Search by artist, genre, city or venue.</p>
                </div>
            </header>
            <section className="tours-wrap tours-results" aria-label="Tour results" aria-busy={isLoading}>
                {error ? <div className="tours-panel" role="alert">{error}</div> : isLoading ? (
                    <div className="tours-panel" role="status">Loading tours…</div>
                ) : <>
                    <div className="tours-section-heading"><h2>Artist tours</h2><p role="status">Showing {filteredPosts.length} {filteredPosts.length === 1 ? 'tour' : 'tours'}</p></div>
                    {filteredPosts.length === 0 ? <div className="tours-panel tours-empty">
                        <h3>No tours found.</h3>
                        <p>{query.trim() ? 'Try another artist, genre, city or venue.' : 'Tours will appear once artists add tour dates or locations in their profiles.'}</p>
                        {query && <button className="tours-button" onClick={() => setQuery('')}>Clear search</button>}
                    </div> : <div className="tours-grid">
                        {filteredPosts.map(tour => {
                            const artistId = tour?.artist?.id;
                            if (!artistId) return null;
                            return <Link key={artistId} to={`/tours/${artistId}`} state={{ tour }} className="tours-card" aria-label={`Open ${tour.artist?.name || 'artist'} tour guide`}>
                                <article>
                                    <div className="tours-card-image">
                                        <span aria-hidden="true">{(tour.artist?.name || 'A').slice(0, 1)}</span>
                                        {tour.artist?.profile_image && <img src={tour.artist.profile_image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={e => { e.currentTarget.style.display = 'none'; }} />}
                                        <span className="tours-image-label">Artist tour</span>
                                    </div>
                                    <div className="tours-card-copy">
                                        <p className="tours-eyebrow">{tour.artist?.genres || 'Genres not listed'}</p>
                                        <h3>{tour.artist?.name || 'Unknown Artist'}</h3>
                                        <div className="tours-window"><span>Tour window</span><p>{formatTourDate(tour.startDate)} to {formatTourDate(tour.endDate)}</p></div>
                                        {tour.cities.length > 0 && <p><strong>Cities</strong> {tour.cities.join(', ')}</p>}
                                        {tour.clubs.length > 0 && <p><strong>Venues / Clubs</strong> {tour.clubs.join(', ')}</p>}
                                        <footer><span>{tour.ticketPrice ? `From R${tour.ticketPrice}` : 'Ticket price TBA'}</span><span className="tours-link">Open tour →</span></footer>
                                    </div>
                                </article>
                            </Link>;
                        })}
                    </div>}
                </>}
            </section>
        </div>
    );
}
