// "XASSP: tuzatilgan reja" — Whiteboard Explainer. One continuous board, no hands.
// The current plan is drawn in black, then each of the seven changes from HACCP_rejasi.docx (section 2) is added in blue
// with an orange number; the checklist on the right collects them. Rooms are approximate (sketch of the user's drawing).
import * as W from './engine/wb.js';
import { clamp, lerp, mulberry } from '/core/lib.js';
import { cyr, cyrGlyphs } from './cyr.js';

const { INK } = W;
export const BPM = 100, BEAT = 60 / BPM, T0 = 0.6;
export const VO = { v01: 0.8, v02: 8.6, v03: 18.4, v04: 26.3, v05: 31.7, v06: 40.8, v07: 48.1, v08: 53.8, v09: 61.3, v10: 69.6 };
export const END = 83.0;

export async function build() {
  await W.loadFont('tech', 'fonts/EMSTech.json');
  W.addGlyphs('tech', cyrGlyphs(W.fontGlyphs('tech')));
  const img = async src => { const im = new Image(); im.src = src; await im.decode(); return im; };
  const LOGO = { akson: await img('logos/akson.png'), mega: await img('logos/megavitfarm.png') };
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
  // board text: Uzbek Latin in the source, written on the board as Cyrillic capitals (a little smaller: capitals are wider)
  const T = (s, x, y, o = {}) => /[A-Za-z]/.test(s) ? W.text(cyr(s).toUpperCase(), x, y, { ...o, h: (o.h ?? 60) * .74 }) : W.text(s, x, y, o);
  const D = (pen, shapes, a, b, o = {}) => tl.draw(pen, shapes, a, { by: b, ...o });
  const X0 = 400, Y0 = 1000, S = 180;
  const m = (x, y) => [X0 + x * S, Y0 + y * S];
  const mp = pts => pts.map(([x, y]) => m(x, y));
  const wall = (x0, y0, x1, y1, o = {}) => W.line(...m(x0, y0), ...m(x1, y1), { w: 11, bow: .002, ...o });
  const label = (s, x, y, h = 90, o = {}) => T(s, ...m(x, y), { h, w: Math.max(5, h * .11), align: 'center', ...o });
  const box = (x0, y0, x1, y1, o = {}) => W.rect(...m(x0, y0), (x1 - x0) * S, (y1 - y0) * S, { w: 9, over: 5, ...o });
  const dbox = (x0, y0, x1, y1, o = {}) => W.dashed(mp([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]), { w: 8, dash: 30, gap: 20, smooth: 0, ...o });
  const num = (n, x, y) => { const [cx, cy] = m(x, y); return [W.circle(cx, cy, 62, { w: 8 }), ...T(String(n), cx + 3, cy + 30, { h: 62, w: 8, align: 'center' })]; };
  const door = (hx, hy, r, a0, a1, o = {}) => { const [cx, cy] = m(hx, hy), R = r * S; return [W.line(cx, cy, cx + Math.cos(a1) * R, cy + Math.sin(a1) * R, { w: 8, bow: 0, ...o }), W.arc(cx, cy, R, a0, a1, { w: 5, ...o })]; };
  const lock = (x, y) => { const [lx, ly] = m(x, y); return [W.roundRect(lx - 34, ly - 6, 68, 52, 9, { w: 6 }), W.arc(lx, ly - 6, 24, Math.PI, 0, { w: 6 })]; };

  // ghosts of an old lesson
  const ghosts = [], gR = mulberry(23);
  for (let i = 0; i < 44; i++) {
    const x = gR() * 7600 + 200, y = gR() * 4100 + 200, k = gR();
    const o = { w: 12, alpha: .05 + gR() * .05, color: gR() < .2 ? '#8aa0c8' : '#9aa0a8' };
    if (k < .3) ghosts.push(...T(['GMP', 'reja 1', 'smena', 'ISO', 'm2', 'pH 7', 'dush', '2 x 3', 'ok!'][i % 9], x, y, { h: 50 + gR() * 40, ...o }));
    else if (k < .55) ghosts.push(W.circle(x, y, 40 + gR() * 110, o));
    else if (k < .8) ghosts.push(...W.arrow(x, y, x + (gR() - .5) * 500, y + (gR() - .5) * 300, o));
    else ghosts.push(W.line(x, y, x + 200 + gR() * 500, y + (gR() - .5) * 80, o));
  }

  // ═════════ v01 · TITLE, THE CURRENT PLAN (0–8)
  D(K, T('XASSP: tuzatilgan reja', 400, 760, { h: 200, w: 20 }), .3, 2.6, { minGap: .02, maxGap: .05 });
  const outer = [wall(0, 0, 31, 0, { w: 14 }), wall(31, 0, 31, 12.2, { w: 14 }), wall(31, 12.2, 30.9, 12.2, { w: 14 }), wall(30.0, 12.2, 25, 12.2, { w: 14 }), wall(24, 12.2, 13.5, 12.2, { w: 14 }), wall(12.5, 12.2, 0, 12.2, { w: 14 }), wall(0, 12.2, 0, 0, { w: 14 })];
  const inner = [
    wall(0, 3.4, 5.0, 3.4), wall(5.9, 3.4, 15.6, 3.4), wall(17.2, 3.4, 31, 3.4), wall(3.2, 0, 3.2, 3.4), wall(13.5, 0, 13.5, 2.6),
    wall(3.4, 3.4, 3.4, 9.9), wall(0, 5.6, 3.4, 5.6), wall(0, 7.8, 3.4, 7.8),
    wall(6.8, 4.6, 10.3, 4.6), wall(6.8, 4.6, 6.8, 9.9), wall(6.8, 7.4, 10.3, 7.4),
    wall(0, 9.9, 4.5, 9.9), wall(5.3, 9.9, 10.3, 9.9),
    wall(10.3, 4.4, 10.3, 10.6), wall(10.3, 11.4, 10.3, 12.2),
    wall(10.3, 7.5, 12.2, 7.5), wall(13.0, 7.5, 19.3, 7.5),
    wall(19.3, 3.4, 19.3, 3.7), wall(19.3, 4.5, 19.3, 12.2), wall(27.3, 3.4, 27.3, 3.7), wall(27.3, 4.5, 27.3, 12.2),
  ];
  const oldDoor = door(12.2, 7.5, .8, 0, Math.PI / 2, { alpha: .9 });
  // packaging-materials store: a door to the syrup room (bottom of the partition) and a double door down to the packing hall
  const storeDoors = [...door(13.5, 2.6, .8, Math.PI / 2, 0, { dir: -1 }), ...door(15.6, 3.4, .8, 0, Math.PI / 2), ...door(17.2, 3.4, .8, Math.PI, Math.PI / 2, { dir: -1 })];
  const racks = [];
  const rack = (x0, y0, x1, y1) => { const [a, b] = m(x0, y0), [c, d] = m(x1, y1); racks.push(W.poly([[a, b], [c, b], [c, d], [a, d], [a, b]], { w: 5, alpha: .45 }), W.line(a, b, c, d, { w: 4, alpha: .35, bow: 0 })); };
  rack(14.3, .5, 30.5, 1.1); rack(14.3, 2.1, 30.5, 2.7); rack(13.5, 8.6, 18.5, 9.2);
  for (const x of [20.5, 22, 23.5]) rack(x, 5.2, x + .6, 11.4);
  D(K, outer, 2.7, 3.7, { minGap: .02, maxGap: .04, travel: 9000 });
  D(K, [...inner, ...oldDoor, ...storeDoors], 3.75, 5.25, { minGap: .01, maxGap: .025, travel: 9000 });
  D(K, racks, 5.3, 5.72, { minGap: .005, maxGap: .01, travel: 12000 });
  const labels = [
    label('suv', 1.6, 2.1), label('sirop, sprey', 8.35, 2.1), label('qadoq materiallari', 22.4, 1.95, 100),
    label('tabletka', 1.75, 5.05, 70), label('kapsula', 1.75, 7.25, 70), label('blister', 1.7, 9.3, 70),
    label('toza', 5.1, 6.6, 80), label('koridor', 5.1, 7.4, 80), label('shamcha', 8.55, 6.4, 72), label('sashe', 8.55, 8.9, 72),
    label('aralashtirish', 5.2, 11.5, 80), label('qadoqlash', 16.2, 6.4, 90), label('xom ashyo', 15.6, 10.2, 90),
    label('tayyor mahsulot', 23.3, 4.85, 90), label('sanitar', 28.95, 7.6, 80), label('blok', 28.95, 8.4, 80),
  ];
  D(K, labels, 5.75, 7.7, { minGap: .005, maxGap: .015, travel: 15000 });
  tl.cue(.15, 'cap');

  // ═════════ v02 · FIX 1: gowning airlock (8.6–17.6)
  const AL = [10.3, 3.4, 13.3, 7.5];
  D(O, num(1, 13.95, 3.95), VO.v02 - .1, atE('v02', 'birinchi') + .1);
  D(B, box(...AL, { w: 12 }), atS('v02', 'qadoqlash') - .05, atE('v02', 'qismida') + .1);
  D(B, [label('kiyinish', 11.8, 4.3, 64), label('shlyuzi', 11.8, 4.95, 64)], atS('v02', 'kiyinish') - .05, atE('v02', 'shlyuzi') + .2, { minGap: .01 });
  D(B, door(13.3, 5.8, .8, Math.PI, Math.PI * .5, { dir: -1 }), atS('v02', 'xodim') + .3, atE('v02', 'toza') );
  D(B, [W.circle(...m(11.0, 6.1), 32, { w: 6 }), ...T("qo'l yuvish", ...m(10.55, 6.75), { h: 40, w: 5 })], atS('v02', 'qol') - .1, atE('v02', 'yuvib') + .1);
  D(B, T('toza kiyim', ...m(10.55, 7.25), { h: 40, w: 5 }), atS('v02', 'toza', 1) - .05, atE('v02', 'kiyimda'));
  D(B, W.arrow(...m(10.9, 4.0), ...m(9.1, 4.0), { w: 9, head: 26, bow: 0 }), atS('v02', 'kiradi') - .05, atE('v02', 'kiradi') + .2);

  // ═════════ v03 · FIX 2: material airlock (18.4–25.4)
  const MA = [8.3, 9.9, 10.3, 12.2];
  D(O, num(2, 9.3, 13.0), VO.v03 - .1, atE('v03', 'ikkinchi') + .1);
  D(B, [wall(8.3, 9.9, 8.3, 10.6, { w: 12, color: INK.blue }), wall(8.3, 11.4, 8.3, 12.2, { w: 12, color: INK.blue }), wall(8.3, 9.9, 10.3, 9.9, { w: 12, color: INK.blue })], atS('v03', 'aralashtirish') - .05, atE('v03', 'chetida'), { minGap: .02 });
  D(B, [label('mat.', 9.3, 10.75, 44), label('shlyuz', 9.3, 11.15, 44)], atS('v03', 'material') - .05, atE('v03', 'shlyuzi') + .1);
  D(B, [...door(10.3, 11.4, .75, Math.PI * 1.5, Math.PI, { dir: -1 }), ...door(8.3, 11.4, .75, Math.PI * 1.5, Math.PI * 2)], atS('v03', 'ikki', 1) - .05, atE('v03', 'eshigi') + .1, { minGap: .02 });
  D(O, T('≠', ...m(9.15, 11.95), { h: 60, w: 7 }), atS('v03', 'ochilmaydi') - .05, atE('v03', 'ochilmaydi'));

  // ═════════ v04 · FIX 3: self-closing syrup door (26.3–30.9)
  D(O, num(3, 7.0, 4.05), VO.v04 - .1, atE('v04', 'uchinchi') + .1);
  D(B, door(5.0, 3.4, .85, 0, Math.PI / 2), atS('v04', 'ozi') - .1, atE('v04', 'eshik') + .05, { minGap: .02 });
  D(B, T("o'zi yopiladi", ...m(3.6, 4.55), { h: 44, w: 5 }), atE('v04', 'eshik') + .08, atE('v04', 'qoyiladi') + .4);

  // ═════════ v05 · FIX 4, 5: quarantine and reject cage (31.7–40)
  D(O, num(4, 17.95, 10.85), VO.v05 - .1, atE('v05', 'tortinchi') + .1);
  D(B, dbox(13.8, 10.7, 17.3, 12.0), atS('v05', 'xom') - .05, atE('v05', 'omborida') + .1, { minGap: .01 });
  D(B, lock(16.8, 11.25), atS('v05', 'qulfli') - .05, atE('v05', 'qulfli') + .05);
  D(B, label('karantin', 15.3, 11.6, 54), atS('v05', 'karantin'), atE('v05', 'zonasi'));
  D(O, num(5, 24.15, 9.75), atS('v05', 'beshinchi') - .1, atE('v05', 'beshinchi') + .1);
  D(B, [...dbox(24.8, 10.2, 27.0, 12.0), label('brak', 25.9, 11.15, 54), ...lock(25.9, 11.5)], atS('v05', 'tayyor') - .05, atE('v05', 'katagi') + .1, { minGap: .01 });

  // ═════════ v06 · FIX 6: the door moves 1.5 m right (40.8–47.3)
  D(O, num(6, 15.4, 6.95), VO.v06 - .1, atE('v06', 'oltinchi') + .1);
  const e1 = atS('v06', 'shlyuz') - .1;
  tl.erase(mp([[12.1, 7.45], [13.0, 7.45], [13.05, 8.1], [12.2, 8.2], [12.2, 7.6]]), e1, .9, { width: 120, strength: .93 });
  D(B, wall(12.2, 7.5, 13.0, 7.5, { w: 12, color: INK.blue }), e1 + .95, e1 + 1.3);
  const e2 = atS('v06', 'bir') - .2;
  tl.erase(mp([[13.65, 7.5], [14.55, 7.5]]), e2, .5, { width: 60, strength: .95 });
  D(B, door(13.7, 7.5, .8, 0, Math.PI / 2), atS('v06', 'yarim'), atE('v06', 'metr') + .1, { minGap: .02 });
  D(B, [...W.arrow(...m(12.6, 8.55), ...m(14.1, 8.55), { w: 7, head: 20, bow: 0 }), ...T('1,5 m', ...m(12.7, 9.05), { h: 44, w: 5 })], atS('v06', 'ongga') - .05, atE('v06', 'suriladi') + .2, { minGap: .02 });
  tl.cue(e1, 'erase', { dur: .9 }); tl.cue(e2, 'erase', { dur: .5 });

  // ═════════ v07 · FIX 7: weighing booth with dust extraction (48.1–53)
  D(O, num(7, -.75, 11.05), VO.v07 - .1, atE('v07', 'yettinchi') + .1);
  D(B, box(.25, 10.2, 2.05, 11.95, { w: 11 }), atS('v07', 'aralashtirish') - .05, atE('v07', 'burchagida'));
  const [hx, hy] = m(1.15, 10.55);
  D(B, [W.circle(hx, hy, 26, { w: 5 }), W.line(hx - 18, hy - 18, hx + 18, hy + 18, { w: 4, bow: 0 }), W.line(hx + 18, hy - 18, hx - 18, hy + 18, { w: 4, bow: 0 })], atS('v07', 'chang') - .05, atE('v07', 'sorgichli'));
  D(B, [label('tortish', 1.15, 11.25, 44), label('kabinasi', 1.15, 11.7, 38)], atS('v07', 'tortish') - .05, atE('v07', 'kabinasi') + .3);

  // ═════════ v08 · air pressure: + in the corridor, − in dusty rooms (53.8–60.3)
  D(O, T('+', ...m(5.1, 9.0), { h: 170, w: 18, align: 'center' }), atS('v08', 'koridorda') - .05, atE('v08', 'yuqori'));
  const minus = [[.45, 4.15], [.45, 6.35], [7.25, 8.0], [2.75, 10.75], [.55, 9.55 + .0]].slice(0, 4);
  D(O, minus.map(([x, y]) => T('−', ...m(x, y), { h: 90, w: 11 })), atS('v08', 'changli') - .05, atE('v08', 'past') + .1, { minGap: .02 });
  const airs = [[[3.95, 4.6], [2.85, 4.6]], [[3.95, 6.8], [2.85, 6.8]], [[6.25, 8.65], [7.35, 8.65]], [[4.9, 9.45], [4.9, 10.45]]];
  D(O, airs.map(([a, b]) => W.arrow(...m(...a), ...m(...b), { w: 6, head: 16, bow: 0 })), atS('v08', 'shunda') - .05, atE('v08', 'chiqmaydi') + .2, { minGap: .02 });

  // ═════════ v09 · checklist (black) while blue and orange draw the two routes (61.3–69)
  const CX = 6200, CY = 1260, CS = 262;
  const items = ['1  kiyinish shlyuzi', '2  material shlyuzi', '3  sirop eshigi', '4  karantin zonasi', '5  brak katagi', '6  eshik surildi', '7  tortish kabinasi', '+  havo bosimi'];
  const c0 = VO.v09 - .2;
  D(K, T('Tuzatildi:', CX, CY, { h: 130, w: 15 }), c0, c0 + .7);
  items.forEach((s, i) => D(K, [...T(s, CX, CY + 300 + i * CS, { h: 88, w: 10 }), ...T('✓', CX + 1300, CY + 300 + i * CS, { h: 96, w: 12 })], c0 + .75 + i * .45, c0 + 1.17 + i * .45, { minGap: .005, maxGap: .02 }));
  const staff = [[30.6, 13.4], [30.6, 12.2], [30.6, 6.0], [27.3, 3.95], [19.3, 4.1], [14.3, 5.0], [13.3, 6.2], [11.9, 5.7], [10.3, 4.0], [6.0, 4.0], [5.1, 5.6]];
  const mat = [[13.0, 13.4], [13.0, 12.2], [14.2, 11.35], [13.2, 10.9], [10.3, 11.0], [8.3, 11.0], [6.4, 11.0]];
  const f0 = atS('v09', 'endi') - .3;
  D(B, [...W.dashed(mp(staff), { w: 10, dash: 50, gap: 34, smooth: 2 }), ...W.arrow(...m(6.0, 4.0), ...m(5.1, 5.7), { w: 10, head: 30, bow: 0 })], f0, f0 + 3.2, { minGap: .004, maxGap: .01 });
  D(B, T('xodim', ...m(29.0, 13.0), { h: 54, w: 6, align: 'right' }), f0 + 3.25, f0 + 3.7);
  D(O, [...W.dashed(mp(mat), { w: 10, dash: 50, gap: 34, smooth: 2 }), ...W.arrow(...m(8.0, 11.0), ...m(6.3, 11.0), { w: 10, head: 30, bow: 0 })], f0 + .3, f0 + 3.0, { minGap: .004, maxGap: .01 });
  D(O, T('xom ashyo', ...m(13.4, 13.0), { h: 54, w: 6 }), f0 + 3.05, f0 + 3.6);
  D(K, T("yo'llar kesishmaydi ✓", CX, CY + 300 + 8 * CS + 30, { h: 80, w: 9 }), atS('v09', 'kesishmaydi') - .1, atE('v09', 'kesishmaydi') + .6);

  // ═════════ v10 · still to decide (69.6–75)
  const LY = 3540;
  D(O, T('Hal qilinishi kerak:', 400, LY, { h: 74, w: 9 }), VO.v10 - .05, atE('v10', 'kerak') + .1);
  D(K, T('? uskuna yuvish xonasi', 1950, LY, { h: 60, w: 7 }), atS('v10', 'uskuna') - .05, atE('v10', 'xonasi') + .1);
  D(K, T('? laboratoriya', 3000, LY, { h: 60, w: 7 }), atS('v10', 'laboratoriya') - .05, atE('v10', 'laboratoriya') + .1);
  D(K, T("? chiqindi yo'li", 3700, LY, { h: 60, w: 7 }), atS('v10', 'chiqindi') - .05, atE('v10', 'yoli') + .2);
  tl.cue(END - 1.4, 'capOn');
  tl.end();

  // ───────── camera (t, x, y, zoom, rot, ease)
  const cam = new W.Camera([
    [0, 2500, 1260, .42],
    [2.6, 2510, 1265, .43, 0, 'l'],
    [3.6, 3200, 2150, .31, 0, 'io'],            // pull back: the current workshop
    [8.0, 3200, 2160, .32, 0, 'l'],
    [9.4, 2950, 1900, .78, 0, 'io'],            // push into fix 1
    [17.6, 2960, 1910, .8, 0, 'l'],
    [18.9, 2050, 2900, .9, 0, 'io'],            // down to the mixing room's right end
    [25.4, 2060, 2905, .92, 0, 'l'],
    [26.6, 1500, 1750, .95, 0, 'io'],           // up: syrup door
    [30.9, 1510, 1760, .97, 0, 'l'],
    [32.1, 3600, 2800, .62, 0, 'io'],           // along the warehouses
    [36.2, 4500, 2780, .62, 0, 'io'],
    [40.0, 4560, 2780, .63, 0, 'l'],
    [41.1, 3120, 2480, 1.0, 0, 'io'],           // fix 6: the door
    [47.3, 3130, 2490, 1.03, 0, 'l'],
    [48.4, 1050, 2900, 1.0, 0, 'io'],           // fix 7: the corner
    [53.0, 1060, 2905, 1.03, 0, 'l'],
    [54.1, 1750, 2150, .55, 0, 'io'],           // the clean block
    [60.4, 1760, 2160, .57, 0, 'l'],
    [61.9, 6250, 2250, .44, 0, 'io'],           // the checklist, close
    [65.0, 6270, 2260, .45, 0, 'l'],
    [66.1, 4150, 2120, .255, 0, 'io'],          // the whole board: list + routes
    [68.8, 4150, 2120, .26, 0, 'l'],
    [69.9, 2350, 2950, .45, 0, 'io'],           // down to the open questions
    [75.2, 2360, 2955, .46, 0, 'l'],
    [76.6, 4150, 2120, .255, 0, 'io'],          // the whole board again
    [79.7, 4150, 2120, .252, 0, 'l'],
    [81.2, 5940, 580, .93, 0, 'io'],            // push into the two logos
    [END, 5942, 582, .94, 0, 'l'],
  ]);

  const board = new W.Board(tl, { ghosts });
  // the two company logos: printed cards held on the board by magnets, dropped on as the plan appears
  const CARDS = [{ im: LOGO.akson, x: 4980, y: 230, w: 1100, t: 2.75 }, { im: LOGO.mega, x: 6300, y: 170, w: 560, t: 3.15 }];
  for (const cd of CARDS) { cd.h = cd.w * cd.im.height / cd.im.width; tl.cue(cd.t + .3, 'magnet'); }
  board.objs.push({ draw: (ctx, t, c) => {
    for (const cd of CARDS) {
      if (t < cd.t) continue;
      const u = clamp((t - cd.t) / .3), e = 1 - (1 - u) ** 3, lift = 1 - e, pad = 46;
      W.applyCam(ctx, c); ctx.globalAlpha = Math.min(1, u * 2.5);
      const sc = 1 + lift * .06, cx = cd.x + cd.w / 2, cy = cd.y + cd.h / 2 - lift * 60;
      ctx.translate(cx, cy); ctx.rotate(-.012 + lift * .03); ctx.scale(sc, sc);
      const X = -cd.w / 2 - pad, Y = -cd.h / 2 - pad, Wd = cd.w + 2 * pad, Hd = cd.h + 2 * pad;
      ctx.save(); ctx.shadowColor = 'rgba(40,40,50,.28)'; ctx.shadowBlur = 26 + lift * 50; ctx.shadowOffsetX = 10 + lift * 30; ctx.shadowOffsetY = 14 + lift * 40;
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.roundRect(X, Y, Wd, Hd, 10); ctx.fill(); ctx.restore();
      ctx.drawImage(cd.im, -cd.w / 2, -cd.h / 2, cd.w, cd.h);
      const mx = 0, my = Y + 8, r = 34;                 // magnet
      ctx.save(); ctx.shadowColor = 'rgba(30,30,40,.35)'; ctx.shadowBlur = 14; ctx.shadowOffsetX = 6; ctx.shadowOffsetY = 9;
      const g = ctx.createRadialGradient(mx - 10, my - 12, 4, mx, my, r); g.addColorStop(0, '#9aa0aa'); g.addColorStop(.5, '#3a3f48'); g.addColorStop(1, '#1d2026');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(mx, my, r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(mx - 11, my - 13, 10, 5, -.6, 0, Math.PI * 2); ctx.fill();
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
    }
  } });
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
      subs.push({ t0: t0 + (f0 === 0 ? ws[0][1] : timeAt(f0)) - .05, t1: t0 + (f1 >= .999 ? ws[ws.length - 1][2] : timeAt(f1)) + .45, text: cyr(p.trim()) });
    }
  }
  for (let i = 0; i < subs.length; i++) { const nx = subs[i + 1] ? subs[i + 1].t0 - .04 : 1e9; subs[i].t1 = Math.min(Math.max(subs[i].t1, subs[i].t0 + 1.8), nx); }
  board.overlays.push({
    draw: (ctx, t) => {
      const s = subs.find(s => t >= s.t0 && t < s.t1); if (!s) return;
      const a = Math.min(1, (t - s.t0) / .12, (s.t1 - t) / .12);
      ctx.font = '54px CV';
      const w = ctx.measureText(s.text).width + 64, h = 70, y0 = 1038 - h;
      ctx.globalAlpha = a * .9; ctx.fillStyle = '#fdfcf8'; ctx.shadowColor = 'rgba(30,30,40,.18)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 4;
      ctx.beginPath(); ctx.roundRect(960 - w / 2, y0, w, h, 14); ctx.fill();
      ctx.shadowColor = 'transparent'; ctx.globalAlpha = a;
      ctx.fillStyle = INK.orange; ctx.fillRect(960 - w / 2 + 22, y0 + h - 12, 36, 4);
      ctx.fillStyle = '#23262c'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(s.text, 960, y0 + 39);
    }
  });

  const off = new OffscreenCanvas(1920, 1080), oc = off.getContext('2d');
  if (new URLSearchParams(location.search).has('nosubs')) board.overlays.length = 0;
  const posterCam = new W.Camera([[0, 4150, 2120, .255]]);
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
  const fixes = ['v02', 'v03', 'v04', 'v05', 'v06', 'v07', 'v08'].map(id => VO[id]);
  return { dur: END, render, ev, subs, cues: { T0, BEAT, fixes, list0: c0, end09: endOf('v09'), v10: VO.v10, end10: endOf('v10') } };
}
