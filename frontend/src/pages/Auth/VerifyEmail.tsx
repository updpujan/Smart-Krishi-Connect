import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../../utils/api';
import { showErrorToast, showSuccessToast } from '@/lib/feedback';

interface VerificationResult {
  successMessage: string;
  errorMessage: string;
}

const verificationRequests = new Map<string, Promise<VerificationResult>>();

const VerifyEmail: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = useMemo(() => searchParams.get('token') || '', [searchParams]);
  const [loading, setLoading] = useState(true);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const lastToastKeyRef = useRef('');

  useEffect(() => {
    let isMounted = true;

    const verify = async () => {
      if (!token) {
        if (isMounted) {
          setSuccessMessage('');
          setErrorMessage('This verification link is missing its token.');
          setLoading(false);
        }
        return;
      }

      try {
        let request = verificationRequests.get(token);

        if (!request) {
          request = api
            .get('/auth/verify-email', {
              params: { token },
            })
            .then((response) => ({
              successMessage: response.data.message || 'Email verified successfully. You can now log in.',
              errorMessage: '',
            }))
            .catch((err: any) => ({
              successMessage: '',
              errorMessage: err.response?.data?.message || 'Unable to verify this email link.',
            }))
            .finally(() => {
              verificationRequests.delete(token);
            });

          verificationRequests.set(token, request);
        }

        const result = await request;

        if (isMounted) {
          setSuccessMessage(result.successMessage);
          setErrorMessage(result.errorMessage);
          setLoading(false);
        }
      } catch {
        if (isMounted) {
          setSuccessMessage('');
          setErrorMessage('Unable to verify this email link.');
          setLoading(false);
        }
      }
    };

    void verify();

    return () => {
      isMounted = false;
    };
  }, [token]);

  useEffect(() => {
    if (loading) {
      return;
    }

    const nextMessage = successMessage || errorMessage;
    if (!nextMessage) {
      return;
    }

    const toastKey = `${token}:${nextMessage}`;
    if (lastToastKeyRef.current === toastKey) {
      return;
    }

    lastToastKeyRef.current = toastKey;

    if (successMessage) {
      showSuccessToast(successMessage);
      return;
    }

    showErrorToast(errorMessage);
  }, [errorMessage, loading, successMessage, token]);

  return (
    <div className="min-h-[calc(100vh-200px)] flex items-center justify-center p-8 bg-gray-50">
      <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-md text-center">
        <h2 className="mb-3 text-[#2d5016] text-2xl font-bold">Verify Email</h2>

        {loading && <p className="text-gray-600">Verifying your email link...</p>}

        {!loading && successMessage && (
          <div className="text-green-700 bg-green-50 border border-green-200 rounded px-4 py-3 text-sm mb-6">
            {successMessage}
          </div>
        )}

        {!loading && errorMessage && (
          <div className="text-red-600 bg-red-50 border border-red-200 rounded px-4 py-3 text-sm mb-6">
            {errorMessage}
          </div>
        )}

        {!loading && (
          <Link
            to="/login"
            className="inline-flex items-center justify-center px-4 py-2 bg-[#2d5016] text-white rounded font-medium hover:bg-[#4a7c2a] transition-colors"
          >
            Go to Login
          </Link>
        )}
      </div>
    </div>
  );
};

export default VerifyEmail;
