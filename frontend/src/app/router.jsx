import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import PublicLayout from '../components/layout/PublicLayout'
import DashboardLayout from '../components/layout/DashboardLayout'
import RoleRoute from './RoleRoute'
import Skeleton from '../components/ui/Skeleton'

const Home = lazy(() => import('../pages/public/Home'))
const MapPage = lazy(() => import('../pages/public/MapPage'))
const NotFound = lazy(() => import('../pages/public/NotFound'))
const Login = lazy(() => import('../pages/auth/Login'))
const Register = lazy(() => import('../pages/auth/Register'))
const ForgotPassword = lazy(() => import('../pages/auth/ForgotPassword'))
const ResetPassword = lazy(() => import('../pages/auth/ResetPassword'))
const ProfilePage = lazy(() => import('../pages/ProfilePage'))
const UsersPage = lazy(() => import('../pages/admin/UsersPage'))
const RolesPage = lazy(() => import('../pages/admin/RolesPage'))
const SettingsPage = lazy(() => import('../pages/admin/SettingsPage'))
const HomepageBuilderPage = lazy(() => import('../pages/admin/HomepageBuilderPage'))
const PagesPage = lazy(() => import('../pages/admin/PagesPage'))
const MediaPage = lazy(() => import('../pages/admin/MediaPage'))
const CmsPage = lazy(() => import('../pages/public/CmsPage'))
const ContentManager = lazy(() => import('../pages/admin/ContentManager'))
const MapManager = lazy(() => import('../pages/admin/MapManager'))
const TripPlanningAdmin = lazy(() => import('../pages/admin/TripPlanningAdmin'))
const BudgetPlanner = lazy(() => import('../pages/public/BudgetPlanner'))
const BookTrip = lazy(() => import('../pages/public/BookTrip'))
const TripBookings = lazy(() => import('../pages/booking/TripBookings'))
const Messages = lazy(() => import('../pages/admin/Messages'))
const ExplorePage = lazy(() => import('../pages/public/ExplorePage'))
const RegionPage = lazy(() => import('../pages/public/RegionPage'))
const DestinationPage = lazy(() => import('../pages/public/DestinationPage'))
const PlacePage = lazy(() => import('../pages/public/PlacePage'))
const CultureHome = lazy(() => import('../pages/public/CulturePages').then((m) => ({ default: m.CultureHome })))
const CultureCategory = lazy(() => import('../pages/public/CulturePages').then((m) => ({ default: m.CultureCategory })))
const CultureArticle = lazy(() => import('../pages/public/CulturePages').then((m) => ({ default: m.CultureArticle })))
const StayList = lazy(() => import('../pages/public/StayPages').then((m) => ({ default: m.StayList })))
const StayDetail = lazy(() => import('../pages/public/StayPages').then((m) => ({ default: m.StayDetail })))
const HotelProperties = lazy(() => import('../pages/hotel/HotelProperties'))
const RoomBookings = lazy(() => import('../pages/hotel/RoomBookings'))
const PropertyModeration = lazy(() => import('../pages/admin/PropertyModeration'))
const PackageModeration = lazy(() => import('../pages/admin/PackageModeration'))
const AgencyList = lazy(() => import('../pages/public/AgencyPages').then((m) => ({ default: m.AgencyList })))
const AgencyDetail = lazy(() => import('../pages/public/AgencyPages').then((m) => ({ default: m.AgencyDetail })))
const PackageList = lazy(() => import('../pages/public/PackagePages').then((m) => ({ default: m.PackageList })))
const PackageDetail = lazy(() => import('../pages/public/PackagePages').then((m) => ({ default: m.PackageDetail })))
const AgencyBusiness = lazy(() => import('../pages/agency/AgencyBusiness'))
const AgencyPackages = lazy(() => import('../pages/agency/AgencyPackages'))
const Guides = lazy(() => import('../pages/agency/AgencyFleet').then((m) => ({ default: m.Guides })))
const Vehicles = lazy(() => import('../pages/agency/AgencyFleet').then((m) => ({ default: m.Vehicles })))
const AgencyVerification = lazy(() => import('../pages/admin/AgencyVerification'))
const MyBookings = lazy(() => import('../pages/booking/MyBookings'))
const PaymentHistory = lazy(() => import('../pages/booking/PaymentHistory'))
const PaymentReview = lazy(() => import('../pages/booking/PaymentReview'))
const AgencyBookings = lazy(() => import('../pages/agency/AgencyBookings'))
const PaymentMethodsPage = lazy(() => import('../pages/admin/PaymentMethodsPage'))
const LiveTrip = lazy(() => import('../pages/tracking/LiveTrip'))
const TourTrips = lazy(() => import('../pages/tracking/TourTrips'))
const MyTrips = lazy(() => import('../pages/tracking/MyTrips'))
const AdminTracking = lazy(() => import('../pages/tracking/AdminTracking'))
const BlogList = lazy(() => import('../pages/engage/ContentPages').then((m) => ({ default: m.BlogList })))
const BlogPost = lazy(() => import('../pages/engage/ContentPages').then((m) => ({ default: m.BlogPost })))
const FaqPage = lazy(() => import('../pages/engage/ContentPages').then((m) => ({ default: m.FaqPage })))
const TestimonialsPage = lazy(() => import('../pages/engage/ContentPages').then((m) => ({ default: m.TestimonialsPage })))
const EmergencyPage = lazy(() => import('../pages/engage/EmergencyPage'))
const BudgetPage = lazy(() => import('../pages/engage/BudgetPage'))
const PlanList = lazy(() => import('../pages/engage/Plans').then((m) => ({ default: m.PlanList })))
const PlanEditor = lazy(() => import('../pages/engage/Plans').then((m) => ({ default: m.PlanEditor })))
const AgencySos = lazy(() => import('../pages/engage/AgencySos'))
const ReviewModeration = lazy(() => import('../pages/admin/ReviewModeration'))
const AdminOverview = lazy(() => import('../pages/admin/AdminOverview'))
const DashboardHome = lazy(() => import('../pages/DashboardHome'))

