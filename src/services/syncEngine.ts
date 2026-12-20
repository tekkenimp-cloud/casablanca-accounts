import type { RealtimeChannel } from '@supabase/supabase-js';
import {
  ALL_SYNC_TABLES,
  DATA_TABLES,
  getPendingQueue,
  getRecord,
  putRecord,
  removeQueueItems,
  setMeta,
} from '../db/localDb';
import type { TableName } from '../types';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';

const NUMERIC_FIELDS_BY_TABLE: Partial<Record<TableName, string[]>> = {
  sales: ['amount'],
  purchases: ['amount'],
  employees: ['base_salary'],
  salary_deductions: ['amount'],
  salary_payments: ['base_salary', 'total_deductions', 'net_paid'],
  rents: ['amount'],
  inventory_items: ['current_quantity', 'min_threshold', 'approx_cost'],
  inventory_logs: ['quantity_delta', 'quantity_after'],
  losses: ['amount'],
  daily_closings: [
    'sales_cash',
    'sales_card',
    'sales_presto',
    'total_sales',
    'total_purchases',
    'purchases_cash',
    'salaries_paid',
    'salaries_cash',
    'rents_paid',
    'rents_cash',
    'total_losses',
    'expected_drawer_cash',
    'actual_drawer_cash',
    'cash_difference',
    'net_profit',
  ],
};

function normalizeRemoteRow(table: TableName, raw: Record<string, unknown>): Record<string, unknown> {
  const row: Record<string, unknown> = { ...raw };
  const numericFields = NUMERIC_FIELDS_BY_TABLE[table] || [];
  for (const field of numericFields) {
    if (row[field] !== null && row[field] !== undefined) {
      row[field] = Number(row[field]);
    }
  }
  return row;
}

let isSyncing = false;

export interface SyncResult {
  status: 'synced' | 'offline' | 'unconfigured' | 'error';
  pushed: number;
  pulled: number;
  errorMessage?: string;
}

export async function runFullSync(): Promise<SyncResult> {
  if (!isSupabaseConfigured()) {
    return { status: 'unconfigured', pushed: 0, pulled: 0 };
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { status: 'offline', pushed: 0, pulled: 0 };
  }
  if (isSyncing) {
    return { status: 'synced', pushed: 0, pulled: 0 };
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return { status: 'unconfigured', pushed: 0, pulled: 0 };
  }

  isSyncing = true;
  let pushed = 0;
  let pulled = 0;

  try {
    // 1. Push pending local mutations in FK-safe table order
    const queue = await getPendingQueue();
    const pendingKeySet = new Set(queue.map((q) => q.key));

    for (const table of ALL_SYNC_TABLES) {
      const tableItems = queue.filter((q) => q.table === table);
      if (tableItems.length === 0) continue;

      const recordsToUpsert: Record<string, unknown>[] = [];
      const keysToClear: string[] = [];

      for (const item of tableItems) {
        const rec = await getRecord(table, item.id);
        if (rec) {
          recordsToUpsert.push(rec as unknown as Record<string, unknown>);
          keysToClear.push(item.key);
        } else {
          keysToClear.push(item.key);
        }
      }

      if (recordsToUpsert.length > 0) {
        const { error } = await supabase.from(table).upsert(recordsToUpsert, {
          onConflict: 'id',
        });
        if (error) {
          throw new Error(`فشل رفع جدول ${table}: ${error.message}`);
        }
        pushed += recordsToUpsert.length;
      }

      await removeQueueItems(keysToClear);
      for (const k of keysToClear) pendingKeySet.delete(k);
    }

    // 2. Pull remote state and merge with last-write-wins (never clobbering newer pending local edits)
    for (const table of ALL_SYNC_TABLES) {
      const { data, error } = await supabase.from(table).select('*');
      if (error) {
        throw new Error(`فشل سحب جدول ${table}: ${error.message}`);
      }
      if (!data) continue;

      for (const rawRow of data as Record<string, unknown>[]) {
        const remote = normalizeRemoteRow(table, rawRow);
        const id = String(remote.id);
        const queueKey = `${table}:${id}`;
        const local = await getRecord(table, id);

        if (pendingKeySet.has(queueKey) && local) {
          continue;
        }

        const remoteUpdated = String(remote.updated_at || '');
        const localUpdated = local ? String((local as { updated_at?: string }).updated_at || '') : '';

        if (!local || remoteUpdated > localUpdated) {
          await putRecord(table, remote as never, false);
          pulled += 1;
        }
      }
    }

    await setMeta('last_synced_at', new Date().toISOString());
    return { status: 'synced', pushed, pulled };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'تعذر الاتصال بالسحابة';
    return { status: 'error', pushed, pulled, errorMessage: msg };
  } finally {
    isSyncing = false;
  }
}

export async function clearRemoteBusinessData(): Promise<{ ok: boolean; error?: string }> {
  const supabase = getSupabaseClient();
  if (!supabase || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return { ok: true };
  }

  // Delete child tables before parent tables (reverse FK order)
  const reverseOrder: Exclude<TableName, 'app_settings'>[] = [...DATA_TABLES].reverse();
  try {
    for (const table of reverseOrder) {
      const { error } = await supabase
        .from(table)
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000');
      if (error) {
        return { ok: false, error: error.message };
      }
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'خطأ أثناء مسح البيانات السحابية' };
  }
}

export function subscribeToRealtimeUpdates(onRemoteChange: () => void): () => void {
  const supabase = getSupabaseClient();
  if (!supabase) return () => {};

  let channel: RealtimeChannel | null = supabase.channel('casablanca-realtime-sync');
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;

  const scheduleRefresh = () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      onRemoteChange();
    }, 350);
  };

  for (const table of ALL_SYNC_TABLES) {
    channel = channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table },
      async (payload) => {
        try {
          if (payload.new && typeof payload.new === 'object' && 'id' in payload.new) {
            const remote = normalizeRemoteRow(table, payload.new as Record<string, unknown>);
            const id = String(remote.id);
            const local = await getRecord(table, id);
            const remoteUpdated = String(remote.updated_at || '');
            const localUpdated = local ? String((local as { updated_at?: string }).updated_at || '') : '';
            if (!local || remoteUpdated >= localUpdated) {
              await putRecord(table, remote as never, false);
              scheduleRefresh();
            }
          } else if (payload.eventType === 'DELETE') {
            scheduleRefresh();
          }
        } catch {
          scheduleRefresh();
        }
      }
    );
  }

  channel.subscribe();

  return () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    if (channel) {
      void supabase.removeChannel(channel);
    }
  };
}
