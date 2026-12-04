import HomePage from './HomePage.jsx'
import SplashPage from './SplashPage.jsx'
import ListingPage from './ListingPage.jsx'
import VendorProfile from './VendorProfile.jsx'
import {CssBaseline} from '@mui/material'
import {ThemeProvider, createTheme} from '@mui/material/styles'
import {Routes, Route, Navigate, useLocation} from 'react-router-dom'
import VendorProfileEdit from "./VendorProfileEdit.jsx";
import PostCreate from "./PostCreate.jsx";
import Register from "./Register.jsx";
import Profile from "./Profile.jsx";
import Login from "./Login.jsx";
import Logout from "./Logout.jsx";
import RequestToBook from "./RequestToBook.jsx";
import BookingRequestPage from "./BookingRequestPage.jsx";
import BookingDetailPage from "./BookingDetailPage.jsx";
import ProviderDashboard from "./ProviderDashboard.jsx";
import ProviderAvailabilityPage from "./ProviderAvailabilityPage.jsx";
import ReviewPage from "./ReviewPage.jsx";
import ArtistDashboard from "./ArtistDashboard.jsx";
import ServiceProviderDashboard from "./ServiceProviderDashboard.jsx";
import VenueManagerDashboard from "./VenueManagerDashboard.jsx";
import TicketBuyerDashboard from "./TicketBuyerDashboard.jsx";
import {getActiveRole} from "./utils/roleWorkspace.js";
import CreateEventPage from "./CreateEventPage.jsx";
import CreateEventWorkspace from "./pages/CreateEventWorkspace.jsx";
import Events from "./Events.jsx";
import DirectMessagePage from "./pages/DirectMessagePage.jsx";
import MessageInboxPage from "./pages/MessageInboxPage.jsx";
import ListingStep1 from "./ListingStep1.jsx";
import ListingStep3 from "./ListingStep3.jsx";
import ListingStep4 from "./ListingStep4.jsx";
import ListingStep5 from "./ListingStep5.jsx";
import ListingStep6 from "./ListingStep6.jsx";
import ListingStep7 from "./ListingStep7.jsx";
import ListingStep8 from "./ListingStep8.jsx";
import ListingReview from "./ListingReview.jsx";
import ProfilePage from "./ProfilePage.jsx";
import {useAuth} from './AuthContext';
import Navbar from "./NavBar.jsx";
import ArtistProfilePage from "./ArtistProfilePage.jsx";
import ProfileRedirect from "./ProfileRedirect.jsx";
import EventListingPage from "./EventListingPage.jsx";
import LocationDetailPage from "./LocationDetailPage.jsx";
import SelectLocation from "./pages/SelectLocation.jsx";
import SelectArtists from "./pages/SelectArtists.jsx";
import SelectVendors from "./pages/SelectVendors.jsx";
import {EventCreationProvider} from "./context/reactContext.jsx";
import Services from "./Services.jsx";
import Artists from "./Artists.jsx";
import Tours from "./Tours.jsx";
import TourDetailPage from "./TourDetailPage.jsx";
import ListingWizardLayout from "./ListingWizardLayout.jsx";
import MyEventsPage from "./MyEventsPage.jsx";
import CreateServicePage from "./pages/CreateServicePage.jsx";
import CreateArtistPage from "./pages/CreateArtistPage.jsx";
import CreateVenuePage from "./pages/CreateVenuePage.jsx";
import SchedulingPlannerPage from "./pages/SchedulingPlannerPage.jsx";
import SchedulingOpsPage from "./pages/SchedulingOpsPage.jsx";
import BookArtistPage from "./BookArtistPage.jsx";
import SearchPage from "./SearchPage.jsx";
import OrganizerProfilePage from "./OrganizerProfilePage.jsx";
import OnboardingPage from "./OnboardingPage.jsx";
import { safeReturnPath } from "./utils/safeReturnPath.js";

