import { supabase } from '../config/supabaseClient';

export async function fetchUserSettings(userId) {
  const { data, error } = await supabase
    .from('user_settings')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw error;
  return data || { user_id: userId, gaji_pokok: 0, vault_pin: '' };
}

export async function upsertUserSettings(userId, payload) {
  const { data, error } = await supabase
    .from('user_settings')
    .upsert(
      {
        user_id: userId,
        gaji_pokok: Number(payload.gaji_pokok) || 0,
        vault_pin: payload.vault_pin ?? '',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    )
    .select()
    .single();

  if (error) throw error;
  return data;
}