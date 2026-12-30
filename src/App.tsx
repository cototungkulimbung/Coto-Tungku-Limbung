import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BarChart3,
  BookOpen,
  Calculator,
  CalendarClock,
  ClipboardCheck,
  LayoutDashboard,
  Menu,
  ShieldCheck,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  EMBLEM_IMAGE_PATH,
  STORE_FIELD_LIMITS,
  type AppTab,
  type BackupPayload,
  type BackupSnapshotRecord,
  type CashClosingRecord,
  type DebtKind,
  type DebtRecord,
  type PaymentMethod,
  type StoreSettings,
  type TransactionRecord,
  type TransactionType,
} from './types';
import {
  auth,
  createDocumentId,
  db,
  extractFriendlyErrorMessage,
  handleFirestoreError,
  logoutUser,
  OperationType,
  testConnection,
} from './lib/firebase';
import { computeChecksum } from './lib/encryption';
import { getDebtDueAlert, todayISO } from './lib/format';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginView } from './components/LoginView';
import { DashboardView } from './components/DashboardView';
import {
  TransactionsView,
  type PrefillTransactionRequest,
} from './components/TransactionsView';
import { ReportsView } from './components/ReportsView';
import { DebtsView } from './components/DebtsView';
import { CashClosingView } from './components/CashClosingView';
import { BackupSettingsView } from './components/BackupSettingsView';
import { QuickCalculator } from './components/QuickCalculator';
import {
  PrintReceiptModal,
  type PrintPayload,
} from './components/PrintReceiptModal';

const DEFAULT_SETTINGS = (uid: string): StoreSettings => ({
  ownerId: uid,
  storeName: 'Warung Coto Tungku Haji Itung',
  storeAddress: '',
  storePhone: '',
  monthlyTarget: 45000000,
  defaultOpeningCash: 300000,
  lastAutoBackupDate: '',
});

const NAV_ITEMS: Array<{
  id: AppTab;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Ringkasan', shortLabel: 'Beranda', icon: LayoutDashboard },
  { id: 'transactions', label: 'Buku Kas Harian', shortLabel: 'Buku Kas', icon: BookOpen },
  { id: 'reports', label: 'Grafik & Laporan', shortLabel: 'Laporan', icon: BarChart3 },
  { id: 'debts', label: 'Utang & Piutang', shortLabel: 'Utang', icon: CalendarClock },
  { id: 'closing', label: 'Tutup Kas Harian', shortLabel: 'Tutup Kas', icon: ClipboardCheck },
  { id: 'backup', label: 'Keamanan & Backup', shortLabel: 'Backup', icon: ShieldCheck },
];

function MainApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [printPayload, setPrintPayload] = useState<PrintPayload | null>(null);
  const [prefillTx, setPrefillTx] = useState<PrefillTransactionRequest | null>(null);
  const [emblemErr, setEmblemErr] = useState(false);

  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [debts, setDebts] = useState<DebtRecord[]>([]);
  const [cashClosings, setCashClosings] = useState<CashClosingRecord[]>([]);
  const [backups, setBackups] = useState<BackupSnapshotRecord[]>([]);

  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  // Startup connectivity check + Auth subscription
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setSettings(null);
        setTransactions([]);
        setDebts([]);
        setCashClosings([]);
        setBackups([]);
      }
    });
    return () => unsub();
  }, []);

  const uid = user?.uid ?? null;

  // Ensure owner settings doc exists & subscribe to strictly scoped user collections
  useEffect(() => {
    if (!authReady || !uid) return;
    let cancelled = false;
    setDataLoading(true);

    const settingsRef = doc(db, 'users', uid, 'profile', 'settings');
    (async () => {
      try {
        const snap = await getDoc(settingsRef);
        if (cancelled) return;
        if (!snap.exists()) {
          const initial = DEFAULT_SETTINGS(uid);
          await setDoc(settingsRef, {
            ...initial,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setSettings(initial);
        } else {
          setSettings(snap.data() as StoreSettings);
        }
      } catch (err) {
        if (!cancelled) {
          handleFirestoreError(err, OperationType.GET, `users/${uid}/profile/settings`);
        }
      }
    })();

    const txPath = `users/${uid}/transactions`;
    const txQuery = query(
      collection(db, 'users', uid, 'transactions'),
      where('ownerId', '==', uid),
      limit(400)
    );
    const unsubTx = onSnapshot(
      txQuery,
      (snap) => {
        const items: TransactionRecord[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TransactionRecord, 'id'>),
        }));
        setTransactions(items);
        setDataLoading(false);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, txPath)
    );

    const debtsPath = `users/${uid}/debts`;
    const debtsQuery = query(
      collection(db, 'users', uid, 'debts'),
      where('ownerId', '==', uid),
      limit(150)
    );
    const unsubDebts = onSnapshot(
      debtsQuery,
      (snap) => {
        const items: DebtRecord[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<DebtRecord, 'id'>),
        }));
        setDebts(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, debtsPath)
    );

    const closingsPath = `users/${uid}/cashClosings`;
    const closingsQuery = query(
      collection(db, 'users', uid, 'cashClosings'),
      where('ownerId', '==', uid),
      limit(120)
    );
    const unsubClosings = onSnapshot(
      closingsQuery,
      (snap) => {
        const items: CashClosingRecord[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CashClosingRecord, 'id'>),
        }));
        setCashClosings(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, closingsPath)
    );

    const backupsPath = `users/${uid}/backups`;
    const backupsQuery = query(
      collection(db, 'users', uid, 'backups'),
      where('ownerId', '==', uid),
      limit(25)
    );
    const unsubBackups = onSnapshot(
      backupsQuery,
      (snap) => {
        const items: BackupSnapshotRecord[] = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<BackupSnapshotRecord, 'id'>),
          }))
          .sort((a, b) => {
            const ta = a.createdAt?.toMillis?.() ?? 0;
            const tb = b.createdAt?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setBackups(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, backupsPath)
    );

    return () => {
      cancelled = true;
      unsubTx();
      unsubDebts();
      unsubClosings();
      unsubBackups();
    };
  }, [authReady, uid]);

  const urgentDebtCount = useMemo(
    () =>
      debts.filter((d) => {
        const lvl = getDebtDueAlert(d).level;
        return lvl === 'overdue' || lvl === 'today' || lvl === 'soon';
      }).length,
    [debts]
  );

  // Automatic daily snapshot helper (triggered only on user mutations, never in onSnapshot)
  const createBackupSnapshot = useCallback(
    async (
      trigger: 'auto' | 'manual',
      overrideCounts?: {
        txList?: TransactionRecord[];
        debtList?: DebtRecord[];
        closingList?: CashClosingRecord[];
      }
    ) => {
      if (!uid) return;
      const txList = overrideCounts?.txList ?? transactions;
      const debtList = overrideCounts?.debtList ?? debts;
      const closingList = overrideCounts?.closingList ?? cashClosings;

      const income = txList
        .filter((t) => t.type === 'income')
        .reduce((s, t) => s + t.amount, 0);
      const expense = txList
        .filter((t) => t.type === 'expense')
        .reduce((s, t) => s + t.amount, 0);
      const activePayable = debtList
        .filter((d) => d.kind === 'payable' && d.status !== 'paid')
        .reduce((s, d) => s + Math.max(0, d.totalAmount - d.paidAmount), 0);
      const activeReceivable = debtList
        .filter((d) => d.kind === 'receivable' && d.status !== 'paid')
        .reduce((s, d) => s + Math.max(0, d.totalAmount - d.paidAmount), 0);

      const digestInput = JSON.stringify({
        uid,
        date: todayISO(),
        counts: [txList.length, debtList.length, closingList.length],
        totals: [income, expense, activePayable, activeReceivable],
      });
      const checksum = await computeChecksum(digestInput);
      const backupId = createDocumentId('bkp');
      const path = `users/${uid}/backups/${backupId}`;

      try {
        await setDoc(doc(db, 'users', uid, 'backups', backupId), {
          ownerId: uid,
          trigger,
          checksum,
          summaryCounts: {
            transactions: txList.length,
            debts: debtList.length,
            cashClosings: closingList.length,
          },
          totals: { income, expense, activePayable, activeReceivable },
          createdAt: serverTimestamp(),
        });

        const today = todayISO();
        if (settings && settings.lastAutoBackupDate !== today) {
          await updateDoc(doc(db, 'users', uid, 'profile', 'settings'), {
            lastAutoBackupDate: today,
            updatedAt: serverTimestamp(),
          });
          setSettings((prev) =>
            prev ? { ...prev, lastAutoBackupDate: today } : prev
          );
        }

        if (trigger === 'manual') {
          showToast('Snapshot backup cloud berhasil disimpan.');
        }
      } catch (err) {
        if (trigger === 'manual') {
          showToast(extractFriendlyErrorMessage(err));
        }
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [uid, transactions, debts, cashClosings, settings, showToast]
  );

  const maybeRunAutoBackup = useCallback(async () => {
    const today = todayISO();
    if (!uid || !settings || settings.lastAutoBackupDate === today) return;
    try {
      await createBackupSnapshot('auto');
    } catch {
      // Non-blocking background snapshot
    }
  }, [uid, settings, createBackupSnapshot]);

  // CRUD Handlers
  async function handleSaveTransaction(
    data: {
      type: TransactionType;
      category: string;
      amount: number;
      paymentMethod: PaymentMethod;
      date: string;
      note: string;
    },
    editingId?: string
  ) {
    if (!uid) return;
    if (editingId) {
      const path = `users/${uid}/transactions/${editingId}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'transactions', editingId), {
          ...data,
          updatedAt: serverTimestamp(),
        });
        showToast('Perubahan transaksi tersimpan ke cloud.');
      } catch (err) {
        showToast(extractFriendlyErrorMessage(err));
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    } else {
      const txId = createDocumentId('tx');
      const path = `users/${uid}/transactions/${txId}`;
      try {
        await setDoc(doc(db, 'users', uid, 'transactions', txId), {
          ownerId: uid,
          ...data,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast('Transaksi baru tersimpan otomatis ke cloud.');
        await maybeRunAutoBackup();
      } catch (err) {
        showToast(extractFriendlyErrorMessage(err));
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    }
  }

  async function handleDeleteTransaction(id: string) {
    if (!uid) return;
    const path = `users/${uid}/transactions/${id}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'transactions', id));
      showToast('Transaksi berhasil dihapus.');
    } catch (err) {
      showToast(extractFriendlyErrorMessage(err));
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  async function handleCreateDebt(data: {
    kind: DebtKind;
    partyName: string;
    phone: string;
    description: string;
    totalAmount: number;
    dueDate: string;
  }) {
    if (!uid) return;
    const debtId = createDocumentId('debt');
    const path = `users/${uid}/debts/${debtId}`;
    try {
      await setDoc(doc(db, 'users', uid, 'debts', debtId), {
        ownerId: uid,
        ...data,
        paidAmount: 0,
        status: 'unpaid',
        paymentHistory: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast('Catatan utang/piutang tersimpan dengan pengingat jatuh tempo.');
    } catch (err) {
      showToast(extractFriendlyErrorMessage(err));
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }

  async function handleRecordDebtPayment(params: {
    debt: DebtRecord;
    amount: number;
    method: PaymentMethod;
    date: string;
    note: string;
    alsoCreateTransaction: boolean;
  }) {
    if (!uid) return;
    const { debt, amount, method, date, note, alsoCreateTransaction } = params;
    const nextPaid = Math.min(debt.totalAmount, debt.paidAmount + amount);
    const nextStatus =
      nextPaid >= debt.totalAmount ? 'paid' : nextPaid > 0 ? 'partial' : 'unpaid';
    const nextHistory = [
      ...debt.paymentHistory,
      { date, amount, method, note: note || (nextStatus === 'paid' ? 'Pelunasan' : 'Cicilan') },
    ].slice(0, STORE_FIELD_LIMITS.maxPaymentHistory);

    const path = `users/${uid}/debts/${debt.id}`;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', uid, 'debts', debt.id), {
        paidAmount: nextPaid,
        status: nextStatus,
        paymentHistory: nextHistory,
        updatedAt: serverTimestamp(),
      });

      if (alsoCreateTransaction) {
        const txId = createDocumentId('tx');
        batch.set(doc(db, 'users', uid, 'transactions', txId), {
          ownerId: uid,
          type: debt.kind === 'payable' ? 'expense' : 'income',
          category:
            debt.kind === 'payable' ? 'Belanja Operasional Lainnya' : 'Pendapatan Lainnya',
          amount,
          paymentMethod: method,
          date,
          note: `${
            debt.kind === 'payable' ? 'Pembayaran utang' : 'Pelunasan piutang'
          }: ${debt.partyName}${note ? ` (${note})` : ''}`.slice(
            0,
            STORE_FIELD_LIMITS.note
          ),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      showToast(
        nextStatus === 'paid'
          ? 'Tagihan ditandai lunas dan tersimpan.'
          : 'Cicilan berhasil dicatat.'
      );
    } catch (err) {
      showToast(extractFriendlyErrorMessage(err));
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  async function handleDeleteDebt(id: string) {
    if (!uid) return;
    const path = `users/${uid}/debts/${id}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'debts', id));
      showToast('Catatan utang/piutang dihapus.');
    } catch (err) {
      showToast(extractFriendlyErrorMessage(err));
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  async function handleSaveCashClosing(
    payload: Omit<CashClosingRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ): Promise<CashClosingRecord> {
    if (!uid) throw new Error('User not signed in');
    const closingId = existingId || `close_${payload.date.replace(/-/g, '')}`;
    const path = `users/${uid}/cashClosings/${closingId}`;

    try {
      if (existingId) {
        await updateDoc(doc(db, 'users', uid, 'cashClosings', closingId), {
          openingCash: payload.openingCash,
          systemCashIn: payload.systemCashIn,
          systemNonCashIn: payload.systemNonCashIn,
          systemQrisIn: payload.systemQrisIn,
          systemTransferIn: payload.systemTransferIn,
          verifiedNonCashIn: payload.verifiedNonCashIn,
          totalRevenue: payload.totalRevenue,
          systemCashOut: payload.systemCashOut,
          systemNonCashOut: payload.systemNonCashOut,
          expectedCash: payload.expectedCash,
          denominations: payload.denominations,
          physicalCash: payload.physicalCash,
          cashVariance: payload.cashVariance,
          nonCashVariance: payload.nonCashVariance,
          note: payload.note,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'users', uid, 'cashClosings', closingId), {
          ownerId: uid,
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      showToast('Rekap tutup kas harian (tunai & non-tunai) tersimpan.');
      await maybeRunAutoBackup();
      return {
        id: closingId,
        ownerId: uid,
        ...payload,
      };
    } catch (err) {
      showToast(extractFriendlyErrorMessage(err));
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  async function handleSaveSettings(updates: {
    storeName: string;
    storeAddress: string;
    storePhone: string;
    monthlyTarget: number;
    defaultOpeningCash: number;
  }) {
    if (!uid) return;
    const path = `users/${uid}/profile/settings`;
    try {
      await updateDoc(doc(db, 'users', uid, 'profile', 'settings'), {
        ...updates,
        updatedAt: serverTimestamp(),
      });
      setSettings((prev) => (prev ? { ...prev, ...updates } : prev));
      showToast('Pengaturan warung berhasil diperbarui.');
    } catch (err) {
      showToast(extractFriendlyErrorMessage(err));
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  async function handleRestoreBackup(payload: BackupPayload): Promise<number> {
    if (!uid) return 0;
    let count = 0;

    // Restore in chunks of 400 ops max per batch
    const batch = writeBatch(db);
    for (const tx of payload.transactions.slice(0, 150)) {
      const txId = createDocumentId('txr');
      batch.set(doc(db, 'users', uid, 'transactions', txId), {
        ownerId: uid,
        type: tx.type,
        category: tx.category.slice(0, STORE_FIELD_LIMITS.category),
        amount: tx.amount,
        paymentMethod: tx.paymentMethod,
        date: tx.date,
        note: (tx.note || '').slice(0, STORE_FIELD_LIMITS.note),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count += 1;
    }

    for (const d of payload.debts.slice(0, 80)) {
      const debtId = createDocumentId('dbtr');
      const validPaid = Math.min(d.totalAmount, Math.max(0, d.paidAmount));
      const status =
        validPaid >= d.totalAmount ? 'paid' : validPaid > 0 ? 'partial' : 'unpaid';
      batch.set(doc(db, 'users', uid, 'debts', debtId), {
        ownerId: uid,
        kind: d.kind,
        partyName: d.partyName.slice(0, STORE_FIELD_LIMITS.partyName),
        phone: (d.phone || '').slice(0, STORE_FIELD_LIMITS.storePhone),
        description: (d.description || '').slice(0, STORE_FIELD_LIMITS.description),
        totalAmount: d.totalAmount,
        paidAmount: validPaid,
        dueDate: d.dueDate,
        status,
        paymentHistory: (d.paymentHistory || []).slice(0, STORE_FIELD_LIMITS.maxPaymentHistory),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count += 1;
    }

    await batch.commit();
    return count;
  }

  async function handleSignOut() {
    await logoutUser();
    setActiveTab('dashboard');
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-2 border-sand border-t-emerald-brand rounded-full animate-spin mx-auto" />
          <p className="text-sm text-espresso-soft">Memuat pembukuan warung...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginView />;
  }

  const activeSettings = settings ?? DEFAULT_SETTINGS(user.uid);
  const currentNavItem = NAV_ITEMS.find((i) => i.id === activeTab) || NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-cream flex">
      {/* Desktop Sidebar (260px deep espresso) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[260px] lg:fixed lg:inset-y-0 lg:left-0 bg-espresso-deep text-cream no-print">
        <div className="p-6 flex items-center gap-3 border-b border-white/10">
          <div className="w-10 h-10 rounded-lg overflow-hidden bg-espresso shrink-0 flex items-center justify-center border border-white/10">
            {!emblemErr ? (
              <img
                src={EMBLEM_IMAGE_PATH}
                alt="Logo Warung"
                referrerPolicy="no-referrer"
                onError={() => setEmblemErr(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <UtensilsCrossed className="w-5 h-5 text-cream" />
            )}
          </div>
          <div className="min-w-0">
            <p className="font-display text-base font-semibold leading-tight truncate">
              Coto Tungku
            </p>
            <p className="text-[11px] text-cream/65 truncate">Haji Itung</p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full min-h-[42px] px-3.5 py-2.5 rounded-lg text-sm font-medium flex items-center justify-between transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-emerald-brand text-white'
                    : 'text-cream/80 hover:text-white hover:bg-white/8'
                }`}
              >
                <span className="flex items-center gap-3 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'debts' && urgentDebtCount > 0 && (
                  <span
                    className={`font-mono text-[11px] font-semibold tabular-nums ${
                      active ? 'text-white' : 'text-amber-tint'
                    }`}
                  >
                    {urgentDebtCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3">
          <button
            type="button"
            onClick={() => setCalcOpen(true)}
            className="w-full min-h-[40px] px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-cream text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Calculator className="w-3.5 h-3.5" />
            Kalkulator Kas Cepat
          </button>
          <p className="text-[11px] text-cream/55 truncate px-1">{user.email}</p>
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-black/50 no-print"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="w-[270px] h-full bg-espresso-deep text-cream flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 flex items-center justify-between border-b border-white/10">
              <div>
                <p className="font-display text-base font-semibold">Coto Tungku</p>
                <p className="text-[11px] text-cream/65">Haji Itung</p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-lg text-cream/75 hover:bg-white/10 cursor-pointer"
                aria-label="Tutup menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-lg text-sm font-medium flex items-center justify-between cursor-pointer ${
                      active
                        ? 'bg-emerald-brand text-white'
                        : 'text-cream/85 hover:bg-white/10'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </span>
                    {item.id === 'debts' && urgentDebtCount > 0 && (
                      <span className="font-mono text-xs font-semibold">
                        {urgentDebtCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-[260px] flex flex-col min-w-0">
        {/* Clean Single-Row Top Header */}
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-8 bg-cream/95 backdrop-blur border-b border-sand flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-espresso hover:bg-linen cursor-pointer"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-sm font-semibold text-espresso truncate whitespace-nowrap">
              {currentNavItem.label}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setCalcOpen(true)}
            className="min-h-[36px] px-3 py-1.5 rounded-lg border border-sand bg-white hover:bg-linen text-espresso text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Calculator className="w-3.5 h-3.5 text-emerald-brand" />
            <span>Kalkulator</span>
          </button>
        </header>

        {/* Viewport Body */}
        <main className="flex-1 p-4 sm:p-8 pb-24 lg:pb-10 max-w-[1280px] w-full mx-auto">
          {dataLoading ? (
            <div className="space-y-4">
              <div className="h-8 w-64 bg-linen rounded-lg animate-pulse" />
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-28 bg-white border border-sand rounded-xl animate-pulse" />
                ))}
              </div>
              <div className="h-72 bg-white border border-sand rounded-xl animate-pulse" />
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <DashboardView
                  settings={activeSettings}
                  transactions={transactions}
                  debts={debts}
                  cashClosings={cashClosings}
                  onNavigate={setActiveTab}
                  onQuickAdd={(type) => {
                    setPrefillTx({ type, nonce: Date.now() });
                    setActiveTab('transactions');
                  }}
                  onOpenCalculator={() => setCalcOpen(true)}
                />
              )}

              {activeTab === 'transactions' && (
                <TransactionsView
                  transactions={transactions}
                  prefill={prefillTx}
                  onClearPrefill={() => setPrefillTx(null)}
                  onSave={handleSaveTransaction}
                  onDelete={handleDeleteTransaction}
                  onOpenCalculator={() => setCalcOpen(true)}
                />
              )}

              {activeTab === 'reports' && (
                <ReportsView
                  settings={activeSettings}
                  transactions={transactions}
                  debts={debts}
                  cashClosings={cashClosings}
                  onPrintMonthly={(month) =>
                    setPrintPayload({ kind: 'monthly', month, transactions })
                  }
                  onNotify={showToast}
                />
              )}

              {activeTab === 'debts' && (
                <DebtsView
                  debts={debts}
                  onCreateDebt={handleCreateDebt}
                  onRecordPayment={handleRecordDebtPayment}
                  onDeleteDebt={handleDeleteDebt}
                />
              )}

              {activeTab === 'closing' && (
                <CashClosingView
                  settings={activeSettings}
                  transactions={transactions}
                  cashClosings={cashClosings}
                  onSaveClosing={handleSaveCashClosing}
                  onPrintClosing={(closing) =>
                    setPrintPayload({ kind: 'closing', closing })
                  }
                />
              )}

              {activeTab === 'backup' && (
                <BackupSettingsView
                  user={user}
                  settings={activeSettings}
                  transactions={transactions}
                  debts={debts}
                  cashClosings={cashClosings}
                  backups={backups}
                  onSaveSettings={handleSaveSettings}
                  onCreateSnapshot={(trigger) => createBackupSnapshot(trigger)}
                  onRestoreBackup={handleRestoreBackup}
                  onSignOut={handleSignOut}
                  onNotify={showToast}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Compact Mobile Bottom Nav (combined with top header stays under 15% of viewport) */}
      <nav
        aria-label="Navigasi utama"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-white border-t border-sand grid grid-cols-5 no-print"
      >
        {NAV_ITEMS.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
                active ? 'text-emerald-brand' : 'text-espresso-muted'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-[64px]">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Global Quick Cash Calculator */}
      <QuickCalculator
        open={calcOpen}
        onClose={() => setCalcOpen(false)}
        onUseAmount={(amount) => {
          setPrefillTx({ amount, nonce: Date.now() });
          setActiveTab('transactions');
          showToast(`Nominal Rp ${amount.toLocaleString('id-ID')} dimasukkan ke formulir.`);
        }}
      />

      {/* Global Print / PDF Preview Modal */}
      <PrintReceiptModal
        payload={printPayload}
        settings={activeSettings}
        onClose={() => setPrintPayload(null)}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-18 lg:bottom-6 right-4 sm:right-6 z-50 px-4 py-3 rounded-lg bg-espresso-deep text-cream text-xs font-medium shadow-lg border border-white/10 max-w-sm no-print"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
