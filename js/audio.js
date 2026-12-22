import { BPM, Rhythm, makeGrid } from './rhythm.js';

import { POLAR_MARKS } from './polar-circuit.js';

const DEFAULT = new URL('../audio/polar-circuit.mp3', import.meta.url);

export class Soundtrack {
  constructor(settings, notify) {
    this.settings = settings;
    this.notify = notify;
    this.rhythm = new Rhythm();
    this.cache = new WeakMap();
    this.files = [];
    this.index = 0;
    this.version = 0;
    this.playing = false;
    this.select([]);
  }

  unlock() {
    try {
      this.ctx ??= new AudioContext();
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    } catch {
      /* The HTML media player works without synthesized effects. */
    }
  }

  select(files, index = 0) {
    this.files = files;
    this.index = index;
    const version = ++this.version;
    const file = files[index];
    this.worker?.terminate();
    this.worker = null;
    if (this.media) {
      this.media.pause();
      this.media.removeAttribute('src');
      this.media.load();
    }
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = file ? URL.createObjectURL(file) : null;
    this.rhythm.reset([]);
    this.name = file?.name ?? 'Polar Circuit · ' + BPM;
    this.label = file ? 'Analyzing…' : this.name;
    const media = (this.media = new Audio());
    media.preload = 'metadata';
    media.volume = this.settings.music;
    media.onloadedmetadata = () => {
      if (version === this.version && !file && Number.isFinite(media.duration)) {
        this.rhythm.reset(makeGrid(media.duration), POLAR_MARKS);
      }
    };
    media.onerror = () => {
      if (version !== this.version) return;
      this.rhythm.reset([]);
      this.label = 'Auto fire';
      this.notify('Audio unavailable · automatic fire');
    };
    media.onended = () => {
      if (version !== this.version) return;
      if (files.length > 1 && !this.repeatOne) this.next();
      else {
        this.rewind();
        if (this.playing) this.play();
      }
    };
    media.src = this.url || DEFAULT.href;
    if (file) this.analyze(file, version);
    if (this.playing) this.play();
  }

  async analyze(file, version) {
    const complete = ({ beats = [], marks = '' } = {}) => {
      if (version !== this.version) return;
      this.worker?.terminate();
      this.worker = null;
      this.rhythm.reset(beats, marks);
      this.label = beats.length ? this.name : 'Auto fire · ' + this.name;
    };
    if (this.cache.has(file)) return complete(this.cache.get(file));
    try {
      this.unlock();
      const raw = await file.arrayBuffer();
      if (version !== this.version) return;
      const buffer = await this.ctx.decodeAudioData(raw);
      if (version !== this.version) return;
      const worker = (this.worker = new Worker(new URL('./beat-worker.js', import.meta.url), {
        type: 'module',
      }));
      worker.onmessage = ({ data }) => {
        this.cache.set(file, data);
        complete(data);
      };
      worker.onerror = () => complete();
      const samples = buffer.getChannelData(0).slice();
      worker.postMessage({ samples, rate: buffer.sampleRate }, [samples.buffer]);
    } catch {
      complete();
    }
  }

  next() {
    if (this.files.length > 1) this.select(this.files, (this.index + 1) % this.files.length);
    else {
      this.rewind();
      if (this.playing) this.play();
    }
  }

  rewind() {
    this.media.currentTime = 0;
    this.rhythm.reset(this.rhythm.beats, this.rhythm.marks);
  }

  play() {
    this.unlock();
    this.playing = true;
    const media = this.media;
    media.play().catch(() => {
      if (this.playing && media === this.media && media.paused) {
        this.notify('Automatic fire · tap Next to retry audio');
      }
    });
  }

  pause() {
    this.playing = false;
    this.media.pause();
  }

  tone(hz, end, len, level = 1) {
    const audio = this.ctx,
      fx = this.settings.effects;
    if (!audio || !fx || audio.state !== 'running') return;
    const t = audio.currentTime,
      o = audio.createOscillator(),
      v = audio.createGain();
    o.type = 'triangle';
    o.frequency.value = hz;
    o.frequency.exponentialRampToValueAtTime(end, t + len);
    v.gain.value = fx * level;
    v.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(v);
    v.connect(audio.destination);
    o.start();
    o.stop(t + len);
  }
}
