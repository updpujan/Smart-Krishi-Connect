import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { showErrorToast, showSuccessToast } from '@/lib/feedback';

const Login: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();

    try {
      await login(email, password);
      showSuccessToast('Login successful');
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      
      if (user.role === 'admin') {
        navigate('/admin/dashboard');
      } else {
        navigate('/');
      }
    } catch (err: any) {
      const serverMessage = err.response?.data?.message;
      const friendlyMessage = serverMessage && /login failed/i.test(serverMessage)
        ? serverMessage
        : `Login failed. ${serverMessage || 'Please check your email and password.'}`;
      showErrorToast(friendlyMessage);
    }
  };

  return (
    <div className="min-h-[calc(100vh-200px)] flex items-center justify-center p-8 bg-gray-50">
      <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-md">
        <h2 className="mb-6 text-[#2d5016] text-center text-2xl font-bold">Login</h2>
        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block mb-2 text-gray-700 font-medium">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
            />
          </div>
          <div className="mb-4">
            <label className="block mb-2 text-gray-700 font-medium">Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full px-3 py-2 pr-10 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute inset-y-0 right-2 flex items-center text-gray-500 hover:text-gray-700"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M3 3l18 18" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M10.58 10.58a2 2 0 002.83 2.83" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M9.88 5.09A9.94 9.94 0 0112 5c5 0 9.27 3.11 11 7-1.03 2.3-2.73 4.2-4.85 5.46" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M6.1 6.1C4.07 7.43 2.5 9.48 1 12c1.73 3.89 6 7 11 7 1.53 0 2.99-.29 4.32-.82" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ) : (
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" strokeLinecap="round" strokeLinejoin="round" />
                    <circle cx="12" cy="12" r="3" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </button>
            </div>
          </div>
          <div className="mb-4 text-right">
            <Link to="/forgot-password" className="text-sm text-[#2d5016] font-medium hover:underline">
              Forgot password?
            </Link>
          </div>
          <button type="submit" className="w-full px-3 py-2 bg-[#2d5016] text-white border-none rounded text-base font-medium cursor-pointer transition-colors hover:bg-[#4a7c2a] mt-4">Login</button>
        </form>
        <div className="mt-6 text-center">
          <p className="mb-2 text-gray-600">Don't have an account? <Link to="/register" className="text-[#2d5016] no-underline font-medium hover:underline">Register as User</Link></p>
          <p className="text-gray-600">Admin? <Link to="/admin/register" className="text-[#2d5016] no-underline font-medium hover:underline">Register as Admin</Link></p>
        </div>
      </div>
    </div>
  );
};

export default Login;
