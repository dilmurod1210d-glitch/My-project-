// Aktiveron — "Битта шамчада нима бор?" Data Storytelling film. One sheet of paper, one take.
// Data (FACTS.md): six components per suppository, mg; 12 suppositories per box.
import * as E from './engine.js';
import { clamp, lerp, seg, ss, eio, eo, back } from '/core/lib.js';
const { P } = E;

// ---------- grid: 90 BPM, 16th = 4 frames at 24 fps ----------
export const B = 60 / 90, T = k => k * B, snap = t => Math.round(t / (B / 4)) * (B / 4);
export const DUR = T(75);

export const DATA = [
  { name: 'Эхинацея', mg: 25 }, { name: 'Узум донаги', mg: 25 }, { name: 'Мойчечак', mg: 25 },
  { name: 'Календула', mg: 25 }, { name: 'Ялпиз', mg: 50 }, { name: 'Чаканда мойи', mg: 50 },
];
const TOTAL = DATA.reduce((a, d) => a + d.mg, 0);                 // 200 mg
const UNIT = 25, NCELL = TOTAL / UNIT;                              // 8 cells of 25 mg
const BOXN = 12;

// ---------- geometry (world units) ----------
const SUP = { cx: -560, cy: -20, L: 420, H: 150 };                  // the suppository: flat base left, round nose right
const BAR = { x0: -80, y0: -250, dy: 82, h: 46, pxmg: 12, axisY: 210 };
const rowY = i => BAR.y0 + i * BAR.dy;
const ACC = '#3E8E3A';                                              // brand green, used once: the outline of the product
function suppPath(cx, cy, s = 1) {
  const L = SUP.L * s, H = SUP.H * s, x0 = cx - L / 2, xb = cx + L / 2 - H * .62, r = H / 2, rb = H * .18, pts = [];
  const arc = (ox, oy, rr, a0, a1, n = 10) => { for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; pts.push([ox + Math.cos(a) * rr, oy + Math.sin(a) * rr]); } };
  arc(x0 + rb, cy - r + rb, rb, Math.PI, Math.PI * 1.5, 6);
  pts.push([xb, cy - r]);
  for (let i = 0; i <= 24; i++) { const a = -Math.PI / 2 + Math.PI * i / 24; pts.push([xb + Math.cos(a) * H * .62, cy + Math.sin(a) * r]); }   // ogive nose
  pts.push([x0 + rb, cy + r]);
  arc(x0 + rb, cy + r - rb, rb, Math.PI * .5, Math.PI, 6);
  return pts;
}
// the 8 cells along the straight body (cell j → [x0,x1]); ingredient i owns cells by its mg
function cellRect(j, cx = SUP.cx, cy = SUP.cy, s = 1) {
  const L = SUP.L * s, H = SUP.H * s, x0 = cx - L / 2 + 10 * s, x1 = cx + L / 2 - H * .62, w = (x1 - x0) / NCELL;
  return { x0: x0 + j * w + 2 * s, x1: x0 + (j + 1) * w - 2 * s, y0: cy - H / 2 + 12 * s, y1: cy + H / 2 - 12 * s };
}
const CELLS = (() => { let j = 0; return DATA.map(d => { const n = d.mg / UNIT, r = [j, j + n - 1]; j += n; return r; }); })();
const fillOf = mg => mg >= 50 ? '#4393C3' : '#A9D0E6';              // sequential: the value, nothing else

// grid of the box (slot 0 = the original suppository)
const GRID = { dx: 480, dy: 230 };
const slot = i => [SUP.cx + (i % 6) * GRID.dx, SUP.cy + Math.floor(i / 6) * GRID.dy];
const PACK = { dx: 290, dy: 120, s: .6, cx: 640, cy: 100 };
const packSlot = i => [PACK.cx + ((i % 6) - 2.5) * PACK.dx, PACK.cy + (Math.floor(i / 6) - .5) * PACK.dy];

