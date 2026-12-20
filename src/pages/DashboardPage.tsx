import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpLeft,
  Banknote,
  Building2,
  Calendar,
  ClipboardCheck,
  CreditCard,
  Package,
  Plus,
  ShoppingBag,
  Smartphone,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { DateRangePreset } from '../types';
import { calculateFinancialSummary, resolveDateRange } from '../utils/calculations';
import { formatArabicDate, formatMoney, formatNumber, getMonthStartISO, getTodayISO } from '../utils/format';

export const DashboardPage: React.FC = () => {
  const { dataset, setActiveTab } = useApp();
  const [preset, setPreset] = useState<DateRangePreset>('today');
  const [customStart, setCustomStart] = useState(getMonthStartISO());
  const [customEnd, setCustomEnd] = useState(getTodayISO());

  const { start, end } = useMemo(
    () => resolveDateRange(preset, customStart, customEnd),
    [preset, customStart, customEnd]
  );

  const summary = useMemo(
    () =>
      calculateFinancialSummary(
        {
          sales: dataset.sales,
          purchases: dataset.purchases,
          salaryPayments: dataset.salary_payments,
          salaryDeductions: dataset.salary_deductions,
          rents: dataset.rents,
          losses: dataset.losses,
        },
        start,
        end
      ),
    [dataset, start, end]
  );

  const lowStockItems = useMemo(
    () =>
      dataset.inventory_items.filter(
        (i) => !i.deleted_at && Number(i.current_quantity) <= Number(i.min_threshold)
      ),
    [dataset.inventory_items]
  );

  const todayClosed = useMemo(() => {
    const today = getTodayISO();
    return dataset.daily_closings.some((c) => !c.deleted_at && c.closing_date === today);
  }, [dataset.daily_closings]);

  const currency = dataset.settings.currency || 'د.ل';
  const isProfit = summary.netProfit >= 0;

  const salesChannels = [
    {
      key: 'cash',
      label: 'نقدي (كاش)',
      amount: summary.salesCash,
      icon: Banknote,
      color: 'text-emerald-600 dark:text-emerald-400',
      bar: 'bg-emerald-500',
      bg: 'bg-emerald-500/10',
    },
    {
      key: 'card',
      label: 'بطاقة مصرفية',
      amount: summary.salesCard,
      icon: CreditCard,
      color: 'text-sky-600 dark:text-sky-400',
      bar: 'bg-sky-500',
      bg: 'bg-sky-500/10',
    },
    {
      key: 'presto',
      label: 'بريستو',
      amount: summary.salesPresto,
      icon: Smartphone,
      color: 'text-violet-600 dark:text-violet-400',
      bar: 'bg-violet-500',
      bg: 'bg-violet-500/10',
    },
  ];

  return (
    <div className="space-y-4">
      {/* Date Range Filter */}
      <section className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-3 shadow-card dark:shadow-card-dark">
        <div className="grid grid-cols-4 gap-1.5">
          {(
            [
              { id: 'today', label: 'اليوم' },
              { id: 'week', label: 'هذا الأسبوع' },
              { id: 'month', label: 'هذا الشهر' },
              { id: 'custom', label: 'فترة مخصصة' },
            ] as Array<{ id: DateRangePreset; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPreset(item.id)}
              className={`py-2.5 px-2 rounded-2xl text-xs sm:text-sm font-bold transition-all ${
                preset === item.id
                  ? 'bg-brand-500 text-slate-950 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-surface-800'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {preset === 'custom' ? (
          <div className="grid grid-cols-2 gap-2.5 mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                من تاريخ
              </label>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-3 py-2 text-xs font-bold text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                إلى تاريخ
              </label>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-3 py-2 text-xs font-bold text-slate-900 dark:text-white"
              />
            </div>
          </div>
        ) : (
          <div className="mt-2.5 px-1 flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-brand-500" />
              {start === end ? formatArabicDate(start) : `${formatArabicDate(start)} — ${formatArabicDate(end)}`}
            </span>
            {todayClosed && preset === 'today' && (
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold">
                تم تسكير اليوم
              </span>
            )}
          </div>
        )}
      </section>

      {/* Highlighted Hero Card: Net Profit / Loss */}
      <section
        className={`relative overflow-hidden rounded-3xl p-5 sm:p-6 text-white shadow-xl ${
          isProfit
            ? 'bg-gradient-to-bl from-emerald-600 via-emerald-700 to-teal-900'
            : 'bg-gradient-to-bl from-rose-600 via-rose-700 to-red-950'
        }`}
      >
        <div className="absolute -left-10 -top-10 w-40 h-40 rounded-full bg-white/10 blur-2xl pointer-events-none" />
        <div className="relative z-10 flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur text-xs font-bold mb-2.5">
              {isProfit ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
              <span>{isProfit ? 'صافي المربح' : 'صافي الخسارة'}</span>
            </div>
            <div className="text-3xl sm:text-4xl font-black tracking-tight tabular-nums">
              {formatMoney(summary.netProfit, currency)}
            </div>
            <p className="mt-2 text-xs text-white/85 font-semibold leading-relaxed">
              المبيعات ({formatNumber(summary.totalSales)}) − (المشتريات {formatNumber(summary.totalPurchases)} +
              المرتبات {formatNumber(summary.salariesPaid)} + الإيجارات {formatNumber(summary.rentsPaid)} +
              الخسائر {formatNumber(summary.totalLosses)})
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
            <Wallet className="w-6 h-6 text-white" />
          </div>
        </div>

        {/* Drawer Cash Quick Strip */}
        <div className="relative z-10 mt-4 pt-3.5 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-white/85 font-semibold">الكاش المفترض في الدرج (خلال الفترة):</span>
          <span className="font-black text-sm tabular-nums bg-black/20 px-3 py-1 rounded-xl">
            {formatMoney(summary.expectedDrawerCash, currency)}
          </span>
        </div>
      </section>

      {/* Quick-Action Buttons */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <button
          type="button"
          onClick={() => setActiveTab('sales')}
          className="flex items-center justify-center gap-2 py-3.5 px-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs sm:text-sm shadow-md shadow-emerald-600/20 active:scale-[0.98] transition-all"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>تسجيل مبيعات</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('purchases')}
          className="flex items-center justify-center gap-2 py-3.5 px-3 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-black text-xs sm:text-sm shadow-md shadow-sky-600/20 active:scale-[0.98] transition-all"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>تسجيل مشتريات</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('losses')}
          className="flex items-center justify-center gap-2 py-3.5 px-3 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs sm:text-sm shadow-md shadow-rose-600/20 active:scale-[0.98] transition-all"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>تسجيل خسارة</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('closing')}
          className="flex items-center justify-center gap-2 py-3.5 px-3 rounded-2xl bg-brand-500 hover:bg-brand-600 text-slate-950 font-black text-xs sm:text-sm shadow-md shadow-brand-500/20 active:scale-[0.98] transition-all"
        >
          <ClipboardCheck className="w-4 h-4 shrink-0" />
          <span>تسكير حسبة اليوم</span>
        </button>
      </section>

      {/* Low Stock Alert Banner */}
      {lowStockItems.length > 0 && (
        <button
          type="button"
          onClick={() => setActiveTab('inventory')}
          className="w-full rounded-2xl bg-amber-500/15 dark:bg-amber-500/10 border border-amber-500/40 p-3.5 flex items-center justify-between gap-3 text-right hover:bg-amber-500/20 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Package className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-black text-amber-800 dark:text-amber-300">
                تنبيه نواقص المخزون ({lowStockItems.length})
              </p>
              <p className="text-xs text-amber-700/90 dark:text-amber-200/80 truncate">
                {lowStockItems.map((i) => i.name).join('، ')}
              </p>
            </div>
          </div>
          <ArrowUpLeft className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
        </button>
      )}

      {/* Total Sales KPI Card with Channel Breakdown */}
      <section className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-card dark:shadow-card-dark">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400">إجمالي المبيعات</p>
              <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                {formatMoney(summary.totalSales, currency)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('sales')}
            className="text-xs font-bold text-brand-600 dark:text-brand-400 hover:underline flex items-center gap-1"
          >
            <span>التفاصيل</span>
            <ArrowDownLeft className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {salesChannels.map((ch) => {
            const Icon = ch.icon;
            const pct = summary.totalSales > 0 ? Math.round((ch.amount / summary.totalSales) * 100) : 0;
            return (
              <div
                key={ch.key}
                className="rounded-2xl bg-slate-50 dark:bg-surface-800/80 border border-slate-200/60 dark:border-slate-700/60 p-3.5"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300">
                    <span className={`w-6 h-6 rounded-lg flex items-center justify-center ${ch.bg} ${ch.color}`}>
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                    {ch.label}
                  </span>
                  <span className="text-[11px] font-black text-slate-400">{pct}%</span>
                </div>
                <p className={`text-lg font-black tabular-nums ${ch.color}`}>
                  {formatMoney(ch.amount, currency)}
                </p>
                <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 dark:bg-surface-700 overflow-hidden">
                  <div className={`h-full rounded-full ${ch.bar}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Secondary KPI Cards Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Purchases */}
        <button
          type="button"
          onClick={() => setActiveTab('purchases')}
          className="text-right rounded-3xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-card dark:shadow-card-dark hover:border-sky-500/50 transition-all"
        >
          <div className="w-10 h-10 rounded-2xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center mb-3">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">إجمالي المشتريات</p>
          <p className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tabular-nums">
            {formatMoney(summary.totalPurchases, currency)}
          </p>
          <p className="mt-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            كاش: {formatNumber(summary.purchasesCash)} • بطاقة: {formatNumber(summary.purchasesCard)}
          </p>
        </button>

        {/* Salaries Paid + Deductions */}
        <button
          type="button"
          onClick={() => setActiveTab('salaries')}
          className="text-right rounded-3xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-card dark:shadow-card-dark hover:border-indigo-500/50 transition-all"
        >
          <div className="w-10 h-10 rounded-2xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-3">
            <Users className="w-5 h-5" />
          </div>
          <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">المرتبات المدفوعة</p>
          <p className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tabular-nums">
            {formatMoney(summary.salariesPaid, currency)}
          </p>
          <p className="mt-1.5 text-[11px] font-bold text-amber-600 dark:text-amber-400">
            الخصومات والسلف: {formatMoney(summary.salariesDeductions, currency)}
          </p>
        </button>

        {/* Rents & Expenses */}
        <button
          type="button"
          onClick={() => setActiveTab('rents')}
          className="text-right rounded-3xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-card dark:shadow-card-dark hover:border-amber-500/50 transition-all"
        >
          <div className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-3">
            <Building2 className="w-5 h-5" />
          </div>
          <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">الإيجارات والمصاريف</p>
          <p className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tabular-nums">
            {formatMoney(summary.rentsPaid, currency)}
          </p>
          <p className="mt-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {summary.rentsDue > 0 ? `مستحق غير مدفوع: ${formatNumber(summary.rentsDue)}` : 'لا توجد مستحقات معلقة'}
          </p>
        </button>

        {/* Losses */}
        <button
          type="button"
          onClick={() => setActiveTab('losses')}
          className="text-right rounded-3xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-card dark:shadow-card-dark hover:border-rose-500/50 transition-all"
        >
          <div className="w-10 h-10 rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center mb-3">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">إجمالي الخسائر</p>
          <p className="text-lg sm:text-xl font-black text-rose-600 dark:text-rose-400 tabular-nums">
            {formatMoney(summary.totalLosses, currency)}
          </p>
          <p className="mt-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            تُخصم تلقائياً من المربح
          </p>
        </button>
      </section>
    </div>
  );
};
