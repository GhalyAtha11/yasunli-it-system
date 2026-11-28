import { supabase } from '../config/supabaseClient';

export async function fetchAttendance(userId) {
  const { data, error } = await supabase
    .from('attendance')
    .select('*')
    .eq('user_id', userId)
    .order('tanggal', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function createAttendance(userId, payload) {
  const { data, error } = await supabase
    .from('attendance')
    .insert([{ ...payload, user_id: userId }])
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function updateAttendance(id, userId, payload) {
  const { data, error } = await supabase
    .from('attendance')
    .update({ ...payload, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', userId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function deleteAttendance(id, userId) {
  const { error } = await supabase
    .from('attendance')
    .delete()
    .eq('id', id)
    .eq('user_id', userId);

  if (error) throw error;
  return true;
}