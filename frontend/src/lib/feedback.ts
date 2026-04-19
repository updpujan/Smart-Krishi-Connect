import { toast } from '@/hooks/use-toast';

const TOAST_DURATION = 2400;

type FeedbackVariant = 'success' | 'error' | 'info';

const successPattern =
  /\b(success|successful|saved|updated|created|deleted|removed|sent|submitted|added|approved|accepted|activated|verified|completed|paid|logged in|login successful|placed)\b/i;
const errorPattern =
  /\b(fail|failed|error|invalid|unable|cannot|can't|missing|denied|expired|canceled|cancelled|required|please fill|please select|must|not found|rejected)\b/i;

const toMessage = (value: unknown) => {
  if (typeof value === 'string') {
    return value.trim();
  }

  if (value instanceof Error) {
    return value.message.trim();
  }

  if (value === null || value === undefined) {
    return '';
  }

  return String(value).trim();
};

export const inferFeedbackVariant = (message: string): FeedbackVariant => {
  if (successPattern.test(message)) {
    return 'success';
  }

  if (errorPattern.test(message)) {
    return 'error';
  }

  return 'info';
};

export const showSuccessToast = (message: string) =>
  toast({
    title: message,
    variant: 'success',
    duration: TOAST_DURATION,
  });

export const showErrorToast = (message: string) =>
  toast({
    title: message,
    variant: 'destructive',
    duration: TOAST_DURATION,
  });

export const showInfoToast = (message: string) =>
  toast({
    title: message,
    duration: TOAST_DURATION,
  });

export const showAlertToast = (value: unknown) => {
  const message = toMessage(value);

  if (!message) {
    return;
  }

  const variant = inferFeedbackVariant(message);

  if (variant === 'success') {
    showSuccessToast(message);
    return;
  }

  if (variant === 'error') {
    showErrorToast(message);
    return;
  }

  showInfoToast(message);
};
