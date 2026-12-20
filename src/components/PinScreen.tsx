import React, { useState } from 'react';
import { Delete, Lock, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';

interface PinScreenProps {
  mode: 'setup' | 'unlock';
}

export const PinScreen: React.FC<PinScreenProps> = ({ mode }) => {
  const { dataset, unlockApp, completeInitialPinSetup } = useApp();
  const [step, setStep] = useState<'enter' | 'confirm'>('enter');
  const [firstPin, setFirstPin] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const restaurantName = dataset.settings.restaurant_name || 'كازا بلانكا';

  const handleDigit = async (digit: string) => {
    if (busy || pin.length >= 4) return;
    setError('');
    const next = pin + digit;
    setPin(next);

    if (next.length === 4) {
      if (mode === 'unlock') {
        setBusy(true);
        const ok = await unlockApp(next);
        setBusy(false);
        if (!ok) {
          setError('الرمز السري غير صحيح — حاول مرة أخرى');
          setPin('');
        }
      } else {
        if (step === 'enter') {
          setFirstPin(next);
          setPin('');
          setStep('confirm');
        } else {
          if (next !== firstPin) {
            setError('الرمزان غير متطابقين — أعد الإدخال');
            setFirstPin('');
            setPin('');
            setStep('enter');
          } else {
            setBusy(true);
            await completeInitialPinSetup(next);
            setBusy(false);
          }
        }
      }
    }
  };

  const handleBackspace = () => {
    if (busy) return;
    setError('');
    setPin((prev) => prev.slice(0, -1));
  };

  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-surface-950 flex flex-col items-center justify-center p-6 safe-top safe-bottom">
      <div className="w-full max-w-sm flex flex-col items-center">
        {/* Brand Icon / Logo */}
        <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-brand-400 to-brand-600 shadow-lg shadow-brand-500/25 flex items-center justify-center mb-4 overflow-hidden border-2 border-brand-300/40">
          {dataset.settings.logo_data_url ? (
            <img
              src={dataset.settings.logo_data_url}
              alt={restaurantName}
              className="w-full h-full object-cover"
            />
          ) : mode === 'setup' ? (
            <ShieldCheck className="w-10 h-10 text-slate-950" />
          ) : (
            <Lock className="w-9 h-9 text-slate-950" />
          )}
        </div>

        <h1 className="text-2xl font-black text-slate-900 dark:text-white mb-1 text-center">
          {restaurantName}
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 text-center mb-6">
          {mode === 'unlock'
            ? 'أدخل الرمز السري (4 أرقام) لفتح المنظومة'
            : step === 'enter'
              ? 'مرحباً بك! أنشئ رمزاً سرياً من 4 أرقام لحماية الحسابات'
              : 'أعد إدخال الرمز السري للتأكيد'}
        </p>

        {/* 4-dot PIN indicator */}
        <div className="flex items-center justify-center gap-4 mb-3" dir="ltr">
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < pin.length;
            return (
              <div
                key={idx}
                className={`w-4 h-4 rounded-full transition-all duration-150 ${
                  filled
                    ? 'bg-brand-500 scale-110 shadow-md shadow-brand-500/40'
                    : 'bg-slate-300 dark:bg-surface-700'
                }`}
              />
            );
          })}
        </div>

        <div className="h-6 mb-4 text-center">
          {error && <p className="text-xs font-bold text-rose-500">{error}</p>}
        </div>

        {/* Numeric Keypad */}
        <div className="grid grid-cols-3 gap-3.5 w-full max-w-[270px]" dir="ltr">
          {digits.map((d) => (
            <button
              key={d}
              type="button"
              disabled={busy}
              onClick={() => void handleDigit(d)}
              className="h-16 rounded-2xl bg-white dark:bg-surface-800 border border-slate-200 dark:border-slate-700/70 text-2xl font-extrabold text-slate-900 dark:text-white shadow-sm active:scale-95 active:bg-brand-500 active:text-slate-950 transition-all"
            >
              {d}
            </button>
          ))}
          <div />
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleDigit('0')}
            className="h-16 rounded-2xl bg-white dark:bg-surface-800 border border-slate-200 dark:border-slate-700/70 text-2xl font-extrabold text-slate-900 dark:text-white shadow-sm active:scale-95 active:bg-brand-500 active:text-slate-950 transition-all"
          >
            0
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleBackspace}
            className="h-16 rounded-2xl bg-slate-100 dark:bg-surface-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 active:scale-95 transition-all"
            aria-label="مسح رقم"
          >
            <Delete className="w-6 h-6" />
          </button>
        </div>

        {mode === 'setup' && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void completeInitialPinSetup(null)}
            className="mt-7 text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-brand-500 underline underline-offset-4"
          >
            تخطي الحماية الآن (يمكن تفعيلها لاحقاً من الإعدادات)
          </button>
        )}
      </div>
    </div>
  );
};
