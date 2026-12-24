import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';
import { useTenderStore } from '@/store/useTenderStore';
import { cn } from '@/lib/utils';

export function ToastContainer() {
  const toasts = useTenderStore((s) => s.toasts);
  const dismiss = useTenderStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-[60] flex max-w-sm flex-col gap-2 no-print"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            'flex items-start gap-2.5 rounded-xl border bg-white p-3.5 shadow-lg dark:bg-navy-900',
            t.variant === 'success' && 'border-emerald-200 dark:border-emerald-800',
            t.variant === 'error' && 'border-rose-200 dark:border-rose-800',
            t.variant === 'warning' && 'border-amber-200 dark:border-amber-800',
            t.variant === 'info' && 'border-sky-200 dark:border-sky-800'
          )}
        >
          {t.variant === 'success' && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />}
          {t.variant === 'error' && <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />}
          {t.variant === 'warning' && <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />}
          {t.variant === 'info' && <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-900 dark:text-white">{t.title}</p>
            {t.message && (
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{t.message}</p>
            )}
          </div>
          <button
            onClick={() => dismiss(t.id)}
            aria-label="Dismiss notification"
            className="rounded p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
