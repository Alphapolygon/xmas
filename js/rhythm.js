// Phase measured from bass attacks across the bundled recording.
export const BPM = 155;
export const PERIOD = 60 / BPM;
export const OFFSET = 0.114;
export const KICK = 1,
  SNARE = 2,
  BUILD = 4;
export const PERFECT = 0.095;

export function makeGrid(duration) {
  const count = Math.max(0, Math.ceil((duration - OFFSET) / PERIOD));
  return Array.from({ length: count }, (_, i) => OFFSET + i * PERIOD);
}

// The media clock controls volleys. A local clock takes over during buffering,
// silence, missing beat data or playback failure. Never replay a backlog.
export class Rhythm {
  constructor() {
    this.reset([]);
  }

  reset(beats, marks = '') {
    this.marks = marks;
    this.beats = beats;
    this.cursor = 0;
    this.lastTime = -1;
    this.stalled = 0;
    this.local = 0;
    this.count = 0;
    this.fallback = true;
    this.phase = 0;
    this.distance = Infinity;
  }

  // Evaluate player input at event time instead of the previous animation frame.
  judge(time) {
    if (this.fallback) return { fallback: true, distance: Infinity };
    let count = this.cursor;
    while (count > 0 && this.beats[count - 1] > time) count--;
    while (count < this.beats.length && this.beats[count] <= time) count++;
    const since = time - (this.beats[count - 1] ?? -Infinity);
    const until = (this.beats[count] ?? Infinity) - time;
    return { count, phase: until < since ? 1 : 0, distance: Math.min(since, until), fallback: false };
  }

  // Prefer a nearby snare after the minimum warning time. Never hold a
  // volley indefinitely waiting for a suitable transient.
  cue(lead) {
    if (this.fallback) return null;
    let first = null;
    for (let i = this.cursor; i < this.beats.length; i++) {
      const delay = this.beats[i] - this.lastTime;
      if (delay > lead + 0.78 || (first && this.beats[i] - first.time > 0.45)) break;
      if (delay < lead) continue;
      const cue = { time: this.beats[i], index: i, grid: this.beats };
      if (this.marks[i] & SNARE) return cue;
      first ??= cue;
    }
    return first;
  }

  update(dt, time, boost = false) {
    if (time < this.lastTime) this.reset(this.beats, this.marks);
    this.stalled = this.lastTime === time ? this.stalled + dt : 0;
    this.lastTime = time;
    const before = this.cursor;
    while (this.cursor < this.beats.length && this.beats[this.cursor] <= time) this.cursor++;
    const elapsed = time - (this.beats[this.cursor - 1] ?? -Infinity);
    const remaining = (this.beats[this.cursor] ?? Infinity) - time;
    const interval = boost ? PERIOD / 2 : PERIOD;
    const usable = this.stalled < 0.45 && (elapsed < PERIOD || remaining < 0.5);
    if (usable) {
      this.fallback = false;
      this.local = 0;
      this.distance = Math.min(elapsed, remaining);
      this.phase = Number.isFinite(elapsed + remaining)
        ? elapsed / (elapsed + remaining)
        : Math.max(0, 1 - remaining / PERIOD);
      this.count = this.cursor;
      return this.cursor !== before && elapsed < 0.18;
    }
    const entering = !this.fallback;
    this.fallback = true;
    this.local -= dt;
    if (entering || this.local <= 0) {
      this.count++;
      this.local = interval;
      this.phase = this.distance = 0;
      return true;
    }
    this.phase = Math.max(0, 1 - this.local / interval);
    this.distance = Math.min(this.phase * interval, this.local);
    return false;
  }
}
