import React, { createContext, useContext, useState } from 'react';
const Context = createContext(null);
export const useAuth = () => useContext(Context);
export function FixtureAuth({ children }) {
  const [authenticated, setAuthenticated] = useState(window.scenario.auth !== false);
  const [logout] = useState(() => () => {
    window.observed.logout++;
    setAuthenticated(false);
  });
  return <Context.Provider value={{
    user: authenticated ? window.scenario.user : null,
    tokens: authenticated ? { access: 'synthetic-token' } : null,
    currentRole: 'ARTIST', justRegistered: false, logout,
  }}>{children}</Context.Provider>;
}