const ADMIN = ['super_admin', 'admin']
const links = {
  tourist: [{ to: '/dashboard', label: 'Overview' }, { to: '/dashboard/bookings', label: 'Tour bookings' }, { to: '/dashboard/payments', label: 'Payments' }, { to: '/dashboard/trips', label: 'My trips' }, { to: '/dashboard/plans', label: 'Trip planner' }, { to: '/dashboard/stays', label: 'Stay requests' }, { to: '/dashboard/trip-bookings', label: 'Trip bookings' }, { to: '/dashboard/profile', label: 'Profile' }],
  agency: [{ to: '/agency', label: 'Overview' }, { to: '/agency/business', label: 'Agency profile' }, { to: '/agency/packages', label: 'Tour packages' }, { to: '/agency/bookings', label: 'Booking requests' }, { to: '/agency/participants', label: 'Participants' }, { to: '/agency/payments', label: 'Payments' }, { to: '/agency/trips', label: 'Trips & tracking' }, { to: '/agency/sos', label: 'SOS alerts' }, { to: '/agency/guides', label: 'Guides' }, { to: '/agency/vehicles', label: 'Vehicles' }, { to: '/agency/profile', label: 'My account' }],
  hotel: [{ to: '/hotel', label: 'Overview' }, { to: '/hotel/properties', label: 'Properties & rooms' }, { to: '/hotel/bookings', label: 'Booking requests' }, { to: '/hotel/profile', label: 'Profile' }],
  admin: [
    { to: '/admin', label: 'Overview' },
    { to: '/admin/homepage', label: 'Homepage builder', perm: 'content:manage' },
    { to: '/admin/pages', label: 'Pages', perm: 'content:manage' },
    { to: '/admin/regions', label: 'Regions', perm: 'content:manage' },
    { to: '/admin/map', label: 'Map', perm: 'content:manage' },
    { to: '/admin/trip-planning', label: 'Trip planning', perm: 'content:manage' },
    { to: '/admin/destinations', label: 'Destinations', perm: 'content:manage' },
    { to: '/admin/culture-categories', label: 'Culture categories', perm: 'content:manage' },
    { to: '/admin/culture', label: 'Cultural content', perm: 'content:manage' },
    { to: '/admin/properties', label: 'Property verification', perm: 'property:moderate' },
    { to: '/admin/packages', label: 'Tour packages', perm: 'package:moderate' },
    { to: '/admin/trip-bookings', label: 'Trip bookings', perm: 'property:moderate' },
    { to: '/admin/messages', label: 'Messages', perm: 'content:manage' },
    { to: '/admin/reviews', label: 'Review moderation', perm: 'review:moderate' },
    { to: '/admin/blog', label: 'Blog', perm: 'content:manage' },
    { to: '/admin/faqs', label: 'FAQs', perm: 'content:manage' },
    { to: '/admin/testimonials', label: 'Testimonials', perm: 'content:manage' },
    { to: '/admin/map-places', label: 'Map places', perm: 'content:manage' },
    { to: '/admin/emergency', label: 'Emergency contacts', perm: 'content:manage' },
    { to: '/admin/agencies', label: 'Agency verification', perm: 'agency:moderate' },
    { to: '/admin/tracking', label: 'Live trips', perm: 'tracking:view:any' },
    { to: '/admin/payments', label: 'All payments', perm: 'payment:verify:any' },
    { to: '/admin/payment-methods', label: 'Payment methods', perm: 'payment:settings' },
    { to: '/admin/media', label: 'Media library', perm: 'media:manage' },
    { to: '/admin/settings', label: 'Website settings', perm: 'settings:manage' },
    { to: '/admin/users', label: 'Users', perm: 'user:read' },
    { to: '/admin/roles', label: 'Roles & permissions', perm: 'role:manage' },
    { to: '/admin/profile', label: 'Profile' },
  ],
}

