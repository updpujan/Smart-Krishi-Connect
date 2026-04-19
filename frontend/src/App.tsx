import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import Navbar from './components/Layout/Navbar';
import Footer from './components/Layout/Footer';

// Pages
import Home from './pages/Home';
import WeatherDetail from './pages/Weather/WeatherDetail';
import Login from './pages/Auth/Login';
import Register from './pages/Auth/Register';
import AdminRegister from './pages/Auth/AdminRegister';
import ForgotPassword from './pages/Auth/ForgotPassword';
import ResetPassword from './pages/Auth/ResetPassword';
import VerifyEmail from './pages/Auth/VerifyEmail';
import Marketplace from './pages/Marketplace/Marketplace';
import CreateProduct from './pages/Marketplace/CreateProduct';
import ProductDetail from './pages/Marketplace/ProductDetail';
import ProductGroup from './pages/Marketplace/ProductGroup';
import CartPage from './pages/Marketplace/CartPage';
import CheckoutPage from './pages/Marketplace/CheckoutPage';
import OrderHistoryPage from './pages/Buyer/OrderHistoryPage';
import SellerOrdersPage from './pages/Seller/SellerOrdersPage';
import Consultant from './pages/Consultant/Consultant';
import ConsultantChats from './pages/Consultant/ConsultantChats';
import ConsultantPurchaseHistory from './pages/Consultant/ConsultantPurchaseHistory';
import UserMeetings from './pages/Consultant/UserMeetings';
import UserPackages from './pages/Consultant/UserPackages';
import Jobs from './pages/Jobs/Jobs';
import CreateJob from './pages/Jobs/CreateJob';
import JobDetail from './pages/Jobs/JobDetail';
import JobApplications from './pages/Jobs/JobApplications';
import Profile from './pages/Profile/Profile';
import FarmDashboard from './pages/FarmDashboard/FarmDashboard';
import FarmLayout from './components/Layout/FarmLayout';
import FarmCrops from './pages/FarmDashboard/FarmCrops';
import FarmSoil from './pages/FarmDashboard/FarmSoil';
import FarmWeather from './pages/FarmDashboard/FarmWeather';
import FarmCalendar from './pages/FarmDashboard/FarmCalendar';
import FarmResources from './pages/FarmDashboard/FarmResources';
import FarmAnalytics from './pages/FarmDashboard/FarmAnalytics';
import AdminLayout from './components/Admin/AdminLayout';
import AdminDashboardPage from './pages/Admin/AdminDashboardPage';
import AdminReportsPage from './pages/Admin/AdminReportsPage';
import AdminReportPage from './pages/Admin/AdminReportPage';
import AdminRoleRequestsPage from './pages/Admin/AdminRoleRequestsPage';
import AdminProductRequestsPage from './pages/Admin/AdminProductRequestsPage';
import DocumentViewer from './pages/Admin/DocumentViewer';
import ConsultationRequest from './pages/Consultant/ConsultationRequest';
import CreatePackage from './pages/Consultant/CreatePackage';
import PackageDetail from './pages/Consultant/PackageDetail';
import ExpertDashboard from './pages/Consultant/ExpertDashboard';
import ForumLayout from './components/Layout/ForumLayout';
import ForumAllPosts from './pages/Forum/ForumAllPosts';
import ForumMyPosts from './pages/Forum/ForumMyPosts';
import ForumCreatePost from './pages/Forum/ForumCreatePost';
import ForumPostDetail from './pages/Forum/ForumPostDetail';
import VendorLayout from './components/Layout/VendorLayout';
import BuyerLayout from './components/Layout/BuyerLayout';
import VendorDashboard from './pages/Vendor/VendorDashboard';
import VendorProducts from './pages/Vendor/VendorProducts';
import VendorMarket from './pages/Vendor/VendorMarket';
import VendorOrders from './pages/Vendor/VendorOrders';
import VendorMessages from './pages/Vendor/VendorMessages';
import VendorProductGroup from './pages/Vendor/VendorProductGroup';
import VendorProductDetail from './pages/Vendor/VendorProductDetail';
import VendorB2BMarket from './pages/Vendor/VendorB2BProducts';
import VendorB2BProductGroup from './pages/Vendor/VendorB2BProductGroup';
import VendorPaymentRequests from './pages/Vendor/VendorPaymentRequests';
import ExpertLayout from './components/Layout/ExpertLayout';
import ConsultantLayout from './components/Layout/ConsultantLayout';
import ExpertPackages from './pages/Expert/ExpertPackages';
import ExpertMyPackages from './pages/Expert/ExpertMyPackages';
import ExpertMessages from './pages/Expert/ExpertMessages';
import ExpertPackageDetail from './pages/Expert/ExpertPackageDetail';
import ConsultantDashboard from './pages/Expert/ConsultantDashboard';
import ExpertAvailabilityPage from './pages/Expert/ExpertAvailabilityPage';
import ExpertMeetings from './pages/Expert/ExpertMeetings';
import ExpertPaymentRequests from './pages/Expert/ExpertPaymentRequests';
import JobLayout from './components/Layout/JobLayout';
import JobDashboard from './pages/Jobs/JobDashboard';
import JobPortal from './pages/Jobs/JobPortal';
import MyJobs from './pages/Jobs/MyJobs';
import PaymentCallback from './pages/Payment/PaymentCallback';
import AdminPaymentsPage from './pages/Admin/AdminPaymentsPage';
import AdminPaymentRequestsPage from './pages/Admin/AdminPaymentRequestsPage';
import AdminMissedMeetingsPage from './pages/Admin/AdminMissedMeetingsPage';
import NotFound from './pages/NotFound';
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
                <Route path="/admin/register" element={<AdminRegister />} />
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
