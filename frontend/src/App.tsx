import React, { Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import Navbar from './components/Layout/Navbar';
import Footer from './components/Layout/Footer';

// Pages
const Home = React.lazy(() => import('./pages/Home'));
const WeatherDetail = React.lazy(() => import('./pages/Weather/WeatherDetail'));
const Login = React.lazy(() => import('./pages/Auth/Login'));
const Register = React.lazy(() => import('./pages/Auth/Register'));
const AdminRegister = React.lazy(() => import('./pages/Auth/AdminRegister'));
const ForgotPassword = React.lazy(() => import('./pages/Auth/ForgotPassword'));
const ResetPassword = React.lazy(() => import('./pages/Auth/ResetPassword'));
const VerifyEmail = React.lazy(() => import('./pages/Auth/VerifyEmail'));
const Marketplace = React.lazy(() => import('./pages/Marketplace/Marketplace'));
const CreateProduct = React.lazy(() => import('./pages/Marketplace/CreateProduct'));
const ProductDetail = React.lazy(() => import('./pages/Marketplace/ProductDetail'));
const ProductGroup = React.lazy(() => import('./pages/Marketplace/ProductGroup'));
const CartPage = React.lazy(() => import('./pages/Marketplace/CartPage'));
const CheckoutPage = React.lazy(() => import('./pages/Marketplace/CheckoutPage'));
const OrderHistoryPage = React.lazy(() => import('./pages/Buyer/OrderHistoryPage'));
const SellerOrdersPage = React.lazy(() => import('./pages/Seller/SellerOrdersPage'));
const Consultant = React.lazy(() => import('./pages/Consultant/Consultant'));
const ConsultantChats = React.lazy(() => import('./pages/Consultant/ConsultantChats'));
const ConsultantPurchaseHistory = React.lazy(() => import('./pages/Consultant/ConsultantPurchaseHistory'));
const UserMeetings = React.lazy(() => import('./pages/Consultant/UserMeetings'));
const UserPackages = React.lazy(() => import('./pages/Consultant/UserPackages'));
const Jobs = React.lazy(() => import('./pages/Jobs/Jobs'));
const CreateJob = React.lazy(() => import('./pages/Jobs/CreateJob'));
const JobDetail = React.lazy(() => import('./pages/Jobs/JobDetail'));
const JobApplications = React.lazy(() => import('./pages/Jobs/JobApplications'));
const Profile = React.lazy(() => import('./pages/Profile/Profile'));
const FarmDashboard = React.lazy(() => import('./pages/FarmDashboard/FarmDashboard'));
const FarmLayout = React.lazy(() => import('./components/Layout/FarmLayout'));
const FarmCrops = React.lazy(() => import('./pages/FarmDashboard/FarmCrops'));
const FarmSoil = React.lazy(() => import('./pages/FarmDashboard/FarmSoil'));
const FarmWeather = React.lazy(() => import('./pages/FarmDashboard/FarmWeather'));
const FarmCalendar = React.lazy(() => import('./pages/FarmDashboard/FarmCalendar'));
const FarmResources = React.lazy(() => import('./pages/FarmDashboard/FarmResources'));
const FarmAnalytics = React.lazy(() => import('./pages/FarmDashboard/FarmAnalytics'));
const AdminLayout = React.lazy(() => import('./components/Admin/AdminLayout'));
const AdminDashboardPage = React.lazy(() => import('./pages/Admin/AdminDashboardPage'));
const AdminReportsPage = React.lazy(() => import('./pages/Admin/AdminReportsPage'));
const AdminReportPage = React.lazy(() => import('./pages/Admin/AdminReportPage'));
const AdminRoleRequestsPage = React.lazy(() => import('./pages/Admin/AdminRoleRequestsPage'));
const AdminProductRequestsPage = React.lazy(() => import('./pages/Admin/AdminProductRequestsPage'));
const DocumentViewer = React.lazy(() => import('./pages/Admin/DocumentViewer'));
const ConsultationRequest = React.lazy(() => import('./pages/Consultant/ConsultationRequest'));
const CreatePackage = React.lazy(() => import('./pages/Consultant/CreatePackage'));
const PackageDetail = React.lazy(() => import('./pages/Consultant/PackageDetail'));
const ExpertDashboard = React.lazy(() => import('./pages/Consultant/ExpertDashboard'));
const ForumLayout = React.lazy(() => import('./components/Layout/ForumLayout'));
const ForumAllPosts = React.lazy(() => import('./pages/Forum/ForumAllPosts'));
const ForumMyPosts = React.lazy(() => import('./pages/Forum/ForumMyPosts'));
const ForumCreatePost = React.lazy(() => import('./pages/Forum/ForumCreatePost'));
const ForumPostDetail = React.lazy(() => import('./pages/Forum/ForumPostDetail'));
const VendorLayout = React.lazy(() => import('./components/Layout/VendorLayout'));
const BuyerLayout = React.lazy(() => import('./components/Layout/BuyerLayout'));
const VendorDashboard = React.lazy(() => import('./pages/Vendor/VendorDashboard'));
const VendorProducts = React.lazy(() => import('./pages/Vendor/VendorProducts'));
const VendorMarket = React.lazy(() => import('./pages/Vendor/VendorMarket'));
const VendorOrders = React.lazy(() => import('./pages/Vendor/VendorOrders'));
const VendorMessages = React.lazy(() => import('./pages/Vendor/VendorMessages'));
const VendorProductGroup = React.lazy(() => import('./pages/Vendor/VendorProductGroup'));
const VendorProductDetail = React.lazy(() => import('./pages/Vendor/VendorProductDetail'));
const VendorB2BMarket = React.lazy(() => import('./pages/Vendor/VendorB2BProducts'));
const VendorB2BProductGroup = React.lazy(() => import('./pages/Vendor/VendorB2BProductGroup'));
const VendorPaymentRequests = React.lazy(() => import('./pages/Vendor/VendorPaymentRequests'));
const ExpertLayout = React.lazy(() => import('./components/Layout/ExpertLayout'));
const ConsultantLayout = React.lazy(() => import('./components/Layout/ConsultantLayout'));
const ExpertPackages = React.lazy(() => import('./pages/Expert/ExpertPackages'));
const ExpertMyPackages = React.lazy(() => import('./pages/Expert/ExpertMyPackages'));
const ExpertMessages = React.lazy(() => import('./pages/Expert/ExpertMessages'));
const ExpertPackageDetail = React.lazy(() => import('./pages/Expert/ExpertPackageDetail'));
const ConsultantDashboard = React.lazy(() => import('./pages/Expert/ConsultantDashboard'));
const ExpertAvailabilityPage = React.lazy(() => import('./pages/Expert/ExpertAvailabilityPage'));
const ExpertMeetings = React.lazy(() => import('./pages/Expert/ExpertMeetings'));
const ExpertPaymentRequests = React.lazy(() => import('./pages/Expert/ExpertPaymentRequests'));
const JobLayout = React.lazy(() => import('./components/Layout/JobLayout'));
const JobDashboard = React.lazy(() => import('./pages/Jobs/JobDashboard'));
const JobPortal = React.lazy(() => import('./pages/Jobs/JobPortal'));
const MyJobs = React.lazy(() => import('./pages/Jobs/MyJobs'));
const PaymentCallback = React.lazy(() => import('./pages/Payment/PaymentCallback'));
const AdminPaymentsPage = React.lazy(() => import('./pages/Admin/AdminPaymentsPage'));
const AdminPaymentRequestsPage = React.lazy(() => import('./pages/Admin/AdminPaymentRequestsPage'));
const AdminMissedMeetingsPage = React.lazy(() => import('./pages/Admin/AdminMissedMeetingsPage'));
const NotFound = React.lazy(() => import('./pages/NotFound'));
import { AppFeedbackProvider } from './components/providers/AppFeedbackProvider';

const PrivateRoute: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return isAuthenticated ? children : <Navigate to="/login" />;
};

