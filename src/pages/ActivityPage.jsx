import React, { useEffect, useMemo, useState, useCallback } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  FileDown,
  Search,
  Calendar,
  FolderPlus,
  Settings2,
  X,
  Loader2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { supabase } from '../config/supabaseClient';
import {
  createActivity,
  deleteActivity,
  fetchActivities,
  updateActivity,
} from '../services/activityService';
import { formatDateID, getTodayDateString } from '../utils/dateHelper';
import ConfirmModal from '../components/ConfirmModal';

const DEFAULT_PLANTS = ['Plant 3', 'Plant 1', 'Plant 2', 'Plant 3A'];
const DEFAULT_DEPARTMENTS = [];
const DEFAULT_CATEGORIES = [];
const ROWS_PER_PAGE = 10;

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

function createEmptyActivityForm() {
  const today = getTodayDateString();
  return {
    tanggal: today,
    hari: getDayNameID(today),
    plant: 'Plant 3',
    departemen: '',
    kategori: '',
    pelapor: '',
    deskripsi: '',
    tindakan: '',
  };
}

export default function ActivityPage({ userId, userEmail = '', onDataChange }) {
  const todayStr = getTodayDateString();
  const [todayYear, todayMonth] = todayStr.split('-');

  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(createEmptyActivityForm);

  // Master divisi & kategori tersimpan di Supabase: [{ id, nama }]
  const [deptRecords, setDeptRecords] = useState([]);
  const [catRecords, setCatRecords] = useState([]);

  const [addingDept, setAddingDept] = useState(false);
  const [managingDept, setManagingDept] = useState(false);
  const [newDeptName, setNewDeptName] = useState('');
  const [savingDept, setSavingDept] = useState(false);
  const [deletingDeptId, setDeletingDeptId] = useState(null);

  const [addingCat, setAddingCat] = useState(false);
  const [managingCat, setManagingCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [savingCat, setSavingCat] = useState(false);
  const [deletingCatId, setDeletingCatId] = useState(null);

  const [filterMode, setFilterMode] = useState('month');
  const [selectedPlant, setSelectedPlant] = useState('ALL');
  const [selectedMonth, setSelectedMonth] = useState(todayMonth || '12');
  const [selectedYear, setSelectedYear] = useState(todayYear || '2026');
  const [startDate, setStartDate] = useState(`${todayYear}-${todayMonth}-01`);
  const [endDate, setEndDate] = useState(todayStr);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  // Pengaturan Export PDF: 'today' | 'daily' | 'riwayat'
  const [exportScope, setExportScope] = useState('today');
  const [exportDate, setExportDate] = useState(todayStr);
  const [exportPlant, setExportPlant] = useState('ALL');

  const [alert, setAlert] = useState({ type: '', text: '' });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadMasterOptions = useCallback(async () => {
    if (!userId) return;
    try {
      const [{ data: deptRows, error: deptErr }, { data: catRows, error: catErr }] =
        await Promise.all([
          supabase
            .from('activity_departments')
            .select('id, nama_departemen')
            .eq('user_id', userId)
            .order('created_at', { ascending: true }),
          supabase
            .from('activity_categories')
            .select('id, nama_kategori')
            .eq('user_id', userId)
            .order('created_at', { ascending: true }),
        ]);

      if (deptErr) throw deptErr;
      if (catErr) throw catErr;

      setDeptRecords(
        (deptRows || [])
          .map((r) => ({ id: r.id, nama: String(r.nama_departemen || '').trim() }))
          .filter((r) => r.nama)
      );
      setCatRecords(
        (catRows || [])
          .map((r) => ({ id: r.id, nama: String(r.nama_kategori || '').trim() }))
          .filter((r) => r.nama)
      );
    } catch (err) {
      setAlert({
        type: 'error',
        text: err.message || 'Gagal memuat daftar divisi dan kategori.',
      });
    }
  }, [userId]);

  const loadActivities = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const data = await fetchActivities(userId);
      setActivities(Array.isArray(data) ? data : []);
    } catch (err) {
      setAlert({
        type: 'error',
        text: err.message || 'Gagal memuat riwayat aktivitas.',
      });
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    loadActivities();
    loadMasterOptions();
  }, [loadActivities, loadMasterOptions]);

  const plantOptions = useMemo(() => {
    const set = new Set(DEFAULT_PLANTS);
    if (form.plant) set.add(form.plant);
    activities.forEach((a) => {
      if (a.plant) set.add(a.plant);
    });
    return Array.from(set);
  }, [activities, form.plant]);

  const departmentOptions = useMemo(() => {
    const set = new Set([
      ...DEFAULT_DEPARTMENTS,
      ...deptRecords.map((d) => d.nama),
    ]);
    if (form.departemen) set.add(form.departemen);
    return Array.from(set);
  }, [deptRecords, form.departemen]);

  const categoryOptions = useMemo(() => {
    const set = new Set([
      ...DEFAULT_CATEGORIES,
      ...catRecords.map((c) => c.nama),
    ]);
    if (form.kategori) set.add(form.kategori);
    return Array.from(set);
  }, [catRecords, form.kategori]);

  // Sinkronkan nilai default form dengan opsi pertama yang tampil di dropdown
  useEffect(() => {
    if (editingId) return;
    setForm((prev) => {
      const nextDept =
        !prev.departemen && departmentOptions.length > 0
          ? departmentOptions[0]
          : prev.departemen;
      const nextCat =
        !prev.kategori && categoryOptions.length > 0
          ? categoryOptions[0]
          : prev.kategori;

      if (nextDept === prev.departemen && nextCat === prev.kategori) {
        return prev;
      }
      return {
        ...prev,
        departemen: nextDept,
        kategori: nextCat,
      };
    });
  }, [departmentOptions, categoryOptions, editingId]);

  const yearOptions = useMemo(() => {
    const years = new Set([Number(todayYear) || 2026]);
    activities.forEach((a) => {
      const y = Number(String(a.tanggal || '').slice(0, 4));
      if (y) years.add(y);
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [activities, todayYear]);

  const filteredActivities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activities.filter((item) => {
      if (selectedPlant !== 'ALL' && String(item.plant || '') !== selectedPlant) {
        return false;
      }

      const tgl = String(item.tanggal || '');
      if (filterMode === 'month') {
        if (!tgl.startsWith(`${selectedYear}-${selectedMonth}`)) return false;
      } else if (filterMode === 'year') {
        if (!tgl.startsWith(`${selectedYear}-`)) return false;
      } else if (filterMode === 'custom') {
        if (startDate && tgl < startDate) return false;
        if (endDate && tgl > endDate) return false;
      }

      if (!q) return true;
      return (
        (item.pelapor || '').toLowerCase().includes(q) ||
        (item.departemen || '').toLowerCase().includes(q) ||
        (item.kategori || '').toLowerCase().includes(q) ||
        (item.plant || '').toLowerCase().includes(q) ||
        (item.deskripsi || '').toLowerCase().includes(q) ||
        (item.tindakan || '').toLowerCase().includes(q)
      );
    });
  }, [
    activities,
    selectedPlant,
    filterMode,
    selectedYear,
    selectedMonth,
    startDate,
    endDate,
    searchQuery,
  ]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredActivities.length / ROWS_PER_PAGE)
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [
    selectedPlant,
    filterMode,
    selectedMonth,
    selectedYear,
    startDate,
    endDate,
    searchQuery,
  ]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedActivities = useMemo(() => {
    const startIdx = (currentPage - 1) * ROWS_PER_PAGE;
    return filteredActivities.slice(startIdx, startIdx + ROWS_PER_PAGE);
  }, [filteredActivities, currentPage]);

  const pageNumbers = useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, idx) => idx + 1);
    }
    const pages = new Set([
      1,
      totalPages,
      currentPage - 1,
      currentPage,
      currentPage + 1,
    ]);
    return Array.from(pages)
      .filter((p) => p >= 1 && p <= totalPages)
      .sort((a, b) => a - b);
  }, [totalPages, currentPage]);

  const exportPreviewRows = useMemo(() => {
    const targetDate =
      exportScope === 'today' ? getTodayDateString() : exportDate;

    const baseList =
      exportScope === 'riwayat'
        ? filteredActivities
        : activities.filter((item) => String(item.tanggal || '') === targetDate);

    if (exportPlant === 'ALL') return baseList;
    return baseList.filter((item) => String(item.plant || '') === exportPlant);
  }, [activities, filteredActivities, exportScope, exportDate, exportPlant]);

  const handleDateChange = (nextDate) => {
    setForm((prev) => ({
      ...prev,
      tanggal: nextDate,
      hari: getDayNameID(nextDate),
    }));
  };

  const handleAddDepartment = async () => {
    const val = newDeptName.trim();
    if (!val || !userId) return;
    setSavingDept(true);
    setAlert({ type: '', text: '' });
    try {
      const existing = deptRecords.find(
        (d) => d.nama.toLowerCase() === val.toLowerCase()
      );
      if (!existing) {
        const { data, error } = await supabase
          .from('activity_departments')
          .insert([{ user_id: userId, nama_departemen: val }])
          .select('id, nama_departemen')
          .single();
        if (error) throw error;
        setDeptRecords((prev) => [
          ...prev,
          { id: data.id, nama: String(data.nama_departemen || val).trim() },
        ]);
      }
      setForm((prev) => ({ ...prev, departemen: existing ? existing.nama : val }));
      setNewDeptName('');
      setAddingDept(false);
    } catch (err) {
      setAlert({
        type: 'error',
        text: err.message || 'Gagal menyimpan divisi baru.',
      });
    } finally {
      setSavingDept(false);
    }
  };

  const handleDeleteDepartment = async (dept) => {
    if (!dept?.id || !userId) return;
    setDeletingDeptId(dept.id);
    setAlert({ type: '', text: '' });
    try {
      const { error } = await supabase
        .from('activity_departments')
        .delete()
        .eq('id', dept.id)
        .eq('user_id', userId);
      if (error) throw error;

      const nextRecords = deptRecords.filter((item) => item.id !== dept.id);
      setDeptRecords(nextRecords);
      if (form.departemen === dept.nama) {
        setForm((prev) => ({ ...prev, departemen: nextRecords[0]?.nama || '' }));
      }
      setAlert({ type: 'success', text: `Divisi "${dept.nama}" dihapus.` });
    } catch (err) {
      setAlert({
        type: 'error',
        text: err.message || 'Gagal menghapus divisi.',
      });
    } finally {
      setDeletingDeptId(null);
    }
  };

  const handleAddCategory = async () => {
    const val = newCatName.trim();
    if (!val || !userId) return;
    setSavingCat(true);
    setAlert({ type: '', text: '' });
    try {
      const existing = catRecords.find(
        (c) => c.nama.toLowerCase() === val.toLowerCase()
      );
      if (!existing) {
        const { data, error } = await supabase
          .from('activity_categories')
          .insert([{ user_id: userId, nama_kategori: val }])
          .select('id, nama_kategori')
          .single();
        if (error) throw error;
        setCatRecords((prev) => [
          ...prev,
          { id: data.id, nama: String(data.nama_kategori || val).trim() },
        ]);
      }
      setForm((prev) => ({ ...prev, kategori: existing ? existing.nama : val }));
      setNewCatName('');
      setAddingCat(false);
    } catch (err) {
      setAlert({
        type: 'error',
        text: err.message || 'Gagal menyimpan kategori baru.',
      });
    } finally {
      setSavingCat(false);
    }
  };

  const handleDeleteCategory = async (cat) => {
    if (!cat?.id || !userId) return;
    setDeletingCatId(cat.id);
    setAlert({ type: '', text: '' });
    try {
      const { error } = await supabase
        .from('activity_categories')
        .delete()
        .eq('id', cat.id)
        .eq('user_id', userId);
      if (error) throw error;

      const nextRecords = catRecords.filter((item) => item.id !== cat.id);
      setCatRecords(nextRecords);
      if (form.kategori === cat.nama) {
        setForm((prev) => ({ ...prev, kategori: nextRecords[0]?.nama || '' }));
      }
      setAlert({ type: 'success', text: `Kategori "${cat.nama}" dihapus.` });
    } catch (err) {
      setAlert({
        type: 'error',
        text: err.message || 'Gagal menghapus kategori.',
      });
    } finally {
      setDeletingCatId(null);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    const base = createEmptyActivityForm();
    setForm({
      ...base,
      departemen: departmentOptions[0] || '',
      kategori: categoryOptions[0] || '',
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setAlert({ type: '', text: '' });

    if (!form.tanggal) {
      setAlert({ type: 'error', text: 'Tanggal aktivitas wajib diisi.' });
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        tanggal: form.tanggal,
        hari: form.hari || getDayNameID(form.tanggal),
        plant: form.plant || 'Plant 3',
        departemen: (form.departemen || departmentOptions[0] || '').trim(),
        kategori: (form.kategori || categoryOptions[0] || '').trim(),
        pelapor: form.pelapor.trim(),
        deskripsi: form.deskripsi.trim(),
        tindakan: form.tindakan.trim(),
      };

      if (editingId) {
        await updateActivity(editingId, userId, payload);
        setAlert({ type: 'success', text: 'Aktivitas berhasil diperbarui.' });
      } else {
        await createActivity(userId, payload);
        setAlert({ type: 'success', text: 'Aktivitas baru berhasil disimpan.' });
      }

      resetForm();
      await loadActivities();
      if (onDataChange) onDataChange();
    } catch (err) {
      setAlert({
        type: 'error',
        text: err.message || 'Gagal menyimpan aktivitas.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (item) => {
    setEditingId(item.id);
    setForm({
      tanggal: item.tanggal || getTodayDateString(),
      hari: item.hari || getDayNameID(item.tanggal || getTodayDateString()),
      plant: item.plant || 'Plant 3',
      departemen: item.departemen || departmentOptions[0] || '',
      kategori: item.kategori || categoryOptions[0] || '',
      pelapor: item.pelapor || '',
      deskripsi: item.deskripsi || '',
      tindakan: item.tindakan || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const executeDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteActivity(deleteTarget.id, userId);
      if (editingId === deleteTarget.id) resetForm();
      setAlert({ type: 'success', text: 'Aktivitas berhasil dihapus.' });
      setDeleteTarget(null);
      await loadActivities();
      if (onDataChange) onDataChange();
    } catch (err) {
      setAlert({
        type: 'error',
        text: err.message || 'Gagal menghapus aktivitas.',
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleExportPdf = () => {
    const activeToday = getTodayDateString();
    const chosenDate = exportScope === 'today' ? activeToday : exportDate;

    const rawDateForFile =
      exportScope === 'riwayat' ? activeToday : chosenDate || activeToday;
    const [yyyy, mm, dd] = String(rawDateForFile).split('-');
    const formattedFileDate =
      yyyy && mm && dd ? `${dd}-${mm}-${yyyy}` : activeToday;

    const fileName = `Laporan Aktivitas IT Ghaly_${formattedFileDate}.pdf`;

    const periodText =
      exportScope === 'today'
        ? `Hari Ini (${formatDateID(activeToday)}, ${getDayNameID(activeToday)})`
        : exportScope === 'daily'
        ? `Harian (${formatDateID(chosenDate)}, ${getDayNameID(chosenDate)})`
        : filterMode === 'month'
        ? `Bulan ${selectedMonth}/${selectedYear}`
        : filterMode === 'year'
        ? `Tahun ${selectedYear}`
        : `${startDate || '-'} s/d ${endDate || '-'}`;

    const plantLabel = exportPlant === 'ALL' ? 'All Plant' : exportPlant;
    const printedAt = new Date().toLocaleString('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
      hour12: false,
    });

    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const marginX = 14;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 118, 110);
    doc.text('LAPORAN AKTIVITAS IT', marginX, 15);

    doc.setFontSize(15);
    doc.setTextColor(15, 23, 42);
    doc.text('Rekap Aktivitas Harian', marginX, 21);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text('PT Yasunli Abadi Utama Plastik', marginX, 26);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(plantLabel, pageWidth - marginX, 18, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(`Dicetak: ${printedAt}`, pageWidth - marginX, 23, { align: 'right' });

    doc.setDrawColor(15, 118, 110);
    doc.setLineWidth(0.6);
    doc.line(marginX, 29, pageWidth - marginX, 29);

    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    doc.text(
      `Periode: ${periodText}   |   Plant: ${plantLabel}   |   Jumlah: ${exportPreviewRows.length} data   |   Operator: ${userEmail || 'Ghaly'}`,
      marginX,
      35
    );

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(marginX, 38, pageWidth - marginX, 38);

    const tableBody =
      exportPreviewRows.length > 0
        ? exportPreviewRows.map((item, idx) => [
            String(idx + 1),
            `${formatDateID(item.tanggal)}\n${item.hari || '-'}`,
            item.plant || '-',
            item.departemen || '-',
            item.kategori || '-',
            item.pelapor || '-',
            `${item.deskripsi || '-'}\nTindakan: ${item.tindakan || '-'}`,
          ])
        : [
            [
              {
                content:
                  'Tidak ada data aktivitas untuk pilihan tanggal dan plant ini.',
                colSpan: 7,
                styles: { halign: 'center', textColor: [100, 116, 139] },
              },
            ],
          ];

    autoTable(doc, {
      startY: 41,
      margin: { left: marginX, right: marginX, bottom: 16 },
      head: [
        [
          'No',
          'Tanggal',
          'Plant',
          'Departemen',
          'Kategori',
          'Pelapor',
          'Deskripsi & Tindakan',
        ],
      ],
      body: tableBody,
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        cellPadding: 2.5,
        textColor: [15, 23, 42],
        lineColor: [203, 213, 225],
        lineWidth: 0.2,
        valign: 'top',
      },
      headStyles: {
        fillColor: [241, 245, 249],
        textColor: [30, 41, 59],
        fontStyle: 'bold',
        fontSize: 8.5,
      },
      columnStyles: {
        0: { cellWidth: 9, halign: 'center' },
        1: { cellWidth: 23 },
        2: { cellWidth: 18, textColor: [15, 118, 110], fontStyle: 'bold' },
        3: { cellWidth: 26 },
        4: { cellWidth: 22 },
        5: { cellWidth: 24 },
        6: { cellWidth: 'auto' },
      },
      didDrawPage: (data) => {
        const pageHeight = doc.internal.pageSize.getHeight();
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(148, 163, 184);
        doc.text('Catatan operasional IT internal', marginX, pageHeight - 9);
        doc.text(
          `Halaman ${data.pageNumber}`,
          pageWidth - marginX,
          pageHeight - 9,
          { align: 'right' }
        );
      },
    });

    doc.save(fileName);
  };

  const rangeStart =
    filteredActivities.length === 0
      ? 0
      : (currentPage - 1) * ROWS_PER_PAGE + 1;
  const rangeEnd = Math.min(
    currentPage * ROWS_PER_PAGE,
    filteredActivities.length
  );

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

      {/* Form Catat Aktivitas */}
      <div className="bg-white border border-slate-300 rounded-xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-900 text-teal-400">
                ACTIVITY-LOG
              </span>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                {editingId ? 'Edit Aktivitas' : 'Catat Aktivitas Baru'}
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Tanggal & hari otomatis terisi hari ini, namun dapat diubah ke tanggal sebelumnya.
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
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tanggal
              </label>
              <input
                type="date"
                required
                value={form.tanggal}
                onChange={(e) => handleDateChange(e.target.value)}
                className="w-full px-3.5 py-2 text-xs sm:text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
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
                className="w-full px-3.5 py-2 text-xs sm:text-sm font-medium bg-slate-50 text-slate-700 border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Plant
              </label>
              <select
                value={form.plant}
                onChange={(e) => setForm({ ...form, plant: e.target.value })}
                className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {plantOptions.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Departemen / Divisi */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="text-xs font-semibold text-slate-700">
                  Departemen / Divisi
                </label>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setAddingDept((v) => !v);
                      setManagingDept(false);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:text-teal-900 cursor-pointer"
                  >
                    <FolderPlus className="w-3.5 h-3.5" />
                    <span>Tambah</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setManagingDept((v) => !v);
                      setAddingDept(false);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    <Settings2 className="w-3.5 h-3.5" />
                    <span>Kelola ({deptRecords.length})</span>
                  </button>
                </div>
              </div>

              <select
                value={form.departemen}
                onChange={(e) => setForm({ ...form, departemen: e.target.value })}
                className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {departmentOptions.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>

              {addingDept && (
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={newDeptName}
                    onChange={(e) => setNewDeptName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddDepartment();
                      }
                    }}
                    placeholder="Nama divisi baru..."
                    className="flex-1 px-3 py-1.5 text-xs border border-teal-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  <button
                    type="button"
                    disabled={savingDept}
                    onClick={handleAddDepartment}
                    className="px-3 py-1.5 text-xs font-semibold bg-teal-700 text-white rounded-lg hover:bg-teal-800 disabled:bg-teal-500 cursor-pointer"
                  >
                    {savingDept ? '...' : 'Pakai'}
                  </button>
                </div>
              )}

              {managingDept && (
                <div className="mt-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
                    <span>DAFTAR DIVISI TERSIMPAN</span>
                    <button
                      type="button"
                      onClick={() => setManagingDept(false)}
                      className="text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Tutup
                    </button>
                  </div>
                  {deptRecords.length === 0 ? (
                    <p className="text-xs text-slate-400 py-1">
                      Belum ada divisi tersimpan di database.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {deptRecords.map((dept) => (
                        <span
                          key={dept.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs bg-white border border-slate-300 text-slate-800"
                        >
                          <span>{dept.nama}</span>
                          <button
                            type="button"
                            disabled={deletingDeptId === dept.id}
                            onClick={() => handleDeleteDepartment(dept)}
                            title={`Hapus ${dept.nama}`}
                            className="text-slate-400 hover:text-rose-600 disabled:opacity-40 cursor-pointer"
                          >
                            {deletingDeptId === dept.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Trash2 className="w-3 h-3" />
                            )}
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Kategori Masalah */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="text-xs font-semibold text-slate-700">
                  Kategori Masalah
                </label>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setAddingCat((v) => !v);
                      setManagingCat(false);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:text-teal-900 cursor-pointer"
                  >
                    <FolderPlus className="w-3.5 h-3.5" />
                    <span>Tambah</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setManagingCat((v) => !v);
                      setAddingCat(false);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    <Settings2 className="w-3.5 h-3.5" />
                    <span>Kelola ({catRecords.length})</span>
                  </button>
                </div>
              </div>

              <select
                value={form.kategori}
                onChange={(e) => setForm({ ...form, kategori: e.target.value })}
                className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {categoryOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              {addingCat && (
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCategory();
                      }
                    }}
                    placeholder="Nama kategori baru..."
                    className="flex-1 px-3 py-1.5 text-xs border border-teal-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  <button
                    type="button"
                    disabled={savingCat}
                    onClick={handleAddCategory}
                    className="px-3 py-1.5 text-xs font-semibold bg-teal-700 text-white rounded-lg hover:bg-teal-800 disabled:bg-teal-500 cursor-pointer"
                  >
                    {savingCat ? '...' : 'Pakai'}
                  </button>
                </div>
              )}

              {managingCat && (
                <div className="mt-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
                    <span>DAFTAR KATEGORI TERSIMPAN</span>
                    <button
                      type="button"
                      onClick={() => setManagingCat(false)}
                      className="text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Tutup
                    </button>
                  </div>
                  {catRecords.length === 0 ? (
                    <p className="text-xs text-slate-400 py-1">
                      Belum ada kategori tersimpan di database.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {catRecords.map((cat) => (
                        <span
                          key={cat.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs bg-white border border-slate-300 text-slate-800"
                        >
                          <span>{cat.nama}</span>
                          <button
                            type="button"
                            disabled={deletingCatId === cat.id}
                            onClick={() => handleDeleteCategory(cat)}
                            title={`Hapus ${cat.nama}`}
                            className="text-slate-400 hover:text-rose-600 disabled:opacity-40 cursor-pointer"
                          >
                            {deletingCatId === cat.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Trash2 className="w-3 h-3" />
                            )}
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nama Pelapor
            </label>
            <input
              type="text"
              value={form.pelapor}
              onChange={(e) => setForm({ ...form, pelapor: e.target.value })}
              placeholder="Contoh: Pak Budi (Line Injection 4)"
              className="w-full px-3.5 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Deskripsi Masalah
              </label>
              <textarea
                rows={3}
                value={form.deskripsi}
                onChange={(e) => setForm({ ...form, deskripsi: e.target.value })}
                placeholder="Jelaskan kendala yang terjadi..."
                className="w-full px-3.5 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tindakan
              </label>
              <textarea
                rows={3}
                value={form.tindakan}
                onChange={(e) => setForm({ ...form, tindakan: e.target.value })}
                placeholder="Jelaskan langkah perbaikan / solusi yang dilakukan..."
                className="w-full px-3.5 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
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
              <span>{editingId ? 'Update Aktivitas' : 'Simpan Aktivitas'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Riwayat Inputan */}
      <div className="bg-white border border-slate-300 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-200">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              Riwayat Inputan (<span className="font-mono">{filteredActivities.length}</span>)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Maksimal {ROWS_PER_PAGE} baris per halaman. Filter berdasarkan Plant, Bulan, Tahun, atau rentang tanggal Custom.
            </p>
          </div>

          {/* Kontrol Export PDF: Waktu & Plant */}
          <div className="flex flex-wrap items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg p-2">
            <select
              value={exportScope}
              onChange={(e) => setExportScope(e.target.value)}
              title="Cakupan waktu export PDF"
              className="px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="today">Hari Ini ({formatDateID(todayStr)})</option>
              <option value="daily">Harian (Pilih Tanggal)</option>
              <option value="riwayat">Ikuti Filter Riwayat</option>
            </select>

            {exportScope === 'daily' && (
              <input
                type="date"
                value={exportDate}
                onChange={(e) => setExportDate(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            )}

            <select
              value={exportPlant}
              onChange={(e) => setExportPlant(e.target.value)}
              title="Filter plant untuk export PDF"
              className="px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="ALL">All Plant</option>
              {plantOptions.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-md transition cursor-pointer"
            >
              <FileDown className="w-4 h-4" />
              <span>
                Export PDF (<span className="font-mono">{exportPreviewRows.length}</span>)
              </span>
            </button>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 mr-1">
            <Calendar className="w-4 h-4 text-teal-700" />
            <span>Filter:</span>
          </span>

          <select
            value={selectedPlant}
            onChange={(e) => setSelectedPlant(e.target.value)}
            title="Filter plant riwayat inputan"
            className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
          >
            <option value="ALL">All Plant</option>
            {plantOptions.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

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

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari pelapor, departemen, kategori, plant, deskripsi, atau tindakan..."
            className="w-full pl-9 pr-3.5 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        {loading ? (
          <div className="py-10 text-center font-mono text-xs text-slate-500">
            MEMUAT RIWAYAT AKTIVITAS...
          </div>
        ) : filteredActivities.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 bg-slate-50 rounded-lg border border-dashed border-slate-300">
            Belum ada data aktivitas pada periode atau pencarian ini.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                    <th className="py-2.5 px-3">Tanggal & Hari</th>
                    <th className="py-2.5 px-3">Plant</th>
                    <th className="py-2.5 px-3">Departemen</th>
                    <th className="py-2.5 px-3">Kategori</th>
                    <th className="py-2.5 px-3">Pelapor</th>
                    <th className="py-2.5 px-3">Deskripsi & Tindakan</th>
                    <th className="py-2.5 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {paginatedActivities.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/80 align-top">
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="font-mono font-semibold text-slate-900 block">
                          {formatDateID(item.tanggal)}
                        </span>
                        <span className="text-[11px] text-slate-500">{item.hari || '-'}</span>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-teal-50 text-teal-800 border border-teal-200">
                          {item.plant || '-'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-800 font-medium whitespace-nowrap">
                        {item.departemen || '-'}
                      </td>
                      <td className="py-2.5 px-3 text-slate-800 font-semibold whitespace-nowrap">
                        {item.kategori || '-'}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                        {item.pelapor || '-'}
                      </td>
                      <td className="py-2.5 px-3 min-w-[220px]">
                        <p className="font-semibold text-slate-900">
                          {item.deskripsi || '-'}
                        </p>
                        {item.tindakan && (
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Tindakan: {item.tindakan}
                          </p>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleEdit(item)}
                            title="Edit"
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded-md transition cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            title="Hapus"
                            className="p-1.5 text-slate-500 hover:text-rose-700 hover:bg-rose-50 rounded-md transition cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Kontrol Pagination (Max 10 baris / halaman) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 text-xs text-slate-600">
              <div>
                Menampilkan{' '}
                <span className="font-mono font-semibold text-slate-900">
                  {rangeStart}–{rangeEnd}
                </span>{' '}
                dari{' '}
                <span className="font-mono font-semibold text-slate-900">
                  {filteredActivities.length}
                </span>{' '}
                data (Halaman{' '}
                <span className="font-mono font-semibold text-slate-900">
                  {currentPage}
                </span>{' '}
                / <span className="font-mono">{totalPages}</span>)
              </div>

              {totalPages > 1 && (
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 font-semibold hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Prev</span>
                  </button>

                  {pageNumbers.map((pageNum, index) => {
                    const prevNum = pageNumbers[index - 1];
                    const showEllipsis = prevNum && pageNum - prevNum > 1;
                    return (
                      <React.Fragment key={pageNum}>
                        {showEllipsis && (
                          <span className="px-1.5 font-mono text-slate-400">
                            ...
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => setCurrentPage(pageNum)}
                          className={`min-w-[32px] px-2.5 py-1.5 rounded-md font-mono font-semibold transition cursor-pointer ${
                            currentPage === pageNum
                              ? 'bg-slate-900 text-white'
                              : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          {pageNum}
                        </button>
                      </React.Fragment>
                    );
                  })}

                  <button
                    type="button"
                    disabled={currentPage === totalPages}
                    onClick={() =>
                      setCurrentPage((p) => Math.min(totalPages, p + 1))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 font-semibold hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Hapus Aktivitas?"
        message="Data aktivitas ini akan dihapus permanen."
        detail={
          deleteTarget
            ? `${formatDateID(deleteTarget.tanggal)} / ${deleteTarget.kategori || '-'} / ${deleteTarget.deskripsi || ''}`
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