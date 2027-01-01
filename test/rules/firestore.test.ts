import { readFileSync } from 'node:fs';
import test, { after, before, beforeEach } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, where } from 'firebase/firestore';

let env: RulesTestEnvironment;
const player = (id: string, room = 'MESA1') => env.authenticatedContext(id, { room }).firestore();
const stranger = () => env.unauthenticatedContext().firestore();
const offer = (from: string, to: string) => ({ from, to, type: 'offer', data: '{}', at: new Date() });

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-basas',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});
beforeEach(() => env.clearFirestore());
after(() => env.cleanup());

test('las salas son ilegibles desde el navegador, incluso para quien juega', async () => {
  await assertFails(getDoc(doc(stranger(), 'rooms/MESA1')));
  await assertFails(getDoc(doc(player('ana'), 'rooms/MESA1')));
  await assertFails(setDoc(doc(player('ana'), 'rooms/MESA1'), { state: {} }));
});

test('pulse se lee pero no se escribe', async () => {
  await assertSucceeds(getDoc(doc(stranger(), 'pulse/MESA1')));
  await assertFails(setDoc(doc(player('ana'), 'pulse/MESA1'), { version: 99 }));
});

test('la voz es solo para la sala del pase', async () => {
  const peers = (db: ReturnType<typeof stranger>) => getDocs(collection(db, 'voice/MESA1/peers'));
  await assertFails(peers(stranger()));
  await assertFails(peers(player('eva', 'OTRA1')));
  await assertSucceeds(peers(player('ana')));
});

test('nadie se anuncia ni manda señales en nombre de otro', async () => {
  const ana = player('ana');
  const presence = { name: 'Ana', at: 1 };
  await assertSucceeds(setDoc(doc(ana, 'voice/MESA1/peers/ana'), presence));
  await assertFails(setDoc(doc(ana, 'voice/MESA1/peers/leo'), presence));
  await assertFails(setDoc(doc(ana, 'voice/MESA1/peers/ana'), { ...presence, extra: 1 }));

  const signals = collection(ana, 'voice/MESA1/signals');
  await assertSucceeds(addDoc(signals, offer('ana', 'leo')));
  await assertFails(addDoc(signals, offer('leo', 'ana')));
  await assertFails(addDoc(signals, { ...offer('ana', 'leo'), data: 'x'.repeat(20_001) }));
});

test('cada uno lee y borra solo las señales que le mandaron', async () => {
  const { id } = await addDoc(collection(player('ana'), 'voice/MESA1/signals'), offer('ana', 'leo'));
  const inbox = (db: ReturnType<typeof stranger>, to: string) =>
    getDocs(query(collection(db, 'voice/MESA1/signals'), where('to', '==', to)));
  await assertFails(inbox(player('eva'), 'leo'));
  await assertFails(getDocs(collection(player('eva'), 'voice/MESA1/signals')));
  await assertFails(deleteDoc(doc(player('eva'), 'voice/MESA1/signals', id)));
  await assertSucceeds(inbox(player('leo'), 'leo'));
  await assertSucceeds(deleteDoc(doc(player('leo'), 'voice/MESA1/signals', id)));
});
