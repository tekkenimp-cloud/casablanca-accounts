import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Network } from '@capacitor/network';
import { StatusBar, Style } from '@capacitor/status-bar';
import {
  clearBusinessDataLocal,
  createDefaultSettings,
  getMeta,
  getPendingQueue,
  loadFullDataset,
  putRecord,
  replaceFullDatasetLocal,
} from '../db/localDb';
import { checkPwaUpdateManually, initPwaAutoUpdater } from '../services/pwaUpdater';
import { isSupabaseConfigured, saveLocalSupabaseConfig } from '../services/supabaseClient';
import { clearRemoteBusinessData, runFullSync, subscribeToRealtimeUpdates } from '../services/syncEngine';
import { checkForGitHubUpdate } from '../services/updater';
import type {
  ActiveTab,
  AppSettings,
  DailyClosingRecord,
  EmployeeRecord,
  FullDataset,
  InventoryChangeType,
  InventoryItemRecord,
  InventoryLogRecord,
  InventoryUnit,
  LossRecord,
  LossType,
  PaymentChannel,
  PurchaseRecord,
  RentRecord,
  RentStatus,
  SalaryDeductionRecord,
  SalaryPaymentRecord,
  SaleRecord,
  SimplePaymentMethod,
  SyncState,
  ToastMessage,
  UpdateInfo,
} from '../types';
import { generateId, getTodayISO, hashPin, roundMoney } from '../utils/format';

type ThemeMode = 'dark' | 'light';

interface AppContextValue {
  dataset: FullDataset;
  ready: boolean;
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  isLocked: boolean;
  needsInitialPinSetup: boolean;
  lockApp: () => void;
  unlockApp: (pin: string) => Promise<boolean>;
  completeInitialPinSetup: (pin: string | null) => Promise<void>;
  updatePin: (newPin: string) => Promise<void>;
  disablePinWithCheck: (currentPin: string) => Promise<boolean>;
  verifyCurrentPin: (pin: string) => Promise<boolean>;

  // Sync & Online
  isOnline: boolean;
  syncState: SyncState;
  pendingCount: number;
  lastSyncedAt: string | null;
  syncNow: (silent?: boolean) => Promise<void>;
  configureSupabase: (url: string, key: string) => Promise<void>;

  // Updates
  updateModalInfo: UpdateInfo | null;
  dismissUpdateModal: () => void;
  checkingUpdate: boolean;
  checkForUpdatesManual: () => Promise<void>;
  pwaUpdateReady: boolean;
  applyPwaUpdate: () => void;

