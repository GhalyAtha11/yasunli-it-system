import { supabase } from '../config/supabaseClient';

const DEFAULT_CATEGORIES = [
  'Hardware',
  'Software',
  'Network',
  'Printer / Barcode',
  'CCTV / Access',
  'Lainnya',
];

const DEFAULT_DEPARTMENTS = [
  'Production',
  'PPIC',
  'Warehouse',
  'QC',
  'Engineering',
  'HRD / GA',
];

export async function fetchActivities(userId) {
  const { data, error } = await supabase
    .from('activities')
    .select('*')
    .eq('user_id', userId)
    .order('tanggal', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function createActivity(userId, payload) {
  const { data, error } = await supabase
    .from('activities')
    .insert([{ ...payload, user_id: userId }])
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function updateActivity(id, userId, payload) {
  const { data, error } = await supabase
    .from('activities')
    .update({ ...payload, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', userId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function deleteActivity(id, userId) {
  const { error } = await supabase
    .from('activities')
    .delete()
    .eq('id', id)
    .eq('user_id', userId);

  if (error) throw error;
  return true;
}

// --- KATEGORI MASALAH DINAMIS ---
export async function ensureActivityCategories(userId) {
  const { data: existing, error } = await supabase
    .from('activity_categories')
    .select('*')
    .eq('user_id', userId)
    .order('nama_kategori', { ascending: true });

  if (error) throw error;
  if (existing && existing.length > 0) return existing;

  const { error: upsertError } = await supabase
    .from('activity_categories')
    .upsert(
      DEFAULT_CATEGORIES.map((nama_kategori) => ({
        user_id: userId,
        nama_kategori,
      })),
      { onConflict: 'user_id,nama_kategori', ignoreDuplicates: true }
    );

  if (upsertError) throw upsertError;

  const { data: afterUpsert, error: fetchAfterError } = await supabase
    .from('activity_categories')
    .select('*')
    .eq('user_id', userId)
    .order('nama_kategori', { ascending: true });

  if (fetchAfterError) throw fetchAfterError;
  return afterUpsert || [];
}

export async function createActivityCategory(userId, namaKategori) {
  const trimmed = namaKategori.trim();
  if (!trimmed) throw new Error('Nama kategori tidak boleh kosong.');

  const { data, error } = await supabase
    .from('activity_categories')
    .insert([{ user_id: userId, nama_kategori: trimmed }])
    .select()
    .single();

  if (error) throw error;
  return data;
}

// --- DEPARTEMEN / DIVISI DINAMIS ---
export async function ensureActivityDepartments(userId) {
  const { data: existing, error } = await supabase
    .from('activity_departments')
    .select('*')
    .eq('user_id', userId)
    .order('nama_departemen', { ascending: true });

  if (error) throw error;
  if (existing && existing.length > 0) return existing;

  const { error: upsertError } = await supabase
    .from('activity_departments')
    .upsert(
      DEFAULT_DEPARTMENTS.map((nama_departemen) => ({
        user_id: userId,
        nama_departemen,
      })),
      { onConflict: 'user_id,nama_departemen', ignoreDuplicates: true }
    );

  if (upsertError) throw upsertError;

  const { data: afterUpsert, error: fetchAfterError } = await supabase
    .from('activity_departments')
    .select('*')
    .eq('user_id', userId)
    .order('nama_departemen', { ascending: true });

  if (fetchAfterError) throw fetchAfterError;
  return afterUpsert || [];
}

export async function createActivityDepartment(userId, namaDepartemen) {
  const trimmed = namaDepartemen.trim();
  if (!trimmed) throw new Error('Nama departemen / divisi tidak boleh kosong.');

  const { data, error } = await supabase
    .from('activity_departments')
    .insert([{ user_id: userId, nama_departemen: trimmed }])
    .select()
    .single();

  if (error) throw error;
  return data;
}