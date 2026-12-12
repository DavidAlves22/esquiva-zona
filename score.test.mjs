import assert from 'node:assert/strict';
import { makeZones, scoreSide, sidesFor, presence, GAPS } from './score.js';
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

// ---------- rodadas especiais ----------
import { pickSpecial, personBox, specialZones, SPECIALS, SPECIAL_K, SPECIAL_FREQ } from './score.js';
const seqRng = vals => { let i = 0; return () => vals[i++ % vals.length]; };
t('especial: rodada 1 nunca; depois de especial nunca; lista vazia nunca', () => {
  assert.equal(pickSpecial(1, SPECIALS, 'often', false, null, () => 0), null);
  assert.equal(pickSpecial(5, SPECIALS, 'often', true, 'floor', () => 0), null);
  assert.equal(pickSpecial(5, [], 'often', false, null, () => 0), null);
  assert.equal(pickSpecial(5, ['xx'], 'often', false, null, () => 0), null);   // chave inválida é ignorada
});
t('especial: frequência rara/média/frequente (20/35/50%) e padrão só entre os marcados', () => {
  for (const [f, p] of Object.entries(SPECIAL_FREQ)) {
    let hits = 0; const N = 20000, rng = (() => { let x = 12345; return () => (x = (x * 1664525 + 1013904223) % 4294967296) / 4294967296; })();
    for (let i = 0; i < N; i++) { const r = pickSpecial(4, ['floor', 'wall'], f, false, null, rng); if (r) { hits++; assert.ok(r === 'floor' || r === 'wall'); } }
    assert.ok(Math.abs(hits / N - p) < 0.02, f + ' ' + hits / N);
  }
});
t('especial: não repete o padrão anterior havendo outro; com um só, repete', () => {
  for (let i = 0; i < 200; i++) assert.notEqual(pickSpecial(4, ['floor', 'wall', 'corners'], 'often', false, 'wall', Math.random) ?? 'x', 'wall');
  assert.equal(pickSpecial(4, ['floor'], 'often', false, 'floor', () => 0), 'floor');
});
t('personBox ignora ruído e acha a caixa', () => {
  const m = blank(); fill(m, 40, 30, 90, 170); m[5 * w + 10] = 1;          // 1 pixel solto não conta
  assert.deepEqual(personBox(m, w, h, sides[0]), { y0: 30, y1: 169, x0: 40, x1: 89 });
  assert.equal(personBox(blank(), w, h, sides[0]), null);
});
const inside = (zs, side) => zs.every(z => z.x >= side.x0 && z.x + z.w <= side.x1 && z.y >= 0 && z.y + z.h <= h && z.w > 0 && z.h > 0);
t('todos os padrões: dentro do lado, parados, com e sem pessoa (lado 0 e 1, 200x)', () => {
  const m = blank(); fill(m, 200, 30, 260, 170);
  for (let i = 0; i < 200; i++) for (const p of SPECIALS) for (const [mk, si] of [[m, 1], [null, 1], [m, 0], [blank(), 0]]) {
    const zs = specialZones(p, sides[si], w, h, mk); assert.ok(zs.length >= 1 && inside(zs, sides[si]), p);
    assert.ok(zs.every(z => z.vx === 0 && z.vy === 0));
  }
});
t('Chão: pessoa parada perde pontos (x2); pessoa com os pés levantados ~100', () => {
  const stand = blank(); fill(stand, 200, 30, 240, 170);          // pés em y=169
  const jump = blank(); fill(jump, 200, 5, 240, 145);              // mesma altura, 25px acima do chão
  const zs = specialZones('floor', sides[1], w, h, stand);         // referência = pessoa parada
  const a = scoreSide(stand, w, h, sides[1], zs, SPECIAL_K), b = scoreSide(jump, w, h, sides[1], zs, SPECIAL_K);
  assert.ok(a.points <= 70, 'parado ' + a.points); assert.ok(b.points >= 95, 'pulando ' + b.points);
});
t('Teto: em pé perde pontos; agachado ~100', () => {
  const stand = blank(); fill(stand, 200, 30, 240, 170); const crouch = blank(); fill(crouch, 200, 70, 240, 170);
  const zs = specialZones('ceiling', sides[1], w, h, stand);
  assert.ok(scoreSide(stand, w, h, sides[1], zs, 2).points <= 70); assert.ok(scoreSide(crouch, w, h, sides[1], zs, 2).points >= 95);
});
t('Corredor: no meio = 100; na lateral = baixo. Muralha: no centro = baixo; na ponta = 100', () => {
  const mid = blank(); fill(mid, 225, 30, 255, 170); const edge = blank(); fill(edge, 165, 30, 195, 170);   // lado 1: 160..320
  let zs = specialZones('corridor', sides[1], w, h, mid);
  assert.equal(scoreSide(mid, w, h, sides[1], zs).points, 100); assert.ok(scoreSide(edge, w, h, sides[1], zs).points < 5);
  zs = specialZones('wall', sides[1], w, h, mid);
  assert.ok(scoreSide(mid, w, h, sides[1], zs).points < 5); assert.equal(scoreSide(edge, w, h, sides[1], zs).points, 100);
});
t('Janela: o buraco cabe a pessoa; quem fica fora do buraco perde (200 sorteios)', () => {
  const p = blank(); fill(p, 200, 30, 240, 170);                  // largura 40
  for (let i = 0; i < 200; i++) {
    const zs = specialZones('window', sides[1], w, h, p), gaps = [];
    let cursor = 160; for (const z of zs.sort((a, b) => a.x - b.x)) { if (z.x > cursor) gaps.push([cursor, z.x]); cursor = z.x + z.w; } if (cursor < 320) gaps.push([cursor, 320]);
    assert.equal(gaps.length, 1); assert.ok(gaps[0][1] - gaps[0][0] >= 40 * 1.3 - 2, 'buraco pequeno');
    const inHole = blank(); fill(inHole, Math.round(gaps[0][0]) + 2, 30, Math.round(gaps[0][0]) + 42, 170);
    assert.equal(scoreSide(inHole, w, h, sides[1], zs).points, 100);
  }
});
t('Cantos: 4 quadrados nos cantos, centro livre', () => {
  const zs = specialZones('corners', sides[0], w, h, null); assert.equal(zs.length, 4);
  const c = blank(); fill(c, 60, 60, 100, 120); assert.equal(scoreSide(c, w, h, sides[0], zs).points, 100);
  const k = blank(); fill(k, 0, 0, 20, 20); assert.ok(scoreSide(k, w, h, sides[0], zs).points < 5);
});
t('pontuação com k=2: contato conta o dobro e satura em 0; k=1 inalterado', () => {
  const m = blank(); fill(m, 40, 40, 80, 80); const z = [{ x: 60, y: 0, w: 40, h: 180 }];   // metade dentro
  assert.equal(scoreSide(m, w, h, sides[0], z).points, 50); assert.equal(scoreSide(m, w, h, sides[0], z, 2).points, 0);
  const q = blank(); fill(q, 40, 40, 80, 80); const z2 = [{ x: 70, y: 0, w: 40, h: 180 }];   // 25% dentro
  assert.equal(scoreSide(q, w, h, sides[0], z2).points, 75); assert.equal(scoreSide(q, w, h, sides[0], z2, 2).points, 50);
});

