import assert from 'node:assert/strict';
import test from 'node:test';
import { isTemporary, nextDelay } from '../src/lib/client/retry';

test('waits longer after each failure, up to 15 seconds', () => {
  const noVariation = () => 0;
  assert.deepEqual([1, 2, 3, 4, 5, 40].map((n) => nextDelay(n, true, noVariation)), [1000, 2000, 4000, 8000, 15000, 15000]);
});

test('goes back to the normal pace without failures', () => {
  assert.equal(nextDelay(0, true), 20_000);
  assert.equal(nextDelay(0, false), 3_000);
});

test('players do not all retry at the same moment', () => {
  assert.equal(nextDelay(3, true, () => 1), 3200);
  assert.equal(nextDelay(3, true, () => 0.5), 3600);
});

test('retries a server that is down or busy, but not a room that does not exist', () => {
  assert.deepEqual([429, 500, 502, 503].map(isTemporary), [true, true, true, true]);
  assert.deepEqual([200, 400, 401, 404, 409].map(isTemporary), [false, false, false, false, false]);
});
