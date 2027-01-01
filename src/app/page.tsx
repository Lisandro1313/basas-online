'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PlayingCard } from '@/components/PlayingCard';
import { SupportButton } from '@/components/SupportButton';
import { TopScores } from '@/components/TopScores';
import type { Card } from '@/lib/game/types';
import { lastName, rememberName, saveSession } from '@/lib/client/session';

export default function Home() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setName(lastName()), []);

  const create = async () => {
    if (!name.trim()) return setError('Poné tu nombre.');
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      rememberName(name);
      saveSession(data.code, { playerId: data.playerId, token: data.token, name });
      router.push(`/sala/${data.code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la sala.');
      setBusy(false);
    }
  };

  const join = () => {
    if (!name.trim()) return setError('Poné tu nombre.');
    if (code.trim().length < 4) return setError('Revisá el código de la sala.');
    rememberName(name);
    router.push(`/sala/${code.trim().toUpperCase()}`);
  };

  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-6xl content-center gap-x-14 gap-y-8 px-5 py-8 lg:grid-cols-[1.15fr_1fr] lg:items-center">
      <section className="flex flex-col gap-6 text-center lg:text-left">
        <CardFan />
        <div>
          <h1 className="font-display text-6xl text-amber-300 sm:text-7xl">Basas</h1>
          <p className="mx-auto mt-3 max-w-md text-lg text-white/85 lg:mx-0">
            Mirás tus cartas y decís cuántas bazas vas a ganar. Si acertás justo, sumás.
          </p>
        </div>
        <Link
          href="/practica"
          className="w-full rounded-lg bg-amber-400 px-8 py-4 text-center text-lg font-bold text-slate-900 hover:bg-amber-300 sm:mx-auto sm:w-auto lg:mx-0 lg:self-start"
        >
          Jugar contra bots
        </Link>
      </section>

      <div className="space-y-5">
        <section className="space-y-4 rounded-lg border border-white/15 bg-black/35 p-5">
          <h2 className="font-display text-2xl">Con amigos</h2>
          <label className="block">
            <span className="text-sm text-white/75">Tu nombre</span>
            <input
              value={name}
              maxLength={16}
              autoComplete="nickname"
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/30 bg-black/40 px-3 py-3"
            />
          </label>

          <button
            onClick={create}
            disabled={busy}
            className="w-full rounded-lg border-2 border-amber-400 px-4 py-3 font-bold text-amber-200 hover:bg-amber-400 hover:text-slate-900 disabled:opacity-40"
          >
            {busy ? 'Creando…' : 'Crear sala'}
          </button>

          <div className="flex items-end gap-2">
            <label className="min-w-0 flex-1">
              <span className="text-sm text-white/75">Código de sala</span>
              <input
                value={code}
                maxLength={5}
                autoCapitalize="characters"
                autoComplete="off"
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                onKeyDown={(e) => e.key === 'Enter' && join()}
                className="mt-1 w-full rounded-lg border border-white/30 bg-black/40 px-3 py-3 text-center font-mono text-xl tracking-[0.25em]"
              />
            </label>
            <button
              onClick={join}
              className="shrink-0 rounded-lg bg-white/15 px-6 py-3.5 font-semibold hover:bg-white/25"
            >
              Entrar
            </button>
          </div>

          <p role="alert" className="text-center text-sm text-rose-300 empty:hidden">
            {error}
          </p>
          <Link href="/salas" className="block text-center text-sm underline underline-offset-4">
            Ver las mesas abiertas
          </Link>
        </section>

        <details className="rounded-lg border border-white/15 bg-black/25 p-4 text-sm text-white/80">
          <summary className="cursor-pointer font-semibold text-white">Cómo se juega</summary>
          <ul className="mt-3 list-disc space-y-1.5 pl-5">
            <li>Cada ronda se reparten cartas y se da vuelta una que marca el <b>triunfo</b>.</li>
            <li>Antes de jugar, cada uno <b>predice</b> cuántas bazas va a ganar.</li>
            <li>El que reparte apuesta último y no puede hacer que la suma cierre justo: siempre alguien falla.</li>
            <li>Hay que <b>seguir el palo</b> de salida. Si no tenés, estás obligado a tirar triunfo.</li>
            <li>Gana el triunfo más alto o, si no hay, la carta más alta del palo de salida.</li>
            <li>Si clavás tu predicción: <b>10 + 3 por baza</b>. Si errás, solo las bazas que hiciste.</li>
          </ul>
        </details>

        <footer className="flex flex-wrap items-center justify-center gap-3 text-center">
          <TopScores />
          <SupportButton />
          <p className="w-full text-xs text-white/60">
            Hecho por{' '}
            <span
              className="cursor-help"
              title="Manuel Elena de ReMotos, Dimitrukun y Lut (gametesters)"
            >
              Lisandro Etcheverry y asociados
            </span>
          </p>
        </footer>
      </div>
    </main>
  );
}

const FAN: { card: Card; angle: number }[] = [
  { card: { suit: 'clubs', value: 10, id: 'fan-1' }, angle: -26 },
  { card: { suit: 'diamonds', value: 12, id: 'fan-2' }, angle: -13 },
  { card: { suit: 'spades', value: 14, id: 'fan-3' }, angle: 0 },
  { card: { suit: 'hearts', value: 13, id: 'fan-4' }, angle: 13 },
  { card: { suit: 'clubs', value: 7, id: 'fan-5' }, angle: 26 },
];

function CardFan() {
  return (
    <div
      aria-hidden
      className="table-rail relative mx-auto w-full max-w-lg rounded-[50%] p-2.5 lg:mx-0"
      style={{ containerType: 'inline-size' }}
      inert
    >
      <div className="home-felt relative h-44 rounded-[50%] sm:h-64">
        <div className="absolute inset-x-0 bottom-[22%] h-0">
          {FAN.map(({ card, angle }) => (
            <div key={card.id} className="fan-card" style={{ '--angle': `${angle}deg` } as CSSProperties}>
              <PlayingCard card={card} fluid />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