// ---------- timeline (beats → seconds); bars land on the spoken names ----------
let K = null;
export function setTimeline(lines, words) {
  const at = (id, w) => { const L = lines.find(l => l.id === id), ws = words?.[id]; const x = ws?.find(q => q.w.startsWith(w)); return L.t + (x ? x.t : 0); };
  const bar = [at('l4', 'Эхинацея'), at('l4', 'узум'), at('l4', 'мойчечак'), at('l4', 'календула'), at('l5', 'Ялпиз'), at('l5', 'чаканда')].map(t => snap(t + .05));
  K = {
    enter: T(1), question: [T(1.5), T(4.25)],
    outline: [T(5.5), T(8.5)],
    dots: Array.from({ length: 6 }, (_, i) => T(12 + i * .5)),        // six components appear as six dots (l3)
    axis: [T(14.5), T(15.25)], unit: [T(15.25), T(15.75)],
    bar, barDur: .45,
    hush: [T(31), T(32)], morph: [T(32), T(36)],
    note200: [T(36.25), T(37.5)], note8: [T(37.5), T(38.5)],
    ratchet: [T(42), T(43)], copies: Array.from({ length: 11 }, (_, i) => T(43.5 + i * .25)),
    note12: [T(47), T(49.5)], noteSeason: [T(50), T(52)],
    fold: [T(57), T(59.5)], box: [T(57.5), T(60)], title: [T(59.5), T(60.75)], logo: [T(59.5), T(60.5)],
    flip: [T(60.5), T(61)], warn: [T(61.25), T(64.25)], site: [T(64.75), T(65.75)],
    exit: [T(66), T(67)], hush2: [T(66.5), T(67)], fin: T(67),
  };
  return K;
}

// ---------- camera ----------
const CK = () => [
  [0, { x: -540, y: -110, zoom: 1.55 }], [T(9.5), { x: -540, y: -90, zoom: 1.5 }],
  [T(13.5), { x: 40, y: -30, zoom: 1.0 }], [T(30.5), { x: 60, y: -30, zoom: 1.02 }],
  [T(32), { x: 60, y: -30, zoom: 1.02 }], [T(36.5), { x: -380, y: -40, zoom: 1.35 }], [T(41.5), { x: -400, y: -40, zoom: 1.4 }],
  [T(43), { x: 640, y: 190, zoom: .55 }], [T(56.5), { x: 640, y: 175, zoom: .58 }],
  [T(60), { x: 640, y: 90, zoom: .9 }], [DUR, { x: 640, y: 80, zoom: .92 }],
];
function camAt(t) {
  const ks = CK(); let a = ks[0], b = ks[ks.length - 1];
  for (let i = 0; i < ks.length - 1; i++) if (t >= ks[i][0] && t <= ks[i + 1][0]) { a = ks[i]; b = ks[i + 1]; break; }
  if (t > ks[ks.length - 1][0]) a = b = ks[ks.length - 1];
  let u = a === b ? 0 : (t - a[0]) / (b[0] - a[0]);
  if (a[0] === T(41.5)) {                                           // ratchet pull-out: three stepped clicks
    const st = Math.min(2, Math.floor(u * 3)), f = u * 3 - st; u = (st + eio(clamp(f * 1.6))) / 3;
  } else u = eio(u);
  const c = { x: lerp(a[1].x, b[1].x, u), y: lerp(a[1].y, b[1].y, u), zoom: Math.exp(lerp(Math.log(a[1].zoom), Math.log(b[1].zoom), u)), roll: 0, sx: 0, sy: 0 };
  for (const r of K.copies.slice(-3)) { const d = t - r; if (d > 0 && d < .25) c.sy += Math.sin(d * 90) * 3 * (1 - d / .25); }   // small jolt as the box fills
  return c;
}

