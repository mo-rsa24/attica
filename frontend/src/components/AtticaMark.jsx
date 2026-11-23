import atticaTemple from '../assets/attica-temple.png';
import React from 'react';

/**
 * Compact Attica wordmark used across the creation flow to keep the brand consistent.
 */
export default function AtticaMark({ tone = 'light', className = '' }) {
  const isLight = tone === 'light';
  const textColor = isLight ? 'text-white' : 'text-slate-900';
  const subColor = isLight ? 'text-white/70' : 'text-slate-500';

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <img src={atticaTemple} alt="" className="h-[25px] w-[45px] object-contain" />
      <div className="leading-tight">
        <p className={`font-black text-lg tracking-tight ${textColor}`}>Attica</p>
        <p className={`text-[11px] uppercase tracking-[0.16em] font-semibold ${subColor}`}>
          Event Studio
        </p>
      </div>
    </div>
  );
}

