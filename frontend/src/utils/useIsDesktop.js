import {useEffect, useState} from 'react';

/** The side rail's width: 860 px and narrower keeps the phone layout. */
export const DESKTOP_QUERY = '(min-width: 861px)';

export default function useIsDesktop() {
    const [isDesktop, setIsDesktop] = useState(() => window.matchMedia(DESKTOP_QUERY).matches);

    useEffect(() => {
        const query = window.matchMedia(DESKTOP_QUERY);
        const update = () => setIsDesktop(query.matches);
        update();
        query.addEventListener('change', update);
        return () => query.removeEventListener('change', update);
    }, []);

    return isDesktop;
}
