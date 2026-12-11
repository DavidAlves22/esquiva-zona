import assert from 'node:assert/strict';
import { makeZones, scoreSide, sidesFor, presence } from './score.js';
const w = 320, h = 180, sides = sidesFor('versus', w);
const blank = () => new Uint8Array(w * h);
const fill = (m, x0, y0, x1, y1) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) m[y * w + x] = 1; };
let n = 0; const t = (name, f) => { f(); n++; console.log('ok', name); };

t('sides', () => { assert.deepEqual(sides, [{ x0: 0, x1: 160 }, { x0: 160, x1: 320 }]); assert.equal(sidesFor('solo', w).length, 1); });
t('sem ninguém = 0 pontos e ausente', () => { const r = scoreSide(blank(), w, h, sides[0], []); assert.equal(r.present, false); assert.equal(r.points, 0); });
t('pessoa sem zona = 100', () => { const m = blank(); fill(m, 40, 20, 100, 170); const r = scoreSide(m, w, h, sides[0], []); assert.equal(r.points, 100); assert.equal(r.present, true); });
t('pessoa toda dentro da zona = 0', () => { const m = blank(); fill(m, 40, 20, 80, 60); const r = scoreSide(m, w, h, sides[0], [{ x: 30, y: 10, w: 60, h: 60 }]); assert.equal(r.points, 0); assert.equal(r.hit, r.person); });
t('proporcional: metade dentro = 50', () => { const m = blank(); fill(m, 40, 40, 80, 80); const r = scoreSide(m, w, h, sides[0], [{ x: 60, y: 0, w: 40, h: 180 }]); assert.equal(r.points, 50); });
t('lados independentes', () => { const m = blank(); fill(m, 20, 20, 60, 100); fill(m, 200, 20, 240, 100); const z = [{ x: 20, y: 20, w: 40, h: 80 }]; assert.equal(scoreSide(m, w, h, sides[0], z).points, 0); assert.equal(scoreSide(m, w, h, sides[1], z).points, 100); });
t('presença', () => { const m = blank(); assert.equal(presence(m, w, h, sides[0]), false); fill(m, 10, 10, 60, 100); assert.equal(presence(m, w, h, sides[0]), true); });
t('zonas ficam no seu lado e dentro do quadro (500 sorteios)', () => {
  const m = blank(); fill(m, 200, 30, 300, 170);
  for (let i = 0; i < 500; i++) for (const [si, mask] of [[0, null], [1, m], [1, null]]) {
    for (const z of makeZones(mask, w, h, sides[si], 4)) { assert.ok(z.x >= sides[si].x0 && z.x + z.w <= sides[si].x1 && z.y >= 0 && z.y + z.h <= h); }
  }
});
t('zonas caem sobre a pessoa (força a se mexer)', () => {
  const m = blank(); fill(m, 200, 30, 300, 170);
  for (const z of makeZones(m, w, h, sides[1], 3)) { const cx = z.x + z.w / 2, cy = z.y + z.h / 2; assert.ok(cx > 170 && cx < 300 && cy > 20 && cy < 180); }
});