// ---------- drawing helpers ----------
const fresh = (t, t0) => t - t0;
function drawSupp(g, t, cx, cy, s, o = {}) {
  const { outline = 1, cells = 1, seed = 5, alpha = 1, landed = -1, done = null } = o;
  const path = suppPath(cx, cy, s);
  g.save(); g.globalAlpha *= alpha;
  if (landed >= 0 && landed < .3) { const k = 1 + .12 * Math.sin(landed / .3 * Math.PI); g.translate(cx, cy); g.scale(k, k); g.translate(-cx, -cy); }
  if (cells > 0 || done) DATA.forEach((d, i) => { if (done && !done[i]) return; const cl = done ? 1 : cells; const [a, b] = CELLS[i]; for (let j = a; j <= b; j++) { const r = cellRect(j, cx, cy, s); g.globalAlpha = alpha * clamp(cl * 1.5 - j * .06); g.fillStyle = fillOf(d.mg); g.fillRect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0); } });
  g.globalAlpha = alpha;
  E.pencilStroke(g, [...path, path[0]], { color: ACC, width: 3 * Math.max(.7, s), progress: outline, seed, passes: 2, wobble: .3 });
  g.restore();
  return path;
}
function hand(g, text, x, y, t, span, o = {}) {                     // handwriting written over a time span; returns tip
  const p = clamp((t - span[0]) / (span[1] - span[0]));
  if (p <= 0) return null;
  const r = E.handText(g, text, x, y, { progress: p, ...o });
  return r.tip;
}

// ---------- the pencil: every action has a world path; between actions it lifts and travels ----------
function actions() {
  const A = [];
  const pq = suppPath(SUP.cx, SUP.cy, 1);
  A.push({ s: K.question, tip: p => [-850 + p * 600, -338 + Math.sin(p * 40) * 8] });
  A.push({ s: K.outline, tip: p => { const R = E.resample([...pq, pq[0]], 2.5), L = R.total * p; let j = 0; while (j < R.len.length - 1 && R.len[j] < L) j++; return R.pts[j]; } });
  K.dots.forEach((d, i) => A.push({ s: [d - .06, d + .02], tip: () => [SUP.cx - 150 + i * 52, SUP.cy] }));
  A.push({ s: K.axis, tip: p => [BAR.x0 + p * 680, BAR.axisY] });
  K.bar.forEach((b, i) => {
    const w = DATA[i].mg * BAR.pxmg;
    A.push({ s: [b, b + K.barDur], tip: p => [BAR.x0 + w * eo(p), rowY(i) + BAR.h / 2] });
    A.push({ s: [b + K.barDur + .05, b + K.barDur + .75], tip: p => [BAR.x0 - 30 - E.measureHand(null2, DATA[i].name, 42) * (1 - p), rowY(i) - 4] });
  });
  A.push({ s: K.note200, tip: p => [-300 + p * 220, -105] });
  A.push({ s: K.note8, tip: p => [-300 + p * 190, -52] });
  K.copies.forEach((c, i) => { const [x, y] = slot(i + 1); A.push({ s: [c - .05, c + .02], tip: () => [x + 80, y] }); });
  A.push({ s: K.note12, tip: p => [-800 + p * 860, 455] });
  A.push({ s: K.noteSeason, tip: p => [-800 + p * 680, 590] });
  A.push({ s: K.box, tip: p => boxTip(p) });
  A.push({ s: K.warn, tip: p => [40 + p * 1200, 375] });
  return A.sort((a, b) => a.s[0] - b.s[0]);
}
const null2 = new OffscreenCanvas(8, 8).getContext('2d');
const BOXR = { x0: -260, y0: -30, x1: 1540, y1: 230 };
const boxPts = () => [[BOXR.x0, BOXR.y0], [BOXR.x1, BOXR.y0], [BOXR.x1, BOXR.y1], [BOXR.x0, BOXR.y1], [BOXR.x0, BOXR.y0]];
function boxTip(p) { const R = E.resample(boxPts(), 4), L = R.total * p; let j = 0; while (j < R.len.length - 1 && R.len[j] < L) j++; return R.pts[j]; }
let _A = null;
function pencilAt(t) {
  _A = _A || actions();
  const A = _A;
  if (t < K.enter) return { w: [200, 400], lift: 1.2, alpha: 0 };
  let prev = null, next = null;
  for (const a of A) {
    if (t >= a.s[0] && t <= a.s[1]) return { w: a.tip(clamp((t - a.s[0]) / (a.s[1] - a.s[0]))), lift: 0, alpha: 1 };
    if (a.s[1] < t) prev = a; else if (!next) next = a;
  }
  if (t > K.exit[0]) { const u = eio(seg(t, K.exit[0], K.exit[1])), w = prev.tip(1); return { w: [w[0] + u * 900, w[1] + u * 700], lift: .3 + u * .9, alpha: 1 }; }
  if (!prev) { const w = next.tip(0), u = eio(seg(t, K.enter, next.s[0])); return { w: [lerp(w[0] + 500, w[0], u), lerp(w[1] + 400, w[1], u)], lift: lerp(1, 0, u), alpha: 1 }; }
  if (!next) return { w: prev.tip(1), lift: .3, alpha: 1 };
  const a = prev.tip(1), b = next.tip(0), gap = next.s[0] - prev.s[1], u = eio(clamp((t - prev.s[1]) / Math.max(.01, gap)));
  const hop = Math.min(1, Math.hypot(b[0] - a[0], b[1] - a[1]) / 500) * .7 + .12;
  return { w: [lerp(a[0], b[0], u), lerp(a[1], b[1], u)], lift: Math.sin(u * Math.PI) * hop + (gap > 2.5 ? .25 * Math.sin(u * Math.PI) : 0), alpha: 1 };
}

