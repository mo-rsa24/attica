export const ROLE_WORKSPACE_CONFIG = {
    EVENT_ORGANIZER: {
        myLabel: 'My Events',
        createLabel: 'Create event',
        createRoute: '/events/new',
    },
    ARTIST: {
        myLabel: 'My Bookings',
        createLabel: 'Create tour guide',
        createRoute: '/create/artist',
    },
    SERVICE_PROVIDER: {
        myLabel: 'My Offering',
        createLabel: 'Create offering',
        createRoute: '/create/service',
    },
    VENUE_MANAGER: {
        myLabel: 'My Venues',
        createLabel: 'Provide new venue',
        createRoute: '/create/venue',
    },
    TICKET_BUYER: {
        myLabel: 'My Tickets',
        createLabel: '',
        createRoute: '',
    },
    // Legacy aliases (for older seeded role names)
    ORGANIZER: {
        myLabel: 'My Events',
        createLabel: 'Create event',
        createRoute: '/events/new',
    },
    VENDOR: {
        myLabel: 'My Offering',
        createLabel: 'Create offering',
        createRoute: '/create/service',
    },
    VENUE: {
        myLabel: 'My Venues',
        createLabel: 'Provide new venue',
        createRoute: '/create/venue',
    },
};

const ROLE_LABELS = {
    EVENT_ORGANIZER: 'Organizer',
    ORGANIZER: 'Organizer',
    ARTIST: 'Artist',
    SERVICE_PROVIDER: 'Service provider',
    VENDOR: 'Service provider',
    VENUE_MANAGER: 'Venue manager',
    VENUE: 'Venue manager',
    TICKET_BUYER: 'Ticket buyer',
    ADMIN: 'Admin',
};

const CALENDAR_LINK = { to: '/scheduling', label: 'Calendar' };
const MESSAGES_LINK = { to: '/dm', label: 'Messages' };

export function getActiveRole(user, currentRole) {
    if (!user?.roles?.length) return '';
    if (currentRole && user.roles.includes(currentRole)) return currentRole;
    return user.roles[0] || '';
}

export function getRoleWorkspace(role) {
    return ROLE_WORKSPACE_CONFIG[role] || ROLE_WORKSPACE_CONFIG.EVENT_ORGANIZER;
}

export function getRoleLabel(role) {
    return ROLE_LABELS[role] || '';
}

/** The links in the navigation's My work menu for one role. */
export function getWorkLinks(role) {
    if (!ROLE_WORKSPACE_CONFIG[role]) return [];
    if (role === 'TICKET_BUYER') {
        return [{ to: '/dashboard/tickets', label: 'My Tickets' }, CALENDAR_LINK, MESSAGES_LINK];
    }
    const mine = { to: '/my-events', label: ROLE_WORKSPACE_CONFIG[role].myLabel };
    if (role === 'EVENT_ORGANIZER' || role === 'ORGANIZER') {
        return [mine, { to: '/my-events?tab=bookings', label: 'My Bookings' }, CALENDAR_LINK, MESSAGES_LINK];
    }
    return [
        mine,
        { to: '/provider-dashboard', label: 'My Dashboard' },
        { to: '/provider-availability', label: 'Availability' },
        CALENDAR_LINK,
        MESSAGES_LINK,
    ];
}
