import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    let displayMsg = 'Terjadi gangguan pada tampilan aplikasi.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed?.error?.includes('Missing or insufficient permissions')) {
        displayMsg = 'Akses data cloud ditolak. Pastikan Anda masuk menggunakan akun Google yang terverifikasi.';
      } else if (parsed?.error?.includes('Quota exceeded')) {
        displayMsg = 'Kuota harian database cloud sedang penuh. Silakan coba kembali besok.';
      }
    } catch {
      if (error.message && error.message.length < 180) {
        displayMsg = error.message;
      }
    }
    return { hasError: true, message: displayMsg };
  }

  componentDidCatch(error: Error) {
    console.error('App ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-cream flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-sand rounded-xl p-8 text-center">
            <div className="w-12 h-12 rounded-xl bg-crimson-tint text-crimson-alert flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="font-display text-2xl font-semibold text-espresso mb-2">
              Ada Kendala Memuat Data
            </h1>
            <p className="text-sm text-espresso-soft leading-relaxed mb-6">
              {this.state.message}
            </p>
            <button
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-brand text-white text-sm font-medium hover:bg-emerald-hover transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Muat Ulang Aplikasi
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
