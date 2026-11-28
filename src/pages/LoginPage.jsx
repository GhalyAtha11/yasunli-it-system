import React, { useState } from 'react';
import { ShieldCheck, Mail, Lock, LogIn, UserPlus, Loader2 } from 'lucide-react';
import { supabase } from '../config/supabaseClient';

export default function LoginPage() {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setLoading(true);

    try {
      const cleanEmail = email.trim();
      if (isRegister) {
        const { error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
        });
        if (error) throw error;
        setInfoMsg(
          'Akun berhasil dibuat. Silakan cek email untuk verifikasi (jika diaktifkan) atau langsung login.'
        );
        setIsRegister(false);
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) throw error;
      }
    } catch (err) {
      setErrorMsg(err.message || 'Terjadi kesalahan saat autentikasi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#e9eef4] flex items-center justify-center p-4 tabular-figures">
      <div className="w-full max-w-md bg-white border border-slate-300 border-t-4 border-t-teal-600 rounded-xl p-6 sm:p-7 space-y-5">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-200">
          <div className="w-10 h-10 rounded-lg bg-slate-900 text-teal-400 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-teal-700 block">
              YASUNLI // PLANT-3 OPS
            </span>
            <h1 className="text-base font-bold text-slate-900 truncate">
              IT Activity System
            </h1>
            <p className="text-[11px] text-slate-500 truncate">
              PT Yasunli Abadi Utama Plastik / Homebase Plant 3
            </p>
          </div>
        </div>

        <div>
          <h2 className="text-sm font-bold text-slate-900">
            {isRegister ? 'Buat Akun Operator' : 'Masuk ke Sistem'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Akses catatan aktivitas IT, absen shift, lembur, dan catatan vault.
          </p>
        </div>

        {errorMsg && (
          <div className="bg-rose-50 border border-rose-300 text-rose-800 text-xs rounded-lg px-3.5 py-2.5">
            {errorMsg}
          </div>
        )}

        {infoMsg && (
          <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs rounded-lg px-3.5 py-2.5">
            {infoMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="operator@yasunli.co.id"
                className="w-full pl-9 pr-3.5 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full pl-9 pr-3.5 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-teal-700 hover:bg-teal-800 disabled:bg-teal-500 text-white text-xs sm:text-sm font-semibold rounded-lg transition cursor-pointer"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : isRegister ? (
              <UserPlus className="w-4 h-4" />
            ) : (
              <LogIn className="w-4 h-4" />
            )}
            <span>{isRegister ? 'Daftar Akun' : 'Masuk'}</span>
          </button>
        </form>

        <div className="pt-3 border-t border-slate-200 text-center">
          <button
            type="button"
            onClick={() => {
              setIsRegister((prev) => !prev);
              setErrorMsg('');
              setInfoMsg('');
            }}
            className="text-xs font-semibold text-slate-600 hover:text-teal-700 cursor-pointer"
          >
            {isRegister
              ? 'Sudah punya akun? Masuk di sini'
              : 'Belum punya akun? Buat akun baru'}
          </button>
        </div>
      </div>
    </div>
  );
}