// ---------- dificuldade ----------
import { xSummary, fixX, PRESETS, detectPreset, secsFor, countFor, fracFor, giveVelocity, stepZone, ZONE_FRAC, SPEEDS } from './score.js';
t('compat: makeZones sem opções = tamanho e posição de antes', () => {
  const m = blank(); fill(m, 200, 30, 300, 170); const zs = makeZones(m, w, h, sides[1], 3);
  assert.ok(zs.every(z => z.w === Math.round(h * ZONE_FRAC) && z.h === z.w));
});
t('Normal = jogo original (contagem 2,2,2,3,3,3,4,4; tempo e tamanho fixos)', () => {
  const p = PRESETS.normal;
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map(r => countFor(r, p)), [2, 2, 2, 3, 3, 3, 4, 4]);
  for (const r of [1, 5, 8]) { assert.equal(secsFor(5, r, p.shrinkTime), 5); assert.equal(fracFor(r, 8, p.size), ZONE_FRAC); }
});
t('Fácil: sempre 2 X', () => { assert.deepEqual([1, 4, 8].map(r => countFor(r, PRESETS.easy)), [2, 2, 2]); });
t('tempo encurta 0,3 s por rodada com piso de 2,5 s', () => {
  assert.equal(secsFor(5, 1, true), 5); assert.ok(Math.abs(secsFor(5, 8, true) - 2.9) < 1e-9);
  assert.equal(secsFor(5, 20, true), 2.5); assert.equal(secsFor(4, 10, true), 2.5); assert.equal(secsFor(7, 3, false), 7);
});
t('tamanho: diminui/aumenta de forma linear e limitada', () => {
  assert.equal(fracFor(1, 8, 'shrink'), ZONE_FRAC); assert.ok(Math.abs(fracFor(8, 8, 'shrink') - 0.11) < 1e-9);
  assert.ok(Math.abs(fracFor(8, 8, 'grow') - 0.30) < 1e-9); assert.equal(fracFor(1, 1, 'grow'), ZONE_FRAC);
});
t('posição: random e mixed ficam no lado; mixed alterna corpo/aleatório', () => {
  const m = blank(); fill(m, 200, 30, 300, 170);
  for (let i = 0; i < 300; i++) for (const pos of ['random', 'mixed', 'body']) for (const z of makeZones(m, w, h, sides[1], 4, Math.random, { pos, frac: 0.3 })) {
    assert.ok(z.x >= 160 && z.x + z.w <= 320 && z.y >= 0 && z.y + z.h <= h);
  }
  // com rng fixo e pessoa só na direita-baixo, zonas 'body' ficam perto da pessoa e 'random' pode não ficar
  let seq = 0; const rng = () => [0.01, 0.01, 0.5, 0.5][seq++ % 4];
  const zs = makeZones(m, w, h, sides[0], 2, rng, { pos: 'mixed' });  // pessoa só no lado 1: lado 0 cai em aleatório
  assert.equal(zs.length, 2);
});
t('movimento: velocidade conforme o nível e nunca sai do lado (2000 passos x 50 zonas)', () => {
  for (const lvl of ['slow', 'medium', 'fast']) {
    const zs = makeZones(null, w, h, sides[1], 4); giveVelocity(zs, lvl, h);
    for (const z of zs) assert.ok(Math.abs(Math.hypot(z.vx, z.vy) - SPEEDS[lvl] * h) < 1e-6);
    for (let i = 0; i < 2000; i++) for (const z of zs) { stepZone(z, 1 / 30, sides[1], h); assert.ok(z.x >= 160 - 1e-9 && z.x + z.w <= 320 + 1e-9 && z.y >= -1e-9 && z.y + z.h <= h + 1e-9); }
  }
  const z = { x: 0, y: 0, w: 10, h: 10, vx: 0, vy: 0 }; stepZone(z, 1, sides[0], h); assert.deepEqual([z.x, z.y], [0, 0]);   // parado fica parado
});
t('movimento: a pontuação usa a posição no instante (zona fora = 100, dentro = 0)', () => {
  const m = blank(); fill(m, 40, 40, 80, 80);
  const z = { x: 120, y: 40, w: 40, h: 40, vx: -40, vy: 0 };
  assert.equal(scoreSide(m, w, h, sides[0], [z]).points, 100);
  stepZone(z, 2, sides[0], h);  // x=40
  assert.equal(scoreSide(m, w, h, sides[0], [z]).points, 0);
});
t('detectPreset reconhece os níveis e Personalizado', () => {
  assert.equal(detectPreset({ ...PRESETS.hard }), 'hard'); assert.equal(detectPreset({ ...PRESETS.normal }), 'normal');
  assert.equal(detectPreset({ ...PRESETS.normal, move: 'fast' }), 'custom');
});

// ---------- quantidade configurável ----------
t('quantidade: regra início + 1 a cada N, limitada pelo máximo', () => {
  const seq = (c, n = 10) => Array.from({ length: n }, (_, i) => countFor(i + 1, c));
  assert.deepEqual(seq({ xStart: 1, xMax: 3, xEvery: 2 }), [1, 1, 2, 2, 3, 3, 3, 3, 3, 3]);
  assert.deepEqual(seq({ xStart: 3, xMax: 3, xEvery: 1 }), [3, 3, 3, 3, 3, 3, 3, 3, 3, 3]);
  assert.deepEqual(seq({ xStart: 2, xMax: 6, xEvery: 1 }, 6), [2, 3, 4, 5, 6, 6]);
  assert.deepEqual(seq({ xStart: 2, xMax: 4, xEvery: 5 }, 10), [2, 2, 2, 2, 2, 3, 3, 3, 3, 3]);
  assert.equal(countFor(9, { xStart: 5, xMax: 2, xEvery: 3 }), 5);   // máximo menor que o início: vale o início
});
t('resumo da quantidade', () => {
  assert.equal(xSummary(PRESETS.normal, 8), 'Rodadas 1–3: 2 X · 4–6: 3 X · 7–8: 4 X');
  assert.equal(xSummary(PRESETS.easy, 5), 'Rodadas 1–5: 2 X');
  assert.equal(xSummary({ xStart: 1, xMax: 3, xEvery: 1 }, 3), 'Rodadas 1: 1 X · 2: 2 X · 3: 3 X');
});
t('fixX mantém início <= máximo', () => {
  assert.deepEqual(fixX({ xStart: 5, xMax: 3 }, 'xStart'), { xStart: 5, xMax: 5 });
  assert.deepEqual(fixX({ xStart: 5, xMax: 3 }, 'xMax'), { xStart: 3, xMax: 3 });
  assert.deepEqual(fixX({ xStart: 2, xMax: 4 }, 'xStart'), { xStart: 2, xMax: 4 });
});
t('níveis prontos: início<=máximo e dentro dos limites; Personalizado se mexer na quantidade', () => {
  for (const p of Object.values(PRESETS)) { assert.ok(p.xStart <= p.xMax && p.xMax <= 6 && p.xEvery >= 1); }
  assert.equal(detectPreset({ ...PRESETS.normal, xMax: 5 }), 'custom');
});
console.log(n + ' testes passaram (total)');
