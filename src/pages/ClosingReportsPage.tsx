import React, { useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  Lock,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { useApp } from '../context/AppContext';
import { exportFinancialExcel, printOrShareArabicReport } from '../services/exportService';
import type { DailyClosingRecord } from '../types';
import { calculateFinancialSummary } from '../utils/calculations';
import {
  formatArabicDate,
  formatArabicMonth,
  formatMoney,
  formatTimeArabic,
  getCurrentMonthISO,
  getMonthEndISO,
  getTodayISO,
  parsePositiveNumber,
  roundMoney,
} from '../utils/format';

export const ClosingReportsPage: React.FC = () => {
  const { dataset, saveDailyClosing, deleteDailyClosing, showToast } = useApp();
  const currency = dataset.settings.currency || 'د.ل';

  const [subTab, setSubTab] = useState<'closing' | 'archive' | 'reports'>('closing');

  // Daily closing controls
  const [closingDate, setClosingDate] = useState(getTodayISO());
  const [actualCashRaw, setActualCashRaw] = useState('');
  const [closingNote, setClosingNote] = useState('');
  const [viewingClosing, setViewingClosing] = useState<DailyClosingRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DailyClosingRecord | null>(null);

  // Reports controls
  const [reportMode, setReportMode] = useState<'daily' | 'monthly' | 'custom'>('monthly');
  const [reportDay, setReportDay] = useState(getTodayISO());
  const [reportMonth, setReportMonth] = useState(getCurrentMonthISO());
  const [reportStart, setReportStart] = useState(`${getCurrentMonthISO()}-01`);
  const [reportEnd, setReportEnd] = useState(getTodayISO());
  const [exporting, setExporting] = useState(false);

  const daySummary = useMemo(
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
        closingDate,
        closingDate
      ),
    [dataset, closingDate]
  );

  const existingClosingForDate = useMemo(
    () => dataset.daily_closings.find((c) => !c.deleted_at && c.closing_date === closingDate) || null,
    [dataset.daily_closings, closingDate]
  );

  const actualCashNum = actualCashRaw.trim() === '' ? null : parsePositiveNumber(actualCashRaw);
  const cashDifference =
    actualCashNum !== null && Number.isFinite(actualCashNum)
      ? roundMoney(actualCashNum - daySummary.expectedDrawerCash)
      : null;

  const handleCloseDay = async () => {
    await saveDailyClosing({
      closing_date: closingDate,
      sales_cash: daySummary.salesCash,
      sales_card: daySummary.salesCard,
      sales_presto: daySummary.salesPresto,
      total_sales: daySummary.totalSales,
      total_purchases: daySummary.totalPurchases,
      purchases_cash: daySummary.purchasesCash,
      salaries_paid: daySummary.salariesPaid,
      salaries_cash: daySummary.salariesCash,
      rents_paid: daySummary.rentsPaid,
      rents_cash: daySummary.rentsCash,
      total_losses: daySummary.totalLosses,
      expected_drawer_cash: daySummary.expectedDrawerCash,
      actual_drawer_cash: actualCashNum !== null && Number.isFinite(actualCashNum) ? actualCashNum : null,
      cash_difference: cashDifference,
      net_profit: daySummary.netProfit,
      note: closingNote.trim(),
    });
    setActualCashRaw('');
    setClosingNote('');
  };

  const archiveList = useMemo(
    () =>
      dataset.daily_closings
        .filter((c) => !c.deleted_at)
        .sort((a, b) => b.closing_date.localeCompare(a.closing_date)),
    [dataset.daily_closings]
  );

  // Report period resolution
  const reportRange = useMemo(() => {
    if (reportMode === 'daily') {
      return {
        start: reportDay,
        end: reportDay,
        label: `التقرير اليومي (${formatArabicDate(reportDay)})`,
      };
    }
    if (reportMode === 'monthly') {
      return {
        start: `${reportMonth}-01`,
        end: getMonthEndISO(reportMonth),
        label: `التقرير الشهري (${formatArabicMonth(reportMonth)})`,
      };
    }
    const s = reportStart <= reportEnd ? reportStart : reportEnd;
    const e = reportStart <= reportEnd ? reportEnd : reportStart;
    return {
      start: s,
      end: e,
      label: `تقرير فترة (${s} إلى ${e})`,
    };
  }, [reportMode, reportDay, reportMonth, reportStart, reportEnd]);

  const reportSummary = useMemo(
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
        reportRange.start,
        reportRange.end
      ),
    [dataset, reportRange.start, reportRange.end]
  );

  const handleExportExcel = async () => {
    setExporting(true);
    try {
      await exportFinancialExcel(
        dataset,
        reportSummary,
        reportRange.start,
        reportRange.end,
        reportRange.label
      );
      showToast('تم تجهيز وتصدير ملف إكسل بنجاح', 'success');
    } catch {
      showToast('تعذر تصدير ملف إكسل — حاول مرة أخرى', 'error');
    } finally {
      setExporting(false);
    }
  };

  const handlePrintPdf = async () => {
    setExporting(true);
    try {
      await printOrShareArabicReport(
        dataset,
        reportSummary,
        reportRange.start,
        reportRange.end,
        reportRange.label
      );
    } catch {
      showToast('تعذر فتح التقرير للطباعة', 'error');
    } finally {
      setExporting(false);
    }
  };

  const handlePrintArchivedDay = async (c: DailyClosingRecord) => {
    const snapSummary = calculateFinancialSummary(
      {
        sales: dataset.sales,
        purchases: dataset.purchases,
        salaryPayments: dataset.salary_payments,
        salaryDeductions: dataset.salary_deductions,
        rents: dataset.rents,
        losses: dataset.losses,
      },
      c.closing_date,
      c.closing_date
    );
    await printOrShareArabicReport(
      dataset,
      {
        ...snapSummary,
        salesCash: c.sales_cash,
        salesCard: c.sales_card,
        salesPresto: c.sales_presto,
        totalSales: c.total_sales,
        totalPurchases: c.total_purchases,
        salariesPaid: c.salaries_paid,
        rentsPaid: c.rents_paid,
        totalLosses: c.total_losses,
        expectedDrawerCash: c.expected_drawer_cash,
        netProfit: c.net_profit,
      },
      c.closing_date,
      c.closing_date,
      `تقفيل يوم ${formatArabicDate(c.closing_date)}`
    );
  };

  return (
    <div className="space-y-4">
      {/* Sub Tabs */}
      <div className="grid grid-cols-3 gap-2">
        {(
          [
            { id: 'closing', label: 'تسكير اليوم', icon: ClipboardCheck },
            { id: 'archive', label: `الأرشيف (${archiveList.length})`, icon: Archive },
            { id: 'reports', label: 'التقارير والتصدير', icon: FileText },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`flex items-center justify-center gap-1.5 py-3 px-2 rounded-2xl text-xs sm:text-sm font-black transition-all ${
                active
                  ? 'bg-brand-500 text-slate-950 shadow-sm'
                  : 'bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: DAILY CLOSING */}
      {subTab === 'closing' && (
        <div className="space-y-4">
          <div className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3 shadow-card dark:shadow-card-dark">
            <div>
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400">تاريخ التقفيل</p>
              <p className="text-sm font-black text-slate-900 dark:text-white">
                {formatArabicDate(closingDate)}
              </p>
            </div>
            <input
              type="date"
              value={closingDate}
              onChange={(e) => setClosingDate(e.target.value)}
              className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-3.5 py-2 text-sm font-bold text-slate-900 dark:text-white"
            />
          </div>

          {existingClosingForDate && (
            <div className="rounded-2xl bg-emerald-500/15 border border-emerald-500/40 p-3.5 flex items-center gap-2.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
              <Lock className="w-4 h-4 shrink-0" />
              <span>
                تم تسكير هذا اليوم مسبقاً الساعة {formatTimeArabic(existingClosingForDate.closed_at)} — يمكنك
                تحديث نسخة التقفيل بالأسفل إذا قمت بتعديل أي رقم.
              </span>
            </div>
          )}

          {/* Live Daily Closing Sheet */}
          <div className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-card dark:shadow-card-dark space-y-4">
            {/* Drawer Cash Highlight */}
            <div className="rounded-2xl bg-gradient-to-l from-brand-500 to-amber-600 p-4 text-slate-950 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-black opacity-85">إجمالي الكاش المفترض في الدرج</p>
                <p className="text-2xl sm:text-3xl font-black tabular-nums mt-0.5">
                  {formatMoney(daySummary.expectedDrawerCash, currency)}
                </p>
                <p className="text-[11px] font-bold opacity-80 mt-0.5">
                  مبيعات الكاش − مصروفات الكاش المسجلة اليوم
                </p>
              </div>
              <ClipboardCheck className="w-9 h-9 opacity-80 shrink-0" />
            </div>

            {/* Detailed Rows */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-emerald-500/10 p-3">
                <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">مبيعات كاش</p>
                <p className="text-base font-black text-emerald-700 dark:text-emerald-300 tabular-nums">
                  {formatMoney(daySummary.salesCash, currency)}
                </p>
              </div>
              <div className="rounded-2xl bg-sky-500/10 p-3">
                <p className="text-[11px] font-bold text-sky-700 dark:text-sky-400">مبيعات بطاقة</p>
                <p className="text-base font-black text-sky-700 dark:text-sky-300 tabular-nums">
                  {formatMoney(daySummary.salesCard, currency)}
                </p>
              </div>
              <div className="rounded-2xl bg-violet-500/10 p-3">
                <p className="text-[11px] font-bold text-violet-700 dark:text-violet-400">مبيعات بريستو</p>
                <p className="text-base font-black text-violet-700 dark:text-violet-300 tabular-nums">
                  {formatMoney(daySummary.salesPresto, currency)}
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-surface-800 p-3">
                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">إجمالي المبيعات</p>
                <p className="text-base font-black text-slate-900 dark:text-white tabular-nums">
                  {formatMoney(daySummary.totalSales, currency)}
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-surface-800 p-3">
                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">المشتريات</p>
                <p className="text-base font-black text-slate-900 dark:text-white tabular-nums">
                  {formatMoney(daySummary.totalPurchases, currency)}
                </p>
              </div>
              <div className="rounded-2xl bg-rose-500/10 p-3">
                <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">الخسائر</p>
                <p className="text-base font-black text-rose-600 dark:text-rose-400 tabular-nums">
                  {formatMoney(daySummary.totalLosses, currency)}
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-surface-800 p-3">
                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">مرتبات مصروفة اليوم</p>
                <p className="text-base font-black text-slate-900 dark:text-white tabular-nums">
                  {formatMoney(daySummary.salariesPaid, currency)}
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-surface-800 p-3">
                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">إيجارات مدفوعة اليوم</p>
                <p className="text-base font-black text-slate-900 dark:text-white tabular-nums">
                  {formatMoney(daySummary.rentsPaid, currency)}
                </p>
              </div>
              <div
                className={`rounded-2xl p-3 ${
                  daySummary.netProfit >= 0
                    ? 'bg-emerald-600 text-white'
                    : 'bg-rose-600 text-white'
                }`}
              >
                <p className="text-[11px] font-bold opacity-90">صافي اليوم</p>
                <p className="text-base font-black tabular-nums">
                  {formatMoney(daySummary.netProfit, currency)}
                </p>
              </div>
            </div>

            {/* Optional actual cash count & note */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  الكاش الفعلي المعدود بالدرج (اختياري)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={actualCashRaw}
                  onChange={(e) => setActualCashRaw(e.target.value)}
                  placeholder={`المفترض: ${daySummary.expectedDrawerCash}`}
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-3.5 py-2.5 text-base font-black text-slate-900 dark:text-white tabular-nums"
                />
                {cashDifference !== null && (
                  <p
                    className={`mt-1 text-xs font-black ${
                      Math.abs(cashDifference) < 0.01
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : cashDifference > 0
                          ? 'text-sky-600 dark:text-sky-400'
                          : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {Math.abs(cashDifference) < 0.01
                      ? 'الدرج مطابق تماماً (فارق 0 د.ل)'
                      : cashDifference > 0
                        ? `زيادة في الدرج: +${formatMoney(cashDifference, currency)}`
                        : `عجز في الدرج: ${formatMoney(cashDifference, currency)}`}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  ملاحظة التقفيل (اختياري)
                </label>
                <input
                  type="text"
                  value={closingNote}
                  onChange={(e) => setClosingNote(e.target.value)}
                  placeholder="مثلاً: تم تسليم الكاش للإدارة"
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleCloseDay()}
              className="w-full py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-base flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/25 active:scale-[0.99] transition-all"
            >
              <CheckCircle2 className="w-5 h-5" />
              <span>
                {existingClosingForDate ? 'تحديث واعتماد تسكير اليوم' : 'اعتماد وتسكير حسبة اليوم'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: CLOSINGS ARCHIVE */}
      {subTab === 'archive' && (
        <div className="space-y-3">
          {archiveList.length === 0 ? (
            <div className="rounded-3xl bg-white dark:bg-surface-900 border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm font-bold text-slate-500">
              أرشيف التقفيلات فارغ — اضغط «اعتماد وتسكير حسبة اليوم» لحفظ أول تقفيل
            </div>
          ) : (
            archiveList.map((c) => (
              <div
                key={c.id}
                onClick={() => setViewingClosing(c)}
                className="cursor-pointer rounded-3xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm hover:border-brand-500/50 transition-all"
              >
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-xl bg-brand-500/15 text-brand-600 dark:text-brand-400 flex items-center justify-center">
                      <Lock className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-sm font-black text-slate-900 dark:text-white">
                        {formatArabicDate(c.closing_date)}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        وقت التقفيل: {formatTimeArabic(c.closed_at)}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-xl text-xs font-black tabular-nums ${
                      c.net_profit >= 0
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                        : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    الصافي: {formatMoney(c.net_profit, currency)}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="rounded-xl bg-slate-50 dark:bg-surface-800 p-2">
                    <span className="block text-[10px] text-slate-500">المبيعات</span>
                    <span className="font-black text-slate-900 dark:text-white tabular-nums">
                      {formatMoney(c.total_sales, currency)}
                    </span>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-surface-800 p-2">
                    <span className="block text-[10px] text-slate-500">كاش الدرج</span>
                    <span className="font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {formatMoney(c.expected_drawer_cash, currency)}
                    </span>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-surface-800 p-2">
                    <span className="block text-[10px] text-slate-500">المشتريات والخسائر</span>
                    <span className="font-black text-rose-600 dark:text-rose-400 tabular-nums">
                      {formatMoney(c.total_purchases + c.total_losses, currency)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: REPORTS & EXPORTS */}
      {subTab === 'reports' && (
        <div className="space-y-4">
          <div className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-card dark:shadow-card-dark space-y-4">
            <h3 className="text-base font-black text-slate-900 dark:text-white">إعداد التقرير المالي والتصدير</h3>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'daily', label: 'تقرير يومي' },
                  { id: 'monthly', label: 'تقرير شهري' },
                  { id: 'custom', label: 'فترة مخصصة' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setReportMode(m.id)}
                  className={`py-2.5 rounded-2xl text-xs sm:text-sm font-black ${
                    reportMode === m.id
                      ? 'bg-brand-500 text-slate-950'
                      : 'bg-slate-100 dark:bg-surface-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {reportMode === 'daily' && (
              <input
                type="date"
                value={reportDay}
                onChange={(e) => setReportDay(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-4 py-3 text-sm font-bold text-slate-900 dark:text-white"
              />
            )}

            {reportMode === 'monthly' && (
              <input
                type="month"
                value={reportMonth}
                onChange={(e) => setReportMonth(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-4 py-3 text-sm font-bold text-slate-900 dark:text-white"
              />
            )}

            {reportMode === 'custom' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">من تاريخ</label>
                  <input
                    type="date"
                    value={reportStart}
                    onChange={(e) => setReportStart(e.target.value)}
                    className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-3 py-2.5 text-sm font-bold text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">إلى تاريخ</label>
                  <input
                    type="date"
                    value={reportEnd}
                    onChange={(e) => setReportEnd(e.target.value)}
                    className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-3 py-2.5 text-sm font-bold text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            )}

            {/* Statement Preview */}
            <div className="rounded-2xl bg-slate-50 dark:bg-surface-800 border border-slate-200/80 dark:border-slate-700 p-4 space-y-2.5 text-sm">
              <p className="font-black text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-700 pb-2">
                {reportRange.label}
              </p>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-300">إجمالي المبيعات (كاش / بطاقة / بريستو)</span>
                <span className="font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {formatMoney(reportSummary.totalSales, currency)}
                </span>
              </div>
              <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400 pr-3">
                <span>كاش: {formatMoney(reportSummary.salesCash, currency)}</span>
                <span>بطاقة: {formatMoney(reportSummary.salesCard, currency)}</span>
                <span>بريستو: {formatMoney(reportSummary.salesPresto, currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-300">إجمالي المشتريات</span>
                <span className="font-bold tabular-nums">{formatMoney(reportSummary.totalPurchases, currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-300">المرتبات الصافية المدفوعة</span>
                <span className="font-bold tabular-nums">{formatMoney(reportSummary.salariesPaid, currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-300">الإيجارات والمصاريف المدفوعة</span>
                <span className="font-bold tabular-nums">{formatMoney(reportSummary.rentsPaid, currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-300">إجمالي الخسائر</span>
                <span className="font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                  {formatMoney(reportSummary.totalLosses, currency)}
                </span>
              </div>
              <div className="flex justify-between pt-2.5 border-t border-slate-200 dark:border-slate-700 text-base font-black">
                <span>{reportSummary.netProfit >= 0 ? 'صافي المربح' : 'صافي الخسارة'}</span>
                <span
                  className={`tabular-nums ${
                    reportSummary.netProfit >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {formatMoney(reportSummary.netProfit, currency)}
                </span>
              </div>
            </div>

            {/* Export Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={exporting}
                onClick={() => void handlePrintPdf()}
                className="py-3.5 px-4 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-md active:scale-[0.98] transition-all disabled:opacity-60"
              >
                <Printer className="w-5 h-5" />
                <span>تقرير للطباعة / حفظ كملف</span>
              </button>

              <button
                type="button"
                disabled={exporting}
                onClick={() => void handleExportExcel()}
                className="py-3.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm flex items-center justify-center gap-2 shadow-md active:scale-[0.98] transition-all disabled:opacity-60"
              >
                <FileSpreadsheet className="w-5 h-5" />
                <span>تصدير إكسل شامل</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Archived Closing Snapshot Modal */}
      {viewingClosing && (
        <div
          className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setViewingClosing(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  تقفيل {formatArabicDate(viewingClosing.closing_date)}
                </h3>
                <p className="text-xs text-slate-500">
                  تم الاعتماد الساعة {formatTimeArabic(viewingClosing.closed_at)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingClosing(null)}
                className="p-2 rounded-xl bg-slate-100 dark:bg-surface-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-sm">
              {[
                ['مبيعات نقدي (كاش)', viewingClosing.sales_cash],
                ['مبيعات بطاقة مصرفية', viewingClosing.sales_card],
                ['مبيعات بريستو', viewingClosing.sales_presto],
                ['إجمالي المبيعات', viewingClosing.total_sales],
                ['إجمالي المشتريات', viewingClosing.total_purchases],
                ['المرتبات المدفوعة', viewingClosing.salaries_paid],
                ['الإيجارات المدفوعة', viewingClosing.rents_paid],
                ['إجمالي الخسائر', viewingClosing.total_losses],
                ['الكاش المفترض بالدرج', viewingClosing.expected_drawer_cash],
              ].map(([label, val]) => (
                <div
                  key={String(label)}
                  className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800"
                >
                  <span className="text-slate-600 dark:text-slate-300 font-semibold">{label}</span>
                  <span className="font-black text-slate-900 dark:text-white tabular-nums">
                    {formatMoney(Number(val), currency)}
                  </span>
                </div>
              ))}

              {viewingClosing.actual_drawer_cash !== null && (
                <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-300 font-semibold">الكاش الفعلي المعدود</span>
                  <span className="font-black tabular-nums">
                    {formatMoney(viewingClosing.actual_drawer_cash, currency)}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between pt-2 text-base font-black">
                <span>صافي اليوم</span>
                <span
                  className={`tabular-nums ${
                    viewingClosing.net_profit >= 0 ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {formatMoney(viewingClosing.net_profit, currency)}
                </span>
              </div>

              {viewingClosing.note && (
                <p className="rounded-xl bg-slate-50 dark:bg-surface-800 p-3 text-xs text-slate-600 dark:text-slate-300">
                  ملاحظة: {viewingClosing.note}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => void handlePrintArchivedDay(viewingClosing)}
                className="flex-1 py-3 rounded-2xl bg-brand-500 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5"
              >
                <Printer className="w-4 h-4" />
                طباعة التقفيل
              </button>
              <button
                type="button"
                onClick={() => {
                  setDeleteTarget(viewingClosing);
                  setViewingClosing(null);
                }}
                className="px-4 py-3 rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400 font-black text-xs flex items-center gap-1"
              >
                <Trash2 className="w-4 h-4" />
                حذف
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="حذف تقفيل من الأرشيف"
        message={
          deleteTarget
            ? `هل تريد حذف سجل تقفيل يوم ${formatArabicDate(deleteTarget.closing_date)} من الأرشيف؟`
            : ''
        }
        confirmLabel="حذف"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteDailyClosing(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
};
