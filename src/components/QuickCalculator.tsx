import { useEffect, useState } from 'react';
import { ArrowRight, Calculator, Copy, Delete, RotateCcw, X } from 'lucide-react';
import { formatNumberID, formatRp } from '../lib/format';

interface QuickCalculatorProps {
  open: boolean;
  onClose: () => void;
  onUseAmount: (amount: number) => void;
}

interface CalcHistory {
  expr: string;
  result: number;
}

function evaluateExpression(expr: string): number | null {
  try {
    const sanitized = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
    if (!/^[0-9+\-*/().\s%]+$/.test(sanitized)) return null;
    // Convert percentages like "50000*10%" safely
    const withPercent = sanitized.replace(/(\d+(?:\.\d+)?)%/g, '($1/100)');
    // eslint-disable-next-line no-new-func
    const val = Function(`"use strict"; return (${withPercent});`)();
    if (typeof val !== 'number' || !Number.isFinite(val)) return null;
    return Math.round(val * 100) / 100;
  } catch {
    return null;
  }
}

export function QuickCalculator({ open, onClose, onUseAmount }: QuickCalculatorProps) {
  const [display, setDisplay] = useState('0');
  const [expression, setExpression] = useState('');
  const [history, setHistory] = useState<CalcHistory[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  function appendToken(token: string) {
    setCopied(false);
    const isOp = ['+', '−', '×', '÷'].includes(token);
    if (display === '0' && !isOp && token !== '.') {
      setDisplay(token);
      return;
    }
    if (isOp && ['+', '−', '×', '÷'].includes(display.slice(-1))) {
      setDisplay(display.slice(0, -1) + token);
      return;
    }
    setDisplay((prev) => prev + token);
  }

  function addQuickRupiah(value: number) {
    setCopied(false);
    const evaluated = evaluateExpression(display);
    const base = evaluated !== null ? evaluated : 0;
    const next = base + value;
    setDisplay(String(Math.round(next)));
    setExpression(`${formatNumberID(base)} + ${formatNumberID(value)}`);
  }

  function handleClear() {
    setDisplay('0');
    setExpression('');
    setCopied(false);
  }

  function handleBackspace() {
    setDisplay((prev) => (prev.length <= 1 ? '0' : prev.slice(0, -1)));
  }

  function handleEquals() {
    const res = evaluateExpression(display);
    if (res === null) return;
    setHistory((prev) => [{ expr: display, result: res }, ...prev].slice(0, 5));
    setExpression(`${display} =`);
    setDisplay(String(res));
  }

  const currentResult = evaluateExpression(display) ?? 0;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(String(Math.round(currentResult)));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked silently in iframe
    }
  }

  function handleApply() {
    const amount = Math.round(Math.abs(currentResult));
    if (amount > 0) {
      onUseAmount(amount);
      onClose();
    }
  }

  const keys = [
    ['C', '⌫', '%', '÷'],
    ['7', '8', '9', '×'],
    ['4', '5', '6', '−'],
    ['1', '2', '3', '+'],
    ['000', '0', '.', '='],
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center sm:justify-end sm:items-end p-4 sm:p-6 bg-espresso-deep/35 no-print"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm bg-white border border-sand rounded-xl overflow-hidden shadow-xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Kalkulator Kas Cepat"
      >
        <div className="flex items-center justify-between px-5 py-3.5 bg-espresso-deep text-cream">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-emerald-tint" />
            <h2 className="text-sm font-semibold">Kalkulator Kas Cepat</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup kalkulator"
            className="p-1.5 rounded-lg text-cream/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5">
          {/* Display */}
          <div className="bg-cream border border-sand rounded-lg p-4 mb-4 text-right">
            <div className="text-xs text-espresso-muted font-mono min-h-[16px] truncate">
              {expression || 'Siap menghitung'}
            </div>
            <div className="font-mono text-2xl font-semibold text-espresso tabular-nums break-all mt-1">
              {display}
            </div>
            <div className="text-xs font-mono text-emerald-brand tabular-nums mt-1">
              ≈ {formatRp(currentResult)}
            </div>
          </div>

          {/* Quick Rupiah Adds */}
          <div className="mb-3">
            <p className="text-[11px] font-medium text-espresso-muted mb-1.5">
              Tambah cepat pecahan Rupiah
            </p>
            <div className="grid grid-cols-5 gap-1.5">
              {[5000, 10000, 20000, 50000, 100000].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => addQuickRupiah(val)}
                  className="py-1.5 rounded-md bg-linen hover:bg-sand text-espresso text-[11px] font-mono font-medium transition-colors cursor-pointer tabular-nums"
                >
                  +{val / 1000}rb
                </button>
              ))}
            </div>
          </div>

          {/* Keypad */}
          <div className="grid grid-cols-4 gap-2 mb-4">
            {keys.flat().map((key) => {
              const isEquals = key === '=';
              const isOp = ['÷', '×', '−', '+', '%'].includes(key);
              const isClear = key === 'C' || key === '⌫';
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    if (key === 'C') handleClear();
                    else if (key === '⌫') handleBackspace();
                    else if (key === '=') handleEquals();
                    else appendToken(key);
                  }}
                  className={`min-h-[44px] rounded-lg font-mono text-base font-medium transition-colors cursor-pointer flex items-center justify-center ${
                    isEquals
                      ? 'bg-emerald-brand hover:bg-emerald-hover text-white'
                      : isOp
                      ? 'bg-emerald-tint text-emerald-brand hover:bg-emerald-brand/15'
                      : isClear
                      ? 'bg-linen text-crimson-alert hover:bg-crimson-tint'
                      : 'bg-cream hover:bg-linen text-espresso border border-sand'
                  }`}
                >
                  {key === '⌫' ? <Delete className="w-4 h-4" /> : key}
                </button>
              );
            })}
          </div>

          {/* Actions */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[40px] px-3 py-2 rounded-lg border border-sand bg-white hover:bg-linen text-xs font-medium text-espresso flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Copy className="w-3.5 h-3.5" />
              {copied ? 'Tersalin' : 'Salin Angka'}
            </button>
            <button
              type="button"
              onClick={handleApply}
              disabled={currentResult <= 0}
              className="min-h-[40px] px-3 py-2 rounded-lg bg-espresso hover:bg-espresso-deep disabled:opacity-45 text-white text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              Catat Kas
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Mini History */}
          {history.length > 0 && (
            <div className="mt-4 pt-3 border-t border-sand">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-medium text-espresso-muted">
                  Riwayat hitung
                </span>
                <button
                  type="button"
                  onClick={() => setHistory([])}
                  className="text-[11px] text-espresso-muted hover:text-espresso inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Hapus
                </button>
              </div>
              <div className="space-y-1 max-h-24 overflow-y-auto">
                {history.map((item, idx) => (
                  <button
                    key={`${item.expr}-${idx}`}
                    type="button"
                    onClick={() => setDisplay(String(item.result))}
                    className="w-full flex items-center justify-between text-xs px-2 py-1 rounded hover:bg-cream font-mono text-left cursor-pointer"
                  >
                    <span className="text-espresso-soft truncate mr-2">{item.expr}</span>
                    <span className="text-espresso font-medium tabular-nums shrink-0">
                      {formatNumberID(item.result)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
