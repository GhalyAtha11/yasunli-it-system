import React, { useEffect, useMemo, useState, useCallback } from 'react';
import {
  ClipboardList,
  Clock,
  Wallet,
  KeyRound,
  ArrowUpRight,
  RefreshCw,
  CalendarCheck,
  ShieldCheck,
  ShieldAlert,
} from 'lucide-react';
import { fetchActivities } from '../services/activityService';
import { fetchAttendance } from '../services/attendanceService';
import { fetchNotes } from '../services/notesService';
import {
  calculateOvertimeEntry,
  formatRupiah,
  getPayPeriodInfo,
} from '../utils/overtimeCalculator';
import { formatDateID, getTodayDateString } from '../utils/dateHelper';

function getPayoutDateString(dateStr) {
  if (!dateStr) return '';
  const parts = String(dateStr).split('-');
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]) || 1;

  if (!year || !month) return dateStr;

  if (day <= 15) {
    return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-20`;
  }

  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  return `${String(nextYear).padStart(4, '0')}-${String(nextMonth).padStart(2, '0')}-05`;
}

export default function DashboardPage({
  userId,
  gajiPokok = 0,
  bpjsPercent = 4,
  vaultPin = '',
  refreshSignal = 0,
  onNavigateTab,
}) {
  const todayStr = getTodayDateString();
  const currentMonthPrefix = todayStr.slice(0, 7);

  const [activities, setActivities] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [notesCount, setNotesCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const loadDashboardData = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setErrorMsg('');

    try {
      const [actData, attData, notesData] = await Promise.all([
        fetchActivities(userId).catch(() => []),
        fetchAttendance(userId).catch(() => []),
        fetchNotes(userId).catch(() => []),
      ]);

      setActivities(Array.isArray(actData) ? actData : []);
      setAttendance(Array.isArray(attData) ? attData : []);
      setNotesCount(Array.isArray(notesData) ? notesData.length : 0);
    } catch (err) {
      setErrorMsg(err.message || 'Gagal memuat data ringkasan dashboard.');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData, refreshSignal]);

  const monthActivities = useMemo(() => {
    return activities.filter((item) =>
      String(item.tanggal || item.created_at || '').startsWith(currentMonthPrefix)
    );
  }, [activities, currentMonthPrefix]);

  const monthAttendance = useMemo(() => {
    return attendance.filter((item) =>
      String(item.tanggal || '').startsWith(currentMonthPrefix)
    );
  }, [attendance, currentMonthPrefix]);

  const attendanceSummary = useMemo(() => {
    const masuk = monthAttendance.filter((r) => r.kehadiran === 'Masuk').length;
    const tidakMasuk = monthAttendance.filter((r) => r.kehadiran !== 'Masuk').length;
    const jamLembur = monthAttendance.reduce(
      (sum, r) => sum + (r.kehadiran === 'Masuk' ? Number(r.lembur_jam) || 0 : 0),
      0
    );
    return { masuk, tidakMasuk, jamLembur: Number(jamLembur.toFixed(2)) };
  }, [monthAttendance]);

  const payrollSummary = useMemo(() => {
    const gp = Math.max(0, Number(gajiPokok) || 0);
    const bpjsRate = Math.min(100, Math.max(0, Number(bpjsPercent) || 0));
    const potonganBpjs = Math.round((gp * bpjsRate) / 100);
    const gapokBersih = Math.max(0, gp - potonganBpjs);

    const overtimeRows = attendance
      .filter((item) => item.kehadiran === 'Masuk' && (Number(item.lembur_jam) || 0) > 0)
      .map((item) => {
        const calc = calculateOvertimeEntry(item, gp);
        const periodInfo = getPayPeriodInfo(item.tanggal);
        const tanggalCair = getPayoutDateString(item.tanggal);
        return {
          ...item,
          ...calc,
          periodCode: periodInfo.code,
          tanggal_cair: tanggalCair,
        };
      });

    const cairBulanIni = overtimeRows.filter((r) =>
      String(r.tanggal_cair || '').startsWith(currentMonthPrefix)
    );

    const nominalLemburBulanIni = Math.round(
      cairBulanIni.reduce((s, r) => s + r.upahLembur, 0)
    );

    const cairTgl20 = Math.round(
      cairBulanIni
        .filter((r) => r.periodCode === 'p1')
        .reduce((s, r) => s + r.upahLembur, 0)
    );

    const cairTgl5 = Math.round(
      cairBulanIni
        .filter((r) => r.periodCode === 'p2')
        .reduce((s, r) => s + r.upahLembur, 0)
    );

    const estimasiBersih = Math.max(0, gapokBersih + nominalLemburBulanIni);

    return {
      gapokBersih,
      potonganBpjs,
      nominalLemburBulanIni,
      cairTgl20,
      cairTgl5,
      estimasiBersih,
    };
  }, [attendance, gajiPokok, bpjsPercent, currentMonthPrefix]);

  const recentActivities = useMemo(() => activities.slice(0, 5), [activities]);
  const recentAttendance = useMemo(() => attendance.slice(0, 5), [attendance]);

  const hasVaultPin = Boolean(String(vaultPin || '').trim());

  return (
    <div className="space-y-5">
      {/* Header Panel Ringkasan */}
      <div className="bg-white border border-slate-300 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-teal-700 text-white">
              LIVE OVERVIEW
            </span>
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              Ringkasan Operasional IT Support / Plant 3
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Tanggal: <strong className="font-mono text-slate-800">{formatDateID(todayStr)}</strong>
            <span className="mx-1.5 text-slate-300">/</span>
            Siklus aktif: <strong className="font-mono text-slate-800">{currentMonthPrefix}</strong>
          </p>
        </div>

        <button
          type="button"
          onClick={loadDashboardData}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 border border-slate-300 rounded-lg transition cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Muat Ulang</span>
        </button>
      </div>

      {errorMsg && (
        <div className="bg-rose-50 border border-rose-300 text-rose-800 text-xs rounded-xl px-4 py-3">
          {errorMsg}
        </div>
      )}

      {/* 4 Kartu Metrik Utama */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-300 border-t-4 border-t-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              <span>Aktivitas Bulan Ini</span>
              <ClipboardList className="w-4 h-4 text-slate-700" />
            </div>
            <p className="text-2xl font-mono font-bold text-slate-900">
              {loading ? '...' : monthActivities.length}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              Total log tersimpan: <span className="font-mono">{activities.length}</span>
            </p>
          </div>
          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('activity')}
              className="inline-flex items-center justify-between text-xs font-semibold text-slate-700 hover:text-teal-700 pt-2 border-t border-slate-200 cursor-pointer"
            >
              <span>Buka Aktivitas</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="bg-white border border-slate-300 border-t-4 border-t-teal-600 rounded-xl p-4 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              <span>Kehadiran & Lembur</span>
              <Clock className="w-4 h-4 text-teal-700" />
            </div>
            <p className="text-2xl font-mono font-bold text-slate-900">
              {loading ? '...' : `${attendanceSummary.masuk} Hari`}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              Absen lain: <span className="font-mono">{attendanceSummary.tidakMasuk}</span> hr / Lembur: <span className="font-mono">{attendanceSummary.jamLembur}</span> jam
            </p>
          </div>
          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('attendance')}
              className="inline-flex items-center justify-between text-xs font-semibold text-teal-700 hover:text-teal-900 pt-2 border-t border-slate-200 cursor-pointer"
            >
              <span>Buka Absen</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="bg-white border border-slate-300 border-t-4 border-t-emerald-600 rounded-xl p-4 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              <span>Est. Total Bersih</span>
              <Wallet className="w-4 h-4 text-emerald-700" />
            </div>
            <p className="text-xl font-mono font-bold text-emerald-700">
              {loading ? '...' : formatRupiah(payrollSummary.estimasiBersih)}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              Bersih {formatRupiah(payrollSummary.gapokBersih)} + Lembur {formatRupiah(payrollSummary.nominalLemburBulanIni)}
            </p>
          </div>
          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('payroll')}
              className="inline-flex items-center justify-between text-xs font-semibold text-emerald-700 hover:text-emerald-900 pt-2 border-t border-slate-200 cursor-pointer"
            >
              <span>Buka Lembur & Gaji</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="bg-white border border-slate-300 border-t-4 border-t-amber-500 rounded-xl p-4 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              <span>Catatan & Vault</span>
              <KeyRound className="w-4 h-4 text-amber-600" />
            </div>
            <p className="text-2xl font-mono font-bold text-slate-900">
              {loading ? '...' : notesCount}
            </p>
            <p className="text-[11px] text-slate-500 mt-1 inline-flex items-center gap-1">
              {hasVaultPin ? (
                <>
                  <ShieldCheck className="w-3.5 h-3.5 text-teal-700" />
                  <span>PIN Vault aktif</span>
                </>
              ) : (
                <>
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                  <span>Tanpa PIN Vault</span>
                </>
              )}
            </p>
          </div>
          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('notes')}
              className="inline-flex items-center justify-between text-xs font-semibold text-amber-700 hover:text-amber-900 pt-2 border-t border-slate-200 cursor-pointer"
            >
              <span>Buka Catatan</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Ringkasan Siklus Pencairan Lembur */}
      <div className="bg-white border border-slate-300 rounded-xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
          <div className="flex items-center gap-2">
            <CalendarCheck className="w-4 h-4 text-teal-700" />
            <h3 className="text-xs sm:text-sm font-bold text-slate-900">
              Jadwal Pencairan Lembur (Siklus <span className="font-mono">{currentMonthPrefix}</span>)
            </h3>
          </div>
          <span className="text-[11px] text-slate-500">
            Lembur tgl 16–akhir bulan masuk jadwal cair tgl 5 bulan berikutnya
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
            <span className="text-[11px] font-medium text-slate-500 block">
              Cair Tanggal 20 (Lembur Tgl 1–15)
            </span>
            <strong className="text-sm font-mono font-bold text-slate-900 mt-1 block">
              {formatRupiah(payrollSummary.cairTgl20)}
            </strong>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
            <span className="text-[11px] font-medium text-slate-500 block">
              Cair Tanggal 5 (Lembur Tgl 16–Akhir Bln Lalu)
            </span>
            <strong className="text-sm font-mono font-bold text-slate-900 mt-1 block">
              {formatRupiah(payrollSummary.cairTgl5)}
            </strong>
          </div>

          <div className="bg-amber-50/70 border border-amber-200 rounded-lg p-3.5">
            <span className="text-[11px] font-semibold text-amber-900 block">
              Potongan BPJS (<span className="font-mono">{bpjsPercent}%</span> dari Gapok)
            </span>
            <strong className="text-sm font-mono font-bold text-rose-700 mt-1 block">
              - {formatRupiah(payrollSummary.potonganBpjs)}
            </strong>
          </div>
        </div>
      </div>

      {/* Aktivitas Terbaru & Absensi Terbaru */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-300 rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200">
            <h3 className="text-xs sm:text-sm font-bold text-slate-900">Aktivitas Terbaru</h3>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('activity')}
                className="text-xs font-semibold text-teal-700 hover:text-teal-900 underline cursor-pointer"
              >
                Lihat semua
              </button>
            )}
          </div>

          {loading ? (
            <p className="text-xs font-mono text-slate-400 py-6 text-center">MEMUAT...</p>
          ) : recentActivities.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center bg-slate-50 rounded-lg border border-dashed border-slate-300">
              Belum ada catatan aktivitas.
            </p>
          ) : (
            <div className="divide-y divide-slate-200">
              {recentActivities.map((act) => (
                <div key={act.id} className="py-2.5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                      {act.judul || act.aktivitas || 'Aktivitas IT'}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      {act.kategori || 'Umum'}
                      <span className="mx-1.5 text-slate-300">/</span>
                      <span className="font-mono">{act.tanggal ? formatDateID(act.tanggal) : '-'}</span>
                    </p>
                  </div>
                  {act.status && (
                    <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-teal-50 text-teal-800 border border-teal-200 shrink-0">
                      {act.status}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-300 rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200">
            <h3 className="text-xs sm:text-sm font-bold text-slate-900">Absen & Lembur Terbaru</h3>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('attendance')}
                className="text-xs font-semibold text-teal-700 hover:text-teal-900 underline cursor-pointer"
              >
                Lihat semua
              </button>
            )}
          </div>

          {loading ? (
            <p className="text-xs font-mono text-slate-400 py-6 text-center">MEMUAT...</p>
          ) : recentAttendance.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center bg-slate-50 rounded-lg border border-dashed border-slate-300">
              Belum ada data absensi.
            </p>
          ) : (
            <div className="divide-y divide-slate-200">
              {recentAttendance.map((att) => {
                const lemburVal =
                  att.kehadiran === 'Masuk' ? Number(att.lembur_jam) || 0 : 0;
                return (
                  <div key={att.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-slate-900">
                        <span className="font-mono">{formatDateID(att.tanggal)}</span> ({att.hari || '-'})
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {att.kehadiran}
                        <span className="mx-1.5 text-slate-300">/</span>
                        {att.shift || '-'}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-mono font-bold shrink-0 px-2 py-0.5 rounded border ${
                        lemburVal > 0
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {lemburVal > 0 ? `${lemburVal} jam lembur` : '0 jam'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}