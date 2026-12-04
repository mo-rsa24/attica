import {useEffect, useRef, useState} from 'react';
import {Link, useLocation, useNavigate} from 'react-router-dom';
import {BriefcaseBusiness, CalendarDays, ChevronDown, ChevronUp, Compass, Menu, Plus, Search} from 'lucide-react';
import {useAuth} from './AuthContext';
import {NotificationBell} from './components/notifications';
import {focusRing} from './components/ui/classes';
import atticaTemple from './assets/attica-temple.png';
import {getActiveRole, getRoleLabel, getRoleWorkspace, getWorkLinks} from './utils/roleWorkspace';

const MAIN_LINKS = [
    {to: '/', label: 'Explore'},
    {to: '/events', label: 'Events'},
    {to: '/services', label: 'Services'},
];

const ARTIST_LINKS = [
    {to: '/artists', label: 'Browse Artists'},
    {to: '/tours', label: 'Tours'},
];

const menuItemClass = (on) => `flex min-h-control w-full items-center justify-between gap-3 whitespace-nowrap rounded-control px-3 py-2 text-left text-label transition-colors duration-state ease-standard ${focusRing} ${
    on ? 'bg-action-primary-subtle text-action-primary-hover' : 'text-content-primary hover:bg-surface-muted'
}`;

const profileImageSrc = (url) => {
    if (!url || typeof url !== 'string' || url.includes('default_profile')) return '';
    if (/^(blob:|data:|https?:\/\/|\/)/.test(url)) return url;
    return `/media/${url.replace(/^\/+/, '')}`;
};

function AccountFace({imageUrl, initial, size = 'h-[34px] w-[34px]'}) {
    const src = profileImageSrc(imageUrl);
    const [failedSrc, setFailedSrc] = useState('');

    if (src && src !== failedSrc) {
        return <img src={src} alt="" onError={() => setFailedSrc(src)} className={`${size} shrink-0 rounded-pill object-cover`} />;
    }
    return (
        <span aria-hidden="true" className={`inline-flex ${size} shrink-0 items-center justify-center rounded-pill bg-surface-inverse text-label text-content-inverse`}>
            {initial}
        </span>
    );
}

const DESKTOP_QUERY = '(min-width: 861px)';

const MORE_LINKS = [{to: '/services', label: 'Services'}, ...ARTIST_LINKS];

const iconActionClass = `inline-flex h-control w-control items-center justify-center rounded-pill text-content-muted transition-colors duration-state ease-standard hover:bg-surface-muted hover:text-content-primary ${focusRing}`;

const tabClass = (on) => `flex flex-col items-center justify-center gap-0.5 text-caption transition-colors duration-state ease-standard ${focusRing} ${
    on ? 'font-semibold text-action-primary-hover' : 'text-content-muted'
}`;

// The selected link: pink fill, pink words and a 3 px bar on its left edge.
const railLinkClass = (on, child = false) => `flex w-full flex-none items-center rounded-control pr-3 text-left text-body transition-colors duration-state ease-standard ${focusRing} ${
    child ? 'min-h-9 pl-7' : 'min-h-control pl-3.5'
} ${on
        ? 'bg-action-primary-subtle font-semibold text-action-primary-hover shadow-[inset_3px_0_0_rgb(var(--color-action-primary))]'
        : 'text-content-muted hover:bg-surface-muted hover:text-content-primary'
}`;

