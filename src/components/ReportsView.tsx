import { useState } from 'react';
import { FileSpreadsheet, Printer } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  CashClosingRecord,
  DebtRecord,
  StoreSettings,
  TransactionRecord,
} from '../types';
import {
  currentMonthISO,
  daysInMonth,
  formatCompactRp,
  formatMonthID,
  formatRp,
} from '../lib/format';
import { exportMonthlyExcelReport } from '../lib/excelExport';

interface ReportsViewProps {
  settings: StoreSettings;
  transactions: TransactionRecord[];
  debts: DebtRecord[];
  cashClosings: CashClosingRecord[];
  onPrintMonthly: (month: string) => void;
  onNotify: (msg: string) => void;
}

export function ReportsView({
  settings,
  transactions,
  debts,
  cashClosings,
  onPrintMonthly,
  onNotify,
}: ReportsViewProps) {
  const [month, setMonth] = useState(currentMonthISO());

  const monthTx = transactions.filter((t) => t.date.startsWith(month));

  const cashIn = monthTx
    .filter((t) => t.type === 'income' && t.paymentMethod === 'cash')
    .reduce((s, t) => s + t.amount, 0);
  const qrisIn = monthTx
    .filter((t) => t.type === 'income' && t.paymentMethod === 'qris')
    .reduce((s, t) => s + t.amount, 0);
  const transferIn = monthTx
    .filter((t) => t.type === 'income' && t.paymentMethod === 'transfer')
    .reduce((s, t) => s + t.amount, 0);
  const nonCashIn = qrisIn + transferIn;
  const totalIncome = cashIn + nonCashIn;
  const totalExpense = monthTx
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + t.amount, 0);
  const netProfit = totalIncome - totalExpense;

  const totalDays = daysInMonth(month);
  let cumulative = 0;
  const dailySeries = Array.from({ length: totalDays }, (_, idx) => {
    const dayStr = String(idx + 1).padStart(2, '0');
    const dateKey = `${month}-${dayStr}`;
    const rows = monthTx.filter((t) => t.date === dateKey);
    const inc = rows
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + t.amount, 0);
    const exp = rows
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);
    cumulative += inc - exp;
    return {
      day: dayStr,
      Pemasukan: inc,
      Pengeluaran: exp,
      LabaKumulatif: cumulative,
    };
  });

  // Breakdown by expense category
  const expenseMap = new Map<string, number>();
  for (const tx of monthTx) {
    if (tx.type !== 'expense') continue;
    expenseMap.set(tx.category, (expenseMap.get(tx.category) || 0) + tx.amount);
  }
  const expenseBreakdown = Array.from(expenseMap.entries())
    .map(([category, amount]) => ({
      category,
      amount,
      pct: totalExpense > 0 ? Math.round((amount / totalExpense) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  function handleExportExcel() {
    exportMonthlyExcelReport({
      month,
      settings,
      transactions,
      debts,
      cashClosings,
    });
    onNotify(`Laporan Excel ${formatMonthID(month)} berhasil diunduh.`);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-espresso-muted mb-1">Analisis & Arsip Laporan</p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-espresso">
            Grafik & Laporan Bulanan
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="min-h-[40px] px-3 py-2 rounded-lg border border-sand bg-white text-xs text-espresso font-mono"
          />
          <button
            type="button"
            onClick={() => onPrintMonthly(month)}
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-sand bg-white hover:bg-linen text-espresso text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak / PDF
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-emerald-brand hover:bg-emerald-hover text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Ekspor Excel (.xlsx)
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-sand rounded-xl p-5">
          <p className="text-xs text-espresso-muted mb-1.5">Total Pemasukan</p>
          <p className="font-mono text-2xl font-semibold text-emerald-brand tabular-nums">
            {formatRp(totalIncome)}
          </p>
          <p className="text-xs text-espresso-soft mt-1.5 font-mono tabular-nums">
            Tunai {formatCompactRp(cashIn)} · Non-Tunai {formatCompactRp(nonCashIn)}
          </p>
        </div>
        <div className="bg-white border border-sand rounded-xl p-5">
          <p className="text-xs text-espresso-muted mb-1.5">Total Pengeluaran</p>
          <p className="font-mono text-2xl font-semibold text-crimson-alert tabular-nums">
            {formatRp(totalExpense)}
          </p>
          <p className="text-xs text-espresso-soft mt-1.5">
            {expenseBreakdown.length} kategori belanja
          </p>
        </div>
        <div className="bg-white border border-sand rounded-xl p-5">
          <p className="text-xs text-espresso-muted mb-1.5">Laba Bersih</p>
          <p
            className={`font-mono text-2xl font-semibold tabular-nums ${
              netProfit >= 0 ? 'text-espresso' : 'text-crimson-alert'
            }`}
          >
            {formatRp(netProfit)}
          </p>
          <p className="text-xs text-espresso-soft mt-1.5">
            Margin:{' '}
            {totalIncome > 0 ? `${Math.round((netProfit / totalIncome) * 100)}%` : '0%'}
          </p>
        </div>
        <div className="bg-white border border-sand rounded-xl p-5">
          <p className="text-xs text-espresso-muted mb-1.5">Jumlah Transaksi</p>
          <p className="font-mono text-2xl font-semibold text-espresso tabular-nums">
            {monthTx.length}
          </p>
          <p className="text-xs text-espresso-soft mt-1.5">
            Periode {formatMonthID(month)}
          </p>
        </div>
      </div>

      {/* Bar Chart: Pemasukan vs Pengeluaran */}
      <div className="bg-white border border-sand rounded-xl p-5 sm:p-6">
        <div className="mb-5">
          <h2 className="text-base font-semibold text-espresso">
            Perbandingan Pemasukan & Pengeluaran Harian
          </h2>
          <p className="text-xs text-espresso-muted mt-0.5">
            {formatMonthID(month)} · Hijau Zamrud = Pemasukan, Merah = Pengeluaran
          </p>
        </div>
        <div className="h-[290px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dailySeries} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5DCD0" vertical={false} />
              <XAxis
                dataKey="day"
                tick={{ fill: '#7C685A', fontSize: 11 }}
                axisLine={{ stroke: '#E5DCD0' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: '#7C685A', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => formatCompactRp(Number(v))}
              />
              <Tooltip
                formatter={(v) => formatRp(Number(v))}
                labelFormatter={(l) => `Tanggal ${l} ${formatMonthID(month)}`}
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#E5DCD0',
                  borderRadius: 8,
                  fontSize: 12,
                }}
              />
              <Bar dataKey="Pemasukan" fill="#0F766E" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Pengeluaran" fill="#B91C1C" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Area Chart + Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-sand rounded-xl p-5 sm:p-6">
          <h2 className="text-base font-semibold text-espresso mb-1">
            Tren Akumulasi Arus Kas Bersih
          </h2>
          <p className="text-xs text-espresso-muted mb-5">
            Perkembangan saldo bersih sepanjang {formatMonthID(month)}
          </p>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={dailySeries}
                margin={{ top: 8, right: 8, left: -8, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="profitFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0F766E" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#0F766E" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5DCD0" vertical={false} />
                <XAxis
                  dataKey="day"
                  tick={{ fill: '#7C685A', fontSize: 11 }}
                  axisLine={{ stroke: '#E5DCD0' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#7C685A', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatCompactRp(Number(v))}
                />
                <Tooltip
                  formatter={(v) => formatRp(Number(v))}
                  labelFormatter={(l) => `Tanggal ${l} ${formatMonthID(month)}`}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E5DCD0',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="LabaKumulatif"
                  name="Saldo Kumulatif"
                  stroke="#0F766E"
                  strokeWidth={2}
                  fill="url(#profitFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-sand rounded-xl p-5 sm:p-6">
          <h2 className="text-base font-semibold text-espresso mb-1">
            Komposisi Pengeluaran & Metode Pemasukan
          </h2>
          <p className="text-xs text-espresso-muted mb-5">
            Rincian kategori belanja terbesar serta rasio tunai vs non-tunai
          </p>

          <div className="grid grid-cols-3 gap-3 pb-5 mb-5 border-b border-sand">
            <div>
              <p className="text-[11px] text-espresso-muted">Tunai</p>
              <p className="font-mono text-sm font-semibold text-espresso tabular-nums mt-0.5">
                {formatRp(cashIn)}
              </p>
              <p className="text-[11px] text-espresso-muted tabular-nums">
                {totalIncome > 0 ? Math.round((cashIn / totalIncome) * 100) : 0}%
              </p>
            </div>
            <div>
              <p className="text-[11px] text-espresso-muted">QRIS</p>
              <p className="font-mono text-sm font-semibold text-emerald-brand tabular-nums mt-0.5">
                {formatRp(qrisIn)}
              </p>
              <p className="text-[11px] text-espresso-muted tabular-nums">
                {totalIncome > 0 ? Math.round((qrisIn / totalIncome) * 100) : 0}%
              </p>
            </div>
            <div>
              <p className="text-[11px] text-espresso-muted">Transfer</p>
              <p className="font-mono text-sm font-semibold text-emerald-brand tabular-nums mt-0.5">
                {formatRp(transferIn)}
              </p>
              <p className="text-[11px] text-espresso-muted tabular-nums">
                {totalIncome > 0 ? Math.round((transferIn / totalIncome) * 100) : 0}%
              </p>
            </div>
          </div>

          {expenseBreakdown.length === 0 ? (
            <p className="text-xs text-espresso-muted py-6 text-center">
              Belum ada data pengeluaran pada {formatMonthID(month)}.
            </p>
          ) : (
            <div className="space-y-3">
              {expenseBreakdown.map((item) => (
                <div key={item.category}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-espresso font-medium">{item.category}</span>
                    <span className="font-mono text-espresso-soft tabular-nums">
                      {formatRp(item.amount)} · {item.pct}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-linen overflow-hidden">
                    <div
                      className="h-full bg-espresso rounded-full"
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
