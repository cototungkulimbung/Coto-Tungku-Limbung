import { useEffect, useMemo, useState } from 'react';
import { Banknote, CheckCircle2, CreditCard, Printer, RotateCcw, Save } from 'lucide-react';
import {
  EMPTY_DENOMINATIONS,
  RUPIAH_DENOMINATIONS,
  STORE_FIELD_LIMITS,
  type CashClosingRecord,
  type DenominationKey,
  type DenominationMap,
  type StoreSettings,
  type TransactionRecord,
} from '../types';
import {
  formatDateID,
  formatRp,
  formatSignedRp,
  parseNumericInput,
  todayISO,
} from '../lib/format';

interface CashClosingViewProps {
  settings: StoreSettings;
  transactions: TransactionRecord[];
  cashClosings: CashClosingRecord[];
  onSaveClosing: (
    payload: Omit<CashClosingRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<CashClosingRecord>;
  onPrintClosing: (closing: CashClosingRecord) => void;
}

export function CashClosingView({
  settings,
  transactions,
  cashClosings,
  onSaveClosing,
  onPrintClosing,
}: CashClosingViewProps) {
  const [date, setDate] = useState(todayISO());
  const [openingCashRaw, setOpeningCashRaw] = useState(
    String(settings.defaultOpeningCash || 0)
  );
  const [denominations, setDenominations] = useState<DenominationMap>({
    ...EMPTY_DENOMINATIONS,
  });
  const [verifiedNonCashRaw, setVerifiedNonCashRaw] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [lastSavedClosing, setLastSavedClosing] = useState<CashClosingRecord | null>(null);

  // Pull system totals strictly separated into Pemasukan Uang Tunai & Non-Tunai
  const daySummary = useMemo(() => {
    const dayTx = transactions.filter((t) => t.date === date);
    const systemCashIn = dayTx
      .filter((t) => t.type === 'income' && t.paymentMethod === 'cash')
      .reduce((s, t) => s + t.amount, 0);
    const systemQrisIn = dayTx
      .filter((t) => t.type === 'income' && t.paymentMethod === 'qris')
      .reduce((s, t) => s + t.amount, 0);
    const systemTransferIn = dayTx
      .filter((t) => t.type === 'income' && t.paymentMethod === 'transfer')
      .reduce((s, t) => s + t.amount, 0);
    const systemNonCashIn = systemQrisIn + systemTransferIn;
    const totalRevenue = systemCashIn + systemNonCashIn;

    const systemCashOut = dayTx
      .filter((t) => t.type === 'expense' && t.paymentMethod === 'cash')
      .reduce((s, t) => s + t.amount, 0);
    const systemNonCashOut = dayTx
      .filter((t) => t.type === 'expense' && t.paymentMethod !== 'cash')
      .reduce((s, t) => s + t.amount, 0);

    return {
      systemCashIn,
      systemQrisIn,
      systemTransferIn,
      systemNonCashIn,
      totalRevenue,
      systemCashOut,
      systemNonCashOut,
    };
  }, [transactions, date]);

  const existingClosing = useMemo(
    () => cashClosings.find((c) => c.date === date) || null,
    [cashClosings, date]
  );

  // When changing date, hydrate existing closing if present or reset cleanly
  useEffect(() => {
    if (existingClosing) {
      setOpeningCashRaw(String(existingClosing.openingCash));
      setDenominations({ ...EMPTY_DENOMINATIONS, ...existingClosing.denominations });
      setVerifiedNonCashRaw(String(existingClosing.verifiedNonCashIn));
      setNote(existingClosing.note);
      setLastSavedClosing(existingClosing);
    } else {
      setOpeningCashRaw(String(settings.defaultOpeningCash || 0));
      setDenominations({ ...EMPTY_DENOMINATIONS });
      setVerifiedNonCashRaw(String(daySummary.systemNonCashIn));
      setNote('');
      setLastSavedClosing(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, existingClosing?.id]);

  // Also keep default verified non-cash synced when opening a fresh day with no saved closing
  useEffect(() => {
    if (!existingClosing && verifiedNonCashRaw === '0' && daySummary.systemNonCashIn > 0) {
      setVerifiedNonCashRaw(String(daySummary.systemNonCashIn));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [daySummary.systemNonCashIn]);

  const openingCash = parseNumericInput(openingCashRaw);
  const verifiedNonCashIn = parseNumericInput(verifiedNonCashRaw);

  const physicalCash = RUPIAH_DENOMINATIONS.reduce(
    (sum, denom) => sum + denom.value * (denominations[denom.key] || 0),
    0
  );
  // IMPORTANT: Physical cash drawer only tracks CASH income & CASH expense!
  const expectedCash = openingCash + daySummary.systemCashIn - daySummary.systemCashOut;
  const cashVariance = physicalCash - expectedCash;
  const nonCashVariance = verifiedNonCashIn - daySummary.systemNonCashIn;

  function updateDenom(key: DenominationKey, rawVal: string) {
    const qty = Math.min(99999, parseNumericInput(rawVal));
    setDenominations((prev) => ({ ...prev, [key]: qty }));
  }

  function resetDenominations() {
    setDenominations({ ...EMPTY_DENOMINATIONS });
  }

  async function handleSave() {
    setSaving(true);
    try {
      const saved = await onSaveClosing(
        {
          date,
          openingCash,
          systemCashIn: daySummary.systemCashIn,
          systemNonCashIn: daySummary.systemNonCashIn,
          systemQrisIn: daySummary.systemQrisIn,
          systemTransferIn: daySummary.systemTransferIn,
          verifiedNonCashIn,
          totalRevenue: daySummary.totalRevenue,
          systemCashOut: daySummary.systemCashOut,
          systemNonCashOut: daySummary.systemNonCashOut,
          expectedCash,
          denominations,
          physicalCash,
          cashVariance,
          nonCashVariance,
          note: note.trim().slice(0, STORE_FIELD_LIMITS.closingNote),
        },
        existingClosing?.id
      );
      setLastSavedClosing(saved);
    } finally {
      setSaving(false);
    }
  }

  const currentPreviewRecord: CashClosingRecord = {
    id: lastSavedClosing?.id || existingClosing?.id || 'preview',
    ownerId: settings.ownerId,
    date,
    openingCash,
    systemCashIn: daySummary.systemCashIn,
    systemNonCashIn: daySummary.systemNonCashIn,
    systemQrisIn: daySummary.systemQrisIn,
    systemTransferIn: daySummary.systemTransferIn,
    verifiedNonCashIn,
    totalRevenue: daySummary.totalRevenue,
    systemCashOut: daySummary.systemCashOut,
    systemNonCashOut: daySummary.systemNonCashOut,
    expectedCash,
    denominations,
    physicalCash,
    cashVariance,
    nonCashVariance,
    note,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-espresso-muted mb-1">
            Pemisahan Pemasukan Uang Tunai & Non-Tunai
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-espresso">
            Tutup Kas Harian & Opname Fisik
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="min-h-[40px] px-3 py-2 rounded-lg border border-sand bg-white text-xs font-mono text-espresso"
          />
          <button
            type="button"
            onClick={() => onPrintClosing(currentPreviewRecord)}
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-sand bg-white hover:bg-linen text-espresso text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak Struk Tutup Kas
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-emerald-brand hover:bg-emerald-hover disabled:opacity-60 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            {saving
              ? 'Menyimpan...'
              : existingClosing
              ? 'Perbarui Tutup Kas'
              : 'Simpan Tutup Kas'}
          </button>
        </div>
      </div>

      {/* Total Omzet Highlight + 2 Types of Income Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Income Type 1: Pemasukan Uang Tunai */}
        <div className="bg-white border border-sand rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-espresso-muted mb-2">
            <span className="font-medium">1. Pemasukan Uang Tunai</span>
            <Banknote className="w-4 h-4 text-espresso-soft" />
          </div>
          <p className="font-mono text-2xl font-semibold text-espresso tabular-nums">
            {formatRp(daySummary.systemCashIn)}
          </p>
          <p className="text-xs text-espresso-soft mt-2">
            Masuk ke laci kasir & dicocokkan dengan hitung uang fisik
          </p>
        </div>

        {/* Income Type 2: Pemasukan Non-Tunai */}
        <div className="bg-white border border-sand rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-espresso-muted mb-2">
            <span className="font-medium">2. Pemasukan Non-Tunai</span>
            <CreditCard className="w-4 h-4 text-emerald-brand" />
          </div>
          <p className="font-mono text-2xl font-semibold text-emerald-brand tabular-nums">
            {formatRp(daySummary.systemNonCashIn)}
          </p>
          <p className="text-xs text-espresso-soft mt-2 font-mono tabular-nums">
            QRIS {formatRp(daySummary.systemQrisIn)} · Transfer{' '}
            {formatRp(daySummary.systemTransferIn)}
          </p>
        </div>

        {/* Combined Total Omzet Harian */}
        <div className="bg-espresso-deep text-cream rounded-xl p-5">
          <p className="text-xs text-cream/75 mb-2">
            Total Omzet Harian (Tunai + Non-Tunai)
          </p>
          <p className="font-mono text-2xl font-semibold tabular-nums">
            {formatRp(daySummary.totalRevenue)}
          </p>
          <p className="text-xs text-cream/75 mt-2">
            {existingClosing
              ? `Tersimpan untuk ${formatDateID(date)}`
              : `Belum disimpan · ${formatDateID(date)}`}
          </p>
        </div>
      </div>

      {/* Main Split: Physical Cash Opname Table + Reconciliation Summary */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
        {/* Physical Cash Denominations (Left 3 cols) */}
        <div className="xl:col-span-3 bg-white border border-sand rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-sand">
            <div>
              <h2 className="text-base font-semibold text-espresso">
                Hitung Uang Fisik di Laci (Khusus Tunai)
              </h2>
              <p className="text-xs text-espresso-muted mt-0.5">
                Masukkan jumlah lembar atau keping uang yang ada di laci saat tutup warung
              </p>
            </div>
            <button
              type="button"
              onClick={resetDenominations}
              className="text-xs text-espresso-muted hover:text-espresso inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Kosongkan
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-sand bg-cream/60 text-left text-xs text-espresso-muted">
                  <th className="py-2.5 px-5 font-medium">Pecahan Rupiah</th>
                  <th className="py-2.5 px-3 font-medium">Jenis</th>
                  <th className="py-2.5 px-3 font-medium text-center w-32">Jumlah</th>
                  <th className="py-2.5 px-5 font-medium text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {RUPIAH_DENOMINATIONS.map((denom) => {
                  const qty = denominations[denom.key] || 0;
                  const subtotal = qty * denom.value;
                  return (
                    <tr
                      key={denom.key}
                      className="border-b border-sand last:border-b-0 hover:bg-cream/40"
                    >
                      <td className="py-2.5 px-5 font-mono font-medium text-espresso whitespace-nowrap">
                        {denom.label}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-espresso-muted whitespace-nowrap">
                        {denom.kind}
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          min={0}
                          max={99999}
                          value={qty === 0 ? '' : qty}
                          placeholder="0"
                          onChange={(e) => updateDenom(denom.key, e.target.value)}
                          className="w-full min-h-[36px] px-2.5 py-1 rounded-lg border border-sand bg-cream/40 text-center font-mono text-sm tabular-nums"
                        />
                      </td>
                      <td className="py-2.5 px-5 text-right font-mono text-espresso tabular-nums whitespace-nowrap">
                        {formatRp(subtotal)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-linen/70 border-t border-sand-dark">
                  <td colSpan={3} className="py-3.5 px-5 font-semibold text-espresso">
                    Total Uang Fisik di Laci
                  </td>
                  <td className="py-3.5 px-5 text-right font-mono text-lg font-semibold text-espresso tabular-nums">
                    {formatRp(physicalCash)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Reconciliation Panels (Right 2 cols) */}
        <div className="xl:col-span-2 space-y-5">
          {/* Panel A: Cash Drawer Balance Check */}
          <div className="bg-white border border-sand rounded-xl p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-semibold text-espresso">
              Rekonsiliasi Kas Tunai Laci
            </h2>

            <div>
              <label className="block text-xs font-medium text-espresso-soft mb-1.5">
                Modal Awal Laci (Rp)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={
                  openingCashRaw
                    ? parseNumericInput(openingCashRaw).toLocaleString('id-ID')
                    : ''
                }
                onChange={(e) =>
                  setOpeningCashRaw(e.target.value.replace(/[^0-9]/g, ''))
                }
                className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-sand bg-cream/40 text-sm font-mono tabular-nums"
              />
            </div>

            <div className="space-y-2 text-sm border-y border-sand py-3">
              <div className="flex justify-between">
                <span className="text-espresso-soft">(+) Pemasukan Uang Tunai</span>
                <span className="font-mono text-emerald-brand tabular-nums">
                  {formatRp(daySummary.systemCashIn)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-espresso-soft">(−) Pengeluaran Tunai</span>
                <span className="font-mono text-crimson-alert tabular-nums">
                  {formatRp(daySummary.systemCashOut)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-sand font-semibold">
                <span className="text-espresso">Kas Tunai Seharusnya</span>
                <span className="font-mono tabular-nums text-espresso">
                  {formatRp(expectedCash)}
                </span>
              </div>
              <div className="flex justify-between font-semibold">
                <span className="text-espresso">Total Uang Fisik</span>
                <span className="font-mono tabular-nums text-espresso">
                  {formatRp(physicalCash)}
                </span>
              </div>
            </div>

            <div
              className={`rounded-lg p-3.5 flex items-center justify-between ${
                cashVariance === 0
                  ? 'bg-emerald-tint text-emerald-brand'
                  : cashVariance > 0
                  ? 'bg-amber-tint text-amber-warn'
                  : 'bg-crimson-tint text-crimson-alert'
              }`}
            >
              <div>
                <p className="text-xs font-medium">Selisih Kas Tunai</p>
                <p className="text-xs opacity-90">
                  {cashVariance === 0
                    ? 'Pas & cocok dengan buku kas'
                    : cashVariance > 0
                    ? 'Uang fisik lebih banyak'
                    : 'Uang fisik kurang dari catatan'}
                </p>
              </div>
              <p className="font-mono text-base font-semibold tabular-nums">
                {cashVariance === 0 ? 'Rp 0' : formatSignedRp(cashVariance)}
              </p>
            </div>
          </div>

          {/* Panel B: Non-Cash Verification Check */}
          <div className="bg-white border border-sand rounded-xl p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-espresso">
                Verifikasi Pemasukan Non-Tunai
              </h2>
              <p className="text-xs text-espresso-muted mt-0.5">
                Cocokkan saldo masuk QRIS & Transfer bank agar terpisah dari uang laci
              </p>
            </div>

            <div className="space-y-1.5 text-xs border-b border-sand pb-3">
              <div className="flex justify-between">
                <span className="text-espresso-soft">QRIS tercatat di sistem</span>
                <span className="font-mono tabular-nums text-espresso">
                  {formatRp(daySummary.systemQrisIn)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-espresso-soft">Transfer tercatat di sistem</span>
                <span className="font-mono tabular-nums text-espresso">
                  {formatRp(daySummary.systemTransferIn)}
                </span>
              </div>
              <div className="flex justify-between font-semibold pt-1.5 border-t border-sand">
                <span className="text-espresso">Total Non-Tunai Sistem</span>
                <span className="font-mono tabular-nums text-emerald-brand">
                  {formatRp(daySummary.systemNonCashIn)}
                </span>
              </div>
              {daySummary.systemNonCashOut > 0 && (
                <div className="flex justify-between text-espresso-muted pt-1">
                  <span>Info pengeluaran non-tunai</span>
                  <span className="font-mono tabular-nums">
                    {formatRp(daySummary.systemNonCashOut)}
                  </span>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-espresso-soft mb-1.5">
                Mutasi Non-Tunai Masuk Aktual (Rp)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={
                  verifiedNonCashRaw
                    ? parseNumericInput(verifiedNonCashRaw).toLocaleString('id-ID')
                    : ''
                }
                onChange={(e) =>
                  setVerifiedNonCashRaw(e.target.value.replace(/[^0-9]/g, ''))
                }
                placeholder="Cek mutasi QRIS / m-banking"
                className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-sand bg-cream/40 text-sm font-mono tabular-nums"
              />
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <span className="text-espresso-soft font-medium">Selisih Non-Tunai</span>
              <span
                className={`font-mono font-semibold tabular-nums inline-flex items-center gap-1 ${
                  nonCashVariance === 0 ? 'text-emerald-brand' : 'text-crimson-alert'
                }`}
              >
                {nonCashVariance === 0 && <CheckCircle2 className="w-3.5 h-3.5" />}
                {nonCashVariance === 0 ? 'Cocok (Rp 0)' : formatSignedRp(nonCashVariance)}
              </span>
            </div>

            <div>
              <label className="block text-xs font-medium text-espresso-soft mb-1.5">
                Catatan Tutup Kas (opsional)
              </label>
              <textarea
                rows={2}
                maxLength={STORE_FIELD_LIMITS.closingNote}
                placeholder="Misal: Uang fisik diserahkan ke rumah, QRIS cair H+1..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-sand bg-cream/40 text-sm text-espresso resize-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* History of Saved Closings */}
      <div className="bg-white border border-sand rounded-xl overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-sand">
          <h2 className="text-base font-semibold text-espresso">
            Riwayat Tutup Kas Harian
          </h2>
          <p className="text-xs text-espresso-muted mt-0.5">
            Pilih tanggal untuk membuka ulang atau cetak struk PDF
          </p>
        </div>
        {cashClosings.length === 0 ? (
          <div className="py-10 px-6 text-center text-xs text-espresso-muted">
            Belum ada riwayat tutup kas tersimpan.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-sand bg-cream/60 text-left text-xs text-espresso-muted">
                  <th className="py-2.5 px-5 font-medium">Tanggal</th>
                  <th className="py-2.5 px-3 font-medium text-right">Pemasukan Tunai</th>
                  <th className="py-2.5 px-3 font-medium text-right">Non-Tunai</th>
                  <th className="py-2.5 px-3 font-medium text-right">Total Omzet</th>
                  <th className="py-2.5 px-3 font-medium text-right">Selisih Tunai</th>
                  <th className="py-2.5 px-5 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {[...cashClosings]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .map((c) => (
                    <tr
                      key={c.id}
                      className="border-b border-sand last:border-b-0 hover:bg-cream/40"
                    >
                      <td className="py-3 px-5 font-mono text-xs text-espresso whitespace-nowrap">
                        {c.date}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-espresso whitespace-nowrap">
                        {formatRp(c.systemCashIn)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-brand whitespace-nowrap">
                        {formatRp(c.systemNonCashIn)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums text-espresso whitespace-nowrap">
                        {formatRp(c.totalRevenue)}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono font-medium tabular-nums whitespace-nowrap ${
                          c.cashVariance === 0
                            ? 'text-emerald-brand'
                            : c.cashVariance > 0
                            ? 'text-amber-warn'
                            : 'text-crimson-alert'
                        }`}
                      >
                        {c.cashVariance === 0 ? 'Pas' : formatSignedRp(c.cashVariance)}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onPrintClosing(c)}
                          className="text-xs font-medium text-emerald-brand hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Cetak Struk
                        </button>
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
