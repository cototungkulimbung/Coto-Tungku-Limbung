import { useRef, useState } from 'react';
import {
  Cloud,
  Download,
  Lock,
  LogOut,
  Save,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  STORE_FIELD_LIMITS,
  type BackupPayload,
  type BackupSnapshotRecord,
  type CashClosingRecord,
  type DebtRecord,
  type StoreSettings,
  type TransactionRecord,
} from '../types';
import {
  decryptBackupEnvelope,
  encryptBackupPayload,
  type EncryptedBackupEnvelope,
} from '../lib/encryption';
import {
  formatRp,
  formatTimestampID,
  parseNumericInput,
  todayISO,
} from '../lib/format';

interface BackupSettingsViewProps {
  user: User;
  settings: StoreSettings;
  transactions: TransactionRecord[];
  debts: DebtRecord[];
  cashClosings: CashClosingRecord[];
  backups: BackupSnapshotRecord[];
  onSaveSettings: (updates: {
    storeName: string;
    storeAddress: string;
    storePhone: string;
    monthlyTarget: number;
    defaultOpeningCash: number;
  }) => Promise<void>;
  onCreateSnapshot: (trigger: 'auto' | 'manual') => Promise<void>;
  onRestoreBackup: (payload: BackupPayload) => Promise<number>;
  onSignOut: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function BackupSettingsView({
  user,
  settings,
  transactions,
  debts,
  cashClosings,
  backups,
  onSaveSettings,
  onCreateSnapshot,
  onRestoreBackup,
  onSignOut,
  onNotify,
}: BackupSettingsViewProps) {
  const [storeName, setStoreName] = useState(settings.storeName);
  const [storeAddress, setStoreAddress] = useState(settings.storeAddress);
  const [storePhone, setStorePhone] = useState(settings.storePhone);
  const [monthlyTargetRaw, setMonthlyTargetRaw] = useState(
    String(settings.monthlyTarget || 0)
  );
  const [openingCashRaw, setOpeningCashRaw] = useState(
    String(settings.defaultOpeningCash || 0)
  );
  const [savingSettings, setSavingSettings] = useState(false);

  const [backupPassword, setBackupPassword] = useState('');
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupError, setBackupError] = useState('');

