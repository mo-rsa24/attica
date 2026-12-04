import { useState } from 'react';

/**
 * The event's title block. It shows the organizer's banner when there is one that
 * loads, and a plain dark block otherwise, never a stock photo.
 */
export default function EventPoster({ category, name, when, venue, banner }) {
  const [broken, setBroken] = useState(false);
  const showBanner = Boolean(banner) && !broken;

  return (
    <header
      data-poster={showBanner ? 'banner' : 'plain'}
      className="relative flex min-h-[220px] flex-col justify-end overflow-hidden bg-surface-inverse text-content-inverse min-[861px]:min-h-[300px]"
    >
      {showBanner && (
        <>
          <img src={banner} alt="" onError={() => setBroken(true)} className="absolute inset-0 h-full w-full object-cover" />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/85 to-black/25" />
        </>
      )}
      <div className="relative mx-auto flex w-full max-w-[1184px] flex-col gap-1.5 px-4 py-8 min-[861px]:max-w-none min-[861px]:px-8">
        {category && <p className="text-caption font-semibold uppercase tracking-wide">{category}</p>}
        <h1 className="text-[clamp(32px,5vw,56px)] font-bold leading-[1.05] tracking-[-0.02em] [overflow-wrap:anywhere]">{name}</h1>
        {when && <p>{when}</p>}
        {venue && <p className="[overflow-wrap:anywhere]">{venue}</p>}
      </div>
    </header>
  );
}
