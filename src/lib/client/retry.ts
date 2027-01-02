/** Cuánto esperar hasta la próxima consulta, y qué respuestas conviene reintentar. */

const MAX_WAIT_MS = 15_000;

/** El servidor está caído o saturado: puede andar en un rato. Un 404 no cambia por insistir. */
export function isTemporary(status: number): boolean {
  return status === 429 || status >= 500;
}

/**
 * Sin fallas: cada 20 s si el listener avisa los cambios, cada 3 s si no.
 * Con fallas: 1, 2, 4, 8 y hasta 15 s, con una variación al azar de hasta un
 * 20 % menos para que las pantallas de una misma sala no vuelvan todas juntas.
 */
export function nextDelay(failures: number, live: boolean, random: () => number = Math.random): number {
  if (failures <= 0) return live ? 20_000 : 3_000;
  const wait = Math.min(MAX_WAIT_MS, 1000 * 2 ** (failures - 1));
  return Math.round(wait * (1 - random() * 0.2));
}