/** A rail row that opens in place and holds its own links. */
function RailGroup({id, label, links, isOpen, onToggle, isActive}) {
    const inside = links.some(link => isActive(link.to));
    return (
        <>
            <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={id}
                onClick={onToggle}
                className={`flex min-h-control w-full flex-none items-center justify-between rounded-control pl-3.5 pr-3 text-left text-body transition-colors duration-state ease-standard hover:bg-surface-muted ${focusRing} ${
                    inside ? 'font-semibold text-content-primary' : 'text-content-muted'
                }`}
            >
                {label}
                {isOpen
                    ? <ChevronUp aria-hidden="true" className="h-4 w-4 shrink-0" />
                    : <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0" />}
            </button>
            <ul id={id} hidden={!isOpen} aria-label={label} className="flex flex-none flex-col gap-0.5">
                {links.map(link => (
                    <li key={link.to}>
                        <Link to={link.to} aria-current={isActive(link.to) ? 'page' : undefined} className={railLinkClass(isActive(link.to), true)}>
                            {link.label}
                        </Link>
                    </li>
                ))}
            </ul>
        </>
    );
}

function useIsDesktop() {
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

function Sheet({title, onClose, children}) {
    const sheetRef = useRef(null);

    useEffect(() => {
        if (!sheetRef.current?.contains(document.activeElement)) sheetRef.current?.focus();
    }, []);

    return (
        <>
            <button type="button" aria-label="Close" onClick={onClose} className="fixed inset-0 z-[60] w-full bg-surface-inverse/40" />
            <section
                ref={sheetRef}
                tabIndex={-1}
                role="dialog"
                aria-modal="true"
                aria-label={title}
                className="fixed inset-x-0 bottom-0 z-[70] max-h-[78vh] overflow-auto rounded-t-overlay bg-surface-card px-3 pb-4 pt-2 shadow-overlay outline-none"
            >
                <div aria-hidden="true" className="mx-auto mb-2 mt-0.5 h-1 w-10 rounded-pill bg-line-subtle" />
                <h2 className="px-3 pb-1.5 pt-0.5 text-card-title text-content-primary">{title}</h2>
                {children}
            </section>
        </>
    );
}

function PhoneBar({
    user,
    activeRole,
    workspace,
    workLinks,
    isAdminUser,
    accountInitial,
    imageUrl,
    openMenu,
    setOpenMenu,
    isActive,
    showTabs,
    searchQuery,
    setSearchQuery,
    handleSearch,
    switchRole,
    logOut,
}) {
    const close = () => setOpenMenu('');
    const sheetLinks = (links) => links.map(link => (
        <Link key={link.to} to={link.to} onClick={close} className={menuItemClass(isActive(link.to))}>
            <span>{link.label}</span>
            {isActive(link.to) && <span className="text-caption">Open</span>}
        </Link>
    ));

    return (
        <>
            <div className="flex h-14 items-center justify-between pl-3.5 pr-2">
                <Link to="/" aria-label="Attica home" className={`inline-flex min-h-control items-center gap-inline rounded-control pr-1.5 text-section-title text-content-primary ${focusRing}`}>
                    <img src={atticaTemple} alt="" className="h-[25px] w-[45px] object-contain" />
                    <span>Attica</span>
                </Link>
                <div className="flex items-center">
                    <button type="button" aria-label="Search" aria-haspopup="dialog" onClick={() => setOpenMenu('sheet-search')} className={iconActionClass}>
                        <Search aria-hidden="true" className="h-5 w-5" />
                    </button>
                    {user && <NotificationBell />}
                    <button type="button" aria-label="Your account" aria-haspopup="dialog" onClick={() => setOpenMenu('sheet-account')} className={iconActionClass}>
                        <AccountFace imageUrl={imageUrl} initial={accountInitial} />
                    </button>
                </div>
            </div>

            {showTabs && (
                <div className="fixed inset-x-0 bottom-0 z-40 grid h-16 grid-cols-5 border-t border-line-subtle bg-surface-card">
                    <Link to="/" aria-current={isActive('/') ? 'page' : undefined} className={tabClass(isActive('/'))}>
                        <Compass aria-hidden="true" className="h-[22px] w-[22px]" />
                        Explore
                    </Link>
                    <Link to="/events" aria-current={isActive('/events') ? 'page' : undefined} className={tabClass(isActive('/events'))}>
                        <CalendarDays aria-hidden="true" className="h-[22px] w-[22px]" />
                        Events
                    </Link>
                    {workspace?.createRoute ? (
                        <Link to={workspace.createRoute} aria-label={workspace.createLabel} className={`flex items-center justify-center ${focusRing}`}>
                            <span className="flex h-[46px] w-[46px] items-center justify-center rounded-pill bg-action-primary text-content-inverse shadow-floating">
                                <Plus aria-hidden="true" className="h-6 w-6" />
                            </span>
                        </Link>
                    ) : <span />}
                    {workLinks.length > 0 ? (
                        <button type="button" aria-haspopup="dialog" onClick={() => setOpenMenu('sheet-work')} className={tabClass(workLinks.some(link => isActive(link.to)))}>
                            <BriefcaseBusiness aria-hidden="true" className="h-[22px] w-[22px]" />
                            My work
                        </button>
                    ) : <span />}
                    <button type="button" aria-haspopup="dialog" onClick={() => setOpenMenu('sheet-more')} className={tabClass(MORE_LINKS.some(link => isActive(link.to)))}>
                        <Menu aria-hidden="true" className="h-[22px] w-[22px]" />
                        More
                    </button>
                </div>
            )}

            {openMenu === 'sheet-work' && <Sheet title="My work" onClose={close}>{sheetLinks(workLinks)}</Sheet>}
            {openMenu === 'sheet-more' && <Sheet title="More" onClose={close}>{sheetLinks(MORE_LINKS)}</Sheet>}
            {openMenu === 'sheet-search' && (
                <Sheet title="Search" onClose={close}>
                    <form role="search" className="px-3 pb-2 pt-1" onSubmit={(event) => { handleSearch(event); close(); }}>
                        <input
                            autoFocus
                            type="search"
                            aria-label="Search artists and events"
                            placeholder="Search artists, events"
                            value={searchQuery}
                            onChange={event => setSearchQuery(event.target.value)}
                            className={`block min-h-control w-full rounded-control border border-line-control bg-surface-card px-control-x py-control-y text-body text-content-primary placeholder:text-content-muted ${focusRing}`}
                        />
                    </form>
                </Sheet>
            )}
            {openMenu === 'sheet-account' && (
                <Sheet title={activeRole ? `Signed in as ${getRoleLabel(activeRole)}` : 'Your account'} onClose={close}>
                    {sheetLinks([{to: '/profile', label: 'Profile'}])}
                    {user?.roles?.length > 1 && (
                        <>
                            <div className="m-1.5 h-px bg-line-subtle" />
                            <p className="px-3 pb-1 pt-2 text-caption text-content-muted">Switch role</p>
                            {user.roles.map(role => (
                                <button key={role} type="button" aria-pressed={role === activeRole} onClick={() => switchRole(role)} className={menuItemClass(role === activeRole)}>
                                    <span>{getRoleLabel(role) || role}</span>
                                    {role === activeRole && <span className="text-caption">Active</span>}
                                </button>
                            ))}
                        </>
                    )}
                    <div className="m-1.5 h-px bg-line-subtle" />
                    {isAdminUser && sheetLinks([{to: '/scheduling/ops', label: 'Scheduling Ops'}])}
                    <button type="button" onClick={logOut} className={menuItemClass(false)}>Log out</button>
                </Sheet>
            )}
        </>
    );
}

const Navbar = ({userProfileImageUrl, onLogout}) => {
    const {user, currentRole, setCurrentRole} = useAuth();
    const [openMenu, setOpenMenu] = useState('');
    const [openGroups, setOpenGroups] = useState({artists: false, work: false});
    const [searchQuery, setSearchQuery] = useState('');
    const accountRef = useRef(null);
    const accountButtonRef = useRef(null);
    const searchInputRef = useRef(null);
    const location = useLocation();
    const navigate = useNavigate();
    const isDesktop = useIsDesktop();
    // The wizard pins its own Next button to the bottom of the screen.
    const showTabs = !isDesktop && !/^\/(createEvent|listing)(\/|$)/.test(location.pathname);

    const activeRole = getActiveRole(user, currentRole);
    const workspace = activeRole ? getRoleWorkspace(activeRole) : null;
    const workLinks = activeRole ? getWorkLinks(activeRole) : [];
    const isAdminUser = Boolean(user?.is_staff || user?.is_superuser || user?.roles?.includes('ADMIN'));
    const accountInitial = (user?.first_name || user?.username || '?').charAt(0).toUpperCase();
    const roleLabel = activeRole ? getRoleLabel(activeRole) : '';

    // A link may carry a query, such as the Bookings tab of My Events.
    const isActive = (to) => {
        const [path, query] = to.split('?');
        const {pathname, search} = location;
        if (path === '/') return pathname === '/';
        // Scheduling Ops lives in the account menu, so it does not select Calendar.
        if (path === '/scheduling' && pathname.startsWith('/scheduling/ops')) return false;
        if (query) {
            return pathname === path && new URLSearchParams(search).get('tab') === new URLSearchParams(query).get('tab');
        }
        if (path === '/my-events' && workLinks.some(link => link.to.startsWith('/my-events?')) && new URLSearchParams(search).get('tab') === 'bookings') {
            return false;
        }
        return pathname === path || pathname.startsWith(`${path}/`);
    };
    const insideArtists = ARTIST_LINKS.some(link => isActive(link.to));
    const insideWork = workLinks.some(link => isActive(link.to));

    useEffect(() => {
        setOpenMenu('');
    }, [location.pathname]);

    // A row starts open when the current page is inside it.
    useEffect(() => {
        if (insideArtists || insideWork) {
            setOpenGroups(current => ({artists: current.artists || insideArtists, work: current.work || insideWork}));
        }
    }, [location.pathname, location.search, insideArtists, insideWork]);

    useEffect(() => {
        document.body.classList.toggle('has-phone-tabs', showTabs);
        return () => document.body.classList.remove('has-phone-tabs');
    }, [showTabs]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            // The phone sheets close through their own backdrop.
            if (accountRef.current && !accountRef.current.contains(event.target)) {
                setOpenMenu(current => (current === 'account' ? '' : current));
            }
        };
        const handleKey = (event) => {
            if (event.key === 'Escape') {
                if (accountRef.current?.contains(document.activeElement)) accountButtonRef.current?.focus();
                setOpenMenu('');
            }
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
                event.preventDefault();
                searchInputRef.current?.focus();
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKey);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKey);
        };
    }, []);

    const handleSearch = (event) => {
        event.preventDefault();
        const query = searchQuery.trim();
        if (query) navigate(`/search?q=${encodeURIComponent(query)}`);
    };

    const switchRole = (role) => {
        setCurrentRole(role);
        setOpenMenu('');
    };

    const logOut = () => {
        setOpenMenu('');
        onLogout?.();
    };

    const toggleGroup = (name) => setOpenGroups(current => ({...current, [name]: !current[name]}));

    if (!isDesktop) {
        return (
            <nav aria-label="Main" className="navbar-atmosphere design-root top-0 z-50 border-b border-line-subtle bg-surface-card">
                <PhoneBar
                    user={user}
                    activeRole={activeRole}
                    workspace={workspace}
                    workLinks={workLinks}
                    isAdminUser={isAdminUser}
                    accountInitial={accountInitial}
                    imageUrl={userProfileImageUrl}
                    openMenu={openMenu}
                    setOpenMenu={setOpenMenu}
                    isActive={isActive}
                    showTabs={showTabs}
                    searchQuery={searchQuery}
                    setSearchQuery={setSearchQuery}
                    handleSearch={handleSearch}
                    switchRole={switchRole}
                    logOut={logOut}
                />
            </nav>
        );
    }

    return (
        <>
            <nav aria-label="Main" className="navbar-atmosphere side-rail design-root border-r border-line-subtle bg-surface-card px-4 py-3.5">
                <Link to="/" aria-label="Attica home" className={`flex min-h-control flex-none items-center gap-2.5 rounded-control px-2 text-content-primary ${focusRing}`}>
                    <img src={atticaTemple} alt="" className="h-[25px] w-[45px] object-contain" />
                    <span className="text-section-title font-bold">Attica</span>
                </Link>

                {workspace?.createRoute && (
                    <Link
                        to={workspace.createRoute}
                        className={`mt-3 flex min-h-control flex-none items-center justify-center gap-1.5 rounded-pill bg-action-primary px-3 text-label font-semibold text-content-inverse transition-colors duration-state ease-standard hover:bg-action-primary-hover ${focusRing}`}
                    >
                        <Plus aria-hidden="true" className="h-4 w-4 shrink-0" />
                        {workspace.createLabel}
                    </Link>
                )}

                <div className="mt-4 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto" data-rail-links>
                    {MAIN_LINKS.map(link => (
                        <Link key={link.to} to={link.to} aria-current={isActive(link.to) ? 'page' : undefined} className={railLinkClass(isActive(link.to))}>
                            {link.label}
                        </Link>
                    ))}
                    <RailGroup id="rail-artists" label="Artists" links={ARTIST_LINKS} isOpen={openGroups.artists} onToggle={() => toggleGroup('artists')} isActive={isActive} />
                    {workLinks.length > 0 && (
                        <RailGroup id="rail-work" label="My work" links={workLinks} isOpen={openGroups.work} onToggle={() => toggleGroup('work')} isActive={isActive} />
                    )}
                </div>

                <div ref={accountRef} className="relative mt-2 flex-none">
                    {openMenu === 'account' && (
                        <div role="menu" aria-label="Your account" className="absolute bottom-full left-0 z-40 mb-1 max-h-[calc(100vh-96px)] w-[216px] overflow-y-auto rounded-card border border-line-subtle bg-surface-card p-1.5 shadow-floating">
                            {roleLabel && <p className="px-3 pb-1 pt-2 text-caption text-content-muted">Signed in as {roleLabel}</p>}
                            <Link to="/profile" role="menuitem" onClick={() => setOpenMenu('')} className={menuItemClass(isActive('/profile'))}>Profile</Link>
                            {user?.roles?.length > 1 && (
                                <>
                                    <div className="m-1.5 h-px bg-line-subtle" />
                                    <p className="px-3 pb-1 pt-2 text-caption text-content-muted">Switch role</p>
                                    {user.roles.map(role => (
                                        <button
                                            key={role}
                                            type="button"
                                            role="menuitemradio"
                                            aria-checked={role === activeRole}
                                            onClick={() => switchRole(role)}
                                            className={menuItemClass(role === activeRole)}
                                        >
                                            <span>{getRoleLabel(role) || role}</span>
                                            {role === activeRole && <span className="text-caption">Active</span>}
                                        </button>
                                    ))}
                                </>
                            )}
                            <div className="m-1.5 h-px bg-line-subtle" />
                            {isAdminUser && (
                                <Link to="/scheduling/ops" role="menuitem" onClick={() => setOpenMenu('')} className={menuItemClass(isActive('/scheduling/ops'))}>
                                    Scheduling Ops
                                </Link>
                            )}
                            <button type="button" role="menuitem" onClick={logOut} className={menuItemClass(false)}>
                                Log out
                            </button>
                        </div>
                    )}
                    <button
                        ref={accountButtonRef}
                        type="button"
                        aria-label={roleLabel ? `Your account, ${roleLabel}` : 'Your account'}
                        aria-haspopup="menu"
                        aria-expanded={openMenu === 'account'}
                        onClick={() => setOpenMenu(current => (current === 'account' ? '' : 'account'))}
                        className={`flex min-h-12 w-full items-center gap-2.5 rounded-control px-1.5 text-left text-body text-content-primary transition-colors duration-state ease-standard hover:bg-surface-muted ${focusRing}`}
                    >
                        <AccountFace imageUrl={userProfileImageUrl} initial={accountInitial} size="h-9 w-9" />
                        <span className="min-w-0 flex-1 truncate">{roleLabel || 'Your account'}</span>
                        <ChevronUp aria-hidden="true" className="h-4 w-4 shrink-0" />
                    </button>
                </div>
            </nav>

            <header className="top-strip design-root border-b border-line-subtle bg-surface-card px-8">
                <form
                    role="search"
                    onSubmit={handleSearch}
                    className="flex h-10 w-[460px] max-w-[60%] items-center gap-inline rounded-pill bg-surface-muted pl-3.5 pr-2 text-content-muted focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-line-focus"
                >
                    <Search aria-hidden="true" className="h-4 w-4 shrink-0" />
                    <input
                        ref={searchInputRef}
                        type="search"
                        aria-label="Search artists and events"
                        placeholder="Search artists, events"
                        value={searchQuery}
                        onChange={event => setSearchQuery(event.target.value)}
                        className="h-7 min-w-0 flex-1 border-0 bg-transparent text-body text-content-primary outline-none placeholder:text-content-muted"
                    />
                    <kbd className="rounded border border-line-subtle bg-surface-card px-1.5 font-sans text-caption text-content-muted">⌘K</kbd>
                </form>
                {user && <NotificationBell variant="pill" />}
            </header>
        </>
    );
};

export default Navbar;
