import React, { useEffect, useRef } from 'react';
import { showErrorToast, showInfoToast, showSuccessToast } from '@/lib/feedback';

interface MessageProps {
  message: string;
  type?: 'success' | 'error' | 'info';
  onClose: () => void;
}

const Message: React.FC<MessageProps> = ({ message, type = 'success', onClose }) => {
  const shownRef = useRef(false);

  useEffect(() => {
    if (!message || shownRef.current) {
      return;
    }

    shownRef.current = true;

    if (type === 'error') {
      showErrorToast(message);
    } else if (type === 'info') {
      showInfoToast(message);
    } else {
      showSuccessToast(message);
    }

    const timer = window.setTimeout(() => {
      onClose();
    }, 2300);

    return () => window.clearTimeout(timer);
  }, [message, onClose, type]);

  return null;
};

export default Message;
