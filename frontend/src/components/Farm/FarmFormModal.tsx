import React from 'react';

interface FarmFormModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidthClassName?: string;
}

const FarmFormModal: React.FC<FarmFormModalProps> = ({
  open,
  title,
  onClose,
  children,
  maxWidthClassName = 'max-w-4xl',
}) => {
  if (!open) return null;

  return (
    <div className="app-overlay z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className={`app-modal-panel max-h-[90vh] w-full overflow-y-auto p-6 ${maxWidthClassName}`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 className="text-lg font-bold text-[#2d5016]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-gray-400 transition-colors hover:bg-white/70 hover:text-gray-700"
            aria-label="Close modal"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

export default FarmFormModal;
