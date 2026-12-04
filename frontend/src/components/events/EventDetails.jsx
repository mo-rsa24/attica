import { useState } from 'react';

const sectionTitle = 'text-section-title text-content-primary';

/** The organizer's event photo, removed when it fails to load instead of showing a broken image. */
function EventPhoto({ src, name }) {
  const [broken, setBroken] = useState(false);
  if (broken) return null;
  return (
    <img
      src={src}
      alt={name ? `${name}, the organizer's event photo` : "The organizer's event photo"}
      onError={() => setBroken(true)}
      className="h-60 w-full rounded-card object-cover"
    />
  );
}

/**
 * The page's main column: About, the event photo, What's included, Good to know and
 * Where. A section with nothing real to show is left out.
 */
export default function EventDetails({ about, photo, name, features, facts, venue, className = '' }) {
  return (
    /* On a wide screen the sections sit two across; the About text keeps its reading width. */
    <div className={`flex min-w-0 flex-col gap-5 min-[861px]:grid min-[861px]:grid-cols-[repeat(auto-fit,minmax(min(440px,100%),1fr))] min-[861px]:items-start ${className}`}>
      {about && (
        <section aria-labelledby="event-about">
          <h2 id="event-about" className={sectionTitle}>About this event</h2>
          <p className="mt-2 max-w-[68ch] whitespace-pre-line text-content-body [overflow-wrap:anywhere]">{about}</p>
        </section>
      )}

      {photo && <EventPhoto key={photo} src={photo} name={name} />}

      {features.length > 0 && (
        <section aria-labelledby="event-included">
          <h2 id="event-included" className={sectionTitle}>What&apos;s included</h2>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {features.map((feature, index) => (
              <li key={`${index}-${feature}`}className="rounded-pill bg-surface-muted px-[11px] py-1 text-caption text-content-body">{feature}</li>
            ))}
          </ul>
        </section>
      )}

      {facts.length > 0 && (
        <section aria-labelledby="event-good-to-know">
          <h2 id="event-good-to-know" className={sectionTitle}>Good to know</h2>
          <dl className="mt-1">
            {facts.map((fact) => (
              <div
                key={fact.label}
                data-fact={fact.label}
                className="grid grid-cols-[104px_minmax(0,1fr)] gap-2.5 border-t border-line-subtle py-[9px] min-[521px]:grid-cols-[132px_minmax(0,1fr)]"
              >
                <dt className="text-content-muted">{fact.label}</dt>
                <dd className="text-content-primary [overflow-wrap:anywhere]">{fact.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {venue.name && (
        <section aria-labelledby="event-where">
          <h2 id="event-where" className={sectionTitle}>Where</h2>
          <div className="mt-2 rounded-card border border-line-subtle bg-surface-card p-card">
            <h3 className="text-card-title text-content-primary">Venue</h3>
            <p className="mt-1 text-content-primary [overflow-wrap:anywhere]">{venue.name}</p>
            {venue.address && <p className="text-caption text-content-muted [overflow-wrap:anywhere]">{venue.address}</p>}
          </div>
        </section>
      )}
    </div>
  );
}
