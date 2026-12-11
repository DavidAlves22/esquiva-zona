// Lógica pura do jogo (sem DOM): zonas proibidas e pontuação por silhueta.
// mask: Uint8Array w*h (1 = pessoa). Zona: {x,y,w,h} em pixels da máscara.

export const ZONE_FRAC = 0.2;       // lado da zona = 20% da altura da máscara
export const MIN_PRESENCE = 0.012;  // fração mínima da área do lado ocupada por pessoa

export function sidesFor(mode, w) {
  return mode === 'solo' ? [{ x0: 0, x1: w }] : [{ x0: 0, x1: w >> 1 }, { x0: w >> 1, x1: w }];
}

// Sorteia zonas. opts.frac = lado da zona (fração da altura); opts.pos = 'body' | 'mixed' | 'random'.
// 'body': centradas em pixels de pessoa (obriga a se mexer). 'mixed': as de índice ímpar são aleatórias.
// Sem pessoa detectada, cai para posição aleatória no lado.
export function makeZones(mask, w, h, side, count, rng = Math.random, opts = {}) {
  const frac = opts.frac ?? ZONE_FRAC, pos = opts.pos ?? 'body';
  const s = Math.round(h * frac), zones = [];
  const cand = [];
  if (mask && pos !== 'random') for (let y = 0; y < h; y += 2) for (let x = side.x0; x < side.x1; x += 2) if (mask[y * w + x]) cand.push(x, y);
  for (let i = 0; i < count; i++) {
    const onBody = pos === 'body' || (pos === 'mixed' && i % 2 === 0);
    let x = 0, y = 0;
    for (let tries = 0; tries < 12; tries++) {   // evita zonas sobrepostas (se der)
      let cx, cy;
      if (onBody && cand.length >= 40) { const k = Math.floor(rng() * (cand.length / 2)) * 2; cx = cand[k]; cy = cand[k + 1]; }
      else { cx = side.x0 + rng() * (side.x1 - side.x0); cy = rng() * h; }
      x = Math.round(Math.min(Math.max(cx - s / 2, side.x0), side.x1 - s));
      y = Math.round(Math.min(Math.max(cy - s / 2, 0), h - s));
      if (!zones.some(z => Math.abs(z.x - x) < s * .8 && Math.abs(z.y - y) < s * .8)) break;
    }
    zones.push({ x, y, w: s, h: s, vx: 0, vy: 0 });
  }
  return zones;
}

// ---------- dificuldade ----------
export const PRESETS = {
  easy:   { shrinkTime: false, xStart: 2, xMax: 2, xEvery: 3, pos: 'body',  move: 'off',  size: 'fixed' },
  normal: { shrinkTime: false, xStart: 2, xMax: 4, xEvery: 3, pos: 'body',  move: 'off',  size: 'fixed' },   // = jogo original
  hard:   { shrinkTime: true,  xStart: 2, xMax: 4, xEvery: 3, pos: 'mixed', move: 'slow', size: 'fixed' },
};
export const OPTION_KEYS = ['shrinkTime', 'xStart', 'xMax', 'xEvery', 'pos', 'move', 'size'];
export const X_RANGES = { xStart: [1, 6], xMax: [1, 6], xEvery: [1, 5] };
export function detectPreset(c) {
  for (const [n, p] of Object.entries(PRESETS)) if (OPTION_KEYS.every(k => c[k] === p[k])) return n;
  return 'custom';
}

