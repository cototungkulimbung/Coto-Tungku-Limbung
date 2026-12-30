import { Printer, X } from 'lucide-react';
import {
  EMBLEM_IMAGE_PATH,
  RUPIAH_DENOMINATIONS,
  type CashClosingRecord,
  type StoreSettings,
  type TransactionRecord,
} from '../types';
import {
  formatDateID,
  formatMonthID,
  formatRp,
  formatSignedRp,
  getPaymentMethodLabel,
} from '../lib/format';

export type PrintPayload =
  | {
      kind: 'closing';
      closing: CashClosingRecord;
    }
  | {
      kind: 'monthly';
      month: string;
      transactions: TransactionRecord[];
    };

interface PrintReceiptModalProps {
  payload: PrintPayload | null;
  settings: StoreSettings;
  onClose: () => void;
}

export function PrintReceiptModal({
  payload,
  settings,
  onClose,
}: PrintReceiptModalProps) {
  if (!payload) return null;

  function renderClosingBody(c: CashClosingRecord) {
    const usedDenoms = RUPIAH_DENOMINATIONS.filter(
      (d) => (c.denominations?.[d.key] ?? 0) > 0
    );

    return (
      <div className="space-y-4 text-sm text-espresso">
        <div className="flex justify-between text-xs border-b border-dashed border-sand-dark pb-3">
          <div>
            <p className="font-semibold">Jenis Dokumen</p>
            <p>Struk Tutup Kas Harian</p>
          </div>
          <div className="text-right">
            <p className="font-semibold">Tanggal Operasional</p>
            <p className="font-mono">{formatDateID(c.date)}</p>
          </div>
        </div>

        {/* Income Split: Tunai vs Non-Tunai */}
        <div className="border-b border-dashed border-sand-dark pb-3 space-y-1.5">
          <p className="text-xs font-semibold text-espresso-soft">
            Rincian Pendapatan Harian
          </p>
          <div className="flex justify-between">
            <span>Pemasukan Uang Tunai</span>
            <span className="font-mono tabular-nums font-medium">{formatRp(c.systemCashIn)}</span>
          </div>
          <div className="flex justify-between text-xs text-espresso-soft pl-3">
            <span>Pemasukan Non-Tunai · QRIS</span>
            <span className="font-mono tabular-nums">{formatRp(c.systemQrisIn)}</span>
          </div>
          <div className="flex justify-between text-xs text-espresso-soft pl-3">
            <span>Pemasukan Non-Tunai · Transfer</span>
            <span className="font-mono tabular-nums">{formatRp(c.systemTransferIn)}</span>
          </div>
          <div className="flex justify-between">
            <span>Total Pemasukan Non-Tunai</span>
            <span className="font-mono tabular-nums font-medium">
              {formatRp(c.systemNonCashIn)}
            </span>
          </div>
          <div className="flex justify-between pt-1.5 border-t border-sand font-semibold">
            <span>Total Omzet Harian</span>
            <span className="font-mono tabular-nums text-emerald-brand">
              {formatRp(c.totalRevenue)}
            </span>
          </div>
        </div>

        {/* Expenses & Expected Physical Cash */}
        <div className="border-b border-dashed border-sand-dark pb-3 space-y-1.5">
          <p className="text-xs font-semibold text-espresso-soft">
            Perhitungan Kas Laci (Tunai)
          </p>
          <div className="flex justify-between">
            <span>Modal Awal Laci</span>
            <span className="font-mono tabular-nums">{formatRp(c.openingCash)}</span>
          </div>
          <div className="flex justify-between">
            <span>(+) Pemasukan Uang Tunai</span>
            <span className="font-mono tabular-nums">{formatRp(c.systemCashIn)}</span>
          </div>
          <div className="flex justify-between">
            <span>(−) Pengeluaran Tunai</span>
            <span className="font-mono tabular-nums">{formatRp(c.systemCashOut)}</span>
          </div>
          <div className="flex justify-between pt-1.5 border-t border-sand font-semibold">
            <span>Kas Tunai Seharusnya</span>
            <span className="font-mono tabular-nums">{formatRp(c.expectedCash)}</span>
          </div>
          <div className="flex justify-between">
            <span>Total Uang Fisik di Laci</span>
            <span className="font-mono tabular-nums font-semibold">
              {formatRp(c.physicalCash)}
            </span>
          </div>
          <div className="flex justify-between font-semibold">
            <span>Selisih Kas Tunai</span>
            <span
              className={`font-mono tabular-nums ${
                c.cashVariance === 0
                  ? 'text-emerald-brand'
                  : c.cashVariance > 0
                  ? 'text-amber-warn'
                  : 'text-crimson-alert'
              }`}
            >
              {c.cashVariance === 0
                ? 'Pas (Rp 0)'
                : `${formatSignedRp(c.cashVariance)} (${c.cashVariance > 0 ? 'Lebih' : 'Kurang'})`}
            </span>
          </div>
        </div>

        {/* Non-Cash Check */}
        <div className="border-b border-dashed border-sand-dark pb-3 space-y-1.5">
          <p className="text-xs font-semibold text-espresso-soft">
            Rekonsiliasi Non-Tunai (QRIS & Transfer)
          </p>
          <div className="flex justify-between text-xs">
            <span>Tercatat di Sistem</span>
            <span className="font-mono tabular-nums">{formatRp(c.systemNonCashIn)}</span>
          </div>
          <div className="flex justify-between text-xs">
            <span>Mutasi Masuk Terverifikasi</span>
            <span className="font-mono tabular-nums">{formatRp(c.verifiedNonCashIn)}</span>
          </div>
          <div className="flex justify-between text-xs font-semibold">
            <span>Selisih Non-Tunai</span>
            <span
              className={`font-mono tabular-nums ${
                c.nonCashVariance === 0 ? 'text-emerald-brand' : 'text-crimson-alert'
              }`}
            >
              {c.nonCashVariance === 0 ? 'Cocok (Rp 0)' : formatSignedRp(c.nonCashVariance)}
            </span>
          </div>
          {c.systemNonCashOut > 0 && (
            <div className="flex justify-between text-xs text-espresso-soft">
              <span>Pengeluaran Non-Tunai</span>
              <span className="font-mono tabular-nums">{formatRp(c.systemNonCashOut)}</span>
            </div>
          )}
        </div>

        {/* Denomination Details */}
        {usedDenoms.length > 0 && (
          <div className="border-b border-dashed border-sand-dark pb-3">
            <p className="text-xs font-semibold text-espresso-soft mb-2">
              Rincian Uang Fisik di Laci
            </p>
            <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs">
              {usedDenoms.map((d) => {
                const qty = c.denominations[d.key] ?? 0;
                return (
                  <div key={d.key} className="flex justify-between">
                    <span className="font-mono">
                      {d.label} × {qty}
                    </span>
                    <span className="font-mono tabular-nums">{formatRp(d.value * qty)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {c.note && (
          <div className="text-xs text-espresso-soft">
            <span className="font-semibold text-espresso">Catatan: </span>
            {c.note}
          </div>
        )}

        <div className="pt-4 grid grid-cols-2 gap-6 text-center text-xs text-espresso-soft">
          <div>
            <p className="mb-10">Dicatat oleh</p>
            <div className="border-t border-sand-dark pt-1 text-espresso font-medium">
              Pemilik Warung
            </div>
          </div>
          <div>
            <p className="mb-10">Waktu Cetak</p>
            <div className="border-t border-sand-dark pt-1 font-mono text-espresso">
              {new Date().toLocaleDateString('id-ID')}
            </div>
          </div>
        </div>
      </div>
    );
  }

  function renderMonthlyBody(month: string, transactions: TransactionRecord[]) {
    const monthTx = transactions
      .filter((t) => t.date.startsWith(month))
      .sort((a, b) => a.date.localeCompare(b.date));
    const incomeCash = monthTx
      .filter((t) => t.type === 'income' && t.paymentMethod === 'cash')
      .reduce((s, t) => s + t.amount, 0);
    const incomeNonCash = monthTx
      .filter((t) => t.type === 'income' && t.paymentMethod !== 'cash')
      .reduce((s, t) => s + t.amount, 0);
    const totalIncome = incomeCash + incomeNonCash;
    const totalExpense = monthTx
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);

    return (
      <div className="space-y-4 text-sm text-espresso">
        <div className="flex justify-between text-xs border-b border-dashed border-sand-dark pb-3">
          <div>
            <p className="font-semibold">Jenis Dokumen</p>
            <p>Ringkasan Keuangan Bulanan</p>
          </div>
          <div className="text-right">
            <p className="font-semibold">Periode</p>
            <p>{formatMonthID(month)}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs border-b border-dashed border-sand-dark pb-3">
          <div>
            <p className="text-espresso-soft">Pemasukan Tunai</p>
            <p className="font-mono font-semibold tabular-nums">{formatRp(incomeCash)}</p>
          </div>
          <div>
            <p className="text-espresso-soft">Pemasukan Non-Tunai</p>
            <p className="font-mono font-semibold tabular-nums">{formatRp(incomeNonCash)}</p>
          </div>
          <div>
            <p className="text-espresso-soft">Total Pengeluaran</p>
            <p className="font-mono font-semibold tabular-nums text-crimson-alert">
              {formatRp(totalExpense)}
            </p>
          </div>
          <div>
            <p className="text-espresso-soft">Arus Kas Bersih</p>
            <p className="font-mono font-semibold tabular-nums text-emerald-brand">
              {formatRp(totalIncome - totalExpense)}
            </p>
          </div>
        </div>

        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-sand-dark text-left">
              <th className="py-1.5 pr-2">Tanggal</th>
              <th className="py-1.5 pr-2">Kategori</th>
              <th className="py-1.5 pr-2">Metode</th>
              <th className="py-1.5 text-right">Nominal</th>
            </tr>
          </thead>
          <tbody>
            {monthTx.slice(0, 60).map((tx) => (
              <tr key={tx.id} className="border-b border-sand">
                <td className="py-1.5 pr-2 font-mono">{tx.date}</td>
                <td className="py-1.5 pr-2">
                  {tx.category}
                  {tx.note ? ` — ${tx.note}` : ''}
                </td>
                <td className="py-1.5 pr-2">{getPaymentMethodLabel(tx.paymentMethod)}</td>
                <td
                  className={`py-1.5 text-right font-mono tabular-nums ${
                    tx.type === 'income' ? 'text-emerald-brand' : 'text-crimson-alert'
                  }`}
                >
                  {tx.type === 'income' ? '+' : '−'} {formatRp(tx.amount)}
                </td>
              </tr>
            ))}
            {monthTx.length === 0 && (
              <tr>
                <td colSpan={4} className="py-6 text-center text-espresso-muted">
                  Belum ada transaksi pada periode ini.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-espresso-deep/50 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white border border-sand rounded-xl overflow-hidden my-8 print-surface"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 bg-cream border-b border-sand no-print">
          <h2 className="text-sm font-semibold text-espresso">
            Pratinjau Cetak / Simpan PDF
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 rounded-lg bg-emerald-brand hover:bg-emerald-hover text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak / Simpan PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau cetak"
              className="p-2 rounded-lg text-espresso-soft hover:bg-sand/60 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 sm:p-8 max-h-[80vh] overflow-y-auto print:max-h-none print:overflow-visible">
          <div className="flex items-center gap-3.5 pb-4 mb-4 border-b-2 border-espresso">
            <img
              src={EMBLEM_IMAGE_PATH}
              alt="Logo Warung"
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-lg object-cover border border-sand shrink-0"
            />
            <div>
              <h1 className="font-display text-xl font-semibold text-espresso leading-tight">
                {settings.storeName}
              </h1>
              <p className="text-xs text-espresso-soft">
                {[settings.storeAddress, settings.storePhone].filter(Boolean).join(' · ') ||
                  'Laporan Keuangan Harian Pemilik'}
              </p>
            </div>
          </div>

          {payload.kind === 'closing'
            ? renderClosingBody(payload.closing)
            : renderMonthlyBody(payload.month, payload.transactions)}
        </div>
      </div>
    </div>
  );
}
