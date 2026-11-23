import {useEffect, useRef, useState} from 'react';
import {Link, useLocation, useNavigate} from 'react-router-dom';
import {BriefcaseBusiness, CalendarDays, ChevronDown, Compass, Menu, Plus, Search} from 'lucide-react';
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

const navLinkClass = (on) => `relative inline-flex min-h-control items-center gap-1 whitespace-nowrap rounded-control px-3 text-label transition-colors duration-state ease-standard hover:bg-surface-muted hover:text-content-primary ${focusRing} ${
    on
        ? 'font-semibold text-content-primary after:absolute after:inset-x-3 after:-bottom-2.5 after:h-0.5 after:rounded-pill after:bg-action-primary'
        : 'text-content-muted'
}`;

const menuItemClass = (on) => `flex min-h-control w-full items-center justify-between gap-3 whitespace-nowrap rounded-control px-3 py-2 text-left text-label transition-colors duration-state ease-standard ${focusRing} ${
    on ? 'bg-action-primary-subtle text-action-primary-hover' : 'text-content-primary hover:bg-surface-muted'
}`;

const profileImageSrc = (url) => {
    if (!url || typeof url !== 'string' || url.includes('default_profile')) return '';
    if (/^(blob:|data:|https?:\/\/|\/)/.test(url)) return url;
    return `/media/${url.replace(/^\/+/, '')}`;
};

function AccountFace({imageUrl, initial}) {
    const src = profileImageSrc(imageUrl);
    const [failedSrc, setFailedSrc] = useState('');

    if (src && src !== failedSrc) {
        return <img src={src} alt="" onError={() => setFailedSrc(src)} className="h-[34px] w-[34px] rounded-pill object-cover" />;
    }
    return (
        <span aria-hidden="true" className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-pill bg-surface-inverse text-label text-content-inverse">
            {initial}
        </span>
    );
}