// ---------- círculo da mão ----------
import { circleFor, circleFill, holdStep, CIRCLE_FILL, HOLD_SECS, CIRCLE_Y, matchTitle, fileName, pruneList, MAX_MATCHES } from './score.js';
t('círculo: canto superior externo, dentro do quadro, abaixo do placar, no lado certo', () => {
  for (const asp of [16 / 9, 4 / 3, 9 / 16]) {
    const a = circleFor(0, 2, asp), b = circleFor(1, 2, asp), s = circleFor(0, 1, asp);
    for (const c of [a, b, s]) { assert.ok(c.cx - c.r / asp > 0 && c.cx + c.r / asp < 1, 'x'); assert.ok(c.cy - c.r > 0.12 && c.cy + c.r < 0.5, 'y'); }
    assert.ok(a.cx < 0.5 && b.cx > 0.5 && s.cx > 0.5);          // time 0 à esquerda, time 1 e solo à direita
    assert.ok(Math.abs(a.cx - (1 - b.cx)) < 1e-9);               // simétricos
  }
});
t('circleFill: vazio=0, cheio=1, metade≈0.5, só fora do círculo=0', () => {
  const c = circleFor(0, 2), m = blank();
  assert.equal(circleFill(m, w, h, c), 0);
  fill(m, 0, 0, w, h); assert.equal(circleFill(m, w, h, c), 1);
  const m2 = blank(); fill(m2, 0, 0, Math.round(c.cx * w), h); const f = circleFill(m2, w, h, c); assert.ok(f > 0.45 && f < 0.55, 'metade ' + f);
  const m3 = blank(); fill(m3, 150, 100, 200, 170); assert.equal(circleFill(m3, w, h, c), 0);   // corpo no meio do quadro, longe do círculo
});
t('circleFill: mão levantada no círculo passa do limite; fragmento pequeno não', () => {
  const c = circleFor(0, 2), px = c.cx * w, py = c.cy * h;
  const small = blank(); fill(small, Math.round(px - 4), Math.round(py - 5), Math.round(px + 4), Math.round(py + 5));      // ruído/dedo isolado
  assert.ok(circleFill(small, w, h, c) < CIRCLE_FILL, 'fragmento ' + circleFill(small, w, h, c));
  const hand = blank(); fill(hand, Math.round(px - 12), Math.round(py - 14), Math.round(px + 12), Math.round(py + 14));    // mão ~24x28 px na grade
  assert.ok(circleFill(hand, w, h, c) >= CIRCLE_FILL, 'mão ' + circleFill(hand, w, h, c));
});
t('holdStep: conta 3 s, zera ao soltar, tolera falha curta', () => {
  const hs = { since: null, last: 0 };
  assert.equal(holdStep(hs, false, 0), 0);
  holdStep(hs, true, 1000); assert.equal(holdStep(hs, true, 2500), 1.5); assert.ok(holdStep(hs, true, 4000) >= HOLD_SECS);
  assert.equal(holdStep(hs, false, 4100) > 0, true);                // falha de 0,1 s: mantém
  assert.equal(holdStep(hs, true, 4200), 3.2);                      // voltou: continua contando
  assert.equal(holdStep(hs, false, 4300), 3.3); assert.equal(holdStep(hs, false, 4600), 0);   // solto por 0,4 s: zera
  assert.equal(holdStep(hs, true, 5000), 0);                        // recomeça do zero
});
t('dois times: só começa quando AMBOS seguraram 3 s', () => {
  const hs = [{ since: null, last: 0 }, { since: null, last: 0 }], occ = [true, false];
  let ready = false; for (let t0 = 0; t0 <= 5000; t0 += 100) { const p = hs.map((x, i) => holdStep(x, occ[i], t0)); ready = ready || p.every(v => v >= HOLD_SECS); }
  assert.equal(ready, false);
  occ[1] = true; let startAt = null; for (let t0 = 5000; t0 <= 10000; t0 += 100) { const p = hs.map((x, i) => holdStep(x, occ[i], t0)); if (startAt === null && p.every(v => v >= HOLD_SECS)) startAt = t0; }
  assert.equal(startAt, 8000);                                      // 3 s depois de o segundo time entrar
});
// ---------- fotos ----------
t('título e nome do arquivo com data e hora', () => {
  const d = new Date(2026, 11, 11, 14, 5);
  assert.equal(matchTitle(d), 'Partida 11/12/2026 14:05');
  assert.equal(fileName(d.getTime(), 3), 'esquiva-zona_2026-12-11_14-05_rodada-3.jpg');
});
t('pruneList mantém as 30 mais recentes e devolve as mais antigas', () => {
  const ids = Array.from({ length: 35 }, (_, i) => 1000 + i * 10);   // 1000..1340
  const del = pruneList(ids); assert.equal(del.length, 5); assert.deepEqual(del.sort((a, b) => a - b), [1000, 1010, 1020, 1030, 1040]);
  assert.deepEqual(pruneList(ids.slice(0, 30)), []); assert.equal(MAX_MATCHES, 30);
});

