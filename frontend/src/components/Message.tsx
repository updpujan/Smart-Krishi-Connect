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
    <div className={`fixed top-5 left-1/2 -translate-x-1/2 z-[1000] px-6 py-4 rounded-lg shadow-lg min-w-[300px] max-w-[500px] animate-[slideDown_0.3s_ease-out] ${bgColor} text-white`}>
      <div className="flex justify-between items-center gap-4">
        <span>{message}</span>
        <button onClick={onClose} className="bg-white/20 hover:bg-white/30 border-none text-white px-4 py-1.5 rounded font-medium transition-colors">OK</button>
      </div>
    </div>
  );
};

export default Message;

