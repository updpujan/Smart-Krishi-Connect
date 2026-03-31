import React from 'react';

interface SupportAttachmentListProps {
  attachments: string[];
  imageClassName?: string;
}

const getAttachmentUrl = (attachmentPath: string) =>
  `http://localhost:5000/${attachmentPath.replace(/\\/g, '/')}`;

const getAttachmentName = (attachmentPath: string) =>
  attachmentPath.split(/[\\/]/).pop() || 'attachment';

const getAttachmentExtension = (attachmentPath: string) => {
  const fileName = getAttachmentName(attachmentPath);
  const dotIndex = fileName.lastIndexOf('.');

  if (dotIndex === -1) {
    return '';
  }

  return fileName.slice(dotIndex + 1).toLowerCase();
};

const isImageAttachment = (attachmentPath: string) =>
  ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(getAttachmentExtension(attachmentPath));

const SupportAttachmentList: React.FC<SupportAttachmentListProps> = ({
  attachments,
  imageClassName = 'aspect-square h-auto w-full sm:h-28 sm:w-28',
}) => {
  if (attachments.length === 0) {
    return null;
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
      {attachments.map((attachment, index) => {
        const attachmentUrl = getAttachmentUrl(attachment);
        const attachmentName = getAttachmentName(attachment);
        const extension = getAttachmentExtension(attachment).toUpperCase() || 'FILE';

        if (isImageAttachment(attachment)) {
          return (
            <img
              key={`${attachment}-${index}`}
              src={attachmentUrl}
              alt={`Attachment ${index + 1}`}
              className={`${imageClassName} cursor-pointer rounded border border-gray-300 object-cover transition-opacity hover:opacity-80`}
              onClick={() => window.open(attachmentUrl, '_blank')}
            />
          );
        }

        return (
          <button
            key={`${attachment}-${index}`}
            type="button"
            onClick={() => window.open(attachmentUrl, '_blank')}
            className="flex min-h-[112px] w-full flex-col justify-between rounded border border-gray-300 bg-gray-50 p-3 text-left transition-colors hover:bg-gray-100 sm:w-48"
          >
            <div>
              <span className="inline-flex rounded bg-[#2d5016] px-2 py-1 text-xs font-semibold text-white">
                {extension}
              </span>
              <p className="mt-3 break-all text-sm font-medium text-gray-800">{attachmentName}</p>
            </div>
            <span className="mt-3 text-sm font-medium text-[#2d5016]">Open Attachment</span>
          </button>
        );
      })}
    </div>
  );
};

export default SupportAttachmentList;
