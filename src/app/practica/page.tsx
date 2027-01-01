'use client';

import Link from 'next/link';
import { GameScreen } from '@/components/GameScreen';
import { SoundMenu } from '@/components/SoundMenu';
import { TableTheme } from '@/components/TableTheme';
import { PRACTICE_PLAYER, usePractice } from '@/lib/client/usePractice';

export default function PracticePage() {
  const { state, act } = usePractice();

  return (
    <main className="min-h-dvh">
      <div className="flex items-center justify-between px-4 py-2 text-sm text-white/70">
        <Link href="/" className="hover:text-white">
          ← Basas
        </Link>
        <span>Práctica contra bots</span>
        <span className="flex items-center gap-2">
          <TableTheme />
          <SoundMenu />
        </span>
      </div>

      {state ? (
        <GameScreen state={state} youId={PRACTICE_PLAYER} busy={false} act={act} />
      ) : (
        <p className="p-10 text-center text-white/60">Repartiendo…</p>
      )}
    </main>
  );
}
