import { createHash } from 'crypto';
import { NextResponse } from 'next/server';
import { limitRequests } from '@/lib/rate-limit';
import { assertToken, loadRoom } from '@/lib/rooms';
import { readCredentials } from '../../_credentials';
import { errorResponse } from '../../_error';

export const dynamic = 'force-dynamic';

/**
 * POST /api/cloudinary/sign  { room }
 *
 * Solo para quien está en una sala: si no, cualquiera podría usar la cuenta como
 * depósito de archivos. Devuelve una firma para que el navegador suba el video directo a Cloudinary,
 * sin pasar por acá (así no chocamos con el límite de body de Vercel) y sin que
 * el secret salga nunca del servidor.
 *
 * El navegador después hace POST a
 *   https://api.cloudinary.com/v1_1/<cloud>/<image|video>/upload
 * con el archivo, api_key, signature y los mismos parámetros firmados.
 */
export async function POST(request: Request) {
  try {
    limitRequests(request, 'upload', 20);
    const { playerId, token } = readCredentials(request);
    const { room } = await request.json();
    const { state } = await loadRoom(String(room));
    assertToken(state, playerId, token);
    return signUpload();
  } catch (err) {
    return errorResponse(err);
  }
}

function signUpload() {
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    return NextResponse.json({ error: 'Cloudinary no está configurado.' }, { status: 503 });
  }

  // La firma es sha1 de los parámetros en orden alfabético + el secret. Como van
  // firmados, el navegador no puede cambiar la carpeta ni los formatos.
  const params = {
    allowed_formats: 'jpg,png,webp,gif,mp4,webm',
    folder: 'basas-emotes',
    timestamp: String(Math.floor(Date.now() / 1000)),
  };
  const toSign = Object.entries(params)
    .map(([key, value]) => `${key}=${value}`)
    .join('&');
  const signature = createHash('sha1').update(toSign + apiSecret).digest('hex');

  return NextResponse.json({ cloudName, apiKey, signature, params });
}
