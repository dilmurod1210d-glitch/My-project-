// "Nega osmon moviy?" — Whiteboard Explainer. One continuous board, no hands.
// VO start times live in VO; visual beats hang off spoken words via at(id, word).
import * as W from './engine/wb.js';
import { clamp, lerp, TAU, mulberry } from '/core/lib.js';

const { INK } = W;
export const BPM = 100, BEAT = 60 / BPM, T0 = 2.4;           // music grid: bar 1 downbeat after the question
export const VO = { v01: 0.9, v02: 4.4, v03: 10.6, v04: 16.6, v05: 21.2, v06: 26.0, v07: 31.9, v08: 37.6, v09: 44.8, v10: 55.0 };
export const END = 62.5;

export async function build() {
  await W.loadFont('tech', 'fonts/EMSTech.json');
  const words = await (await fetch('voices/words.json')).json();
  const lines = await (await fetch('lines.json')).json();
  const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const at = (id, w, k = 0, which = 1) => {
    let n = 0; for (const x of words[id]) if (norm(x[0]).startsWith(norm(w)) && n++ === k) return VO[id] + x[which];
    throw new Error(`word ${w} not in ${id}`);
  };
  const atS = (id, w, k = 0) => at(id, w, k, 1), atE = (id, w, k = 0) => at(id, w, k, 2);
  const endOf = id => VO[id] + words[id][words[id].length - 1][2];

  const tl = new W.Timeline();
  const K = new W.Pen('black', INK.black, { park: [2200, 1320] });
  const O = new W.Pen('orange', INK.orange, { park: [2350, 1150] });
  const B = new W.Pen('blue', INK.blue, { park: [2100, 1420] });
  const PENS = [K, O, B];
  const T = W.text;
  const D = (pen, shapes, a, b, o = {}) => tl.draw(pen, shapes, a, { by: b, ...o });

  // ghosts of an old lesson that was wiped
  const ghosts = [], gR = mulberry(31);
  for (let i = 0; i < 44; i++) {
    const x = gR() * 7600 + 200, y = gR() * 4100 + 200, k = gR();
    const o = { w: 12, alpha: .05 + gR() * .05, color: gR() < .2 ? '#8aa0c8' : '#9aa0a8' };
    if (k < .3) ghosts.push(...T(['x = 7', 'dars 4', 'SESH', 'uy ishi', 'f(x)', 'H2O', 'juma', '2 + 3', 'ok!'][i % 9], x, y, { h: 50 + gR() * 40, ...o }));
    else if (k < .55) ghosts.push(W.circle(x, y, 40 + gR() * 110, o));
    else if (k < .8) ghosts.push(...W.arrow(x, y, x + (gR() - .5) * 500, y + (gR() - .5) * 300, o));
    else ghosts.push(W.line(x, y, x + 200 + gR() * 500, y + (gR() - .5) * 80, o));
  }

  const molecule = (x, y, r, o = {}) => [W.circle(x - r * .9, y, r, { w: 7, ...o }), W.circle(x + r * .9, y, r, { w: 7, a0: 2.4, ...o })];
  const rays = (cx, cy, r0, r1, n, o) => [...Array(n)].map((_, i) => { const a = i / n * TAU + .2; return W.line(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1, o); });
  const wave = (x0, x1, y, lam, amp, o) => { const p = []; for (let x = x0; x <= x1; x += Math.max(6, lam / 24)) p.push([x, y - Math.sin((x - x0) / lam * TAU) * amp]); return W.curve(p, { smooth: 1, ...o }); };

  // ═════════ A · THE QUESTION (0–4)
  D(K, T('?', 1500, 1250, { h: 700, w: 36, align: 'center' }), .25, 1.05, { minGap: .05 });
  D(K, T('Nega osmon moviy?', 1500, 1560, { h: 120, w: 13, align: 'center' }), atE('v01', 'moviy') - .1, 4.0, { minGap: .02, maxGap: .06 });
  D(O, W.curve([[880, 1610], [1300, 1598], [1750, 1612], [2120, 1592]], { w: 15, over: 24 }), 4.05, 4.45);

  // ═════════ B · THE SUN AND WHITE LIGHT (4.4–10)
  const SUN = [3300, 900];
  D(K, W.circle(SUN[0], SUN[1], 150, { w: 11 }), atS('v02', 'quyosh') - .1, atE('v02', 'quyosh') + .2);
  D(O, rays(SUN[0], SUN[1], 185, 270, 10, { w: 9 }), atE('v02', 'quyosh') + .2, atE('v02', 'nuri') + .3, { minGap: .02, maxGap: .04 });
  D(K, W.line(3480, 920, 4170, 965, { w: 14, bow: .004 }), atS('v02', 'oq') - .1, atE('v02', 'oq') + .15);
  D(K, T('oq nur', 3560, 870, { h: 56, w: 7 }), atE('v02', 'oq') + .18, atE('v02', 'korinadi'));
  const prism = W.poly([[4250, 760], [4100, 1090], [4400, 1090], [4250, 760]], { w: 9 });
  D(K, prism, atS('v02', 'aslida'), atE('v02', 'aslida') + .1);
  const fanC = [4320, 965], fanY = [770, 845, 920, 995, 1070, 1150];
  const fan = fanY.map((y, i) => W.line(fanC[0], fanC[1], 5000, y, { w: i === 0 || i === 5 ? 11 : 7, bow: .004, alpha: i === 0 || i === 5 ? .94 : .55, color: i === 0 ? INK.orange : i === 5 ? INK.blue : INK.black }));
  D(K, fan, atS('v02', 'kamalak'), atE('v02', 'ranglari'), { minGap: .03, maxGap: .06 });
  D(O, T('qizil', 5040, 790, { h: 50, w: 7 }), atE('v02', 'ranglari') + .05, atE('v02', 'aralashmasi') - .3);
  D(B, T("ko'k", 5040, 1190, { h: 50, w: 7 }), atE('v02', 'ranglari') + .15, atE('v02', 'aralashmasi'));

  // ═════════ C · TWO WAVES (10.6–15.7)
  D(O, wave(3200, 4900, 1860, 420, 75, { w: 10 }), atS('v03', 'rang') - .1, atE('v03', 'tolqin') + .1);
  D(O, T("qizil: uzun to'lqin", 3200, 1715, { h: 52, w: 7 }), atS('v03', 'qizil') - .05, atE('v03', 'tolqini'));
  // one wavelength marked between two crests
  const cr = [3200 + 420 * 1.25, 3200 + 420 * 2.25];
  D(K, [...W.arrow(cr[0] + 200, 2010, cr[0], 2010, { w: 6, head: 20, bow: 0 }), ...W.arrow(cr[0] + 220, 2010, cr[1], 2010, { w: 6, head: 20, bow: 0 }), W.line(cr[0], 1975, cr[0], 2045, { w: 6 }), W.line(cr[1], 1975, cr[1], 2045, { w: 6 })], atS('v03', 'uzun') - .05, atE('v03', 'uzun') + .25, { minGap: .02, maxGap: .04 });
  D(B, wave(3200, 4900, 2240, 140, 45, { w: 9 }), atS('v03', 'kokniki') - .1, atE('v03', 'qisqa') + .05);
  D(B, T("ko'k: qisqa to'lqin", 3200, 2390, { h: 52, w: 7 }), atE('v03', 'qisqa') + .1, atE('v03', 'qisqa') + 1.1);

  // ═════════ D · INTO THE AIR: molecules, scattering (16.6–31.8)
  const M = [6380, 1400];
  D(K, [...W.arrow(5050, 1270, M[0] - 95, 1392, { w: 12, head: 34, curve: [5700, 1310] })], VO.v04 + .05, VO.v04 + 1.1, { minGap: .03 });
  D(K, T('havo', 5300, 700, { h: 80, w: 10 }), atS('v04', 'havoga') - .1, atE('v04', 'havoga') + .25);
  D(K, molecule(M[0], M[1], 40, { w: 8 }), atS('v04', 'azot') - .4, atS('v04', 'azot') + .05);
  D(K, T('N2', M[0] - 150, M[1] - 70, { h: 46, w: 6 }), atS('v04', 'azot') + .08, atE('v04', 'azot') + .1);
  const O2 = [6850, 980];
  D(K, molecule(O2[0], O2[1], 30), atS('v04', 'kislorod') - .1, atS('v04', 'kislorod') + .3);
  D(K, T('O2', O2[0] + 70, O2[1] - 40, { h: 46, w: 6 }), atS('v04', 'kislorod') + .32, atE('v04', 'kislorod') + .15);
  D(O, W.circle(M[0], M[1], 115, { w: 7, a0: -.4, alpha: .8 }), atS('v04', 'uriladi'), atE('v04', 'uriladi') + .1);
  tl.cue(atS('v04', 'uriladi'), 'hit');
  // "very small" — label under the molecule (camera pushed in)
  D(K, [...T('juda mayda!', M[0] - 140, M[1] + 150, { h: 38, w: 5 }), ...W.arrow(M[0] - 40, M[1] + 100, M[0] - 30, M[1] + 52, { w: 5, head: 14 })], atS('v05', 'juda') - .05, atE('v05', 'mayda') + .1, { minGap: .02 });
  // scattering: blue arrows all around, red passes almost straight on
  const scat = [];
  for (let i = 0; i < 8; i++) {
    const a = -2.75 + i * .78 + (i % 2) * .12, r0 = 120, r1 = 280 + (i % 3) * 30;
    scat.push(W.arrow(M[0] + Math.cos(a) * r0, M[1] + Math.sin(a) * r0, M[0] + Math.cos(a) * r1, M[1] + Math.sin(a) * r1, { w: 8, head: 20, bow: 0 }));
  }
  const s0 = atS('v05', 'qisqa'), s1 = atE('v05', 'sochadi') + .2;
  scat.forEach((a, i) => { const ta = lerp(s0, s1, i / 8), tb = lerp(s0, s1, (i + 1) / 8) - .03; D(B, a, ta, tb, { minGap: .015, maxGap: .03 }); tl.cue(ta, 'ping', { k: i }); });
  D(O, W.arrow(M[0] + 120, M[1] + 6, M[0] + 560, M[1] + 30, { w: 8, head: 22, bow: 0 }), s0 + .2, s0 + .8);
  // ×5
  const k5 = T("ko'k: ", 0, 0, { h: 92 }).width, x5 = T('×5', 0, 0, { h: 92 }).width;
  const v6a = atS('v06', 'kok') - .05, v6b = atE('v06', 'koproq') + .2;
  D(B, T("ko'k:", 5450, 2010, { h: 92, w: 11 }), v6a, v6a + .6);
  D(B, T('×5', 5450 + k5, 2010, { h: 92, w: 11 }), atS('v06', 'besh') - .1, atE('v06', 'besh') + .1);
  D(B, T("ko'proq", 5450 + k5 + x5 + 40, 2010, { h: 92, w: 11 }), atS('v06', 'koproq') - .3, v6b);
  D(O, T('qizil: ×1', 5450, 2125, { h: 60, w: 8 }), atS('v06', 'qizil') - .05, atE('v06', 'qaraganda') + .1);
  D(K, W.circle(5450 + k5 + x5 / 2, 1975, x5 / 2 + 50, { w: 7, ry: 72, a0: -2.8 }), atE('v06', 'besh') + .12, atE('v06', 'baravardan') + .1);
  // the whole sky: more molecules, each spraying blue
  const MS = [[5600, 650], [6100, 860], [7350, 1000], [7300, 1600], [5550, 1150], [7600, 2150], [5500, 2550], [7000, 2550], [6300, 2600], [7700, 600], [6650, 600], [5250, 1700]];
  D(K, MS.map(([x, y]) => molecule(x, y, 24, { w: 6 })), atE('v06', 'sochiladi') - 2.2, atE('v06', 'sochiladi') + .1, { minGap: .02, maxGap: .05 });
  const spray = [], sR = mulberry(5);
  for (const [x, y] of MS) for (let j = 0; j < 4; j++) { const a = sR() * TAU, r0 = 60, r1 = 150 + sR() * 70; spray.push(W.line(x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * r1, y + Math.sin(a) * r1, { w: 7, bow: 0 })); }
  const SP0 = endOf('v06') + .1, SP1 = VO.v07 - .1;
  D(B, spray, SP0, SP1, { minGap: .005, maxGap: .012, travel: 9000 });
  for (let i = 0; i < 6; i++) tl.cue(lerp(SP0, SP1, i / 6), 'ping', { k: i % 5, soft: 1 });

  // ═════════ E · TO THE EYE: the sky is blue (31.9–36.7)
  const GY = 3800, P = [6500, GY], DC = [6500, 3800], DR = 880;
  const person = (x, gy, s, o = {}) => [W.circle(x, gy - 170 * s, 36 * s, { w: 7, ...o }), W.line(x, gy - 132 * s, x, gy - 60 * s, { w: 7, ...o }), W.line(x, gy - 60 * s, x - 30 * s, gy, { w: 7, ...o }), W.line(x, gy - 60 * s, x + 30 * s, gy, { w: 7, ...o }), W.line(x - 40 * s, gy - 115 * s, x + 40 * s, gy - 115 * s, { w: 7, ...o }), W.circle(x + 12 * s, gy - 178 * s, 4 * s, { w: 6, ...o })];
  D(K, [W.line(5500, GY, 7500, GY + 6, { w: 10 }), ...person(P[0], GY, 1)], VO.v07 - .05, atE('v07', 'osmonning') - .1, { minGap: .03 });
  D(K, W.arc(DC[0], DC[1], DR, Math.PI * 1.02, Math.PI * 1.98, { w: 8 }), atS('v07', 'har') - .1, atE('v07', 'tomonidan'));
  const eye = [P[0] + 12, GY - 178];
  const toEye = [-2.75, -2.3, -1.85, -1.3, -.85, -.42].map(a => W.arrow(DC[0] + Math.cos(a) * (DR - 40), DC[1] + Math.sin(a) * (DR - 40), lerp(DC[0] + Math.cos(a) * (DR - 40), eye[0], .78), lerp(DC[1] + Math.sin(a) * (DR - 40), eye[1], .78), { w: 7, head: 18, bow: 0 }));
  D(B, toEye, atS('v07', 'kozimizga') - .1, atE('v07', 'keladi') + .1, { minGap: .02, maxGap: .04 });
  const dome = []; for (let a = Math.PI * 1.05; a <= Math.PI * 1.95; a += .08) dome.push([DC[0] + Math.cos(a) * (DR - 50), DC[1] + Math.sin(a) * (DR - 50)]); dome.push([DC[0] + (DR - 50) * Math.cos(Math.PI * 1.95), GY - 260], [DC[0] + (DR - 50) * Math.cos(Math.PI * 1.05), GY - 260]);
  D(B, W.hatch(dome, { angle: -.75, spacing: 46, w: 16, alpha: .32 }), atS('v07', 'shuning') - .1, atE('v07', 'moviy') + .25);
  D(B, T('osmon = moviy', 6500, 2840, { h: 74, w: 9, align: 'center' }), atS('v07', 'osmon', 1) - .05, atE('v07', 'moviy') + .6);

  // ═════════ F · AND VIOLET? (37.6–43.8)
  D(K, T('binafsha-chi?', 3100, 3060, { h: 84, w: 10 }), VO.v08 - .05, atE('v08', 'sochiladi') - .1);
  D(K, T('1. Quyosh uni kam chiqaradi', 3150, 3270, { h: 52, w: 7 }), atS('v08', 'quyosh'), atE('v08', 'chiqaradi') + .1);
  D(O, T('✓', 3150 + T('1. Quyosh uni kam chiqaradi', 0, 0, { h: 52 }).width + 50, 3280, { h: 70, w: 10 }), atE('v08', 'chiqaradi') + .12, atE('v08', 'chiqaradi') + .4);
  D(K, T("2. ko'zimiz uni yomon sezadi", 3150, 3440, { h: 52, w: 7 }), atS('v08', 'kozimiz'), atE('v08', 'sezadi') + .1);
  D(O, T('✓', 3150 + T("2. ko'zimiz uni yomon sezadi", 0, 0, { h: 52 }).width + 50, 3450, { h: 70, w: 10 }), atE('v08', 'sezadi') + .12, atE('v08', 'sezadi') + .4);

  // ═════════ G · SUNSET: the long road (44.8–53.8)
  const EC = [1500, 6200], ER = 2300, AR = 2620;
  const arcPts = (r, x0, x1) => { const p = []; for (let x = x0; x <= x1; x += 40) p.push([x, EC[1] - Math.sqrt(r * r - (x - EC[0]) ** 2)]); return p; };
  D(K, W.curve(arcPts(ER, 260, 2740), { w: 11 }), VO.v09 - .1, atE('v09', 'kechqurun') + .1);
  D(K, person(1500, EC[1] - ER, .55, { w: 6 }), atE('v09', 'kechqurun') + .12, atE('v09', 'esa') + .3, { minGap: .02 });
  const LS = [360, 3640];
  D(O, [W.circle(LS[0], LS[1], 80, { w: 9 }), ...rays(LS[0], LS[1], 105, 150, 8, { w: 7 })], atS('v09', 'nur') - .1, atE('v09', 'havoda'), { minGap: .02, maxGap: .04 });
  D(B, W.dashed(arcPts(AR, 260, 2740), { w: 6, dash: 40, gap: 28, alpha: .8 }), atS('v09', 'havoda'), atE('v09', 'ancha'), { minGap: .01, maxGap: .02 });
  const eyeG = [1508, EC[1] - ER - 98];
  const path = [[LS[0] + 90, LS[1] + 20], [900, 3770], [1250, 3790], [eyeG[0] - 30, eyeG[1] + 8]];
  D(O, W.dashed(path, { w: 9, dash: 44, gap: 26, smooth: 2 }), atS('v09', 'uzoq') - .1, atE('v09', 'bosadi'), { minGap: .01, maxGap: .02 });
  D(O, T("uzoq yo'l", 640, 3990, { h: 50, w: 7 }), atE('v09', 'bosadi') + .02, atE('v09', 'bosadi') + .65);
  // blue peels off along the road
  const peel = [[600, 3740], [820, 3762], [1040, 3778], [1240, 3790]].map(([x, y], i) => W.arrow(x, y - 20, x - 60 + i * 30, y - 230, { w: 7, head: 16, bow: 0 }));
  const pl0 = atS('v09', 'kok'), pl1 = atE('v09', 'ketadi');
  peel.forEach((a, i) => { D(B, a, lerp(pl0, pl1, i / 4), lerp(pl0, pl1, (i + 1) / 4) - .03, { minGap: .015 }); tl.cue(lerp(pl0, pl1, i / 4), 'ping', { k: 4 - i, soft: 1 }); });
  // orange arrives
  D(O, W.arrow(1250, 3700, eyeG[0] - 24, eyeG[1] - 2, { w: 10, head: 22, bow: 0 }), atS('v09', 'qizil') - .1, atE('v09', 'qizil') + .15);
  const glow = [[180, 3700], [300, 3470], [700, 3420], [1000, 3560], [1000, 3720], [600, 3760]];
  D(O, W.hatch(glow, { angle: -.6, spacing: 40, w: 15, alpha: .3 }), atS('v09', 'toq') - .05, atE('v09', 'keladi') + .3);
  // noon for comparison: short road straight down
  D(K, [...W.dashed([[1700, 3060], [1560, eyeG[1] - 40]], { w: 7, dash: 34, gap: 24 }), ...T('kunduzi: qisqa', 1760, 3100, { h: 42, w: 6 })], atE('v09', 'keladi') + .35, atE('v09', 'keladi') + 1.6, { minGap: .02 });

  // ═════════ ANSWER, under the title (55–59)
  const aY = 1860, aO = { h: 96, w: 12 }, gap = 50;
  const aw = ['havo', "ko'kni", 'sochadi'].map(x => T(x, 0, 0, aO).width), ax0 = 1500 - (aw[0] + aw[1] + aw[2] + 2 * gap) / 2;
  D(K, T('havo', ax0, aY, aO), atS('v10', 'havo') - .05, atE('v10', 'havo') + .1);
  D(B, T("ko'kni", ax0 + aw[0] + gap, aY, aO), atS('v10', 'kokni') - .05, atE('v10', 'kokni') + .1);
  D(K, T('sochadi', ax0 + aw[0] + aw[1] + 2 * gap, aY, aO), atS('v10', 'sochadi') - .05, atE('v10', 'sochadi') + .15);
  const a0 = endOf('v10') + .1;
  D(O, W.circle(1500, aY - 40, 640, { w: 10, ry: 120, a0: -2.9, lap: .35 }), a0, a0 + .7);
  D(O, W.circle(1505, aY - 34, 660, { w: 8, ry: 132, a0: -2.6, lap: .2, alpha: .8 }), a0 + .75, a0 + 1.25);
  tl.cue(.15, 'cap'); tl.cue(END - 1.4, 'capOn');
  tl.end();

  // ───────── camera (t, x, y, zoom, rot, ease)
  const cam = new W.Camera([
    [0, 1500, 930, 1.32],
    [2.6, 1500, 960, 1.26, 0, 's'],
    [3.6, 1500, 1280, .86, 0, 'io'],          // pull back: the question → the title
    [4.6, 1500, 1290, .85, 0, 'l'],
    [6.2, 4000, 1000, .9, 0, 'io'],           // to the Sun, ride the white beam
    [9.9, 4150, 1000, .93, 0, 'l'],
    [11.0, 4050, 2050, 1.0, 0, 'io'],         // down to the two waves
    [15.9, 4070, 2060, 1.05, 0, 'l'],
    [17.9, 5950, 1380, 1.0, 0, 'io'],         // ride the ray into the air
    [20.6, 6150, 1350, 1.05, 0, 'l'],
    [21.9, 6380, 1420, 1.7, 0, 'io'],         // slow push: the molecule is the point
    [25.4, 6400, 1420, 1.62, 0, 'l'],
    [26.3, 6200, 1800, 1.0, 0, 'io'],
    [30.0, 6240, 1790, 1.04, 0, 'l'],
    [31.8, 6450, 1500, .55, 0, 'io'],         // signature: pull back, the whole sky sprays blue
    [32.2, 6450, 1520, .55, 0, 'l'],
    [33.4, 6500, 3330, .85, 0, 'io'],         // tilt down to the eye
    [37.0, 6500, 3340, .9, 0, 'l'],
    [37.75, 4000, 3300, 1.0, 0, 'io'],        // whip: "but violet…"
    [43.9, 4020, 3310, 1.03, 0, 'l'],
    [44.9, 1450, 3500, .8, 0, 'io'],          // whip to the sunset
    [50.0, 1250, 3560, .86, 0, 'l'],          // track along the long road
    [54.0, 1350, 3520, .84, 0, 'io'],
    [55.2, 1500, 1620, .85, 0, 'io'],         // back to the question (callback)
    [59.0, 1500, 1630, .87, 0, 'l'],
    [60.6, 4000, 2250, .215, 0, 'io'],        // the whole board, on the wall
    [END, 4000, 2250, .21, 0, 'l'],
  ]);

  const board = new W.Board(tl, { ghosts });
  if (!new URLSearchParams(location.search).has('nopens')) board.objs.push({ draw: (ctx, t, c) => { for (const p of PENS) W.drawMarker(ctx, p, W.penPose(p, t, cam), c, t); } });

  // ───────── subtitles (split long lines at commas / sentence breaks)
  const subs = [];
  for (const L of lines) {
    const ws = words[L.id], t0 = VO[L.id];
    const cum = [0]; ws.forEach(w => cum.push(cum[cum.length - 1] + w[0].length + 1)); const tot = cum[cum.length - 1];
    const timeAt = f => { const c = f * tot; let i = 0; while (i < ws.length - 1 && cum[i + 1] <= c) i++; const u = clamp((c - cum[i]) / (cum[i + 1] - cum[i])); return lerp(ws[i][1], ws[i][2], u); };
    const parts = L.text.match(/[^,.?]+[,.?…]*\s*/g).reduce((acc, p) => {
      const last = acc[acc.length - 1];
      if (last != null && (last + p).trim().length <= 44) acc[acc.length - 1] += p; else acc.push(p); return acc; }, []);
    let c0 = 0;
    for (const p of parts) {
      const f0 = c0 / L.text.length, f1 = (c0 + p.trimEnd().length) / L.text.length; c0 += p.length;
      subs.push({ t0: t0 + (f0 === 0 ? ws[0][1] : timeAt(f0)) - .05, t1: t0 + (f1 >= .999 ? ws[ws.length - 1][2] : timeAt(f1)) + .45, text: p.trim() });
    }
  }
  for (let i = 0; i < subs.length; i++) {
    const nx = subs[i + 1] ? subs[i + 1].t0 - .04 : 1e9;
    subs[i].t1 = Math.min(Math.max(subs[i].t1, subs[i].t0 + 1.8), nx);
  }
  board.overlays.push({
    draw: (ctx, t) => {
      const s = subs.find(s => t >= s.t0 && t < s.t1); if (!s) return;
      const a = Math.min(1, (t - s.t0) / .12, (s.t1 - t) / .12);
      ctx.font = '44px AD';
      const w = ctx.measureText(s.text).width + 64, h = 70, y0 = 1038 - h;
      ctx.globalAlpha = a * .9; ctx.fillStyle = '#fdfcf8'; ctx.shadowColor = 'rgba(30,30,40,.18)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 4;
      ctx.beginPath(); ctx.roundRect(960 - w / 2, y0, w, h, 14); ctx.fill();
      ctx.shadowColor = 'transparent'; ctx.globalAlpha = a;
      ctx.fillStyle = INK.orange; ctx.fillRect(960 - w / 2 + 22, y0 + h - 12, 36, 4);
      ctx.fillStyle = '#23262c'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(s.text, 960, y0 + 37);
    }
  });

  // ───────── frame render with camera motion blur on whips
  const off = new OffscreenCanvas(1920, 1080), oc = off.getContext('2d');
  if (new URLSearchParams(location.search).has('nosubs')) board.overlays.length = 0;
  const posterCam = new W.Camera([[0, 4000, 1500, .42]]);
  function render(ctx, t) {
    if (new URLSearchParams(location.search).has('poster')) { board.render(ctx, t, posterCam); return; }
    const dt = 1 / 24, a = cam.at(t), b = cam.at(Math.max(0, t - dt));
    const sp = Math.hypot((a.x - b.x) * a.z, (a.y - b.y) * a.z) + Math.abs(Math.log(a.z / b.z)) * 900;
    const N = sp > 14 ? Math.min(12, Math.ceil(sp * .5 / 4)) : 1;
    if (N === 1) { board.render(ctx, t, cam); return; }
    const ov = board.overlays; board.overlays = [];
    for (let i = 0; i < N; i++) { board.render(oc, t - dt * .5 * i / (N - 1), cam); ctx.globalAlpha = 1 / (i + 1); ctx.drawImage(off, 0, 0); }
    ctx.globalAlpha = 1; board.overlays = ov;
    for (const o of ov) { ctx.save(); o.draw(ctx, t); ctx.restore(); }
  }

  const ev = [...tl.ev, ...Object.entries(VO).map(([id, t]) => ({ t, type: 'vo', id }))].sort((a, b) => a.t - b.t);
  for (const e of ev) if (e.x != null) { const c = cam.at(e.t), [px, py] = W.toScreen(c, e.x, e.y); e.pan = +clamp((px - 960) / 1400, -.7, .7).toFixed(2); e.z = +c.z.toFixed(2); e.on = px > -100 && px < 2020 && py > -100 && py < 1180 ? 1 : 0; }
  return { dur: END, render, ev, subs, cues: { T0, BEAT, SP0, SP1, ans: a0, hit: atS('v04', 'uriladi'), sunset: VO.v09 } };
}