export const TIME_STEP = 0.3, TIME_FLOOR = 2.5;
// round: 1, 2, 3...  Tempo da rodada (segundos).
export function secsFor(base, round, shrinkTime) {
  return shrinkTime ? Math.max(Math.min(base, TIME_FLOOR), base - TIME_STEP * (round - 1)) : base;
}
// Quantidade de X por lado na rodada (1, 2, 3...): começa em xStart, +1 a cada xEvery rodadas, até xMax.
export function countFor(round, c) {
  const max = Math.max(c.xMax, c.xStart);
  return Math.min(max, c.xStart + Math.floor((round - 1) / c.xEvery));
}
// Texto-resumo, ex.: "Rodadas 1–3: 2 X · 4–6: 3 X · 7–8: 4 X"
export function xSummary(c, total) {
  const parts = [];
  for (let r = 1; r <= total; r++) {
    const n = countFor(r, c), last = parts[parts.length - 1];
    if (last && last.n === n) last.to = r; else parts.push({ from: r, to: r, n });
  }
  return 'Rodadas ' + parts.map(p => `${p.from === p.to ? p.from : p.from + '–' + p.to}: ${p.n} X`).join(' · ');
}
// Mantém início <= máximo. changed = chave que o usuário acabou de mexer.
export function fixX(c, changed) {
  if (c.xStart > c.xMax) { if (changed === 'xMax') c.xStart = c.xMax; else c.xMax = c.xStart; }
  return c;
}
export const SIZE_DELTA = { shrink: -0.09, grow: 0.10 };
// Tamanho do X (fração da altura): fixo, ou muda linearmente da 1ª até a última rodada.
export function fracFor(round, total, size) {
  if (size === 'fixed' || !SIZE_DELTA[size]) return ZONE_FRAC;
  return ZONE_FRAC + SIZE_DELTA[size] * (round - 1) / Math.max(total - 1, 1);
}

// ---------- movimento ----------
export const SPEEDS = { slow: 0.10, medium: 0.20, fast: 0.32 };   // alturas de quadro por segundo
export function giveVelocity(zones, level, h, rng = Math.random) {
  const sp = (SPEEDS[level] || 0) * h;
  for (const z of zones) { const a = rng() * Math.PI * 2; z.vx = Math.cos(a) * sp; z.vy = Math.sin(a) * sp; }
}
// Move a zona por dt segundos e quica nas bordas do próprio lado.
export function stepZone(z, dt, side, h) {
  z.x += z.vx * dt; z.y += z.vy * dt;
  if (z.x < side.x0) { z.x = side.x0; z.vx = Math.abs(z.vx); }
  if (z.x + z.w > side.x1) { z.x = side.x1 - z.w; z.vx = -Math.abs(z.vx); }
  if (z.y < 0) { z.y = 0; z.vy = Math.abs(z.vy); }
  if (z.y + z.h > h) { z.y = h - z.h; z.vy = -Math.abs(z.vy); }
}

export function inZones(zones, x, y) {
  for (const z of zones) if (x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h) return true;
  return false;
}

// person = pixels de pessoa no lado; hit = pixels dentro de alguma zona.
// pontos = 100 * (1 - hit/person); sem ninguém no lado = 0 pontos.
export function scoreSide(mask, w, h, side, zones, k = 1) {
  let person = 0, hit = 0;
  for (let y = 0; y < h; y++) for (let x = side.x0; x < side.x1; x++) {
    if (!mask[y * w + x]) continue;
    person++;
    if (inZones(zones, x, y)) hit++;
  }
  const present = person >= MIN_PRESENCE * (side.x1 - side.x0) * h;
  const points = present ? Math.round(100 * (1 - Math.min(1, k * hit / person))) : 0;   // k=2 nas rodadas especiais
  return { person, hit, present, points };
}

export function presence(mask, w, h, side) {
  let n = 0;
  for (let y = 0; y < h; y++) for (let x = side.x0; x < side.x1; x++) if (mask[y * w + x]) n++;
  return n >= MIN_PRESENCE * (side.x1 - side.x0) * h;
}

