import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../../utils/api';

const ResetPassword: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = useMemo(() => searchParams.get('token') || '', [searchParams]);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');

    if (!token) {
      setError('This password reset link is missing its token.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setSubmitting(true);

    try {
      const response = await api.post('/auth/reset-password', { token, password });
      setMessage(response.data.message || 'Password updated successfully. Redirecting to login...');
      setTimeout(() => navigate('/login'), 2000);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Unable to reset password. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-200px)] flex items-center justify-center p-8 bg-gray-50">
      <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-md">
        <h2 className="mb-3 text-[#2d5016] text-center text-2xl font-bold">Reset Password</h2>
        <p className="text-sm text-gray-600 text-center mb-6">
          Choose a new password for your account.
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label className="block mb-2 text-gray-700 font-medium">New Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
            />
          </div>

          <div>
            <label className="block mb-2 text-gray-700 font-medium">Confirm New Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              minLength={6}
              className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
            />
          </div>

          {message && <div className="text-green-700 bg-green-50 border border-green-200 rounded px-3 py-2 text-sm">{message}</div>}
          {error && <div className="text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2 text-sm">{error}</div>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full px-3 py-2 bg-[#2d5016] text-white border-none rounded text-base font-medium cursor-pointer transition-colors hover:bg-[#4a7c2a] disabled:opacity-70 disabled:cursor-not-allowed"
          >
            {submitting ? 'Updating...' : 'Update Password'}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-gray-600">
          Back to{' '}
          <Link to="/login" className="text-[#2d5016] font-medium hover:underline">
            login
          </Link>
        </div>
      </div>
    </div>
  );
};

export default ResetPassword;