// ---------- captions ----------
let CAPS = [];
export function setCaptions(lines, dur, words) {
  CAPS = lines.map((L, i) => {
    const d = dur[L.id], ws = words[L.id].map(w => ({ w: w.w, t: L.t + w.t }));
    const nx = lines[i + 1] ? lines[i + 1].t - .05 : DUR;
    const t1 = Math.min(nx - .02, Math.max(L.t + 1.8, L.t + d + .6) + .5);
    return { id: L.id, t0: L.t - .05, t1, words: ws, text: L.text, t: L.t, d };
  });
}
export const subs = () => CAPS.map(c => ({ t0: +c.t0.toFixed(3), t1: +c.t1.toFixed(3), text: c.text }));

// ---------- images ----------
let LOGO = null;
export function setLogo(img) { LOGO = img; }

// ---------- texts on screen (for readcheck) ----------
const TX = [];
function tx(id, text, cam, x, y, w, h) {
  const a = E.w2s(cam, x, y - h), b = E.w2s(cam, x + w, y + h * .3);
  TX.push({ id, text, x0: Math.min(a[0], b[0]), y0: Math.min(a[1], b[1]), x1: Math.max(a[0], b[0]), y1: Math.max(a[1], b[1]) });
}
export function texts(g, t) { TX.length = 0; renderFilm(g, t, { measure: true }); return TX.slice(); }

