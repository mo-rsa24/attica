import { useState } from 'react';
const params = new URLSearchParams(location.search);
const roles = (params.get('roles') || 'ARTIST,VENUE_MANAGER').split(',');
const tokens = { access: 'synthetic-offline-token' };
export function useAuth() {
    const [user, setUser] = useState({ id: 991, roles });
    return { user, setUser, tokens, currentRole: roles[0] };
}
