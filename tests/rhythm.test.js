import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGrid, OFFSET, PERIOD, Rhythm } from '../js/rhythm.js';

const dt = 1 / 120;

test('the 15-minute recording fires through its last full beat and wraps', () => {
  const rhythm = new Rhythm();
  const duration = 909.81877551;
  const beats = makeGrid(duration);
  assert.equal(beats[0], OFFSET);
  assert.ok(beats.at(-1) < duration && beats.at(-1) + PERIOD >= duration);
  rhythm.reset(beats);
  let count = 0;
  for (let i = 0; i * dt < duration; i++) {
    if (rhythm.update(dt, i * dt)) count++;
  }
  assert.equal(count, beats.length);
  assert.equal(rhythm.update(dt, OFFSET), true);
  assert.equal(rhythm.count, 1);
});

test('missing audio and loading provide fire immediately, Space speeds it up', () => {
  function count(boost) {
    const rhythm = new Rhythm();
    assert.equal(rhythm.update(dt, 0, boost), true);
    let total = 1;
    for (let i = 0; i < 240; i++) total += Number(rhythm.update(dt, 0, boost));
    return total;
  }
  assert.ok(count(false) >= 5);
  assert.ok(count(true) > count(false));
});

test('stalled media, sparse custom beats and exhausted beat data recover', () => {
  const rhythm = new Rhythm();
  rhythm.reset([0, 1, 5]);
  assert.ok(rhythm.update(dt, 0));
  for (let i = 0; i < 70; i++) rhythm.update(dt, 0);
  assert.ok(rhythm.fallback);
  assert.ok(rhythm.update(dt, 1));
  assert.ok(!rhythm.fallback);
  assert.ok(rhythm.update(dt, 3));
  assert.ok(rhythm.fallback);
  assert.ok(rhythm.update(dt, 5));
  assert.ok(rhythm.update(dt, 6));
  assert.ok(rhythm.fallback);
});

test('frame skips do not replay old shots or fire twice on one beat', () => {
  const rhythm = new Rhythm();
  const grid = makeGrid(240);
  rhythm.reset(grid);
  assert.ok(rhythm.update(dt, grid[400]));
  assert.equal(rhythm.count, 401);
  assert.equal(rhythm.update(dt, grid[400]), false);
  assert.equal(rhythm.update(dt, grid[500] + 0.22), false);
});
