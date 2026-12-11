import assert from 'node:assert/strict';
import { makeZones, scoreSide, sidesFor, presence, zoneCount } from './score.js';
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
t('número de zonas cresce até 4', () => { assert.deepEqual([0, 3, 6, 9].map(zoneCount), [2, 3, 4, 4]); });
console.log(n + ' testes passaram');
