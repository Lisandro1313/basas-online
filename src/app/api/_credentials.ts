import { RuleError } from '@/lib/game/engine';

export interface Credentials {
  playerId: string;
  token: string;
}

/**
 * Las credenciales viajan en cabeceras y no en la URL, para que el token no
 * quede escrito en los registros del servidor ni en el historial.
 */
export function readCredentials(request: Request): Credentials {
  const playerId = request.headers.get('x-player-id');
  const token = request.headers.get('x-player-token');
  if (!playerId || !token) throw new RuleError('Faltan credenciales.');
  return { playerId, token };
}
