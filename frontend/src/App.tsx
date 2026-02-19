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
import Marketplace from './pages/Marketplace/Marketplace';
import CreateProduct from './pages/Marketplace/CreateProduct';
import ProductDetail from './pages/Marketplace/ProductDetail';
import ProductGroup from './pages/Marketplace/ProductGroup';
import CartPage from './pages/Marketplace/CartPage';
import CheckoutPage from './pages/Marketplace/CheckoutPage';
import OrderHistoryPage from './pages/Buyer/OrderHistoryPage';
import SellerOrdersPage from './pages/Seller/SellerOrdersPage';
import Consultant from './pages/Consultant/Consultant';
import Jobs from './pages/Jobs/Jobs';
import CreateJob from './pages/Jobs/CreateJob';
import JobDetail from './pages/Jobs/JobDetail';
import JobApplications from './pages/Jobs/JobApplications';
import Profile from './pages/Profile/Profile';
import FarmDashboard from './pages/FarmDashboard/FarmDashboard';
import AdminLayout from './components/Admin/AdminLayout';
import AdminDashboardPage from './pages/Admin/AdminDashboardPage';
import AdminReportsPage from './pages/Admin/AdminReportsPage';
import AdminRoleRequestsPage from './pages/Admin/AdminRoleRequestsPage';
import AdminProductRequestsPage from './pages/Admin/AdminProductRequestsPage';
import AdminSystemPage from './pages/Admin/AdminSystemPage';
import DocumentViewer from './pages/Admin/DocumentViewer';
import AdminUsersPage from './pages/Admin/AdminUsersPage';
import AdminProductsManagePage from './pages/Admin/AdminProductsPage';
import AdminJobsPage from './pages/Admin/AdminJobsPage';
import AdminForumPage from './pages/Admin/AdminForumPage';
import AdminConsultantsPage from './pages/Admin/AdminConsultantsPage';
import AdminOrdersPage from './pages/Admin/AdminOrdersPage';
import ConsultationRequest from './pages/Consultant/ConsultationRequest';
import CreatePackage from './pages/Consultant/CreatePackage';
import PackageDetail from './pages/Consultant/PackageDetail';
import ExpertDashboard from './pages/Consultant/ExpertDashboard';
import Forum from './pages/Forum/Forum';
import VendorLayout from './components/Layout/VendorLayout';
import VendorDashboard from './pages/Vendor/VendorDashboard';
import VendorProducts from './pages/Vendor/VendorProducts';
import VendorMarket from './pages/Vendor/VendorMarket';
import VendorOrders from './pages/Vendor/VendorOrders';
import VendorMessages from './pages/Vendor/VendorMessages';
import VendorProductGroup from './pages/Vendor/VendorProductGroup';
import VendorProductDetail from './pages/Vendor/VendorProductDetail';
import VendorB2BMarket from './pages/Vendor/VendorB2BProducts';
import VendorB2BProductGroup from './pages/Vendor/VendorB2BProductGroup';
import VendorRentalMarket from './pages/Vendor/VendorRentals';
import VendorRentalProductGroup from './pages/Vendor/VendorRentalProductGroup';
import ExpertLayout from './components/Layout/ExpertLayout';
import ExpertPackages from './pages/Expert/ExpertPackages';
import ExpertMyPackages from './pages/Expert/ExpertMyPackages';
import ExpertMessages from './pages/Expert/ExpertMessages';
import ExpertPackageDetail from './pages/Expert/ExpertPackageDetail';
import ConsultantDashboard from './pages/Expert/ConsultantDashboard';
import ExpertAvailabilityPage from './pages/Expert/ExpertAvailabilityPage';
import JobLayout from './components/Layout/JobLayout';
import JobDashboard from './pages/Jobs/JobDashboard';
import JobPortal from './pages/Jobs/JobPortal';
import MyJobs from './pages/Jobs/MyJobs';
import PaymentCallback from './pages/Payment/PaymentCallback';
import AdminPaymentsPage from './pages/Admin/AdminPaymentsPage';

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
        <Route path="reports" element={<AdminReportsPage />} />
        <Route path="role-requests" element={<AdminRoleRequestsPage />} />
        <Route path="product-requests" element={<AdminProductRequestsPage />} />
        <Route path="system" element={<AdminSystemPage />} />
        <Route path="payments" element={<AdminPaymentsPage />} />
        <Route path="users" element={<AdminUsersPage />} />
        <Route path="products-manage" element={<AdminProductsManagePage />} />
        <Route path="jobs-manage" element={<AdminJobsPage />} />
        <Route path="forum-manage" element={<AdminForumPage />} />
        <Route path="consultants-manage" element={<AdminConsultantsPage />} />
        <Route path="orders-manage" element={<AdminOrdersPage />} />
        <Route path="document/:documentPath" element={<DocumentViewer />} />
      </Route>



      {/* Regular routes with navbar/footer */}
      <Route
        path="/*"
        element={
          <div className="min-h-screen flex flex-col">
            <Navbar />
            <main className="flex-1 min-h-[calc(100vh-200px)]">
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/weather" element={<WeatherDetail />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/admin/register" element={<AdminRegister />} />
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
                <Route path="/consultant/package/:id" element={<PackageDetail />} />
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
                <Route path="/forum" element={<Forum />} />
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
                <Route
                  path="/farm-dashboard"
                  element={
                    <PrivateRoute>
                      <FarmDashboard />
                    </PrivateRoute>
                  }
                />

                <Route
                  path="/messages"
                  element={
                    <PrivateRoute>
                      <VendorMessages />
                    </PrivateRoute>
                  }
                />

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
                  <Route path="b2b-market" element={<VendorB2BMarket />} />
                  <Route path="b2b-market/group/:productName" element={<VendorB2BProductGroup />} />
                  <Route path="b2b-market/product/:id" element={<VendorProductDetail />} />
                  <Route path="rental-market" element={<VendorRentalMarket />} />
                  <Route path="rental-market/group/:productName" element={<VendorRentalProductGroup />} />
                  <Route path="rental-market/product/:id" element={<VendorProductDetail />} />
                  <Route path="market" element={<VendorMarket />} />
                  <Route path="market/group/:productName" element={<VendorProductGroup />} />
                  <Route path="market/product/:id" element={<VendorProductDetail />} />
                  <Route path="orders" element={<VendorOrders />} />
                  <Route path="messages" element={<VendorMessages />} />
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
                  <Route path="package/:id" element={<ExpertPackageDetail />} />
                </Route>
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
          <AppContent />
        </SocketProvider>
      </AuthProvider>
    </Router>
  );
};

export default App;