// ---------- zoom ----------
import { zoomOptions, clampZoom, stepZoom, fmtZoom, validCaps } from './score.js';
t('zoom: opções só dentro do que a câmera aceita', () => {
  assert.deepEqual(zoomOptions({ min: 0.5, max: 4, step: 0.1 }), [0.5, 0.6, 0.8, 1, 1.5, 2]);
  assert.deepEqual(zoomOptions({ min: 0.6, max: 1.5, step: 0.1 }), [0.6, 0.8, 1, 1.5]);
  assert.deepEqual(zoomOptions({ min: 1, max: 5, step: 0.1 }), [1, 1.5, 2]);        // sem zoom abaixo de 1×
  assert.deepEqual(zoomOptions(null), []);
});
t('zoom: limites e passo', () => {
  const c = { min: 0.5, max: 4, step: 0.1 };
  assert.equal(clampZoom(0.2, c), 0.5); assert.equal(clampZoom(9, c), 4); assert.equal(clampZoom(0.8, c), 0.8); assert.equal(clampZoom(7, null), 7);
  assert.equal(stepZoom(0.8, -1, c), 0.7); assert.equal(stepZoom(0.8, 1, c), 0.9);   // sem erro de ponto flutuante (0.9000000000000001)
  assert.equal(stepZoom(0.5, -1, c), 0.5); assert.equal(stepZoom(4, 1, c), 4);
  assert.equal(stepZoom(1, -1, { min: 0.5, max: 4, step: 0.01 }), 0.9);              // passo mínimo de 0,1 mesmo se a câmera aceitar menos
  assert.equal(stepZoom(1, 1, { min: 1, max: 5, step: 1 }), 2);                      // passo grande da câmera é respeitado
});
t('zoom: formato e validação das capacidades', () => {
  assert.equal(fmtZoom(0.8), '0,8×'); assert.equal(fmtZoom(1), '1×'); assert.equal(fmtZoom(0.7000000001), '0,7×');
  assert.equal(validCaps({ min: 0.5, max: 4 }), true); assert.equal(validCaps({ min: 0, max: 4 }), false); assert.equal(validCaps({ min: 3, max: 1 }), false);
  assert.equal(validCaps(null), false); assert.equal(validCaps({ min: 'a', max: 2 }), false);
});
// ----- espaçamento dos X -----
const rngSeed = a => () => (a = (a * 1664525 + 1013904223) >>> 0) / 4294967296;
const minDist = zs => { let m = Infinity; for (let i = 0; i < zs.length; i++) for (let j = i + 1; j < zs.length; j++) m = Math.min(m, Math.max(Math.abs(zs[i].x - zs[j].x), Math.abs(zs[i].y - zs[j].y))); return m; };
const gapStats = (gap, count, pos) => {
  const m = blank(); fill(m, 60, 10, 100, 170); let sum = 0, overl = 0, bad = 0; const N = 400;
  for (let i = 0; i < N; i++) { const zs = makeZones(m, w, h, sides[0], count, rngSeed(i + 1), { pos, gap }); if (zs.length !== count) bad++; const d = minDist(zs); sum += d; if (d < zs[0].w) overl++; }
  return { avg: sum / N, overl, bad };
};
t('espaçamento: sem a opção = comportamento original (free)', () => {
  const m = blank(); fill(m, 60, 10, 100, 170);
  for (let i = 1; i < 30; i++) assert.deepEqual(makeZones(m, w, h, sides[0], 3, rngSeed(i), { pos: 'body' }), makeZones(m, w, h, sides[0], 3, rngSeed(i), { pos: 'body', gap: 'free' }));
  assert.deepEqual(makeZones(m, w, h, sides[0], 3, rngSeed(7), { gap: 'valor-invalido' }), makeZones(m, w, h, sides[0], 3, rngSeed(7), {}));
});
t('espaçamento: "separados" não sobrepõe quando cabe (e "livre" às vezes sobrepõe)', () => {
  const f = gapStats('free', 3, 'body'), p = gapStats('separated', 3, 'body');
  assert.ok(f.overl > 0, 'livre deveria sobrepor em alguns sorteios'); assert.equal(p.overl, 0); assert.equal(p.bad, 0); assert.ok(p.avg > f.avg);
});
t('espaçamento: "espalhados" afasta mais que "separados" e que "livre"', () => {
  const f = gapStats('free', 3, 'random'), p = gapStats('separated', 3, 'random'), e = gapStats('spread', 3, 'random');
  assert.ok(e.avg > p.avg && p.avg > f.avg, [f.avg, p.avg, e.avg].join(' < ')); assert.equal(e.bad, 0);
});
t('espaçamento: não coube (muitos X) = devolve todos e escolhe os mais afastados', () => {
  const m = blank(); fill(m, 60, 10, 100, 170);
  for (let i = 1; i < 50; i++) { const zs = makeZones(m, w, h, sides[0], 6, rngSeed(i), { pos: 'body', gap: 'spread' }); assert.equal(zs.length, 6); for (const z of zs) assert.ok(z.x >= 0 && z.x + z.w <= 160 && z.y >= 0 && z.y + z.h <= h); }
});
t('espaçamento: presets continuam iguais (free) e detectPreset reconhece', () => {
  for (const k of Object.keys(PRESETS)) { assert.equal(PRESETS[k].gap, 'free'); assert.equal(detectPreset(PRESETS[k]), k); }
  assert.equal(detectPreset({ ...PRESETS.normal, gap: 'separated' }), 'custom'); assert.deepEqual(Object.keys(GAPS), ['free', 'separated', 'spread']);
});
console.log(n + ' testes passaram (total)');
