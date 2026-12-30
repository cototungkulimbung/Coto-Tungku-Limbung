import type { Timestamp } from 'firebase/firestore';

export type TransactionType = 'income' | 'expense';
export type PaymentMethod = 'cash' | 'qris' | 'transfer';
export type DebtKind = 'payable' | 'receivable';
export type DebtStatus = 'unpaid' | 'partial' | 'paid';
export type AppTab =
  | 'dashboard'
  | 'transactions'
  | 'reports'
  | 'debts'
  | 'closing'
  | 'backup';

export const INCOME_CATEGORIES = [
  'Penjualan Coto Makassar',
  'Penjualan Ketupat & Burasa',
  'Minuman & Es',
  'Pesanan Bungkus / Online',
  'Katering / Acara',
  'Pendapatan Lainnya',
] as const;

export const EXPENSE_CATEGORIES = [
  'Daging Sapi & Jeroan',
  'Bumbu & Rempah Coto',
  'Beras Ketupat & Bahan Pendamping',
  'Kayu Tungku / Gas Elpiji',
  'Bahan Minuman & Es Batu',
  'Kemasan & Plastik',
  'Gaji Karyawan',
  'Listrik, Air & Sewa',
  'Belanja Operasional Lainnya',
] as const;

export const PAYMENT_METHODS: { value: PaymentMethod; label: string; shortLabel: string; isNonCash: boolean }[] = [
  { value: 'cash', label: 'Tunai', shortLabel: 'Tunai', isNonCash: false },
  { value: 'qris', label: 'QRIS', shortLabel: 'QRIS', isNonCash: true },
  { value: 'transfer', label: 'Transfer Bank', shortLabel: 'Transfer', isNonCash: true },
];

export const RUPIAH_DENOMINATIONS = [
  { key: '100000', value: 100000, label: 'Rp 100.000', kind: 'Kertas' },
  { key: '50000', value: 50000, label: 'Rp 50.000', kind: 'Kertas' },
  { key: '20000', value: 20000, label: 'Rp 20.000', kind: 'Kertas' },
  { key: '10000', value: 10000, label: 'Rp 10.000', kind: 'Kertas' },
  { key: '5000', value: 5000, label: 'Rp 5.000', kind: 'Kertas' },
  { key: '2000', value: 2000, label: 'Rp 2.000', kind: 'Kertas' },
  { key: '1000', value: 1000, label: 'Rp 1.000', kind: 'Kertas/Logam' },
  { key: '500', value: 500, label: 'Rp 500', kind: 'Logam' },
  { key: '200', value: 200, label: 'Rp 200', kind: 'Logam' },
  { key: '100', value: 100, label: 'Rp 100', kind: 'Logam' },
] as const;

export type DenominationKey = (typeof RUPIAH_DENOMINATIONS)[number]['key'];
export type DenominationMap = Record<DenominationKey, number>;

export const EMPTY_DENOMINATIONS: DenominationMap = {
  '100000': 0,
  '50000': 0,
  '20000': 0,
  '10000': 0,
  '5000': 0,
  '2000': 0,
  '1000': 0,
  '500': 0,
  '200': 0,
  '100': 0,
};

export const STORE_FIELD_LIMITS = {
  storeName: 100,
  storeAddress: 240,
  storePhone: 32,
  category: 80,
  note: 300,
  partyName: 120,
  description: 300,
  closingNote: 400,
  maxAmount: 10000000000,
  maxPaymentHistory: 25,
} as const;

export interface StoreSettings {
  ownerId: string;
  storeName: string;
  storeAddress: string;
  storePhone: string;
  monthlyTarget: number;
  defaultOpeningCash: number;
  lastAutoBackupDate: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TransactionRecord {
  id: string;
  ownerId: string;
  type: TransactionType;
  category: string;
  amount: number;
  paymentMethod: PaymentMethod;
  date: string; // YYYY-MM-DD
  note: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DebtPaymentEntry {
  date: string;
  amount: number;
  method: PaymentMethod;
  note: string;
}

export interface DebtRecord {
  id: string;
  ownerId: string;
  kind: DebtKind;
  partyName: string;
  phone: string;
  description: string;
  totalAmount: number;
  paidAmount: number;
  dueDate: string; // YYYY-MM-DD
  status: DebtStatus;
  paymentHistory: DebtPaymentEntry[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CashClosingRecord {
  id: string;
  ownerId: string;
  date: string; // YYYY-MM-DD
  openingCash: number;
  systemCashIn: number;
  systemNonCashIn: number;
  systemQrisIn: number;
  systemTransferIn: number;
  verifiedNonCashIn: number;
  totalRevenue: number;
  systemCashOut: number;
  systemNonCashOut: number;
  expectedCash: number;
  denominations: DenominationMap;
  physicalCash: number;
  cashVariance: number;
  nonCashVariance: number;
  note: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface BackupSnapshotRecord {
  id: string;
  ownerId: string;
  trigger: 'auto' | 'manual';
  checksum: string;
  summaryCounts: {
    transactions: number;
    debts: number;
    cashClosings: number;
  };
  totals: {
    income: number;
    expense: number;
    activePayable: number;
    activeReceivable: number;
  };
  createdAt?: Timestamp;
}

export interface BackupPayload {
  version: number;
  app: string;
  exportedAt: string;
  settings: Omit<StoreSettings, 'createdAt' | 'updatedAt' | 'ownerId'>;
  transactions: Array<Omit<TransactionRecord, 'createdAt' | 'updatedAt' | 'ownerId'>>;
  debts: Array<Omit<DebtRecord, 'createdAt' | 'updatedAt' | 'ownerId'>>;
  cashClosings: Array<Omit<CashClosingRecord, 'createdAt' | 'updatedAt' | 'ownerId'>>;
}

export const HERO_IMAGE_PATH = '/src/assets/images/coto_makassar_hero_1798640627661.jpg';
export const EMBLEM_IMAGE_PATH = '/src/assets/images/warung_emblem_mark_1798640627588.jpg';
