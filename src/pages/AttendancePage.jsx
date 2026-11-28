import React, { useEffect, useMemo, useState, useCallback } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  FileDown,
  Calendar,
  Flag,
  X,
  Loader2,
} from 'lucide-react';
import {
  createAttendance,
  deleteAttendance,
  fetchAttendance,
  updateAttendance,
} from '../services/attendanceService';
import { formatDateID, getTodayDateString } from '../utils/dateHelper';
import ConfirmModal from '../components/ConfirmModal';

const ATTENDANCE_STATUSES = ['Masuk', 'Sakit', 'Izin', 'Cuti', 'Alfa'];
const SHIFT_OPTIONS = ['Shift 1', 'Shift 2', 'Shift 3', 'Libur / Lembur'];

const HOURS_24 = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES_60 = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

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

const DAY_NAMES_ID = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

function getDayNameID(dateStr) {
  if (!dateStr) return '';
  const parts = String(dateStr).split('-');
  if (parts.length === 3) {
    const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (!Number.isNaN(dt.getTime())) {
      return DAY_NAMES_ID[dt.getDay()] || '';
    }
  }
  const fallback = new Date(dateStr);
  return Number.isNaN(fallback.getTime()) ? '' : DAY_NAMES_ID[fallback.getDay()] || '';
}

function splitTime24(timeStr) {
  if (!timeStr) return { hh: '00', mm: '00' };
  const [h = '00', m = '00'] = String(timeStr).split(':');
  return {
    hh: HOURS_24.includes(h.padStart(2, '0')) ? h.padStart(2, '0') : '00',
    mm: MINUTES_60.includes(m.padStart(2, '0')) ? m.padStart(2, '0') : '00',
  };
}

function createEmptyAttendanceForm() {
  const today = getTodayDateString();
  return {
    tanggal: today,
    hari: getDayNameID(today),
    kehadiran: 'Masuk',
    shift: 'Shift 1',
    masukHh: '00',
    masukMm: '00',
    pulangHh: '00',
    pulangMm: '00',
    lembur_jam: '0',
    tanggal_merah: false,
    keterangan: '',
  };
}

