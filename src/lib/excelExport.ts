import * as XLSX from 'xlsx';
import type {
  CashClosingRecord,
  DebtRecord,
  StoreSettings,
  TransactionRecord,
} from '../types';
import { formatMonthID, getDebtDueAlert, getPaymentMethodLabel } from './format';

export function exportMonthlyExcelReport(params: {
  month: string;
  settings: StoreSettings;
  transactions: TransactionRecord[];
  debts: DebtRecord[];
  cashClosings: CashClosingRecord[];
}): void {
  const { month, settings, transactions, debts, cashClosings } = params;
  const monthTx = transactions
    .filter((tx) => tx.date.startsWith(month))
    .sort((a, b) => a.date.localeCompare(b.date));

  const monthClosings = cashClosings
    .filter((c) => c.date.startsWith(month))
    .sort((a, b) => a.date.localeCompare(b.date));

  const incomeCash = monthTx
    .filter((t) => t.type === 'income' && t.paymentMethod === 'cash')
    .reduce((sum, t) => sum + t.amount, 0);
  const incomeQris = monthTx
    .filter((t) => t.type === 'income' && t.paymentMethod === 'qris')
    .reduce((sum, t) => sum + t.amount, 0);
  const incomeTransfer = monthTx
    .filter((t) => t.type === 'income' && t.paymentMethod === 'transfer')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalIncome = incomeCash + incomeQris + incomeTransfer;

  const expenseCash = monthTx
    .filter((t) => t.type === 'expense' && t.paymentMethod === 'cash')
    .reduce((sum, t) => sum + t.amount, 0);
  const expenseNonCash = monthTx
    .filter((t) => t.type === 'expense' && t.paymentMethod !== 'cash')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalExpense = expenseCash + expenseNonCash;

  const activePayable = debts
    .filter((d) => d.kind === 'payable' && d.status !== 'paid')
    .reduce((sum, d) => sum + Math.max(0, d.totalAmount - d.paidAmount), 0);
  const activeReceivable = debts
    .filter((d) => d.kind === 'receivable' && d.status !== 'paid')
    .reduce((sum, d) => sum + Math.max(0, d.totalAmount - d.paidAmount), 0);

  const wb = XLSX.utils.book_new();

  // Sheet 1: Ringkasan Bulanan
  const summaryRows = [
    ['LAPORAN KEUANGAN BULANAN'],
    ['Nama Warung', settings.storeName],
    ['Alamat', settings.storeAddress || '-'],
    ['Periode', formatMonthID(month)],
    [''],
    ['RINGKASAN PEMASUKAN', 'Nominal (Rp)'],
    ['Pemasukan Uang Tunai', incomeCash],
    ['Pemasukan Non-Tunai (QRIS)', incomeQris],
    ['Pemasukan Non-Tunai (Transfer)', incomeTransfer],
    ['Total Pemasukan Non-Tunai', incomeQris + incomeTransfer],
    ['TOTAL PEMASUKAN BULANAN', totalIncome],
    [''],
    ['RINGKASAN PENGELUARAN', 'Nominal (Rp)'],
    ['Pengeluaran Tunai', expenseCash],
    ['Pengeluaran Non-Tunai', expenseNonCash],
    ['TOTAL PENGELUARAN BULANAN', totalExpense],
    [''],
    ['HASIL BERSIH & TAGIHAN AKTIF', 'Nominal (Rp)'],
    ['Laba / Arus Kas Bersih', totalIncome - totalExpense],
    ['Total Sisa Utang Pemasok', activePayable],
    ['Total Sisa Piutang Pelanggan', activeReceivable],
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 34 }, { wch: 22 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan Bulanan');

  // Sheet 2: Transaksi Harian
  const txRows = monthTx.map((t, idx) => ({
    No: idx + 1,
    Tanggal: t.date,
    Jenis: t.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
    Kategori: t.category,
    Metode: getPaymentMethodLabel(t.paymentMethod),
    TipePembayaran: t.paymentMethod === 'cash' ? 'Tunai' : 'Non-Tunai',
    Nominal: t.amount,
    Catatan: t.note,
  }));
  const wsTx = XLSX.utils.json_to_sheet(
    txRows.length
      ? txRows
      : [
          {
            No: '',
            Tanggal: '',
            Jenis: 'Belum ada transaksi pada bulan ini',
            Kategori: '',
            Metode: '',
            TipePembayaran: '',
            Nominal: 0,
            Catatan: '',
          },
        ]
  );
  wsTx['!cols'] = [
    { wch: 6 },
    { wch: 13 },
    { wch: 13 },
    { wch: 28 },
    { wch: 15 },
    { wch: 15 },
    { wch: 16 },
    { wch: 34 },
  ];
  XLSX.utils.book_append_sheet(wb, wsTx, 'Buku Kas Harian');

  // Sheet 3: Utang & Piutang
  const debtRows = debts.map((d, idx) => ({
    No: idx + 1,
    Jenis: d.kind === 'payable' ? 'Utang Pemasok' : 'Piutang Pelanggan',
    NamaPihak: d.partyName,
    Kontak: d.phone || '-',
    Keterangan: d.description,
    Total: d.totalAmount,
    SudahDibayar: d.paidAmount,
    Sisa: Math.max(0, d.totalAmount - d.paidAmount),
    JatuhTempo: d.dueDate,
    Status:
      d.status === 'paid'
        ? 'Lunas'
        : d.status === 'partial'
        ? 'Sebagian'
        : 'Belum Lunas',
    Pengingat: getDebtDueAlert(d).label,
  }));
  const wsDebt = XLSX.utils.json_to_sheet(
    debtRows.length
      ? debtRows
      : [
          {
            No: '',
            Jenis: 'Belum ada catatan utang/piutang',
            NamaPihak: '',
            Kontak: '',
            Keterangan: '',
            Total: 0,
            SudahDibayar: 0,
            Sisa: 0,
            JatuhTempo: '',
            Status: '',
            Pengingat: '',
          },
        ]
  );
  wsDebt['!cols'] = [
    { wch: 6 },
    { wch: 18 },
    { wch: 24 },
    { wch: 16 },
    { wch: 28 },
    { wch: 15 },
    { wch: 15 },
    { wch: 15 },
    { wch: 13 },
    { wch: 13 },
    { wch: 20 },
  ];
  XLSX.utils.book_append_sheet(wb, wsDebt, 'Utang & Piutang');

  // Sheet 4: Tutup Kas Harian (Tunai vs Non-Tunai)
  const closingRows = monthClosings.map((c, idx) => ({
    No: idx + 1,
    Tanggal: c.date,
    ModalAwal: c.openingCash,
    PemasukanTunai: c.systemCashIn,
    PemasukanQRIS: c.systemQrisIn,
    PemasukanTransfer: c.systemTransferIn,
    TotalPemasukanNonTunai: c.systemNonCashIn,
    TotalOmzetHarian: c.totalRevenue,
    PengeluaranTunai: c.systemCashOut,
    PengeluaranNonTunai: c.systemNonCashOut,
    KasTunaiSeharusnya: c.expectedCash,
    KasFisikLaci: c.physicalCash,
    SelisihTunai: c.cashVariance,
    MutasiNonTunaiAktual: c.verifiedNonCashIn,
    SelisihNonTunai: c.nonCashVariance,
    Catatan: c.note,
  }));
  const wsClosing = XLSX.utils.json_to_sheet(
    closingRows.length
      ? closingRows
      : [
          {
            No: '',
            Tanggal: 'Belum ada tutup kas bulan ini',
            ModalAwal: 0,
            PemasukanTunai: 0,
            PemasukanQRIS: 0,
            PemasukanTransfer: 0,
            TotalPemasukanNonTunai: 0,
            TotalOmzetHarian: 0,
            PengeluaranTunai: 0,
            PengeluaranNonTunai: 0,
            KasTunaiSeharusnya: 0,
            KasFisikLaci: 0,
            SelisihTunai: 0,
            MutasiNonTunaiAktual: 0,
            SelisihNonTunai: 0,
            Catatan: '',
          },
        ]
  );
  wsClosing['!cols'] = [
    { wch: 6 },
    { wch: 13 },
    { wch: 15 },
    { wch: 16 },
    { wch: 15 },
    { wch: 18 },
    { wch: 22 },
    { wch: 18 },
    { wch: 16 },
    { wch: 18 },
    { wch: 19 },
    { wch: 15 },
    { wch: 15 },
    { wch: 20 },
    { wch: 15 },
    { wch: 30 },
  ];
  XLSX.utils.book_append_sheet(wb, wsClosing, 'Tutup Kas Harian');

  const safeName = settings.storeName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  XLSX.writeFile(wb, `laporan-${safeName || 'warung'}-${month}.xlsx`);
}
