import React from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, useLocation, useNavigationType, useNavigate } from 'react-router-dom';
import App from '../../../src/App.jsx';
import { FixtureAuth } from './auth.jsx';
window.observed = { logout: 0, api: [], fetch: [], unexpected: [] };
window.fetch = async (input, init = {}) => {
  const url = String(input);
  const method = init.method || 'GET';
  window.observed.fetch.push({ url, method });
  if (url === '/api/vendors/profile/' && method === 'GET') {
    return new Response(JSON.stringify({ id: 9902, name: 'Synthetic vendor', description: 'Offline only' }));
  }
  window.observed.unexpected.push(url);
  throw new Error(`Blocked unexpected fetch: ${url}`);
};
for (const name of ['XMLHttpRequest', 'WebSocket', 'EventSource', 'Worker', 'SharedWorker']) {
  window[name] = class { constructor() { window.observed.unexpected.push(name); throw new Error(`${name} blocked`); } };
}
navigator.sendBeacon = () => { window.observed.unexpected.push('beacon'); return false; };
function Probe() {
  const location = useLocation();
  const action = useNavigationType();
  const navigate = useNavigate();
  window.fixtureBack = () => navigate(-1);
  return <output data-testid="route">{JSON.stringify({ ...location, action })}</output>;
}
createRoot(document.getElementById('root')).render(
  <MemoryRouter initialEntries={['/sentinel', window.scenario.path]} initialIndex={1}>
    <FixtureAuth><App /><Probe /></FixtureAuth>
  </MemoryRouter>,
);
