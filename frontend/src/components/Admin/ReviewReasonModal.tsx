import React from 'react';

interface ReviewReasonModalProps {
  open: boolean;
  title: string;
  description: string;
  value: string;
  confirmLabel: string;
  confirmTone?: 'danger' | 'success';
  submitting?: boolean;
  onChange: (value: string) => void;
  onClose: () => void;
  onConfirm: () => void;
}

const confirmToneClasses: Record<NonNullable<ReviewReasonModalProps['confirmTone']>, string> = {
  danger: 'bg-red-600 hover:bg-red-700',
  success: 'bg-[#2d5016] hover:bg-[#1e3a0f]',
};

const ReviewReasonModal: React.FC<ReviewReasonModalProps> = ({
  open,
  title,
  description,
  value,
  confirmLabel,
  confirmTone = 'danger',
  submitting = false,
  onChange,
  onClose,
  onConfirm,
}) => {
  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/70 p-3 sm:p-4"
      onClick={onClose}
    >
      <div className="flex min-h-full items-center justify-center">
        <div
          className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="border-b border-gray-200 px-4 py-4 sm:px-6 sm:py-5">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1.5">
                <h3 className="text-lg font-semibold text-gray-900 sm:text-xl">{title}</h3>
                <p className="text-sm leading-6 text-gray-500">{description}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="text-2xl leading-none text-gray-400 transition-colors hover:text-gray-700"
                aria-label="Close dialog"
              >
                ×
              </button>
            </div>
          </div>

          <div className="space-y-3 px-4 py-4 sm:px-6 sm:py-5">
            <label htmlFor="review-reason" className="block text-sm font-medium text-gray-700">
              Reason
            </label>
            <textarea
              id="review-reason"
              value={value}
              onChange={(event) => onChange(event.target.value)}
              rows={5}
              placeholder="Explain the reason clearly so the applicant can understand the decision."
              className="w-full rounded-xl border border-gray-300 px-3 py-3 text-sm leading-6 text-gray-700 focus:border-[#2d5016] focus:outline-none focus:ring-2 focus:ring-[#2d5016]/20"
            />
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-gray-200 px-4 py-4 sm:flex-row sm:justify-end sm:px-6">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              autoFocus
              className="rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={submitting || !value.trim()}
              className={`rounded-xl px-4 py-2.5 text-sm font-medium text-white transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${confirmToneClasses[confirmTone]}`}
            >
              {submitting ? 'Saving...' : confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReviewReasonModal;
