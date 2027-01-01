import assert from 'node:assert/strict';
import test from 'node:test';
import { createDeck, deal, isPlayable, shuffle, trickWinner } from '../src/lib/game/cards';
import {
  addBot,
  createRoom,
  forbiddenBid,
  maxCardsPerRound,
  nextRound,
  placeBid,
  playCard,
  runBots,
  startGame,
} from '../src/lib/game/engine';
import type { Card, CardValue, RoomState, Suit } from '../src/lib/game/types';

const card = (suit: Suit, value: CardValue): Card => ({ suit, value, id: `${suit}-${value}` });

function botTable(players: number): RoomState {
  const room = createRoom('TESTS', 'Ana', 'ana', 'token');
  for (let i = 1; i < players; i++) addBot(room);
  room.players[0].isBot = true;
  return room;
}

test('hay que servir el palo de salida y, si no, tirar triunfo', () => {
  const hand = [card('hearts', 5), card('spades', 9), card('clubs', 2)];
  assert.equal(isPlayable(hand[1], hand, 'hearts', 'spades'), false);
  assert.equal(isPlayable(hand[0], hand, 'hearts', 'spades'), true);
  assert.equal(isPlayable(hand[2], hand, 'diamonds', 'spades'), false);
  assert.equal(isPlayable(hand[1], hand, 'diamonds', 'spades'), true);
  assert.equal(isPlayable(hand[2], hand, 'diamonds', null), true);
});

test('gana el triunfo más alto o, si no hay, la más alta del palo de salida', () => {
  const trick = [
    { playerId: 'a', card: card('hearts', 10) },
    { playerId: 'b', card: card('clubs', 14) },
    { playerId: 'c', card: card('hearts', 12) },
    { playerId: 'd', card: card('spades', 2) },
  ];
  assert.equal(trickWinner(trick, 'hearts', 'spades'), 'd');
  assert.equal(trickWinner(trick, 'hearts', null), 'c');
});

test('mezclar y repartir no pierde ni repite cartas', () => {
  const { hands, rest } = deal(shuffle(createDeck()), 6, 8);
  const ids = [...hands.flat(), ...rest].map((c) => c.id);
  assert.equal(new Set(ids).size, 52);
  assert.deepEqual(hands.map((h) => h.length), Array(6).fill(8));
});

test('siempre alcanza el mazo, con una carta de triunfo de sobra', () => {
  for (let players = 2; players <= 8; players++) {
    assert.ok(players * maxCardsPerRound(players) < 52);
  }
});

test('el que reparte no puede cerrar justo la suma de apuestas', () => {
  const room = botTable(3);
  startGame(room, 'corta');
  const turn = () => room.players[room.turnIndex].id;
  placeBid(room, turn(), 0);
  placeBid(room, turn(), 0);
  assert.equal(room.turnIndex, room.dealerIndex);
  assert.equal(forbiddenBid(room), room.cardsThisRound);
  assert.throws(() => placeBid(room, turn(), room.cardsThisRound), /No podés apostar/);
});

test('no se puede jugar fuera de turno, ni una carta ajena, ni sin servir', () => {
  const room = botTable(2);
  startGame(room, 'corta');
  room.phase = 'playing';
  room.turnIndex = 0;
  room.trumpSuit = null;
  const [ana, bot] = room.players;
  ana.hand = [card('hearts', 3), card('clubs', 9)];
  bot.hand = [card('hearts', 8), card('spades', 4)];

  assert.throws(() => playCard(room, bot.id, 'hearts-8'), /No es tu turno/);
  assert.throws(() => playCard(room, ana.id, 'hearts-8'), /No tenés esa carta/);
  playCard(room, ana.id, 'hearts-3');
  assert.throws(() => playCard(room, bot.id, 'spades-4'), /servir el palo/);
});

test('una partida entera reparte todas las bazas y puntúa bien', () => {
  for (let players = 2; players <= 8; players++) {
    const room = botTable(players);
    startGame(room, 'corta');
    while (room.phase !== 'gameOver') {
      runBots(room);
      nextRound(room);
    }
    assert.equal(room.history.length, 9);
    for (const round of room.history) {
      const tricks = round.results.reduce((sum, r) => sum + r.tricks, 0);
      const bids = round.results.reduce((sum, r) => sum + r.bid, 0);
      assert.equal(tricks, round.cards);
      assert.notEqual(bids, round.cards, 'alguien tiene que fallar');
      for (const r of round.results) {
        assert.equal(r.roundPoints, r.bid === r.tricks ? 10 + 3 * r.tricks : r.tricks);
      }
    }
  }
});
