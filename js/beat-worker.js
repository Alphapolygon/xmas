function findBeats(samples, rate) {
  const n = Math.floor((samples.length * 100) / rate);
  const flux = new Float32Array(n);
  let bass = 0,
    prev = 0,
    strongest = 0;
  const a = 1 - Math.exp((-2 * Math.PI * 155) / rate);
  for (let i = 0; i < n; i++) {
    let lo = 0,
      all = 0;
    const end = Math.floor(((i + 1) * rate) / 100);
    for (let j = Math.floor((i * rate) / 100); j < end; j++) {
      const x = samples[j];
      bass += a * (x - bass);
      lo += bass * bass;
      all += x * x;
    }
    const energy = Math.sqrt(lo) + 0.3 * Math.sqrt(all);
    flux[i] = Math.sqrt(Math.max(0, energy - prev));
    strongest = Math.max(strongest, flux[i]);
    prev = energy;
  }
  if (strongest < 0.005) return [];
  const peaks = [];
  for (let i = 0; i < n; i++) {
    if (flux[i] < strongest * 0.1) continue;
    let sum = 0;
    for (let k = Math.max(0, i - 15); k < Math.min(n, i + 16); k++) sum += flux[k];
    if (flux[i] * 31 < sum * 1.7) continue;
    const last = peaks[peaks.length - 1];
    if (last === undefined || i - last >= 17) peaks.push(i);
    else if (flux[i] > flux[last]) peaks[peaks.length - 1] = i;
  }
  // Follow local tempo in overlapping windows. Anchor shots to real attacks.
  const beats = [];
  let left = 0,
    right = 0;
  for (let start = 0; start < n; start += 400) {
    while (left < peaks.length && peaks[left] < start - 400) left++;
    while (right < peaks.length && peaks[right] < start + 800) right++;
    const local = peaks.slice(left, right);
    const hist = new Float32Array(170);
    for (let i = 0; i < local.length; i++)
      for (let j = i + 1; j < local.length; j++) {
        const d = local[j] - local[i];
        if (d > 166) break;
        for (let k = -2; k <= 2; k++) hist[d + k] += (3 - Math.abs(k)) * flux[local[i]] * flux[local[j]];
      }
    let period = 50,
      best = 0;
    for (let p = 33; p <= 82; p++) {
      const score = (hist[p] + 0.45 * hist[p * 2]) * (1 - 0.004 * Math.abs(p - 50));
      if (score > best) {
        best = score;
        period = p;
      }
    }
    let anchor = 0,
      weight = -1;
    for (const t of local) {
      let w = 0;
      for (const j of local) {
        const d = (j - t) / period;
        w += flux[j] * Math.max(0, 1 - Math.abs(d - Math.round(d)) * 5);
      }
      if (w > weight) {
        weight = w;
        anchor = t;
      }
    }
    for (const t of local) {
      if (t < start || t >= start + 400) continue;
      const phase = (t - anchor) / period;
      if (best && Math.abs(phase - Math.round(phase)) > 0.21) continue;
      if (!beats.length || t / 100 - beats[beats.length - 1] > 0.255) beats.push(t / 100);
    }
  }
  return beats;
}

// Constant-peak band-pass filters. A kick has a strong low-frequency attack.
// A snare has a simultaneous body transient and a noisy high-frequency attack.
function band(rate, hz, q) {
  const w = (2 * Math.PI * hz) / rate;
  const alpha = Math.sin(w) / (2 * q);
  const a = alpha / (1 + alpha);
  const b = (2 * Math.cos(w)) / (1 + alpha);
  const c = (1 - alpha) / (1 + alpha);
  let u = 0,
    v = 0;
  return (x) => {
    const y = a * x + u;
    u = v + b * y;
    v = -a * x - c * y;
    return y;
  };
}

export function accents(samples, rate, beats) {
  if (!beats.length) return '';
  const count = Math.floor((samples.length * 100) / rate);
  const bass = band(rate, 76, 1.3),
    body = band(rate, 205, 1.5),
    high = band(rate, Math.min(3400, rate * 0.38), 0.8);
  const low = new Float32Array(count),
    snap = new Float32Array(count),
    power = new Float32Array(count + 1);
  let lBase = 0,
    mBase = 0,
    hBase = 0;
  for (let i = 0; i < count; i++) {
    let l = 0,
      m = 0,
      h = 0;
    const end = Math.floor(((i + 1) * rate) / 100);
    for (let j = Math.floor((i * rate) / 100); j < end; j++) {
      const x = samples[j];
      l += bass(x) ** 2;
      m += body(x) ** 2;
      h += high(x) ** 2;
    }
    const scale = 100 / rate;
    l = Math.sqrt(l * scale);
    m = Math.sqrt(m * scale);
    h = Math.sqrt(h * scale);
    // Suppress the neighboring band's bleed from pure bass and mid tones.
    low[i] = Math.max(0, l - lBase * 1.25 - 0.52 * m);
    snap[i] = Math.sqrt(Math.max(0, m - mBase) * Math.max(0, h - hBase * 1.4 - 0.1 * l - 0.09 * m));
    power[i + 1] = power[i] + l * 0.45 + m + h * 2;
    lBase += (l - lBase) * 0.11;
    mBase += (m - mBase) * 0.11;
    hBase += (h - hBase) * 0.11;
  }
  const scores = beats.map((time) => {
    const pos = Math.round(time * 100);
    let kick = 0,
      snare = 0;
    for (let i = Math.max(0, pos - 6); i < Math.min(count, pos + 11); i++) {
      kick = Math.max(kick, low[i]);
      snare = Math.max(snare, snap[i]);
    }
    const mean = (from, to) => (power[to] - power[from]) / (to - from);
    const build =
      pos >= 320 &&
      pos <= count &&
      mean(pos - 120, pos) > 0.04 &&
      mean(pos - 120, pos) > mean(pos - 320, pos - 120) * 1.105;
    return { kick, snare, build };
  });
  const threshold = (key, fraction, floor) => {
    const values = scores.map((s) => s[key]).sort((a, b) => a - b);
    return Math.max(floor, values[Math.floor(values.length * fraction)]);
  };
  const k = threshold('kick', 0.5, 0.018),
    s = threshold('snare', 0.68, 0.008);
  // One three-bit digit per beat keeps the precomputed soundtrack map small.
  return scores
    .map((a) => Number(a.kick >= k) + 2 * Number(a.snare >= s) + 4 * Number(a.build))
    .join('');
}

if (typeof self !== 'undefined' && typeof document === 'undefined') {
  self.onmessage = ({ data }) => {
    const beats = findBeats(data.samples, data.rate);
    self.postMessage({ beats, marks: accents(data.samples, data.rate, beats) });
  };
}