const dash = (path, role, title, blurb) => (
  <Route path={path} element={<RoleRoute roles={role} />}>
    <Route element={<DashboardLayout title={title} links={links[path.slice(1) === 'dashboard' ? 'tourist' : path.slice(1)]} />}>
      <Route index element={path === '/admin' ? <AdminOverview blurb={blurb} /> : <DashboardHome blurb={blurb} />} />
      <Route path="profile" element={<ProfilePage />} />
      {path === '/dashboard' && <>
        <Route path="bookings" element={<MyBookings />} />
        <Route path="payments" element={<PaymentHistory />} />
        <Route path="trips" element={<MyTrips />} />
        <Route path="plans" element={<PlanList />} />
        <Route path="plans/:id" element={<PlanEditor />} />
        <Route path="trips/:tripId" element={<LiveTrip mode="tourist" />} />
        <Route path="stays" element={<RoomBookings mode="guest" />} />
        <Route path="trip-bookings" element={<TripBookings mode="mine" />} />
      </>}
      {path === '/agency' && <>
        <Route path="business" element={<AgencyBusiness />} />
        <Route path="packages" element={<AgencyPackages />} />
        <Route path="bookings" element={<AgencyBookings mode="requests" />} />
        <Route path="participants" element={<AgencyBookings mode="participants" />} />
        <Route path="payments" element={<PaymentReview scope="agency" />} />
        <Route path="trips" element={<TourTrips />} />
        <Route path="sos" element={<AgencySos />} />
        <Route path="trips/:tripId" element={<LiveTrip mode="staff" />} />
        <Route path="guides" element={<Guides />} />
        <Route path="vehicles" element={<Vehicles />} />
      </>}
      {path === '/hotel' && <>
        <Route path="properties" element={<HotelProperties />} />
        <Route path="bookings" element={<RoomBookings mode="owner" />} />
      </>}
      {path === '/admin' && <>
        <Route element={<RoleRoute perm="review:moderate" />}><Route path="reviews" element={<ReviewModeration />} /></Route>
        <Route element={<RoleRoute perm="agency:moderate" />}><Route path="agencies" element={<AgencyVerification />} /></Route>
        <Route element={<RoleRoute perm="package:moderate" />}><Route path="packages" element={<PackageModeration />} /></Route>
        <Route element={<RoleRoute perm="property:moderate" />}><Route path="properties" element={<PropertyModeration />} /><Route path="trip-bookings" element={<TripBookings mode="admin" />} /></Route>
        <Route element={<RoleRoute perm="content:manage" />}>
          <Route path="homepage" element={<HomepageBuilderPage />} />
          <Route path="pages" element={<PagesPage />} />
          <Route path="messages" element={<Messages />} />
          <Route path="regions" element={<ContentManager resource="regions" />} />
          <Route path="destinations" element={<ContentManager resource="destinations" />} />
          <Route path="culture-categories" element={<ContentManager resource="categories" />} />
          <Route path="culture" element={<ContentManager resource="articles" />} />
          <Route path="blog" element={<ContentManager resource="blog" />} />
          <Route path="faqs" element={<ContentManager resource="faqs" />} />
          <Route path="testimonials" element={<ContentManager resource="testimonials" />} />
          <Route path="emergency" element={<ContentManager resource="emergency" />} />
          <Route path="map-places" element={<ContentManager resource="places" />} />
          <Route path="map" element={<MapManager />} />
          <Route path="trip-planning" element={<TripPlanningAdmin />} />
        </Route>
        <Route element={<RoleRoute perm="payment:verify:any" />}><Route path="payments" element={<PaymentReview scope="admin" />} /></Route>
        <Route element={<RoleRoute perm="tracking:view:any" />}><Route path="tracking" element={<AdminTracking />} /><Route path="trips/:tripId" element={<LiveTrip mode="staff" />} /></Route>
        <Route element={<RoleRoute perm="payment:settings" />}><Route path="payment-methods" element={<PaymentMethodsPage />} /></Route>
        <Route element={<RoleRoute perm="media:manage" />}><Route path="media" element={<MediaPage />} /></Route>
        <Route element={<RoleRoute perm="settings:manage" />}><Route path="settings" element={<SettingsPage />} /></Route>
        <Route element={<RoleRoute perm="user:read" />}><Route path="users" element={<UsersPage />} /></Route>
        <Route element={<RoleRoute perm="role:manage" />}><Route path="roles" element={<RolesPage />} /></Route>
      </>}
    </Route>
  </Route>
)

