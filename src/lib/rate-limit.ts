export class RateLimitError extends Error {}

const WINDOW_MS = 60_000;
const windows = new Map<string, { count: number; endsAt: number }>();

/**
 * Tope de pedidos por minuto y por IP. Cuenta en la memoria de cada instancia:
 * frena a un script suelto, no un ataque distribuido.
 */
export function limitRequests(request: Request, action: string, max: number, now = Date.now()) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'local';
  const key = `${action}:${ip}`;

  for (const [k, w] of windows) if (w.endsAt <= now) windows.delete(k);

  const current = windows.get(key) ?? { count: 0, endsAt: now + WINDOW_MS };
  current.count += 1;
  windows.set(key, current);
  if (current.count > max) throw new RateLimitError('Demasiados intentos. Esperá un minuto.');
}
