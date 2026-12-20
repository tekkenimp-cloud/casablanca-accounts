import React, { useMemo, useState } from 'react';
import { Banknote, Check, CreditCard, Edit3, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { useApp } from '../context/AppContext';
import type { PurchaseRecord, SimplePaymentMethod } from '../types';
import {
  formatMoney,
  formatShortDate,
  getMonthStartISO,
  getTodayISO,
  parsePositiveNumber,
  PAYMENT_METHOD_LABELS,
} from '../utils/format';

const VENDOR_SUGGESTIONS = ['خضرة وفواكه', 'لحوم ودواجن', 'مشروبات وبن', 'مخبوزات', 'علب ومواد تنظيف', 'غاز وفحم'];

export const PurchasesPage: React.FC = () => {
  const { dataset, addPurchase, updatePurchase, deletePurchase, showToast } = useApp();
  const currency = dataset.settings.currency || 'د.ل';

  const [editingId, setEditingId] = useState<string | null>(null);
  const [amountRaw, setAmountRaw] = useState('');
  const [description, setDescription] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<SimplePaymentMethod>('cash');
  const [date, setDate] = useState(getTodayISO());
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [filterMode, setFilterMode] = useState<'today' | 'month' | 'all'>('month');
  const [deleteTarget, setDeleteTarget] = useState<PurchaseRecord | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setAmountRaw('');
    setDescription('');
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
    if (!description.trim()) {
      showToast('يرجى كتابة البيان أو اسم المورد', 'error');
      return;
    }

    setSubmitting(true);
    try {
      if (editingId) {
        await updatePurchase(editingId, { amount, description, payment_method: paymentMethod, date, note });
      } else {
        await addPurchase({ amount, description, payment_method: paymentMethod, date, note });
      }
      resetForm();
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (item: PurchaseRecord) => {
    setEditingId(item.id);
    setAmountRaw(String(item.amount));
    setDescription(item.description);
    setPaymentMethod(item.payment_method);
    setDate(item.date);
    setNote(item.note);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const today = getTodayISO();
  const monthStart = getMonthStartISO(today);

  const activePurchases = useMemo(
    () =>
      dataset.purchases
        .filter((p) => !p.deleted_at)
        .sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at)),
    [dataset.purchases]
  );

  const todayTotal = useMemo(
    () => activePurchases.filter((p) => p.date === today).reduce((acc, p) => acc + p.amount, 0),
    [activePurchases, today]
  );

  const monthTotal = useMemo(
    () =>
      activePurchases
        .filter((p) => p.date >= monthStart && p.date <= today)
        .reduce((acc, p) => acc + p.amount, 0),
    [activePurchases, monthStart, today]
  );

  const filtered = useMemo(() => {
    if (filterMode === 'today') return activePurchases.filter((p) => p.date === today);
    if (filterMode === 'month') return activePurchases.filter((p) => p.date >= monthStart && p.date <= today);
    return activePurchases;
  }, [activePurchases, filterMode, monthStart, today]);

  return (
    <div className="space-y-4">
      {/* Daily & Monthly Summary */}
      <section className="grid grid-cols-2 gap-3">
        <div className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-card dark:shadow-card-dark">
          <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">مشتريات اليوم</p>
          <p className="text-xl font-black text-sky-600 dark:text-sky-400 tabular-nums">
            {formatMoney(todayTotal, currency)}
          </p>
        </div>
        <div className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-card dark:shadow-card-dark">
          <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">مشتريات هذا الشهر</p>
          <p className="text-xl font-black text-slate-900 dark:text-white tabular-nums">
            {formatMoney(monthTotal, currency)}
          </p>
        </div>
      </section>

      {/* Fast Entry Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-card dark:shadow-card-dark space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-black text-slate-900 dark:text-white">
            {editingId ? 'تعديل المشتريات' : 'تسجيل مشتريات جديدة'}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-surface-800 text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              إلغاء
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
              المبلغ ({currency})
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={amountRaw}
              onChange={(e) => setAmountRaw(e.target.value)}
              placeholder="0.00"
              className="w-full rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-4 py-3 text-xl font-black text-slate-900 dark:text-white focus:outline-none focus:border-sky-500 tabular-nums"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
              البيان أو المورد
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="مثلاً: خضرة / لحوم / مشروبات"
              className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-4 py-3.5 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              required
            />
          </div>
        </div>

        {/* Quick vendor chips */}
        <div className="flex flex-wrap gap-1.5">
          {VENDOR_SUGGESTIONS.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setDescription(v)}
              className="px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-surface-800 hover:bg-sky-500/20 text-[11px] font-bold text-slate-600 dark:text-slate-300 transition-colors"
            >
              {v}
            </button>
          ))}
        </div>

        {/* Payment method */}
        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
            طريقة الدفع
          </label>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: 'cash', label: 'نقدي (كاش)', icon: Banknote },
                { id: 'card', label: 'بطاقة مصرفية', icon: CreditCard },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const selected = paymentMethod === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPaymentMethod(opt.id)}
                  className={`flex items-center justify-center gap-2 py-3 rounded-2xl border text-xs sm:text-sm font-black transition-all ${
                    selected
                      ? 'bg-sky-600 text-white border-sky-500 shadow-md shadow-sky-600/20'
                      : 'bg-slate-50 dark:bg-surface-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">التاريخ</label>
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
              placeholder="رقم فاتورة أو تفاصيل إضافية"
              className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3.5 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-sky-600/25 active:scale-[0.99] transition-all disabled:opacity-60"
        >
          {editingId ? <Check className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
          <span>{editingId ? 'حفظ التعديلات' : 'تسجيل المشتريات'}</span>
        </button>
      </form>

      {/* Filter Bar */}
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-black text-slate-700 dark:text-slate-200">
          سجل المشتريات ({filtered.length})
        </h4>
        <div className="flex items-center gap-1.5">
          {(
            [
              { id: 'today', label: 'اليوم' },
              { id: 'month', label: 'هذا الشهر' },
              { id: 'all', label: 'الكل' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterMode(f.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                filterMode === f.id
                  ? 'bg-brand-500 text-slate-950'
                  : 'bg-white dark:bg-surface-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Purchases List */}
      <section className="space-y-2.5">
        {filtered.length === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-surface-900 border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center">
            <p className="text-sm font-bold text-slate-500 dark:text-slate-400">لا توجد مشتريات في هذه الفترة</p>
          </div>
        ) : (
          filtered.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-4 flex items-center justify-between gap-3 shadow-sm"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-black text-slate-900 dark:text-white truncate">{item.description}</p>
                  <div className="flex items-center gap-2 flex-wrap mt-0.5">
                    <span className="text-sm font-black text-sky-600 dark:text-sky-400 tabular-nums">
                      {formatMoney(item.amount, currency)}
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-surface-800 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      {PAYMENT_METHOD_LABELS[item.payment_method]}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {formatShortDate(item.date)}
                    </span>
                  </div>
                  {item.note && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">{item.note}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => startEdit(item)}
                  className="p-2 rounded-xl text-slate-500 hover:text-brand-600 hover:bg-slate-100 dark:hover:bg-surface-800"
                  aria-label="تعديل"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(item)}
                  className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                  aria-label="حذف"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </section>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="حذف سجل المشتريات"
        message={
          deleteTarget
            ? `هل تريد حذف مشتريات "${deleteTarget.description}" بقيمة ${formatMoney(deleteTarget.amount, currency)}؟`
            : ''
        }
        confirmLabel="حذف"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deletePurchase(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
};
