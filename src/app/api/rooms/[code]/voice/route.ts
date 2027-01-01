import { NextResponse } from 'next/server';
import { createVoiceToken } from '@/lib/firebase-admin';
import { assertToken, loadRoom } from '@/lib/rooms';
import { readCredentials } from '../../../_credentials';
import { errorResponse } from '../../../_error';

export const dynamic = 'force-dynamic';

/** POST /api/rooms/[code]/voice — pase de Firebase para el canal de voz. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await params;
    const { playerId, token } = readCredentials(request);
    const { state } = await loadRoom(code);
    assertToken(state, playerId, token);

    return NextResponse.json({ token: await createVoiceToken(playerId, state.code) });
  } catch (err) {
    return errorResponse(err);
  }
}
