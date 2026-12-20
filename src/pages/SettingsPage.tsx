import React, { useRef, useState } from 'react';
import {
  Cloud,
  Download,
  Image as ImageIcon,
  KeyRound,
  Lock,
  Moon,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Store,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { APP_VERSION } from '../config/version';
import { useApp } from '../context/AppContext';
import { exportJsonBackup } from '../services/exportService';
import { getSupabaseConfig } from '../services/supabaseClient';
import { formatShortDate, formatTimeArabic } from '../utils/format';

function resizeLogoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة الصورة'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ملف الصورة غير صالح'));
      img.onload = () => {
        const maxSide = 256;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png', 0.88));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const SettingsPage: React.FC = () => {
  const {
    dataset,
    theme,
    toggleTheme,
    updateRestaurantProfile,
    updatePin,
    disablePinWithCheck,
    verifyCurrentPin,
    syncState,
    pendingCount,
    lastSyncedAt,
    syncNow,
    configureSupabase,
    checkingUpdate,
    checkForUpdatesManual,
    importJsonBackup,
    resetAllBusinessData,
    showToast,
  } = useApp();

  // Restaurant profile
  const [restaurantName, setRestaurantName] = useState(dataset.settings.restaurant_name);
  const [logoPreview, setLogoPreview] = useState<string | null>(dataset.settings.logo_data_url);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  // PIN management
  const [currentPinInput, setCurrentPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');

  // Cloud config (collapsible advanced section)
  const initialCloud = getSupabaseConfig();
  const [showCloudAdvanced, setShowCloudAdvanced] = useState(initialCloud.source === 'none');
  const [cloudUrl, setCloudUrl] = useState(initialCloud.source === 'local' ? initialCloud.url : '');
  const [cloudKey, setCloudKey] = useState(initialCloud.source === 'local' ? initialCloud.key : '');

  // Reset confirmation
  const [resetModalOpen, setResetModalOpen] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateRestaurantProfile(restaurantName, logoPreview);
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const resized = await resizeLogoFile(file);
      setLogoPreview(resized);
      showToast('تم تحميل الشعار — اضغط حفظ بيانات المطعم لتطبيقه', 'info');
    } catch {
      showToast('تعذر تحميل الصورة المختارة', 'error');
    }
  };

  const handleSetOrChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (dataset.settings.pin_enabled) {
      const ok = await verifyCurrentPin(currentPinInput);
      if (!ok) {
        showToast('الرمز السري الحالي غير صحيح', 'error');
        return;
      }
    }
    if (!/^\d{4}$/.test(newPinInput)) {
      showToast('يجب أن يتكون الرمز السري الجديد من 4 أرقام فقط', 'error');
      return;
    }
    if (newPinInput !== confirmPinInput) {
      showToast('تأكيد الرمز السري غير متطابق', 'error');
      return;
    }
    await updatePin(newPinInput);
    setCurrentPinInput('');
    setNewPinInput('');
    setConfirmPinInput('');
  };

  const handleDisablePin = async () => {
    if (!/^\d{4}$/.test(currentPinInput)) {
      showToast('أدخل الرمز السري الحالي (4 أرقام) لإلغاء القفل', 'warning');
      return;
    }
    const ok = await disablePinWithCheck(currentPinInput);
    if (!ok) {
      showToast('الرمز السري الحالي غير صحيح', 'error');
    } else {
      setCurrentPinInput('');
    }
  };

  const handleExportBackup = async () => {
    try {
      await exportJsonBackup(dataset);
      showToast('تم تصدير النسخة الاحتياطية بنجاح', 'success');
    } catch {
      showToast('تعذر تصدير النسخة الاحتياطية', 'error');
    }
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    await importJsonBackup(text);
    e.target.value = '';
  };

  const syncLabel =
    syncState === 'synced'
      ? 'متصل ومتزامن لحظياً'
      : syncState === 'syncing'
        ? 'جاري المزامنة...'
        : syncState === 'offline'
          ? 'غير متصل بالإنترنت (حفظ محلي)'
          : syncState === 'error'
            ? 'تعذر الاتصال بالسحابة'
            : 'يعمل محلياً (لم يتم ربط السحابة بعد)';

  return (
    <div className="space-y-4">
      {/* 1. Restaurant Profile */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-card dark:shadow-card-dark space-y-4"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-brand-500/15 text-brand-600 dark:text-brand-400 flex items-center justify-center">
            <Store className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-black text-slate-900 dark:text-white">بيانات المطعم والشعار</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              يظهر الاسم والشعار في واجهة التطبيق والتقارير المطبوعة
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-surface-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center overflow-hidden shrink-0">
            {logoPreview ? (
              <img src={logoPreview} alt="شعار المطعم" className="w-full h-full object-cover" />
            ) : (
              <ImageIcon className="w-7 h-7 text-slate-400" />
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              ref={logoInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleLogoUpload(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-surface-800 text-xs font-black text-slate-700 dark:text-slate-200 hover:bg-brand-500/20"
            >
              رفع شعار اختياري
            </button>
            {logoPreview && (
              <button
                type="button"
                onClick={() => setLogoPreview(null)}
                className="px-3 py-2 rounded-xl bg-rose-500/10 text-xs font-bold text-rose-600 dark:text-rose-400"
              >
                إزالة الشعار
              </button>
            )}
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
            اسم المطعم / المقهى
          </label>
          <input
            type="text"
            value={restaurantName}
            onChange={(e) => setRestaurantName(e.target.value)}
            placeholder="كازا بلانكا"
            className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-4 py-3 text-sm font-black text-slate-900 dark:text-white"
            required
          />
        </div>

        <button
          type="submit"
          className="w-full py-3 rounded-2xl bg-brand-500 hover:bg-brand-600 text-slate-950 font-black text-sm"
        >
          حفظ بيانات المطعم
        </button>
      </form>

      {/* 2. Appearance */}
      <section className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-card dark:shadow-card-dark flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-surface-800 flex items-center justify-center text-brand-500">
            {theme === 'dark' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white">مظهر التطبيق</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              الحالي: {theme === 'dark' ? 'الوضع الداكن' : 'الوضع الفاتح'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          className="px-4 py-2.5 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-black"
        >
          تبديل إلى {theme === 'dark' ? 'الفاتح' : 'الداكن'}
        </button>
      </section>

      {/* 3. PIN Lock Security */}
      <form
        onSubmit={handleSetOrChangePin}
        className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-card dark:shadow-card-dark space-y-3.5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">الحماية برمز سري (4 أرقام)</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                الحالة: {dataset.settings.pin_enabled ? 'مفعّل' : 'غير مفعّل'}
              </p>
            </div>
          </div>
          {dataset.settings.pin_enabled && (
            <span className="px-2.5 py-1 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-xs font-black">
              محمي
            </span>
          )}
        </div>

        {dataset.settings.pin_enabled && (
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              الرمز السري الحالي (مطلوب للتغيير أو الإلغاء)
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={currentPinInput}
              onChange={(e) => setCurrentPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="••••"
              className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-4 py-2.5 text-center tracking-[0.6em] text-lg font-black text-slate-900 dark:text-white"
            />
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              الرمز السري الجديد
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={newPinInput}
              onChange={(e) => setNewPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="4 أرقام"
              className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-3 py-2.5 text-center tracking-[0.5em] text-base font-black text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              تأكيد الرمز الجديد
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={confirmPinInput}
              onChange={(e) => setConfirmPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="4 أرقام"
              className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-3 py-2.5 text-center tracking-[0.5em] text-base font-black text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            className="flex-1 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-1.5"
          >
            <KeyRound className="w-4 h-4" />
            <span>{dataset.settings.pin_enabled ? 'تغيير الرمز السري' : 'تفعيل الرمز السري'}</span>
          </button>
          {dataset.settings.pin_enabled && (
            <button
              type="button"
              onClick={() => void handleDisablePin()}
              className="px-4 py-3 rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400 font-black text-xs"
            >
              إلغاء القفل
            </button>
          )}
        </div>
      </form>

      {/* 4. Cloud Sync Status */}
      <section className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-card dark:shadow-card-dark space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">المزامنة السحابية</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">{syncLabel}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void syncNow(false)}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncState === 'syncing' ? 'animate-spin' : ''}`} />
            مزامنة الآن
          </button>
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap justify-between gap-2 rounded-2xl bg-slate-50 dark:bg-surface-800 p-3">
          <span>عمليات بانتظار المزامنة: {pendingCount}</span>
          <span>
            آخر مزامنة:{' '}
            {lastSyncedAt
              ? `${formatShortDate(lastSyncedAt.slice(0, 10))} (${formatTimeArabic(lastSyncedAt)})`
              : 'لم تتم بعد'}
          </span>
        </div>

        {initialCloud.source !== 'env' && (
          <div>
            <button
              type="button"
              onClick={() => setShowCloudAdvanced((v) => !v)}
              className="text-xs font-bold text-brand-600 dark:text-brand-400 hover:underline"
            >
              {showCloudAdvanced ? 'إخفاء إعدادات الربط السحابي' : 'إعدادات الربط السحابي اليدوي'}
            </button>

            {showCloudAdvanced && (
              <div className="mt-3 space-y-2.5 rounded-2xl bg-slate-50 dark:bg-surface-800 p-3.5">
                <input
                  type="url"
                  dir="ltr"
                  value={cloudUrl}
                  onChange={(e) => setCloudUrl(e.target.value)}
                  placeholder="رابط المشروع السحابي"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-surface-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
                />
                <input
                  type="password"
                  dir="ltr"
                  value={cloudKey}
                  onChange={(e) => setCloudKey(e.target.value)}
                  placeholder="مفتاح الاتصال العام"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-surface-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => void configureSupabase(cloudUrl, cloudKey)}
                  className="w-full py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-black"
                >
                  حفظ وتفعيل المزامنة السحابية
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 5. App Version & Manual Updates Check */}
      <section className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-card dark:shadow-card-dark flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              الإصدار الحالي: {APP_VERSION}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              يتم فحص التحديثات تلقائياً عند التشغيل وعودة الإنترنت
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={checkingUpdate}
          onClick={() => void checkForUpdatesManual()}
          className="px-4 py-3 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-black flex items-center justify-center gap-2 disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 ${checkingUpdate ? 'animate-spin' : ''}`} />
          <span>{checkingUpdate ? 'جاري التحقق...' : 'التحقق من وجود تحديثات'}</span>
        </button>
      </section>

      {/* 6. Backup, Restore & Reset */}
      <section className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-card dark:shadow-card-dark space-y-3">
        <h3 className="text-base font-black text-slate-900 dark:text-white">النسخ الاحتياطي وإدارة البيانات</h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => void handleExportBackup()}
            className="py-3 px-4 rounded-2xl bg-slate-100 dark:bg-surface-800 hover:bg-slate-200 dark:hover:bg-surface-700 text-slate-900 dark:text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4 text-emerald-500" />
            <span>تصدير نسخة احتياطية شاملة</span>
          </button>

          <input
            ref={backupInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleImportBackup(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => backupInputRef.current?.click()}
            className="py-3 px-4 rounded-2xl bg-slate-100 dark:bg-surface-800 hover:bg-slate-200 dark:hover:bg-surface-700 text-slate-900 dark:text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2"
          >
            <Upload className="w-4 h-4 text-sky-500" />
            <span>استعادة نسخة احتياطية</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setResetModalOpen(true)}
          className="w-full py-3 px-4 rounded-2xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-600 dark:text-rose-400 font-black text-xs sm:text-sm flex items-center justify-center gap-2"
        >
          <Trash2 className="w-4 h-4" />
          <span>تصفير البيانات التجريبية</span>
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </section>

      <ConfirmModal
        open={resetModalOpen}
        title="تصفير جميع البيانات المالية"
        message="سيتم مسح جميع المبيعات والمشتريات والمرتبات والإيجارات والمخزون والخسائر وأرشيف التقفيلات بشكل نهائي (مع الإبقاء على اسم المطعم والرمز السري). يُنصح بتصدير نسخة احتياطية قبل المتابعة."
        confirmLabel="نعم، تصفير البيانات"
        danger
        requirePin={dataset.settings.pin_enabled}
        onVerifyPin={verifyCurrentPin}
        onCancel={() => setResetModalOpen(false)}
        onConfirm={async () => {
          await resetAllBusinessData();
          setResetModalOpen(false);
        }}
      />
    </div>
  );
};
