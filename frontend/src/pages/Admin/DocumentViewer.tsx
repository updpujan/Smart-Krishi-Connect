import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const DocumentViewer: React.FC = () => {
  const { documentPath } = useParams<{ documentPath: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user?.role !== 'admin') {
      navigate('/admin/dashboard');
      return;
    }
    setLoading(false);
  }, [user, navigate]);

  if (loading) {
    return <div className="text-center py-16 text-gray-600">Loading...</div>;
  }

  if (user?.role !== 'admin') {
    return null;
  }

  const decodedPath = documentPath ? decodeURIComponent(documentPath) : '';
  // Use the path as stored in database (should include 'uploads/' prefix)
  const documentUrl = `http://localhost:5000/${decodedPath}`;
  const isPdf = decodedPath.toLowerCase().endsWith('.pdf');
  const isImage = /\.(jpg|jpeg|png|gif|webp)$/i.test(decodedPath);

  return (
    <div className="page-shell-wide">
      <div className="mb-6">
        <button
          onClick={() => navigate('/admin/dashboard')}
          className="text-[#2d5016] hover:underline mb-4 inline-block"
        >
          ← Back to Admin Dashboard
        </button>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6 lg:p-8">
        <h2 className="mb-6 text-xl font-semibold text-[#2d5016] sm:text-2xl">Document Viewer</h2>
        
        {error && (
          <div className="bg-red-50 border border-red-200 rounded p-4 mb-4">
            <p className="text-red-800">{error}</p>
          </div>
        )}

        <div className="border border-gray-300 rounded-lg overflow-hidden">
          {isPdf ? (
            <iframe
              src={documentUrl}
              className="h-[65vh] min-h-[420px] w-full sm:h-[calc(100vh-320px)] sm:min-h-[600px]"
              title="PDF Document Viewer"
              onError={() => setError('Failed to load PDF document')}
            />
          ) : isImage ? (
            <div className="flex justify-center items-center bg-gray-100 p-4">
              <img
                src={documentUrl}
                alt="Document"
                className="max-w-full max-h-[calc(100vh-300px)] object-contain"
                onError={() => setError('Failed to load image')}
              />
            </div>
          ) : (
            <div className="p-6 text-center sm:p-8">
              <p className="text-gray-600 mb-4">This document type cannot be previewed in the browser.</p>
              <a
                href={documentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#2d5016] hover:underline font-medium"
              >
                Download Document
              </a>
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-col gap-3 text-sm text-gray-600 sm:flex-row sm:items-center sm:justify-between">
          <p className="break-all">Document: {decodedPath.split('/').pop()}</p>
          <a
            href={documentUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#2d5016] hover:underline font-medium"
          >
            Open in New Tab
          </a>
        </div>
      </div>
    </div>
  );
};

export default DocumentViewer;