export default function AppRouter() {
  return (
    <Suspense fallback={<div className="container-page py-10"><Skeleton className="h-40 w-full" /></div>}>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<Home />} />
          <Route path="p/:slug" element={<CmsPage />} />
          <Route path="explore" element={<ExplorePage />} />
          <Route path="map" element={<MapPage />} />
          <Route path="plan-trip" element={<BudgetPlanner />} />
          <Route path="plan-trip/book" element={<BookTrip />} />
          <Route path="blog" element={<BlogList />} />
          <Route path="blog/:slug" element={<BlogPost />} />
          <Route path="faq" element={<FaqPage />} />
          <Route path="testimonials" element={<TestimonialsPage />} />
          <Route path="emergency" element={<EmergencyPage />} />
          <Route path="budget-calculator" element={<BudgetPage />} />
          <Route path="regions/:slug" element={<RegionPage />} />
          <Route path="destinations/:slug" element={<DestinationPage />} />
          <Route path="places/:slug" element={<PlacePage />} />
          <Route path="culture" element={<CultureHome />} />
          <Route path="culture/:category" element={<CultureCategory />} />
          <Route path="culture/:category/:slug" element={<CultureArticle />} />
          <Route path="agencies" element={<AgencyList />} />
          <Route path="agencies/:slug" element={<AgencyDetail />} />
          <Route path="packages" element={<PackageList />} />
          <Route path="packages/:slug" element={<PackageDetail />} />
          <Route path="stay" element={<StayList />} />
          <Route path="stay/:slug" element={<StayDetail />} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route path="forgot-password" element={<ForgotPassword />} />
          <Route path="reset-password" element={<ResetPassword />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        {dash('/dashboard', ['tourist'], 'My Trips', 'Track your tour bookings, pay manually and see your Trip ID once confirmed.')}
        {dash('/agency', ['agency'], 'Agency', 'Set up your agency profile and documents, then create tour packages once you are verified.')}
        {dash('/hotel', ['hotel_owner'], 'My Property', 'Add your properties and rooms, then handle booking requests from guests.')}
        {dash('/admin', ADMIN, 'CMS Admin', 'Manage users and roles now; content, media and homepage tools arrive in the next phases.')}
      </Routes>
    </Suspense>
  )
}