  // Toasts
  toasts: ToastMessage[];
  showToast: (message: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;

  // CRUD: Sales
  addSale: (input: { amount: number; channel: PaymentChannel; date: string; note: string }) => Promise<void>;
  updateSale: (
    id: string,
    input: { amount: number; channel: PaymentChannel; date: string; note: string }
  ) => Promise<void>;
  deleteSale: (id: string) => Promise<void>;

  // CRUD: Purchases
  addPurchase: (input: {
    amount: number;
    description: string;
    payment_method: SimplePaymentMethod;
    date: string;
    note: string;
  }) => Promise<void>;
  updatePurchase: (
    id: string,
    input: {
      amount: number;
      description: string;
      payment_method: SimplePaymentMethod;
      date: string;
      note: string;
    }
  ) => Promise<void>;
  deletePurchase: (id: string) => Promise<void>;

  // CRUD: Salaries & Employees
  addEmployee: (input: { name: string; role: string; base_salary: number; phone: string }) => Promise<void>;
  updateEmployee: (
    id: string,
    input: { name: string; role: string; base_salary: number; phone: string; active: boolean }
  ) => Promise<void>;
  deleteEmployee: (id: string) => Promise<void>;
  addDeduction: (input: {
    employee_id: string;
    amount: number;
    reason: string;
    date: string;
    month: string;
  }) => Promise<void>;
  deleteDeduction: (id: string) => Promise<void>;
  approveAndPaySalary: (input: {
    employee_id: string;
    month: string;
    base_salary: number;
    total_deductions: number;
    net_paid: number;
    payment_method: SimplePaymentMethod;
    paid_date: string;
    note?: string;
  }) => Promise<void>;
  undoSalaryPayment: (id: string) => Promise<void>;

  // CRUD: Rents
  addRent: (input: {
    month: string;
    category: string;
    amount: number;
    status: RentStatus;
    payment_method: SimplePaymentMethod;
    date: string;
    note: string;
  }) => Promise<void>;
  updateRent: (
    id: string,
    input: {
      month: string;
      category: string;
      amount: number;
      status: RentStatus;
      payment_method: SimplePaymentMethod;
      date: string;
      note: string;
    }
  ) => Promise<void>;
  markRentPaid: (id: string, paymentMethod?: SimplePaymentMethod) => Promise<void>;
  deleteRent: (id: string) => Promise<void>;

  // CRUD: Inventory
  addInventoryItem: (input: {
    name: string;
    unit: InventoryUnit;
    current_quantity: number;
    min_threshold: number;
    approx_cost: number | null;
  }) => Promise<void>;
  updateInventoryItem: (
    id: string,
    input: {
      name: string;
      unit: InventoryUnit;
      current_quantity: number;
      min_threshold: number;
      approx_cost: number | null;
    }
  ) => Promise<void>;
  deleteInventoryItem: (id: string) => Promise<void>;
  adjustInventoryStock: (
    itemId: string,
    changeType: InventoryChangeType,
    deltaAmount: number,
    note?: string
  ) => Promise<void>;

  // CRUD: Losses
  addLoss: (input: { amount: number; loss_type: LossType; date: string; reason: string }) => Promise<void>;
  updateLoss: (
    id: string,
    input: { amount: number; loss_type: LossType; date: string; reason: string }
  ) => Promise<void>;
  deleteLoss: (id: string) => Promise<void>;

  // Daily Closings
  saveDailyClosing: (closing: Omit<DailyClosingRecord, 'id' | 'closed_at' | 'updated_at' | 'deleted_at'>) => Promise<void>;
  deleteDailyClosing: (id: string) => Promise<void>;

  // Settings & Data Management
  updateRestaurantProfile: (name: string, logoDataUrl: string | null) => Promise<void>;
  importJsonBackup: (rawJson: string) => Promise<boolean>;
  resetAllBusinessData: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

const THEME_STORAGE_KEY = 'casablanca_theme_mode';

function emptyDataset(): FullDataset {
  return {
    settings: createDefaultSettings(),
    sales: [],
    purchases: [],
    employees: [],
    salary_deductions: [],
    salary_payments: [],
    rents: [],
    inventory_items: [],
    inventory_logs: [],
    losses: [],
    daily_closings: [],
  };
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [dataset, setDataset] = useState<FullDataset>(emptyDataset);
  const [ready, setReady] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  const [isLocked, setIsLocked] = useState(false);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [syncState, setSyncState] = useState<SyncState>(() =>
    isSupabaseConfigured() ? 'idle' : 'unconfigured'
  );
  const [pendingCount, setPendingCount] = useState(0);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [updateModalInfo, setUpdateModalInfo] = useState<UpdateInfo | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [pwaUpdateReady, setPwaUpdateReady] = useState(false);
  const pwaApplyFnRef = useRef<(() => void) | null>(null);

  const activeTabRef = useRef<ActiveTab>(activeTab);
  activeTabRef.current = activeTab;

  const showToast = useCallback((message: string, type: ToastMessage['type'] = 'success') => {
    const id = generateId();
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshFromDb = useCallback(async () => {
    const [loaded, queue, syncedAt] = await Promise.all([
      loadFullDataset(),
      getPendingQueue(),
      getMeta('last_synced_at'),
    ]);
    setDataset(loaded);
    setPendingCount(queue.length);
    setLastSyncedAt(syncedAt);
    return loaded;
  }, []);

  const syncNow = useCallback(
    async (silent = true) => {
      if (!isSupabaseConfigured()) {
        setSyncState('unconfigured');
        return;
      }
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setSyncState('offline');
        if (!silent) showToast('لا يوجد اتصال بالإنترنت — البيانات محفوظة محلياً', 'warning');
        return;
      }
      setSyncState('syncing');
      const res = await runFullSync();
      await refreshFromDb();

      if (res.status === 'synced') {
        setSyncState('synced');
        if (!silent) {
          showToast('تمت المزامنة السحابية بنجاح', 'success');
        }
      } else if (res.status === 'offline') {
        setSyncState('offline');
      } else if (res.status === 'unconfigured') {
        setSyncState('unconfigured');
      } else {
        setSyncState('error');
        if (!silent) {
          showToast(res.errorMessage || 'تعذر الاتصال بالسحابة حالياً', 'error');
        }
      }
    },
    [refreshFromDb, showToast]
  );

  const syncDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleBackgroundSync = useCallback(() => {
    if (syncDebounceRef.current) clearTimeout(syncDebounceRef.current);
    syncDebounceRef.current = setTimeout(() => {
      void syncNow(true);
    }, 500);
  }, [syncNow]);

  // Apply theme class + Capacitor status bar + meta theme-color
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#0d1322' : '#ffffff');
    }

    if (Capacitor.isNativePlatform()) {
      StatusBar.setStyle({ style: theme === 'dark' ? Style.Dark : Style.Light }).catch(() => {});
      StatusBar.setBackgroundColor({ color: theme === 'dark' ? '#0d1322' : '#ffffff' }).catch(() => {});
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  // GitHub Release Auto-Updater runner (silent on auto checks)
  const lastAutoCheckRef = useRef(0);
  const runAutoUpdateCheck = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && now - lastAutoCheckRef.current < 30_000) return;
    lastAutoCheckRef.current = now;

    const result = await checkForGitHubUpdate();
    if (result.hasUpdate && result.update) {
      setUpdateModalInfo(result.update);
    }
  }, []);

  const checkForUpdatesManual = useCallback(async () => {
    setCheckingUpdate(true);
    try {
      const pwaFound = await checkPwaUpdateManually();
      if (pwaFound) {
        showToast('تم العثور على تحديث جديد للنسخة السحابية — جاري التحديث', 'info');
        return;
      }

      const result = await checkForGitHubUpdate();
      if (result.hasUpdate && result.update) {
        setUpdateModalInfo(result.update);
      } else if (result.status === 'offline') {
        showToast('لا يوجد اتصال بالإنترنت للتحقق من التحديثات', 'warning');
      } else if (result.status === 'unconfigured') {
        showToast('أنت تستخدم أحدث إصدار مثبت حالياً', 'info');
      } else if (result.status === 'up_to_date') {
        showToast('التطبيق محدث لآخر إصدار بالفعل', 'success');
      } else {
        showToast('تعذر التحقق من التحديثات حالياً، حاول لاحقاً', 'warning');
      }
    } finally {
      setCheckingUpdate(false);
    }
  }, [showToast]);

  const dismissUpdateModal = useCallback(() => {
    setUpdateModalInfo((prev) => (prev?.isRequired ? prev : null));
  }, []);

