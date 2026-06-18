import { useEffect } from 'react';
import { setOnline, setOffline, getDisplayName } from '../cloud.js';

/**
 * Hintergrund-Komponente: meldet den anonymen Nutzer als online,
 * sendet alle 30s einen Heartbeat und setzt offline bei Tab-Schließen.
 */
export default function UserPresenceManager({ userId, currentSubject }) {
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    setOnline(userId, getDisplayName());

    const beat = setInterval(() => {
      if (!cancelled) setOnline(userId, getDisplayName());
    }, 30_000);

    const onVis = () => {
      if (document.visibilityState === 'hidden') setOffline(userId);
      else setOnline(userId, getDisplayName());
    };
    const onUnload = () => {
      try {
        navigator.sendBeacon?.(
          // best-effort offline ping; supabase update fallback below
        );
      } catch {}
      setOffline(userId);
    };

    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('beforeunload', onUnload);
    window.addEventListener('pagehide', onUnload);

    return () => {
      cancelled = true;
      clearInterval(beat);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('beforeunload', onUnload);
      window.removeEventListener('pagehide', onUnload);
      setOffline(userId);
    };
  }, [userId]);

  // Sync current subject change
  useEffect(() => {
    if (!userId || !currentSubject) return;
    import('../cloud.js').then(({ setCurrentSubject }) =>
      setCurrentSubject(userId, currentSubject),
    );
  }, [userId, currentSubject?.id]);

  return null;
}
