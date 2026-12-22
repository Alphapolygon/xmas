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

test('input judgement samples the media time without consuming the next volley', () => {
  const r = new Rhythm();
  r.reset([0.1, 0.5, 0.9, 1.3]);
  r.update(dt, 0.36);
  const a = r.judge(0.48),
    b = r.judge(0.53);
  assert.ok(a.distance < 0.03 && b.distance < 0.04);
  assert.equal(a.phase, 1);
  assert.equal(b.phase, 0);
  assert.equal(r.cursor, 1);
  assert.ok(r.update(dt, 0.53));
});

test('enemy cues wait for enough reaction time and skip long musical gaps', () => {
  const r = new Rhythm();
  r.reset([0, 0.4, 0.8, 1.2, 6]);
  r.update(dt, 0.01);
  assert.equal(r.cue(0.52).index, 2);
  r.update(dt, 1.2);
  assert.equal(r.cue(0.52), null);
});