  // Initial Boot: load local DB, lock if PIN enabled, kick off sync + realtime + updaters
  useEffect(() => {
    let mounted = true;
    let unsubscribeRealtime = () => {};

    const boot = async () => {
      const loaded = await refreshFromDb();
      if (!mounted) return;
      if (loaded.settings.pin_enabled && loaded.settings.pin_hash) {
        setIsLocked(true);
      }
      setReady(true);

      // Update document title dynamically
      document.title = `${loaded.settings.restaurant_name || 'كازا بلانكا'} - منظومة الحسابات`;

      // Start PWA auto-updater on Web / iPhone
      void initPwaAutoUpdater((applyFn) => {
        pwaApplyFnRef.current = applyFn;
        setPwaUpdateReady(true);
      });

      // Trigger 1: Check GitHub updates on app launch
      void runAutoUpdateCheck(true);

      // Initial sync + realtime subscription
      if (isSupabaseConfigured()) {
        void syncNow(true);
        unsubscribeRealtime = subscribeToRealtimeUpdates(() => {
          void refreshFromDb();
        });
      }
    };

    void boot();

    return () => {
      mounted = false;
      unsubscribeRealtime();
    };
  }, [refreshFromDb, runAutoUpdateCheck, syncNow]);

  // Keep page title updated with restaurant name
  useEffect(() => {
    if (dataset.settings.restaurant_name) {
      document.title = `${dataset.settings.restaurant_name} - منظومة الحسابات`;
    }
  }, [dataset.settings.restaurant_name]);

