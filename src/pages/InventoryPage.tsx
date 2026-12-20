import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Check,
  Edit3,
  History,
  Minus,
  Package,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { useApp } from '../context/AppContext';
import type { InventoryItemRecord, InventoryUnit } from '../types';
import {
  formatMoney,
  formatNumber,
  formatShortDate,
  formatTimeArabic,
  INVENTORY_UNITS,
  parsePositiveNumber,
} from '../utils/format';

export const InventoryPage: React.FC = () => {
  const {
    dataset,
    addInventoryItem,
    updateInventoryItem,
    deleteInventoryItem,
    adjustInventoryStock,
    showToast,
  } = useApp();
  const currency = dataset.settings.currency || 'د.ل';

  const [subTab, setSubTab] = useState<'items' | 'logs'>('items');
  const [showOnlyLow, setShowOnlyLow] = useState(false);

  // Add/Edit form
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [unit, setUnit] = useState<InventoryUnit>('كيلو');
  const [qtyRaw, setQtyRaw] = useState('');
  const [minRaw, setMinRaw] = useState('2');
  const [costRaw, setCostRaw] = useState('');

  // Quick stock movement modal
  const [moveModal, setMoveModal] = useState<{ item: InventoryItemRecord; type: 'in' | 'out' } | null>(null);
  const [moveQtyRaw, setMoveQtyRaw] = useState('1');
  const [moveNote, setMoveNote] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<InventoryItemRecord | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setUnit('كيلو');
    setQtyRaw('');
    setMinRaw('2');
    setCostRaw('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('يرجى إدخال اسم الصنف', 'error');
      return;
    }
    const currentQty = qtyRaw.trim() === '' ? 0 : parsePositiveNumber(qtyRaw);
    const minThreshold = minRaw.trim() === '' ? 0 : parsePositiveNumber(minRaw);
    const approxCost = costRaw.trim() === '' ? null : parsePositiveNumber(costRaw);

    if (!Number.isFinite(currentQty) || currentQty < 0) {
      showToast('يرجى إدخال كمية حالية صحيحة', 'error');
      return;
    }
    if (!Number.isFinite(minThreshold) || minThreshold < 0) {
      showToast('يرجى إدخال حد تنبيه صحيح', 'error');
      return;
    }
    if (approxCost !== null && (!Number.isFinite(approxCost) || approxCost < 0)) {
      showToast('القيمة التقديرية غير صحيحة', 'error');
      return;
    }

    if (editingId) {
      await updateInventoryItem(editingId, {
        name,
        unit,
        current_quantity: currentQty,
        min_threshold: minThreshold,
        approx_cost: approxCost,
      });
    } else {
      await addInventoryItem({
        name,
        unit,
        current_quantity: currentQty,
        min_threshold: minThreshold,
        approx_cost: approxCost,
      });
    }
    resetForm();
  };

  const startEdit = (item: InventoryItemRecord) => {
    setEditingId(item.id);
    setName(item.name);
    setUnit(item.unit);
    setQtyRaw(String(item.current_quantity));
    setMinRaw(String(item.min_threshold));
    setCostRaw(item.approx_cost !== null ? String(item.approx_cost) : '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStockMoveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moveModal) return;
    const delta = parsePositiveNumber(moveQtyRaw);
    if (!Number.isFinite(delta) || delta <= 0) {
      showToast('يرجى إدخال كمية صحيحة أكبر من صفر', 'error');
      return;
    }
    await adjustInventoryStock(moveModal.item.id, moveModal.type, delta, moveNote);
    setMoveModal(null);
    setMoveQtyRaw('1');
    setMoveNote('');
  };

  const activeItems = useMemo(
    () =>
      dataset.inventory_items
        .filter((i) => !i.deleted_at)
        .sort((a, b) => {
          const aLow = a.current_quantity <= a.min_threshold ? 0 : 1;
          const bLow = b.current_quantity <= b.min_threshold ? 0 : 1;
          return aLow - bLow || a.name.localeCompare(b.name, 'ar');
        }),
    [dataset.inventory_items]
  );

  const lowStockItems = useMemo(
    () => activeItems.filter((i) => i.current_quantity <= i.min_threshold),
    [activeItems]
  );

  const displayedItems = showOnlyLow ? lowStockItems : activeItems;

  const logs = useMemo(
    () =>
      dataset.inventory_logs
        .filter((l) => !l.deleted_at)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 80),
    [dataset.inventory_logs]
  );

  const totalApproxValue = useMemo(
    () => activeItems.reduce((acc, i) => acc + (i.approx_cost ? i.approx_cost * i.current_quantity : 0), 0),
    [activeItems]
  );

  return (
    <div className="space-y-4">
      {/* Low Stock Alert Strip */}
      {lowStockItems.length > 0 && (
        <div className="rounded-3xl bg-amber-500/15 border border-amber-500/40 p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-black text-amber-800 dark:text-amber-300">
                نواقص المخزون ({lowStockItems.length} أصناف)
              </p>
              <p className="text-xs text-amber-700/90 dark:text-amber-200/80">
                {lowStockItems.map((i) => `${i.name} (${formatNumber(i.current_quantity)} ${i.unit})`).join(' • ')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setSubTab('items');
              setShowOnlyLow((v) => !v);
            }}
            className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-black shrink-0"
          >
            {showOnlyLow ? 'عرض الكل' : 'عرض النواقص'}
          </button>
        </div>
      )}

      {/* Sub Tabs */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setSubTab('items')}
          className={`flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-black ${
            subTab === 'items'
              ? 'bg-brand-500 text-slate-950 shadow-sm'
              : 'bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300'
          }`}
        >
          <Package className="w-4 h-4" />
          <span>أصناف المخزن ({activeItems.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('logs')}
          className={`flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-black ${
            subTab === 'logs'
              ? 'bg-brand-500 text-slate-950 shadow-sm'
              : 'bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300'
          }`}
        >
          <History className="w-4 h-4" />
          <span>سجل الحركة ({logs.length})</span>
        </button>
      </div>

      {subTab === 'items' && (
        <>
          {/* Add/Edit Item Form */}
          <form
            onSubmit={handleSave}
            className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-card dark:shadow-card-dark space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  {editingId ? 'تعديل صنف بالمخزن' : 'إضافة صنف جديد للمخزن'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  مخزون مستقل لمتابعة المطبخ والمستلزمات (لا يؤثر على سرعة تسجيل المبيعات)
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  اسم الصنف بالمخزن
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثلاً: بن / سكر / علب / زيت"
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-3.5 py-2.5 text-sm font-bold text-slate-900 dark:text-white"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">الوحدة</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {INVENTORY_UNITS.map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => setUnit(u)}
                      className={`py-2.5 rounded-xl text-xs font-black ${
                        unit === u
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                          : 'bg-slate-100 dark:bg-surface-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {u}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  الكمية الحالية
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={qtyRaw}
                  onChange={(e) => setQtyRaw(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-3 py-2.5 text-base font-black text-slate-900 dark:text-white tabular-nums"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  حد التنبيه
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={minRaw}
                  onChange={(e) => setMinRaw(e.target.value)}
                  placeholder="2"
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-3 py-2.5 text-base font-black text-slate-900 dark:text-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  التكلفة للوحدة (اختياري)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={costRaw}
                  onChange={(e) => setCostRaw(e.target.value)}
                  placeholder={currency}
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-3 py-2.5 text-base font-black text-slate-900 dark:text-white tabular-nums"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3.5 rounded-2xl bg-brand-500 hover:bg-brand-600 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-md"
            >
              {editingId ? <Check className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
              <span>{editingId ? 'حفظ التعديلات' : 'إضافة للمخزون'}</span>
            </button>
          </form>

          {totalApproxValue > 0 && (
            <div className="rounded-2xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 px-4 py-3 flex items-center justify-between text-xs">
              <span className="font-bold text-slate-500 dark:text-slate-400">القيمة التقديرية الإجمالية للمخزون:</span>
              <span className="font-black text-sm text-brand-600 dark:text-brand-400 tabular-nums">
                {formatMoney(totalApproxValue, currency)}
              </span>
            </div>
          )}

          {/* Inventory Cards */}
          <div className="space-y-2.5">
            {displayedItems.length === 0 ? (
              <div className="rounded-3xl bg-white dark:bg-surface-900 border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm font-bold text-slate-500">
                {showOnlyLow ? 'لا توجد نواقص في المخزون حالياً' : 'المخزن فارغ — أضف أصناف المطبخ والمقهى لمتابعتها'}
              </div>
            ) : (
              displayedItems.map((item) => {
                const isLow = item.current_quantity <= item.min_threshold;
                return (
                  <div
                    key={item.id}
                    className={`rounded-3xl bg-white dark:bg-surface-900 border p-4 shadow-sm space-y-3 ${
                      isLow
                        ? 'border-amber-500/60 dark:border-amber-500/50'
                        : 'border-slate-200/80 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-base font-black text-slate-900 dark:text-white">{item.name}</h4>
                          {isLow && (
                            <span className="px-2 py-0.5 rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[11px] font-black">
                              نقص بالمخزون
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          حد التنبيه: {formatNumber(item.min_threshold)} {item.unit}
                          {item.approx_cost !== null
                            ? ` • التكلفة التقديرية: ${formatMoney(item.approx_cost, currency)}/${item.unit}`
                            : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          className="p-2 rounded-xl text-slate-500 hover:text-brand-600 hover:bg-slate-100 dark:hover:bg-surface-800"
                          aria-label="تعديل الصنف"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                          aria-label="حذف الصنف"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 dark:bg-surface-800 p-3">
                      <div>
                        <span className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                          {formatNumber(item.current_quantity)}
                        </span>
                        <span className="mr-1.5 text-xs font-bold text-slate-500 dark:text-slate-400">
                          {item.unit}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void adjustInventoryStock(item.id, 'in', 1)}
                          className="w-10 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center font-black shadow-sm active:scale-95 transition-transform"
                          title="إضافة سريع (+1)"
                          aria-label="إضافة واحد"
                        >
                          <Plus className="w-5 h-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void adjustInventoryStock(item.id, 'out', 1)}
                          className="w-10 h-10 rounded-xl bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center font-black shadow-sm active:scale-95 transition-transform"
                          title="سحب سريع (-1)"
                          aria-label="سحب واحد"
                        >
                          <Minus className="w-5 h-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMoveModal({ item, type: 'in' });
                            setMoveQtyRaw('5');
                            setMoveNote('');
                          }}
                          className="px-3 h-10 rounded-xl bg-slate-200 dark:bg-surface-700 text-slate-800 dark:text-slate-100 text-xs font-black"
                        >
                          كمية مخصصة
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}

      {/* Activity Log */}
      {subTab === 'logs' && (
        <div className="space-y-2.5">
          {logs.length === 0 ? (
            <div className="rounded-3xl bg-white dark:bg-surface-900 border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm font-bold text-slate-500">
              لا توجد حركات مسجلة بالمخزون بعد
            </div>
          ) : (
            logs.map((log) => {
              const isIn = log.quantity_delta >= 0;
              return (
                <div
                  key={log.id}
                  className="rounded-2xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        isIn
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {isIn ? <ArrowUpCircle className="w-5 h-5" /> : <ArrowDownCircle className="w-5 h-5" />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-black text-slate-900 dark:text-white truncate">{log.item_name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {log.note} • {formatShortDate(log.date)} ({formatTimeArabic(log.created_at)})
                      </p>
                    </div>
                  </div>
                  <div className="text-left shrink-0">
                    <p
                      className={`text-sm font-black tabular-nums ${
                        isIn ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {isIn ? `+${formatNumber(log.quantity_delta)}` : formatNumber(log.quantity_delta)}
                    </p>
                    <p className="text-[11px] font-bold text-slate-400 tabular-nums">
                      الرصيد: {formatNumber(log.quantity_after)}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Custom Quantity Movement Modal */}
      {moveModal && (
        <div className="fixed inset-0 z-[80] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleStockMoveSubmit}
            className="w-full max-w-sm rounded-3xl bg-white dark:bg-surface-800 border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                حركة مخزون: {moveModal.item.name}
              </h3>
              <button
                type="button"
                onClick={() => setMoveModal(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-surface-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMoveModal({ ...moveModal, type: 'in' })}
                className={`py-2.5 rounded-2xl text-xs font-black ${
                  moveModal.type === 'in'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 dark:bg-surface-900 text-slate-600 dark:text-slate-300'
                }`}
              >
                + توريد / إضافة
              </button>
              <button
                type="button"
                onClick={() => setMoveModal({ ...moveModal, type: 'out' })}
                className={`py-2.5 rounded-2xl text-xs font-black ${
                  moveModal.type === 'out'
                    ? 'bg-rose-600 text-white'
                    : 'bg-slate-100 dark:bg-surface-900 text-slate-600 dark:text-slate-300'
                }`}
              >
                - سحب / استهلاك
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                الكمية ({moveModal.item.unit})
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={moveQtyRaw}
                onChange={(e) => setMoveQtyRaw(e.target.value)}
                className="w-full rounded-2xl border-2 border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-surface-900 px-4 py-3 text-xl font-black text-slate-900 dark:text-white tabular-nums"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                ملاحظة (اختياري)
              </label>
              <input
                type="text"
                value={moveNote}
                onChange={(e) => setMoveNote(e.target.value)}
                placeholder="مثلاً: توريد أسبوعي / استهلاك مطبخ"
                className="w-full rounded-2xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-surface-900 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white"
              />
            </div>

            <button
              type="submit"
              className={`w-full py-3 rounded-2xl text-white font-black text-sm ${
                moveModal.type === 'in' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              تأكيد الحركة
            </button>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="حذف صنف من المخزون"
        message={deleteTarget ? `هل تريد حذف "${deleteTarget.name}" من المخزون؟` : ''}
        confirmLabel="حذف"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteInventoryItem(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
};
