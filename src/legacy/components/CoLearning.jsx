import React, { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import {
  createRoom,
  findRoomByCode,
  joinRoom,
  leaveRoom,
  listMembers,
  getDisplayName,
  setDisplayName,
  nameFromId,
} from '../cloud.js';

export default function CoLearning({ userId }) {
  const [name, setName] = useState(getDisplayName());
  const [onlineCount, setOnlineCount] = useState(1);
  const [room, setRoom] = useState(null);
  const [members, setMembers] = useState([]);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  // Lobby presence — wer ist gerade online
  useEffect(() => {
    const channel = supabase.channel('flowly-lobby', {
      config: { presence: { key: userId } },
    });
    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        setOnlineCount(Object.keys(state).length);
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({ name, online_at: new Date().toISOString() });
        }
      });
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, name]);

  // Raum-Mitglieder per Realtime
  useEffect(() => {
    if (!room) return;
    listMembers(room.id).then(setMembers);
    const ch = supabase
      .channel('room:' + room.id)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'room_members', filter: `room_id=eq.${room.id}` },
        () => listMembers(room.id).then(setMembers),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [room]);

  const handleCreate = useCallback(async () => {
    setBusy(true);
    setErr('');
    try {
      const r = await createRoom(name + 's Raum', userId);
      setRoom(r);
    } catch (e) {
      setErr(e.message);
    }
    setBusy(false);
  }, [name, userId]);

  const handleJoin = useCallback(async () => {
    if (!code.trim()) return;
    setBusy(true);
    setErr('');
    try {
      const r = await findRoomByCode(code);
      if (!r) {
        setErr('Raum nicht gefunden');
      } else {
        await joinRoom(r.id, userId, name);
        setRoom(r);
        setCode('');
      }
    } catch (e) {
      setErr(e.message);
    }
    setBusy(false);
  }, [code, userId, name]);

  const handleLeave = useCallback(async () => {
    if (!room) return;
    await leaveRoom(room.id, userId);
    setRoom(null);
    setMembers([]);
  }, [room, userId]);

  const handleNameBlur = (e) => {
    const v = e.target.value.trim() || getDisplayName();
    setDisplayName(v);
    setName(v);
  };

  return (
    <div className="sec">
      <div className="sec-hd">
        <h2>🟢 Online — lern mit anderen</h2>
        <small>{onlineCount} gerade online</small>
      </div>

      <div style={{ display: 'flex', gap: '.6rem', alignItems: 'center', marginBottom: '.8rem', flexWrap: 'wrap' }}>
        <input
          defaultValue={name}
          onBlur={handleNameBlur}
          placeholder="Dein Name"
          style={{
            background: 'var(--s2)', border: '1px solid var(--s3)', borderRadius: 6,
            padding: '.4rem .6rem', color: 'var(--t1)', fontSize: '.72rem', width: 160,
          }}
        />
        {!room ? (
          <>
            <button className="btn btn-am" disabled={busy} onClick={handleCreate}>+ Raum erstellen</button>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Code (z.B. AB12CD)"
              style={{
                background: 'var(--s2)', border: '1px solid var(--s3)', borderRadius: 6,
                padding: '.4rem .6rem', color: 'var(--t1)', fontSize: '.72rem', width: 140, textTransform: 'uppercase',
              }}
            />
            <button className="btn btn-s" disabled={busy || !code.trim()} onClick={handleJoin}>Beitreten</button>
          </>
        ) : (
          <>
            <div style={{ fontSize: '.72rem', color: 'var(--t2)' }}>
              Raum <strong style={{ color: 'var(--amh)' }}>{room.code}</strong> · {members.length} dabei
            </div>
            <button className="btn btn-s" onClick={handleLeave}>Verlassen</button>
          </>
        )}
        {err && <div style={{ fontSize: '.66rem', color: 'var(--rd)' }}>{err}</div>}
      </div>

      {room && (
        <div className="live-row">
          {members.map((m) => (
            <div className="live-chip" key={m.user_id}>
              <div className="live-dot"></div>
              <div>
                <div style={{ fontWeight: 500, color: 'var(--t1)' }}>{(m.name && !/^Lernender\b/i.test(m.name)) ? m.name : nameFromId(m.user_id)}{m.user_id === userId ? ' (du)' : ''}</div>
                <div style={{ fontSize: '.61rem', color: 'var(--t3)' }}>im Raum</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
