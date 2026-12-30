import type { DebtRecord, PaymentMethod } from '../types';

const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat('id-ID', {
  maximumFractionDigits: 0,
});

export function formatRp(value: number): string {
  if (!Number.isFinite(value)) return 'Rp 0';
  return rupiahFormatter.format(Math.round(value)).replace(/\u00A0/g, ' ');
}

export function formatSignedRp(value: number): string {
  if (!Number.isFinite(value) || value === 0) return 'Rp 0';
  const prefix = value > 0 ? '+' : '−';
  return `${prefix} ${formatRp(Math.abs(value))}`;
}

export function formatNumberID(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return numberFormatter.format(Math.round(value));
}

export function formatCompactRp(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}${(abs / 1_000_000_000).toFixed(1).replace('.', ',')}M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(1).replace('.', ',')}jt`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000)}rb`;
  }
  return `${sign}${Math.round(abs)}`;
}

export function parseNumericInput(raw: string): number {
  const cleaned = raw.replace(/[^0-9]/g, '');
  if (!cleaned) return 0;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function currentMonthISO(): string {
  return todayISO().slice(0, 7);
}

const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function formatDateID(dateStr: string): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || '-';
  const [y, m, d] = dateStr.split('-').map(Number);
  return `${d} ${MONTH_NAMES_ID[(m || 1) - 1]} ${y}`;
}

export function formatShortDateID(dateStr: string): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || '-';
  const [, m, d] = dateStr.split('-').map(Number);
  return `${d} ${MONTH_NAMES_ID[(m || 1) - 1].slice(0, 3)}`;
}

export function formatMonthID(monthStr: string): string {
  if (!monthStr || !/^\d{4}-\d{2}$/.test(monthStr)) return monthStr || '-';
  const [y, m] = monthStr.split('-').map(Number);
  return `${MONTH_NAMES_ID[(m || 1) - 1]} ${y}`;
}

export function daysInMonth(monthStr: string): number {
  const [y, m] = monthStr.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

export function daysUntilDue(dueDate: string, referenceDate: string = todayISO()): number {
  const [dy, dm, dd] = dueDate.split('-').map(Number);
  const [ry, rm, rd] = referenceDate.split('-').map(Number);
  const dueUtc = Date.UTC(dy, (dm || 1) - 1, dd || 1);
  const refUtc = Date.UTC(ry, (rm || 1) - 1, rd || 1);
  return Math.round((dueUtc - refUtc) / 86_400_000);
}

export type DueAlertLevel = 'paid' | 'overdue' | 'today' | 'soon' | 'upcoming';

export interface DueAlertInfo {
  level: DueAlertLevel;
  daysDiff: number;
  label: string;
}

export function getDebtDueAlert(debt: Pick<DebtRecord, 'status' | 'dueDate'>): DueAlertInfo {
  if (debt.status === 'paid') {
    return { level: 'paid', daysDiff: 0, label: 'Lunas' };
  }
  const diff = daysUntilDue(debt.dueDate);
  if (diff < 0) {
    return {
      level: 'overdue',
      daysDiff: diff,
      label: `Terlambat ${Math.abs(diff)} hari`,
    };
  }
  if (diff === 0) {
    return { level: 'today', daysDiff: 0, label: 'Jatuh tempo hari ini' };
  }
  if (diff <= 3) {
    return {
      level: 'soon',
      daysDiff: diff,
      label: `${diff} hari lagi`,
    };
  }
  return {
    level: 'upcoming',
    daysDiff: diff,
    label: `${diff} hari lagi`,
  };
}

export function getPaymentMethodLabel(method: PaymentMethod): string {
  switch (method) {
    case 'cash':
      return 'Tunai';
    case 'qris':
      return 'QRIS';
    case 'transfer':
      return 'Transfer Bank';
  }
}

export function formatTimestampID(ts?: { toDate?: () => Date } | null): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Baru saja';
  const d = ts.toDate();
  return d.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
