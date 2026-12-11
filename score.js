// Lógica pura do jogo (sem DOM): zonas proibidas e pontuação por silhueta.
// mask: Uint8Array w*h (1 = pessoa). Zona: {x,y,w,h} em pixels da máscara.

export const ZONE_FRAC = 0.2;       // lado da zona = 20% da altura da máscara
export const MIN_PRESENCE = 0.012;  // fração mínima da área do lado ocupada por pessoa

export function sidesFor(mode, w) {
  return mode === 'solo' ? [{ x0: 0, x1: w }] : [{ x0: 0, x1: w >> 1 }, { x0: w >> 1, x1: w }];
}

export function zoneCount(round) { return Math.min(4, 2 + Math.floor(round / 3)); }

// Sorteia zonas centradas em pixels de pessoa (obriga a se mexer); sem pessoa, posição aleatória.
export function makeZones(mask, w, h, side, count, rng = Math.random) {
  const s = Math.round(h * ZONE_FRAC), zones = [];
  const cand = [];
  if (mask) for (let y = 0; y < h; y += 2) for (let x = side.x0; x < side.x1; x += 2) if (mask[y * w + x]) cand.push(x, y);
  for (let i = 0; i < count; i++) {
    let x = 0, y = 0;
    for (let tries = 0; tries < 12; tries++) {   // evita zonas sobrepostas (se der)
      let cx, cy;
      if (cand.length >= 40) { const k = Math.floor(rng() * (cand.length / 2)) * 2; cx = cand[k]; cy = cand[k + 1]; }
      else { cx = side.x0 + rng() * (side.x1 - side.x0); cy = rng() * h; }
      x = Math.round(Math.min(Math.max(cx - s / 2, side.x0), side.x1 - s));
      y = Math.round(Math.min(Math.max(cy - s / 2, 0), h - s));
      if (!zones.some(z => Math.abs(z.x - x) < s * .8 && Math.abs(z.y - y) < s * .8)) break;
    }
    zones.push({ x, y, w: s, h: s });
  }
  return zones;
}

export function inZones(zones, x, y) {
  for (const z of zones) if (x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h) return true;
  return false;
}

// person = pixels de pessoa no lado; hit = pixels dentro de alguma zona.
// pontos = 100 * (1 - hit/person); sem ninguém no lado = 0 pontos.
export function scoreSide(mask, w, h, side, zones) {
  let person = 0, hit = 0;
  for (let y = 0; y < h; y++) for (let x = side.x0; x < side.x1; x++) {
    if (!mask[y * w + x]) continue;
    person++;
    if (inZones(zones, x, y)) hit++;
  }
  const present = person >= MIN_PRESENCE * (side.x1 - side.x0) * h;
  const points = present ? Math.round(100 * (1 - hit / person)) : 0;
  return { person, hit, present, points };
}

export function presence(mask, w, h, side) {
  let n = 0;
  for (let y = 0; y < h; y++) for (let x = side.x0; x < side.x1; x++) if (mask[y * w + x]) n++;
  return n >= MIN_PRESENCE * (side.x1 - side.x0) * h;
}
