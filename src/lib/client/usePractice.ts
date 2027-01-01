'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { applyAction, type ActionInput } from '@/lib/game/actions';
import { RuleError, addBot, createRoom } from '@/lib/game/engine';
import { redact, type PublicState } from '@/lib/game/redact';
import type { RoomState } from '@/lib/game/types';
import { lastName } from './session';

export const PRACTICE_PLAYER = 'vos';
const BOTS = 3;

function newPracticeRoom(): RoomState {
  const room = createRoom('BOTS', lastName() || 'Jugador', PRACTICE_PLAYER, '');
  for (let i = 0; i < BOTS; i++) addBot(room);
  play(room, { type: 'start' });
  return room;
}

function play(room: RoomState, input: ActionInput) {
  applyAction(room, PRACTICE_PLAYER, input);
  if (input.type === 'playAgain') applyAction(room, PRACTICE_PLAYER, { type: 'start' });
  room.turnDeadline = null; // en la práctica se piensa sin reloj
}

/**
 * Partida contra bots que corre entera en el navegador, con el mismo motor que
 * usa el servidor. No necesita Firebase ni conexión.
 */
export function usePractice() {
  const room = useRef<RoomState | null>(null);
  const [state, setState] = useState<PublicState | null>(null);

  // Se crea después de montar: el reparto es al azar y no puede coincidir con
  // el HTML que mandó el servidor.
  useEffect(() => {
    room.current = newPracticeRoom();
    setState(redact(room.current, PRACTICE_PLAYER));
  }, []);

  const act = useCallback(async (input: ActionInput) => {
    if (!room.current) return;
    const draft = structuredClone(room.current);
    try {
      play(draft, input);
    } catch (err) {
      if (err instanceof RuleError) return; // jugada inválida: no cambia nada
      throw err;
    }
    room.current = draft;
    setState(redact(draft, PRACTICE_PLAYER));
  }, []);

  return { state, act };
}
