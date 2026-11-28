import React, { useEffect, useMemo, useState, useCallback } from 'react';
import {
  FileDown,
  Wallet,
  Clock,
  ShieldMinus,
  Calculator,
  Calendar,
  Filter,
} from 'lucide-react';
import { fetchAttendance } from '../services/attendanceService';
import {
  calculateOvertimeEntry,
  formatRupiah,
  getPayPeriodInfo,
} from '../utils/overtimeCalculator';
import { formatDateID, getTodayDateString } from '../utils/dateHelper';

const MONTH_OPTIONS = [
  { value: '01', label: 'Januari' },
  { value: '02', label: 'Februari' },
  { value: '03', label: 'Maret' },
  { value: '04', label: 'April' },
  { value: '05', label: 'Mei' },
  { value: '06', label: 'Juni' },
  { value: '07', label: 'Juli' },
  { value: '08', label: 'Agustus' },
  { value: '09', label: 'September' },
  { value: '10', label: 'Oktober' },
  { value: '11', label: 'November' },
  { value: '12', label: 'Desember' },
];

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

export default function PayrollPage({
  userId,
  userEmail = '',
  gajiPokok = 0,
  bpjsPercent = 4,
  onGoSettings,
}) {
  const todayStr = getTodayDateString();
  const [todayYear, todayMonth] = todayStr.split('-');

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [filterMode, setFilterMode] = useState('month'); // 'month' | 'year' | 'custom'
  const [selectedMonth, setSelectedMonth] = useState(todayMonth || '11');
  const [selectedYear, setSelectedYear] = useState(todayYear || '2026');
  const [startDate, setStartDate] = useState(`${todayYear}-${todayMonth}-01`);
  const [endDate, setEndDate] = useState(todayStr);
  const [payoutFilter, setPayoutFilter] = useState('all'); // 'all' | 'p1' | 'p2'

  const loadAttendanceData = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await fetchAttendance(userId);
      setRecords(Array.isArray(data) ? data : []);
    } catch (err) {
      setErrorMsg(err.message || 'Gagal memuat data lembur dari absensi.');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    loadAttendanceData();
  }, [loadAttendanceData]);

  const yearOptions = useMemo(() => {
    const years = new Set([Number(todayYear) || 2026]);
    records.forEach((r) => {
      const y = Number(String(r.tanggal || '').slice(0, 4));
      if (y) years.add(y);
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [records, todayYear]);

  const gp = Math.max(0, Number(gajiPokok) || 0);
  const bpjsRate = Math.min(100, Math.max(0, Number(bpjsPercent) || 0));
  const potonganBpjs = Math.round((gp * bpjsRate) / 100);
  const gapokBersih = Math.max(0, gp - potonganBpjs);
  const hourlyRate = Math.round(gp / 173);

  const periodFilteredRows = useMemo(() => {
    const overtimeOnly = records.filter(
      (item) => item.kehadiran === 'Masuk' && (Number(item.lembur_jam) || 0) > 0
    );

    return overtimeOnly
      .map((item) => {
        const calc = calculateOvertimeEntry(item, gp);
        const periodInfo = getPayPeriodInfo(item.tanggal);
        const tanggalCair = getPayoutDateString(item.tanggal);
        const jamSetara = Number(
          Number(calc?.jamBobot ?? calc?.jamSetara ?? calc?.setaraJam ?? 0).toFixed(2)
        );

        return {
          ...item,
          ...calc,
          jamSetara,
          periodCode: periodInfo.code,
          periodLabel: periodInfo.label,
          tanggal_cair: tanggalCair,
        };
      })
      .filter((row) => {
        const checkDate = row.tanggal_cair || row.tanggal || '';
        if (filterMode === 'month') {
          return checkDate.startsWith(`${selectedYear}-${selectedMonth}`);
        }
        if (filterMode === 'year') {
          return checkDate.startsWith(`${selectedYear}-`);
        }
        if (filterMode === 'custom') {
          if (startDate && checkDate < startDate) return false;
          if (endDate && checkDate > endDate) return false;
          return true;
        }
        return true;
      });
  }, [records, gp, filterMode, selectedYear, selectedMonth, startDate, endDate]);

  const visibleRows = useMemo(() => {
    if (payoutFilter === 'all') return periodFilteredRows;
    return periodFilteredRows.filter((r) => r.periodCode === payoutFilter);
  }, [periodFilteredRows, payoutFilter]);

  const summary = useMemo(() => {
    const totalJamAsli = Number(
      visibleRows.reduce((s, r) => s + (Number(r.lembur_jam) || 0), 0).toFixed(2)
    );
    const totalJamSetara = Number(
      visibleRows.reduce((s, r) => s + (Number(r.jamSetara) || 0), 0).toFixed(2)
    );
    const totalUpahLembur = Math.round(
      visibleRows.reduce((s, r) => s + (Number(r.upahLembur) || 0), 0)
    );

    const cairTgl20 = Math.round(
      periodFilteredRows
        .filter((r) => r.periodCode === 'p1')
        .reduce((s, r) => s + (Number(r.upahLembur) || 0), 0)
    );
    const cairTgl5 = Math.round(
      periodFilteredRows
        .filter((r) => r.periodCode === 'p2')
        .reduce((s, r) => s + (Number(r.upahLembur) || 0), 0)
    );

    const estimasiTotalBersih = Math.max(0, gapokBersih + totalUpahLembur);

    return {
      totalJamAsli,
      totalJamSetara,
      totalUpahLembur,
      cairTgl20,
      cairTgl5,
      estimasiTotalBersih,
    };
  }, [visibleRows, periodFilteredRows, gapokBersih]);

  const handleExportPdf = () => {
    const periodText =
      filterMode === 'month'
        ? `Bulan ${selectedMonth}/${selectedYear}`
        : filterMode === 'year'
        ? `Tahun ${selectedYear}`
        : `${startDate || '-'} s/d ${endDate || '-'}`;

    const rowsHtml = visibleRows
      .map(
        (r, idx) => `
          <tr>
            <td>${idx + 1}</td>
            <td>${formatDateID(r.tanggal)} (${r.hari || '-'})</td>
            <td>${r.shift || '-'}</td>
            <td>${r.tanggal_cair ? formatDateID(r.tanggal_cair) : '-'}</td>
            <td style="text-align:right;">${Number(r.lembur_jam) || 0} jam</td>
            <td style="text-align:right;">${Number(r.jamSetara) || 0}x</td>
            <td style="text-align:right;">${formatRupiah(r.upahLembur)}</td>
          </tr>
        `
      )
      .join('');

    const html = `
      <!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Rekap Lembur & Gaji - Plant 3</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 24px; color: #0f172a; font-size: 12px; }
            h1 { font-size: 18px; margin: 0 0 4px; }
            .meta { color: #475569; font-size: 11px; margin-bottom: 16px; }
            .summary-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; margin-bottom: 16px; }
            .box { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 12px; }
            .box span { font-size: 11px; color: #64748b; display: block; }
            .box strong { font-size: 14px; margin-top: 2px; display: block; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th, td { border: 1px solid #cbd5e1; padding: 7px 8px; text-align: left; }
            th { background: #f1f5f9; font-size: 11px; }
          </style>
        </head>
        <body>
          <h1>Rekap Perhitungan Lembur & Estimasi Gaji</h1>
          <div class="meta">
            PT Yasunli Abadi Utama Plastik / Plant 3 | Periode: ${periodText} | Operator: ${userEmail || '-'}
          </div>
          <div class="summary-grid">
            <div class="box"><span>Gaji Pokok Penuh</span><strong>${formatRupiah(gp)}</strong></div>
            <div class="box"><span>Potongan BPJS (${bpjsRate}%)</span><strong>- ${formatRupiah(potonganBpjs)}</strong></div>
            <div class="box"><span>Gapok Bersih (Tanpa Lembur)</span><strong>${formatRupiah(gapokBersih)}</strong></div>
            <div class="box"><span>Total Upah Lembur (Tampil)</span><strong>${formatRupiah(summary.totalUpahLembur)}</strong></div>
          </div>
          <div class="box" style="margin-bottom:14px;">
            <span>Estimasi Total Bersih (Gapok Bersih + Lembur Tampil)</span>
            <strong>${formatRupiah(summary.estimasiTotalBersih)}</strong>
          </div>
          <table>
            <thead>
              <tr>
                <th>No</th>
                <th>Tanggal</th>
                <th>Shift</th>
                <th>Jadwal Cair</th>
                <th style="text-align:right;">Lembur</th>
                <th style="text-align:right;">Setara</th>
                <th style="text-align:right;">Upah Lembur</th>
              </tr>
            </thead>
            <tbody>
              ${
                rowsHtml ||
                '<tr><td colspan="7" style="text-align:center;">Tidak ada data lembur pada periode ini.</td></tr>'
              }
            </tbody>
          </table>
        </body>
      </html>
    `;

    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) return;
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
  };

  return (
    <div className="space-y-5">
      {errorMsg && (
        <div className="bg-rose-50 border border-rose-300 text-rose-800 text-xs rounded-lg px-4 py-3">
          {errorMsg}
        </div>
      )}

      {gp <= 0 && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-amber-950">
            <strong>Gaji Pokok belum diatur.</strong> Isi Gaji Pokok di menu Setting agar upah lembur (/173) dan potongan BPJS dihitung otomatis.
          </div>
          {onGoSettings && (
            <button
              type="button"
              onClick={onGoSettings}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shrink-0 cursor-pointer"
            >
              Ke Menu Setting
            </button>
          )}
        </div>
      )}

      {/* 4 Kartu Ringkasan Utama */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-300 border-t-4 border-t-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
            <span>Gapok Bersih</span>
            <Wallet className="w-4 h-4 text-slate-700" />
          </div>
          <p className="text-xl font-mono font-bold text-slate-900">
            {formatRupiah(gapokBersih)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Gapok <span className="font-mono">{formatRupiah(gp)}</span> - BPJS{' '}
            <span className="font-mono">{bpjsRate}%</span> | Upah/jam{' '}
            <span className="font-mono">{formatRupiah(hourlyRate)}</span>
          </p>
        </div>

        <div className="bg-white border border-slate-300 border-t-4 border-t-teal-600 rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
            <span>Total Upah Lembur</span>
            <Clock className="w-4 h-4 text-teal-700" />
          </div>
          <p className="text-xl font-mono font-bold text-teal-800">
            {formatRupiah(summary.totalUpahLembur)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            <span className="font-mono">{summary.totalJamAsli}</span> jam (
            <span className="font-mono">{summary.totalJamSetara}</span>x setara) | Tgl 20:{' '}
            <span className="font-mono">{formatRupiah(summary.cairTgl20)}</span> / Tgl 5:{' '}
            <span className="font-mono">{formatRupiah(summary.cairTgl5)}</span>
          </p>
        </div>

        <div className="bg-white border border-slate-300 border-t-4 border-t-amber-500 rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
            <span>Potongan BPJS ({bpjsRate}%)</span>
            <ShieldMinus className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-xl font-mono font-bold text-rose-700">
            - {formatRupiah(potonganBpjs)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Dihitung penuh dari Gaji Pokok
          </p>
        </div>

        <div className="bg-white border border-slate-300 border-t-4 border-t-emerald-600 rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
            <span>Estimasi Total Bersih</span>
            <Calculator className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="text-xl font-mono font-bold text-emerald-700">
            {formatRupiah(summary.estimasiTotalBersih)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Gapok Bersih + Lembur Tampil
          </p>
        </div>
      </div>

      {/* Filter & Tabel Rincian Lembur */}
      <div className="bg-white border border-slate-300 rounded-xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-900 text-teal-400">
                PAYROLL-LEDGER
              </span>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                Rincian Perhitungan Lembur (<span className="font-mono">{visibleRows.length}</span>)
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Filter mengacu pada jadwal cair: Tgl 1-15 cair tgl 20 / Tgl 16-akhir bulan cair tgl 5 bulan depan.
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg transition cursor-pointer self-start sm:self-auto"
          >
            <FileDown className="w-4 h-4" />
            <span>Export PDF</span>
          </button>
        </div>

        {/* Filter Periode */}
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 mr-1">
            <Calendar className="w-4 h-4 text-teal-700" />
            <span>Filter:</span>
          </span>

          {[
            { id: 'month', label: 'Bulan' },
            { id: 'year', label: 'Tahun' },
            { id: 'custom', label: 'Custom' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setFilterMode(m.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer ${
                filterMode === m.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'
              }`}
            >
              {m.label}
            </button>
          ))}

          {filterMode === 'month' && (
            <>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {MONTH_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="px-2.5 py-1.5 font-mono text-xs font-medium bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={String(y)}>
                    {y}
                  </option>
                ))}
              </select>
            </>
          )}

          {filterMode === 'year' && (
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="px-2.5 py-1.5 font-mono text-xs font-medium bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {yearOptions.map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </select>
          )}

          {filterMode === 'custom' && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-2.5 py-1.5 font-mono bg-white border border-slate-300 rounded-md"
              />
              <span className="text-slate-400 font-mono">s/d</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-2.5 py-1.5 font-mono bg-white border border-slate-300 rounded-md"
              />
            </div>
          )}
        </div>

        {/* Filter Jadwal Cair */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 text-slate-500 font-medium mr-1">
            <Filter className="w-3.5 h-3.5" />
            <span>Jadwal Cair:</span>
          </span>
          {[
            { id: 'all', label: 'Semua Jadwal Cair' },
            { id: 'p1', label: 'Cair Tgl 20 (Lembur Tgl 1-15)' },
            { id: 'p2', label: 'Cair Tgl 5 (Lembur Tgl 16-Akhir Bulan Lalu)' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPayoutFilter(tab.id)}
              className={`px-3 py-1.5 rounded-md font-semibold transition cursor-pointer ${
                payoutFilter === tab.id
                  ? 'bg-teal-700 text-white'
                  : 'bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="py-10 text-center font-mono text-xs text-slate-500">
            MENGHITUNG DATA LEMBUR...
          </div>
        ) : visibleRows.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 bg-slate-50 rounded-lg border border-dashed border-slate-300">
            Belum ada catatan jam lembur pada jadwal cair / periode yang dipilih.
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  <th className="py-2.5 px-3">Tanggal</th>
                  <th className="py-2.5 px-3">Shift</th>
                  <th className="py-2.5 px-3">Jadwal Cair</th>
                  <th className="py-2.5 px-3 text-right">Lembur</th>
                  <th className="py-2.5 px-3 text-right">Setara</th>
                  <th className="py-2.5 px-3 text-right">Upah Lembur</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {visibleRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-3 font-medium text-slate-900">
                      <span className="font-mono">{formatDateID(row.tanggal)}</span>
                      <span className="block text-[11px] text-slate-500">{row.hari || '-'}</span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">{row.shift || '-'}</td>
                    <td className="py-2.5 px-3">
                      <span className="font-mono font-semibold text-slate-800 block">
                        {row.tanggal_cair ? formatDateID(row.tanggal_cair) : '-'}
                      </span>
                      <span className="text-[11px] text-slate-500">{row.periodLabel}</span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-teal-800">
                      {Number(row.lembur_jam) || 0} jam
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-700">
                      {Number(row.jamSetara) || 0}x
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                      {formatRupiah(row.upahLembur)}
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