  // Triggers 2 & 3: Network reconnect + Foreground resume (Web + Capacitor native)
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void syncNow(true);
      void runAutoUpdateCheck(false);
    };
    const handleOffline = () => {
      setIsOnline(false);
      setSyncState('offline');
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void syncNow(true);
        void runAutoUpdateCheck(false);
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibility);

    let netListenerRemove: (() => void) | null = null;
    let appStateRemove: (() => void) | null = null;
    let appResumeRemove: (() => void) | null = null;
    let backBtnRemove: (() => void) | null = null;

    if (Capacitor.isNativePlatform()) {
      Network.addListener('networkStatusChange', (status) => {
        setIsOnline(status.connected);
        if (status.connected) {
          void syncNow(true);
          void runAutoUpdateCheck(false);
        } else {
          setSyncState('offline');
        }
      })
        .then((h) => {
          netListenerRemove = () => void h.remove();
        })
        .catch(() => {});

      CapApp.addListener('appStateChange', ({ isActive }) => {
        if (isActive) {
          void syncNow(true);
          void runAutoUpdateCheck(false);
        }
      })
        .then((h) => {
          appStateRemove = () => void h.remove();
        })
        .catch(() => {});

      CapApp.addListener('resume', () => {
        void syncNow(true);
        void runAutoUpdateCheck(false);
      })
        .then((h) => {
          appResumeRemove = () => void h.remove();
        })
        .catch(() => {});

      CapApp.addListener('backButton', ({ canGoBack }) => {
        if (activeTabRef.current !== 'dashboard') {
          setActiveTab('dashboard');
        } else if (!canGoBack) {
          void CapApp.minimizeApp();
        }
      })
        .then((h) => {
          backBtnRemove = () => void h.remove();
        })
        .catch(() => {});
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibility);
      netListenerRemove?.();
      appStateRemove?.();
      appResumeRemove?.();
      backBtnRemove?.();
    };
  }, [runAutoUpdateCheck, syncNow]);

  // PIN Operations
  const lockApp = useCallback(() => {
    if (dataset.settings.pin_enabled && dataset.settings.pin_hash) {
      setIsLocked(true);
    } else {
      showToast('قم بتفعيل الرمز السري أولاً من الإعدادات', 'info');
      setActiveTab('settings');
    }
  }, [dataset.settings.pin_enabled, dataset.settings.pin_hash, showToast]);

  const verifyCurrentPin = useCallback(
    async (pin: string) => {
      if (!dataset.settings.pin_hash) return false;
      const hashed = await hashPin(pin);
      return hashed === dataset.settings.pin_hash;
    },
    [dataset.settings.pin_hash]
  );

  const unlockApp = useCallback(
    async (pin: string) => {
      const ok = await verifyCurrentPin(pin);
      if (ok) setIsLocked(false);
      return ok;
    },
    [verifyCurrentPin]
  );

  const saveSettings = useCallback(
    async (updated: AppSettings) => {
      await putRecord('app_settings', updated, true);
      await refreshFromDb();
      scheduleBackgroundSync();
    },
    [refreshFromDb, scheduleBackgroundSync]
  );

  const completeInitialPinSetup = useCallback(
    async (pin: string | null) => {
      const now = new Date().toISOString();
      const hashed = pin ? await hashPin(pin) : null;
      const updated: AppSettings = {
        ...dataset.settings,
        pin_enabled: Boolean(hashed),
        pin_hash: hashed,
        pin_setup_completed: true,
        updated_at: now,
      };
      await saveSettings(updated);
      setIsLocked(false);
      showToast(pin ? 'تم تفعيل رمز الحماية بنجاح' : 'تم حفظ الإعدادات — يمكنك تفعيل الرمز السري لاحقاً', 'success');
    },
    [dataset.settings, saveSettings, showToast]
  );

  const updatePin = useCallback(
    async (newPin: string) => {
      const hashed = await hashPin(newPin);
      const updated: AppSettings = {
        ...dataset.settings,
        pin_enabled: true,
        pin_hash: hashed,
        pin_setup_completed: true,
        updated_at: new Date().toISOString(),
      };
      await saveSettings(updated);
      showToast('تم حفظ الرمز السري الجديد بنجاح', 'success');
    },
    [dataset.settings, saveSettings, showToast]
  );

  const disablePinWithCheck = useCallback(
    async (currentPin: string) => {
      const ok = await verifyCurrentPin(currentPin);
      if (!ok) return false;
      const updated: AppSettings = {
        ...dataset.settings,
        pin_enabled: false,
        pin_hash: null,
        pin_setup_completed: true,
        updated_at: new Date().toISOString(),
      };
      await saveSettings(updated);
      setIsLocked(false);
      showToast('تم إلغاء قفل الرمز السري', 'info');
      return true;
    },
    [dataset.settings, saveSettings, showToast, verifyCurrentPin]
  );

  const updateRestaurantProfile = useCallback(
    async (name: string, logoDataUrl: string | null) => {
      const cleanName = name.trim() || 'كازا بلانكا';
      const updated: AppSettings = {
        ...dataset.settings,
        restaurant_name: cleanName,
        logo_data_url: logoDataUrl,
        updated_at: new Date().toISOString(),
      };
      await saveSettings(updated);
      showToast('تم تحديث بيانات المطعم بنجاح', 'success');
    },
    [dataset.settings, saveSettings, showToast]
  );

  const configureSupabase = useCallback(
    async (url: string, key: string) => {
      saveLocalSupabaseConfig(url, key);
      if (isSupabaseConfigured()) {
        await syncNow(false);
      } else {
        setSyncState('unconfigured');
        showToast('تم فصل الربط السحابي — يعمل التطبيق محلياً', 'info');
      }
    },
    [showToast, syncNow]
  );

  // ---------------- CRUD: SALES ----------------
  const addSale = useCallback(
    async (input: { amount: number; channel: PaymentChannel; date: string; note: string }) => {
      const now = new Date().toISOString();
      const record: SaleRecord = {
        id: generateId(),
        amount: roundMoney(input.amount),
        channel: input.channel,
        date: input.date || getTodayISO(),
        note: input.note.trim(),
        created_at: now,
        updated_at: now,
        deleted_at: null,
      };
      await putRecord('sales', record, true);
      await refreshFromDb();
      scheduleBackgroundSync();
      showToast('تم تسجيل عملية البيع بنجاح', 'success');
    },
    [refreshFromDb, scheduleBackgroundSync, showToast]
  );

  const updateSale = useCallback(
    async (id: string, input: { amount: number; channel: PaymentChannel; date: string; note: string }) => {
      const existing = dataset.sales.find((s) => s.id === id);
      if (!existing) return;
      const updated: SaleRecord = {
        ...existing,
        amount: roundMoney(input.amount),
        channel: input.channel,
        date: input.date,
        note: input.note.trim(),
        updated_at: new Date().toISOString(),
      };
      await putRecord('sales', updated, true);
      await refreshFromDb();
      scheduleBackgroundSync();
      showToast('تم تعديل عملية البيع', 'success');
    },
    [dataset.sales, refreshFromDb, scheduleBackgroundSync, showToast]
  );

  const deleteSale = useCallback(
    async (id: string) => {
      const existing = dataset.sales.find((s) => s.id === id);
      if (!existing) return;
      const now = new Date().toISOString();
      await putRecord('sales', { ...existing, deleted_at: now, updated_at: now }, true);
      await refreshFromDb();
      scheduleBackgroundSync();
      showToast('تم حذف عملية البيع', 'info');
    },
    [dataset.sales, refreshFromDb, scheduleBackgroundSync, showToast]
  );

  // ---------------- CRUD: PURCHASES ----------------
  const addPurchase = useCallback(
    async (input: {
      amount: number;
      description: string;
      payment_method: SimplePaymentMethod;
      date: string;
      note: string;
    }) => {
      const now = new Date().toISOString();
      const record: PurchaseRecord = {
        id: generateId(),
        amount: roundMoney(input.amount),
        description: input.description.trim(),
        payment_method: input.payment_method,
        date: input.date || getTodayISO(),
        note: input.note.trim(),
        created_at: now,
        updated_at: now,
        deleted_at: null,
      };
      await putRecord('purchases', record, true);
      await refreshFromDb();
      scheduleBackgroundSync();
      showToast('تم تسجيل المشتريات بنجاح', 'success');
    },
    [refreshFromDb, scheduleBackgroundSync, showToast]
  );

  const updatePurchase = useCallback(
    async (
      id: string,
      input: {
        amount: number;
        description: string;
        payment_method: SimplePaymentMethod;
        date: string;
        note: string;
      }
    ) => {
      const existing = dataset.purchases.find((p) => p.id === id);
      if (!existing) return;
      const updated: PurchaseRecord = {
        ...existing,
        amount: roundMoney(input.amount),
        description: input.description.trim(),
        payment_method: input.payment_method,
        date: input.date,
        note: input.note.trim(),
        updated_at: new Date().toISOString(),
      };
      await putRecord('purchases', updated, true);
      await refreshFromDb();
      scheduleBackgroundSync();
      showToast('تم تعديل فاتورة المشتريات', 'success');
    },
    [dataset.purchases, refreshFromDb, scheduleBackgroundSync, showToast]
  );

  const deletePurchase = useCallback(
    async (id: string) => {
      const existing = dataset.purchases.find((p) => p.id === id);
      if (!existing) return;
      const now = new Date().toISOString();
      await putRecord('purchases', { ...existing, deleted_at: now, updated_at: now }, true);
      await refreshFromDb();
      scheduleBackgroundSync();
      showToast('تم حذف سجل المشتريات', 'info');
    },
    [dataset.purchases, refreshFromDb, scheduleBackgroundSync, showToast]
  );

  // ---------------- CRUD: EMPLOYEES & SALARIES ----------------
  const addEmployee = useCallback(
    async (input: { name: string; role: string; base_salary: number; phone: string }) => {
      const now = new Date().toISOString();
      const record: EmployeeRecord = {
        id: generateId(),
        name: input.name.trim(),
        role: input.role.trim(),
        base_salary: roundMoney(input.base_salary),
        phone: input.phone.trim(),
        active: true,
        created_at: now,
        updated_at: now,
        deleted_at: null,
      };
      await putRecord('employees', record, true);
      await refreshFromDb();
      scheduleBackgroundSync();
      showToast('تم إضافة الموظف بنجاح', 'success');
    },
    [refreshFromDb, scheduleBackgroundSync, showToast]
  );

  const updateEmployee = useCallback(
    async (
      id: string,
      input: { name: string; role: string; base_salary: number; phone: string; active: boolean }
    ) => {
      const existing = dataset.employees.find((e) => e.id === id);
      if (!existing) return;
      const updated: EmployeeRecord = {
        ...existing,
        name: input.name.trim(),
        role: input.role.trim(),
        base_salary: roundMoney(input.base_salary),
        phone: input.phone.trim(),
        active: input.active,
        updated_at: new Date().toISOString(),
      };
      await putRecord('employees', updated, true);
      await refreshFromDb();
      scheduleBackgroundSync();
      showToast('تم تحديث بيانات الموظف', 'success');
    },
    [dataset.employees, refreshFromDb, scheduleBackgroundSync, showToast]
  );

  const deleteEmployee = useCallback(
    async (id: string) => {
      const existing = dataset.employees.find((e) => e.id === id);
      if (!existing) return;
      const now = new Date().toISOString();
      await putRecord('employees', { ...existing, active: false, deleted_at: now, updated_at: now }, true);
      await refreshFromDb();
      scheduleBackgroundSync();
      showToast('تم حذف الموظف', 'info');
    },
    [dataset.employees, refreshFromDb, scheduleBackgroundSync, showToast]
  );

  const addDeduction = useCallback(
    async (input: { employee_id: string; amount: number; reason: string; date: string; month: string }) => {
      const now = new Date().toISOString();
      const record: SalaryDeductionRecord = {
        id: generateId(),
        employee_id: input.employee_id,
        amount: roundMoney(input.amount),
        reason: input.reason.trim() || 'سلفة / خصم',
        date: input.date || getTodayISO(),
        month: input.month || (input.date || getTodayISO()).slice(0, 7),
        created_at: now,
        updated_at: now,
        deleted_at: null,
      };
      await putRecord('salary_deductions', record, true);
      await refreshFromDb();
      scheduleBackgroundSync();
      showToast('تم تسجيل الخصم / السلفة بنجاح', 'success');
    },
    [refreshFromDb, scheduleBackgroundSync, showToast]
  );

  const deleteDeduction = useCallback(
    async (id: string) => {
      const existing = dataset.salary_deductions.find((d) => d.id === id);
      if (!existing) return;
      const now = new Date().toISOString();
      await putRecord('salary_deductions', { ...existing, deleted_at: now, updated_at: now }, true);
      await refreshFromDb();
      scheduleBackgroundSync();
      showToast('تم حذف الخصم', 'info');
    },
    [dataset.salary_deductions, refreshFromDb, scheduleBackgroundSync, showToast]
  );

  const approveAndPaySalary = useCallback(
    async (input: {
      employee_id: string;
      month: string;
      base_salary: number;
      total_deductions: number;
      net_paid: number;
      payment_method: SimplePaymentMethod;
      paid_date: string;
      note?: string;
    }) => {
      const existingActive = dataset.salary_payments.find(
        (sp) => !sp.deleted_at && sp.employee_id === input.employee_id && sp.month === input.month
      );
      const now = new Date().toISOString();
      const record: SalaryPaymentRecord = {
        id: existingActive ? existingActive.id : generateId(),
        employee_id: input.employee_id,
        month: input.month,
        base_salary: roundMoney(input.base_salary),
        total_deductions: roundMoney(input.total_deductions),
        net_paid: roundMoney(input.net_paid),
        payment_method: input.payment_method,
        paid_date: input.paid_date || getTodayISO(),
        note: (input.note || '').trim(),
        created_at: existingActive ? existingActive.created_at : now,
        updated_at: now,
        deleted_at: null,
      };
      await putRecord('salary_payments', record, true);
      await refreshFromDb();
      scheduleBackgroundSync();
      showToast('تم اعتماد وصرف الراتب واحتسابه في الأرباح والخسائر', 'success');
    },
    [dataset.salary_payments, refreshFromDb, scheduleBackgroundSync, showToast]
  );

  const undoSalaryPayment = useCallback(
    async (id: string) => {
      const existing = dataset.salary_payments.find((p) => p.id === id);
      if (!existing) return;
      const now = new Date().toISOString();
      await putRecord('salary_payments', { ...existing, deleted_at: now, updated_at: now }, true);
      await refreshFromDb();
      scheduleBackgroundSync();
      showToast('تم إلغاء صرف الراتب', 'info');
    },
    [dataset.salary_payments, refreshFromDb, scheduleBackgroundSync, showToast]
  );

  // ---------------- CRUD: RENTS ----------------
  const addRent = useCallback(
    async (input: {
      month: string;
      category: string;
      amount: number;
      status: RentStatus;
      payment_method: SimplePaymentMethod;
      date: string;
      note: string;
    }) => {
      const now = new Date().toISOString();
      const record: RentRecord = {
        id: generateId(),
        month: input.month,
        category: input.category.trim() || 'إيجار المحل',
        amount: roundMoney(input.amount),
        status: input.status,
        payment_method: input.payment_method,
        date: input.date || getTodayISO(),
        note: input.note.trim(),
        created_at: now,
        updated_at: now,
        deleted_at: null,
      };
      await putRecord('rents', record, true);
      await refreshFromDb();
      scheduleBackgroundSync();
      showToast('تم تسجيل الإيجار / المصروف بنجاح', 'success');
    },
    [refreshFromDb, scheduleBackgroundSync, showToast]
  );

  const updateRent = useCallback(
    async (
      id: string,
      input: {
        month: string;
        category: string;
        amount: number;
        status: RentStatus;
        payment_method: SimplePaymentMethod;
        date: string;
        note: string;
      }
    ) => {
      const existing = dataset.rents.find((r) => r.id === id);
      if (!existing) return;
      const updated: RentRecord = {
        ...existing,
        month: input.month,
        category: input.category.trim() || 'إيجار المحل',
        amount: roundMoney(input.amount),
        status: input.status,
        payment_method: input.payment_method,
        date: input.date,
        note: input.note.trim(),
        updated_at: new Date().toISOString(),
      };
      await putRecord('rents', updated, true);
      await refreshFromDb();
      scheduleBackgroundSync();
      showToast('تم تحديث سجل الإيجار / المصروف', 'success');
    },
    [dataset.rents, refreshFromDb, scheduleBackgroundSync, showToast]
  );

  const markRentPaid = useCallback(
    async (id: string, paymentMethod?: SimplePaymentMethod) => {
      const existing = dataset.rents.find((r) => r.id === id);
      if (!existing) return;
      const updated: RentRecord = {
        ...existing,
        status: 'paid',
        payment_method: paymentMethod || existing.payment_method,
        date: getTodayISO(),
        updated_at: new Date().toISOString(),
      };
      await putRecord('rents', updated, true);
      await refreshFromDb();
      scheduleBackgroundSync();
      showToast('تم تسديد المبلغ واحتسابه في المصروفات', 'success');
    },
    [dataset.rents, refreshFromDb, scheduleBackgroundSync, showToast]
  );

  const deleteRent = useCallback(
    async (id: string) => {
      const existing = dataset.rents.find((r) => r.id === id);
      if (!existing) return;
      const now = new Date().toISOString();
      await putRecord('rents', { ...existing, deleted_at: now, updated_at: now }, true);
      await refreshFromDb();
      scheduleBackgroundSync();
      showToast('تم حذف السجل', 'info');
    },
    [dataset.rents, refreshFromDb, scheduleBackgroundSync, showToast]
  );

  // ---------------- CRUD: INVENTORY ----------------
  const addInventoryItem = useCallback(
    async (input: {
      name: string;
      unit: InventoryUnit;
      current_quantity: number;
      min_threshold: number;
      approx_cost: number | null;
    }) => {
      const now = new Date().toISOString();
      const itemId = generateId();
      const qty = roundMoney(Math.max(0, input.current_quantity));
      const record: InventoryItemRecord = {
        id: itemId,
        name: input.name.trim(),
        unit: input.unit,
        current_quantity: qty,
        min_threshold: roundMoney(Math.max(0, input.min_threshold)),
        approx_cost: input.approx_cost !== null ? roundMoney(Math.max(0, input.approx_cost)) : null,
        created_at: now,
        updated_at: now,
        deleted_at: null,
      };
      await putRecord('inventory_items', record, true);

      if (qty > 0) {
        const log: InventoryLogRecord = {
          id: generateId(),
          item_id: itemId,
          item_name: record.name,
          change_type: 'in',
          quantity_delta: qty,
          quantity_after: qty,
          note: 'رصيد افتتاحي',
          date: getTodayISO(),
          created_at: now,
          updated_at: now,
          deleted_at: null,
        };
        await putRecord('inventory_logs', log, true);
      }

      await refreshFromDb();
      scheduleBackgroundSync();
      showToast('تم إضافة الصنف للمخزن بنجاح', 'success');
    },
    [refreshFromDb, scheduleBackgroundSync, showToast]
  );

  const updateInventoryItem = useCallback(
    async (
      id: string,
      input: {
        name: string;
        unit: InventoryUnit;
        current_quantity: number;
        min_threshold: number;
        approx_cost: number | null;
      }
    ) => {
      const existing = dataset.inventory_items.find((i) => i.id === id);
      if (!existing) return;
      const now = new Date().toISOString();
      const newQty = roundMoney(Math.max(0, input.current_quantity));
      const updated: InventoryItemRecord = {
        ...existing,
        name: input.name.trim(),
        unit: input.unit,
        current_quantity: newQty,
        min_threshold: roundMoney(Math.max(0, input.min_threshold)),
        approx_cost: input.approx_cost !== null ? roundMoney(Math.max(0, input.approx_cost)) : null,
        updated_at: now,
      };
      await putRecord('inventory_items', updated, true);

      const diff = roundMoney(newQty - existing.current_quantity);
      if (Math.abs(diff) > 0.001) {
        const log: InventoryLogRecord = {
          id: generateId(),
          item_id: id,
          item_name: updated.name,
          change_type: 'adjust',
          quantity_delta: diff,
          quantity_after: newQty,
          note: 'تعديل يدوي للكمية',
          date: getTodayISO(),
          created_at: now,
          updated_at: now,
          deleted_at: null,
        };
        await putRecord('inventory_logs', log, true);
      }

      await refreshFromDb();
      scheduleBackgroundSync();
      showToast('تم تحديث بيانات الصنف', 'success');
    },
    [dataset.inventory_items, refreshFromDb, scheduleBackgroundSync, showToast]
  );

  const deleteInventoryItem = useCallback(
    async (id: string) => {
      const existing = dataset.inventory_items.find((i) => i.id === id);
      if (!existing) return;
      const now = new Date().toISOString();
      await putRecord('inventory_items', { ...existing, deleted_at: now, updated_at: now }, true);
      await refreshFromDb();
      scheduleBackgroundSync();
      showToast('تم حذف الصنف من المخزن', 'info');
    },
    [dataset.inventory_items, refreshFromDb, scheduleBackgroundSync, showToast]
  );

  const adjustInventoryStock = useCallback(
    async (itemId: string, changeType: InventoryChangeType, deltaAmount: number, note = '') => {
      const existing = dataset.inventory_items.find((i) => i.id === itemId);
      if (!existing) return;
      const absDelta = roundMoney(Math.abs(deltaAmount));
      if (absDelta <= 0) return;

      const signedDelta = changeType === 'out' ? -absDelta : absDelta;
      const nextQty = roundMoney(Math.max(0, existing.current_quantity + signedDelta));
      const now = new Date().toISOString();

      await putRecord(
        'inventory_items',
        { ...existing, current_quantity: nextQty, updated_at: now },
        true
      );

      const log: InventoryLogRecord = {
        id: generateId(),
        item_id: existing.id,
        item_name: existing.name,
        change_type: changeType,
        quantity_delta: signedDelta,
        quantity_after: nextQty,
        note: note.trim() || (changeType === 'in' ? 'توريد / إضافة' : 'سحب / استهلاك'),
        date: getTodayISO(),
        created_at: now,
        updated_at: now,
        deleted_at: null,
      };
      await putRecord('inventory_logs', log, true);

      await refreshFromDb();
      scheduleBackgroundSync();
      showToast(
        changeType === 'in'
          ? `تم إضافة ${absDelta} ${existing.unit} إلى ${existing.name}`
          : `تم سحب ${absDelta} ${existing.unit} من ${existing.name}`,
        'success'
      );
    },
    [dataset.inventory_items, refreshFromDb, scheduleBackgroundSync, showToast]
  );

  // ---------------- CRUD: LOSSES ----------------
  const addLoss = useCallback(
    async (input: { amount: number; loss_type: LossType; date: string; reason: string }) => {
      const now = new Date().toISOString();
      const record: LossRecord = {
        id: generateId(),
        amount: roundMoney(input.amount),
        loss_type: input.loss_type,
        date: input.date || getTodayISO(),
        reason: input.reason.trim(),
        created_at: now,
        updated_at: now,
        deleted_at: null,
      };
      await putRecord('losses', record, true);
      await refreshFromDb();
      scheduleBackgroundSync();
      showToast('تم تسجيل الخسارة وخصمها من صافي المربح', 'success');
    },
    [refreshFromDb, scheduleBackgroundSync, showToast]
  );

  const updateLoss = useCallback(
    async (id: string, input: { amount: number; loss_type: LossType; date: string; reason: string }) => {
      const existing = dataset.losses.find((l) => l.id === id);
      if (!existing) return;
      const updated: LossRecord = {
        ...existing,
        amount: roundMoney(input.amount),
        loss_type: input.loss_type,
        date: input.date,
        reason: input.reason.trim(),
        updated_at: new Date().toISOString(),
      };
      await putRecord('losses', updated, true);
      await refreshFromDb();
      scheduleBackgroundSync();
      showToast('تم تعديل سجل الخسارة', 'success');
    },
    [dataset.losses, refreshFromDb, scheduleBackgroundSync, showToast]
  );

  const deleteLoss = useCallback(
    async (id: string) => {
      const existing = dataset.losses.find((l) => l.id === id);
      if (!existing) return;
      const now = new Date().toISOString();
      await putRecord('losses', { ...existing, deleted_at: now, updated_at: now }, true);
      await refreshFromDb();
      scheduleBackgroundSync();
      showToast('تم حذف سجل الخسارة', 'info');
    },
    [dataset.losses, refreshFromDb, scheduleBackgroundSync, showToast]
  );

  // ---------------- DAILY CLOSINGS ----------------
  const saveDailyClosing = useCallback(
    async (closing: Omit<DailyClosingRecord, 'id' | 'closed_at' | 'updated_at' | 'deleted_at'>) => {
      const existingForDate = dataset.daily_closings.find(
        (c) => !c.deleted_at && c.closing_date === closing.closing_date
      );
      const now = new Date().toISOString();
      const record: DailyClosingRecord = {
        ...closing,
        id: existingForDate ? existingForDate.id : generateId(),
        closed_at: now,
        updated_at: now,
        deleted_at: null,
      };
      await putRecord('daily_closings', record, true);
      await refreshFromDb();
      scheduleBackgroundSync();
      showToast('تم اعتماد وتسكير حسبة اليوم وحفظها في الأرشيف', 'success');
    },
    [dataset.daily_closings, refreshFromDb, scheduleBackgroundSync, showToast]
  );

  const deleteDailyClosing = useCallback(
    async (id: string) => {
      const existing = dataset.daily_closings.find((c) => c.id === id);
      if (!existing) return;
      const now = new Date().toISOString();
      await putRecord('daily_closings', { ...existing, deleted_at: now, updated_at: now }, true);
      await refreshFromDb();
      scheduleBackgroundSync();
      showToast('تم حذف سجل التقفيل من الأرشيف', 'info');
    },
    [dataset.daily_closings, refreshFromDb, scheduleBackgroundSync, showToast]
  );

  // ---------------- BACKUP / RESTORE / RESET ----------------
  const importJsonBackup = useCallback(
    async (rawJson: string) => {
      try {
        const parsed = JSON.parse(rawJson) as { data?: FullDataset } | FullDataset;
        const incoming: FullDataset = 'data' in parsed && parsed.data ? parsed.data : (parsed as FullDataset);
        if (!incoming || !Array.isArray(incoming.sales) || !Array.isArray(incoming.purchases)) {
          showToast('ملف النسخة الاحتياطية غير صالح', 'error');
          return false;
        }
        const safeSettings: AppSettings = {
          ...createDefaultSettings(),
          ...(incoming.settings || {}),
          id: 'default',
          updated_at: new Date().toISOString(),
        };
        await replaceFullDatasetLocal(
          {
            settings: safeSettings,
            sales: incoming.sales || [],
            purchases: incoming.purchases || [],
            employees: incoming.employees || [],
            salary_deductions: incoming.salary_deductions || [],
            salary_payments: incoming.salary_payments || [],
            rents: incoming.rents || [],
            inventory_items: incoming.inventory_items || [],
            inventory_logs: incoming.inventory_logs || [],
            losses: incoming.losses || [],
            daily_closings: incoming.daily_closings || [],
          },
          true
        );
        await refreshFromDb();
        scheduleBackgroundSync();
        showToast('تم استعادة النسخة الاحتياطية بنجاح', 'success');
        return true;
      } catch {
        showToast('تعذر قراءة ملف النسخة الاحتياطية — تأكد من سلامة الملف', 'error');
        return false;
      }
    },
    [refreshFromDb, scheduleBackgroundSync, showToast]
  );

  const resetAllBusinessData = useCallback(async () => {
    await clearBusinessDataLocal();
    const remoteRes = await clearRemoteBusinessData();
    await refreshFromDb();
    if (!remoteRes.ok) {
      showToast('تم تصفير البيانات محلياً (تعذر مسح السحابة حالياً)', 'warning');
    } else {
      showToast('تم تصفير جميع البيانات المالية بنجاح', 'success');
    }
  }, [refreshFromDb, showToast]);

  const applyPwaUpdate = useCallback(() => {
    setPwaUpdateReady(false);
    if (pwaApplyFnRef.current) {
      pwaApplyFnRef.current();
    } else {
      window.location.reload();
    }
  }, []);

  const needsInitialPinSetup = ready && !dataset.settings.pin_setup_completed;

  const value = useMemo<AppContextValue>(
    () => ({
      dataset,
      ready,
      activeTab,
      setActiveTab,
      theme,
      toggleTheme,
      isLocked,
      needsInitialPinSetup,
      lockApp,
      unlockApp,
      completeInitialPinSetup,
      updatePin,
      disablePinWithCheck,
      verifyCurrentPin,
      isOnline,
      syncState,
      pendingCount,
      lastSyncedAt,
      syncNow,
      configureSupabase,
      updateModalInfo,
      dismissUpdateModal,
      checkingUpdate,
      checkForUpdatesManual,
      pwaUpdateReady,
      applyPwaUpdate,
      toasts,
      showToast,
      dismissToast,
      addSale,
      updateSale,
      deleteSale,
      addPurchase,
      updatePurchase,
      deletePurchase,
      addEmployee,
      updateEmployee,
      deleteEmployee,
      addDeduction,
      deleteDeduction,
      approveAndPaySalary,
      undoSalaryPayment,
      addRent,
      updateRent,
      markRentPaid,
      deleteRent,
      addInventoryItem,
      updateInventoryItem,
      deleteInventoryItem,
      adjustInventoryStock,
      addLoss,
      updateLoss,
      deleteLoss,
      saveDailyClosing,
      deleteDailyClosing,
      updateRestaurantProfile,
      importJsonBackup,
      resetAllBusinessData,
    }),
    [
      dataset,
      ready,
      activeTab,
      theme,
      toggleTheme,
      isLocked,
      needsInitialPinSetup,
      lockApp,
      unlockApp,
      completeInitialPinSetup,
      updatePin,
      disablePinWithCheck,
      verifyCurrentPin,
      isOnline,
      syncState,
      pendingCount,
      lastSyncedAt,
      syncNow,
      configureSupabase,
      updateModalInfo,
      dismissUpdateModal,
      checkingUpdate,
      checkForUpdatesManual,
      pwaUpdateReady,
      applyPwaUpdate,
      toasts,
      showToast,
      dismissToast,
      addSale,
      updateSale,
      deleteSale,
      addPurchase,
      updatePurchase,
      deletePurchase,
      addEmployee,
      updateEmployee,
      deleteEmployee,
      addDeduction,
      deleteDeduction,
      approveAndPaySalary,
      undoSalaryPayment,
      addRent,
      updateRent,
      markRentPaid,
      deleteRent,
      addInventoryItem,
      updateInventoryItem,
      deleteInventoryItem,
      adjustInventoryStock,
      addLoss,
      updateLoss,
      deleteLoss,
      saveDailyClosing,
      deleteDailyClosing,
      updateRestaurantProfile,
      importJsonBackup,
      resetAllBusinessData,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