  const [restorePassword, setRestorePassword] = useState('');
  const [restoreFile, setRestoreFile] = useState<File | null>(null);
  const [restoreBusy, setRestoreBusy] = useState(false);
  const [restoreError, setRestoreError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!storeName.trim()) return;
    setSavingSettings(true);
    try {
      await onSaveSettings({
        storeName: storeName.trim().slice(0, STORE_FIELD_LIMITS.storeName),
        storeAddress: storeAddress.trim().slice(0, STORE_FIELD_LIMITS.storeAddress),
        storePhone: storePhone.trim().slice(0, STORE_FIELD_LIMITS.storePhone),
        monthlyTarget: parseNumericInput(monthlyTargetRaw),
        defaultOpeningCash: parseNumericInput(openingCashRaw),
      });
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleCloudSnapshot() {
    setBackupBusy(true);
    setBackupError('');
    try {
      await onCreateSnapshot('manual');
    } catch {
      setBackupError('Gagal membuat snapshot backup cloud.');
    } finally {
      setBackupBusy(false);
    }
  }

  async function handleDownloadEncryptedBackup(e: React.FormEvent) {
    e.preventDefault();
    setBackupError('');
    if (backupPassword.length < 6) {
      setBackupError('Kata sandi enkripsi minimal 6 karakter.');
      return;
    }

    setBackupBusy(true);
    try {
      const payload: BackupPayload = {
        version: 1,
        app: 'Warung Coto Tungku Haji Itung',
        exportedAt: new Date().toISOString(),
        settings: {
          storeName: settings.storeName,
          storeAddress: settings.storeAddress,
          storePhone: settings.storePhone,
          monthlyTarget: settings.monthlyTarget,
          defaultOpeningCash: settings.defaultOpeningCash,
          lastAutoBackupDate: settings.lastAutoBackupDate,
        },
        transactions: transactions.map(({ ownerId: _o, createdAt: _c, updatedAt: _u, ...rest }) => rest),
        debts: debts.map(({ ownerId: _o, createdAt: _c, updatedAt: _u, ...rest }) => rest),
        cashClosings: cashClosings.map(({ ownerId: _o, createdAt: _c, updatedAt: _u, ...rest }) => rest),
      };

      const envelope = await encryptBackupPayload(payload, backupPassword);
      const blob = new Blob([JSON.stringify(envelope, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `backup-terenkripsi-coto-haji-itung-${todayISO()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setBackupPassword('');
      onNotify('File cadangan terenkripsi AES-256 berhasil diunduh.');
    } catch {
      setBackupError('Gagal mengenkripsi file cadangan.');
    } finally {
      setBackupBusy(false);
    }
  }

  async function handleRestoreEncrypted(e: React.FormEvent) {
    e.preventDefault();
    setRestoreError('');
    if (!restoreFile) {
      setRestoreError('Pilih file backup JSON terenkripsi terlebih dahulu.');
      return;
    }
    if (!restorePassword) {
      setRestoreError('Masukkan kata sandi file backup.');
      return;
    }

    setRestoreBusy(true);
    try {
      const rawText = await restoreFile.text();
      const parsed = JSON.parse(rawText) as EncryptedBackupEnvelope;
      if (parsed.format !== 'coto-haji-itung-encrypted-backup') {
        throw new Error('Format file bukan backup terenkripsi aplikasi ini.');
      }
      const decrypted = await decryptBackupEnvelope(parsed, restorePassword);
      const restoredCount = await onRestoreBackup(decrypted);
      setRestorePassword('');
      setRestoreFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      onNotify(`Pemulihan berhasil: ${restoredCount} catatan dipulihkan ke cloud.`);
    } catch {
      setRestoreError('Kata sandi salah atau file cadangan rusak.');
    } finally {
      setRestoreBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-espresso-muted mb-1">
          Sinkronisasi Cloud & Enkripsi Data
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-espresso">
          Keamanan, Akun & Backup
        </h1>
      </div>

      {/* Owner Account & Cloud Security Summary */}
      <div className="bg-white border border-sand rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-emerald-tint text-emerald-brand flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-semibold text-espresso">
              {user.displayName || 'Pemilik Warung'}
            </p>
            <p className="text-xs text-espresso-soft">{user.email}</p>
            <p className="text-[11px] text-emerald-brand mt-0.5">
              Akun terverifikasi · Data cloud terisolasi khusus pemilik
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="min-h-[40px] px-4 py-2 rounded-lg border border-sand hover:bg-crimson-tint hover:text-crimson-alert text-xs font-medium text-espresso-soft inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-center whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          Keluar Akun
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Store Settings */}
        <form
          onSubmit={handleSaveSettings}
          className="bg-white border border-sand rounded-xl p-5 sm:p-6 space-y-4"
        >
          <div>
            <h2 className="text-base font-semibold text-espresso">
              Profil & Kop Struk Warung
            </h2>
            <p className="text-xs text-espresso-muted mt-0.5">
              Ditampilkan pada laporan Excel dan hasil cetak PDF
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-espresso-soft mb-1.5">
              Nama Warung
            </label>
            <input
              type="text"
              required
              maxLength={STORE_FIELD_LIMITS.storeName}
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-sand bg-cream/40 text-sm text-espresso"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-espresso-soft mb-1.5">
              Alamat Warung
            </label>
            <input
              type="text"
              maxLength={STORE_FIELD_LIMITS.storeAddress}
              placeholder="Contoh: Jl. AP Pettarani No. 12, Makassar"
              value={storeAddress}
              onChange={(e) => setStoreAddress(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-sand bg-cream/40 text-sm text-espresso"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-espresso-soft mb-1.5">
              Nomor Telepon / WA Warung
            </label>
            <input
              type="text"
              maxLength={STORE_FIELD_LIMITS.storePhone}
              placeholder="08xxxxxxxxxx"
              value={storePhone}
              onChange={(e) => setStorePhone(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-sand bg-cream/40 text-sm font-mono text-espresso"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-espresso-soft mb-1.5">
                Target Omzet Bulanan (Rp)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={
                  monthlyTargetRaw
                    ? parseNumericInput(monthlyTargetRaw).toLocaleString('id-ID')
                    : ''
                }
                onChange={(e) =>
                  setMonthlyTargetRaw(e.target.value.replace(/[^0-9]/g, ''))
                }
                className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-sand bg-cream/40 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-espresso-soft mb-1.5">
                Modal Awal Default Laci (Rp)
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
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="min-h-[42px] px-5 py-2.5 rounded-lg bg-emerald-brand hover:bg-emerald-hover disabled:opacity-60 text-white text-xs font-medium inline-flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {savingSettings ? 'Menyimpan...' : 'Simpan Pengaturan'}
          </button>
        </form>

        {/* Cloud Automatic Snapshot + Encrypted Local Backup */}
        <div className="space-y-6">
          <div className="bg-white border border-sand rounded-xl p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-espresso">
                  Backup Cloud Otomatis
                </h2>
                <p className="text-xs text-espresso-muted mt-0.5">
                  Tersinkronisasi otomatis ke Cloud Firestore setiap hari
                </p>
              </div>
              <Cloud className="w-5 h-5 text-emerald-brand shrink-0" />
            </div>

            <div className="bg-cream rounded-lg border border-sand p-3.5 text-xs space-y-1">
              <p className="text-espresso-soft">
                Backup otomatis terakhir:{' '}
                <strong className="font-mono text-espresso">
                  {settings.lastAutoBackupDate || 'Hari ini'}
                </strong>
              </p>
              <p className="text-espresso-soft font-mono tabular-nums">
                {transactions.length} transaksi · {debts.length} utang/piutang ·{' '}
                {cashClosings.length} tutup kas
              </p>
            </div>

            <button
              type="button"
              onClick={handleCloudSnapshot}
              disabled={backupBusy}
              className="w-full min-h-[40px] px-4 py-2 rounded-lg bg-espresso hover:bg-espresso-deep disabled:opacity-60 text-cream text-xs font-medium cursor-pointer"
            >
              Buat Snapshot Backup Sekarang
            </button>
          </div>

          <form
            onSubmit={handleDownloadEncryptedBackup}
            className="bg-white border border-sand rounded-xl p-5 sm:p-6 space-y-3.5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-espresso">
                  Unduh Cadangan Terenkripsi (AES-256)
                </h2>
                <p className="text-xs text-espresso-muted mt-0.5">
                  File cadangan dikunci dengan kata sandi pribadi sebelum diunduh
                </p>
              </div>
              <Lock className="w-5 h-5 text-emerald-brand shrink-0" />
            </div>

            <input
              type="password"
              placeholder="Buat kata sandi cadangan (min. 6 karakter)"
              value={backupPassword}
              onChange={(e) => setBackupPassword(e.target.value)}
              className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-sand bg-cream/40 text-xs text-espresso"
            />
            {backupError && (
              <p className="text-xs text-crimson-alert font-medium">{backupError}</p>
            )}
            <button
              type="submit"
              disabled={backupBusy}
              className="w-full min-h-[40px] px-4 py-2 rounded-lg border border-emerald-brand text-emerald-brand hover:bg-emerald-tint text-xs font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh Backup JSON Terenkripsi
            </button>
          </form>

          <form
            onSubmit={handleRestoreEncrypted}
            className="bg-white border border-sand rounded-xl p-5 sm:p-6 space-y-3.5"
          >
            <h2 className="text-base font-semibold text-espresso">
              Pulihkan dari File Terenkripsi
            </h2>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={(e) => setRestoreFile(e.target.files?.[0] || null)}
              className="w-full text-xs text-espresso-soft file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-sand file:bg-cream file:text-xs file:font-medium file:text-espresso hover:file:bg-linen cursor-pointer"
            />
            <input
              type="password"
              placeholder="Kata sandi file cadangan"
              value={restorePassword}
              onChange={(e) => setRestorePassword(e.target.value)}
              className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-sand bg-cream/40 text-xs text-espresso"
            />
            {restoreError && (
              <p className="text-xs text-crimson-alert font-medium">{restoreError}</p>
            )}
            <button
              type="submit"
              disabled={restoreBusy}
              className="w-full min-h-[40px] px-4 py-2 rounded-lg border border-sand hover:bg-linen text-espresso text-xs font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              {restoreBusy ? 'Memulihkan...' : 'Pulihkan Data ke Cloud'}
            </button>
          </form>
        </div>
      </div>

      {/* Snapshot Log Table */}
      <div className="bg-white border border-sand rounded-xl overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-sand">
          <h2 className="text-base font-semibold text-espresso">
            Riwayat Snapshot Integritas Cloud
          </h2>
        </div>
        {backups.length === 0 ? (
          <div className="py-8 px-6 text-center text-xs text-espresso-muted">
            Belum ada log snapshot tersimpan. Snapshot otomatis dibuat saat aktivitas pertama setiap hari.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-sand bg-cream/60 text-left text-xs text-espresso-muted">
                  <th className="py-2.5 px-5 font-medium">Waktu</th>
                  <th className="py-2.5 px-4 font-medium">Jenis</th>
                  <th className="py-2.5 px-4 font-medium">Jumlah Data</th>
                  <th className="py-2.5 px-4 font-medium text-right">Total Masuk</th>
                  <th className="py-2.5 px-5 font-medium text-right">Checksum SHA-256</th>
                </tr>
              </thead>
              <tbody>
                {backups.map((b) => (
                  <tr
                    key={b.id}
                    className="border-b border-sand last:border-b-0 hover:bg-cream/40"
                  >
                    <td className="py-3 px-5 text-xs text-espresso whitespace-nowrap">
                      {formatTimestampID(b.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-xs text-espresso-soft whitespace-nowrap">
                      {b.trigger === 'auto' ? 'Otomatis' : 'Manual'}
                    </td>
                    <td className="py-3 px-4 text-xs text-espresso-soft font-mono whitespace-nowrap">
                      {b.summaryCounts.transactions} tx · {b.summaryCounts.debts} ut/pi ·{' '}
                      {b.summaryCounts.cashClosings} opname
                    </td>
                    <td className="py-3 px-4 text-right text-xs font-mono tabular-nums text-emerald-brand whitespace-nowrap">
                      {formatRp(b.totals.income)}
                    </td>
                    <td className="py-3 px-5 text-right text-xs font-mono text-espresso-muted whitespace-nowrap">
                      {b.checksum.slice(0, 12)}…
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
