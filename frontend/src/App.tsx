import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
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
import AdminSystemPage from './pages/Admin/AdminSystemPage';
import DocumentViewer from './pages/Admin/DocumentViewer';
import ConsultationRequest from './pages/Consultant/ConsultationRequest';
import CreatePackage from './pages/Consultant/CreatePackage';
import PackageDetail from './pages/Consultant/PackageDetail';
import ExpertDashboard from './pages/Consultant/ExpertDashboard';
import Forum from './pages/Forum/Forum';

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
        <Route path="system" element={<AdminSystemPage />} />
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
                <Route path="/marketplace" element={<Marketplace />} />
                <Route
                  path="/marketplace/create"
                  element={
                    <PrivateRoute>
                      <CreateProduct />
                    </PrivateRoute>
                  }
                />
                <Route path="/marketplace/:id" element={<ProductDetail />} />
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
        <AppContent />
      </AuthProvider>
    </Router>
  );
};

export default App;

