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

const FIRST_NAMES = [
  'Max','Lena','Tim','Anna','Tom','Lea','Finn','Mia','Jonas','Emma',
  'Noah','Lara','Paul','Hannah','Elias','Sophie','Lukas','Marie','Felix',
  'Clara','Ben','Mila','Julian','Nele','David','Lina','Leon','Emily',
  'Moritz','Johanna','Niklas','Sarah','Jakob','Laura','Luca','Lisa',
  'Simon','Katharina','Jan','Vanessa','Matteo','Jana','Philipp','Tina',
  'Aaron','Nina','Samuel','Melanie','Rafael','Julia',
];

function hashStr(s) {
  let h = 0;
  for (let i = 0; i < (s || '').length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

const LAST_INITIALS = 'ABCDEFGHIJKLMNPRSTVWZ';

export function nameFromId(id) {
  const h = hashStr(id || 'anon');
  const first = FIRST_NAMES[h % FIRST_NAMES.length];
  const last = LAST_INITIALS[(h >>> 8) % LAST_INITIALS.length];
  return `${first} ${last}.`;
}

function randomName() {
  const first = FIRST_NAMES[Math.floor(Math.random() * FIRST_NAMES.length)];
  const last = LAST_INITIALS[Math.floor(Math.random() * LAST_INITIALS.length)];
  return `${first} ${last}.`;
}

export function getDisplayName() {
  let n = localStorage.getItem(NAME_KEY);
  if (!n) {
    n = randomName();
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

// ---------- Presence (user_status) ----------
export async function setOnline(userId, displayName) {
  const { error } = await supabase
    .from('user_status')
    .upsert(
      {
        user_id: userId,
        display_name: displayName ?? getDisplayName(),
        is_online: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    );
  if (error) console.warn('setOnline', error);
}

export async function setOffline(userId) {
  const { error } = await supabase
    .from('user_status')
    .update({ is_online: false, updated_at: new Date().toISOString() })
    .eq('user_id', userId);
  if (error) console.warn('setOffline', error);
}

export async function setCurrentSubject(userId, subject) {
  const { error } = await supabase
    .from('user_status')
    .upsert(
      {
        user_id: userId,
        display_name: getDisplayName(),
        is_online: true,
        current_subject_id: subject?.id ?? null,
        current_subject_name: subject?.title ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    );
  if (error) console.warn('setCurrentSubject', error);
}

export async function fetchOnlineUsers() {
  const { data, error } = await supabase
    .from('user_status')
    .select('user_id, display_name, is_online, current_subject_id, current_subject_name, updated_at')
    .eq('is_online', true)
    .order('updated_at', { ascending: false });
  if (error) {
    console.warn('fetchOnlineUsers', error);
    return [];
  }
  return data || [];
}

export async function requestConnection({ senderId, receiverId, subjectId, subjectName }) {
  const { error } = await supabase.from('connections').insert({
    user_id_sender: senderId,
    user_id_receiver: receiverId,
    subject_id: subjectId ?? null,
    subject_name: subjectName ?? null,
    status: 'pending',
  });
  if (error) throw error;
}

export async function fetchIncomingRequests(userId) {
  const { data, error } = await supabase
    .from('connections')
    .select('id, user_id_sender, subject_id, subject_name, status, created_at')
    .eq('user_id_receiver', userId)
    .eq('status', 'pending')
    .order('created_at', { ascending: false });
  if (error) {
    console.warn('fetchIncomingRequests', error);
    return [];
  }
  return data || [];
}

export async function acceptConnection(id) {
  const { error } = await supabase
    .from('connections')
    .update({ status: 'accepted' })
    .eq('id', id);
  if (error) throw error;
}

export async function declineConnection(id) {
  const { error } = await supabase
    .from('connections')
    .update({ status: 'declined' })
    .eq('id', id);
  if (error) throw error;
}

// Parse "🔗 CODE · Subject" from subject_name
export function parseRoomCode(subjectName) {
  if (!subjectName) return null;
  const m = subjectName.match(/🔗\s*([A-Z0-9]{4,8})\b/i);
  return m ? m[1].toUpperCase() : null;
}