export default function AttendancePage({ userId, userEmail = '', onDataChange }) {
  const todayStr = getTodayDateString();
  const [todayYear, todayMonth] = todayStr.split('-');

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(createEmptyAttendanceForm);

  const [filterMode, setFilterMode] = useState('month');
  const [selectedMonth, setSelectedMonth] = useState(todayMonth || '11');
  const [selectedYear, setSelectedYear] = useState(todayYear || '2026');
  const [startDate, setStartDate] = useState(`${todayYear}-${todayMonth}-01`);
  const [endDate, setEndDate] = useState(todayStr);

  const [alert, setAlert] = useState({ type: '', text: '' });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadAttendance = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const data = await fetchAttendance(userId);
      setRecords(Array.isArray(data) ? data : []);
    } catch (err) {
      setAlert({
        type: 'error',
        text: err.message || 'Gagal memuat riwayat absensi.',
      });
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  const yearOptions = useMemo(() => {
    const years = new Set([Number(todayYear) || 2026]);
    records.forEach((r) => {
      const y = Number(String(r.tanggal || '').slice(0, 4));
      if (y) years.add(y);
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [records, todayYear]);

  const filteredRecords = useMemo(() => {
    return records.filter((item) => {
      const tgl = String(item.tanggal || '');
      if (filterMode === 'month') {
        return tgl.startsWith(`${selectedYear}-${selectedMonth}`);
      }
      if (filterMode === 'year') {
        return tgl.startsWith(`${selectedYear}-`);
      }
      if (filterMode === 'custom') {
        if (startDate && tgl < startDate) return false;
        if (endDate && tgl > endDate) return false;
        return true;
      }
      return true;
    });
  }, [records, filterMode, selectedYear, selectedMonth, startDate, endDate]);

  const summary = useMemo(() => {
    const masuk = filteredRecords.filter((r) => r.kehadiran === 'Masuk').length;
    const tidakMasuk = filteredRecords.filter((r) => r.kehadiran !== 'Masuk').length;
    const totalLembur = filteredRecords.reduce(
      (sum, r) => sum + (r.kehadiran === 'Masuk' ? Number(r.lembur_jam) || 0 : 0),
      0
    );
    return {
      masuk,
      tidakMasuk,
      totalLembur: Number(totalLembur.toFixed(2)),
    };
  }, [filteredRecords]);

  const handleDateChange = (nextDate) => {
    setForm((prev) => ({
      ...prev,
      tanggal: nextDate,
      hari: getDayNameID(nextDate),
    }));
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(createEmptyAttendanceForm());
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setAlert({ type: '', text: '' });

    if (!form.tanggal) {
      setAlert({ type: 'error', text: 'Tanggal absen wajib diisi.' });
      return;
    }

    setSubmitting(true);
    try {
      const jamMasuk = `${form.masukHh}:${form.masukMm}`;
      const jamPulang = `${form.pulangHh}:${form.pulangMm}`;
      const lemburNum =
        form.kehadiran === 'Masuk' ? Math.max(0, Number(form.lembur_jam) || 0) : 0;

      const payload = {
        tanggal: form.tanggal,
        hari: form.hari || getDayNameID(form.tanggal),
        kehadiran: form.kehadiran,
        shift: form.shift,
        jam_masuk: jamMasuk,
        jam_pulang: jamPulang,
        lembur_jam: lemburNum,
        tanggal_merah: Boolean(form.tanggal_merah),
        keterangan: form.keterangan.trim(),
      };

      if (editingId) {
        await updateAttendance(editingId, userId, payload);
        setAlert({ type: 'success', text: 'Data absensi berhasil diperbarui.' });
      } else {
        await createAttendance(userId, payload);
        setAlert({ type: 'success', text: 'Data absensi berhasil disimpan.' });
      }

      resetForm();
      await loadAttendance();
      if (onDataChange) onDataChange();
    } catch (err) {
      setAlert({
        type: 'error',
        text: err.message || 'Gagal menyimpan data absensi.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (item) => {
    const inParts = splitTime24(item.jam_masuk);
    const outParts = splitTime24(item.jam_pulang);
    setEditingId(item.id);
    setForm({
      tanggal: item.tanggal || getTodayDateString(),
      hari: item.hari || getDayNameID(item.tanggal || getTodayDateString()),
      kehadiran: item.kehadiran || 'Masuk',
      shift: item.shift || 'Shift 1',
      masukHh: inParts.hh,
      masukMm: inParts.mm,
      pulangHh: outParts.hh,
      pulangMm: outParts.mm,
      lembur_jam: String(item.lembur_jam ?? 0),
      tanggal_merah: Boolean(item.tanggal_merah),
      keterangan: item.keterangan || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const executeDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteAttendance(deleteTarget.id, userId);
      if (editingId === deleteTarget.id) resetForm();
      setAlert({ type: 'success', text: 'Data absensi berhasil dihapus.' });
      setDeleteTarget(null);
      await loadAttendance();
      if (onDataChange) onDataChange();
    } catch (err) {
      setAlert({
        type: 'error',
        text: err.message || 'Gagal menghapus data absensi.',
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleExportPdf = () => {
    const periodText =
      filterMode === 'month'
        ? `Bulan ${selectedMonth}/${selectedYear}`
        : filterMode === 'year'
        ? `Tahun ${selectedYear}`
        : `${startDate || '-'} s/d ${endDate || '-'}`;

    const rowsHtml = filteredRecords
      .map(
        (r, idx) => `
          <tr>
            <td>${idx + 1}</td>
            <td>${formatDateID(r.tanggal)} (${r.hari || '-'})</td>
            <td>${r.kehadiran || '-'}</td>
            <td>${r.shift || '-'}</td>
            <td>${r.jam_masuk || '00:00'} - ${r.jam_pulang || '00:00'}</td>
            <td style="text-align:right;">${r.kehadiran === 'Masuk' ? `${Number(r.lembur_jam) || 0} jam` : '0 jam'}</td>
            <td>${r.tanggal_merah ? 'Tanggal Merah / Libur' : '-'}</td>
            <td>${r.keterangan || '-'}</td>
          </tr>
        `
      )
      .join('');

    const html = `
      <!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Rekap Absensi & Lembur - Plant 3</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 24px; color: #0f172a; font-size: 12px; }
            h1 { font-size: 18px; margin: 0 0 4px; }
            .meta { color: #475569; font-size: 11px; margin-bottom: 14px; }
            table { width: 100%; border-collapse: collapse; }
            th, td { border: 1px solid #cbd5e1; padding: 7px 8px; text-align: left; }
            th { background: #f1f5f9; font-size: 11px; }
          </style>
        </head>
        <body>
          <h1>Rekap Kehadiran & Jam Lembur</h1>
          <div class="meta">
            PT Yasunli Abadi Utama Plastik / Plant 3 | Periode: ${periodText} | Operator: ${userEmail || '-'}<br/>
            Masuk: ${summary.masuk} hari | Tidak Masuk: ${summary.tidakMasuk} hari | Total Lembur: ${summary.totalLembur} jam
          </div>
          <table>
            <thead>
              <tr>
                <th>No</th>
                <th>Tanggal</th>
                <th>Status</th>
                <th>Shift</th>
                <th>Jam Kerja (24J)</th>
                <th style="text-align:right;">Lembur</th>
                <th>Libur</th>
                <th>Keterangan</th>
              </tr>
            </thead>
            <tbody>
              ${
                rowsHtml ||
                '<tr><td colspan="8" style="text-align:center;">Tidak ada data absensi pada periode ini.</td></tr>'
              }
            </tbody>
          </table>
        </body>
      </html>
    `;

    const win = window.open('', '_blank', 'width=960,height=700');
    if (!win) return;
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
  };

  return (
    <div className="space-y-5">
      {alert.text && (
        <div
          className={`text-xs rounded-lg px-4 py-3 border flex items-center justify-between ${
            alert.type === 'error'
              ? 'bg-rose-50 text-rose-800 border-rose-300'
              : 'bg-emerald-50 text-emerald-800 border-emerald-300'
          }`}
        >
          <span>{alert.text}</span>
          <button
            type="button"
            onClick={() => setAlert({ type: '', text: '' })}
            className="text-current opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Form Catat Kehadiran & Lembur */}
      <div className="bg-white border border-slate-300 rounded-xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-900 text-teal-400">
                SHIFT-ATTENDANCE
              </span>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                {editingId ? 'Edit Kehadiran & Lembur' : 'Catat Kehadiran & Lembur'}
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Default jam 00:00 (format 24 jam). Pilih Shift 1, Shift 2, Shift 3, atau Libur / Lembur.
            </p>
          </div>

          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 border border-slate-300 px-3 py-1.5 rounded-lg cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Batal Edit</span>
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tanggal
              </label>
              <input
                type="date"
                required
                value={form.tanggal}
                onChange={(e) => handleDateChange(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Hari
              </label>
              <input
                type="text"
                readOnly
                value={form.hari}
                className="w-full px-3 py-2 text-xs sm:text-sm font-medium bg-slate-50 text-slate-700 border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Status Kehadiran
              </label>
              <select
                value={form.kehadiran}
                onChange={(e) => setForm({ ...form, kehadiran: e.target.value })}
                className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {ATTENDANCE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Shift
              </label>
              <select
                value={form.shift}
                onChange={(e) => setForm({ ...form, shift: e.target.value })}
                className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {SHIFT_OPTIONS.map((sh) => (
                  <option key={sh} value={sh}>
                    {sh}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Jam Masuk (24 Jam)
              </label>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={form.masukHh}
                  onChange={(e) => setForm({ ...form, masukHh: e.target.value })}
                  className="px-2.5 py-2 font-mono text-xs sm:text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {HOURS_24.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
                <select
                  value={form.masukMm}
                  onChange={(e) => setForm({ ...form, masukMm: e.target.value })}
                  className="px-2.5 py-2 font-mono text-xs sm:text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {MINUTES_60.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Jam Pulang (24 Jam)
              </label>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={form.pulangHh}
                  onChange={(e) => setForm({ ...form, pulangHh: e.target.value })}
                  className="px-2.5 py-2 font-mono text-xs sm:text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {HOURS_24.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
                <select
                  value={form.pulangMm}
                  onChange={(e) => setForm({ ...form, pulangMm: e.target.value })}
                  className="px-2.5 py-2 font-mono text-xs sm:text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {MINUTES_60.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Lembur (Jam)
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                disabled={form.kehadiran !== 'Masuk'}
                value={form.kehadiran === 'Masuk' ? form.lembur_jam : '0'}
                onChange={(e) => setForm({ ...form, lembur_jam: e.target.value })}
                className="w-full px-3.5 py-2 font-mono text-xs sm:text-sm border border-slate-300 rounded-lg disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          <div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={form.tanggal_merah}
                onChange={(e) => setForm({ ...form, tanggal_merah: e.target.checked })}
                className="w-4 h-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              <Flag className="w-3.5 h-3.5 text-rose-600" />
              <span>Tanggal Merah / Hari Libur Nasional</span>
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Keterangan
            </label>
            <input
              type="text"
              value={form.keterangan}
              onChange={(e) => setForm({ ...form, keterangan: e.target.value })}
              placeholder="Contoh: Lembur support produksi / Surat dokter / dll. (opsional)"
              className="w-full px-3.5 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-teal-700 hover:bg-teal-800 disabled:bg-teal-500 text-white text-xs font-semibold rounded-lg transition cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              <span>{editingId ? 'Update Absen' : 'Simpan Absen'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Riwayat Absensi */}
      <div className="bg-white border border-slate-300 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              Riwayat Absensi (<span className="font-mono">{filteredRecords.length}</span>)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Masuk: <strong className="font-mono text-emerald-700">{summary.masuk} hari</strong>
              <span className="mx-1.5 text-slate-300">/</span>
              Tidak Masuk: <strong className="font-mono text-rose-700">{summary.tidakMasuk} hari</strong>
              <span className="mx-1.5 text-slate-300">/</span>
              Total Lembur: <strong className="font-mono text-teal-800">{summary.totalLembur} jam</strong>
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
                className="px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-md"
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
                className="px-2.5 py-1.5 font-mono text-xs font-medium bg-white border border-slate-300 rounded-md"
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
              className="px-2.5 py-1.5 font-mono text-xs font-medium bg-white border border-slate-300 rounded-md"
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

        {loading ? (
          <div className="py-10 text-center font-mono text-xs text-slate-500">
            MEMUAT RIWAYAT ABSENSI...
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 bg-slate-50 rounded-lg border border-dashed border-slate-300">
            Belum ada catatan absensi pada periode yang dipilih.
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  <th className="py-2.5 px-3">Tanggal & Hari</th>
                  <th className="py-2.5 px-3">Kehadiran</th>
                  <th className="py-2.5 px-3">Shift</th>
                  <th className="py-2.5 px-3">Jam Kerja (24J)</th>
                  <th className="py-2.5 px-3">Lembur</th>
                  <th className="py-2.5 px-3">Keterangan</th>
                  <th className="py-2.5 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredRecords.map((row) => {
                  const isMasuk = row.kehadiran === 'Masuk';
                  const lemburVal = isMasuk ? Number(row.lembur_jam) || 0 : 0;
                  return (
                    <tr key={row.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-semibold text-slate-900">
                            {formatDateID(row.tanggal)}
                          </span>
                          {row.tanggal_merah && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                              <Flag className="w-2.5 h-2.5" />
                              <span>LIBUR</span>
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-500">{row.hari || '-'}</span>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-mono font-semibold border ${
                            isMasuk
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {row.kehadiran || '-'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                        {row.shift || '-'}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-800 whitespace-nowrap">
                        {row.jam_masuk || '00:00'} - {row.jam_pulang || '00:00'}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-semibold whitespace-nowrap">
                        {lemburVal > 0 ? (
                          <span className="text-teal-800">{lemburVal} jam</span>
                        ) : (
                          <span className="text-slate-400">0 jam</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 max-w-xs truncate">
                        {row.keterangan || '-'}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleEdit(row)}
                            title="Edit"
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded-md transition cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(row)}
                            title="Hapus"
                            className="p-1.5 text-slate-500 hover:text-rose-700 hover:bg-rose-50 rounded-md transition cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Hapus Data Absensi?"
        message="Catatan kehadiran dan lembur ini akan dihapus permanen."
        detail={
          deleteTarget
            ? `${formatDateID(deleteTarget.tanggal)} / ${deleteTarget.kehadiran || '-'} / ${deleteTarget.shift || '-'}`
            : ''
        }
        loading={deleting}
        onConfirm={executeDelete}
        onCancel={() => {
          if (!deleting) setDeleteTarget(null);
        }}
      />
    </div>
  );
}