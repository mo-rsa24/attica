import { useCallback, useLayoutEffect, useRef } from 'react';
import { useAuth } from '../AuthContext';

function signInEnded() {
  return new Response(JSON.stringify({
    detail: 'Your sign-in ended. Sign in again to save your changes.',
  }), { status: 401, headers: { 'Content-Type': 'application/json' } });
}

export default function useAuthFetch() {
  const { tokens, setTokens } = useAuth();
  const current = useRef({ observed: tokens, tokens, setTokens, refreshing: null });
  // Preserve a refreshed token until context catches up with the queued update.
  if (current.current.observed !== tokens) {
    current.current.observed = tokens;
    current.current.tokens = tokens;
  }
  current.current.setTokens = setTokens;
  useLayoutEffect(() => {
    const state = current.current;
    state.active = true;
    return () => { state.active = false; };
  }, []);

  return useCallback(async (url, options = {}) => {
    const state = current.current;
    const initial = state.tokens;
    if (!state.active || !initial?.access) return signInEnded();
    const send = (access) => {
      const headers = new Headers(options.headers);
      headers.set('Authorization', `Bearer ${access}`);
      return fetch(url, { ...options, headers });
    };
    const response = await send(initial.access);
    if (response.status !== 401) return response;
    const refresh = initial.refresh;
    if (!state.active || !refresh || state.tokens?.refresh !== refresh) return signInEnded();

    // A late 401 may arrive after another request has already renewed the token.
    if (state.tokens.access === initial.access) {
      if (!state.refreshing || state.refreshing.refresh !== refresh) {
        const promise = (async () => {
          try {
            const renewed = await fetch('/api/accounts/token/refresh/', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ refresh }),
            });
            if (!renewed.ok) return null;
            const { access } = await renewed.json();
            return typeof access === 'string' && access ? access : null;
          } catch {
            return null;
          }
        })();
        state.refreshing = { refresh, promise };
      }
      const pending = state.refreshing;
      const access = await pending.promise;
      if (state.refreshing === pending) state.refreshing = null;
      if (!state.active || !access || state.tokens?.refresh !== refresh) return signInEnded();
      state.tokens = { ...state.tokens, access };
      state.setTokens(prev => prev?.refresh === refresh ? { ...prev, access } : prev);
    }
    if (state.tokens?.refresh !== refresh) return signInEnded();
    const retried = await send(state.tokens.access);
    return retried.status === 401 ? signInEnded() : retried;
  }, []);
}
