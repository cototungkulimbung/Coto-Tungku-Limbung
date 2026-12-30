import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  PAYMENT_METHODS,
  STORE_FIELD_LIMITS,
  type DebtKind,
  type DebtRecord,
  type PaymentMethod,
} from '../types';
import {
  formatDateID,
  formatRp,
  getDebtDueAlert,
  getPaymentMethodLabel,
  parseNumericInput,
  todayISO,
} from '../lib/format';

interface DebtsViewProps {
  debts: DebtRecord[];
  onCreateDebt: (data: {
    kind: DebtKind;
    partyName: string;
    phone: string;
    description: string;
    totalAmount: number;
    dueDate: string;
  }) => Promise<void>;
  onRecordPayment: (params: {
    debt: DebtRecord;
    amount: number;
    method: PaymentMethod;
    date: string;
    note: string;
    alsoCreateTransaction: boolean;
  }) => Promise<void>;
  onDeleteDebt: (id: string) => Promise<void>;
}

export function DebtsView({
  debts,
  onCreateDebt,
  onRecordPayment,
  onDeleteDebt,
}: DebtsViewProps) {
  const [tab, setTab] = useState<'all' | 'payable' | 'receivable' | 'urgent'>('all');

  // New Debt Form
  const [kind, setKind] = useState<DebtKind>('payable');
  const [partyName, setPartyName] = useState('');
  const [phone, setPhone] = useState('');
  const [description, setDescription] = useState('');
  const [totalAmountRaw, setTotalAmountRaw] = useState('');
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Installment Payment Modal
  const [payingDebt, setPayingDebt] = useState<DebtRecord | null>(null);
  const [payAmountRaw, setPayAmountRaw] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('cash');
  const [payDate, setPayDate] = useState(todayISO());
  const [payNote, setPayNote] = useState('');
  const [alsoCreateTx, setAlsoCreateTx] = useState(true);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState('');

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const totalPayableRemaining = debts
    .filter((d) => d.kind === 'payable' && d.status !== 'paid')
    .reduce((s, d) => s + Math.max(0, d.totalAmount - d.paidAmount), 0);
  const totalReceivableRemaining = debts
    .filter((d) => d.kind === 'receivable' && d.status !== 'paid')
    .reduce((s, d) => s + Math.max(0, d.totalAmount - d.paidAmount), 0);
  const urgentCount = debts.filter((d) => {
    const lvl = getDebtDueAlert(d).level;
    return lvl === 'overdue' || lvl === 'today' || lvl === 'soon';
  }).length;

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    const totalAmount = parseNumericInput(totalAmountRaw);
    if (!partyName.trim()) {
      setFormError('Masukkan nama pemasok atau pelanggan.');
      return;
    }
    if (totalAmount <= 0 || totalAmount > STORE_FIELD_LIMITS.maxAmount) {
      setFormError('Masukkan nominal utang/piutang yang valid.');
      return;
    }
    if (!dueDate) {
      setFormError('Pilih tanggal jatuh tempo.');
      return;
    }

    setSaving(true);
    try {
      await onCreateDebt({
        kind,
        partyName: partyName.trim().slice(0, STORE_FIELD_LIMITS.partyName),
        phone: phone.trim().slice(0, STORE_FIELD_LIMITS.storePhone),
        description: description.trim().slice(0, STORE_FIELD_LIMITS.description),
        totalAmount,
        dueDate,
      });
      setPartyName('');
      setPhone('');
      setDescription('');
      setTotalAmountRaw('');
    } catch {
      setFormError('Gagal menyimpan catatan. Silakan coba lagi.');
    } finally {
      setSaving(false);
    }
  }

  function openPayModal(debt: DebtRecord) {
    const remaining = Math.max(0, debt.totalAmount - debt.paidAmount);
    setPayingDebt(debt);
    setPayAmountRaw(String(remaining));
    setPayMethod('cash');
    setPayDate(todayISO());
    setPayNote('');
    setAlsoCreateTx(true);
    setPayError('');
  }

  async function handleConfirmPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payingDebt) return;
    setPayError('');
    const remaining = Math.max(0, payingDebt.totalAmount - payingDebt.paidAmount);
    const amount = parseNumericInput(payAmountRaw);
    if (amount <= 0) {
      setPayError('Nominal pembayaran harus lebih dari Rp 0.');
      return;
    }
    if (amount > remaining) {
      setPayError(`Nominal melebihi sisa tagihan (${formatRp(remaining)}).`);
      return;
    }
    if (payingDebt.paymentHistory.length >= STORE_FIELD_LIMITS.maxPaymentHistory) {
      setPayError('Batas riwayat cicilan (25 kali) tercapai. Lunasi atau buat catatan baru.');
      return;
    }

    setPaying(true);
    try {
      await onRecordPayment({
        debt: payingDebt,
        amount,
        method: payMethod,
        date: payDate,
        note: payNote.trim().slice(0, 120),
        alsoCreateTransaction: alsoCreateTx,
      });
      setPayingDebt(null);
    } catch {
      setPayError('Gagal mencatat pembayaran. Silakan coba lagi.');
    } finally {
      setPaying(false);
    }
  }

  const filtered = debts
    .filter((d) => {
      if (tab === 'payable') return d.kind === 'payable';
      if (tab === 'receivable') return d.kind === 'receivable';
      if (tab === 'urgent') {
        const lvl = getDebtDueAlert(d).level;
        return lvl === 'overdue' || lvl === 'today' || lvl === 'soon';
      }
      return true;
    })
    .sort((a, b) => {
      if (a.status === 'paid' && b.status !== 'paid') return 1;
      if (a.status !== 'paid' && b.status === 'paid') return -1;
      return a.dueDate.localeCompare(b.dueDate);
    });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-espresso-muted mb-1">
          Pengingat Jatuh Tempo Otomatis
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-espresso">
          Utang & Piutang
        </h1>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-sand rounded-xl p-5">
          <p className="text-xs text-espresso-muted mb-1">Sisa Utang ke Pemasok</p>
          <p className="font-mono text-2xl font-semibold text-crimson-alert tabular-nums">
            {formatRp(totalPayableRemaining)}
          </p>
          <p className="text-xs text-espresso-soft mt-1">
            Harus dibayar warung
          </p>
        </div>
        <div className="bg-white border border-sand rounded-xl p-5">
          <p className="text-xs text-espresso-muted mb-1">Sisa Piutang Pelanggan</p>
          <p className="font-mono text-2xl font-semibold text-emerald-brand tabular-nums">
            {formatRp(totalReceivableRemaining)}
          </p>
          <p className="text-xs text-espresso-soft mt-1">
            Akan diterima warung
          </p>
        </div>
        <div className="bg-white border border-sand rounded-xl p-5">
          <p className="text-xs text-espresso-muted mb-1">Pengingat Jatuh Tempo</p>
          <p className="font-mono text-2xl font-semibold text-amber-warn tabular-nums">
            {urgentCount} Tagihan
          </p>
          <p className="text-xs text-espresso-soft mt-1">
            Terlambat, hari ini, atau ≤ 3 hari lagi
          </p>
        </div>
      </div>

      {/* Add Debt Form */}
      <form
        onSubmit={handleCreate}
        className="bg-white border border-sand rounded-xl p-5 sm:p-6"
      >
        <h2 className="text-base font-semibold text-espresso mb-4">
          Catat Utang atau Piutang Baru
        </h2>

        <div className="inline-flex p-1 bg-linen rounded-lg mb-4">
          <button
            type="button"
            onClick={() => setKind('payable')}
            className={`px-4 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              kind === 'payable'
                ? 'bg-crimson-alert text-white shadow-sm'
                : 'text-espresso-soft hover:text-espresso'
            }`}
          >
            Utang ke Pemasok
          </button>
          <button
            type="button"
            onClick={() => setKind('receivable')}
            className={`px-4 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              kind === 'receivable'
                ? 'bg-emerald-brand text-white shadow-sm'
                : 'text-espresso-soft hover:text-espresso'
            }`}
          >
            Piutang Pelanggan
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-espresso-soft mb-1.5">
              {kind === 'payable' ? 'Nama Pemasok' : 'Nama Pelanggan / Instansi'}
            </label>
            <input
              type="text"
              required
              maxLength={STORE_FIELD_LIMITS.partyName}
              placeholder={kind === 'payable' ? 'Misal: Pak Amir Daging' : 'Misal: Kantor Dinas A'}
              value={partyName}
              onChange={(e) => setPartyName(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-sand bg-cream/40 text-sm text-espresso"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-espresso-soft mb-1.5">
              Nomor Telepon (opsional)
            </label>
            <input
              type="text"
              maxLength={STORE_FIELD_LIMITS.storePhone}
              placeholder="08xxxxxxxxxx"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-sand bg-cream/40 text-sm text-espresso font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-espresso-soft mb-1.5">
              Total Nominal (Rp)
            </label>
            <input
              type="text"
              inputMode="numeric"
              required
              placeholder="Contoh: 1500000"
              value={
                totalAmountRaw
                  ? parseNumericInput(totalAmountRaw).toLocaleString('id-ID')
                  : ''
              }
              onChange={(e) => setTotalAmountRaw(e.target.value.replace(/[^0-9]/g, ''))}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-sand bg-cream/40 text-sm text-espresso font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-espresso-soft mb-1.5">
              Tanggal Jatuh Tempo
            </label>
            <input
              type="date"
              required
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-sand bg-cream/40 text-sm text-espresso font-mono"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
          <div className="flex-1">
            <label className="block text-xs font-medium text-espresso-soft mb-1.5">
              Keterangan
            </label>
            <input
              type="text"
              maxLength={STORE_FIELD_LIMITS.description}
              placeholder={
                kind === 'payable'
                  ? 'Misal: Nota daging sapi & rempah minggu ini'
                  : 'Misal: Pesanan 40 porsi katering arisan'
              }
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-sand bg-cream/40 text-sm text-espresso"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[42px] px-6 py-2.5 rounded-lg bg-emerald-brand hover:bg-emerald-hover disabled:opacity-60 text-white text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            {saving ? 'Menyimpan...' : 'Simpan Catatan'}
          </button>
        </div>

        {formError && (
          <p className="mt-3 text-xs text-crimson-alert font-medium">{formError}</p>
        )}
      </form>

      {/* Filter Tabs & List */}
      <div className="bg-white border border-sand rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-sand flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap p-1 bg-linen rounded-lg gap-1">
            {[
              { id: 'all', label: 'Semua' },
              { id: 'payable', label: 'Utang Pemasok' },
              { id: 'receivable', label: 'Piutang Pelanggan' },
              { id: 'urgent', label: `Perlu Perhatian (${urgentCount})` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  tab === item.id
                    ? 'bg-white text-espresso shadow-sm'
                    : 'text-espresso-soft hover:text-espresso'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="py-12 px-6 text-center">
            <p className="text-sm font-medium text-espresso mb-1">
              Tidak ada catatan utang atau piutang di tab ini
            </p>
            <p className="text-xs text-espresso-muted">
              Sistem otomatis menampilkan pengingat saat tagihan berjarak ≤ 3 hari atau melewati tanggal jatuh tempo.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-sand">
            {filtered.map((d) => {
              const alert = getDebtDueAlert(d);
              const remaining = Math.max(0, d.totalAmount - d.paidAmount);
              const pctPaid =
                d.totalAmount > 0 ? Math.round((d.paidAmount / d.totalAmount) * 100) : 0;

              return (
                <div
                  key={d.id}
                  className="p-5 hover:bg-cream/40 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-espresso-muted">
                      <span
                        className={`font-semibold ${
                          d.kind === 'payable' ? 'text-crimson-alert' : 'text-emerald-brand'
                        }`}
                      >
                        {d.kind === 'payable' ? 'Utang Pemasok' : 'Piutang Pelanggan'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">Tempo: {formatDateID(d.dueDate)}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          alert.level === 'overdue'
                            ? 'text-crimson-alert'
                            : alert.level === 'today' || alert.level === 'soon'
                            ? 'text-amber-warn'
                            : alert.level === 'paid'
                            ? 'text-emerald-brand'
                            : 'text-espresso-soft'
                        }`}
                      >
                        {alert.level === 'paid' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : alert.level === 'overdue' ||
                          alert.level === 'today' ||
                          alert.level === 'soon' ? (
                          <AlertCircle className="w-3.5 h-3.5" />
                        ) : null}
                        {alert.label}
                      </span>
                    </div>

                    <h3 className="text-base font-semibold text-espresso">
                      {d.partyName}
                      {d.phone && (
                        <span className="text-xs font-mono font-normal text-espresso-muted ml-2">
                          {d.phone}
                        </span>
                      )}
                    </h3>

                    {d.description && (
                      <p className="text-xs text-espresso-soft">{d.description}</p>
                    )}

                    {/* Progress bar */}
                    <div className="pt-1 max-w-md">
                      <div className="h-1.5 rounded-full bg-linen overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            d.status === 'paid' ? 'bg-emerald-brand' : 'bg-espresso'
                          }`}
                          style={{ width: `${pctPaid}%` }}
                        />
                      </div>
                      <p className="text-[11px] font-mono text-espresso-muted tabular-nums mt-1">
                        Terbayar {formatRp(d.paidAmount)} dari {formatRp(d.totalAmount)} ({pctPaid}%)
                      </p>
                    </div>

                    {d.paymentHistory.length > 0 && (
                      <p className="text-[11px] text-espresso-muted">
                        Riwayat terakhir: {d.paymentHistory[d.paymentHistory.length - 1].date} ·{' '}
                        {formatRp(d.paymentHistory[d.paymentHistory.length - 1].amount)} (
                        {getPaymentMethodLabel(
                          d.paymentHistory[d.paymentHistory.length - 1].method
                        )}
                        )
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end gap-2.5 shrink-0">
                    <div className="lg:text-right">
                      <p className="text-[11px] text-espresso-muted">Sisa Tagihan</p>
                      <p className="font-mono text-lg font-semibold text-espresso tabular-nums">
                        {formatRp(remaining)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {d.status !== 'paid' && (
                        <button
                          type="button"
                          onClick={() => openPayModal(d)}
                          className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-emerald-brand hover:bg-emerald-hover text-white text-xs font-medium cursor-pointer whitespace-nowrap"
                        >
                          Catat Bayar / Lunas
                        </button>
                      )}
                      {confirmDeleteId === d.id ? (
                        <span className="inline-flex items-center gap-1 text-xs">
                          <button
                            type="button"
                            onClick={async () => {
                              await onDeleteDebt(d.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2.5 py-1.5 rounded bg-crimson-alert text-white font-medium cursor-pointer"
                          >
                            Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1.5 rounded border border-sand text-espresso-soft cursor-pointer"
                          >
                            Batal
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(d.id)}
                          aria-label="Hapus catatan utang/piutang"
                          className="p-2 rounded-lg text-espresso-soft hover:text-crimson-alert hover:bg-crimson-tint transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Record Installment Modal */}
      {payingDebt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-espresso-deep/45"
          onClick={() => setPayingDebt(null)}
        >
          <form
            onSubmit={handleConfirmPayment}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white border border-sand rounded-xl p-6 space-y-4"
          >
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-base font-semibold text-espresso">
                  Catat Pembayaran {payingDebt.kind === 'payable' ? 'Utang' : 'Piutang'}
                </h2>
                <p className="text-xs text-espresso-muted mt-0.5">
                  {payingDebt.partyName} · Sisa{' '}
                  <span className="font-mono font-medium text-espresso">
                    {formatRp(Math.max(0, payingDebt.totalAmount - payingDebt.paidAmount))}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayingDebt(null)}
                className="p-1.5 rounded-lg text-espresso-soft hover:bg-linen cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-espresso-soft mb-1.5">
                Nominal Dibayar (Rp)
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                value={
                  payAmountRaw
                    ? parseNumericInput(payAmountRaw).toLocaleString('id-ID')
                    : ''
                }
                onChange={(e) => setPayAmountRaw(e.target.value.replace(/[^0-9]/g, ''))}
                className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-sand bg-cream/40 text-sm font-mono tabular-nums"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-espresso-soft mb-1.5">
                  Tanggal Bayar
                </label>
                <input
                  type="date"
                  required
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-sand bg-cream/40 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-espresso-soft mb-1.5">
                  Metode
                </label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-sand bg-cream/40 text-sm"
                >
                  {PAYMENT_METHODS.map((pm) => (
                    <option key={pm.value} value={pm.value}>
                      {pm.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-espresso-soft mb-1.5">
                Catatan (opsional)
              </label>
              <input
                type="text"
                maxLength={120}
                placeholder="Misal: Cicilan ke-1 atau pelunasan"
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-sand bg-cream/40 text-sm"
              />
            </div>

            <label className="flex items-start gap-2.5 text-xs text-espresso-soft cursor-pointer">
              <input
                type="checkbox"
                checked={alsoCreateTx}
                onChange={(e) => setAlsoCreateTx(e.target.checked)}
                className="mt-0.5 accent-emerald-brand"
              />
              <span>
                Otomatis catat juga ke Buku Kas Harian sebagai{' '}
                <strong className="text-espresso">
                  {payingDebt.kind === 'payable' ? 'Pengeluaran' : 'Pemasukan'}
                </strong>
              </span>
            </label>

            {payError && (
              <p className="text-xs text-crimson-alert font-medium">{payError}</p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPayingDebt(null)}
                className="px-4 py-2 rounded-lg border border-sand text-xs font-medium text-espresso-soft hover:bg-linen cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={paying}
                className="px-5 py-2 rounded-lg bg-emerald-brand hover:bg-emerald-hover disabled:opacity-60 text-white text-xs font-medium cursor-pointer"
              >
                {paying ? 'Menyimpan...' : 'Simpan Pembayaran'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
