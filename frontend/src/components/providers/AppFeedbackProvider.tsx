import React, { useEffect } from 'react';
import { Toaster } from '@/components/ui/toaster';
import { ConfirmDialogHost } from '@/lib/confirm-dialog';
import { showAlertToast } from '@/lib/feedback';

interface AppFeedbackProviderProps {
  children: React.ReactNode;
}

export const AppFeedbackProvider: React.FC<AppFeedbackProviderProps> = ({
  children,
}) => {
  useEffect(() => {
    const originalAlert = window.alert.bind(window);

    window.alert = ((message?: unknown) => {
      showAlertToast(message);
    }) as typeof window.alert;

    return () => {
      window.alert = originalAlert;
    };
  }, []);

  return (
    <>
      {children}
      <Toaster />
      <ConfirmDialogHost />
    </>
  );
};