// ---------- rodadas especiais ----------
export const SPECIALS = ['floor', 'ceiling', 'corridor', 'wall', 'window', 'corners'];
export const SPECIAL_INFO = {
  floor:    { label: 'CHÃO!',     hint: 'PULE!' },
  ceiling:  { label: 'TETO!',     hint: 'AGACHE!' },
  corridor: { label: 'CORREDOR!', hint: 'FIQUE NO MEIO!' },
  wall:     { label: 'MURALHA!',  hint: 'VÁ PARA UMA PONTA!' },
  window:   { label: 'JANELA!',   hint: 'PASSE PELO BURACO!' },
  corners:  { label: 'CANTOS!',   hint: 'FIQUE NO CENTRO!' },
};
export const SPECIAL_FREQ = { rare: 0.2, medium: 0.35, often: 0.5 };
export const SPECIAL_K = 2;   // nas rodadas especiais o contato com os X vale o dobro

// Sorteia se a rodada é especial. Rodada 1 e rodada logo após uma especial são sempre normais;
// evita repetir o padrão anterior quando há outra opção. Retorna a chave do padrão ou null.
export function pickSpecial(round, enabled, freq, prevWasSpecial, prevPattern, rng = Math.random) {
  const list = (enabled || []).filter(k => SPECIALS.includes(k));
  if (round <= 1 || prevWasSpecial || !list.length) return null;
  if (rng() >= (SPECIAL_FREQ[freq] ?? SPECIAL_FREQ.medium)) return null;
  const pool = list.length > 1 ? list.filter(k => k !== prevPattern) : list;
  return pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
}

// Caixa da pessoa no lado (ignora ruído: linhas/colunas com menos de 3 pixels). null se ninguém.
export function personBox(mask, w, h, side) {
  const rows = new Uint16Array(h), cols = new Uint16Array(side.x1 - side.x0);
  for (let y = 0; y < h; y++) for (let x = side.x0; x < side.x1; x++) if (mask[y * w + x]) { rows[y]++; cols[x - side.x0]++; }
  const first = a => a.findIndex(v => v >= 3), last = a => { for (let i = a.length - 1; i >= 0; i--) if (a[i] >= 3) return i; return -1; };
  const y0 = first(rows), y1 = last(rows), c0 = first(cols), c1 = last(cols);
  if (y0 < 0 || c0 < 0) return null;
  return { y0, y1, x0: side.x0 + c0, x1: side.x0 + c1 };
}

// Monta as zonas (retângulos) do padrão para um lado. Chão/Teto se ajustam à altura da pessoa.
export function specialZones(pattern, side, w, h, mask) {
  const sw = side.x1 - side.x0, R = (x, y, ww, hh) => ({ x: Math.round(x), y: Math.round(y), w: Math.round(ww), h: Math.round(hh), vx: 0, vy: 0 });
  const box = mask ? personBox(mask, w, h, side) : null;
  const y0 = box ? box.y0 : h * 0.15, y1 = box ? box.y1 : h * 0.95, ph = Math.max(y1 - y0, h * 0.3);
  switch (pattern) {
    case 'floor': { const top = Math.max(0, y1 - 0.15 * ph); return [R(side.x0, top, sw, Math.min(h, y1 + 0.12 * ph) - top)]; }
    case 'ceiling': return [R(side.x0, 0, sw, Math.min(h, y0 + 0.18 * ph))];
    case 'corridor': { const c = 0.3 * sw; return [R(side.x0, 0, c, h), R(side.x1 - c, 0, c, h)]; }
    case 'wall': { const c = 0.3 * sw; return [R(side.x0 + (sw - c) / 2, 0, c, h)]; }
    case 'window': {
      const pw = box ? box.x1 - box.x0 : 0.3 * sw, gap = Math.min(0.55 * sw, Math.max(0.3 * sw, pw * 1.3));
      const gx = side.x0 + Math.random() * (sw - gap), out = [];
      if (gx - side.x0 >= 1) out.push(R(side.x0, 0, gx - side.x0, h));
      if (side.x1 - (gx + gap) >= 1) out.push(R(gx + gap, 0, side.x1 - (gx + gap), h));
      return out;
    }
    case 'corners': { const s = 0.28 * h; return [R(side.x0, 0, s, s), R(side.x1 - s, 0, s, s), R(side.x0, h - s, s, s), R(side.x1 - s, h - s, s, s)]; }
  }
  return [];
}
