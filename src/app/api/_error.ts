import { NextResponse } from 'next/server';
import { RuleError } from '@/lib/game/engine';
import { RateLimitError } from '@/lib/rate-limit';
import { ConflictError, NotFoundError } from '@/lib/rooms';

function statusFor(err: unknown): number {
  if (err instanceof RuleError || err instanceof SyntaxError) return 400; // SyntaxError: JSON inválido
  if (err instanceof NotFoundError) return 404;
  if (err instanceof ConflictError) return 409;
  if (err instanceof RateLimitError) return 429;
  return 500;
}

export function errorResponse(err: unknown) {
  const status = statusFor(err);
  if (status === 500) {
    // El detalle (rutas, variables, Firestore) queda en el log, no en la respuesta.
    console.error('API error:', err);
    return NextResponse.json({ error: 'Algo falló en el servidor. Probá de nuevo.' }, { status });
  }
  const message = err instanceof SyntaxError ? 'Pedido inválido.' : (err as Error).message;
  return NextResponse.json({ error: message }, { status });
}
