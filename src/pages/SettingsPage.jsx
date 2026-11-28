import React, { useEffect, useState } from 'react';
import {
  Save,
  ShieldCheck,
  Wallet,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { upsertUserSettings } from '../services/settingsService';
import { formatRupiah } from '../utils/overtimeCalculator';

export default function SettingsPage({ userId, settings, onSaved }) {
  const [gajiPokok, setGajiPokok] = useState(
    settings?.gaji_pokok !== undefined && settings?.gaji_pokok !== null
      ? String(settings.gaji_pokok)
      : ''
  );
  const [bpjsPercent, setBpjsPercent] = useState(
    settings?.bpjs_percent !== undefined && settings?.bpjs_percent !== null
      ? String(settings.bpjs_percent)
      : '4'
  );
  const [vaultPin, setVaultPin] = useState(settings?.vault_pin || '');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState({ type: '', message: '' });

  useEffect(() => {
    setGajiPokok(
      settings?.gaji_pokok !== undefined && settings?.gaji_pokok !== null
        ? String(settings.gaji_pokok)
        : ''
    );
    setBpjsPercent(
      settings?.bpjs_percent !== undefined && settings?.bpjs_percent !== null
        ? String(settings.bpjs_percent)
        : '4'
    );
    setVaultPin(settings?.vault_pin || '');
  }, [settings]);

  const numericGp = Math.max(0, Number(gajiPokok) || 0);
  const numericBpjs = Math.min(100, Math.max(0, Number(bpjsPercent) || 0));
  const potonganBpjs = Math.round((numericGp * numericBpjs) / 100);
  const upahPerJam = Math.round(numericGp / 173);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus({ type: '', message: '' });
    setSaving(true);

    try {
      const payload = {
        gaji_pokok: numericGp,
        bpjs_percent: numericBpjs,
        vault_pin: String(vaultPin || '').trim(),
      };

      const saved = await upsertUserSettings(userId, payload);
      const nextSettings = saved || payload;

      if (onSaved) {
        onSaved(nextSettings);
      }

      setStatus({
        type: 'success',
        message: 'Pengaturan berhasil disimpan dan diterapkan ke perhitungan gaji & vault.',
      });
    } catch (err) {
      setStatus({
        type: 'error',
        message: err.message || 'Gagal menyimpan pengaturan.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-5">
      <div className="bg-white border border-slate-300 border-t-4 border-t-teal-600 rounded-xl p-5 sm:p-6">
        <div className="pb-4 mb-5 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-900 text-teal-400">
              SYS-CONFIG
            </span>
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              Gaji Pokok, BPJS & Dasar Lembur
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Dipakai otomatis untuk menghitung upah lembur (pembagi 173), potongan BPJS, dan estimasi gaji.
          </p>
        </div>

        {status.message && (
          <div
            className={`mb-5 px-4 py-3 rounded-lg text-xs font-medium border flex items-start gap-2.5 ${
              status.type === 'success'
                ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                : 'bg-rose-50 text-rose-900 border-rose-300'
            }`}
          >
            {status.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
            )}
            <span>{status.message}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
                <Wallet className="w-3.5 h-3.5 text-teal-700" />
                <span>Gaji Pokok (Rupiah / Bulan)</span>
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={gajiPokok}
                onChange={(e) => setGajiPokok(e.target.value)}
                placeholder="Contoh: 5938885"
                className="w-full px-3.5 py-2 text-xs sm:text-sm font-mono font-semibold text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Potongan BPJS (%)
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={bpjsPercent}
                  onChange={(e) => setBpjsPercent(e.target.value)}
                  className="w-full px-3.5 py-2 pr-8 text-xs sm:text-sm font-mono font-semibold text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
                <span className="text-xs font-mono font-semibold text-slate-400 absolute right-3 top-1/2 -translate-y-1/2">
                  %
                </span>
              </div>
            </div>
          </div>

          {/* Preview Hitungan */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3.5">
            <div>
              <span className="text-[11px] font-medium text-slate-500 block">Gaji Pokok</span>
              <strong className="text-sm font-mono font-bold text-slate-900 mt-0.5 block">
                {formatRupiah(numericGp)}
              </strong>
            </div>

            <div>
              <span className="text-[11px] font-medium text-slate-500 block">
                Potongan BPJS (<span className="font-mono">{numericBpjs}%</span>)
              </span>
              <strong className="text-sm font-mono font-bold text-rose-700 mt-0.5 block">
                - {formatRupiah(potonganBpjs)}
              </strong>
            </div>

            <div>
              <span className="text-[11px] font-medium text-slate-500 block">
                Upah / Jam (<span className="font-mono">÷ 173</span>)
              </span>
              <strong className="text-sm font-mono font-bold text-teal-800 mt-0.5 block">
                {formatRupiah(upahPerJam)}
              </strong>
            </div>
          </div>

          {/* PIN Vault */}
          <div className="pt-2 border-t border-slate-200 space-y-2">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <KeyRound className="w-3.5 h-3.5 text-amber-600" />
              <span>PIN Keamanan Menu Catatan (Opsional)</span>
            </label>
            <input
              type="password"
              value={vaultPin}
              onChange={(e) => setVaultPin(e.target.value)}
              placeholder="Kosongkan jika tidak ingin mengunci menu Catatan"
              className="w-full px-3.5 py-2 text-xs sm:text-sm font-mono tracking-widest border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
            <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-teal-700 shrink-0" />
              <span>Jika diisi, membuka menu Catatan akan meminta PIN ini terlebih dahulu.</span>
            </p>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-teal-700 hover:bg-teal-800 disabled:bg-teal-500 text-white text-xs font-semibold rounded-lg transition cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>Simpan Pengaturan</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}