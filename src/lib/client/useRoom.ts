'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { clientDb } from './firebase';
import type { PublicState } from '@/lib/game/redact';
import { isTemporary, nextDelay } from './retry';
import { credentialHeaders, type Session } from './session';

export interface RoomHook {
  state: PublicState | null;
  error: string | null;
  live: boolean;
  connected: boolean;
  busy: boolean;
  act: (payload: Record<string, unknown>, opts?: { silent?: boolean }) => Promise<void>;
  refresh: () => Promise<void>;
  dismissError: () => void;
}

/**
 * Mantiene el estado de la sala al día. Firestore avisa cuando cambia la versión
 * (documento `pulse`, que no lleva datos sensibles) y recién ahí pedimos el
 * estado redactado por HTTP. Además hay un polling lento de respaldo por si el
 * listener no está disponible o se corta.
 */
export function useRoom(code: string, session: Session | null): RoomHook {
  const [state, setState] = useState<PublicState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const [connected, setConnected] = useState(true);
  const [busy, setBusy] = useState(false);
  const versionRef = useRef(0);
  const failuresRef = useRef(0);
  const sessionRef = useRef(session);
  sessionRef.current = session;

  // Las respuestas pueden llegar desordenadas: una lectura vieja no pisa a una
  // jugada más nueva.
  const applyUpdate = useCallback((update: { version: number; state: PublicState }) => {
    if (update.version < versionRef.current) return;
    versionRef.current = update.version;
    setState(update.state);
  }, []);

  const refresh = useCallback(async () => {
    const current = sessionRef.current;
    try {
      const res = await fetch(`/api/rooms/${code}`, {
        cache: 'no-store',
        headers: credentialHeaders(current),
      });
      // Un servidor caído se trata igual que un corte: esperamos cada vez más.
      if (isTemporary(res.status)) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!res.ok) {
        failuresRef.current = 0;
        setConnected(true);
        setError(data.error ?? 'No se pudo leer la sala.');
        return;
      }
      applyUpdate(data);
      failuresRef.current = 0;
      setConnected(true); // una lectura buena = estamos conectados
    } catch {
      // Sin cartel rojo: el indicador de "reconectando…" ya lo comunica.
      failuresRef.current += 1;
      setConnected(false);
    }
  }, [code, applyUpdate]);

  const act = useCallback(
    async (payload: Record<string, unknown>, opts: { silent?: boolean } = {}) => {
      const current = sessionRef.current;
      if (!current) return;
      // Las acciones silenciosas (avisos de turno vencido) no deben molestar:
      // es normal que otro jugador haya avisado primero y esta llegue tarde.
      if (!opts.silent) setBusy(true);
      try {
        const res = await fetch(`/api/rooms/${code}/action`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...credentialHeaders(current) },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          // Rechazo de regla (no es tu turno, carta inválida, etc.): no molestamos
          // con un cartel rojo. La UI ya evita casi todo; acá solo resincronizamos.
          await refresh();
          return;
        }
        applyUpdate(data);
      } catch {
        // Solo los cortes de conexión ameritan aviso, y se va solo (ver page).
        if (!opts.silent) setError('Se cortó la conexión con el servidor.');
      } finally {
        if (!opts.silent) setBusy(false);
      }
    },
    [code, refresh, applyUpdate]
  );

  // También al entrar a la sala: recién ahí el servidor manda la mano propia.
  useEffect(() => {
    void refresh();
  }, [refresh, session]);

  // Tiempo real: escuchamos el latido de la sala.
  useEffect(() => {
    const db = clientDb();
    if (!db) return;

    const unsubscribe = onSnapshot(
      doc(db, 'pulse', code.toUpperCase()),
      (snap) => {
        setLive(true);
        const version = (snap.data()?.version as number | undefined) ?? 0;
        if (version > versionRef.current) void refresh();
      },
      () => setLive(false)
    );

    return () => {
      unsubscribe();
      setLive(false);
    };
  }, [code, refresh]);

  // Respaldo y reconexión. Con el listener consultamos poco; sin él, más seguido;
  // y si la red o el servidor se caen, con reintento exponencial para no martillar
  // ni gastar datos al pedo, volviendo al ritmo normal apenas se recupera.
  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;

    const schedule = () => {
      timer = setTimeout(async () => {
        // Con la pestaña oculta no consultamos: una ventana olvidada no gasta
        // cuota. El listener en tiempo real igual capta cambios si vuelve.
        if (typeof document === 'undefined' || document.visibilityState === 'visible') {
          await refresh();
        }
        if (!stop) schedule();
      }, nextDelay(failuresRef.current, live));
    };

    schedule();
    // Al volver a la pestaña, nos ponemos al día enseguida.
    const onVis = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      stop = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [refresh, live]);

  return {
    state,
    error,
    live,
    connected,
    busy,
    act,
    refresh,
    dismissError: () => setError(null),
  };
}