function Dropdown({label, isOn, isOpen, onToggle, alignRight = false, children}) {
    return (
        <div className="relative">
            <button type="button" aria-haspopup="menu" aria-expanded={isOpen} onClick={onToggle} className={navLinkClass(isOn)}>
                {label}
                <ChevronDown aria-hidden="true" className={`h-3.5 w-3.5 transition-transform duration-state ease-standard ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            {isOpen && (
                <div role="menu" className={`absolute top-full z-40 mt-2 min-w-[216px] rounded-card border border-line-subtle bg-surface-card p-1.5 shadow-floating ${alignRight ? 'right-0' : 'left-0'}`}>
                    {children}
                </div>
            )}
        </div>
    );
}

const DESKTOP_QUERY = '(min-width: 861px)';

const MORE_LINKS = [{to: '/services', label: 'Services'}, ...ARTIST_LINKS];

const iconActionClass = `inline-flex h-control w-control items-center justify-center rounded-pill text-content-muted transition-colors duration-state ease-standard hover:bg-surface-muted hover:text-content-primary ${focusRing}`;

const tabClass = (on) => `flex flex-col items-center justify-center gap-0.5 text-caption transition-colors duration-state ease-standard ${focusRing} ${
    on ? 'font-semibold text-action-primary-hover' : 'text-content-muted'
}`;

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
    const [searchQuery, setSearchQuery] = useState('');
    const rootRef = useRef(null);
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

    const isActive = (path) => {
        if (path === '/') return location.pathname === '/';
        return location.pathname === path || location.pathname.startsWith(`${path}/`);
    };
    const toggleMenu = (name) => setOpenMenu(current => (current === name ? '' : name));

    useEffect(() => {
        setOpenMenu('');
    }, [location.pathname]);

    useEffect(() => {
        document.body.classList.toggle('has-phone-tabs', showTabs);
        return () => document.body.classList.remove('has-phone-tabs');
    }, [showTabs]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (rootRef.current && !rootRef.current.contains(event.target)) setOpenMenu('');
        };
        const handleKey = (event) => {
            if (event.key === 'Escape') setOpenMenu('');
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

    return (
        <nav ref={rootRef} aria-label="Main" className="navbar-atmosphere design-root top-0 z-50 border-b border-line-subtle bg-surface-card">
            {isDesktop ? (
            <div className="flex h-16 items-center gap-5 px-page max-[1120px]:gap-2.5 max-[900px]:px-3">
                <Link to="/" aria-label="Attica home" className={`inline-flex min-h-control shrink-0 items-center gap-inline rounded-control pr-1.5 text-section-title text-content-primary ${focusRing}`}>
                    <img src={atticaTemple} alt="" className="h-[25px] w-[45px] object-contain" />
                    <span>Attica</span>
                </Link>

                <div className="flex shrink-0 items-center gap-0.5">
                    {MAIN_LINKS.map(link => (
                        <Link key={link.to} to={link.to} aria-current={isActive(link.to) ? 'page' : undefined} className={navLinkClass(isActive(link.to))}>
                            {link.label}
                        </Link>
                    ))}
                    <Dropdown
                        label="Artists"
                        isOn={ARTIST_LINKS.some(link => isActive(link.to))}
                        isOpen={openMenu === 'artists'}
                        onToggle={() => toggleMenu('artists')}
                    >
                        {ARTIST_LINKS.map(link => (
                            <Link key={link.to} to={link.to} role="menuitem" className={menuItemClass(isActive(link.to))}>
                                {link.label}
                            </Link>
                        ))}
                    </Dropdown>
                </div>

                <form
                    role="search"
                    onSubmit={handleSearch}
                    className="ml-auto flex h-10 min-w-0 max-w-[340px] flex-[1_1_200px] items-center gap-inline rounded-pill border border-line-subtle bg-surface-page pl-3 pr-2.5 text-content-muted transition-colors duration-state ease-standard focus-within:border-line-control focus-within:bg-surface-card"
                >
                    <Search aria-hidden="true" className="h-4 w-4 shrink-0" />
                    <input
                        ref={searchInputRef}
                        type="search"
                        aria-label="Search artists and events"
                        placeholder="Search artists, events"
                        value={searchQuery}
                        onChange={event => setSearchQuery(event.target.value)}
                        className="min-w-0 flex-1 border-0 bg-transparent text-body text-content-primary outline-none placeholder:text-content-muted"
                    />
                    <kbd className="hidden rounded border border-line-subtle bg-surface-card px-1.5 text-caption text-content-muted min-[1121px]:inline">⌘K</kbd>
                </form>

                <div className="flex shrink-0 items-center gap-1.5">
                    {workLinks.length > 0 && (
                        <Dropdown
                            label="My work"
                            alignRight
                            isOn={workLinks.some(link => isActive(link.to))}
                            isOpen={openMenu === 'work'}
                            onToggle={() => toggleMenu('work')}
                        >
                            {workLinks.map(link => (
                                <Link key={link.to} to={link.to} role="menuitem" className={menuItemClass(isActive(link.to))}>
                                    {link.label}
                                </Link>
                            ))}
                        </Dropdown>
                    )}

                    {workspace?.createRoute && (
                        <Link
                            to={workspace.createRoute}
                            className={`inline-flex min-h-10 items-center gap-1 whitespace-nowrap rounded-pill bg-action-primary py-1.5 pl-3 pr-4 text-label text-content-inverse transition-colors duration-state ease-standard hover:bg-action-primary-hover ${focusRing}`}
                        >
                            <Plus aria-hidden="true" className="h-4 w-4" />
                            {workspace.createLabel}
                        </Link>
                    )}

                    {user && <NotificationBell />}

                    <div className="relative">
                        <button
                            type="button"
                            aria-label="Your account"
                            aria-haspopup="menu"
                            aria-expanded={openMenu === 'account'}
                            onClick={() => toggleMenu('account')}
                            className={`inline-flex h-control w-control items-center justify-center rounded-pill transition-colors duration-state ease-standard hover:bg-surface-muted ${focusRing}`}
                        >
                            <AccountFace imageUrl={userProfileImageUrl} initial={accountInitial} />
                        </button>
                        {openMenu === 'account' && (
                            <div role="menu" className="absolute right-0 top-full z-40 mt-2 min-w-64 rounded-card border border-line-subtle bg-surface-card p-1.5 shadow-floating">
                                {activeRole && <p className="px-3 pb-1 pt-2 text-caption text-content-muted">Signed in as {getRoleLabel(activeRole)}</p>}
                                <Link to="/profile" role="menuitem" className={menuItemClass(isActive('/profile'))}>Profile</Link>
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
                                    <Link to="/scheduling/ops" role="menuitem" className={menuItemClass(isActive('/scheduling/ops'))}>
                                        Scheduling Ops
                                    </Link>
                                )}
                                <button type="button" role="menuitem" onClick={logOut} className={menuItemClass(false)}>
                                    Log out
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
            ) : (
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
            )}
        </nav>
    );
};

export default Navbar;
