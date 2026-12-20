import React from 'react';
import { Download, Sparkles } from 'lucide-react';
import { APP_VERSION } from '../config/version';
import { useApp } from '../context/AppContext';
import { openUpdateDownload } from '../services/updater';

export const UpdateModal: React.FC = () => {
  const { updateModalInfo, dismissUpdateModal } = useApp();

  if (!updateModalInfo) return null;

  return (
    <div className="no-print fixed inset-0 z-[95] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-surface-800 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
        <div className="bg-gradient-to-l from-brand-500 to-amber-600 p-5 text-slate-950">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white/25 backdrop-blur flex items-center justify-center shrink-0">
              <Sparkles className="w-6 h-6 text-slate-950" />
            </div>
            <div>
              <h2 className="text-lg font-black">يتوفر تحديث جديد للتطبيق</h2>
              <p className="text-xs font-bold opacity-90">
                الإصدار الجديد: {updateModalInfo.version} • الحالي: {APP_VERSION}
              </p>
            </div>
          </div>
        </div>

        <div className="p-5">
          <div className="mb-5">
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-2">ما الجديد في هذا الإصدار:</p>
            <div className="max-h-48 overflow-y-auto rounded-2xl bg-slate-50 dark:bg-surface-900 border border-slate-200 dark:border-slate-700/70 p-3.5 text-sm text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed">
              {updateModalInfo.releaseNotes}
            </div>
          </div>

          {updateModalInfo.isRequired && (
            <p className="mb-4 text-xs font-bold text-rose-500 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 rounded-xl px-3 py-2">
              هذا التحديث إلزامي لضمان استمرار عمل المنظومة ومزامنة البيانات بشكل سليم.
            </p>
          )}

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => void openUpdateDownload(updateModalInfo.downloadUrl)}
              className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/25 active:scale-[0.98] transition-all"
            >
              <Download className="w-5 h-5" />
              <span>تحديث الآن</span>
            </button>

            {!updateModalInfo.isRequired && (
              <button
                type="button"
                onClick={dismissUpdateModal}
                className="w-full py-3 rounded-2xl bg-slate-100 dark:bg-surface-700 text-slate-700 dark:text-slate-200 font-bold text-sm hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
              >
                لاحقاً
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
