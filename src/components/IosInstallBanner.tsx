import React, { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Share, X } from 'lucide-react';

const DISMISS_KEY = 'casablanca_ios_install_dismissed';

export const IosInstallBanner: React.FC = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (Capacitor.isNativePlatform()) return;
    try {
      if (localStorage.getItem(DISMISS_KEY) === '1') return;
    } catch {
      // ignore
    }

    const ua = window.navigator.userAgent || '';
    const isIos =
      /iPhone|iPad|iPod/i.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as unknown as { standalone?: boolean }).standalone);

    if (isIos && !isStandalone) {
      setVisible(true);
    }
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    setVisible(false);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore
    }
  };

  return (
    <div className="no-print fixed bottom-20 left-3 right-3 z-40 md:hidden">
      <div className="rounded-2xl bg-surface-800 text-white border border-brand-500/40 shadow-2xl p-3.5 flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-brand-500/20 text-brand-400 flex items-center justify-center shrink-0 mt-0.5">
          <Share className="w-5 h-5" />
        </div>
        <div className="flex-1 text-xs leading-relaxed">
          <p className="font-bold text-brand-300 mb-0.5">ثبّت التطبيق على الآيفون</p>
          <p className="text-slate-200">
            اضغط على زر <span className="font-bold text-white">المشاركة</span> بالأسفل ثم اختر{' '}
            <span className="font-bold text-white">«إضافة إلى الشاشة الرئيسية»</span> للاستخدام السريع كتطبيق.
          </p>
        </div>
        <button
          type="button"
          onClick={dismiss}
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          aria-label="إغلاق"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
