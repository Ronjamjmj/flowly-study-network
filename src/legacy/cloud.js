// Lovable Cloud helpers for anonymous progress sync + co-learning rooms
import { supabase } from '@/integrations/supabase/client';

const UID_KEY = 'flowly_uid';
const NAME_KEY = 'flowly_name';

export function getAnonUserId() {
  let id = localStorage.getItem(UID_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(UID_KEY, id);
  }
  return id;
}

export function getDisplayName() {
  let n = localStorage.getItem(NAME_KEY);
  if (!n) {
    n = 'Lernender ' + Math.floor(Math.random() * 9000 + 1000);
    localStorage.setItem(NAME_KEY, n);
  }
  return n;
}
export function setDisplayName(n) {
  localStorage.setItem(NAME_KEY, n);
}

export async function loadProgress(userId) {
  const { data, error } = await supabase
    .from('user_progress')
    .select('subjects, gami')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) {
    console.warn('loadProgress', error);
    return null;
  }
  return data;
}

export async function saveProgress(userId, subjects, gami) {
  const { error } = await supabase
    .from('user_progress')
    .upsert(
      {
        user_id: userId,
        display_name: getDisplayName(),
        subjects,
        gami,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    );
  if (error) console.warn('saveProgress', error);
}

function genCode() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

export async function createRoom(name, ownerId) {
  const code = genCode();
  const { data, error } = await supabase
    .from('learning_rooms')
    .insert({ code, name, owner_id: ownerId })
    .select()
    .single();
  if (error) throw error;
  await joinRoom(data.id, ownerId, getDisplayName());
  return data;
}

export async function findRoomByCode(code) {
  const { data, error } = await supabase
    .from('learning_rooms')
    .select('*')
    .eq('code', code.toUpperCase().trim())
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function joinRoom(roomId, userId, name) {
  const { error } = await supabase
    .from('room_members')
    .upsert({ room_id: roomId, user_id: userId, name }, { onConflict: 'room_id,user_id' });
  if (error) throw error;
}

export async function leaveRoom(roomId, userId) {
  await supabase.from('room_members').delete().match({ room_id: roomId, user_id: userId });
}

export async function listMembers(roomId) {
  const { data, error } = await supabase
    .from('room_members')
    .select('user_id, name, joined_at')
    .eq('room_id', roomId)
    .order('joined_at', { ascending: true });
  if (error) throw error;
  return data || [];
}
