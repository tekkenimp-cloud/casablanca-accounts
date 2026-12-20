import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  MinusCircle,
  Plus,
  RotateCcw,
  Trash2,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { useApp } from '../context/AppContext';
import type { EmployeeRecord, SimplePaymentMethod } from '../types';
import { calculateMonthlyPayroll } from '../utils/calculations';
import {
  formatArabicMonth,
  formatMoney,
  formatShortDate,
  getCurrentMonthISO,
  getTodayISO,
  parsePositiveNumber,
  shiftMonthISO,
} from '../utils/format';

export const SalariesPage: React.FC = () => {
  const {
    dataset,
    addEmployee,
    updateEmployee,
    deleteEmployee,
    addDeduction,
    deleteDeduction,
    approveAndPaySalary,
    undoSalaryPayment,
    showToast,
  } = useApp();

  const currency = dataset.settings.currency || 'د.ل';
  const [subTab, setSubTab] = useState<'payroll' | 'deductions' | 'employees'>('payroll');
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthISO());

  // Employee form
  const [editingEmpId, setEditingEmpId] = useState<string | null>(null);
  const [empName, setEmpName] = useState('');
  const [empRole, setEmpRole] = useState('');
  const [empSalaryRaw, setEmpSalaryRaw] = useState('');
  const [empPhone, setEmpPhone] = useState('');

  // Deduction form
  const [dedEmpId, setDedEmpId] = useState('');
  const [dedAmountRaw, setDedAmountRaw] = useState('');
  const [dedReason, setDedReason] = useState('');
  const [dedDate, setDedDate] = useState(getTodayISO());

  // Quick pay modal
  const [payMethod, setPayMethod] = useState<SimplePaymentMethod>('cash');
  const [deleteEmpTarget, setDeleteEmpTarget] = useState<EmployeeRecord | null>(null);

  const activeEmployees = useMemo(
    () => dataset.employees.filter((e) => !e.deleted_at && e.active),
    [dataset.employees]
  );

  const payrollRows = useMemo(
    () =>
      calculateMonthlyPayroll(
        dataset.employees,
        dataset.salary_deductions,
        dataset.salary_payments,
        selectedMonth
      ),
    [dataset.employees, dataset.salary_deductions, dataset.salary_payments, selectedMonth]
  );

  const monthDeductions = useMemo(() => {
    const empMap = new Map(dataset.employees.map((e) => [e.id, e]));
    return dataset.salary_deductions
      .filter((d) => !d.deleted_at && d.month === selectedMonth)
      .sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at))
      .map((d) => ({ ...d, employeeName: empMap.get(d.employee_id)?.name || 'موظف' }));
  }, [dataset.employees, dataset.salary_deductions, selectedMonth]);

  const monthTotals = useMemo(() => {
    let base = 0;
    let deductions = 0;
    let netDue = 0;
    let paid = 0;
    for (const row of payrollRows) {
      base += row.baseSalary;
      deductions += row.totalDeductions;
      netDue += row.netSalary;
      if (row.payment) paid += row.payment.net_paid;
    }
    return { base, deductions, netDue, paid };
  }, [payrollRows]);

  const handleSaveEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    const salary = parsePositiveNumber(empSalaryRaw);
    if (!empName.trim()) {
      showToast('يرجى إدخال اسم الموظف', 'error');
      return;
    }
    if (!Number.isFinite(salary) || salary < 0) {
      showToast('يرجى إدخال راتب أساسي صحيح', 'error');
      return;
    }

    if (editingEmpId) {
      await updateEmployee(editingEmpId, {
        name: empName,
        role: empRole,
        base_salary: salary,
        phone: empPhone,
        active: true,
      });
    } else {
      await addEmployee({ name: empName, role: empRole, base_salary: salary, phone: empPhone });
    }
    setEditingEmpId(null);
    setEmpName('');
    setEmpRole('');
    setEmpSalaryRaw('');
    setEmpPhone('');
  };

  const handleAddDeduction = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetEmp = dedEmpId || activeEmployees[0]?.id;
    if (!targetEmp) {
      showToast('أضف موظفاً أولاً قبل تسجيل الخصومات', 'warning');
      return;
    }
    const amt = parsePositiveNumber(dedAmountRaw);
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast('يرجى إدخال قيمة خصم صحيحة', 'error');
      return;
    }
    await addDeduction({
      employee_id: targetEmp,
      amount: amt,
      reason: dedReason || 'سلفة / خصم',
      date: dedDate,
      month: selectedMonth,
    });
    setDedAmountRaw('');
    setDedReason('');
  };

  const startEditEmployee = (emp: EmployeeRecord) => {
    setEditingEmpId(emp.id);
    setEmpName(emp.name);
    setEmpRole(emp.role);
    setEmpSalaryRaw(String(emp.base_salary));
    setEmpPhone(emp.phone);
    setSubTab('employees');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-4">
      {/* Month Navigator */}
      <section className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-3.5 flex items-center justify-between shadow-card dark:shadow-card-dark">
        <button
          type="button"
          onClick={() => setSelectedMonth((m) => shiftMonthISO(m, -1))}
          className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-surface-800 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-brand-500/20"
          aria-label="الشهر السابق"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
        <div className="text-center">
          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">مرتبات شهر</p>
          <p className="text-base font-black text-slate-900 dark:text-white">{formatArabicMonth(selectedMonth)}</p>
        </div>
        <button
          type="button"
          onClick={() => setSelectedMonth((m) => shiftMonthISO(m, 1))}
          className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-surface-800 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-brand-500/20"
          aria-label="الشهر التالي"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
      </section>

      {/* Sub Tabs */}
      <div className="grid grid-cols-3 gap-2">
        {(
          [
            { id: 'payroll', label: 'صرف المرتبات', icon: Wallet },
            { id: 'deductions', label: 'الخصومات والسلف', icon: MinusCircle },
            { id: 'employees', label: 'إدارة الموظفين', icon: Users },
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

      {/* TAB 1: MONTHLY PAYROLL */}
      {subTab === 'payroll' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-2xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-3.5">
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">الرواتب الأساسية</p>
              <p className="text-base font-black text-slate-900 dark:text-white tabular-nums">
                {formatMoney(monthTotals.base, currency)}
              </p>
            </div>
            <div className="rounded-2xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-3.5">
              <p className="text-[11px] font-bold text-amber-600 dark:text-amber-400">إجمالي الخصومات</p>
              <p className="text-base font-black text-amber-600 dark:text-amber-400 tabular-nums">
                {formatMoney(monthTotals.deductions, currency)}
              </p>
            </div>
            <div className="rounded-2xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-3.5">
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">صافي المستحق</p>
              <p className="text-base font-black text-indigo-600 dark:text-indigo-400 tabular-nums">
                {formatMoney(monthTotals.netDue, currency)}
              </p>
            </div>
            <div className="rounded-2xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-3.5">
              <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">المدفوع فعلياً</p>
              <p className="text-base font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                {formatMoney(monthTotals.paid, currency)}
              </p>
            </div>
          </div>

          {/* Payment Method selector for one-tap approval */}
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 px-4 py-2.5">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">طريقة صرف المرتبات:</span>
            <div className="flex items-center gap-1.5">
              {(['cash', 'card'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPayMethod(m)}
                  className={`px-3 py-1 rounded-xl text-xs font-bold ${
                    payMethod === m
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-surface-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {m === 'cash' ? 'نقدي (كاش)' : 'بطاقة / تحويل'}
                </button>
              ))}
            </div>
          </div>

          {payrollRows.length === 0 ? (
            <div className="rounded-3xl bg-white dark:bg-surface-900 border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center space-y-3">
              <p className="text-sm font-bold text-slate-500 dark:text-slate-400">
                لم يتم إضافة موظفين بعد
              </p>
              <button
                type="button"
                onClick={() => setSubTab('employees')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-brand-500 text-slate-950 font-black text-xs"
              >
                <UserPlus className="w-4 h-4" />
                إضافة أول موظف
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {payrollRows.map((row) => (
                <div
                  key={row.employee.id}
                  className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-base font-black text-slate-900 dark:text-white">
                        {row.employee.name}
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {row.employee.role || 'موظف بالمطعم'}
                      </p>
                    </div>
                    {row.payment ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-xs font-black">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        تم الصرف ({formatShortDate(row.payment.paid_date)})
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-400 text-xs font-bold">
                        بانتظار الصرف
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 dark:bg-surface-800 p-3 text-center">
                    <div>
                      <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">الأساسي</p>
                      <p className="text-sm font-black text-slate-900 dark:text-white tabular-nums">
                        {formatMoney(row.baseSalary, currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-bold text-amber-600 dark:text-amber-400">الخصومات</p>
                      <p className="text-sm font-black text-amber-600 dark:text-amber-400 tabular-nums">
                        {formatMoney(row.totalDeductions, currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">صافي الراتب</p>
                      <p className="text-sm font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {formatMoney(row.netSalary, currency)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {row.payment ? (
                      <button
                        type="button"
                        onClick={() => void undoSalaryPayment(row.payment!.id)}
                        className="flex-1 py-2.5 rounded-2xl bg-slate-100 dark:bg-surface-800 text-slate-700 dark:text-slate-300 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-rose-500/15 hover:text-rose-600"
                      >
                        <RotateCcw className="w-4 h-4" />
                        تراجع عن الصرف
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          void approveAndPaySalary({
                            employee_id: row.employee.id,
                            month: selectedMonth,
                            base_salary: row.baseSalary,
                            total_deductions: row.totalDeductions,
                            net_paid: row.netSalary,
                            payment_method: payMethod,
                            paid_date: getTodayISO(),
                          })
                        }
                        className="flex-1 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-black flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 active:scale-[0.98] transition-all"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>اعتماد وصرف الراتب ({formatMoney(row.netSalary, currency)})</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setDedEmpId(row.employee.id);
                        setSubTab('deductions');
                      }}
                      className="px-3.5 py-3 rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-black shrink-0"
                    >
                      + خصم / سلفة
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: DEDUCTIONS & ADVANCES */}
      {subTab === 'deductions' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddDeduction}
            className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-card dark:shadow-card-dark space-y-3.5"
          >
            <h3 className="text-base font-black text-slate-900 dark:text-white">
              إضافة خصم أو سلفة ({formatArabicMonth(selectedMonth)})
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">الموظف</label>
                <select
                  value={dedEmpId || activeEmployees[0]?.id || ''}
                  onChange={(e) => setDedEmpId(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-3.5 py-3 text-sm font-bold text-slate-900 dark:text-white"
                  required
                >
                  {activeEmployees.length === 0 ? (
                    <option value="">لا يوجد موظفون — أضف موظفاً أولاً</option>
                  ) : (
                    activeEmployees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} ({emp.role || 'موظف'})
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  المبلغ ({currency})
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={dedAmountRaw}
                  onChange={(e) => setDedAmountRaw(e.target.value)}
                  placeholder="0.00"
                  className="w-full rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-4 py-2.5 text-lg font-black text-slate-900 dark:text-white tabular-nums"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">السبب</label>
                <input
                  type="text"
                  value={dedReason}
                  onChange={(e) => setDedReason(e.target.value)}
                  placeholder="مثلاً: سلفة نقدية / غياب / تأخير"
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">التاريخ</label>
                <input
                  type="date"
                  value={dedDate}
                  onChange={(e) => setDedDate(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-3.5 py-2.5 text-sm font-bold text-slate-900 dark:text-white"
                  required
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {['سلفة نقدية', 'غياب يوم', 'تأخير', 'كسر أو تلف'].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setDedReason(chip)}
                  className="px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-surface-800 text-[11px] font-bold text-slate-600 dark:text-slate-300"
                >
                  {chip}
                </button>
              ))}
            </div>

            <button
              type="submit"
              className="w-full py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-md"
            >
              <Plus className="w-5 h-5" />
              <span>تسجيل الخصم / السلفة</span>
            </button>
          </form>

          <div className="space-y-2.5">
            {monthDeductions.length === 0 ? (
              <div className="rounded-3xl bg-white dark:bg-surface-900 border border-dashed border-slate-300 dark:border-slate-700 p-7 text-center text-sm font-bold text-slate-500">
                لا توجد خصومات أو سلف مسجلة لهذا الشهر
              </div>
            ) : (
              monthDeductions.map((d) => (
                <div
                  key={d.id}
                  className="rounded-2xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-4 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-black text-slate-900 dark:text-white">{d.employeeName}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {d.reason} • {formatShortDate(d.date)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-amber-600 dark:text-amber-400 tabular-nums">
                      -{formatMoney(d.amount, currency)}
                    </span>
                    <button
                      type="button"
                      onClick={() => void deleteDeduction(d.id)}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                      aria-label="حذف الخصم"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: EMPLOYEES MANAGEMENT */}
      {subTab === 'employees' && (
        <div className="space-y-4">
          <form
            onSubmit={handleSaveEmployee}
            className="rounded-3xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-card dark:shadow-card-dark space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                {editingEmpId ? 'تعديل بيانات الموظف' : 'إضافة موظف جديد'}
              </h3>
              {editingEmpId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingEmpId(null);
                    setEmpName('');
                    setEmpRole('');
                    setEmpSalaryRaw('');
                    setEmpPhone('');
                  }}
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
                  اسم الموظف
                </label>
                <input
                  type="text"
                  value={empName}
                  onChange={(e) => setEmpName(e.target.value)}
                  placeholder="الاسم الكامل"
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-3.5 py-2.5 text-sm font-bold text-slate-900 dark:text-white"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  الوظيفة
                </label>
                <input
                  type="text"
                  value={empRole}
                  onChange={(e) => setEmpRole(e.target.value)}
                  placeholder="مثلاً: شيف / باريستا / كاشير / عامل صالة"
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  الراتب الشهري الأساسي ({currency})
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={empSalaryRaw}
                  onChange={(e) => setEmpSalaryRaw(e.target.value)}
                  placeholder="0.00"
                  className="w-full rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-3.5 py-2.5 text-lg font-black text-slate-900 dark:text-white tabular-nums"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  رقم الهاتف (اختياري)
                </label>
                <input
                  type="tel"
                  value={empPhone}
                  onChange={(e) => setEmpPhone(e.target.value)}
                  placeholder="091XXXXXXX"
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-sm flex items-center justify-center gap-2 shadow-md"
            >
              <UserPlus className="w-5 h-5" />
              <span>{editingEmpId ? 'حفظ تعديلات الموظف' : 'إضافة الموظف'}</span>
            </button>
          </form>

          <div className="space-y-2.5">
            {activeEmployees.map((emp) => (
              <div
                key={emp.id}
                className="rounded-2xl bg-white dark:bg-surface-900 border border-slate-200/80 dark:border-slate-800 p-4 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-black text-slate-900 dark:text-white">{emp.name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {emp.role || 'موظف'} {emp.phone ? `• ${emp.phone}` : ''}
                  </p>
                  <p className="text-xs font-black text-indigo-600 dark:text-indigo-400 mt-1 tabular-nums">
                    الراتب الأساسي: {formatMoney(emp.base_salary, currency)}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => startEditEmployee(emp)}
                    className="p-2 rounded-xl text-slate-500 hover:text-brand-600 hover:bg-slate-100 dark:hover:bg-surface-800"
                    aria-label="تعديل الموظف"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteEmpTarget(emp)}
                    className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                    aria-label="حذف الموظف"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteEmpTarget)}
        title="حذف موظف"
        message={
          deleteEmpTarget
            ? `هل تريد حذف الموظف "${deleteEmpTarget.name}" من القائمة النشطة؟`
            : ''
        }
        confirmLabel="حذف"
        danger
        onCancel={() => setDeleteEmpTarget(null)}
        onConfirm={async () => {
          if (deleteEmpTarget) {
            await deleteEmployee(deleteEmpTarget.id);
            setDeleteEmpTarget(null);
          }
        }}
      />
    </div>
  );
};
