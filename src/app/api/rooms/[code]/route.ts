import { NextResponse } from 'next/server';
import { isValidToken, loadRoom } from '@/lib/rooms';
import { redact } from '@/lib/game/redact';
import { errorResponse } from '../../_error';

export const dynamic = 'force-dynamic';

/**
 * GET /api/rooms/[code]
 * Devuelve el estado redactado. Sin credenciales válidas se responde la vista
 * de espectador: sin ninguna mano y sin el chat.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await params;
    const playerId = request.headers.get('x-player-id');
    const token = request.headers.get('x-player-token');

    const row = await loadRoom(code);
    const valid = playerId && token && isValidToken(row.state, playerId, token);

    return NextResponse.json({
      version: row.version,
      state: redact(row.state, valid ? playerId : null),
    });
  } catch (err) {
    return errorResponse(err);
  }
}
