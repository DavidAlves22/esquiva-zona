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
// Espaçamento entre os X: distância mínima (em lados de X, medida em Chebyshev), tentativas e se escolhe a melhor posição quando não cabe.
// 'free' = comportamento original (12 tentativas, aceita a última se falhar).
export const GAPS = {
  free:      { min: .8,  tries: 12, best: false },
  separated: { min: 1,   tries: 40, best: true },
  spread:    { min: 1.6, tries: 40, best: true },
};
export function makeZones(mask, w, h, side, count, rng = Math.random, opts = {}) {
  const frac = opts.frac ?? ZONE_FRAC, pos = opts.pos ?? 'body', gap = GAPS[opts.gap] ?? GAPS.free;
  const s = Math.round(h * frac), zones = [];
  const cand = [];
  if (mask && pos !== 'random') for (let y = 0; y < h; y += 2) for (let x = side.x0; x < side.x1; x += 2) if (mask[y * w + x]) cand.push(x, y);
  const dist = (x, y) => zones.reduce((m, z) => Math.min(m, Math.max(Math.abs(z.x - x), Math.abs(z.y - y))), Infinity);
  for (let i = 0; i < count; i++) {
    const onBody = pos === 'body' || (pos === 'mixed' && i % 2 === 0);
    let x = 0, y = 0, bx = 0, by = 0, bd = -1;
    for (let tries = 0; tries < gap.tries; tries++) {   // afasta as zonas umas das outras (se der)
      let cx, cy;
      if (onBody && cand.length >= 40) { const k = Math.floor(rng() * (cand.length / 2)) * 2; cx = cand[k]; cy = cand[k + 1]; }
      else { cx = side.x0 + rng() * (side.x1 - side.x0); cy = rng() * h; }
      x = Math.round(Math.min(Math.max(cx - s / 2, side.x0), side.x1 - s));
      y = Math.round(Math.min(Math.max(cy - s / 2, 0), h - s));
      const d = dist(x, y);
      if (d >= s * gap.min) { bx = x; by = y; bd = d; break; }
      if (d > bd) { bx = x; by = y; bd = d; }
    }
    if (gap.best) { x = bx; y = by; }   // não coube: fica a melhor posição testada (a mais afastada)
    zones.push({ x, y, w: s, h: s, vx: 0, vy: 0 });
  }
  return zones;
}

// ---------- dificuldade ----------
export const PRESETS = {
  easy:   { shrinkTime: false, xStart: 2, xMax: 2, xEvery: 3, pos: 'body',  move: 'off',  size: 'fixed', gap: 'free' },
  normal: { shrinkTime: false, xStart: 2, xMax: 4, xEvery: 3, pos: 'body',  move: 'off',  size: 'fixed', gap: 'free' },   // = jogo original
  hard:   { shrinkTime: true,  xStart: 2, xMax: 4, xEvery: 3, pos: 'mixed', move: 'slow', size: 'fixed', gap: 'free' },
};
export const OPTION_KEYS = ['shrinkTime', 'xStart', 'xMax', 'xEvery', 'pos', 'move', 'size', 'gap'];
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

// ---------- círculo da mão (começar a rodada) ----------
export const CIRCLE_R = 0.11;       // raio, fração da altura do quadro
export const CIRCLE_Y = 0.30;       // altura do centro (abaixo da barra do placar)
export const CIRCLE_FILL = 0.35;    // fração do círculo coberta pela silhueta para contar como ocupado
export const HOLD_SECS = 3;
export const HOLD_GRACE = 0.3;      // falha curta da detecção não zera o anel

// Círculo no canto superior EXTERNO de cada time (solo: canto superior direito). Coordenadas normalizadas (0..1);
// aspect = largura/altura do quadro.
export function circleFor(idx, count, aspect = 16 / 9) {
  const m = CIRCLE_R / aspect + 0.03;
  return { cx: count > 1 && idx === 0 ? m : 1 - m, cy: CIRCLE_Y, r: CIRCLE_R };
}
// Fração do círculo (elipse na grade da máscara) coberta pela silhueta.
export function circleFill(mask, w, h, c, aspect = w / h) {
  const cx = c.cx * w, cy = c.cy * h, ry = c.r * h, rx = c.r * h * w / (aspect * h);
  let tot = 0, on = 0;
  for (let y = Math.max(0, Math.floor(cy - ry)); y <= Math.min(h - 1, Math.ceil(cy + ry)); y++)
    for (let x = Math.max(0, Math.floor(cx - rx)); x <= Math.min(w - 1, Math.ceil(cx + rx)); x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1) { tot++; if (mask[y * w + x]) on++; }
    }
  return tot ? on / tot : 0;
}
// Estado do anel: hs = {since, last} (ms). Retorna segundos segurados (0 se solto por mais que a tolerância).
export function holdStep(hs, occupied, now, grace = HOLD_GRACE) {
  if (occupied) { if (hs.since == null) hs.since = now; hs.last = now; }
  else if (hs.since != null && now - hs.last > grace * 1000) hs.since = null;
  return hs.since == null ? 0 : (now - hs.since) / 1000;
}

// ---------- fotos ----------
export const MAX_MATCHES = 30;
const p2 = n => String(n).padStart(2, '0');
export function matchTitle(d) { return `Partida ${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}`; }
export function fileName(id, round) {
  const d = new Date(id);
  return `esquiva-zona_${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}_${p2(d.getHours())}-${p2(d.getMinutes())}_rodada-${round}.jpg`;
}
// ids das partidas a apagar para ficar com as `keep` mais recentes (id = data de início em ms).
export function pruneList(ids, keep = MAX_MATCHES) { return [...ids].sort((a, b) => b - a).slice(keep); }

// ---------- zoom da câmera ----------
// caps = {min, max, step} informado pela própria câmera (track.getCapabilities().zoom); null se não houver suporte.
export const ZOOM_PRESETS = [0.5, 0.6, 0.8, 1, 1.5, 2];
export function zoomOptions(caps) { return caps ? ZOOM_PRESETS.filter(v => v >= caps.min - 1e-9 && v <= caps.max + 1e-9) : []; }
export function clampZoom(z, caps) { return caps ? Math.min(caps.max, Math.max(caps.min, z)) : z; }
export function stepZoom(z, dir, caps) { const st = Math.max(caps?.step || 0.1, 0.1); return clampZoom(Math.round((z + dir * st) * 100) / 100, caps); }
export const fmtZoom = z => String(Math.round(z * 100) / 100).replace('.', ',') + '×';
export function validCaps(c) { return !!c && Number.isFinite(c.min) && Number.isFinite(c.max) && c.min > 0 && c.max >= c.min && c.max <= 100; }
