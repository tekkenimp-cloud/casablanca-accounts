import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  ClipboardCheck,
  Cloud,
  CloudOff,
  LayoutDashboard,
  LayoutGrid,
  Lock,
  Moon,
  Package,
  RefreshCw,
  Settings,
  ShoppingBag,
  Sun,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { ActiveTab } from '../types';

interface NavItem {
  id: ActiveTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    dataset,
    activeTab,
    setActiveTab,
    theme,
    toggleTheme,
    lockApp,
    syncState,
    pendingCount,
    syncNow,
    pwaUpdateReady,
    applyPwaUpdate,
  } = useApp();

  const [moreOpen, setMoreOpen] = useState(false);

  const lowStockCount = useMemo(
    () =>
      dataset.inventory_items.filter(
        (i) => !i.deleted_at && Number(i.current_quantity) <= Number(i.min_threshold)
      ).length,
    [dataset.inventory_items]
  );

  const dueRentsCount = useMemo(
    () => dataset.rents.filter((r) => !r.deleted_at && r.status === 'due').length,
    [dataset.rents]
  );

  const allNavItems: NavItem[] = [
    { id: 'dashboard', label: 'لوحة التحكم', icon: LayoutDashboard },
    { id: 'sales', label: 'المبيعات', icon: TrendingUp },
    { id: 'purchases', label: 'المشتريات', icon: ShoppingBag },
    { id: 'salaries', label: 'المرتبات والخصومات', icon: Users },
    { id: 'rents', label: 'الإيجارات والمصاريف', icon: Building2, badge: dueRentsCount || undefined },
    { id: 'inventory', label: 'المخزون', icon: Package, badge: lowStockCount || undefined },
    { id: 'losses', label: 'الخسائر', icon: AlertTriangle },
    { id: 'closing', label: 'تسكير الحسبة والتقارير', icon: ClipboardCheck },
    { id: 'settings', label: 'الإعدادات والحماية', icon: Settings },
  ];

  const moreTabs: ActiveTab[] = ['salaries', 'rents', 'inventory', 'losses', 'settings'];
  const isMoreActive = moreTabs.includes(activeTab);
  const moreBadgeTotal = lowStockCount + dueRentsCount;

  const restaurantName = dataset.settings.restaurant_name || 'كازا بلانكا';

  const syncPill = () => {
    if (syncState === 'syncing') {
      return {
        label: 'جاري المزامنة...',
        cls: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30',
        icon: <RefreshCw className="w-3.5 h-3.5 animate-spin" />,
      };
    }
    if (syncState === 'synced') {
      return {
        label: pendingCount > 0 ? `بانتظار الرفع (${pendingCount})` : 'متزامن',
        cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30',
        icon: <Cloud className="w-3.5 h-3.5" />,
      };
    }
    if (syncState === 'offline') {
      return {
        label: 'محلي (دون إنترنت)',
        cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30',
        icon: <CloudOff className="w-3.5 h-3.5" />,
      };
    }
    if (syncState === 'error') {
      return {
        label: 'تعذرت المزامنة',
        cls: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30',
        icon: <CloudOff className="w-3.5 h-3.5" />,
      };
    }
    return {
      label: 'حفظ محلي',
      cls: 'bg-slate-200/80 dark:bg-surface-700 text-slate-600 dark:text-slate-300 border-slate-300/60 dark:border-slate-600/60',
      icon: <Cloud className="w-3.5 h-3.5 opacity-70" />,
    };
  };

  const pill = syncPill();

  const navigate = (tab: ActiveTab) => {
    setActiveTab(tab);
    setMoreOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-surface-950 text-slate-900 dark:text-slate-100 flex flex-col md:flex-row">
      {/* Desktop RTL Sidebar */}
      <aside className="no-print hidden md:flex md:flex-col md:w-64 lg:w-72 shrink-0 bg-white dark:bg-surface-900 border-l border-slate-200 dark:border-slate-800/80 sticky top-0 h-screen">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800/80 flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-brand-400 to-brand-600 flex items-center justify-center text-slate-950 font-black text-lg shadow-md shadow-brand-500/20 overflow-hidden shrink-0">
            {dataset.settings.logo_data_url ? (
              <img src={dataset.settings.logo_data_url} alt={restaurantName} className="w-full h-full object-cover" />
            ) : (
              <span>ك</span>
            )}
          </div>
          <div className="min-w-0">
            <h1 className="text-base font-black text-slate-900 dark:text-white truncate">{restaurantName}</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">منظومة الحسابات والتقفيل</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {allNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-bold transition-all ${
                  active
                    ? 'bg-brand-500 text-slate-950 shadow-md shadow-brand-500/20'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-surface-800'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span className="flex-1 text-right">{item.label}</span>
                {item.badge ? (
                  <span
                    className={`px-2 py-0.5 text-[11px] font-black rounded-full ${
                      active ? 'bg-slate-950 text-brand-400' : 'bg-rose-500 text-white'
                    }`}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800/80 space-y-2">
          <button
            type="button"
            onClick={() => void syncNow(false)}
            className={`w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold transition-all ${pill.cls}`}
          >
            {pill.icon}
            <span>{pill.label}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top App Bar */}
        <header className="no-print sticky top-0 z-30 bg-white/90 dark:bg-surface-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 safe-top">
          <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-2">
            {/* Mobile Brand */}
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="md:hidden w-9 h-9 rounded-xl bg-gradient-to-br from-brand-400 to-brand-600 flex items-center justify-center text-slate-950 font-black text-base shadow-sm overflow-hidden shrink-0">
                {dataset.settings.logo_data_url ? (
                  <img
                    src={dataset.settings.logo_data_url}
                    alt={restaurantName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>ك</span>
                )}
              </div>
              <div className="min-w-0">
                <h2 className="text-base md:text-lg font-black text-slate-900 dark:text-white truncate">
                  {allNavItems.find((n) => n.id === activeTab)?.label || restaurantName}
                </h2>
                <p className="md:hidden text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                  {restaurantName}
                </p>
              </div>
            </div>

            {/* Header Actions */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void syncNow(false)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-all active:scale-95 ${pill.cls}`}
                title="مزامنة الآن"
              >
                {pill.icon}
                <span className="hidden xs:inline sm:inline">{pill.label}</span>
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-surface-800 border border-slate-200 dark:border-slate-700/70 flex items-center justify-center text-slate-700 dark:text-brand-400 active:scale-95 transition-all"
                aria-label="تبديل المظهر"
                title={theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'}
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              {dataset.settings.pin_enabled && (
                <button
                  type="button"
                  onClick={lockApp}
                  className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-surface-800 border border-slate-200 dark:border-slate-700/70 flex items-center justify-center text-slate-700 dark:text-slate-200 active:scale-95 transition-all"
                  aria-label="قفل المنظومة"
                  title="قفل المنظومة"
                >
                  <Lock className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Instant PWA Update Banner */}
          {pwaUpdateReady && (
            <div className="bg-emerald-600 text-white px-4 py-2 text-xs font-bold flex items-center justify-between gap-3">
              <span>يتوفر تحديث جديد للتطبيق — اضغط لتفعيله فوراً</span>
              <button
                type="button"
                onClick={applyPwaUpdate}
                className="px-3 py-1 rounded-lg bg-white text-emerald-700 font-black shrink-0"
              >
                تحديث الآن
              </button>
            </div>
          )}
        </header>

        {/* Page Container */}
        <main className="flex-1 w-full max-w-5xl mx-auto px-3.5 sm:px-6 pt-4 pb-24 md:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-surface-900/95 backdrop-blur-lg border-t border-slate-200 dark:border-slate-800 safe-bottom">
        <div className="grid grid-cols-5 h-16 px-1">
          {[
            { id: 'dashboard' as ActiveTab, label: 'الرئيسية', icon: LayoutDashboard },
            { id: 'sales' as ActiveTab, label: 'المبيعات', icon: TrendingUp },
            { id: 'purchases' as ActiveTab, label: 'المشتريات', icon: ShoppingBag },
            { id: 'closing' as ActiveTab, label: 'التقفيل', icon: ClipboardCheck },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id && !moreOpen;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl transition-all ${
                  active
                    ? 'text-brand-600 dark:text-brand-400 font-black'
                    : 'text-slate-500 dark:text-slate-400 font-semibold'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'scale-110' : ''}`} />
                <span className="text-[11px] leading-none">{item.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className={`relative flex flex-col items-center justify-center gap-1 rounded-xl transition-all ${
              moreOpen || isMoreActive
                ? 'text-brand-600 dark:text-brand-400 font-black'
                : 'text-slate-500 dark:text-slate-400 font-semibold'
            }`}
          >
            <LayoutGrid className={`w-5 h-5 ${moreOpen || isMoreActive ? 'scale-110' : ''}`} />
            <span className="text-[11px] leading-none">الأقسام</span>
            {moreBadgeTotal > 0 && (
              <span className="absolute top-1.5 left-1/2 -translate-x-4 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center">
                {moreBadgeTotal}
              </span>
            )}
          </button>
        </div>
      </nav>

      {/* Mobile "الأقسام" Drawer Sheet */}
      {moreOpen && (
        <div
          className="no-print md:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full rounded-t-3xl bg-white dark:bg-surface-900 border-t border-slate-200 dark:border-slate-800 p-5 pb-8 safe-bottom shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-black text-slate-900 dark:text-white">باقي أقسام المنظومة</h3>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="p-2 rounded-xl bg-slate-100 dark:bg-surface-800 text-slate-500"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {allNavItems
                .filter((n) => moreTabs.includes(n.id))
                .map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigate(item.id)}
                      className={`relative flex flex-col items-start gap-2.5 p-4 rounded-2xl border text-right transition-all active:scale-[0.98] ${
                        active
                          ? 'bg-brand-500/15 border-brand-500 text-brand-700 dark:text-brand-300'
                          : 'bg-slate-50 dark:bg-surface-800 border-slate-200 dark:border-slate-700/70 text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      <div className="w-10 h-10 rounded-xl bg-white dark:bg-surface-900 border border-slate-200/70 dark:border-slate-700 flex items-center justify-center text-brand-600 dark:text-brand-400">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-sm font-bold leading-snug">{item.label}</span>
                      {item.badge ? (
                        <span className="absolute top-3 left-3 px-2 py-0.5 rounded-full bg-rose-500 text-white text-[11px] font-black">
                          {item.badge}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
