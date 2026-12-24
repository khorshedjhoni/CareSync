import { toast as sonnerToast, type ExternalToast } from "sonner";

const DEFAULT_TOAST_DURATION = 4000;
const ERROR_TOAST_DURATION = 6000;
const MAX_TOAST_DURATION = 6000;

type ToastMessage = Parameters<typeof sonnerToast>[0];

function withDuration(
  options: ExternalToast | undefined,
  fallbackDuration: number,
): ExternalToast {
  const requested = options?.duration;
  const duration =
    typeof requested === "number" &&
    Number.isFinite(requested) &&
    requested > 0
      ? Math.min(requested, MAX_TOAST_DURATION)
      : fallbackDuration;

  return {
    ...options,
    duration,
  };
}

export const toast: typeof sonnerToast = Object.assign(
  (message: ToastMessage, options?: ExternalToast) =>
    sonnerToast(message, withDuration(options, DEFAULT_TOAST_DURATION)),
  {
    success: (message: ToastMessage, options?: ExternalToast) =>
      sonnerToast.success(
        message,
        withDuration(options, DEFAULT_TOAST_DURATION),
      ),
    info: (message: ToastMessage, options?: ExternalToast) =>
      sonnerToast.info(message, withDuration(options, DEFAULT_TOAST_DURATION)),
    warning: (message: ToastMessage, options?: ExternalToast) =>
      sonnerToast.warning(
        message,
        withDuration(options, ERROR_TOAST_DURATION),
      ),
    error: (message: ToastMessage, options?: ExternalToast) =>
      sonnerToast.error(message, withDuration(options, ERROR_TOAST_DURATION)),
    message: (message: ToastMessage, options?: ExternalToast) =>
      sonnerToast.message(
        message,
        withDuration(options, DEFAULT_TOAST_DURATION),
      ),
    custom: sonnerToast.custom,
    dismiss: sonnerToast.dismiss,
    loading: sonnerToast.loading,
    promise: sonnerToast.promise,
    getHistory: sonnerToast.getHistory,
    getToasts: sonnerToast.getToasts,
  },
);
