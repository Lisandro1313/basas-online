import {
  RuleError,
  addBot,
  addEmote,
  applyBotMove,
  applyTimeout,
  flushChatQueue,
  kickPlayer,
  nextRound,
  pauseExpired,
  pauseGame,
  placeBid,
  playAgain,
  playCard,
  refreshTimers,
  removePlayer,
  resumeGame,
  roundEndExpired,
  sendChat,
  sendReaction,
  setAvatar,
  setRoomName,
  setTyping,
  setVisibility,
  startGame,
} from './engine';
import type { RoomState } from './types';

/** Lo que llega del navegador: nada de esto es confiable hasta validarlo. */
export type ActionInput = Record<string, unknown>;

/** Acciones reservadas al anfitrión, con el mensaje para el resto. */
const HOST_ONLY: Record<string, string> = {
  addBot: 'Solo el anfitrión puede agregar bots.',
  start: 'Solo el anfitrión puede empezar la partida.',
  playAgain: 'Solo el anfitrión puede reiniciar.',
  pause: 'Solo el anfitrión puede pausar.',
  rename: 'Solo el anfitrión puede renombrar la sala.',
  visibility: 'Solo el anfitrión cambia la visibilidad.',
  kick: 'Solo el anfitrión puede expulsar.',
};

function text(value: unknown, error: string): string {
  if (typeof value !== 'string') throw new RuleError(error);
  return value;
}

/** Cambia cada vez que el juego avanza; el chat y las reacciones no la tocan. */
function turnKey(state: RoomState): string {
  return [state.phase, state.round, state.turnIndex, state.trick.length, state.trickSeq, state.pausedAt].join('/');
}

/**
 * Aplica una acción de `playerId` sobre la sala. Es el único camino para
 * modificar una partida: lo usan el servidor (dentro de una transacción) y la
 * práctica contra bots, que corre en el navegador.
 */
export function applyAction(state: RoomState, playerId: string, input: ActionInput) {
  const turnBefore = turnKey(state);

  // Cada acción es una oportunidad de mostrar las charlas de bots pendientes.
  flushChatQueue(state);
  dispatch(state, playerId, input);

  // El reloj solo se reinicia si cambió el turno. Si no, alcanzaría con mandar
  // mensajes para no perder nunca el turno por tiempo.
  if (turnKey(state) !== turnBefore) refreshTimers(state);
}

function dispatch(state: RoomState, playerId: string, input: ActionInput) {
  const type = text(input.type, 'Acción desconocida.');
  const isHost = state.hostId === playerId;
  if (!isHost && Object.hasOwn(HOST_ONLY, type)) throw new RuleError(HOST_ONLY[type]);

  switch (type) {
    case 'addBot':
      return addBot(state);
    case 'start':
      return startGame(state, input.gameLength === 'larga' ? 'larga' : 'corta');
    case 'bid':
      if (typeof input.bid !== 'number') throw new RuleError('Falta la apuesta.');
      return placeBid(state, playerId, input.bid);
    case 'play':
      return playCard(state, playerId, text(input.cardId, 'Falta la carta.'));
    case 'nextRound':
      if (!isHost && !roundEndExpired(state)) {
        throw new RuleError('Solo el anfitrión pasa a la ronda siguiente.');
      }
      return nextRound(state);
    case 'playAgain':
      return playAgain(state);

    // Cualquiera puede avisar que venció un reloj; acá se vuelve a comprobar.
    case 'timeout':
      return applyTimeout(state);
    case 'botMove':
      return applyBotMove(state);

    case 'pause':
      return pauseGame(state);
    case 'resume':
      // Una pausa olvidada no congela la partida: vencida, reanuda cualquiera.
      if (!isHost && !pauseExpired(state)) {
        throw new RuleError('Solo el anfitrión puede reanudar.');
      }
      return resumeGame(state, !isHost);

    case 'rename':
      return setRoomName(state, text(input.name, 'Falta el nombre.'));
    case 'visibility':
      return setVisibility(state, Boolean(input.isPublic));
    case 'kick':
      return kickPlayer(state, playerId, text(input.targetId, 'Falta el jugador.'));
    case 'avatar':
      return setAvatar(state, playerId, input.avatar === null ? null : text(input.avatar, 'Falta el avatar.'));
    case 'react':
      return sendReaction(state, playerId, text(input.sticker, 'Falta el sticker.'));
    case 'addEmote':
      return addEmote(state, playerId, text(input.url, 'Falta el video.'));
    case 'typing':
      return setTyping(state, playerId);
    case 'chat':
      return input.kind === 'image'
        ? sendChat(state, playerId, 'image', text(input.url, 'Falta el mensaje.'))
        : sendChat(state, playerId, 'text', text(input.text, 'Falta el mensaje.'));
    case 'leave':
      return removePlayer(state, playerId);
    default:
      throw new RuleError('Acción desconocida.');
  }
}
