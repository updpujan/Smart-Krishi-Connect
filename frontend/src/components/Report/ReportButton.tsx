import React, { useState } from 'react';
import ReportModal from './ReportModal';

interface ReportButtonProps {
  referenceType?: 'job' | 'product' | 'comment' | 'chat' | 'post' | 'user' | 'other';
  referenceId?: string;
  reportedUser?: string;
  variant?: 'button' | 'link' | 'icon';
  className?: string;
}

const ReportButton: React.FC<ReportButtonProps> = ({
  referenceType,
  referenceId,
  reportedUser,
  variant = 'link',
  className = '',
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsModalOpen(true);
  };

  if (variant === 'button') {
    return (
      <>
        <button
          onClick={handleClick}
          className={`text-red-600 hover:text-red-700 px-3 py-1 rounded border border-red-300 hover:bg-red-50 text-sm font-medium ${className}`}
        >
          🚩 Report
        </button>
        <ReportModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          referenceType={referenceType}
          referenceId={referenceId}
          reportedUser={reportedUser}
        />
      </>
    );
  }

  if (variant === 'icon') {
    return (
      <>
        <button
          onClick={handleClick}
          className={`text-gray-500 hover:text-red-600 transition-colors ${className}`}
          title="Report"
        >
          🚩
        </button>
        <ReportModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          referenceType={referenceType}
          referenceId={referenceId}
          reportedUser={reportedUser}
        />
      </>
    );
  }

  // Default: link variant
  return (
    <>
      <button
        onClick={handleClick}
        className={`text-red-600 hover:text-red-700 hover:underline text-sm ${className}`}
      >
        🚩 Report
      </button>
      <ReportModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        referenceType={referenceType}
        referenceId={referenceId}
        reportedUser={reportedUser}
      />
    </>
  );
};

export default ReportButton;

