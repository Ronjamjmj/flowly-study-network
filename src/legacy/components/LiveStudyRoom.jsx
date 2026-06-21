import { useEffect, useState, useCallback } from 'react';
import { Users, BookOpen, UserPlus, Circle, Loader2, X, Copy, Check, Inbox, DoorOpen } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import {
  fetchOnlineUsers,
  requestConnection,
  getDisplayName,
  nameFromId,
  createRoom,
  findRoomByCode,
  joinRoom,
  listMembers,
  leaveRoom,
  fetchIncomingRequests,
  acceptConnection,
  declineConnection,
  parseRoomCode,
} from '../cloud.js';

function initials(name) {
  return (name || 'U')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function gradientFor(id) {
  const palettes = [
    'from-indigo-500 to-fuchsia-500',
    'from-emerald-500 to-teal-500',
    'from-amber-500 to-rose-500',
    'from-sky-500 to-violet-500',
    'from-pink-500 to-orange-500',
  ];
  const i = (id?.charCodeAt(0) || 0) % palettes.length;
  return palettes[i];
}

export default function LiveStudyRoom({ userId, currentSubject }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState({});
  const [activeRoom, setActiveRoom] = useState(null); // { id, code, name, partner }
  const [members, setMembers] = useState([]);
  const [copied, setCopied] = useState(false);
  const [incoming, setIncoming] = useState([]);
  const [acceptingId, setAcceptingId] = useState(null);
  const [acceptErr, setAcceptErr] = useState('');
  const [startingSolo, setStartingSolo] = useState(false);
  const [inviteState, setInviteState] = useState({}); // { [userId]: 'sending'|'sent'|'error' }
  const [inviteErr, setInviteErr] = useState('');

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const list = await fetchOnlineUsers();
      if (alive) {
        setUsers(list);
        setLoading(false);
      }
    };
    load();

    const ch = supabase
      .channel('user_status_live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'user_status' },
        () => load(),
      )
      .subscribe();

    const iv = setInterval(load, 20_000);

    return () => {
      alive = false;
      clearInterval(iv);
      supabase.removeChannel(ch);
    };
  }, []);

  // Incoming connection requests for this user
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const list = await fetchIncomingRequests(userId);
      if (alive) setIncoming(list);
    };
    load();
    const ch = supabase
      .channel('connections_in:' + userId)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'connections', filter: `user_id_receiver=eq.${userId}` },
        () => load(),
      )
      .subscribe();
    const iv = setInterval(load, 15_000);
    return () => {
      alive = false;
      clearInterval(iv);
      supabase.removeChannel(ch);
    };
  }, [userId]);

  // Subscribe to room members when a room is active
  useEffect(() => {
    if (!activeRoom) return;
    listMembers(activeRoom.id).then(setMembers);
    const ch = supabase
      .channel('room_live:' + activeRoom.id)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'room_members', filter: `room_id=eq.${activeRoom.id}` },
        () => listMembers(activeRoom.id).then(setMembers),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [activeRoom]);

  const onConnect = async (receiver) => {
    if (pending[receiver.user_id]) return;
    setPending((p) => ({ ...p, [receiver.user_id]: 'opening' }));
    try {
      const subjectName = currentSubject?.title || receiver.current_subject_name || 'Lernsession';
      const room = await createRoom(`Lernraum · ${subjectName}`, userId);
      const partnerName = receiver.display_name && !/^Lernender\b/i.test(receiver.display_name)
        ? receiver.display_name
        : nameFromId(receiver.user_id);
      setActiveRoom({ ...room, partner: partnerName, invitee: receiver, subjectName });
      setPending((p) => ({ ...p, [receiver.user_id]: 'in-room' }));
    } catch (e) {
      console.error('createRoom', e);
      setPending((p) => ({ ...p, [receiver.user_id]: 'error' }));
    }
  };

  const startSolo = async () => {
    if (startingSolo || activeRoom) return;
    setStartingSolo(true);
    try {
      const subjectName = currentSubject?.title || 'Lernsession';
      const room = await createRoom(`Lernraum · ${subjectName}`, userId);
      setActiveRoom({ ...room, partner: null, invitee: null, subjectName });
    } catch (e) {
      console.error('startSolo', e);
    }
    setStartingSolo(false);
  };

  const sendInviteFromRoom = async (receiver) => {
    if (!activeRoom || !receiver) return;
    const rid = receiver.user_id;
    if (inviteState[rid] === 'sending' || inviteState[rid] === 'sent') return;
    setInviteErr('');
    setInviteState((s) => ({ ...s, [rid]: 'sending' }));
    try {
      await requestConnection({
        senderId: userId,
        receiverId: rid,
        subjectId: currentSubject?.id,
        subjectName: `🔗 ${activeRoom.code} · ${activeRoom.subjectName || 'Lernsession'}`,
      });
      setInviteState((s) => ({ ...s, [rid]: 'sent' }));
      const partnerName = receiver.display_name && !/^Lernender\b/i.test(receiver.display_name)
        ? receiver.display_name
        : nameFromId(rid);
      setActiveRoom((r) => r ? { ...r, partner: partnerName, invitee: receiver } : r);
    } catch (e) {
      console.error('sendInvite', e);
      setInviteErr(e.message || 'Anfrage fehlgeschlagen');
      setInviteState((s) => ({ ...s, [rid]: 'error' }));
    }
  };

  const acceptIncoming = useCallback(async (req) => {
    if (acceptingId) return;
    setAcceptErr('');
    setAcceptingId(req.id);
    try {
      const code = parseRoomCode(req.subject_name);
      if (!code) throw new Error('Kein Raum-Code in der Anfrage');
      const room = await findRoomByCode(code);
      if (!room) throw new Error('Raum nicht mehr verfügbar');
      await joinRoom(room.id, userId, getDisplayName());
      await acceptConnection(req.id);
      const partnerName = nameFromId(req.user_id_sender);
      setActiveRoom({ ...room, partner: partnerName });
    } catch (e) {
      console.error('acceptIncoming', e);
      setAcceptErr(e.message || 'Beitritt fehlgeschlagen');
    }
    setAcceptingId(null);
  }, [acceptingId, userId]);

  const declineIncoming = useCallback(async (req) => {
    try { await declineConnection(req.id); } catch (e) { console.warn(e); }
    setIncoming((list) => list.filter((r) => r.id !== req.id));
  }, []);

  const closeRoom = async () => {
    if (activeRoom) {
      try { await leaveRoom(activeRoom.id, userId); } catch {}
    }
    setActiveRoom(null);
    setMembers([]);
    setCopied(false);
  };

  const copyCode = async () => {
    if (!activeRoom) return;
    try {
      await navigator.clipboard.writeText(activeRoom.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };


  const others = users.filter((u) => u.user_id !== userId);
  const me = users.find((u) => u.user_id === userId);

  return (
    <section className="rounded-3xl bg-white/70 backdrop-blur p-6 shadow-sm border border-slate-200/60">
      <header className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 grid place-items-center text-white">
            <Users size={20} />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-slate-900">Live-Lernraum</h3>
            <p className="text-sm text-slate-500">
              {loading
                ? 'Lade Lernende…'
                : `${others.length} ${others.length === 1 ? 'Lernender' : 'Lernende'} gerade online`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={startSolo}
            disabled={startingSolo || !!activeRoom}
            className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full bg-slate-900 text-white hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-500"
          >
            {startingSolo ? <Loader2 size={12} className="animate-spin" /> : <DoorOpen size={12} />}
            Allein starten
          </button>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-full">
            <Circle size={8} className="fill-emerald-500 text-emerald-500" />
            {me ? 'Du bist sichtbar' : 'Verbinde…'}
          </span>
        </div>
      </header>

      {incoming.length > 0 && (
        <div className="mb-5 rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4">
          <div className="flex items-center gap-2 mb-3">
            <Inbox size={16} className="text-indigo-600" />
            <h4 className="text-sm font-semibold text-indigo-900">
              {incoming.length} {incoming.length === 1 ? 'neue Anfrage' : 'neue Anfragen'}
            </h4>
          </div>
          <div className="space-y-2">
            {incoming.map((req) => {
              const fromName = nameFromId(req.user_id_sender);
              const code = parseRoomCode(req.subject_name);
              const subject = (req.subject_name || '').replace(/^🔗\s*[A-Z0-9]+\s*·\s*/i, '') || 'Lernsession';
              const busy = acceptingId === req.id;
              return (
                <div
                  key={req.id}
                  className="flex items-center gap-3 rounded-xl bg-white border border-indigo-100 p-3"
                >
                  <div className={`w-10 h-10 rounded-2xl bg-gradient-to-br ${gradientFor(req.user_id_sender)} grid place-items-center text-white font-semibold shrink-0`}>
                    {initials(fromName)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {fromName} möchte mit dir lernen
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {subject}{code ? <> · Raum-Code <span className="font-mono font-semibold text-indigo-700">{code}</span></> : null}
                    </div>
                  </div>
                  <button
                    onClick={() => declineIncoming(req)}
                    disabled={busy}
                    className="px-2.5 py-2 text-xs rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-50"
                  >
                    Ablehnen
                  </button>
                  <button
                    onClick={() => acceptIncoming(req)}
                    disabled={busy || !code}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-500"
                  >
                    {busy ? <Loader2 size={12} className="animate-spin" /> : <DoorOpen size={12} />}
                    {busy ? 'Trete bei…' : 'Beitreten'}
                  </button>
                </div>
              );
            })}
          </div>
          {acceptErr && (
            <p className="mt-2 text-xs text-rose-600">{acceptErr}</p>
          )}
        </div>
      )}



      {loading ? (
        <div className="flex items-center justify-center py-12 text-slate-400">
          <Loader2 className="animate-spin" />
        </div>
      ) : others.length === 0 ? (
        <div className="text-center py-12 px-4">
          <Users className="mx-auto text-slate-300 mb-3" size={40} />
          <p className="text-slate-500 text-sm">
            Noch niemand sonst online. Sobald jemand die App öffnet, taucht er hier auf.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {others.map((u) => {
            const sameSubject =
              currentSubject &&
              (u.current_subject_id === currentSubject.id ||
                u.current_subject_name === currentSubject.title);
            const state = pending[u.user_id];
            const rawName = u.display_name && !/^Lernender\b/i.test(u.display_name) ? u.display_name : null;
            const shownName = rawName || nameFromId(u.user_id);
            return (
              <article
                key={u.user_id}
                className="group rounded-2xl border border-slate-200/80 bg-white p-4 hover:border-indigo-300 hover:shadow-md transition-all"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`relative w-12 h-12 rounded-2xl bg-gradient-to-br ${gradientFor(
                      u.user_id,
                    )} grid place-items-center text-white font-semibold shrink-0`}
                  >
                    {initials(shownName)}
                    <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-semibold text-slate-900 truncate">
                        {shownName}
                      </h4>
                      {sameSubject && (
                        <span className="text-[10px] font-semibold uppercase tracking-wide bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full">
                          Gleiches Fach
                        </span>
                      )}
                    </div>
                    {u.current_subject_name ? (
                      <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-slate-600 truncate">
                        <BookOpen size={13} className="text-slate-400 shrink-0" />
                        <span className="truncate">{u.current_subject_name}</span>
                      </p>
                    ) : (
                      <p className="mt-1 text-sm text-slate-400">stöbert gerade</p>
                    )}
                  </div>
                </div>

                <button
                  onClick={() => onConnect(u)}
                  disabled={state === 'opening' || state === 'in-room'}
                  className="mt-4 w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium rounded-xl bg-slate-900 text-white hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-500 transition"
                >
                  {state === 'in-room' ? (
                    'Im Lernraum'
                  ) : state === 'opening' ? (
                    <>
                      <Loader2 size={14} className="animate-spin" /> Öffne…
                    </>
                  ) : state === 'error' ? (
                    'Erneut versuchen'
                  ) : (
                    <>
                      <UserPlus size={14} /> Lernraum öffnen
                    </>
                  )}
                </button>
              </article>
            );
          })}
        </div>
      )}

      <p className="mt-5 text-xs text-slate-400 text-center">
        Sichtbar als <span className="font-medium text-slate-500">{getDisplayName()}</span> · Status wird automatisch aktualisiert
      </p>

      {activeRoom && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-900/60 backdrop-blur-sm p-4"
          onClick={closeRoom}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 grid place-items-center text-white">
                  <Users size={16} />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">Dein Lernraum</h4>
                  <p className="text-xs text-slate-500">
                    {members.length >= 2
                      ? `Mit ${activeRoom.partner || 'Lernpartner:in'} verbunden`
                      : activeRoom.invitee
                        ? `Warte auf ${activeRoom.partner}…`
                        : 'Du lernst gerade allein – lade jemanden ein'}
                  </p>
                </div>
              </div>
              <button
                onClick={closeRoom}
                className="p-2 rounded-full hover:bg-slate-100 text-slate-500"
                aria-label="Schließen"
              >
                <X size={16} />
              </button>
            </div>

            <div className="px-5 py-4">
              <div className="text-xs uppercase tracking-wide text-slate-400 mb-2">Raum-Code</div>
              <div className="flex items-center gap-2">
                <div className="flex-1 font-mono text-2xl font-bold tracking-[0.3em] text-slate-900 bg-slate-50 rounded-xl px-4 py-3 text-center">
                  {activeRoom.code}
                </div>
                <button
                  onClick={copyCode}
                  className="px-3 py-3 rounded-xl bg-slate-900 text-white hover:bg-slate-800 inline-flex items-center gap-1.5 text-sm"
                >
                  {copied ? <><Check size={14} /> Kopiert</> : <><Copy size={14} /> Kopieren</>}
                </button>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Teile den Code oder lade jemanden direkt ein – du kannst auch in der Zwischenzeit allein weiterlernen.
              </p>
            </div>

            <div className="px-5 pb-4">
              <div className="text-xs uppercase tracking-wide text-slate-400 mb-2">Jemanden einladen</div>
              {others.length === 0 ? (
                <p className="text-xs text-slate-400">Aktuell ist niemand sonst online. Teile den Code oben.</p>
              ) : (
                <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                  {others.map((u) => {
                    const rawName = u.display_name && !/^Lernender\b/i.test(u.display_name) ? u.display_name : null;
                    const nm = rawName || nameFromId(u.user_id);
                    const st = inviteState[u.user_id];
                    return (
                      <div key={u.user_id} className="flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5">
                        <div className={`w-7 h-7 rounded-lg bg-gradient-to-br ${gradientFor(u.user_id)} grid place-items-center text-white text-xs font-semibold shrink-0`}>
                          {initials(nm)}
                        </div>
                        <div className="text-xs font-medium text-slate-700 truncate flex-1">{nm}</div>
                        <button
                          onClick={() => sendInviteFromRoom(u)}
                          disabled={st === 'sending' || st === 'sent'}
                          className="text-[11px] font-medium px-2.5 py-1 rounded-md bg-indigo-600 text-white hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-500 inline-flex items-center gap-1"
                        >
                          {st === 'sending' ? <><Loader2 size={10} className="animate-spin" /> Sende…</>
                            : st === 'sent' ? 'Eingeladen'
                            : st === 'error' ? 'Nochmal'
                            : <><UserPlus size={10} /> Einladen</>}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
              {inviteErr && <p className="mt-2 text-xs text-rose-600">{inviteErr}</p>}
            </div>

            <div className="px-5 pb-5">
              <div className="text-xs uppercase tracking-wide text-slate-400 mb-2">
                Im Raum · {members.length}
              </div>
              <div className="flex flex-wrap gap-2">
                {members.map((m) => {
                  const nm = (m.name && !/^Lernender\b/i.test(m.name)) ? m.name : nameFromId(m.user_id);
                  return (
                    <span
                      key={m.user_id}
                      className="inline-flex items-center gap-1.5 text-xs bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full"
                    >
                      <Circle size={6} className="fill-emerald-500 text-emerald-500" />
                      {nm}{m.user_id === userId ? ' (du)' : ''}
                    </span>
                  );
                })}
                {members.length < 2 && (
                  <span className="inline-flex items-center gap-1.5 text-xs bg-slate-100 text-slate-500 px-2.5 py-1 rounded-full">
                    <Loader2 size={10} className="animate-spin" />
                    Warte auf Beitritt…
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
