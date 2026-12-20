import React, { useMemo, useState } from 'react';
import { Banknote, Check, CreditCard, Edit3, Filter, Plus, Smartphone, Trash2, X } from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { useApp } from '../context/AppContext';
import type { PaymentChannel, SaleRecord } from '../types';
import {
  CHANNEL_LABELS,
  formatMoney,
  formatShortDate,
  getMonthStartISO,
  getTodayISO,
  parsePositiveNumber,
} from '../utils/format';

const QUICK_NOTES = ['وردية الصبح', 'وردية المساء', 'إجمالي اليوم', 'توصيل بريستو'];

export const SalesPage: React.FC = () => {
  const { dataset, addSale, updateSale, deleteSale, showToast } = useApp();
  const currency = dataset.settings.currency || 'د.ل';

  // Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [amountRaw, setAmountRaw] = useState('');
  const [channel, setChannel] = useState<PaymentChannel>('cash');
  const [date, setDate] = useState(getTodayISO());
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Filter state
  const [filterChannel, setFilterChannel] = useState<'all' | PaymentChannel>('all');
  const [filterDateMode, setFilterDateMode] = useState<'today' | 'month' | 'all' | 'specific'>('today');
  const [specificDate, setSpecificDate] = useState(getTodayISO());
  const [deleteTarget, setDeleteTarget] = useState<SaleRecord | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setAmountRaw('');
    setNote('');
    setDate(getTodayISO());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parsePositiveNumber(amountRaw);
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast('يرجى إدخال مبلغ صحيح أكبر من صفر', 'error');
      return;
    }

    setSubmitting(true);
    try {
      if (editingId) {
        await updateSale(editingId, { amount, channel, date, note });
      } else {
        await addSale({ amount, channel, date, note });
      }
      resetForm();
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (sale: SaleRecord) => {
    setEditingId(sale.id);
    setAmountRaw(String(sale.amount));
    setChannel(sale.channel);
    setDate(sale.date);
    setNote(sale.note);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const filteredSales = useMemo(() => {
    const today = getTodayISO();
    const monthStart = getMonthStartISO(today);
    return dataset.sales
      .filter((s) => !s.deleted_at)
      .filter((s) => (filterChannel === 'all' ? true : s.channel === filterChannel))
      .filter((s) => {
        if (filterDateMode === 'today') return s.date === today;
        if (filterDateMode === 'month') return s.date >= monthStart && s.date <= today;
        if (filterDateMode === 'specific') return s.date === specificDate;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at));
  }, [dataset.sales, filterChannel, filterDateMode, specificDate]);

  const totals = useMemo(() => {
    let cash = 0;
    let card = 0;
    let presto = 0;
    for (const s of filteredSales) {
      if (s.channel === 'cash') cash += s.amount;
      else if (s.channel === 'card') card += s.amount;
      else presto += s.amount;
    }
    return { cash, card, presto, total: cash + card + presto };
  }, [filteredSales]);

  const channelMeta = {
    cash: {
      icon: Banknote,
      badge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
      activeBtn: 'bg-emerald-600 text-white border-emerald-500 shadow-md shadow-emerald-600/20',
    },
    card: {
      icon: CreditCard,
      badge: 'bg-sky-500/15 text-sky-700 dark:text-sky-400',
      activeBtn: 'bg-sky-600 text-white border-sky-500 shadow-md shadow-sky-600/20',
    },
    presto: {
      icon: Smartphone,
      badge: 'bg-violet-500/15 text-violet-700 dark:text-violet-400',
      activeBtn: 'bg-violet-600 text-white border-violet-500 shadow-md shadow-violet-600/20',
    },
  };

  return (
    <div className="space-y-4">
      {/* Fast Number-Only Entry Card */}
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-card dark:shadow-card-dark space-y-4"
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-black text-slate-900 dark:text-white">
              {editingId ? 'تعديل عملية البيع' : 'تسجيل مبيعات سريع'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              أدخل المبلغ واختر طريقة التحصيل مباشرة بدون أصناف
            </p>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-surface-800 text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              إلغاء التعديل
            </button>
          )}
        </div>

        {/* Amount Input */}
        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
            المبلغ ({currency})
          </label>
          <div className="relative">
            <input
              type="text"
              inputMode="decimal"
              value={amountRaw}
              onChange={(e) => setAmountRaw(e.target.value)}
              placeholder="0.00"
              className="w-full rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-4 py-3.5 text-2xl font-black text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500 tabular-nums"
              required
            />
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-black text-slate-400">
              {currency}
            </span>
          </div>
        </div>

        {/* Channel Toggle Buttons */}
        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
            طريقة التحصيل
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(['cash', 'card', 'presto'] as PaymentChannel[]).map((ch) => {
              const Icon = channelMeta[ch].icon;
              const selected = channel === ch;
              return (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setChannel(ch)}
                  className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 py-3 px-2 rounded-2xl border text-xs sm:text-sm font-black transition-all active:scale-[0.98] ${
                    selected
                      ? channelMeta[ch].activeBtn
                      : 'bg-slate-50 dark:bg-surface-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{CHANNEL_LABELS[ch]}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Date & Optional Note */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
              التاريخ
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-3.5 py-2.5 text-sm font-bold text-slate-900 dark:text-white"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
              ملاحظة اختيارية
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="مثلاً: وردية الصبح / المساء"
              className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white"
            />
          </div>
        </div>

        {/* Quick Note Chips */}
        <div className="flex flex-wrap gap-1.5">
          {QUICK_NOTES.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => setNote(chip)}
              className="px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-surface-800 hover:bg-brand-500/20 text-[11px] font-bold text-slate-600 dark:text-slate-300 transition-colors"
            >
              {chip}
            </button>
          ))}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/25 active:scale-[0.99] transition-all disabled:opacity-60"
        >
          {editingId ? <Check className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
          <span>{editingId ? 'حفظ التعديلات' : 'حفظ عملية البيع'}</span>
        </button>
      </form>

      {/* Filters & Summary Strip */}
      <section className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-card dark:shadow-card-dark space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-1.5 text-xs font-black text-slate-700 dark:text-slate-200">
            <Filter className="w-4 h-4 text-brand-500" />
            <span>تصفية سجل المبيعات</span>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: 'today', label: 'اليوم' },
                { id: 'month', label: 'هذا الشهر' },
                { id: 'all', label: 'الكل' },
                { id: 'specific', label: 'تاريخ محدد' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilterDateMode(opt.id)}
                className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-colors ${
                  filterDateMode === opt.id
                    ? 'bg-brand-500 text-slate-950'
                    : 'bg-slate-100 dark:bg-surface-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {filterDateMode === 'specific' && (
          <input
            type="date"
            value={specificDate}
            onChange={(e) => setSpecificDate(e.target.value)}
            className="w-full sm:w-56 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-3 py-2 text-xs font-bold text-slate-900 dark:text-white"
          />
        )}

        <div className="grid grid-cols-4 gap-1.5">
          {(['all', 'cash', 'card', 'presto'] as const).map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => setFilterChannel(ch)}
              className={`py-2 rounded-xl text-xs font-bold transition-colors ${
                filterChannel === ch
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                  : 'bg-slate-100 dark:bg-surface-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {ch === 'all' ? 'الكل' : CHANNEL_LABELS[ch]}
            </button>
          ))}
        </div>

        {/* Summary Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="rounded-2xl bg-slate-50 dark:bg-surface-800 p-2.5">
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">الإجمالي</p>
            <p className="text-sm font-black text-slate-900 dark:text-white tabular-nums">
              {formatMoney(totals.total, currency)}
            </p>
          </div>
          <div className="rounded-2xl bg-emerald-500/10 p-2.5">
            <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">كاش</p>
            <p className="text-sm font-black text-emerald-700 dark:text-emerald-300 tabular-nums">
              {formatMoney(totals.cash, currency)}
            </p>
          </div>
          <div className="rounded-2xl bg-sky-500/10 p-2.5">
            <p className="text-[11px] font-bold text-sky-700 dark:text-sky-400">بطاقة</p>
            <p className="text-sm font-black text-sky-700 dark:text-sky-300 tabular-nums">
              {formatMoney(totals.card, currency)}
            </p>
          </div>
          <div className="rounded-2xl bg-violet-500/10 p-2.5">
            <p className="text-[11px] font-bold text-violet-700 dark:text-violet-400">بريستو</p>
            <p className="text-sm font-black text-violet-700 dark:text-violet-300 tabular-nums">
              {formatMoney(totals.presto, currency)}
            </p>
          </div>
        </div>
      </section>

      {/* Sales List */}
      <section className="space-y-2.5">
        {filteredSales.length === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-surface-900 border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center">
            <p className="text-sm font-bold text-slate-500 dark:text-slate-400">
              لا توجد مبيعات مسجلة وفق التصفية المختارة
            </p>
          </div>
        ) : (
          filteredSales.map((sale) => {
            const Icon = channelMeta[sale.channel].icon;
            return (
              <div
                key={sale.id}
                className="rounded-2xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-4 flex items-center justify-between gap-3 shadow-sm"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${channelMeta[sale.channel].badge}`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-base font-black text-slate-900 dark:text-white tabular-nums">
                        {formatMoney(sale.amount, currency)}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[11px] font-bold ${channelMeta[sale.channel].badge}`}
                      >
                        {CHANNEL_LABELS[sale.channel]}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {formatShortDate(sale.date)}
                      {sale.note ? ` • ${sale.note}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEdit(sale)}
                    className="p-2 rounded-xl text-slate-500 hover:text-brand-600 hover:bg-slate-100 dark:hover:bg-surface-800"
                    aria-label="تعديل"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(sale)}
                    className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                    aria-label="حذف"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </section>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="حذف عملية البيع"
        message={
          deleteTarget
            ? `هل تريد حذف عملية بيع بقيمة ${formatMoney(deleteTarget.amount, currency)}؟`
            : ''
        }
        confirmLabel="حذف"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteSale(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
};
