import React, { useEffect } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import { ToastProvider } from '@/context/ToastContext';
import { LocationProvider } from '@/context/LocationContext';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';

// Public Pages
import { HomePage } from '@/pages/HomePage';
import { ExplorePage } from '@/pages/ExplorePage';
import { MapExplorerPage } from '@/pages/MapExplorerPage';
import { DestinationDetailsPage } from '@/pages/DestinationDetailsPage';
import { DistrictsPage } from '@/pages/DistrictsPage';
import { CategoriesPage } from '@/pages/CategoriesPage';
import { TripPlannerPage } from '@/pages/TripPlannerPage';
import { RoadTripPage } from '@/pages/RoadTripPage';
import { SharedTripPage } from '@/pages/SharedTripPage';
import { CommunityPage } from '@/pages/CommunityPage';
import { StoryDetailsPage } from '@/pages/StoryDetailsPage';
import { ForgotPasswordPage, LoginPage, RegisterPage } from '@/pages/AuthPages';
import { AboutPage, ContactPage, HelpPage, PrivacyPage, TermsPage } from '@/pages/InfoPages';

// User Pages
import { UserDashboardPage } from '@/pages/user/UserDashboardPage';
import { SavedPlacesPage } from '@/pages/user/SavedPlacesPage';
import { ContributionsPage } from '@/pages/user/ContributionsPage';
import {
  AccountSettingsPage,
  MyProfilePage,
  MyReviewsPage,
  MyTripPlansPage,
  NotificationsPage,
} from '@/pages/user/UserSubPages';

// Admin Pages
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';
import { AdminDestinationsPage } from '@/pages/admin/AdminDestinationsPage';
import { AdminSubmissionsPage } from '@/pages/admin/AdminSubmissionsPage';
import {
  AdminAnalyticsPage,
  AdminCategoriesPage,
  AdminReviewsPage,
  AdminUsersPage,
} from '@/pages/admin/AdminManagementPages';

const ScrollToTop: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
};

const NotFoundPage: React.FC = () => (
  <div className="flex min-h-[70vh] flex-col items-center justify-center bg-[#F7F5ED] px-4 pt-24 pb-20 text-center">
    <p className="text-xs font-bold uppercase tracking-widest text-[#21865B]">Off the Trail</p>
    <h1 className="mt-2 font-display text-4xl font-extrabold text-[#123F32]">404 — Page Not Found</h1>
    <p className="mt-2 max-w-md text-sm text-[#75827A]">
      This trail marker doesn&apos;t exist. Head back to HotSpot to explore hidden natural escapes.
    </p>
    <Link
      to="/"
      className="mt-6 rounded-full bg-[#123F32] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#092C25]"
    >
      Return Home
    </Link>
  </div>
);

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <LocationProvider>
            <ScrollToTop />
            <div className="flex min-h-screen flex-col overflow-x-clip">
              <Navbar />
              <main className="flex-1">
                <Routes>
                  {/* Public Routes */}
                  <Route path="/" element={<HomePage />} />
                  <Route path="/explore" element={<ExplorePage />} />
                  <Route path="/map" element={<MapExplorerPage />} />
                  <Route path="/radar" element={<MapExplorerPage initialRadar />} />
                  <Route path="/destinations/:slug" element={<DestinationDetailsPage />} />
                  <Route path="/districts" element={<DistrictsPage />} />
                  <Route path="/categories" element={<CategoriesPage />} />
                  <Route path="/categories/:slug" element={<CategoriesPage />} />
                  <Route path="/planner" element={<TripPlannerPage />} />
                  <Route path="/trip-planner" element={<TripPlannerPage />} />
                  <Route path="/weekend-escapes" element={<TripPlannerPage initialWeekend />} />
                  <Route path="/road-trip" element={<RoadTripPage />} />
                  <Route path="/trips/shared/:shareToken" element={<SharedTripPage />} />
                  <Route path="/community" element={<CommunityPage />} />
                  <Route path="/community/:slug" element={<StoryDetailsPage />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/contact" element={<ContactPage />} />
                  <Route path="/help" element={<HelpPage />} />
                  <Route path="/privacy" element={<PrivacyPage />} />
                  <Route path="/terms" element={<TermsPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />

                  {/* Authenticated Explorer Routes */}
                  <Route
                    path="/dashboard"
                    element={
                      <ProtectedRoute>
                        <UserDashboardPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/profile"
                    element={
                      <ProtectedRoute>
                        <MyProfilePage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/saved"
                    element={
                      <ProtectedRoute>
                        <SavedPlacesPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/my-reviews"
                    element={
                      <ProtectedRoute>
                        <MyReviewsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/contributions"
                    element={
                      <ProtectedRoute>
                        <ContributionsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/suggest-spot"
                    element={
                      <ProtectedRoute>
                        <ContributionsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/my-trips"
                    element={
                      <ProtectedRoute>
                        <MyTripPlansPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/notifications"
                    element={
                      <ProtectedRoute>
                        <NotificationsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/settings"
                    element={
                      <ProtectedRoute>
                        <AccountSettingsPage />
                      </ProtectedRoute>
                    }
                  />

                  {/* Role-Protected Administrative Routes */}
                  <Route
                    path="/admin"
                    element={
                      <ProtectedRoute requireAdmin>
                        <AdminDashboardPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/destinations"
                    element={
                      <ProtectedRoute requireAdmin>
                        <AdminDestinationsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/submissions"
                    element={
                      <ProtectedRoute requireAdmin>
                        <AdminSubmissionsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/users"
                    element={
                      <ProtectedRoute requireAdmin>
                        <AdminUsersPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/reviews"
                    element={
                      <ProtectedRoute requireAdmin>
                        <AdminReviewsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/categories"
                    element={
                      <ProtectedRoute requireAdmin>
                        <AdminCategoriesPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/analytics"
                    element={
                      <ProtectedRoute requireAdmin>
                        <AdminAnalyticsPage />
                      </ProtectedRoute>
                    }
                  />

                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </main>
              <Footer />
            </div>
          </LocationProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
};

export default App;
