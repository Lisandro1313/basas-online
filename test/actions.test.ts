import assert from 'node:assert/strict';
import test, { mock } from 'node:test';
import { applyAction } from '../src/lib/game/actions';
import { addBot, addPlayer, createRoom, ROUND_END_SECONDS, TURN_SECONDS } from '../src/lib/game/engine';
import { redact } from '../src/lib/game/redact';
import type { RoomState } from '../src/lib/game/types';

const SECRET = 'token-secreto';

function startedRoom(): RoomState {
  const room = createRoom('TESTS', 'Ana', 'ana', SECRET);
  addPlayer(room, 'leo', 'Leo', `${SECRET}-leo`);
  applyAction(room, 'ana', { type: 'start' });
  return room;
}

test('la vista de cada jugador no trae cartas ajenas ni tokens', () => {
  const room = startedRoom();
  for (const viewer of ['ana', 'leo', null]) {
    const sent = JSON.stringify(redact(room, viewer));
    assert.ok(!sent.includes(SECRET));
    for (const player of room.players) {
      for (const card of player.hand) {
        assert.equal(sent.includes(`"${card.id}"`), player.id === viewer, `${viewer} y ${card.id}`);
      }
    }
  }
});

test('el chat solo lo lee quien está en la mesa', () => {
  const room = startedRoom();
  applyAction(room, 'ana', { type: 'chat', text: 'hola' });
  assert.equal(redact(room, 'leo').messages.length, 1);
  assert.equal(redact(room, null).messages.length, 0);
  assert.equal(redact(room, 'alguien').messages.length, 0);
});

test('las acciones del anfitrión se le niegan al resto', () => {
  const room = startedRoom();
  for (const type of ['addBot', 'start', 'playAgain', 'pause', 'rename', 'visibility', 'kick', 'nextRound', 'resume']) {
    assert.throws(() => applyAction(room, 'leo', { type }), /Solo el anfitrión/, type);
  }
});

test('los datos con el tipo equivocado se rechazan', () => {
  const room = startedRoom();
  const bidder = room.players[room.turnIndex].id;
  for (const bid of [null, '0', [], true, NaN, -1, 1.5, 99]) {
    assert.throws(() => applyAction(room, bidder, { type: 'bid', bid }));
  }
  for (const input of [{}, { type: 'constructor' }, { type: 'play', cardId: {} }, { type: 'chat', text: 5 }]) {
    assert.throws(() => applyAction(room, bidder, input));
  }
  for (const avatar of ['data:image/svg+xml;base64,AAAA', 'https://example.com/a.png', 'javascript:alert(1)']) {
    assert.throws(() => applyAction(room, bidder, { type: 'avatar', avatar }));
  }
});

test('chatear no reinicia el reloj del turno', () => {
  mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
  const room = startedRoom();
  const deadline = room.turnDeadline;
  assert.equal(deadline, 1_000_000 + TURN_SECONDS * 1000);

  mock.timers.tick(20_000);
  applyAction(room, 'leo', { type: 'chat', text: 'pará que pienso' });
  applyAction(room, 'leo', { type: 'typing' });
  assert.equal(room.turnDeadline, deadline);

  const idle = room.players[room.turnIndex];
  assert.throws(() => applyAction(room, 'ana', { type: 'timeout' }), /Todavía queda tiempo/);
  mock.timers.tick(10_000);
  applyAction(room, 'ana', { type: 'timeout' });
  assert.notEqual(idle.bid, null);
  assert.throws(() => applyAction(room, 'leo', { type: 'timeout' }), /Todavía queda tiempo/, 'el segundo aviso no mueve a otro');
  mock.timers.reset();
});

test('si el anfitrión se va en el resumen, sigue cualquiera después de un rato', () => {
  mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
  const room = startedRoom();
  room.phase = 'roundEnd';
  room.roundEndedAt = Date.now();
  assert.throws(() => applyAction(room, 'leo', { type: 'nextRound' }), /Solo el anfitrión/);
  mock.timers.tick(ROUND_END_SECONDS * 1000);
  applyAction(room, 'leo', { type: 'nextRound' });
  assert.equal(room.phase, 'bidding');
  mock.timers.reset();
});

test('quien entra con la partida empezada espera a la próxima mano', () => {
  const room = startedRoom();
  addPlayer(room, 'eva', 'Eva', 't');
  assert.equal(redact(room, 'eva').you, null);
  assert.throws(() => applyAction(room, 'eva', { type: 'bid', bid: 0 }), /No es tu turno/);
  room.phase = 'roundEnd';
  applyAction(room, 'ana', { type: 'nextRound' });
  assert.equal(redact(room, 'eva').you?.hand.length, room.cardsThisRound);
});

test('un bot no puede mover antes de su tiempo', () => {
  const room = createRoom('TESTS', 'Ana', 'ana', SECRET);
  addBot(room);
  applyAction(room, 'ana', { type: 'start' });
  room.turnIndex = 1;
  room.botReadyAt = Date.now() + 1000;
  assert.throws(() => applyAction(room, 'ana', { type: 'botMove' }), /todavía está pensando/);
});
