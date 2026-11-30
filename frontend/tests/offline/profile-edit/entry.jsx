import React from 'react';
import { createRoot } from 'react-dom/client';
import ProfilePage from '../../../src/ProfilePage';
const state = new URLSearchParams(location.search).get('state');
const account = { first_name: 'Sample', last_name: 'Member', email: 'sample@example.invalid', bio: 'Synthetic profile for offline layout review.' };
const artist = { id: 992, name: 'Sample Artist', genres: 'Jazz', booking_fee_min: '100', booking_fee_max: '200', availability: { available_days: ['Monday'] } };
const venue = { id: 993, name: 'Sample Venue', address: 'Synthetic location', capacity: 100, price: 200, is_indoor: true };
window.fixtureWrites = [];
// No request falls through to native fetch. Unknown routes fail closed.
window.fetch = async (input, init = {}) => {
    const path = String(input);
    if (state === 'loading') return new Promise(() => {});
    if (state === 'error') return new Response('{}', { status: 500 });
    const known = /^\/(api\/accounts\/profile\/|accounts\/api\/profile\/|api\/artists\/artists\/(?:992\/|\?user=991)?|api\/locations\/locations\/(?:993\/|\?owner=991)?)$/;
    if (!known.test(path)) throw new Error(`Blocked unexpected fetch: ${path}`);
    if (init.method && init.method !== 'GET') {
        window.fixtureWrites.push({ path, method: init.method, body: init.body instanceof FormData ? Object.fromEntries(init.body) : JSON.parse(init.body) });
        return new Response(JSON.stringify(state === 'save-error' ? { detail: 'Synthetic save failure.' } : account), { status: state === 'save-error' ? 400 : 200 });
    }
    return new Response(JSON.stringify(path.includes('artists') ? (state === 'empty' ? [] : [artist]) : path.includes('locations') ? (state === 'empty' ? [] : [venue]) : account));
};
window.XMLHttpRequest = class { constructor() { throw new Error('XHR blocked'); } };
window.WebSocket = class { constructor() { throw new Error('WebSocket blocked'); } };
window.EventSource = class { constructor() { throw new Error('EventSource blocked'); } };
navigator.sendBeacon = () => false;
createRoot(document.getElementById('root')).render(<ProfilePage />);