// ---------- the film ----------
export function renderFilm(g, t, opt = {}) {
  const cam = camAt(t);
  E.drawPaper(g, cam, { dots: .55 });
  E.applyCam(g, cam);
  const pz = cam.zoom;

  // 1. the question (chart headline, handwritten), fades as the chart takes over, returns as the end title's line
  const qA = 1 - seg(t, T(41.5), T(42.5));
  if (qA > 0) { g.save(); g.globalAlpha = qA; const q = 'Битта шамчада нима бор?'; hand(g, q, -850, -330, t, K.question, { size: 64, color: P.ink, zoom: pz, weight: 600 }); g.restore(); if (t > K.question[0] && qA > .99) tx('q', q, cam, -850, -330, 600, 64); }

  // 2. axis + bars (fade out as they become cells)
  const mo = seg(t, K.morph[0], K.morph[1]);
  const chartA = 1 - seg(t, K.morph[0] + .4, K.morph[1] - .6);
  if (t > K.axis[0] && chartA > 0) {
    g.save(); g.globalAlpha = chartA;
    E.pencilStroke(g, [[BAR.x0, BAR.axisY], [BAR.x0 + 680, BAR.axisY]], { color: P.ink, width: 1.8, progress: seg(t, ...K.axis), seed: 21, passes: 1 });
    E.pencilStroke(g, [[BAR.x0, BAR.y0 - 40], [BAR.x0, BAR.axisY]], { color: P.ink, width: 1.6, progress: seg(t, ...K.axis), seed: 22, passes: 1 });
    [0, 25, 50].forEach((v, i) => { const x = BAR.x0 + v * BAR.pxmg, k = seg(t, K.axis[0] + i * .2, K.axis[0] + i * .2 + .3); if (k > 0) { g.globalAlpha = chartA * k; E.inkLine(g, [[x, BAR.axisY], [x, BAR.axisY + 10]], { color: P.ink, width: 1.4 }); E.setType(g, String(v), x, BAR.axisY + 36, { size: 22, align: 'center', color: P.inkSoft }); } });
    g.globalAlpha = chartA;
    if (t > K.unit[0]) { E.setType(g, 'мг', BAR.x0 + 640, BAR.axisY + 36, { size: 24, color: P.ink, progress: seg(t, ...K.unit) * 1.2 }); if (chartA > .99) tx('unit', 'мг', cam, BAR.x0 + 640, BAR.axisY + 36, 40, 24); }
    g.restore();
  }
  // bars: dot → bar; during the morph each bar flies into its cells in the suppository
  DATA.forEach((d, i) => {
    const b = K.bar[i]; if (t < K.dots[i]) return;
    const w = d.mg * BAR.pxmg, y = rowY(i);
    const fly = clamp((t - (K.dots[i] + 0)) / 1);
    // before the bar lands, the component is a dot inside the suppository; it travels to the bar origin
    const dx0 = SUP.cx - 150 + i * 52, dy0 = SUP.cy;
    if (t < b) {
      const u = eio(seg(t, b - .9, b));
      const x = lerp(dx0, BAR.x0, u), yy = lerp(dy0, y + BAR.h / 2, u);
      E.dataDot(g, x, yy, 9, fillOf(d.mg), { fresh: fresh(t, K.dots[i]) });
      return;
    }
    const grow = eo(seg(t, b, b + K.barDur));
    const u = eio(clamp((t - K.morph[0] - i * .28) / 1.6));            // staggered morph
    const [ca, cb] = CELLS[i], r0 = cellRect(ca), r1 = cellRect(cb);
    const x0 = lerp(BAR.x0, r0.x0, u), x1 = lerp(BAR.x0 + w * grow, r1.x1, u), y0 = lerp(y, r0.y0, u), y1 = lerp(y + BAR.h, r0.y1, u);
    if (u < 1) {
      E.inkShape(g, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], { fill: fillOf(d.mg), hatch: .35 * (1 - u), progress: 1, seed: 30 + i, width: 1.3 });
      if (u > 0) for (let j = ca + 1; j <= cb; j++) { const rj = cellRect(j), xs = lerp(x0 + (x1 - x0) * (j - ca) / (cb - ca + 1), rj.x0, 0); g.globalAlpha = u; E.inkLine(g, [[xs, y0], [xs, y1]], { color: P.paper, width: 4 * u }); g.globalAlpha = 1; }
      // value label + handwritten name
      const la = 1 - seg(t, K.morph[0] + i * .28, K.morph[0] + i * .28 + .5);
      if (la > 0) {
        g.save(); g.globalAlpha = la;
        E.setType(g, `${d.mg} мг`, BAR.x0 + w * grow + 16, y + BAR.h * .72, { size: 28, color: P.ink, progress: seg(t, b + .2, b + .6) });
        hand(g, d.name, BAR.x0 - 30, y + BAR.h * .8, t, [b + K.barDur + .05, b + K.barDur + .75], { size: 42, color: P.blue, align: 'right', zoom: pz });
        g.restore();
        if (la > .99 && t > b + K.barDur + .75) { const mw = E.measureHand(g, d.name, 42); tx('n' + i, d.name, cam, BAR.x0 - 30 - mw, y + BAR.h * .78, mw, 34); tx('v' + i, `${d.mg} мг`, cam, BAR.x0 + w + 16, y + BAR.h * .72, 90, 24); }
      }
    }
  });

  // 3. the suppository (slot 0) and, after the scale switch, its 11 copies; then the fold into the box
  const foldU = eio(seg(t, ...K.fold));
  for (let i = 0; i < BOXN; i++) {
    const c = i === 0 ? K.outline[0] : K.copies[i - 1];
    if (t < c) continue;
    const [gx, gy] = slot(i), [px, py] = packSlot(i), s = lerp(1, PACK.s, foldU);
    const x = lerp(gx, px, foldU), y = lerp(gy, py, foldU);
    if (i === 0) drawSupp(g, t, x, y, s, { outline: seg(t, ...K.outline), cells: 0, seed: 5, done: t < K.morph[0] ? 0 : DATA.map((_, j) => (t - K.morph[0] - j * .28) / 1.6 >= 1) });
    else drawSupp(g, t, x, y, s, { outline: 1, cells: 1, seed: 5 + i, landed: t - c });
  }

  // 4. notes pinned in data space (blue: human notes)
  const n1 = 1 - seg(t, T(42), T(42.75));
  if (n1 > 0 && t > K.note200[0]) {
    g.save(); g.globalAlpha = n1;
    E.leader(g, [-310, -78], [-395, -48], { color: P.blue, progress: seg(t, K.note200[0] - .3, K.note200[0]) });
    hand(g, 'жами 200 мг', -300, -92, t, K.note200, { size: 44, color: P.blue, zoom: pz, weight: 600 });
    hand(g, '= 8 × 25 мг', -300, -40, t, K.note8, { size: 34, color: P.blue, zoom: pz });
    g.restore();
    if (n1 > .99) { if (t > K.note200[1]) tx('n200', 'жами 200 мг', cam, -300, -92, 230, 44); if (t > K.note8[1]) tx('n8', '= 8 × 25 мг', cam, -300, -40, 180, 34); }
  }
  const n2 = 1 - seg(t, K.fold[0], K.fold[0] + .6);
  if (n2 > 0 && t > K.note12[0]) {
    g.save(); g.globalAlpha = n2;
    hand(g, '12 × 200 мг = 2,4 г', -800, 480, t, K.note12, { size: 110, color: P.blue, zoom: pz, weight: 600 });
    hand(g, 'табиий ҳимояга кўмак', -800, 610, t, K.noteSeason, { size: 78, color: P.blue, zoom: pz });
    g.restore();
    if (n2 > .99) { if (t > K.note12[1]) tx('n12', '12 × 200 мг = 2,4 г', cam, -800, 480, 860, 110); if (t > K.noteSeason[1]) tx('ns', 'табиий ҳимояга кўмак', cam, -800, 610, 700, 78); }
  }

  // 5. the box, title, logo, warning, site
  if (t > K.box[0]) {
    E.pencilStroke(g, boxPts(), { color: P.ink, width: 2.4, progress: seg(t, ...K.box), seed: 61, passes: 2 });
    const lid = seg(t, K.box[1] - .4, K.box[1] + .3);
    if (lid > 0) E.pencilStroke(g, [[BOXR.x0, BOXR.y0], [BOXR.x0 + 60, BOXR.y0 - 50], [BOXR.x1 + 60, BOXR.y0 - 50], [BOXR.x1, BOXR.y0]], { color: P.inkSoft, width: 1.6, progress: lid, seed: 62, passes: 1 });
  }
  if (t > K.title[0]) {
    const k = seg(t, ...K.title);
    E.setType(g, 'Aktiveron', BOXR.x0, -150, { size: 150, font: 'PT Serif', weight: 700, color: '#1C3F8C', progress: k, rise: 18 });
    E.setType(g, 'болалар учун · 12 та ректал суппозиторий', BOXR.x0 + 6, -98, { size: 34, font: 'PT Serif', color: P.ink, progress: seg(t, K.title[0] + .4, K.title[1] + .4) });
    if (k >= 1) { tx('title', 'Aktiveron', cam, BOXR.x0, -150, 720, 150); tx('sub', 'болалар учун · 12 та ректал суппозиторий', cam, BOXR.x0, -98, 760, 34); }
  }
  if (LOGO && t > K.logo[0]) {
    const k = ss(seg(t, ...K.logo)), w = 420, h = w * LOGO.height / LOGO.width;
    g.save(); g.globalAlpha = k; g.globalCompositeOperation = 'multiply'; g.drawImage(LOGO, BOXR.x1 - w + 40, -330 + (1 - k) * 12, w, h); g.restore();
  }
  if (t > K.warn[0]) {
    const w1 = 'Биологик фаол қўшимча. Дори воситаси эмас.';
    hand(g, w1, BOXR.x0 + 20, 340, t, K.warn, { size: 50, color: P.red, zoom: pz, weight: 600 });
    if (t > K.warn[1]) tx('warn', w1, cam, BOXR.x0 + 20, 340, 900, 50);
  }
  if (t > K.site[0]) { E.setType(g, 'aksonmegavit.uz', BOXR.x1, 345, { size: 40, align: 'right', color: P.ink, weight: 500, progress: seg(t, ...K.site) * 1.1 }); if (t > K.site[1]) tx('site', 'aksonmegavit.uz', cam, BOXR.x1 - 360, 345, 360, 40); }

  if (opt.measure) return;
  // 6. the pencil (screen space)
  const pc = pencilAt(t);
  if (pc.alpha > 0) {
    const flip = seg(t, ...K.flip);
    E.drawPencil(g, { tip: E.w2s(cam, ...pc.w), s: clamp(pz * .5, .38, .72), lift: pc.lift, flip, ang: .62 + .15 * Math.sin(flip * Math.PI) });
  }
  // 7. caption (figure caption)
  if (!opt.nosub) CAPS.forEach((c, ci) => { const nx = CAPS[ci + 1]; if (!(t >= c.t0 && t <= c.t1 + .3) || (nx && t >= nx.t0)) return;
    const kick = 'Aktiveron · 1 шамча ичида';
    E.caption(g, c.words, t, { t0: c.t0, t1: c.t1, x: 150, y: 1000, size: 40, maxW: 1500, kicker: kick });
  });
}

