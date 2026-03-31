import React, { useEffect } from 'react';

interface MessageProps {
  message: string;
  type?: 'success' | 'error' | 'info';
  onClose: () => void;
}

const Message: React.FC<MessageProps> = ({ message, type = 'success', onClose }) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose();
    }, 5000);

    return () => clearTimeout(timer);
  }, [onClose]);

  const bgColor = type === 'success' ? 'bg-green-500' : type === 'error' ? 'bg-red-500' : 'bg-blue-500';

  return (
    <div className={`fixed left-1/2 top-5 z-[1000] w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 rounded-lg px-4 py-4 shadow-lg animate-[slideDown_0.3s_ease-out] sm:px-6 ${bgColor} text-white`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <span className="break-words text-sm sm:text-base">{message}</span>
        <button onClick={onClose} className="rounded bg-white/20 px-4 py-1.5 font-medium text-white transition-colors hover:bg-white/30 border-none sm:self-auto self-start">OK</button>
      </div>
    </div>
  );
};

export default Message;
