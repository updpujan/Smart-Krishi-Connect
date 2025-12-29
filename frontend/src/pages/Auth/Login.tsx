import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import Message from '../../components/Message';

const Login: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [showMessage, setShowMessage] = useState(false);
  const [message, setMessage] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    try {
      await login(email, password);
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      
      if (user.role === 'admin') {
        navigate('/admin/dashboard');
      } else {
        navigate('/');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Login failed. Please try again.');
    }
  };

  return (
    <div className="min-h-[calc(100vh-200px)] flex items-center justify-center p-8 bg-gray-50">
      {showMessage && (
        <Message
          message={message}
          type="success"
          onClose={() => {
            setShowMessage(false);
            navigate('/login');
          }}
        />
      )}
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
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
            />
          </div>
          {error && <div className="text-red-500 mt-2 text-sm">{error}</div>}
          <button type="submit" className="w-full px-3 py-2 bg-[#2d5016] text-white border-none rounded text-base font-medium cursor-pointer transition-colors hover:bg-[#4a7c2a] mt-4">Login</button>
        </form>
        <div className="mt-6 text-center">
          <p className="mb-2 text-gray-600">Don't have an account? <a href="/register" className="text-[#2d5016] no-underline font-medium hover:underline">Register as User</a></p>
          <p className="text-gray-600">Admin? <a href="/admin/register" className="text-[#2d5016] no-underline font-medium hover:underline">Register as Admin</a></p>
        </div>
      </div>
    </div>
  );
};

export default Login;

