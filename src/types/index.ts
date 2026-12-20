export type PaymentChannel = 'cash' | 'card' | 'presto';
export type SimplePaymentMethod = 'cash' | 'card';
export type RentStatus = 'paid' | 'due';
export type LossType = 'spoilage' | 'cash_shortage' | 'cancelled_orders' | 'other';
export type InventoryUnit = 'كيلو' | 'صندوق' | 'قطعة' | 'لتر';
export type InventoryChangeType = 'in' | 'out' | 'adjust';

export interface BaseRecord {
  id: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface AppSettings {
  id: 'default';
  restaurant_name: string;
  logo_data_url: string | null;
  currency: string;
  pin_enabled: boolean;
  pin_hash: string | null;
  pin_setup_completed: boolean;
  updated_at: string;
}

export interface SaleRecord extends BaseRecord {
  amount: number;
  channel: PaymentChannel;
  date: string; // YYYY-MM-DD
  note: string;
}

export interface PurchaseRecord extends BaseRecord {
  amount: number;
  description: string;
  payment_method: SimplePaymentMethod;
  date: string; // YYYY-MM-DD
  note: string;
}

export interface EmployeeRecord extends BaseRecord {
  name: string;
  role: string;
  base_salary: number;
  phone: string;
  active: boolean;
}

export interface SalaryDeductionRecord extends BaseRecord {
  employee_id: string;
  amount: number;
  reason: string;
  date: string; // YYYY-MM-DD
  month: string; // YYYY-MM
}

export interface SalaryPaymentRecord extends BaseRecord {
  employee_id: string;
  month: string; // YYYY-MM
  base_salary: number;
  total_deductions: number;
  net_paid: number;
  payment_method: SimplePaymentMethod;
  paid_date: string; // YYYY-MM-DD
  note: string;
}

export interface RentRecord extends BaseRecord {
  month: string; // YYYY-MM
  category: string;
  amount: number;
  status: RentStatus;
  payment_method: SimplePaymentMethod;
  date: string; // YYYY-MM-DD
  note: string;
}

export interface InventoryItemRecord extends BaseRecord {
  name: string;
  unit: InventoryUnit;
  current_quantity: number;
  min_threshold: number;
  approx_cost: number | null;
}

export interface InventoryLogRecord extends BaseRecord {
  item_id: string;
  item_name: string;
  change_type: InventoryChangeType;
  quantity_delta: number;
  quantity_after: number;
  note: string;
  date: string; // YYYY-MM-DD
}

export interface LossRecord extends BaseRecord {
  amount: number;
  loss_type: LossType;
  date: string; // YYYY-MM-DD
  reason: string;
}

export interface DailyClosingRecord {
  id: string;
  closing_date: string; // YYYY-MM-DD
  sales_cash: number;
  sales_card: number;
  sales_presto: number;
  total_sales: number;
  total_purchases: number;
  purchases_cash: number;
  salaries_paid: number;
  salaries_cash: number;
  rents_paid: number;
  rents_cash: number;
  total_losses: number;
  expected_drawer_cash: number;
  actual_drawer_cash: number | null;
  cash_difference: number | null;
  net_profit: number;
  note: string;
  closed_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export type TableName =
  | 'app_settings'
  | 'sales'
  | 'purchases'
  | 'employees'
  | 'salary_deductions'
  | 'salary_payments'
  | 'rents'
  | 'inventory_items'
  | 'inventory_logs'
  | 'losses'
  | 'daily_closings';

export interface FullDataset {
  settings: AppSettings;
  sales: SaleRecord[];
  purchases: PurchaseRecord[];
  employees: EmployeeRecord[];
  salary_deductions: SalaryDeductionRecord[];
  salary_payments: SalaryPaymentRecord[];
  rents: RentRecord[];
  inventory_items: InventoryItemRecord[];
  inventory_logs: InventoryLogRecord[];
  losses: LossRecord[];
  daily_closings: DailyClosingRecord[];
}

export type ActiveTab =
  | 'dashboard'
  | 'sales'
  | 'purchases'
  | 'closing'
  | 'salaries'
  | 'rents'
  | 'inventory'
  | 'losses'
  | 'settings';

export type DateRangePreset = 'today' | 'week' | 'month' | 'custom';

export interface FinancialSummary {
  salesCash: number;
  salesCard: number;
  salesPresto: number;
  totalSales: number;
  purchasesCash: number;
  purchasesCard: number;
  totalPurchases: number;
  salariesPaid: number;
  salariesCash: number;
  salariesDeductions: number;
  rentsPaid: number;
  rentsCash: number;
  rentsDue: number;
  totalLosses: number;
  totalExpenses: number;
  expectedDrawerCash: number;
  netProfit: number;
}

export interface UpdateInfo {
  version: string;
  releaseNotes: string;
  downloadUrl: string;
  htmlUrl: string;
  isRequired: boolean;
  publishedAt: string;
}

export type SyncState = 'idle' | 'syncing' | 'synced' | 'offline' | 'unconfigured' | 'error';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
}
