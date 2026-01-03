import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// Mock weather data (will be replaced with API later)
const getMockWeatherData = () => {
  const conditions = ['Sunny', 'Cloudy', 'Partly Cloudy', 'Rainy', 'Windy'];
  const randomCondition = conditions[Math.floor(Math.random() * conditions.length)];
  
  return {
    temperature: Math.floor(Math.random() * 15) + 20, // 20-35°C
    humidity: Math.floor(Math.random() * 30) + 50, // 50-80%
    condition: randomCondition,
    location: 'Kathmandu, Nepal',
    windSpeed: Math.floor(Math.random() * 10) + 5, // 5-15 km/h
    feelsLike: Math.floor(Math.random() * 15) + 20,
  };
};

const Home: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const [weather] = useState(getMockWeatherData());

  const getWeatherIcon = (condition: string) => {
    switch (condition.toLowerCase()) {
      case 'sunny':
        return '☀️';
      case 'cloudy':
        return '☁️';
      case 'partly cloudy':
        return '⛅';
      case 'rainy':
        return '🌧️';
      case 'windy':
        return '💨';
      default:
        return '🌤️';
    }
  };

  return (
    <div className="min-h-[calc(100vh-200px)]">
      {/* Weather Section */}
      <section className="bg-gradient-to-r from-blue-500 to-blue-600 text-white py-8 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="flex items-center gap-6">
              <div className="text-6xl">{getWeatherIcon(weather.condition)}</div>
              <div>
                <h2 className="text-2xl font-bold mb-1">{weather.location}</h2>
                <p className="text-lg opacity-90">{weather.condition}</p>
              </div>
            </div>
            
            <div className="flex gap-8 items-center">
              <div className="text-center">
                <div className="text-4xl font-bold">{weather.temperature}°C</div>
                <p className="text-sm opacity-80">Temperature</p>
              </div>
              <div className="text-center">
                <div className="text-4xl font-bold">{weather.humidity}%</div>
                <p className="text-sm opacity-80">Humidity</p>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold">{weather.windSpeed} km/h</div>
                <p className="text-sm opacity-80">Wind Speed</p>
              </div>
            </div>

            <Link
              to="/weather"
              className="bg-white/20 hover:bg-white/30 text-white px-6 py-3 rounded-lg font-medium transition-colors border border-white/30"
            >
              View Details →
            </Link>
          </div>
        </div>
      </section>

      {/* Hero Section */}
      <section className="bg-gradient-to-br from-[#2d5016] to-[#4a7c2a] text-white py-16 px-8 text-center">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-5xl mb-4 font-bold">Welcome to SmartAgriConnect</h1>
          <p className="text-xl mb-8 opacity-90">Connecting farmers, organizations, and experts for a better agricultural future</p>
          {!isAuthenticated && (
            <div className="flex gap-4 justify-center flex-col sm:flex-row">
              <Link to="/register" className="bg-white text-[#2d5016] px-8 py-3 rounded no-underline font-medium transition-all hover:bg-gray-100">
                Get Started
              </Link>
              <Link to="/login" className="bg-transparent text-white border-2 border-white px-8 py-3 rounded no-underline font-medium transition-all hover:bg-white/10">
                Login
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Features Section */}
      <section className="py-16 px-8 bg-gray-50">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-center mb-12 text-[#2d5016] text-4xl font-bold">Our Features</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            <Link to="/marketplace" className="bg-white p-8 rounded-lg shadow-md transition-transform hover:-translate-y-1 hover:shadow-lg no-underline text-inherit">
              <div className="text-4xl mb-4">🛒</div>
              <h3 className="text-[#2d5016] mb-4 text-xl font-semibold">Marketplace</h3>
              <p className="text-gray-600 leading-relaxed">Buy and sell agricultural products, equipment, and machinery. B2B, B2C, and rental options available.</p>
            </Link>
            
            <Link to="/consultant" className="bg-white p-8 rounded-lg shadow-md transition-transform hover:-translate-y-1 hover:shadow-lg no-underline text-inherit">
              <div className="text-4xl mb-4">👨‍🌾</div>
              <h3 className="text-[#2d5016] mb-4 text-xl font-semibold">Expert Consultation</h3>
              <p className="text-gray-600 leading-relaxed">Connect with agricultural experts for advice and guidance on farming practices.</p>
            </Link>
            
            <Link to="/jobs" className="bg-white p-8 rounded-lg shadow-md transition-transform hover:-translate-y-1 hover:shadow-lg no-underline text-inherit">
              <div className="text-4xl mb-4">💼</div>
              <h3 className="text-[#2d5016] mb-4 text-xl font-semibold">Job Portal</h3>
              <p className="text-gray-600 leading-relaxed">Find job opportunities in agriculture or post jobs for your farm or organization.</p>
            </Link>
            
            <Link to="/farm-dashboard" className="bg-white p-8 rounded-lg shadow-md transition-transform hover:-translate-y-1 hover:shadow-lg no-underline text-inherit">
              <div className="text-4xl mb-4">📊</div>
              <h3 className="text-[#2d5016] mb-4 text-xl font-semibold">Farm Dashboard</h3>
              <p className="text-gray-600 leading-relaxed">Manage your farm records and track your agricultural activities.</p>
            </Link>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-16 px-8">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-center mb-12 text-[#2d5016] text-4xl font-bold">Platform Statistics</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div className="bg-white p-6 rounded-lg shadow-md text-center">
              <div className="text-3xl font-bold text-[#2d5016] mb-2">500+</div>
              <p className="text-gray-600">Active Users</p>
            </div>
            <div className="bg-white p-6 rounded-lg shadow-md text-center">
              <div className="text-3xl font-bold text-[#2d5016] mb-2">200+</div>
              <p className="text-gray-600">Products Listed</p>
            </div>
            <div className="bg-white p-6 rounded-lg shadow-md text-center">
              <div className="text-3xl font-bold text-[#2d5016] mb-2">150+</div>
              <p className="text-gray-600">Job Postings</p>
            </div>
            <div className="bg-white p-6 rounded-lg shadow-md text-center">
              <div className="text-3xl font-bold text-[#2d5016] mb-2">50+</div>
              <p className="text-gray-600">Expert Consultants</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Home;
