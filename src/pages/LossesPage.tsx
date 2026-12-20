import React, { useMemo, useState } from 'react';
import { AlertTriangle, Check, Edit3, Plus, Trash2, X } from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { useApp } from '../context/AppContext';
import type { LossRecord, LossType } from '../types';
import {
  formatMoney,
  formatShortDate,
  getMonthStartISO,
  getTodayISO,
  LOSS_TYPE_LABELS,
  parsePositiveNumber,
} from '../utils/format';

export const LossesPage: React.FC = () => {
  const { dataset, addLoss, updateLoss, deleteLoss, showToast } = useApp();
  const currency = dataset.settings.currency || 'د.ل';

  const [editingId, setEditingId] = useState<string | null>(null);
  const [amountRaw, setAmountRaw] = useState('');
  const [lossType, setLossType] = useState<LossType>('spoilage');
  const [date, setDate] = useState(getTodayISO());
  const [reason, setReason] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<LossRecord | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setAmountRaw('');
    setLossType('spoilage');
    setDate(getTodayISO());
    setReason('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parsePositiveNumber(amountRaw);
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast('يرجى إدخال قيمة خسارة صحيحة أكبر من صفر', 'error');
      return;
    }

    if (editingId) {
      await updateLoss(editingId, { amount, loss_type: lossType, date, reason });
    } else {
      await addLoss({ amount, loss_type: lossType, date, reason });
    }
    resetForm();
  };

  const startEdit = (item: LossRecord) => {
    setEditingId(item.id);
    setAmountRaw(String(item.amount));
    setLossType(item.loss_type);
    setDate(item.date);
    setReason(item.reason);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const today = getTodayISO();
  const monthStart = getMonthStartISO(today);

  const activeLosses = useMemo(
    () =>
      dataset.losses
        .filter((l) => !l.deleted_at)
        .sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at)),
    [dataset.losses]
  );

  const todayTotal = useMemo(
    () => activeLosses.filter((l) => l.date === today).reduce((acc, l) => acc + l.amount, 0),
    [activeLosses, today]
  );

  const monthTotal = useMemo(
    () =>
      activeLosses
        .filter((l) => l.date >= monthStart && l.date <= today)
        .reduce((acc, l) => acc + l.amount, 0),
    [activeLosses, monthStart, today]
  );

  return (
    <div className="space-y-4">
      {/* Summary */}
      <section className="grid grid-cols-2 gap-3">
        <div className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-card dark:shadow-card-dark">
          <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">خسائر اليوم</p>
          <p className="text-xl font-black text-rose-600 dark:text-rose-400 tabular-nums">
            {formatMoney(todayTotal, currency)}
          </p>
        </div>
        <div className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-card dark:shadow-card-dark">
          <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">خسائر هذا الشهر</p>
          <p className="text-xl font-black text-rose-600 dark:text-rose-400 tabular-nums">
            {formatMoney(monthTotal, currency)}
          </p>
        </div>
      </section>

      {/* Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-card dark:shadow-card-dark space-y-4"
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-black text-slate-900 dark:text-white">
              {editingId ? 'تعديل سجل الخسارة' : 'تسجيل خسارة أو هالك'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              تُخصم تلقائياً من صافي المربح وتقرير التقفيل
            </p>
          </div>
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

        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
            قيمة الخسارة ({currency})
          </label>
          <input
            type="text"
            inputMode="decimal"
            value={amountRaw}
            onChange={(e) => setAmountRaw(e.target.value)}
            placeholder="0.00"
            className="w-full rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-4 py-3 text-2xl font-black text-rose-600 dark:text-rose-400 focus:outline-none focus:border-rose-500 tabular-nums"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">نوع الخسارة</label>
          <div className="grid grid-cols-2 gap-2">
            {(['spoilage', 'cash_shortage', 'cancelled_orders', 'other'] as LossType[]).map((lt) => (
              <button
                key={lt}
                type="button"
                onClick={() => setLossType(lt)}
                className={`py-2.5 px-3 rounded-2xl text-xs sm:text-sm font-black border transition-all ${
                  lossType === lt
                    ? 'bg-rose-600 text-white border-rose-500 shadow-sm'
                    : 'bg-slate-50 dark:bg-surface-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {LOSS_TYPE_LABELS[lt]}
              </button>
            ))}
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
              السبب / ملاحظة
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="اكتب السبب باختصار"
              className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <button
          type="submit"
          className="w-full py-3.5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-rose-600/20"
        >
          {editingId ? <Check className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
          <span>{editingId ? 'حفظ التعديلات' : 'تسجيل الخسارة'}</span>
        </button>
      </form>

      {/* Losses List */}
      <section className="space-y-2.5">
        {activeLosses.length === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-surface-900 border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm font-bold text-slate-500">
            لا توجد خسائر مسجلة
          </div>
        ) : (
          activeLosses.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-4 flex items-center justify-between gap-3 shadow-sm"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-base font-black text-rose-600 dark:text-rose-400 tabular-nums">
                      -{formatMoney(item.amount, currency)}
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-rose-500/10 text-rose-700 dark:text-rose-300 text-[11px] font-bold">
                      {LOSS_TYPE_LABELS[item.loss_type]}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {formatShortDate(item.date)}
                    {item.reason ? ` • ${item.reason}` : ''}
                  </p>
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
        title="حذف سجل الخسارة"
        message={
          deleteTarget
            ? `هل تريد حذف خسارة بقيمة ${formatMoney(deleteTarget.amount, currency)}؟`
            : ''
        }
        confirmLabel="حذف"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteLoss(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
};
