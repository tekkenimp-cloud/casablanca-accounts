import { DEFAULT_CURRENCY } from '../config/version';

const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

const ARABIC_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

/**
 * Format number using Western numerals (0-9) cleanly for Libyan Dinar readability.
 */
export function formatNumber(value: number, decimals = 2): string {
  const safe = Number.isFinite(value) ? value : 0;
  const rounded = Math.round((safe + Number.EPSILON) * 100) / 100;
  const isWhole = Math.abs(rounded - Math.round(rounded)) < 0.001;
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: isWhole && decimals === 2 ? 0 : decimals,
    maximumFractionDigits: decimals,
  }).format(rounded);
}

export function formatMoney(value: number, currency = DEFAULT_CURRENCY): string {
  const safe = Number.isFinite(value) ? value : 0;
  const abs = Math.abs(safe);
  const formatted = formatNumber(abs, 2);
  const sign = safe < -0.001 ? '-' : '';
  return `${sign}${formatted} ${currency}`;
}

export function roundMoney(value: number): number {
  const safe = Number.isFinite(value) ? value : 0;
  return Math.round((safe + Number.EPSILON) * 100) / 100;
}

export function parsePositiveNumber(raw: string): number {
  // Convert Arabic-Indic digits (٠-٩) to Western digits (0-9) if user typed them on Arabic keyboard
  const normalized = raw
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/٬/g, '')
    .replace(/٫/g, '.')
    .replace(/,/g, '.')
    .trim();
  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) ? roundMoney(parsed) : Number.NaN;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthISO(): string {
  return getTodayISO().slice(0, 7);
}

/**
 * Libya business week starts on Saturday (day 6).
 */
export function getWeekStartISO(referenceDateISO = getTodayISO()): string {
  const [y, m, d] = referenceDateISO.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const day = dt.getDay(); // 0=Sun ... 6=Sat
  const diffFromSaturday = (day + 1) % 7;
  dt.setDate(dt.getDate() - diffFromSaturday);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function getMonthStartISO(referenceDateISO = getTodayISO()): string {
  return `${referenceDateISO.slice(0, 7)}-01`;
}

export function getMonthEndISO(monthISO: string): string {
  const [y, m] = monthISO.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  return `${monthISO}-${String(lastDay).padStart(2, '0')}`;
}

export function shiftMonthISO(monthISO: string, delta: number): string {
  const [y, m] = monthISO.split('-').map(Number);
  const dt = new Date(y, m - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

export function formatArabicDate(dateISO: string): string {
  if (!dateISO || !/^\d{4}-\d{2}-\d{2}/.test(dateISO)) return dateISO || '';
  const [y, m, d] = dateISO.slice(0, 10).split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const dayName = ARABIC_DAYS[dt.getDay()] || '';
  const monthName = ARABIC_MONTHS[m - 1] || '';
  return `${dayName}، ${d} ${monthName} ${y}`;
}

export function formatShortDate(dateISO: string): string {
  if (!dateISO || !/^\d{4}-\d{2}-\d{2}/.test(dateISO)) return dateISO || '';
  const [y, m, d] = dateISO.slice(0, 10).split('-').map(Number);
  const monthName = ARABIC_MONTHS[m - 1] || '';
  return `${d} ${monthName} ${y}`;
}

export function formatArabicMonth(monthISO: string): string {
  if (!monthISO || !/^\d{4}-\d{2}/.test(monthISO)) return monthISO || '';
  const [y, m] = monthISO.split('-').map(Number);
  return `${ARABIC_MONTHS[m - 1] || m} ${y}`;
}

export function formatTimeArabic(isoTimestamp: string): string {
  try {
    const dt = new Date(isoTimestamp);
    const hours = dt.getHours();
    const mins = String(dt.getMinutes()).padStart(2, '0');
    const period = hours >= 12 ? 'م' : 'ص';
    const h12 = hours % 12 || 12;
    return `${h12}:${mins} ${period}`;
  } catch {
    return '';
  }
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // Fallback RFC4122 v4 UUID
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export async function hashPin(pin: string): Promise<string> {
  const salted = `casablanca_ly_v1::${pin}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const enc = new TextEncoder().encode(salted);
    const hashBuffer = await crypto.subtle.digest('SHA-256', enc);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Deterministic fallback for insecure localhost testing
  let h = 2166136261;
  for (let i = 0; i < salted.length; i++) {
    h ^= salted.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv_${(h >>> 0).toString(16).padStart(8, '0')}`;
}

export const CHANNEL_LABELS = {
  cash: 'نقدي (كاش)',
  card: 'بطاقة مصرفية',
  presto: 'بريستو',
} as const;

export const PAYMENT_METHOD_LABELS = {
  cash: 'نقدي (كاش)',
  card: 'بطاقة مصرفية',
} as const;

export const LOSS_TYPE_LABELS = {
  spoilage: 'تالف وهالك',
  cash_shortage: 'عجز صندوق',
  cancelled_orders: 'طلبات ملغاة',
  other: 'أخرى',
} as const;

export const RENT_CATEGORIES = [
  'إيجار المحل',
  'كهرباء',
  'إنترنت',
  'صيانة',
  'مصاريف أخرى',
] as const;

export const INVENTORY_UNITS = ['كيلو', 'صندوق', 'قطعة', 'لتر'] as const;
