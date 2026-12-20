import type {
  DateRangePreset,
  EmployeeRecord,
  FinancialSummary,
  LossRecord,
  PurchaseRecord,
  RentRecord,
  SalaryDeductionRecord,
  SalaryPaymentRecord,
  SaleRecord,
} from '../types';
import { getMonthStartISO, getTodayISO, getWeekStartISO, roundMoney } from './format';

export function resolveDateRange(
  preset: DateRangePreset,
  customStart: string,
  customEnd: string
): { start: string; end: string } {
  const today = getTodayISO();
  if (preset === 'today') return { start: today, end: today };
  if (preset === 'week') return { start: getWeekStartISO(today), end: today };
  if (preset === 'month') return { start: getMonthStartISO(today), end: today };
  const s = customStart || today;
  const e = customEnd || today;
  return s <= e ? { start: s, end: e } : { start: e, end: s };
}

export function isDateInRange(date: string, start: string, end: string): boolean {
  if (!date) return false;
  const d = date.slice(0, 10);
  return d >= start && d <= end;
}

export function calculateFinancialSummary(
  data: {
    sales: SaleRecord[];
    purchases: PurchaseRecord[];
    salaryPayments: SalaryPaymentRecord[];
    salaryDeductions: SalaryDeductionRecord[];
    rents: RentRecord[];
    losses: LossRecord[];
  },
  startDate: string,
  endDate: string
): FinancialSummary {
  const activeSales = data.sales.filter((s) => !s.deleted_at && isDateInRange(s.date, startDate, endDate));
  const activePurchases = data.purchases.filter((p) => !p.deleted_at && isDateInRange(p.date, startDate, endDate));
  const activePayments = data.salaryPayments.filter(
    (sp) => !sp.deleted_at && isDateInRange(sp.paid_date, startDate, endDate)
  );
  const activeDeductions = data.salaryDeductions.filter(
    (sd) => !sd.deleted_at && isDateInRange(sd.date, startDate, endDate)
  );
  const activeRents = data.rents.filter((r) => !r.deleted_at && isDateInRange(r.date, startDate, endDate));
  const activeLosses = data.losses.filter((l) => !l.deleted_at && isDateInRange(l.date, startDate, endDate));

  let salesCash = 0;
  let salesCard = 0;
  let salesPresto = 0;
  for (const s of activeSales) {
    if (s.channel === 'cash') salesCash += Number(s.amount) || 0;
    else if (s.channel === 'card') salesCard += Number(s.amount) || 0;
    else if (s.channel === 'presto') salesPresto += Number(s.amount) || 0;
  }
  const totalSales = roundMoney(salesCash + salesCard + salesPresto);

  let purchasesCash = 0;
  let purchasesCard = 0;
  for (const p of activePurchases) {
    if (p.payment_method === 'cash') purchasesCash += Number(p.amount) || 0;
    else purchasesCard += Number(p.amount) || 0;
  }
  const totalPurchases = roundMoney(purchasesCash + purchasesCard);

  let salariesPaid = 0;
  let salariesCash = 0;
  let paidSalariesDeductions = 0;
  for (const sp of activePayments) {
    salariesPaid += Number(sp.net_paid) || 0;
    paidSalariesDeductions += Number(sp.total_deductions) || 0;
    if (sp.payment_method === 'cash') salariesCash += Number(sp.net_paid) || 0;
  }
  const periodLoggedDeductions = activeDeductions.reduce((acc, d) => acc + (Number(d.amount) || 0), 0);
  // Show total deductions recorded in the period (or deducted on paid salaries if higher)
  const salariesDeductions = roundMoney(Math.max(periodLoggedDeductions, paidSalariesDeductions));

  let rentsPaid = 0;
  let rentsCash = 0;
  let rentsDue = 0;
  for (const r of activeRents) {
    const amt = Number(r.amount) || 0;
    if (r.status === 'paid') {
      rentsPaid += amt;
      if (r.payment_method === 'cash') rentsCash += amt;
    } else {
      rentsDue += amt;
    }
  }

  const totalLosses = roundMoney(activeLosses.reduce((acc, l) => acc + (Number(l.amount) || 0), 0));

  const totalExpenses = roundMoney(totalPurchases + salariesPaid + rentsPaid + totalLosses);
  // صافي المربح = إجمالي المبيعات - (المشتريات + المرتبات الصافية المدفوعة + الإيجارات + الخسائر)
  const netProfit = roundMoney(totalSales - totalExpenses);

  // الكاش المفترض في الدرج = مبيعات الكاش - مشتريات الكاش - رواتب الكاش - إيجارات الكاش
  const expectedDrawerCash = roundMoney(salesCash - purchasesCash - salariesCash - rentsCash);

  return {
    salesCash: roundMoney(salesCash),
    salesCard: roundMoney(salesCard),
    salesPresto: roundMoney(salesPresto),
    totalSales,
    purchasesCash: roundMoney(purchasesCash),
    purchasesCard: roundMoney(purchasesCard),
    totalPurchases,
    salariesPaid: roundMoney(salariesPaid),
    salariesCash: roundMoney(salariesCash),
    salariesDeductions,
    rentsPaid: roundMoney(rentsPaid),
    rentsCash: roundMoney(rentsCash),
    rentsDue: roundMoney(rentsDue),
    totalLosses,
    totalExpenses,
    expectedDrawerCash,
    netProfit,
  };
}

export interface EmployeeMonthlyPayroll {
  employee: EmployeeRecord;
  baseSalary: number;
  deductions: SalaryDeductionRecord[];
  totalDeductions: number;
  netSalary: number;
  payment: SalaryPaymentRecord | null;
}

export function calculateMonthlyPayroll(
  employees: EmployeeRecord[],
  deductions: SalaryDeductionRecord[],
  payments: SalaryPaymentRecord[],
  monthISO: string
): EmployeeMonthlyPayroll[] {
  const activeEmployees = employees.filter((e) => !e.deleted_at && e.active);
  const monthDeductions = deductions.filter((d) => !d.deleted_at && d.month === monthISO);
  const monthPayments = payments.filter((p) => !p.deleted_at && p.month === monthISO);

  return activeEmployees.map((emp) => {
    const empDeductions = monthDeductions.filter((d) => d.employee_id === emp.id);
    const totalDeductions = roundMoney(empDeductions.reduce((acc, d) => acc + (Number(d.amount) || 0), 0));
    const baseSalary = roundMoney(Number(emp.base_salary) || 0);
    const netSalary = roundMoney(Math.max(0, baseSalary - totalDeductions));
    const payment = monthPayments.find((p) => p.employee_id === emp.id) || null;
    return {
      employee: emp,
      baseSalary,
      deductions: empDeductions,
      totalDeductions,
      netSalary,
      payment,
    };
  });
}
