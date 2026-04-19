import React, { useEffect, useState } from 'react';
import { Report } from '../../types';
import SupportAttachmentList from './SupportAttachmentList';
import { showErrorToast, showSuccessToast } from '@/lib/feedback';

type SupportActionStatus = 'on_work' | 'solved' | 'rejected';

interface SupportDetailsModalProps {
  report: Report | null;
  open: boolean;
  isSubmitting?: boolean;
  onClose: () => void;
  onTransition: (reportId: string, nextStatus: SupportActionStatus, reason?: string) => Promise<void>;
}

const statusClasses: Record<Report['status'], string> = {
  pending: 'bg-yellow-100 text-yellow-800',
  on_work: 'bg-blue-100 text-blue-800',
  solved: 'bg-green-100 text-green-800',
  rejected: 'bg-red-100 text-red-800',
};

const formatStatusLabel = (status: Report['status']) => {
  if (status === 'on_work') {
    return 'On Work';
  }

  return status.charAt(0).toUpperCase() + status.slice(1);
};

const SupportDetailsModal: React.FC<SupportDetailsModalProps> = ({
  report,
  open,
  isSubmitting = false,
  onClose,
  onTransition,
}) => {
  const [finalAction, setFinalAction] = useState<'solved' | 'rejected' | null>(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    if (!open) {
      return;
    }

    setFinalAction(null);
    setReason('');
    setReasonError('');
    setActionError('');
  }, [open, report?._id]);

  if (!open || !report) {
    return null;
  }

  const isFinalized = report.status === 'solved' || report.status === 'rejected';
  const statusHistory = report.statusHistory ?? [];

  const handleMoveToOnWork = async () => {
    try {
      setActionError('');
      await onTransition(report._id, 'on_work');
      showSuccessToast('Support status updated to on work.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update the support request.';
      setActionError(message);
      showErrorToast(message);
    }
  };

  const handleSubmitFinalAction = async () => {
    if (!finalAction) {
      return;
    }

    if (!reason.trim()) {
      setReasonError('A reason is required before finalizing this support request.');
      return;
    }

    setReasonError('');
    try {
      setActionError('');
      await onTransition(report._id, finalAction, reason.trim());
      showSuccessToast(`Support request ${finalAction === 'solved' ? 'resolved' : 'rejected'}.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update the support request.';
      setActionError(message);
      showErrorToast(message);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 p-3 sm:p-4">
      <div className="flex min-h-full items-start justify-center sm:items-center">
        <div className="mt-4 w-full max-w-4xl rounded-2xl bg-white p-4 shadow-2xl sm:mt-8 sm:p-6 lg:p-8">
          <div className="space-y-7">
            <div className="flex flex-col gap-4 border-b border-gray-200 pb-5 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
              <div className="space-y-2">
                <h2 className="text-xl font-bold text-[#2d5016] sm:text-2xl">Support Details - {report.reportId}</h2>
                <p className="max-w-2xl text-sm leading-6 text-gray-600">Review the support request and move it through the allowed workflow.</p>
              </div>
              <button
                onClick={onClose}
                className="text-2xl text-gray-500 transition-colors hover:text-gray-700"
                aria-label="Close support details"
              >
                ×
              </button>
            </div>

            <div className="grid gap-4 rounded-xl border border-gray-200 bg-gray-50 p-4 sm:p-5 md:grid-cols-2">
              <div>
                <p className="mb-1 text-sm font-medium text-gray-500">Current Status</p>
                <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${statusClasses[report.status]}`}>
                  {formatStatusLabel(report.status).toUpperCase()}
                </span>
              </div>
              <div>
                <p className="mb-1 text-sm font-medium text-gray-500">Support Type</p>
                <p className="text-sm leading-6 text-gray-800">{report.reportType.toUpperCase()}</p>
              </div>
              <div>
                <p className="mb-1 text-sm font-medium text-gray-500">Submitted By</p>
                <p className="break-words text-sm leading-6 text-gray-800">{report.reportedBy.name} ({report.reportedBy.email})</p>
              </div>
              <div>
                <p className="mb-1 text-sm font-medium text-gray-500">Submitted On</p>
                <p className="text-sm leading-6 text-gray-800">{report.createdAt ? new Date(report.createdAt).toLocaleString() : 'N/A'}</p>
              </div>
              <div>
                <p className="mb-1 text-sm font-medium text-gray-500">Issue Type</p>
                <p className="text-sm leading-6 text-gray-800">{report.issueType}</p>
              </div>
              <div>
                <p className="mb-1 text-sm font-medium text-gray-500">Reference</p>
                <p className="break-words text-sm leading-6 text-gray-800">
                  {report.referenceType ? `${report.referenceType}${report.referenceId ? ` (ID: ${report.referenceId})` : ''}` : 'N/A'}
                </p>
              </div>
              {report.reportedUser && (
                <div>
                  <p className="mb-1 text-sm font-medium text-gray-500">Reported User</p>
                  <p className="break-words text-sm leading-6 text-gray-800">
                    {typeof report.reportedUser === 'object' ? `${report.reportedUser.name} (${report.reportedUser.email})` : 'N/A'}
                  </p>
                </div>
              )}
              {report.reviewedBy && (
                <div>
                  <p className="mb-1 text-sm font-medium text-gray-500">Latest Admin Action</p>
                  <p className="text-sm leading-6 text-gray-800">
                    {typeof report.reviewedBy === 'object' ? report.reviewedBy.name : 'Admin'}
                    {report.reviewedAt ? ` on ${new Date(report.reviewedAt).toLocaleString()}` : ''}
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <h3 className="text-lg font-semibold text-[#2d5016]">Description</h3>
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm leading-7 text-gray-700 sm:p-5">
                {report.description}
              </div>
            </div>

            {report.screenshots && report.screenshots.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-lg font-semibold text-[#2d5016]">Attachments</h3>
                <SupportAttachmentList attachments={report.screenshots} />
              </div>
            )}

            {report.adminNotes && (
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 sm:p-5">
                <h3 className="mb-2 text-lg font-semibold text-[#2d5016]">Recorded Reason</h3>
                <p className="text-sm leading-7 text-gray-700">{report.adminNotes}</p>
              </div>
            )}

            <div className="space-y-3">
              <h3 className="text-lg font-semibold text-[#2d5016]">Support Workflow History</h3>
              {statusHistory.length === 0 ? (
                <div className="rounded-xl border border-dashed border-gray-300 p-4 text-sm leading-6 text-gray-600">
                  No admin action has been recorded yet. This support request is still waiting in pending status.
                </div>
              ) : (
                <div className="space-y-3">
                  {statusHistory.map((entry, index) => (
                    <div key={`${entry.actedAt}-${index}`} className="rounded-xl border border-gray-200 p-4 sm:p-5">
                      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                        <p className="font-medium text-gray-900">
                          {formatStatusLabel(entry.fromStatus)} to {formatStatusLabel(entry.toStatus)}
                        </p>
                        <p className="text-sm text-gray-500">
                          {entry.actedAt ? new Date(entry.actedAt).toLocaleString() : 'N/A'}
                        </p>
                      </div>
                      <p className="mt-1 text-sm leading-6 text-gray-700">
                        Updated by {entry.actedBy?.name || 'Admin'}{entry.actedBy?.email ? ` (${entry.actedBy.email})` : ''}
                      </p>
                      {entry.reason && (
                        <p className="mt-2 text-sm leading-6 text-gray-700">
                          <span className="font-medium">Reason:</span> {entry.reason}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-gray-200 p-4 sm:p-5">
              <h3 className="mb-3 text-lg font-semibold text-[#2d5016]">Workflow Actions</h3>
              {actionError && (
                <div className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {actionError}
                </div>
              )}
              {report.status === 'pending' && (
                <div className="flex flex-col gap-3">
                  <p className="text-sm leading-6 text-gray-600">This support request is pending review. Move it to on work when an admin starts handling it.</p>
                  <button
                    onClick={handleMoveToOnWork}
                    disabled={isSubmitting}
                    className="w-full rounded bg-blue-600 px-4 py-2.5 font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isSubmitting ? 'Updating...' : 'Move to On Work'}
                  </button>
                </div>
              )}

              {report.status === 'on_work' && !finalAction && (
                <div className="space-y-3">
                  <p className="text-sm leading-6 text-gray-600">This support request is being worked on. Choose the final result below.</p>
                  <div className="grid gap-3 md:grid-cols-2">
                    <button
                      onClick={() => {
                        setFinalAction('solved');
                        setReason('');
                        setReasonError('');
                        setActionError('');
                      }}
                      disabled={isSubmitting}
                      className="rounded bg-green-600 px-4 py-2.5 font-medium text-white transition-colors hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      Mark as Solved
                    </button>
                    <button
                      onClick={() => {
                        setFinalAction('rejected');
                        setReason('');
                        setReasonError('');
                        setActionError('');
                      }}
                      disabled={isSubmitting}
                      className="rounded bg-red-600 px-4 py-2.5 font-medium text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      Reject Support
                    </button>
                  </div>
                </div>
              )}

              {report.status === 'on_work' && finalAction && (
                <div className="space-y-3">
                  <p className="text-sm leading-6 text-gray-600">
                    Add the reason for marking this support request as {finalAction === 'solved' ? 'solved' : 'rejected'}.
                  </p>
                  <textarea
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    rows={4}
                    className="w-full rounded border border-gray-300 px-3 py-2.5 leading-6 focus:border-[#2d5016] focus:outline-none"
                    placeholder={finalAction === 'solved' ? 'Explain how this support issue was resolved...' : 'Explain why this support issue was rejected...'}
                  />
                  {reasonError && <p className="text-sm text-red-600">{reasonError}</p>}
                  <div className="flex flex-col gap-3 md:flex-row">
                    <button
                      onClick={() => {
                        setFinalAction(null);
                        setReason('');
                        setReasonError('');
                        setActionError('');
                      }}
                      disabled={isSubmitting}
                      className="flex-1 rounded bg-gray-200 px-4 py-2.5 font-medium text-gray-700 transition-colors hover:bg-gray-300 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleSubmitFinalAction}
                      disabled={isSubmitting}
                      className={`flex-1 rounded px-4 py-2.5 font-medium text-white transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                        finalAction === 'solved' ? 'bg-green-600 hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'
                      }`}
                    >
                      {isSubmitting ? 'Submitting...' : finalAction === 'solved' ? 'Submit as Solved' : 'Submit as Rejected'}
                    </button>
                  </div>
                </div>
              )}

              {isFinalized && (
                <div className="rounded-lg bg-gray-50 p-4 text-sm leading-6 text-gray-600">
                  This support request has been finalized and can no longer be changed.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SupportDetailsModal;
