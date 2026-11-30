import React, { useState, useEffect } from 'react';

const artistInitials = (name) => {
    const words = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return '?';
    const letters = words.length === 1 ? words[0].slice(0, 2) : words[0][0] + words[words.length - 1][0];
    return letters.toUpperCase();
};

// Round artist face. With no picture, or one that fails to load, it shows initials on a
// dark circle; a stock photo is never used (provider-view build spec, "How media behaves").
export default function ArtistAvatar ({ src, name, className, textClassName }) {
    const [failed, setFailed] = useState(false);
    useEffect(() => setFailed(false), [src]);
    const label = name || 'Artist';

    if (!src || failed) {
        return (
            <div
                role="img"
                aria-label={label}
                data-testid="artist-avatar-initials"
                className={`${className} rounded-full bg-gray-900 text-white flex items-center justify-center font-bold select-none flex-shrink-0`}
            >
                <span aria-hidden="true" className={textClassName}>{artistInitials(name)}</span>
            </div>
        );
    }

    return (
        <img
            src={src}
            alt={label}
            onError={() => setFailed(true)}
            className={`${className} rounded-full object-cover flex-shrink-0`}
        />
    );
}
