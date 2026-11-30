import { supabase } from '../config/supabaseClient';

export async function fetchNotes(userId) {
  const { data, error } = await supabase
    .from('notes')
    .select('*')
    .eq('user_id', userId)
    .order('is_pinned', { ascending: false })
    .order('updated_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function createNote(userId, payload) {
  const nowIso = new Date().toISOString();
  const judulValue = (payload.judul ?? payload.title ?? '').trim();

  const { data, error } = await supabase
    .from('notes')
    .insert([
      {
        user_id: userId,
        judul: judulValue,
        category: payload.category || 'Umum',
        content: payload.content || '',
        is_pinned: Boolean(payload.is_pinned),
        created_at: nowIso,
        updated_at: nowIso,
      },
    ])
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function updateNote(noteId, userId, payload) {
  const judulValue = (payload.judul ?? payload.title ?? '').trim();

  const { data, error } = await supabase
    .from('notes')
    .update({
      judul: judulValue,
      category: payload.category || 'Umum',
      content: payload.content || '',
      is_pinned: Boolean(payload.is_pinned),
      updated_at: new Date().toISOString(),
    })
    .eq('id', noteId)
    .eq('user_id', userId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function deleteNote(noteId, userId) {
  const { error } = await supabase
    .from('notes')
    .delete()
    .eq('id', noteId)
    .eq('user_id', userId);

  if (error) throw error;
  return true;
}