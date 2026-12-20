import React, { useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  requirePin?: boolean;
  onVerifyPin?: (pin: string) => Promise<boolean>;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  message,
  confirmLabel = 'تأكيد',
  cancelLabel = 'إلغاء',
  danger = false,
  requirePin = false,
  onVerifyPin,
  onConfirm,
  onCancel,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const handleConfirm = async () => {
    setError('');
    if (requirePin && onVerifyPin) {
      if (pin.length !== 4) {
        setError('يرجى إدخال الرمز السري المكون من 4 أرقام');
        return;
      }
      setBusy(true);
      const valid = await onVerifyPin(pin);
      setBusy(false);
      if (!valid) {
        setError('الرمز السري غير صحيح');
        return;
      }
    }
    setBusy(true);
    try {
      await onConfirm();
      setPin('');
      setError('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-surface-800 border border-slate-200 dark:border-slate-700/80 shadow-2xl overflow-hidden">
        <div className="p-5">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                  danger
                    ? 'bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400'
                    : 'bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-400'
                }`}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">{title}</h3>
            </div>
            <button
              type="button"
              onClick={onCancel}
              className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-surface-700"
              aria-label="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-4">{message}</p>

          {requirePin && (
            <div className="mb-4">
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                أدخل الرمز السري (4 أرقام) للتأكيد
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                  setError('');
                }}
                placeholder="••••"
                className="w-full text-center tracking-[0.7em] text-xl font-extrabold rounded-2xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-surface-900 px-4 py-3 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
              {error && <p className="mt-1.5 text-xs font-semibold text-rose-500">{error}</p>}
            </div>
          )}

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={handleConfirm}
              className={`flex-1 py-3 rounded-2xl text-sm font-bold text-white transition-all active:scale-[0.98] disabled:opacity-60 ${
                danger
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-brand-500 hover:bg-brand-600 text-slate-950'
              }`}
            >
              {busy ? 'جاري التنفيذ...' : confirmLabel}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setPin('');
                setError('');
                onCancel();
              }}
              className="flex-1 py-3 rounded-2xl text-sm font-bold bg-slate-100 dark:bg-surface-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
            >
              {cancelLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
