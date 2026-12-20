import React from 'react';
import { AlertCircle, CheckCircle2, Info, X, AlertTriangle } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div className="no-print fixed top-4 left-4 right-4 z-[90] flex flex-col items-center gap-2 pointer-events-none safe-top">
      {toasts.map((toast) => {
        const styles =
          toast.type === 'success'
            ? 'bg-emerald-600 text-white border-emerald-500/40'
            : toast.type === 'error'
              ? 'bg-rose-600 text-white border-rose-500/40'
              : toast.type === 'warning'
                ? 'bg-amber-600 text-white border-amber-500/40'
                : 'bg-slate-800 text-white border-slate-700';

        const Icon =
          toast.type === 'success'
            ? CheckCircle2
            : toast.type === 'error'
              ? AlertCircle
              : toast.type === 'warning'
                ? AlertTriangle
                : Info;

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center gap-2.5 max-w-md w-full px-4 py-3 rounded-2xl border shadow-xl text-sm font-semibold animate-fade-in ${styles}`}
          >
            <Icon className="w-5 h-5 shrink-0" />
            <span className="flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="p-1 rounded-lg hover:bg-white/15 transition-colors"
              aria-label="إغلاق التنبيه"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
