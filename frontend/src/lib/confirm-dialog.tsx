import React, { useEffect, useState } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

export type ConfirmDialogOptions = {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'default' | 'destructive';
};

type ConfirmDialogRequest = ConfirmDialogOptions & {
  resolve: (value: boolean) => void;
};

let openDialog: ((request: ConfirmDialogRequest) => void) | null = null;

export const confirmDialog = (options: ConfirmDialogOptions) =>
  new Promise<boolean>((resolve) => {
    if (!openDialog) {
      resolve(false);
      return;
    }

    openDialog({
      confirmLabel: options.confirmLabel ?? 'Continue',
      cancelLabel: options.cancelLabel ?? 'Cancel',
      variant: options.variant ?? 'default',
      ...options,
      resolve,
    });
  });

export const ConfirmDialogHost: React.FC = () => {
  const [request, setRequest] = useState<ConfirmDialogRequest | null>(null);

  useEffect(() => {
    openDialog = (nextRequest) => {
      setRequest((currentRequest) => {
        currentRequest?.resolve(false);
        return nextRequest;
      });
    };

    return () => {
      openDialog = null;
    };
  }, []);

  const closeDialog = (result: boolean) => {
    setRequest((currentRequest) => {
      currentRequest?.resolve(result);
      return null;
    });
  };

  return (
    <AlertDialog
      open={Boolean(request)}
      onOpenChange={(open) => {
        if (!open) {
          closeDialog(false);
        }
      }}
    >
      <AlertDialogContent className="w-[calc(100%-2rem)] max-w-md rounded-2xl border border-[#d7e4c8] bg-white p-0 shadow-[0_30px_70px_-35px_rgba(28,45,15,0.55)]">
        <div className="border-b border-[#e1ead7] bg-gradient-to-r from-[#f7faef] to-white px-6 py-5">
          <AlertDialogHeader className="space-y-2 text-left">
            <AlertDialogTitle className="text-xl text-[#243113]">
              {request?.title ?? 'Please confirm'}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm leading-6 text-[#5a6748]">
              {request?.description ?? 'Please confirm before continuing with this action.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
        </div>

        <div className="px-6 py-5">
          <AlertDialogFooter className="gap-3 sm:flex-row sm:justify-end">
            <AlertDialogCancel
              className="mt-0 border-[#d7e4c8] text-[#43502d] hover:bg-[#f7faef] hover:text-[#2d5016]"
              onClick={() => closeDialog(false)}
            >
              {request?.cancelLabel ?? 'Cancel'}
            </AlertDialogCancel>
            <AlertDialogAction
              variant={request?.variant === 'destructive' ? 'destructive' : 'default'}
              className={
                request?.variant === 'destructive'
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : 'bg-[#2d5016] text-white hover:bg-[#4a7c2a]'
              }
              onClick={(event) => {
                event.preventDefault();
                closeDialog(true);
              }}
            >
              {request?.confirmLabel ?? 'Continue'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
};
