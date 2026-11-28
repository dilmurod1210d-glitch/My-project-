// "XASSP: rejada nima xato?" — Whiteboard Explainer. One continuous board, no hands.
// The plan is a sketch of the user's drawing (31 × 12.2 m, 200 board units per metre); rooms are approximate.
import * as W from './engine/wb.js';
import { clamp, lerp, mulberry } from '/core/lib.js';

const { INK } = W;
export const BPM = 100, BEAT = 60 / BPM, T0 = 0.6;
export const VO = { v01: 0.8, v02: 8.0, v03: 15.8, v04: 25.4, v05: 33.6, v06: 42.1, v07: 49.8, v08: 56.7, v09: 61.8, v10: 70.0 };
export const END = 81.0;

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
  const X0 = 600, Y0 = 1000, S = 200;
  const m = (x, y) => [X0 + x * S, Y0 + y * S];
  const mp = pts => pts.map(([x, y]) => m(x, y));
  const wall = (x0, y0, x1, y1, o = {}) => W.line(...m(x0, y0), ...m(x1, y1), { w: 12, bow: .002, ...o });
  const label = (s, x, y, h = 100, o = {}) => T(s, ...m(x, y), { h, w: Math.max(5, h * .11), align: 'center', ...o });
  const box = (x0, y0, x1, y1, o = {}) => W.rect(...m(x0, y0), (x1 - x0) * S, (y1 - y0) * S, { w: 9, over: 5, ...o });
  const xMark = (x, y, r = 70, o = {}) => { const [cx, cy] = m(x, y); return [W.line(cx - r, cy - r, cx + r, cy + r, { w: 12, bow: 0, ...o }), W.line(cx + r, cy - r, cx - r, cy + r, { w: 12, bow: 0, ...o })]; };
  const num = (n, x, y) => { const [cx, cy] = m(x, y); return [W.circle(cx, cy, 70, { w: 8 }), ...T(String(n), cx + 4, cy + 34, { h: 70, w: 9, align: 'center' })]; };

  // ghosts of an old lesson
  const ghosts = [], gR = mulberry(17);
  for (let i = 0; i < 44; i++) {
    const x = gR() * 7600 + 200, y = gR() * 4100 + 200, k = gR();
    const o = { w: 12, alpha: .05 + gR() * .05, color: gR() < .2 ? '#8aa0c8' : '#9aa0a8' };
    if (k < .3) ghosts.push(...T(['GMP', 'reja 2', 'smena', 'ISO', 'm2', 'pH 7', 'juma', '3 x 4', 'ok!'][i % 9], x, y, { h: 50 + gR() * 40, ...o }));
    else if (k < .55) ghosts.push(W.circle(x, y, 40 + gR() * 110, o));
    else if (k < .8) ghosts.push(...W.arrow(x, y, x + (gR() - .5) * 500, y + (gR() - .5) * 300, o));
    else ghosts.push(W.line(x, y, x + 200 + gR() * 500, y + (gR() - .5) * 80, o));
  }

  // ═════════ v01 · TITLE, THE PLAN (0–8)
  D(K, T('XASSP: rejada nima xato?', 600, 760, { h: 200, w: 20 }), .3, 2.7, { minGap: .02, maxGap: .05 });
  const outer = [wall(0, 0, 31, 0, { w: 15 }), wall(31, 0, 31, 12.2, { w: 15 }), wall(31, 12.2, 30.9, 12.2, { w: 15 }), wall(30.0, 12.2, 25, 12.2, { w: 15 }), wall(24, 12.2, 13.5, 12.2, { w: 15 }), wall(12.5, 12.2, 0, 12.2, { w: 15 }), wall(0, 12.2, 0, 0, { w: 15 })];
  const inner = [
    wall(0, 3.4, 5.0, 3.4), wall(5.9, 3.4, 31, 3.4), wall(3.2, 0, 3.2, 3.4), wall(10.3, 0, 10.3, 3.4),
    wall(3.4, 3.4, 3.4, 9.9), wall(0, 5.6, 3.4, 5.6), wall(0, 7.8, 3.4, 7.8),
    wall(6.8, 4.6, 10.3, 4.6), wall(6.8, 4.6, 6.8, 9.9), wall(6.8, 7.4, 10.3, 7.4),
    wall(0, 9.9, 4.5, 9.9), wall(5.3, 9.9, 10.3, 9.9),
    wall(10.3, 4.4, 10.3, 10.6), wall(10.3, 11.4, 10.3, 12.2),
    wall(10.3, 7.5, 13.6, 7.5), wall(14.4, 7.5, 19.3, 7.5),
    wall(19.3, 3.4, 19.3, 3.7), wall(19.3, 4.5, 19.3, 12.2), wall(27.3, 3.4, 27.3, 3.7), wall(27.3, 4.5, 27.3, 12.2),
  ];
  const racks = [];
  const rack = (x0, y0, x1, y1) => { const [a, b] = m(x0, y0), [c, d] = m(x1, y1); racks.push(W.poly([[a, b], [c, b], [c, d], [a, d], [a, b]], { w: 5, alpha: .5 }), W.line(a, b, c, d, { w: 4, alpha: .4, bow: 0 })); };
  rack(12, .5, 30.5, 1.1); rack(12, 2.1, 30.5, 2.7);
  rack(12.5, 8.2, 18.5, 8.8);
  for (const x of [20.5, 22, 23.5]) rack(x, 5.0, x + .6, 11.4);
  const table = [W.roundRect(...m(14, 4.9), 3.4 * S, 1.2 * S, 30, { w: 6, alpha: .6 })];
  D(K, outer, 2.8, 3.9, { minGap: .02, maxGap: .04, travel: 9000 });
  D(K, inner, 3.95, 5.4, { minGap: .01, maxGap: .025, travel: 9000 });
  D(K, [...racks, ...table], 5.45, 6.0, { minGap: .005, maxGap: .01, travel: 12000 });
  const labels = [
    label('suv', 1.6, 2.1), label('sirop, sprey', 6.7, 2.1), label('qadoq materiallari', 21, 1.9, 110),
    label('tabletka', 1.7, 4.9, 80), label('kapsula', 1.7, 7.1, 80), label('blister', 1.7, 9.2, 80),
    label('toza', 5.1, 6.6, 90), label('koridor', 5.1, 7.4, 90), label('shamcha', 8.55, 6.4, 80), label('sashe', 8.55, 8.9, 80),
    label('aralashtirish', 6.0, 11.4, 90), label('qadoqlash', 16.2, 7.0, 100), label('xom ashyo', 15.6, 10.0, 100),
    label('tayyor mahsulot', 23.3, 4.8, 100), label('sanitar', 28.95, 7.6, 90), label('blok', 28.95, 8.5, 90),
  ];
  D(K, labels, 6.05, 7.9, { minGap: .005, maxGap: .015, travel: 15000 });
  tl.cue(.15, 'cap');

  // ═════════ v02 · WHAT IS RIGHT (8–15)
  D(B, W.hatch(mp([[.2, 3.6], [10.1, 3.6], [10.1, 12.0], [.2, 12.0]]), { angle: -.8, spacing: 70, w: 22, alpha: .16 }), atS('v02', 'toza') - .1, atE('v02', 'omborlardan'), { minGap: .01 });
  D(B, wall(10.3, 3.3, 10.3, 12.3, { w: 24, alpha: .7 }), atS('v02', 'devor') - .05, atE('v02', 'ajratilgan') - .2);
  D(B, T('✓', ...m(9.4, 3.2), { h: 220, w: 24 }), atE('v02', 'ajratilgan') - .2, atE('v02', 'ajratilgan') + .2);
  const [qx, qy] = m(13, 12.2), [jx, jy] = m(24.5, 12.2);
  D(K, [...W.arrow(qx, qy + 300, qx, qy + 50, { w: 11, head: 40 }), ...T('qabul', qx + 50, qy + 260, { h: 80, w: 9 })], atS('v02', 'qabul') - .1, atE('v02', 'qabul') + .3);
  D(K, [...W.arrow(jx, jy + 50, jx, jy + 300, { w: 11, head: 40 }), ...T("jo'natish", jx + 50, jy + 260, { h: 80, w: 9 })], atS('v02', 'jonatish') - .1, atE('v02', 'jonatish') + .3);
  D(B, T('✓', jx + 520, jy + 280, { h: 140, w: 18 }), atS('v02', 'alohida'), atE('v02', 'alohida') + .1);

  // ═════════ v03 · ERROR 1: staff walk straight into the clean corridor (15.8–24)
  const staff = [[30.6, 13.6], [30.6, 12.2], [30.6, 6.0], [27.3, 3.85], [19.3, 3.85], [13.0, 3.85], [10.3, 4.0], [6.0, 4.0], [5.1, 5.6]];
  D(O, num(1, 29.4, 13.2), VO.v03 - .1, atE('v03', 'birinchi') + .15);
  const sPath = W.dashed(mp(staff), { w: 11, dash: 60, gap: 40, smooth: 2 });
  D(O, sPath, atS('v03', 'xodimlar'), atE('v03', 'xonasidan'), { minGap: .004, maxGap: .01 });
  D(O, xMark(10.3, 4.0, 90), atS('v03', 'togridan') + .05, atE('v03', 'togridan') + .2);
  D(O, [...W.arrow(...m(6.0, 4.0), ...m(5.1, 5.7), { w: 11, head: 36, bow: 0 })], atE('v03', 'togridan') + .25, atE('v03', 'kiradi') + .1);
  D(O, W.circle(...m(29.15, 8.0), 600, { w: 10, ry: 900, a0: -2.6 }), atS('v03', 'kiyinish') - .05, atE('v03', 'chetida'));
  // eraser rewinds the walk (its X goes with it)
  const er0 = endOf('v03') + .15, erDur = 1.4;
  tl.erase(mp([...staff].reverse()).map(([x, y]) => [x, y]), er0, erDur, { width: 180, strength: .92 });
  tl.cue(er0, 'rewind', { dur: erDur });

  // ═════════ v04 · FIX 1: gowning airlock in the packing room (25.4–33)
  const AL = [10.3, 3.4, 13.3, 7.5];
  D(B, box(...AL, { w: 12 }), VO.v04 - .05, atE('v04', 'shlyuzi') + .05);
  D(B, [label('kiyinish', 11.8, 4.35, 70), label('shlyuzi', 11.8, 5.0, 70)], atE('v04', 'shlyuzi') + .1, atE('v04', 'kerak') + .3, { minGap: .01 });
  D(B, T("qo'l yuvish", ...m(10.55, 5.9), { h: 46, w: 6 }), atS('v04', 'qol') - .05, atE('v04', 'yuvish') + .1);
  D(B, T('dezinfeksiya', ...m(10.55, 6.5), { h: 46, w: 6 }), atS('v04', 'dezinfeksiya') - .05, atE('v04', 'dezinfeksiya'));
  D(B, T('toza kiyim', ...m(10.55, 7.1), { h: 46, w: 6 }), atS('v04', 'toza') - .05, atE('v04', 'kiyim') + .1);
  const good = [[30.6, 13.6], [30.6, 12.2], [30.6, 6.0], [27.3, 3.85], [19.3, 3.85], [13.3, 4.2], [11.8, 5.6], [10.3, 4.0], [6.0, 4.0], [5.1, 5.6]];
  const g0 = atE('v04', 'kiyim') + .25;
  D(B, W.dashed(mp(good), { w: 10, dash: 60, gap: 40, smooth: 2 }), g0, g0 + 1.7, { minGap: .004, maxGap: .01 });
  D(B, W.arrow(...m(6.0, 4.0), ...m(5.1, 5.7), { w: 10, head: 34, bow: 0 }), g0 + 1.72, g0 + 2.0);
  tl.cue(g0 + 2.0, 'fix');

  // ═════════ v05 · ERROR 2 + FIX: material airlock (33.6–41)
  D(O, num(2, 11.5, 12.9), VO.v05 - .1, atE('v05', 'ikkinchi') + .2);
  D(O, W.arrow(...m(13.0, 11.0), ...m(8.6, 11.0), { w: 12, head: 36, bow: .01 }), atS('v05', 'xom') - .05, atS('v05', 'shlyuzsiz') - .05);
  D(O, xMark(10.3, 11.0, 70), atS('v05', 'shlyuzsiz') + .05, atE('v05', 'kiradi'));
  const MA = [8.3, 9.9, 10.3, 12.2];
  D(B, box(...MA, { w: 12 }), atS('v05', 'ikki', 1) - .4, atS('v05', 'eshikli'));
  const [d1x, d1y] = m(10.3, 10.6), [d2x, d2y] = m(8.3, 10.6);
  D(B, [W.arc(d1x, d1y, 150, Math.PI * .5, Math.PI * .95, { w: 7 }), W.line(d1x, d1y, d1x - 150, d1y + 10, { w: 7, bow: 0 }), W.arc(d2x, d2y, 150, Math.PI * .05, Math.PI * .5, { w: 7 }), W.line(d2x, d2y, d2x + 150, d2y + 10, { w: 7, bow: 0 })], atS('v05', 'eshikli') + .05, atE('v05', 'eshikli') + .2, { minGap: .02 });
  D(B, [label('material', 9.3, 11.55, 50), label('shlyuzi', 9.3, 11.95, 50)], atS('v05', 'material') + .1, atE('v05', 'shlyuzi') + .3);
  tl.cue(atE('v05', 'shlyuzi'), 'fix');

  // ═════════ v06 · ERROR 3 + FIX: no weighing room (42–49)
  D(O, num(3, -0.75, 11.0), VO.v06 - .1, atE('v06', 'uchinchi') + .2);
  D(O, T('?', ...m(3.0, 12.0), { h: 300, w: 22, align: 'center' }), atS('v06', 'tortish') - .05, atE('v06', 'yoq') + .1);
  D(O, T('doza!', ...m(4.4, 10.8), { h: 70, w: 9 }), atS('v06', 'notogri') - .05, atE('v06', 'doza') + .2);
  D(B, box(.25, 10.3, 1.85, 11.95, { w: 11 }), atS('v06', 'eng') - .1, atE('v06', 'xavflardan'));
  D(B, [label('tortish', 1.05, 11.05, 48), label('kabinasi', 1.05, 11.5, 40)], atE('v06', 'xavflardan') + .05, atE('v06', 'biri') + .4);
  tl.cue(atE('v06', 'xavflardan'), 'fix');

  // ═════════ v07 · syrup room open to the corridor (49.8–56)
  D(O, W.circle(...m(5.45, 3.4), 170, { w: 9, a0: -2.4 }), atS('v07', 'koridorga') - .05, atE('v07', 'ochiq') - .4);
  D(O, T('eshik yo\'q', ...m(6.4, 3.95), { h: 56, w: 7 }), atE('v07', 'ochiq') - .3, atE('v07', 'ochiq') + .5);
  const [ex, ey] = m(5.0, 3.4);
  D(B, [W.line(ex, ey, ex + 2, ey + 180, { w: 10, bow: 0 }), W.arc(ex, ey, 180, Math.PI * .5, 0, { w: 6, dir: -1 })], atS('v07', 'ozi') - .05, atE('v07', 'eshik', 1) + .1, { minGap: .02 });
  D(B, T("o'zi yopiladi", ...m(3.55, 4.45), { h: 50, w: 6 }), atE('v07', 'eshik', 1) + .12, atE('v07', 'kerak') + .6);
  tl.cue(atE('v07', 'eshik', 1), 'fix');

  // ═════════ v08 · no quarantine, no reject cage (56.7–61)
  D(B, [...W.dashed(mp([[14.0, 10.6], [17.6, 10.6], [17.6, 12.0], [14.0, 12.0], [14.0, 10.6]]), { w: 8, dash: 34, gap: 22, smooth: 0 }), label('karantin', 15.8, 11.5, 56)], atS('v08', 'karantin') - .15, atE('v08', 'joyi') + .2, { minGap: .01 });
  D(B, [...W.dashed(mp([[24.6, 10.0], [27.0, 10.0], [27.0, 12.0], [24.6, 12.0], [24.6, 10.0]]), { w: 8, dash: 34, gap: 22, smooth: 0 }), label('brak', 25.8, 11.1, 56)], atS('v08', 'brak') - .1, atE('v08', 'qulfli') + .1, { minGap: .01 });
  const [lx, ly] = m(25.8, 11.65);
  D(B, [W.roundRect(lx - 40, ly - 10, 80, 60, 10, { w: 6 }), W.arc(lx, ly - 10, 28, Math.PI, 0, { w: 6 })], atE('v08', 'qulfli'), atE('v08', 'katak') + .1);
  D(O, [...T('!', ...m(17.9, 11.6), { h: 110, w: 12 }), ...T('!', ...m(24.2, 10.9), { h: 110, w: 12 })], atS('v08', 'yoq') - .1, atE('v08', 'yoq') + .2);

  // ═════════ v09 · what the plan still lacks (61.8–69)
  const LY = 3830, LY2 = 4090;
  D(O, T("Rejada yo'q:", 620, LY, { h: 90, w: 11 }), VO.v09 - .05, atE('v09', 'narsalar'));
  const item = (s, x, y, w0) => [W.line(x, y - 30, x + 40, y - 30, { w: 9, color: INK.orange }), ...T(s, x + 70, y, { h: 70, w: 8 })];
  D(K, item('uskuna yuvish xonasi', 1500, LY), atS('v09', 'uskuna') - .05, atE('v09', 'xonasi') + .1);
  D(K, item('laboratoriya', 3750, LY), atS('v09', 'laboratoriya') - .05, atE('v09', 'laboratoriya') + .1);
  D(K, item("chiqindi yo'li", 1500, LY2), atS('v09', 'chiqindi') - .05, atE('v09', 'yoli') + .1);
  D(K, item('havo bosimi farqi', 3750, LY2), atS('v09', 'havo') - .05, atE('v09', 'farqi') + .15);

  // ═════════ v10 · the three that come first (70–77)
  D(O, T('avval: 1, 2, 3', 4300, 760, { h: 170, w: 18 }), VO.v10 + .05, atE('v10', 'tuzating'), { minGap: .02 });
  const ring = (x0, y0, x1, y1, a, b) => { const [ax, ay] = m(x0, y0), [bx, by] = m(x1, y1), cx = (ax + bx) / 2, cy = (ay + by) / 2, rx = (bx - ax) / 2 + 120, ry = (by - ay) / 2 + 120;
    D(O, W.circle(cx, cy, rx, { w: 11, ry, a0: -2.7, lap: .3 }), a, b); };
  ring(...AL, atS('v10', 'kiyinish') - .05, atE('v10', 'shlyuzi'));
  ring(...MA, atS('v10', 'material') - .05, atE('v10', 'shlyuzi', 1));
  ring(.25, 10.3, 1.85, 11.95, atS('v10', 'tortish') - .05, atE('v10', 'xonasi'));
  tl.cue(END - 1.5, 'capOn');
  tl.end();

  // ───────── camera (t, x, y, zoom, rot, ease)
  const cam = new W.Camera([
    [0, 2450, 1180, .46],
    [2.7, 2460, 1185, .47, 0, 'l'],
    [3.9, 3700, 2350, .28, 0, 'io'],            // pull back: the whole workshop
    [7.6, 3700, 2350, .285, 0, 'l'],
    [15.3, 3700, 2350, .29, 0, 'l'],
    [16.6, 5000, 2150, .5, 0, 'io'],            // push in at the staff entrance
    [21.0, 2700, 2000, .5, 0, 'io'],            // track the walk, right → left
    [22.0, 3750, 2350, .285, 0, 'io'],            // pull back: the changing room is far away
    [25.3, 3750, 2350, .285, 0, 'l'],             // the eraser rewinds the walk
    [26.4, 2960, 2100, .8, 0, 'io'],            // push into the new airlock
    [30.1, 2970, 2110, .82, 0, 'l'],
    [31.0, 4300, 2250, .42, 0, 'io'],           // the walk again, through the airlock
    [33.2, 4310, 2250, .43, 0, 'l'],
    [34.2, 2600, 3050, .72, 0, 'io'],
    [41.2, 2620, 3060, .74, 0, 'l'],
    [42.3, 1250, 3150, 1.0, 0, 'io'],           // whip: the mixing room's corner
    [49.2, 1260, 3160, 1.03, 0, 'l'],
    [50.0, 1700, 1600, 1.0, 0, 'io'],           // whip up: the syrup room door
    [56.2, 1710, 1610, 1.03, 0, 'l'],
    [57.0, 4700, 2650, .5, 0, 'io'],            // track along the warehouses
    [61.4, 4740, 2660, .52, 0, 'l'],
    [62.2, 2700, 3300, .45, 0, 'io'],           // down to the list under the plan
    [69.4, 2710, 3305, .46, 0, 'l'],
    [70.4, 3700, 2350, .28, 0, 'io'],           // the whole board
    [END, 3700, 2350, .275, 0, 'l'],
  ]);

  const board = new W.Board(tl, { ghosts });
  board.objs.push({ draw: (ctx, t, c) => { for (const e of tl.erasers) W.drawEraser(ctx, e, t, c); } });
  if (!new URLSearchParams(location.search).has('nopens')) board.objs.push({ draw: (ctx, t, c) => { for (const p of PENS) W.drawMarker(ctx, p, W.penPose(p, t, cam), c, t); } });

  // ───────── subtitles
  const subs = [];
  for (const L of lines) {
    const ws = words[L.id], t0 = VO[L.id];
    const cum = [0]; ws.forEach(w => cum.push(cum[cum.length - 1] + w[0].length + 1)); const tot = cum[cum.length - 1];
    const timeAt = f => { const c = f * tot; let i = 0; while (i < ws.length - 1 && cum[i + 1] <= c) i++; const u = clamp((c - cum[i]) / (cum[i + 1] - cum[i])); return lerp(ws[i][1], ws[i][2], u); };
    const parts = L.text.match(/[^,.?:]+[,.?:…]*\s*/g).reduce((acc, p) => {
      const last = acc[acc.length - 1];
      if (last != null && (last + p).trim().length <= 44) acc[acc.length - 1] += p; else acc.push(p); return acc; }, []);
    let c0 = 0;
    for (const p of parts) {
      const f0 = c0 / L.text.length, f1 = (c0 + p.trimEnd().length) / L.text.length; c0 += p.length;
      subs.push({ t0: t0 + (f0 === 0 ? ws[0][1] : timeAt(f0)) - .05, t1: t0 + (f1 >= .999 ? ws[ws.length - 1][2] : timeAt(f1)) + .45, text: p.trim() });
    }
  }
  for (let i = 0; i < subs.length; i++) { const nx = subs[i + 1] ? subs[i + 1].t0 - .04 : 1e9; subs[i].t1 = Math.min(Math.max(subs[i].t1, subs[i].t0 + 1.8), nx); }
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

  const off = new OffscreenCanvas(1920, 1080), oc = off.getContext('2d');
  if (new URLSearchParams(location.search).has('nosubs')) board.overlays.length = 0;
  const posterCam = new W.Camera([[0, 3700, 2400, .275]]);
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
  const bad = ['v03', 'v05', 'v06'].map(id => VO[id]);
  return { dur: END, render, ev, subs, cues: { T0, BEAT, er0, erDur, bad, sil: [endOf('v05') + .1, VO.v06], end10: endOf('v10') } };
}