function App() {
    const theme = createTheme()
    const {user, currentRole, logout, tokens, justRegistered} = useAuth();
    const profileImageUrl = user?.profile_picture;
    const location = useLocation();
    const isAuthenticated = Boolean(tokens);
    const isAuthPage = location.pathname === '/login' || location.pathname === '/register';
    const showNav = isAuthenticated && !isAuthPage;

    const requireAuth = (element) => (
        isAuthenticated
            ? element
            : <Navigate to="/login" replace state={{from: location.pathname + location.search + location.hash}}/>
    );

    const organizerRoute = () => {
        if (!user) return <p role="status">Loading your workspace…</p>;
        const role = getActiveRole(user, currentRole);
        if (role === 'EVENT_ORGANIZER' || role === 'ORGANIZER') {
            return <Navigate replace to={{pathname: '/my-events', search: location.search, hash: location.hash}} />;
        }
        if (role === 'TICKET_BUYER') return <Navigate to="/dashboard/tickets" replace />;
        if (['ARTIST', 'SERVICE_PROVIDER', 'VENDOR', 'VENUE_MANAGER', 'VENUE'].includes(role)) {
            return <Navigate to="/provider-dashboard" replace />;
        }
        return <Navigate to="/" replace />;
    };

    const guestOnly = (element) => (
        isAuthenticated ? <Navigate to={justRegistered ? "/onboarding" : (location.pathname === "/login" ? safeReturnPath(location.state?.from) : "/")} replace/> : element
    );

    return (
        <ThemeProvider theme={theme}>
            <CssBaseline/>
            {/* The wrappers stay in place at every width so a resize never remounts a page. */}
            <div className={`app-shell${showNav ? ' app-shell--nav' : ''}`}>
            {showNav && (
                <Navbar
                    userProfileImageUrl={profileImageUrl}
                    onLogout={logout}
                />
            )}
            <div className="app-content">
            <EventCreationProvider>
                <Routes>
                    <Route path="/" element={isAuthenticated ? <HomePage/> : <SplashPage/>}/>
                    <Route path="/services/:id" element={requireAuth(<ListingPage/>)} />
                    <Route path="/services" element={requireAuth(<Services/>)} />
                    <Route path="/artists" element={requireAuth(<Artists/>)} />
                    <Route path="/tours" element={requireAuth(<Tours/>)} />
                    <Route path="/tours/:id" element={requireAuth(<TourDetailPage/>)} />
                    <Route path="/artists/:id" element={requireAuth(<ArtistProfilePage/>)} />
                    <Route path="/artists/:id/book" element={requireAuth(<BookArtistPage/>)} />
                    <Route path="/locations/:id" element={requireAuth(<LocationDetailPage/>)} />
                    <Route path="/events/new" element={requireAuth(<CreateEventWorkspace/>)} />
                    <Route path="/events/:id" element={requireAuth(<EventListingPage/>)} />
                    <Route path="/vendor/:username" element={requireAuth(<VendorProfile/>)} />
                    <Route path="/profile" element={requireAuth(<ProfileRedirect/>)} />
                    <Route path="/profile/edit" element={requireAuth(<ProfilePage/>)} />
                    <Route path="/dashboard/organizer" element={requireAuth(organizerRoute())} />
                    <Route path="/dashboard/artist" element={requireAuth(<ArtistDashboard/>)} />
                    <Route path="/dashboard/service" element={requireAuth(<ServiceProviderDashboard/>)} />
                    <Route path="/dashboard/venue" element={requireAuth(<VenueManagerDashboard/>)} />
                    <Route path="/dashboard/tickets" element={requireAuth(<TicketBuyerDashboard/>)} />
                    <Route path="/events" element={requireAuth(<Events/>)} />
                    <Route path="/createEvent" element={requireAuth(<CreateEventPage/>)} />
                    <Route path="/create/service" element={requireAuth(<CreateServicePage/>)} />
                    <Route path="/create/artist" element={requireAuth(<CreateArtistPage/>)} />
                    <Route path="/create/venue" element={requireAuth(<CreateVenuePage/>)} />
                    <Route path="/my-events" element={requireAuth(<MyEventsPage/>)} />
                    <Route path="/scheduling" element={requireAuth(<SchedulingPlannerPage/>)} />
                    <Route path="/scheduling/ops" element={requireAuth(<SchedulingOpsPage/>)} />
                    <Route path="/listing/:eventId/*" element={requireAuth(<ListingWizardLayout/>)}>
                        <Route index element={<ListingStep1/>}/>
                        <Route path="step1" element={<ListingStep1/>}/>
                        <Route path="step2" element={<Navigate to="step1" replace/>}/>
                        <Route path="step3" element={<ListingStep3/>}/>
                        <Route path="step3/location" element={<SelectLocation/>}/>
                        <Route path="step3/artists" element={<SelectArtists/>}/>
                        <Route path="step3/vendors" element={<SelectVendors/>}/>
                        <Route path="step4" element={<ListingStep4/>}/>
                        <Route path="step5" element={<ListingStep5/>}/>
                        <Route path="step6" element={<ListingStep6/>}/>
                        <Route path="step7" element={<ListingStep7/>}/>
                        <Route path="step8" element={<ListingStep8/>}/>
                        <Route path="review" element={<ListingReview/>}/>
                    </Route>
                    <Route path="/listing/*" element={requireAuth(<Navigate to="/createEvent" replace/>)} />
                    <Route path="/profile/update" element={requireAuth(<VendorProfileEdit/>)} />
                    <Route path="/post/create" element={requireAuth(<PostCreate/>)} />
                    <Route path="/login" element={guestOnly(<Login/>)} />
                    <Route path="/register" element={guestOnly(<Register/>)} />
                    <Route path="/me" element={requireAuth(<Profile/>)} />
                    <Route path="/services/:id/request" element={requireAuth(<RequestToBook/>)} />
                    <Route path="/legacy-bookings/:id" element={requireAuth(<BookingRequestPage legacyOnly/>)} />
                    <Route path="/bookings/:id" element={requireAuth(<BookingRequestPage/>)} />
                    <Route path="/booking-request/:id" element={requireAuth(<BookingRequestPage schedulingOnly/>)} />
                    <Route path="/booking-detail/:id" element={requireAuth(<BookingDetailPage/>)} />
                    <Route path="/provider-dashboard" element={requireAuth(<ProviderDashboard/>)} />
                    <Route path="/provider-availability" element={requireAuth(<ProviderAvailabilityPage/>)} />
                    <Route path="/review/:bookingId" element={requireAuth(<ReviewPage/>)} />
                    <Route path="/logout" element={requireAuth(<Logout/>)} />
                    <Route path="/dm" element={requireAuth(<MessageInboxPage/>)} />
                    <Route path="/dm/:roomId" element={requireAuth(<DirectMessagePage/>)} />
                    <Route path="/search" element={requireAuth(<SearchPage/>)} />
                    <Route path="/organizers/:id" element={requireAuth(<OrganizerProfilePage/>)} />
                    <Route path="/onboarding" element={requireAuth(<OnboardingPage/>)} />
                    <Route path="*" element={<Navigate to={isAuthenticated ? "/" : "/login"} replace/>}/>
                </Routes>
            </EventCreationProvider>
            </div>
            </div>
        </ThemeProvider>
    )
}

export default App
