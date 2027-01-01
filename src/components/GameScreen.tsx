'use client';

import { useEffect, useRef, useState } from 'react';
import { GameOver } from './GameOver';
import { GameTable } from './GameTable';
import { Lobby } from './Lobby';
import { RoundSummary } from './RoundSummary';
import type { PublicState } from '@/lib/game/redact';

/** Cuánto se queda la última baza de la ronda a la vista antes del resumen. */
const ROUND_END_HOLD_MS = 5000;

interface Props {
  state: PublicState;
  youId: string;
  busy: boolean;
  act: (payload: Record<string, unknown>, opts?: { silent?: boolean }) => Promise<void>;
}

/** Elige la pantalla según la fase. La comparten las salas y la práctica. */
export function GameScreen(props: Props) {
  const { state } = props;

  /**
   * Al jugarse la última carta la ronda termina de una, así que el resumen
   * taparía la baza que la define. Retenemos la mesa unos segundos para verla.
   */
  const [holdTable, setHoldTable] = useState(false);
  const prevPhase = useRef<string | null>(null);

  // Se calcula durante el render, no en un efecto: si esperáramos al efecto, el
  // render en el que la fase pasa a 'roundEnd' vería holdTable todavía en false
  // y desmontaría la mesa por un instante, perdiendo la última baza.
  if (prevPhase.current !== state.phase) {
    const previo = prevPhase.current;
    prevPhase.current = state.phase;

    // Solo si veníamos jugando: quien entra o recarga en pleno resumen no espera.
    if (previo === 'playing' && state.phase === 'roundEnd') {
      if (!holdTable) setHoldTable(true);
    } else if (state.phase !== 'roundEnd' && holdTable) {
      setHoldTable(false);
    }
  }

  useEffect(() => {
    if (!holdTable) return;
    const id = setTimeout(() => setHoldTable(false), ROUND_END_HOLD_MS);
    return () => clearTimeout(id);
  }, [holdTable]);

  const showTable = state.phase === 'bidding' || state.phase === 'playing' || holdTable;

  return (
    <div key={showTable ? 'table' : state.phase} className="screen-in">
      {state.phase === 'lobby' && <Lobby {...props} />}
      {showTable && <GameTable {...props} />}
      {state.phase === 'roundEnd' && !holdTable && <RoundSummary {...props} />}
      {state.phase === 'gameOver' && <GameOver {...props} />}
    </div>
  );
}
