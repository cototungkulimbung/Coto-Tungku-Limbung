import { useState } from 'react';
import { Cloud, FileSpreadsheet, Lock, ShieldCheck, UtensilsCrossed } from 'lucide-react';
import { EMBLEM_IMAGE_PATH, HERO_IMAGE_PATH } from '../types';
import { extractFriendlyErrorMessage, loginWithGoogle } from '../lib/firebase';

interface LoginViewProps {
  onSuccess?: () => void;
}

export function LoginView({ onSuccess }: LoginViewProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [heroError, setHeroError] = useState(false);
  const [emblemError, setEmblemError] = useState(false);

  async function handleLogin() {
    setError('');
    setLoading(true);
    try {
      await loginWithGoogle();
      onSuccess?.();
    } catch (err) {
      setError(extractFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-cream flex items-stretch">
      {/* Left Culinary Editorial Panel */}
      <div className="hidden lg:flex lg:w-[54%] relative overflow-hidden bg-espresso-deep">
        {!heroError ? (
          <img
            src={HERO_IMAGE_PATH}
            alt="Semangkuk Coto Makassar hangat khas Warung Coto Tungku Haji Itung"
            referrerPolicy="no-referrer"
            onError={() => setHeroError(true)}
            className="w-full h-full object-cover object-center"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-espresso-deep via-espresso to-emerald-brand/40 flex items-center justify-center">
            <UtensilsCrossed className="w-20 h-20 text-cream/30" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/20" />
        <div className="absolute bottom-0 left-0 right-0 p-12 text-cream">
          <p className="text-sm text-cream/80 tracking-wide mb-3">
            Makassar · Pembukuan Digital Pemilik Warung
          </p>
          <h2 className="font-display text-4xl font-semibold leading-tight max-w-lg text-balance mb-4">
            Arus kas harian rapi, utang piutang terpantau, tutup kas tanpa selisih.
          </h2>
          <p className="text-sm text-cream/80 max-w-md leading-relaxed">
            Seluruh transaksi tunai, QRIS, transfer bank, serta opname kas fisik tersinkronisasi aman ke cloud Google Anda dan dapat diakses dari mana saja.
          </p>
        </div>
      </div>

      {/* Right Login Card Panel */}
      <div className="flex-1 flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-16">
        <div className="w-full max-w-md mx-auto">
          <div className="flex items-center gap-3.5 mb-8">
            <div className="w-12 h-12 rounded-xl overflow-hidden bg-espresso-deep shrink-0 border border-sand flex items-center justify-center">
              {!emblemError ? (
                <img
                  src={EMBLEM_IMAGE_PATH}
                  alt="Logo Warung Coto Tungku Haji Itung"
                  referrerPolicy="no-referrer"
                  onError={() => setEmblemError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <UtensilsCrossed className="w-6 h-6 text-cream" />
              )}
            </div>
            <div>
              <h1 className="font-display text-2xl font-semibold text-espresso leading-tight">
                Warung Coto Tungku
              </h1>
              <p className="text-sm text-espresso-soft">Haji Itung · Buku Kas Pemilik</p>
            </div>
          </div>

          <div className="bg-white border border-sand rounded-xl p-7 sm:p-8">
            <h2 className="text-xl font-semibold text-espresso mb-2">
              Masuk ke Pembukuan Warung
            </h2>
            <p className="text-sm text-espresso-soft leading-relaxed mb-6">
              Gunakan Akun Google pemilik untuk membuka data keuangan, sinkronisasi cloud otomatis, dan cadangan terenkripsi.
            </p>

            {error && (
              <div className="mb-5 p-3.5 rounded-lg bg-crimson-tint border border-crimson-alert/20 text-sm text-crimson-alert">
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handleLogin}
              disabled={loading}
              className="w-full min-h-[46px] px-5 py-3 rounded-lg bg-emerald-brand hover:bg-emerald-hover disabled:opacity-60 text-white font-medium text-sm flex items-center justify-center gap-3 transition-colors cursor-pointer"
            >
              <svg className="w-4.5 h-4.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.18v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                />
              </svg>
              <span>{loading ? 'Menghubungkan ke Google...' : 'Masuk dengan Akun Google'}</span>
            </button>

            <div className="mt-7 pt-6 border-t border-sand space-y-3.5">
              <div className="flex items-start gap-3">
                <Cloud className="w-4 h-4 text-emerald-brand mt-0.5 shrink-0" />
                <p className="text-xs text-espresso-soft leading-relaxed">
                  Sinkronisasi cloud real-time dengan backup harian otomatis untuk seluruh transaksi dan tutup kas.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <Lock className="w-4 h-4 text-emerald-brand mt-0.5 shrink-0" />
                <p className="text-xs text-espresso-soft leading-relaxed">
                  Akses khusus pemilik tunggal. Data dilindungi aturan keamanan akun & opsi cadangan AES-256.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <FileSpreadsheet className="w-4 h-4 text-emerald-brand mt-0.5 shrink-0" />
                <p className="text-xs text-espresso-soft leading-relaxed">
                  Ekspor laporan Excel multi-sheet dan cetak ringkasan tutup kas (tunai & non-tunai) ke PDF.
                </p>
              </div>
            </div>
          </div>

          <p className="mt-6 flex items-center justify-center gap-1.5 text-xs text-espresso-muted">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-brand" />
            <span>Koneksi terenkripsi HTTPS · Akses dari perangkat mana saja</span>
          </p>
        </div>
      </div>
    </div>
  );
}
