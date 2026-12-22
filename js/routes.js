// A separate seed per formation keeps its layout independent of combat and cosmetics.
export function seeded(text) {
  let n = 0;
  for (const c of text) n = (Math.imul(n, 31) + c.codePointAt(0)) >>> 0;
  return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
}

export const today = () => new Date().toISOString().slice(0, 10);
export const ships = [
  ['Comet', 0, 'Agile starter · faster steering'],
  ['Bastion', 4, 'Heavy hull · 40 extra shield'],
  ['Wisp', 10, 'Blink drive · faster dash and nova'],
  ['Gemini', 20, 'Escort · starts with one drone'],
];

export function songRoute(beats) {
  if (beats.length < 8) return [];
  // Divide the complete recording into ten sections. Each section controls one wave.
  return Array.from({ length: 10 }, (_, i) => {
    const start = Math.floor((i * (beats.length - 1)) / 10);
    const end = Math.max(start + 1, Math.floor(((i + 1) * (beats.length - 1)) / 10));
    const gaps = [];
    for (let j = start; j < end; j++) gaps.push(Math.round((beats[j + 1] - beats[j]) * 1000));
    const mean = (beats[end] - beats[start]) / (end - start);
    const rng = seeded(i + '|' + gaps.join(','));
    const accents = gaps.map((gap, j) => gap < mean * 880 || j % 4 === 0);
    return {
      shape: Math.floor(rng() * 4),
      offset: rng() * 6.28,
      speed: Math.min(1.25, Math.max(0.75, 0.42 / mean)),
      accents,
      density: 0.6 + rng() * 0.35,
      seed: gaps.join(','),
    };
  });
}

export function remix(fleet, wave, key, section) {
  if (wave % 5 === 0) return fleet;
  const rng = seeded(key + '|' + wave + '|' + (section?.seed || ''));
  const shape = section?.shape ?? Math.floor(rng() * 4);
  const phase = section?.offset ?? rng() * 6.28;
  const density = section?.density ?? 0.88;
  const chosen = fleet.filter((o, i) => i % 4 === 0 || rng() < density);
  for (const o of chosen) {
    const u = o.x + o.w / 2 - 0.5;
    o.y += [
      Math.abs(u) * 0.21,
      0.044 * Math.sin(u * 14 + phase),
      0.14 * u,
      0.05 * Math.cos(21 * u + phase),
    ][shape];
  }
  return chosen;
}
