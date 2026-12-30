import { useEffect, useState } from 'react';
import { Calculator, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  STORE_FIELD_LIMITS,
  type PaymentMethod,
  type TransactionRecord,
  type TransactionType,
} from '../types';
import {
  currentMonthISO,
  formatMonthID,
  formatRp,
  getPaymentMethodLabel,
  parseNumericInput,
  todayISO,
} from '../lib/format';

export interface PrefillTransactionRequest {
  type?: TransactionType;
  amount?: number;
  nonce: number;
}

interface TransactionsViewProps {
  transactions: TransactionRecord[];
  prefill: PrefillTransactionRequest | null;
  onClearPrefill: () => void;
  onSave: (
    data: {
      type: TransactionType;
      category: string;
      amount: number;
      paymentMethod: PaymentMethod;
      date: string;
      note: string;
    },
    editingId?: string
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onOpenCalculator: () => void;
}

export function TransactionsView({
  transactions,
  prefill,
  onClearPrefill,
  onSave,
  onDelete,
  onOpenCalculator,
}: TransactionsViewProps) {
  const [selectedMonth, setSelectedMonth] = useState(currentMonthISO());
  const [filterType, setFilterType] = useState<'all' | TransactionType>('all');
  const [filterMethod, setFilterMethod] = useState<'all' | 'cash' | 'noncash'>('all');
  const [search, setSearch] = useState('');

  // Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [type, setType] = useState<TransactionType>('income');
  const [category, setCategory] = useState<string>(INCOME_CATEGORIES[0]);
  const [amountRaw, setAmountRaw] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!prefill) return;
    setEditingId(null);
    if (prefill.type) {
      setType(prefill.type);
      setCategory(
        prefill.type === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]
      );
    }
    if (prefill.amount && prefill.amount > 0) {
      setAmountRaw(String(Math.round(prefill.amount)));
    }
    onClearPrefill();
  }, [prefill, onClearPrefill]);

  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  function switchType(nextType: TransactionType) {
    setType(nextType);
    const nextList = nextType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!(nextList as readonly string[]).includes(category)) {
      setCategory(nextList[0]);
    }
  }

  function resetForm() {
    setEditingId(null);
    setAmountRaw('');
    setNote('');
    setDate(todayISO());
    setFormError('');
  }

  function startEdit(tx: TransactionRecord) {
    setEditingId(tx.id);
    setType(tx.type);
    setCategory(tx.category);
    setAmountRaw(String(tx.amount));
    setPaymentMethod(tx.paymentMethod);
    setDate(tx.date);
    setNote(tx.note);
    setFormError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    const amount = parseNumericInput(amountRaw);
    if (amount <= 0) {
      setFormError('Masukkan nominal transaksi lebih dari Rp 0.');
      return;
    }
    if (amount > STORE_FIELD_LIMITS.maxAmount) {
      setFormError('Nominal terlalu besar.');
      return;
    }
    if (!date) {
      setFormError('Pilih tanggal transaksi.');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          type,
          category: category.trim().slice(0, STORE_FIELD_LIMITS.category),
          amount,
          paymentMethod,
          date,
          note: note.trim().slice(0, STORE_FIELD_LIMITS.note),
        },
        editingId || undefined
      );
      setSelectedMonth(date.slice(0, 7));
      resetForm();
    } catch {
      setFormError('Gagal menyimpan transaksi. Periksa koneksi Anda lalu coba lagi.');
    } finally {
      setSaving(false);
    }
  }

  const filtered = transactions
    .filter((tx) => {
      if (!tx.date.startsWith(selectedMonth)) return false;
      if (filterType !== 'all' && tx.type !== filterType) return false;
      if (filterMethod === 'cash' && tx.paymentMethod !== 'cash') return false;
      if (filterMethod === 'noncash' && tx.paymentMethod === 'cash') return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          tx.category.toLowerCase().includes(q) ||
          tx.note.toLowerCase().includes(q) ||
          tx.date.includes(q)
        );
      }
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  const sumCashIn = filtered
    .filter((t) => t.type === 'income' && t.paymentMethod === 'cash')
    .reduce((s, t) => s + t.amount, 0);
  const sumNonCashIn = filtered
    .filter((t) => t.type === 'income' && t.paymentMethod !== 'cash')
    .reduce((s, t) => s + t.amount, 0);
  const sumExpense = filtered
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + t.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-espresso-muted mb-1">Pencatatan Arus Kas Harian</p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-espresso">
            Buku Kas Harian
          </h1>
        </div>
        <button
          type="button"
          onClick={onOpenCalculator}
          className="min-h-[40px] px-3.5 py-2 rounded-lg border border-sand bg-white hover:bg-linen text-espresso text-xs font-medium inline-flex items-center gap-1.5 self-start sm:self-center cursor-pointer whitespace-nowrap"
        >
          <Calculator className="w-3.5 h-3.5 text-espresso-soft" />
          Buka Kalkulator Kas
        </button>
      </div>

      {/* Add / Edit Transaction Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-sand rounded-xl p-5 sm:p-6"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-espresso">
            {editingId ? 'Ubah Transaksi' : 'Tambah Transaksi Baru'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs text-espresso-muted hover:text-espresso inline-flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Batal Ubah
            </button>
          )}
        </div>

        {/* Type Segmented Control */}
        <div className="inline-flex p-1 bg-linen rounded-lg mb-5">
          <button
            type="button"
            onClick={() => switchType('income')}
            className={`px-4 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              type === 'income'
                ? 'bg-emerald-brand text-white shadow-sm'
                : 'text-espresso-soft hover:text-espresso'
            }`}
          >
            Pemasukan
          </button>
          <button
            type="button"
            onClick={() => switchType('expense')}
            className={`px-4 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              type === 'expense'
                ? 'bg-crimson-alert text-white shadow-sm'
                : 'text-espresso-soft hover:text-espresso'
            }`}
          >
            Pengeluaran
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-espresso-soft mb-1.5">
              Tanggal
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-sand bg-cream/40 text-sm text-espresso font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-espresso-soft mb-1.5">
              Kategori
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-sand bg-cream/40 text-sm text-espresso"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-espresso-soft mb-1.5">
              Nominal (Rp)
            </label>
            <input
              type="text"
              inputMode="numeric"
              placeholder="Contoh: 250000"
              value={
                amountRaw
                  ? parseNumericInput(amountRaw).toLocaleString('id-ID')
                  : ''
              }
              onChange={(e) => setAmountRaw(e.target.value.replace(/[^0-9]/g, ''))}
              required
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-sand bg-cream/40 text-sm text-espresso font-mono tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-espresso-soft mb-1.5">
              Metode Pembayaran
            </label>
            <div className="grid grid-cols-3 gap-1 p-1 bg-linen rounded-lg min-h-[42px]">
              {PAYMENT_METHODS.map((pm) => (
                <button
                  key={pm.value}
                  type="button"
                  onClick={() => setPaymentMethod(pm.value)}
                  className={`rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap px-1 ${
                    paymentMethod === pm.value
                      ? 'bg-white text-espresso shadow-sm'
                      : 'text-espresso-soft hover:text-espresso'
                  }`}
                >
                  {pm.shortLabel}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
          <div className="flex-1">
            <label className="block text-xs font-medium text-espresso-soft mb-1.5">
              Catatan / Rincian (opsional)
            </label>
            <input
              type="text"
              maxLength={STORE_FIELD_LIMITS.note}
              placeholder="Misal: 35 porsi coto + ketupat, belanja daging 5 kg"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-sand bg-cream/40 text-sm text-espresso"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[42px] px-6 py-2.5 rounded-lg bg-emerald-brand hover:bg-emerald-hover disabled:opacity-60 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            {saving
              ? 'Menyimpan...'
              : editingId
              ? 'Simpan Perubahan'
              : 'Simpan Transaksi'}
          </button>
        </div>

        {formError && (
          <p className="mt-3 text-xs text-crimson-alert font-medium">{formError}</p>
        )}
      </form>

      {/* Summary Strip for Current Filter */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-sand rounded-xl px-5 py-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-espresso-muted">Pemasukan Tunai</p>
            <p className="font-mono text-lg font-semibold text-espresso tabular-nums mt-0.5">
              {formatRp(sumCashIn)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-espresso-muted">Non-Tunai</p>
            <p className="font-mono text-sm font-semibold text-emerald-brand tabular-nums mt-0.5">
              {formatRp(sumNonCashIn)}
            </p>
          </div>
        </div>
        <div className="bg-white border border-sand rounded-xl px-5 py-4">
          <p className="text-xs text-espresso-muted">Total Pengeluaran</p>
          <p className="font-mono text-lg font-semibold text-crimson-alert tabular-nums mt-0.5">
            {formatRp(sumExpense)}
          </p>
        </div>
        <div className="bg-white border border-sand rounded-xl px-5 py-4">
          <p className="text-xs text-espresso-muted">Arus Kas Bersih ({formatMonthID(selectedMonth)})</p>
          <p
            className={`font-mono text-lg font-semibold tabular-nums mt-0.5 ${
              sumCashIn + sumNonCashIn - sumExpense >= 0
                ? 'text-emerald-brand'
                : 'text-crimson-alert'
            }`}
          >
            {formatRp(sumCashIn + sumNonCashIn - sumExpense)}
          </p>
        </div>
      </div>

      {/* Filter & Table */}
      <div className="bg-white border border-sand rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-sand flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-espresso-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Cari kategori, catatan, atau tanggal..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full min-h-[38px] pl-9 pr-3 py-1.5 rounded-lg border border-sand bg-cream/40 text-xs text-espresso"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-sand bg-cream/40 text-xs text-espresso font-mono"
            />
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as 'all' | TransactionType)}
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-sand bg-cream/40 text-xs text-espresso"
            >
              <option value="all">Semua Jenis</option>
              <option value="income">Pemasukan</option>
              <option value="expense">Pengeluaran</option>
            </select>
            <select
              value={filterMethod}
              onChange={(e) =>
                setFilterMethod(e.target.value as 'all' | 'cash' | 'noncash')
              }
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-sand bg-cream/40 text-xs text-espresso"
            >
              <option value="all">Semua Metode</option>
              <option value="cash">Tunai Saja</option>
              <option value="noncash">Non-Tunai (QRIS/Transfer)</option>
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="py-12 px-6 text-center">
            <p className="text-sm font-medium text-espresso mb-1">
              Tidak ada transaksi yang cocok
            </p>
            <p className="text-xs text-espresso-muted">
              Tambahkan transaksi baru di formulir atas atau ubah filter bulan dan kata kunci pencarian.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-sand bg-cream/60 text-left text-xs text-espresso-muted">
                  <th className="py-2.5 px-5 font-medium">Tanggal</th>
                  <th className="py-2.5 px-4 font-medium">Kategori & Catatan</th>
                  <th className="py-2.5 px-4 font-medium">Metode</th>
                  <th className="py-2.5 px-4 font-medium text-right">Nominal</th>
                  <th className="py-2.5 px-5 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((tx) => (
                  <tr
                    key={tx.id}
                    className="border-b border-sand last:border-b-0 hover:bg-cream/50 transition-colors"
                  >
                    <td className="py-3 px-5 font-mono text-xs text-espresso-soft whitespace-nowrap">
                      {tx.date}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-espresso text-sm">{tx.category}</p>
                      {tx.note && (
                        <p className="text-xs text-espresso-muted truncate max-w-sm">
                          {tx.note}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-espresso-soft whitespace-nowrap">
                      {getPaymentMethodLabel(tx.paymentMethod)}
                      <span className="text-espresso-muted">
                        {' '}
                        · {tx.paymentMethod === 'cash' ? 'Tunai' : 'Non-Tunai'}
                      </span>
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono font-medium tabular-nums whitespace-nowrap ${
                        tx.type === 'income' ? 'text-emerald-brand' : 'text-crimson-alert'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '−'} {formatRp(tx.amount)}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      {confirmDeleteId === tx.id ? (
                        <span className="inline-flex items-center gap-1.5 text-xs">
                          <button
                            type="button"
                            onClick={async () => {
                              await onDelete(tx.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2.5 py-1 rounded bg-crimson-alert text-white font-medium cursor-pointer"
                          >
                            Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded border border-sand text-espresso-soft cursor-pointer"
                          >
                            Batal
                          </button>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEdit(tx)}
                            aria-label="Ubah transaksi"
                            className="p-1.5 rounded-lg text-espresso-soft hover:text-espresso hover:bg-linen transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(tx.id)}
                            aria-label="Hapus transaksi"
                            className="p-1.5 rounded-lg text-espresso-soft hover:text-crimson-alert hover:bg-crimson-tint transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
