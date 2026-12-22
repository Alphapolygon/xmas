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

self.onmessage = ({ data }) => {
  self.postMessage(findBeats(data.samples, data.rate));
};
