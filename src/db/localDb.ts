import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { DEFAULT_CURRENCY, DEFAULT_RESTAURANT_NAME } from '../config/version';
import type {
  AppSettings,
  DailyClosingRecord,
  EmployeeRecord,
  FullDataset,
  InventoryItemRecord,
  InventoryLogRecord,
  LossRecord,
  PurchaseRecord,
  RentRecord,
  SalaryDeductionRecord,
  SalaryPaymentRecord,
  SaleRecord,
  TableName,
} from '../types';

export interface SyncQueueItem {
  key: string; // `${table}:${id}`
  table: TableName;
  id: string;
  queued_at: string;
}

interface CasablancaDB extends DBSchema {
  app_settings: { key: string; value: AppSettings };
  sales: { key: string; value: SaleRecord };
  purchases: { key: string; value: PurchaseRecord };
  employees: { key: string; value: EmployeeRecord };
  salary_deductions: { key: string; value: SalaryDeductionRecord };
  salary_payments: { key: string; value: SalaryPaymentRecord };
  rents: { key: string; value: RentRecord };
  inventory_items: { key: string; value: InventoryItemRecord };
  inventory_logs: { key: string; value: InventoryLogRecord };
  losses: { key: string; value: LossRecord };
  daily_closings: { key: string; value: DailyClosingRecord };
  sync_queue: { key: string; value: SyncQueueItem };
  meta: { key: string; value: { key: string; value: string } };
}

const DB_NAME = 'casablanca_accounts_db';
const DB_VERSION = 1;

export const DATA_TABLES: Exclude<TableName, 'app_settings'>[] = [
  'employees',
  'inventory_items',
  'sales',
  'purchases',
  'rents',
  'losses',
  'daily_closings',
  'salary_deductions',
  'salary_payments',
  'inventory_logs',
];

export const ALL_SYNC_TABLES: TableName[] = ['app_settings', ...DATA_TABLES];

let dbPromise: Promise<IDBPDatabase<CasablancaDB>> | null = null;

export function getDb(): Promise<IDBPDatabase<CasablancaDB>> {
  if (!dbPromise) {
    dbPromise = openDB<CasablancaDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        const stores: Array<keyof CasablancaDB> = [
          'app_settings',
          'sales',
          'purchases',
          'employees',
          'salary_deductions',
          'salary_payments',
          'rents',
          'inventory_items',
          'inventory_logs',
          'losses',
          'daily_closings',
        ];
        for (const s of stores) {
          if (!db.objectStoreNames.contains(s as never)) {
            db.createObjectStore(s as never, { keyPath: 'id' });
          }
        }
        if (!db.objectStoreNames.contains('sync_queue')) {
          db.createObjectStore('sync_queue', { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

export function createDefaultSettings(): AppSettings {
  return {
    id: 'default',
    restaurant_name: DEFAULT_RESTAURANT_NAME,
    logo_data_url: null,
    currency: DEFAULT_CURRENCY,
    pin_enabled: false,
    pin_hash: null,
    pin_setup_completed: false,
    updated_at: new Date(0).toISOString(),
  };
}

export async function loadFullDataset(): Promise<FullDataset> {
  const db = await getDb();
  const [
    settingsRow,
    sales,
    purchases,
    employees,
    salary_deductions,
    salary_payments,
    rents,
    inventory_items,
    inventory_logs,
    losses,
    daily_closings,
  ] = await Promise.all([
    db.get('app_settings', 'default'),
    db.getAll('sales'),
    db.getAll('purchases'),
    db.getAll('employees'),
    db.getAll('salary_deductions'),
    db.getAll('salary_payments'),
    db.getAll('rents'),
    db.getAll('inventory_items'),
    db.getAll('inventory_logs'),
    db.getAll('losses'),
    db.getAll('daily_closings'),
  ]);

  let settings = settingsRow;
  if (!settings) {
    settings = createDefaultSettings();
    await db.put('app_settings', settings);
  }

  return {
    settings,
    sales,
    purchases,
    employees,
    salary_deductions,
    salary_payments,
    rents,
    inventory_items,
    inventory_logs,
    losses,
    daily_closings,
  };
}

export async function putRecord<T extends TableName>(
  table: T,
  record: CasablancaDB[T]['value'],
  enqueueForSync = true
): Promise<void> {
  const db = await getDb();
  const tx = db.transaction([table, 'sync_queue'], 'readwrite');
  await tx.objectStore(table).put(record as never);
  if (enqueueForSync) {
    const id = (record as { id: string }).id;
    await tx.objectStore('sync_queue').put({
      key: `${table}:${id}`,
      table,
      id,
      queued_at: new Date().toISOString(),
    });
  }
  await tx.done;
}

export async function getRecord<T extends TableName>(
  table: T,
  id: string
): Promise<CasablancaDB[T]['value'] | undefined> {
  const db = await getDb();
  return db.get(table, id);
}

export async function getPendingQueue(): Promise<SyncQueueItem[]> {
  const db = await getDb();
  return db.getAll('sync_queue');
}

export async function removeQueueItems(keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  const db = await getDb();
  const tx = db.transaction('sync_queue', 'readwrite');
  for (const key of keys) {
    await tx.store.delete(key);
  }
  await tx.done;
}

export async function getMeta(key: string): Promise<string | null> {
  const db = await getDb();
  const row = await db.get('meta', key);
  return row ? row.value : null;
}

export async function setMeta(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db.put('meta', { key, value });
}

export async function clearBusinessDataLocal(): Promise<void> {
  const db = await getDb();
  const tx = db.transaction([...DATA_TABLES, 'sync_queue'], 'readwrite');
  for (const tbl of DATA_TABLES) {
    await tx.objectStore(tbl).clear();
  }
  await tx.objectStore('sync_queue').clear();
  await tx.done;
}

export async function replaceFullDatasetLocal(
  dataset: FullDataset,
  enqueueAllForSync = true
): Promise<void> {
  const db = await getDb();
  const tx = db.transaction([...ALL_SYNC_TABLES, 'sync_queue'], 'readwrite');
  const now = new Date().toISOString();

  await tx.objectStore('app_settings').put(dataset.settings);
  if (enqueueAllForSync) {
    await tx.objectStore('sync_queue').put({
      key: 'app_settings:default',
      table: 'app_settings',
      id: 'default',
      queued_at: now,
    });
  }

  const map: Record<Exclude<TableName, 'app_settings'>, Array<{ id: string }>> = {
    employees: dataset.employees || [],
    inventory_items: dataset.inventory_items || [],
    sales: dataset.sales || [],
    purchases: dataset.purchases || [],
    rents: dataset.rents || [],
    losses: dataset.losses || [],
    daily_closings: dataset.daily_closings || [],
    salary_deductions: dataset.salary_deductions || [],
    salary_payments: dataset.salary_payments || [],
    inventory_logs: dataset.inventory_logs || [],
  };

  for (const tbl of DATA_TABLES) {
    const store = tx.objectStore(tbl);
    await store.clear();
    for (const row of map[tbl]) {
      await store.put(row as never);
      if (enqueueAllForSync) {
        await tx.objectStore('sync_queue').put({
          key: `${tbl}:${row.id}`,
          table: tbl,
          id: row.id,
          queued_at: now,
        });
      }
    }
  }
  await tx.done;
}
