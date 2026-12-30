import {
  AlertCircle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Calculator,
  Plus,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AppTab,
  CashClosingRecord,
  DebtRecord,
  StoreSettings,
  TransactionRecord,
} from '../types';
import {
  currentMonthISO,
  daysInMonth,
  formatCompactRp,
  formatDateID,
  formatMonthID,
  formatRp,
  getDebtDueAlert,
  getPaymentMethodLabel,
  todayISO,
} from '../lib/format';

interface DashboardViewProps {
  settings: StoreSettings;
  transactions: TransactionRecord[];
  debts: DebtRecord[];
  cashClosings: CashClosingRecord[];
  onNavigate: (tab: AppTab) => void;
  onQuickAdd: (type: 'income' | 'expense') => void;
  onOpenCalculator: () => void;
}

export function DashboardView({
  settings,
  transactions,
  debts,
  cashClosings,
  onNavigate,
  onQuickAdd,
  onOpenCalculator,
}: DashboardViewProps) {
  const today = todayISO();
  const month = currentMonthISO();

  const todayTx = transactions.filter((t) => t.date === today);
  const todayCashIn = todayTx
    .filter((t) => t.type === 'income' && t.paymentMethod === 'cash')
    .reduce((s, t) => s + t.amount, 0);
  const todayQrisIn = todayTx
    .filter((t) => t.type === 'income' && t.paymentMethod === 'qris')
    .reduce((s, t) => s + t.amount, 0);
  const todayTransferIn = todayTx
    .filter((t) => t.type === 'income' && t.paymentMethod === 'transfer')
    .reduce((s, t) => s + t.amount, 0);
  const todayNonCashIn = todayQrisIn + todayTransferIn;
  const todayIncome = todayCashIn + todayNonCashIn;
  const todayExpense = todayTx
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + t.amount, 0);

  const monthTx = transactions.filter((t) => t.date.startsWith(month));
  const monthIncome = monthTx
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + t.amount, 0);
  const monthExpense = monthTx
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + t.amount, 0);
  const monthNet = monthIncome - monthExpense;

  const activePayable = debts
    .filter((d) => d.kind === 'payable' && d.status !== 'paid')
    .reduce((s, d) => s + Math.max(0, d.totalAmount - d.paidAmount), 0);
  const activeReceivable = debts
    .filter((d) => d.kind === 'receivable' && d.status !== 'paid')
    .reduce((s, d) => s + Math.max(0, d.totalAmount - d.paidAmount), 0);

  const urgentDebts = debts
    .map((d) => ({ debt: d, alert: getDebtDueAlert(d) }))
    .filter(
      (item) =>
        item.alert.level === 'overdue' ||
        item.alert.level === 'today' ||
        item.alert.level === 'soon'
    )
    .sort((a, b) => a.alert.daysDiff - b.alert.daysDiff);

  const totalDays = daysInMonth(month);
  const chartData = Array.from({ length: totalDays }, (_, idx) => {
    const dayStr = String(idx + 1).padStart(2, '0');
    const dateKey = `${month}-${dayStr}`;
    const dayRows = monthTx.filter((t) => t.date === dateKey);
    return {
      day: dayStr,
      Pemasukan: dayRows
        .filter((t) => t.type === 'income')
        .reduce((s, t) => s + t.amount, 0),
      Pengeluaran: dayRows
        .filter((t) => t.type === 'expense')
        .reduce((s, t) => s + t.amount, 0),
    };
  });

  const todayClosing = cashClosings.find((c) => c.date === today);
  const recentTx = [...transactions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 7);

  const targetProgress =
    settings.monthlyTarget > 0
      ? Math.min(100, Math.round((monthIncome / settings.monthlyTarget) * 100))
      : 0;

  return (
    <div className="space-y-6">
      {/* Header Greeting & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-espresso-muted mb-1">
            {formatDateID(today)} · Ringkasan Harian
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-espresso tracking-tight">
            {settings.storeName}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenCalculator}
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-sand bg-white hover:bg-linen text-espresso text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Calculator className="w-3.5 h-3.5 text-espresso-soft" />
            Kalkulator
          </button>
          <button
            type="button"
            onClick={() => onQuickAdd('expense')}
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-sand bg-white hover:bg-linen text-crimson-alert text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Pengeluaran
          </button>
          <button
            type="button"
            onClick={() => onQuickAdd('income')}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-emerald-brand hover:bg-emerald-hover text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Catat Pemasukan
          </button>
        </div>
      </div>

      {/* Automatic Due Date Reminder Banner */}
      {urgentDebts.length > 0 && (
        <div className="bg-amber-tint border border-amber-warn/25 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-warn shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-espresso">
                Pengingat Jatuh Tempo Otomatis ({urgentDebts.length} tagihan perlu perhatian)
              </p>
              <p className="text-xs text-espresso-soft mt-1 leading-relaxed">
                {urgentDebts
                  .slice(0, 2)
                  .map(
                    ({ debt, alert }) =>
                      `${debt.kind === 'payable' ? 'Utang' : 'Piutang'} ${debt.partyName} (${formatRp(
                        Math.max(0, debt.totalAmount - debt.paidAmount)
                      )} — ${alert.label})`
                  )
                  .join(' · ')}
                {urgentDebts.length > 2 ? ` · dan ${urgentDebts.length - 2} lainnya` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('debts')}
            className="min-h-[38px] px-4 py-2 rounded-lg bg-espresso hover:bg-espresso-deep text-cream text-xs font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap self-start sm:self-center"
          >
            Tindak Lanjut
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 4 Primary KPI Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-sand rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-espresso-muted mb-2">
            <span>Pemasukan Hari Ini</span>
            <ArrowDownLeft className="w-4 h-4 text-emerald-brand" />
          </div>
          <p className="font-mono text-2xl font-semibold text-espresso tabular-nums">
            {formatRp(todayIncome)}
          </p>
          <p className="text-xs text-espresso-soft mt-2 font-mono tabular-nums">
            Tunai {formatCompactRp(todayCashIn)} · Non-Tunai {formatCompactRp(todayNonCashIn)}
          </p>
        </div>

        <div className="bg-white border border-sand rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-espresso-muted mb-2">
            <span>Pengeluaran Hari Ini</span>
            <ArrowUpRight className="w-4 h-4 text-crimson-alert" />
          </div>
          <p className="font-mono text-2xl font-semibold text-espresso tabular-nums">
            {formatRp(todayExpense)}
          </p>
          <p className="text-xs text-espresso-soft mt-2 font-mono tabular-nums">
            Selisih hari ini: {formatRp(todayIncome - todayExpense)}
          </p>
        </div>

        <div className="bg-white border border-sand rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-espresso-muted mb-2">
            <span>Laba Bersih {formatMonthID(month)}</span>
            <Wallet className="w-4 h-4 text-emerald-brand" />
          </div>
          <p
            className={`font-mono text-2xl font-semibold tabular-nums ${
              monthNet >= 0 ? 'text-emerald-brand' : 'text-crimson-alert'
            }`}
          >
            {formatRp(monthNet)}
          </p>
          <p className="text-xs text-espresso-soft mt-2 font-mono tabular-nums">
            Masuk {formatCompactRp(monthIncome)} · Keluar {formatCompactRp(monthExpense)}
          </p>
        </div>

        <div className="bg-white border border-sand rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-espresso-muted mb-2">
            <span>Tagihan Aktif</span>
            <AlertCircle className="w-4 h-4 text-amber-warn" />
          </div>
          <p className="font-mono text-2xl font-semibold text-espresso tabular-nums">
            {formatRp(activeReceivable)}
          </p>
          <p className="text-xs text-espresso-soft mt-2 font-mono tabular-nums">
            Piutang masuk · Utang {formatCompactRp(activePayable)}
          </p>
        </div>
      </div>

      {/* Main Chart + Today's Cash Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-sand rounded-xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-semibold text-espresso">
                Grafik Harian {formatMonthID(month)}
              </h2>
              <p className="text-xs text-espresso-muted mt-0.5">
                Perbandingan pemasukan dan pengeluaran per tanggal
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-medium text-emerald-brand hover:underline inline-flex items-center gap-1 self-start sm:self-center cursor-pointer whitespace-nowrap"
            >
              Lihat Laporan & Excel
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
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
                  tickFormatter={(val) => formatCompactRp(Number(val))}
                />
                <Tooltip
                  formatter={(value) => formatRp(Number(value))}
                  labelFormatter={(label) => `Tanggal ${label} ${formatMonthID(month)}`}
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

        {/* Right Summary: Tunai vs Non-Tunai Today + Monthly Target */}
        <div className="bg-white border border-sand rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-6">
          <div>
            <h2 className="text-base font-semibold text-espresso mb-1">
              Rincian Pemasukan Hari Ini
            </h2>
            <p className="text-xs text-espresso-muted mb-5">
              Dipisah otomatis untuk persiapan tutup kas
            </p>

            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between py-2 border-b border-sand">
                <span className="text-espresso-soft">Pemasukan Uang Tunai</span>
                <span className="font-mono font-semibold text-espresso tabular-nums">
                  {formatRp(todayCashIn)}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-sand">
                <span className="text-espresso-soft">Non-Tunai · QRIS</span>
                <span className="font-mono font-medium text-espresso tabular-nums">
                  {formatRp(todayQrisIn)}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-sand">
                <span className="text-espresso-soft">Non-Tunai · Transfer</span>
                <span className="font-mono font-medium text-espresso tabular-nums">
                  {formatRp(todayTransferIn)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="font-semibold text-espresso">Total Non-Tunai</span>
                <span className="font-mono font-semibold text-emerald-brand tabular-nums">
                  {formatRp(todayNonCashIn)}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-5 border-t border-sand space-y-4">
            {settings.monthlyTarget > 0 && (
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-espresso-soft">Target Omzet Bulanan</span>
                  <span className="font-mono font-semibold text-espresso tabular-nums">
                    {targetProgress}%
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-linen overflow-hidden">
                  <div
                    className="h-full bg-emerald-brand rounded-full transition-all"
                    style={{ width: `${targetProgress}%` }}
                  />
                </div>
                <p className="text-[11px] text-espresso-muted font-mono tabular-nums mt-1">
                  {formatRp(monthIncome)} dari {formatRp(settings.monthlyTarget)}
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => onNavigate('closing')}
              className="w-full min-h-[42px] px-4 py-2.5 rounded-lg bg-espresso hover:bg-espresso-deep text-cream text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {todayClosing ? 'Lihat Tutup Kas Hari Ini' : 'Mulai Tutup Kas Hari Ini'}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Recent Transactions Table */}
      <div className="bg-white border border-sand rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-sand">
          <div>
            <h2 className="text-base font-semibold text-espresso">Transaksi Terbaru</h2>
            <p className="text-xs text-espresso-muted mt-0.5">
              Catatan terakhir yang tersinkronisasi ke cloud
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('transactions')}
            className="text-xs font-medium text-emerald-brand hover:underline cursor-pointer whitespace-nowrap"
          >
            Semua Transaksi
          </button>
        </div>

        {recentTx.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-espresso mb-1">
              Belum ada transaksi tercatat
            </p>
            <p className="text-xs text-espresso-muted mb-5 max-w-sm mx-auto">
              Mulai catat pemasukan penjualan Coto Makassar atau belanja bahan hari ini agar grafik dan rekap langsung terisi.
            </p>
            <button
              type="button"
              onClick={() => onQuickAdd('income')}
              className="px-4 py-2.5 rounded-lg bg-emerald-brand hover:bg-emerald-hover text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Catat Transaksi Pertama
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-sand bg-cream/60 text-left text-xs text-espresso-muted">
                  <th className="py-2.5 px-5 font-medium">Tanggal</th>
                  <th className="py-2.5 px-4 font-medium">Kategori & Catatan</th>
                  <th className="py-2.5 px-4 font-medium">Metode</th>
                  <th className="py-2.5 px-5 font-medium text-right">Nominal</th>
                </tr>
              </thead>
              <tbody>
                {recentTx.map((tx) => (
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
                        <p className="text-xs text-espresso-muted truncate max-w-xs">
                          {tx.note}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-espresso-soft whitespace-nowrap">
                      {getPaymentMethodLabel(tx.paymentMethod)} ·{' '}
                      {tx.paymentMethod === 'cash' ? 'Tunai' : 'Non-Tunai'}
                    </td>
                    <td
                      className={`py-3 px-5 text-right font-mono font-medium tabular-nums whitespace-nowrap ${
                        tx.type === 'income' ? 'text-emerald-brand' : 'text-crimson-alert'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '−'} {formatRp(tx.amount)}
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
