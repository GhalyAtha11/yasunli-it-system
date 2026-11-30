import React, { useEffect, useMemo, useState, useCallback } from 'react';
import {
  Lock,
  Unlock,
  Plus,
  Pencil,
  Trash2,
  Copy,
  Check,
  Search,
  Pin,
  X,
  Loader2,
  FolderPlus,
} from 'lucide-react';
import {
  createNote,
  deleteNote,
  fetchNotes,
  updateNote,
} from '../services/notesService';
import ConfirmModal from '../components/ConfirmModal';

const DEFAULT_CATEGORIES = [
  'Kredensial / Akun',
  'IP & Jaringan',
  'Panduan IT',
  'Umum',
];

function createEmptyNoteForm(defaultCategory = 'Umum') {
  return {
    judul: '',
    category: defaultCategory,
    customCategory: '',
    content: '',
    is_pinned: false,
  };
}

export default function NotesPage({ userId, vaultPin = '', onGoSettings }) {
  const normalizedPin = String(vaultPin || '').trim();
  const hasPin = normalizedPin.length > 0;

  const [unlocked, setUnlocked] = useState(!hasPin);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(() => createEmptyNoteForm('Kredensial / Akun'));
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [alert, setAlert] = useState({ type: '', text: '' });

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!hasPin) {
      setUnlocked(true);
      setPinError('');
    }
  }, [hasPin]);

  const loadNotes = useCallback(async () => {
    if (!unlocked) return;
    setLoading(true);
    try {
      const data = await fetchNotes(userId);
      setNotes(Array.isArray(data) ? data : []);
    } catch (err) {
      setAlert({
        type: 'error',
        text: err.message || 'Gagal memuat catatan.',
      });
    } finally {
      setLoading(false);
    }
  }, [userId, unlocked]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const categories = useMemo(() => {
    const set = new Set(DEFAULT_CATEGORIES);
    notes.forEach((n) => {
      if (n.category && String(n.category).trim()) {
        set.add(String(n.category).trim());
      }
    });
    return Array.from(set);
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((note) => {
      const matchCat =
        selectedCategory === 'Semua' || note.category === selectedCategory;
      if (!matchCat) return false;
      if (!q) return true;
      const noteTitle = note.judul || note.title || '';
      return (
        noteTitle.toLowerCase().includes(q) ||
        (note.content || '').toLowerCase().includes(q) ||
        (note.category || '').toLowerCase().includes(q)
      );
    });
  }, [notes, selectedCategory, searchQuery]);

  const handleUnlockSubmit = (e) => {
    e.preventDefault();
    if (pinInput.trim() === normalizedPin) {
      setUnlocked(true);
      setPinInput('');
      setPinError('');
    } else {
      setPinError('PIN salah. Periksa kembali PIN keamanan di menu Setting.');
    }
  };

  const handleLockVault = () => {
    if (!hasPin) return;
    setUnlocked(false);
    setPinInput('');
    setPinError('');
    setEditingId(null);
    setForm(createEmptyNoteForm(categories[0] || 'Umum'));
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(createEmptyNoteForm(categories[0] || 'Umum'));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setAlert({ type: '', text: '' });

    const finalCategory =
      form.category === '__NEW__'
        ? form.customCategory.trim() || 'Umum'
        : form.category.trim() || 'Umum';

    if (!form.judul.trim()) {
      setAlert({ type: 'error', text: 'Judul catatan wajib diisi.' });
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        judul: form.judul.trim(),
        category: finalCategory,
        content: form.content,
        is_pinned: form.is_pinned,
      };

      if (editingId) {
        await updateNote(editingId, userId, payload);
        setAlert({ type: 'success', text: 'Catatan berhasil diperbarui.' });
      } else {
        await createNote(userId, payload);
        setAlert({ type: 'success', text: 'Catatan berhasil disimpan.' });
      }

      resetForm();
      await loadNotes();
    } catch (err) {
      setAlert({
        type: 'error',
        text: err.message || 'Gagal menyimpan catatan.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (note) => {
    setEditingId(note.id);
    setForm({
      judul: note.judul || note.title || '',
      category: note.category || 'Umum',
      customCategory: '',
      content: note.content || '',
      is_pinned: Boolean(note.is_pinned),
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const executeDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteNote(deleteTarget.id, userId);
      if (editingId === deleteTarget.id) resetForm();
      setAlert({ type: 'success', text: 'Catatan berhasil dihapus.' });
      setDeleteTarget(null);
      await loadNotes();
    } catch (err) {
      setAlert({
        type: 'error',
        text: err.message || 'Gagal menghapus catatan.',
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleCopyContent = async (note) => {
    const noteTitle = note.judul || note.title || '';
    const textToCopy = note.content || noteTitle;
    if (!textToCopy) return;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopiedId(note.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setAlert({ type: 'error', text: 'Gagal menyalin ke clipboard.' });
    }
  };

  // Layar Kunci PIN Vault
  if (hasPin && !unlocked) {
    return (
      <div className="max-w-md mx-auto mt-6 bg-white border border-slate-300 border-t-4 border-t-amber-500 rounded-xl p-6 text-center space-y-4">
        <div className="w-12 h-12 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-900 text-amber-400">
            VAULT-LOCKED
          </span>
          <h2 className="text-base font-bold text-slate-900 mt-2">Vault Catatan Terkunci</h2>
          <p className="text-xs text-slate-500 mt-1">
            Masukkan PIN keamanan dari menu Setting untuk membuka catatan teknis & kredensial.
          </p>
        </div>

        {pinError && (
          <div className="text-xs bg-rose-50 text-rose-800 border border-rose-300 rounded-lg px-3.5 py-2">
            {pinError}
          </div>
        )}

        <form onSubmit={handleUnlockSubmit} className="space-y-3">
          <input
            type="password"
            autoFocus
            value={pinInput}
            onChange={(e) => {
              setPinInput(e.target.value);
              if (pinError) setPinError('');
            }}
            placeholder="PIN VAULT"
            className="w-full px-3.5 py-2.5 text-sm font-mono text-center tracking-[0.35em] border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold rounded-lg transition cursor-pointer"
          >
            <Unlock className="w-4 h-4" />
            <span>Buka Vault</span>
          </button>
        </form>

        {onGoSettings && (
          <button
            type="button"
            onClick={onGoSettings}
            className="text-xs font-medium text-slate-500 hover:text-teal-700 underline cursor-pointer"
          >
            Ubah atau hapus PIN di Setting
          </button>
        )}
      </div>
    );
  }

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

      {/* Form Input / Edit Catatan */}
      <div className="bg-white border border-slate-300 rounded-xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-900 text-teal-400">
                NOTES-VAULT
              </span>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                {editingId ? 'Edit Catatan' : 'Tambah Catatan Baru'}
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Simpan IP perangkat, kredensial teknis, langkah troubleshooting, atau catatan IT Plant 3.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 border border-slate-300 px-3 py-1.5 rounded-lg cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Batal</span>
              </button>
            )}
            {hasPin && (
              <button
                type="button"
                onClick={handleLockVault}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-300 px-3 py-1.5 rounded-lg transition cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Kunci Vault</span>
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Judul Catatan
              </label>
              <input
                type="text"
                required
                value={form.judul}
                onChange={(e) => setForm({ ...form, judul: e.target.value })}
                placeholder="Contoh: IP Switch Line 3 / Akun Printer Server / Router"
                className="w-full px-3.5 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kategori
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                <option value="__NEW__">+ Kategori Baru...</option>
              </select>
            </div>
          </div>

          {form.category === '__NEW__' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Kategori Baru
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={form.customCategory}
                  onChange={(e) =>
                    setForm({ ...form, customCategory: e.target.value })
                  }
                  placeholder="Contoh: CCTV, Access Point, ERP, dll."
                  className="w-full pl-9 pr-3.5 py-2 text-xs sm:text-sm border border-teal-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
                <FolderPlus className="w-4 h-4 text-teal-700 absolute left-3 top-1/2 -translate-y-1/2" />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Isi / Detail Catatan
            </label>
            <textarea
              rows={4}
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              placeholder="Tulis detail IP, username/password, langkah pengecekan, atau catatan teknis..."
              className="w-full px-3.5 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={form.is_pinned}
                onChange={(e) => setForm({ ...form, is_pinned: e.target.checked })}
                className="w-4 h-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              <span className="inline-flex items-center gap-1">
                <Pin className="w-3.5 h-3.5 text-amber-600" />
                <span>Sematkan di paling atas (Pin)</span>
              </span>
            </label>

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
              <span>{editingId ? 'Update Catatan' : 'Simpan Catatan'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Daftar Catatan, Filter Kategori & Pencarian */}
      <div className="bg-white border border-slate-300 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm sm:text-base font-bold text-slate-900">
            Daftar Catatan (<span className="font-mono">{filteredNotes.length}</span>)
          </h2>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari judul atau isi..."
              className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {['Semua', ...categories].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-md font-semibold transition cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="py-10 text-center font-mono text-xs text-slate-500">
            MEMUAT CATATAN...
          </div>
        ) : filteredNotes.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 bg-slate-50 rounded-lg border border-dashed border-slate-300">
            Belum ada catatan yang cocok dengan filter atau pencarian.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredNotes.map((note) => {
              const noteTitle = note.judul || note.title || '';
              return (
                <div
                  key={note.id}
                  className="border border-slate-300 rounded-xl p-4 bg-slate-50/50 hover:bg-white transition flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2.5 py-0.5 rounded text-[11px] font-mono font-semibold bg-teal-50 text-teal-800 border border-teal-200">
                          {note.category || 'Umum'}
                        </span>
                        {note.is_pinned && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                            <Pin className="w-3 h-3" />
                            <span>PINNED</span>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCopyContent(note)}
                          title="Salin isi catatan"
                          className="p-1.5 text-slate-500 hover:text-teal-700 hover:bg-teal-50 rounded-md transition cursor-pointer"
                        >
                          {copiedId === note.id ? (
                            <Check className="w-4 h-4 text-emerald-700" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEdit(note)}
                          title="Edit"
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded-md transition cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(note)}
                          title="Hapus"
                          className="p-1.5 text-slate-500 hover:text-rose-700 hover:bg-rose-50 rounded-md transition cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <h3 className="text-sm font-bold text-slate-900">{noteTitle}</h3>

                    {note.content && (
                      <pre className="text-xs font-mono text-slate-700 whitespace-pre-wrap bg-white border border-slate-200 rounded-lg p-3">
                        {note.content}
                      </pre>
                    )}
                  </div>

                  <p className="text-[11px] font-mono text-slate-400">
                    Update:{' '}
                    {note.updated_at
                      ? new Date(note.updated_at).toLocaleString('id-ID', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                          hour12: false,
                        })
                      : '-'}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Hapus Catatan?"
        message="Catatan ini akan dihapus permanen dari database."
        detail={
          deleteTarget
            ? `${deleteTarget.judul || deleteTarget.title || ''} (${deleteTarget.category || 'Umum'})`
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