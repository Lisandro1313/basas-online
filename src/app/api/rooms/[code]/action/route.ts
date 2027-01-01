import { NextResponse } from 'next/server';
import { applyAction } from '@/lib/game/actions';
import { redact } from '@/lib/game/redact';
import { assertToken, mutateRoom } from '@/lib/rooms';
import { readCredentials } from '../../../_credentials';
import { errorResponse } from '../../../_error';

export const dynamic = 'force-dynamic';

/**
 * POST /api/rooms/[code]/action
 * Punto único de entrada para todas las jugadas. El servidor valida turno,
 * credenciales y reglas: el cliente nunca decide nada.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await params;
    const { playerId, token } = readCredentials(request);
    const input = (await request.json()) ?? {};

    const { state, version } = await mutateRoom(code, (draft) => {
      assertToken(draft, playerId, token);
      applyAction(draft, playerId, input);
    });

    return NextResponse.json({ version, state: redact(state, playerId) });
  } catch (err) {
    return errorResponse(err);
  }
}
