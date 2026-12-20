import React, { useMemo, useState } from 'react';
import { Building2, Check, CheckCircle2, Clock, Edit3, Plus, Trash2, X } from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { useApp } from '../context/AppContext';
import type { RentRecord, RentStatus, SimplePaymentMethod } from '../types';
import {
  formatArabicMonth,
  formatMoney,
  formatShortDate,
  getCurrentMonthISO,
  getTodayISO,
  parsePositiveNumber,
  PAYMENT_METHOD_LABELS,
  RENT_CATEGORIES,
} from '../utils/format';

export const RentsPage: React.FC = () => {
  const { dataset, addRent, updateRent, markRentPaid, deleteRent, showToast } = useApp();
  const currency = dataset.settings.currency || 'د.ل';

  const [editingId, setEditingId] = useState<string | null>(null);
  const [month, setMonth] = useState(getCurrentMonthISO());
  const [category, setCategory] = useState<string>('إيجار المحل');
  const [amountRaw, setAmountRaw] = useState('');
  const [status, setStatus] = useState<RentStatus>('paid');
  const [paymentMethod, setPaymentMethod] = useState<SimplePaymentMethod>('cash');
  const [date, setDate] = useState(getTodayISO());
  const [note, setNote] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<RentRecord | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setAmountRaw('');
    setCategory('إيجار المحل');
    setStatus('paid');
    setPaymentMethod('cash');
    setDate(getTodayISO());
    setNote('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parsePositiveNumber(amountRaw);
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast('يرجى إدخال مبلغ صحيح أكبر من صفر', 'error');
      return;
    }

    if (editingId) {
      await updateRent(editingId, {
        month,
        category,
        amount,
        status,
        payment_method: paymentMethod,
        date,
        note,
      });
    } else {
      await addRent({
        month,
        category,
        amount,
        status,
        payment_method: paymentMethod,
        date,
        note,
      });
    }
    resetForm();
  };

  const startEdit = (r: RentRecord) => {
    setEditingId(r.id);
    setMonth(r.month);
    setCategory(r.category);
    setAmountRaw(String(r.amount));
    setStatus(r.status);
    setPaymentMethod(r.payment_method);
    setDate(r.date);
    setNote(r.note);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeRents = useMemo(
    () =>
      dataset.rents
        .filter((r) => !r.deleted_at)
        .sort((a, b) => b.month.localeCompare(a.month) || b.date.localeCompare(a.date)),
    [dataset.rents]
  );

  const totals = useMemo(() => {
    let paid = 0;
    let due = 0;
    for (const r of activeRents) {
      if (r.status === 'paid') paid += r.amount;
      else due += r.amount;
    }
    return { paid, due };
  }, [activeRents]);

  return (
    <div className="space-y-4">
      {/* Summary */}
      <section className="grid grid-cols-2 gap-3">
        <div className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-card dark:shadow-card-dark">
          <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 mb-1">الإجمالي المدفوع</p>
          <p className="text-xl font-black text-slate-900 dark:text-white tabular-nums">
            {formatMoney(totals.paid, currency)}
          </p>
        </div>
        <div className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-card dark:shadow-card-dark">
          <p className="text-xs font-bold text-amber-600 dark:text-amber-400 mb-1">مستحق (بانتظار الدفع)</p>
          <p className="text-xl font-black text-amber-600 dark:text-amber-400 tabular-nums">
            {formatMoney(totals.due, currency)}
          </p>
        </div>
      </section>

      {/* Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-card dark:shadow-card-dark space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-black text-slate-900 dark:text-white">
            {editingId ? 'تعديل الإيجار / المصروف' : 'تسجيل إيجار أو مصروف ثابت'}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-3 py-1 rounded-xl bg-slate-100 dark:bg-surface-800 text-xs font-bold flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              إلغاء
            </button>
          )}
        </div>

        {/* Category Quick Chips */}
        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">التصنيف</label>
          <div className="flex flex-wrap gap-2">
            {RENT_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-2 rounded-xl text-xs font-black transition-all ${
                  category === cat
                    ? 'bg-brand-500 text-slate-950 shadow-sm'
                    : 'bg-slate-100 dark:bg-surface-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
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
              className="w-full rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-4 py-3 text-xl font-black text-slate-900 dark:text-white tabular-nums"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">الشهر</label>
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-3.5 py-3 text-sm font-bold text-slate-900 dark:text-white"
              required
            />
          </div>
        </div>

        {/* Status & Payment Method */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">حالة الدفع</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setStatus('paid')}
                className={`py-2.5 rounded-2xl text-xs font-black border ${
                  status === 'paid'
                    ? 'bg-emerald-600 text-white border-emerald-500'
                    : 'bg-slate-50 dark:bg-surface-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                مدفوع
              </button>
              <button
                type="button"
                onClick={() => setStatus('due')}
                className={`py-2.5 rounded-2xl text-xs font-black border ${
                  status === 'due'
                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                    : 'bg-slate-50 dark:bg-surface-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                مستحق
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">طريقة الدفع</label>
            <div className="grid grid-cols-2 gap-2">
              {(['cash', 'card'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPaymentMethod(m)}
                  className={`py-2.5 rounded-2xl text-xs font-black border ${
                    paymentMethod === m
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950 border-transparent'
                      : 'bg-slate-50 dark:bg-surface-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {PAYMENT_METHOD_LABELS[m]}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">تاريخ السداد</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-3.5 py-2.5 text-sm font-bold text-slate-900 dark:text-white"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">ملاحظة</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="ملاحظة اختيارية"
              className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <button
          type="submit"
          className="w-full py-3.5 rounded-2xl bg-brand-500 hover:bg-brand-600 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-md"
        >
          {editingId ? <Check className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
          <span>{editingId ? 'حفظ التعديلات' : 'تسجيل الإيجار / المصروف'}</span>
        </button>
      </form>

      {/* Rents List */}
      <section className="space-y-2.5">
        {activeRents.length === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-surface-900 border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm font-bold text-slate-500">
            لا توجد إيجارات أو مصاريف مسجلة بعد
          </div>
        ) : (
          activeRents.map((r) => (
            <div
              key={r.id}
              className="rounded-2xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm"
            >
              <div className="flex items-start gap-3">
                <div
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                    r.status === 'paid'
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                  }`}
                >
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-black text-slate-900 dark:text-white">{r.category}</span>
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                      ({formatArabicMonth(r.month)})
                    </span>
                    {r.status === 'paid' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-[11px] font-bold">
                        <CheckCircle2 className="w-3 h-3" /> مدفوع
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-400 text-[11px] font-bold">
                        <Clock className="w-3 h-3" /> مستحق
                      </span>
                    )}
                  </div>
                  <p className="text-base font-black text-slate-900 dark:text-white mt-0.5 tabular-nums">
                    {formatMoney(r.amount, currency)}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {PAYMENT_METHOD_LABELS[r.payment_method]} • {formatShortDate(r.date)}
                    {r.note ? ` • ${r.note}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 self-end sm:self-center">
                {r.status === 'due' && (
                  <button
                    type="button"
                    onClick={() => void markRentPaid(r.id)}
                    className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black"
                  >
                    تسديد الآن
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => startEdit(r)}
                  className="p-2 rounded-xl text-slate-500 hover:text-brand-600 hover:bg-slate-100 dark:hover:bg-surface-800"
                  aria-label="تعديل"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(r)}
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
        title="حذف سجل الإيجار / المصروف"
        message={
          deleteTarget
            ? `هل تريد حذف "${deleteTarget.category}" بقيمة ${formatMoney(deleteTarget.amount, currency)}؟`
            : ''
        }
        confirmLabel="حذف"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteRent(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
};