// ---------- events for score and foley ----------
export function buildEvents() {
  const ev = [];
  ev.push({ t: K.enter, type: 'enter' });
  ev.push({ t: K.question[0], type: 'write', d: K.question[1] - K.question[0] });
  ev.push({ t: K.outline[0], type: 'outline', d: K.outline[1] - K.outline[0] });
  K.dots.forEach((d, i) => ev.push({ t: d, type: 'mark', v: DATA[i].mg, idx: i, kind: 'dot' }));
  ev.push({ t: K.axis[0], type: 'ruler', d: K.axis[1] - K.axis[0] });
  K.bar.forEach((b, i) => { ev.push({ t: b, type: 'mark', v: DATA[i].mg, idx: i, kind: 'bar' }); ev.push({ t: b + .02, type: 'ruler', d: K.barDur * .9 }); ev.push({ t: b + K.barDur + .05, type: 'write', d: .7 }); });
  for (let i = 0; i < 6; i++) ev.push({ t: K.morph[0] + i * .28, type: 'morph', idx: i, v: DATA[i].mg });
  ev.push({ t: K.note200[0], type: 'write', d: K.note200[1] - K.note200[0] });
  ev.push({ t: K.note8[0], type: 'write', d: K.note8[1] - K.note8[0] });
  for (let i = 0; i < 3; i++) ev.push({ t: K.ratchet[0] + i * B / 3, type: 'ratchet', i });
  K.copies.forEach((c, i) => ev.push({ t: c, type: 'mark', v: 200, idx: i + 1, kind: 'copy' }));
  ev.push({ t: K.note12[0], type: 'write', d: K.note12[1] - K.note12[0] });
  ev.push({ t: K.noteSeason[0], type: 'write', d: K.noteSeason[1] - K.noteSeason[0] });
  ev.push({ t: K.fold[0], type: 'fold', d: K.fold[1] - K.fold[0] });
  ev.push({ t: K.box[0], type: 'ruler', d: K.box[1] - K.box[0] });
  ev.push({ t: K.title[0], type: 'title' });
  ev.push({ t: K.flip[0], type: 'flip' }); ev.push({ t: K.flip[1], type: 'flipland' });
  ev.push({ t: K.warn[0], type: 'write', d: K.warn[1] - K.warn[0] });
  ev.push({ t: K.site[0], type: 'type', d: K.site[1] - K.site[0] });
  ev.push({ t: K.hush[0], type: 'hush', d: K.hush[1] - K.hush[0] });
  ev.push({ t: K.hush2[0], type: 'hush2', d: K.hush2[1] - K.hush2[0] });
  ev.push({ t: K.fin, type: 'end' });
  return ev.sort((a, b) => a.t - b.t);
}
