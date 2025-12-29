import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const Home: React.FC = () => {
  const { isAuthenticated } = useAuth();

  return (
    <div>Home page</div>
    /**
    <div className="min-h-[calc(100vh-200px)]">
      <section className="bg-gradient-to-br from-[#2d5016] to-[#4a7c2a] text-white py-16 px-8 text-center">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-5xl mb-4">Welcome to SmartAgriConnect</h1>
          <p className="text-xl mb-8 opacity-90">Connecting farmers, organizations, and experts for a better agricultural future</p>
          {!isAuthenticated && (
            <div className="flex gap-4 justify-center flex-col sm:flex-row">
              <Link to="/register" className="bg-white text-[#2d5016] px-8 py-3 rounded no-underline font-medium transition-all hover:bg-gray-100">Get Started</Link>
              <Link to="/login" className="bg-transparent text-white border-2 border-white px-8 py-3 rounded no-underline font-medium transition-all hover:bg-white/10">Login</Link>
            </div>
          )}
        </div>
      </section>

      <section className="py-16 px-8">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-center mb-12 text-[#2d5016] text-4xl font-bold">Our Features</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="bg-white p-8 rounded-lg shadow-md transition-transform hover:-translate-y-1">
              <h3 className="text-[#2d5016] mb-4 text-xl font-semibold">Marketplace</h3>
              <p className="text-gray-600 leading-relaxed">Buy and sell agricultural products, equipment, and machinery. B2B, B2C, and rental options available.</p>
            </div>
            <div className="bg-white p-8 rounded-lg shadow-md transition-transform hover:-translate-y-1">
              <h3 className="text-[#2d5016] mb-4 text-xl font-semibold">Expert Consultation</h3>
              <p className="text-gray-600 leading-relaxed">Connect with agricultural experts for advice and guidance on farming practices.</p>
            </div>
            <div className="bg-white p-8 rounded-lg shadow-md transition-transform hover:-translate-y-1">
              <h3 className="text-[#2d5016] mb-4 text-xl font-semibold">Job Portal</h3>
              <p className="text-gray-600 leading-relaxed">Find job opportunities in agriculture or post jobs for your farm or organization.</p>
            </div>
            <div className="bg-white p-8 rounded-lg shadow-md transition-transform hover:-translate-y-1">
              <h3 className="text-[#2d5016] mb-4 text-xl font-semibold">Farm Dashboard</h3>
              <p className="text-gray-600 leading-relaxed">Manage your farm records and track your agricultural activities.</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  */);
};

export default Home;