const AdminRoute: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { isAuthenticated, user, loading } = useAuth();

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" />;
  }

  if (user?.role !== 'admin') {
    return <Navigate to="/" />;
  }

  return children;
};

const AppContent: React.FC = () => {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center">Loading...</div>}>
      <Routes>
        {/* Admin routes with layout (no navbar/footer) */}
        <Route
          path="/admin/*"
          element={
            <AdminRoute>
              <AdminLayout />
            </AdminRoute>
          }
        >
          <Route index element={<AdminDashboardPage />} />
          <Route path="dashboard" element={<AdminDashboardPage />} />
          <Route path="support" element={<AdminReportsPage />} />
          <Route path="report" element={<AdminReportPage />} />
          <Route path="reports" element={<Navigate to="/admin/support" replace />} />
          <Route path="role-requests" element={<AdminRoleRequestsPage />} />
          <Route path="product-requests" element={<AdminProductRequestsPage />} />
          <Route path="payments" element={<AdminPaymentsPage />} />
          <Route path="missed-meetings" element={<AdminMissedMeetingsPage />} />
          <Route path="payment-requests" element={<AdminPaymentRequestsPage />} />
          <Route path="document/:documentPath" element={<DocumentViewer />} />
          <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
        </Route>

        <Route path="/admin/register" element={<AdminRegister />} />

        {/* Regular routes with navbar/footer */}
        <Route
          path="/*"
          element={
            <div className="min-h-screen flex flex-col">
              <Navbar />
              <main className="flex-1 min-h-[calc(100vh-200px)] min-w-0 overflow-x-clip">
                <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/weather" element={<WeatherDetail />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/verify-email" element={<VerifyEmail />} />
                <Route path="/payment/callback" element={<PaymentCallback />} />
                <Route path="/marketplace" element={<Marketplace />} />
                <Route
                  path="/marketplace/create"
                  element={
                    <PrivateRoute>
                      <CreateProduct />
                    </PrivateRoute>
                  }
                />
                <Route path="/marketplace/group/:productName" element={<ProductGroup />} />
                <Route path="/marketplace/:id" element={<ProductDetail />} />
                <Route
                  path="/cart"
                  element={
                    <PrivateRoute>
                      <CartPage />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/checkout"
                  element={
                    <PrivateRoute>
                      <CheckoutPage />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/orders/history"
                  element={
                    <PrivateRoute>
                      <OrderHistoryPage />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/seller/orders"
                  element={
                    <PrivateRoute>
                      <SellerOrdersPage />
                    </PrivateRoute>
                  }
                />
                <Route path="/consultant" element={<Consultant />} />
                <Route
                  path="/consultant/create-package"
                  element={
                    <PrivateRoute>
                      <CreatePackage />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/consultant/dashboard"
                  element={
                    <PrivateRoute>
                      <ExpertDashboard />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/consultant/request/:expertId"
                  element={
                    <PrivateRoute>
                      <ConsultationRequest />
                    </PrivateRoute>
                  }
                />

                {/* User-facing Consultant Layout Routes */}
                <Route
                  path="/consultant/hub/*"
                  element={
                    <PrivateRoute>
                      <ConsultantLayout />
                    </PrivateRoute>
                  }
                >
                  <Route index element={<Navigate to="packages" replace />} />
                  <Route path="packages" element={<UserPackages />} />
                  <Route path="package/:id" element={<PackageDetail />} />
                  <Route path="chats" element={<ConsultantChats />} />
                  <Route path="purchases" element={<ConsultantPurchaseHistory />} />
                  <Route path="my-meetings" element={<UserMeetings />} />
                </Route>
                <Route path="/jobs" element={<Jobs />} />
                <Route
                  path="/jobs/create"
                  element={
                    <PrivateRoute>
                      <CreateJob />
                    </PrivateRoute>
                  }
                />
                <Route path="/jobs/:id" element={<JobDetail />} />

                <Route
                  path="/jobs/:id/applications"
                  element={
                    <PrivateRoute>
                      <JobApplications />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/profile"
                  element={
                    <PrivateRoute>
                      <Profile />
                    </PrivateRoute>
                  }
                />
                {/* Farm Dashboard Routes */}
                <Route
                  path="/farm-dashboard/*"
                  element={
                    <PrivateRoute>
                      <FarmLayout />
                    </PrivateRoute>
                  }
                >
                  <Route index element={<FarmDashboard />} />
                  <Route path="details" element={<FarmResources />} />
                  <Route path="resources" element={<FarmResources />} />
                  <Route path="analytics" element={<FarmAnalytics />} />
                  <Route path="crops" element={<FarmCrops />} />
                  <Route path="soil" element={<FarmSoil />} />
                  <Route path="weather" element={<FarmWeather />} />
                  <Route path="calendar" element={<FarmCalendar />} />
                </Route>

                <Route
                  path="/messages"
                  element={
                    <PrivateRoute>
                      <VendorMessages />
                    </PrivateRoute>
                  }
                />

                {/* Buyer Routes with Sidebar Layout */}
                <Route
                  path="/buyer/*"
                  element={
                    <PrivateRoute>
                      <BuyerLayout />
                    </PrivateRoute>
                  }
                >
                  <Route index element={<Navigate to="marketplace" replace />} />
                  <Route path="marketplace" element={<Marketplace />} />
                  <Route path="marketplace/group/:productName" element={<ProductGroup />} />
                  <Route path="marketplace/:id" element={<ProductDetail />} />
                  <Route path="cart" element={<CartPage />} />
                  <Route path="checkout" element={<CheckoutPage />} />
                  <Route path="messages" element={<VendorMessages />} />
                  <Route path="purchase-history" element={<OrderHistoryPage />} />
                </Route>

                {/* Vendor Routes */}
                <Route
                  path="/vendor/*"
                  element={
                    <PrivateRoute>
                      <VendorLayout />
                    </PrivateRoute>
                  }
                >
                  <Route index element={<Navigate to="dashboard" replace />} />
                  <Route path="dashboard" element={<VendorDashboard />} />
                  <Route path="products" element={<VendorProducts />} />
                  <Route path="products/create" element={<CreateProduct />} />
                  <Route path="products/edit/:id" element={<CreateProduct />} />
                  <Route path="b2b-market" element={<VendorB2BMarket />} />
                  <Route path="b2b-market/group/:productName" element={<VendorB2BProductGroup />} />
                  <Route path="b2b-market/product/:id" element={<VendorProductDetail />} />
                  <Route path="market" element={<VendorMarket />} />
                  <Route path="market/group/:productName" element={<VendorProductGroup />} />
                  <Route path="market/product/:id" element={<VendorProductDetail />} />
                  <Route path="orders" element={<VendorOrders />} />
                  <Route path="messages" element={<VendorMessages />} />
                  <Route path="payment-requests" element={<VendorPaymentRequests />} />
                  <Route path="cart" element={<CartPage />} />
                  <Route path="checkout" element={<CheckoutPage />} />
                  <Route path="purchase-history" element={<OrderHistoryPage />} />
                </Route>

                {/* Job Portal Routes */}
                <Route
                  path="/job-portal/*"
                  element={
                    <PrivateRoute>
                      <JobLayout />
                    </PrivateRoute>
                  }
                >
                  <Route index element={<Navigate to="dashboard" replace />} />
                  <Route path="dashboard" element={<JobDashboard />} />
                  <Route path="jobs" element={<JobPortal />} />
                  <Route path="my-jobs" element={<MyJobs />} />
                  <Route path="job/:id" element={<JobDetail />} />
                  <Route path="job/:id/applications" element={<JobApplications />} />
                </Route>

                {/* Expert Routes */}
                <Route
                  path="/expert/*"
                  element={
                    <PrivateRoute>
                      <ExpertLayout />
                    </PrivateRoute>
                  }
                >
                  <Route index element={<Navigate to="dashboard" replace />} />
                  <Route path="dashboard" element={<ConsultantDashboard />} />
                  <Route path="packages" element={<ExpertPackages />} />
                  <Route path="my-packages" element={<ExpertMyPackages />} />
                  <Route path="messages" element={<ExpertMessages />} />
                  <Route path="availability" element={<ExpertAvailabilityPage />} />
                  <Route path="meetings" element={<ExpertMeetings />} />
                  <Route path="payment-requests" element={<ExpertPaymentRequests />} />
                  <Route path="package/:id" element={<ExpertPackageDetail />} />
                </Route>

                {/* Community Forum Routes */}
                <Route path="/community/*" element={<ForumLayout />}>
                  <Route index element={<Navigate to="all" replace />} />
                  <Route path="all" element={<ForumAllPosts />} />
                  <Route path="qa" element={<ForumAllPosts presetType="qa" />} />
                  <Route path="discussion" element={<ForumAllPosts presetType="discussion" />} />
                  <Route path="articles" element={<ForumAllPosts presetType="article" />} />
                  <Route path="my-posts" element={<ForumMyPosts />} />
                  <Route path="create" element={<ForumCreatePost />} />
                  <Route path="post/:id" element={<ForumPostDetail />} />
                </Route>

                {/* 404 catch-all */}
                <Route path="*" element={<NotFound />} />
                </Routes>
              </main>
              <Footer />
            </div>
          }
        />
      </Routes>
    </Suspense>
  );
};

const App: React.FC = () => {
  return (
    <Router>
      <AuthProvider>
        <SocketProvider>
          <AppFeedbackProvider>
            <AppContent />
          </AppFeedbackProvider>
        </SocketProvider>
      </AuthProvider>
    </Router>
  );
};

export default App;
