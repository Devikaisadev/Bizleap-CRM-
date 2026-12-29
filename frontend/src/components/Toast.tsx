import { CheckCircle2, Info, X, AlertCircle } from 'lucide-react';

export interface ToastMessage {
  id: string;
  title: string;
  type: 'success' | 'error' | 'info';
}

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2"
      aria-live="polite"
      aria-atomic="true"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.type === 'success'
            ? CheckCircle2
            : toast.type === 'error'
              ? AlertCircle
              : Info;
        const borderClass =
          toast.type === 'error'
            ? 'border-[#E2CECE] bg-[#FDF8F8]'
            : toast.type === 'success'
              ? 'border-[#BED7C7] bg-white'
              : 'border-biz-border bg-white';

        return (
          <div
            key={toast.id}
            className={`flex min-w-[260px] max-w-sm items-center gap-3 rounded-xl border px-4 py-3 text-sm shadow-elevated ${borderClass}`}
          >
            <Icon
              className={`h-4 w-4 shrink-0 ${
                toast.type === 'error'
                  ? 'text-[#8B3A3A]'
                  : toast.type === 'success'
                    ? 'text-[#2F7A52]'
                    : 'text-biz-charcoal'
              }`}
              aria-hidden="true"
            />
            <span className="flex-1 font-medium text-biz-charcoal">{toast.title}</span>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="rounded p-0.5 text-biz-charcoal-muted hover:text-biz-charcoal"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
