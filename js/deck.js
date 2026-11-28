// Deck controller: steps through slides, moves the camera over the Pune board, reveals slide text,
// loads prototypes into frames, and keeps the board looping between clicks.
import { Iso, clamp, lerp, eio, TAU } from './engine.js';
import { drawBoard, drawOverlays, HUE, P, CITY } from './world.js';

const W = 1920, H = 1080;
const stage = document.getElementById('stage');
const cv = document.getElementById('world'); cv.width = W; cv.height = H;
const g = cv.getContext('2d');
const iso = new Iso(g, W, H);

// ---------- camera presets ----------
const CAM = {
  // waste city (56 × 44)
  W_WIDE: { x: 28, y: 22, k: 14.5, dx: 0, dy: 40 },
  W_MAP: { x: 28, y: 22, k: 13.2, dx: -150, dy: 40 },
  W_FEEDER: { x: 37, y: 11, k: 30, dx: 420, dy: 160 },
  W_GATE: { x: 28, y: 14, k: 34, dx: 380, dy: 160 },
  W_LANE: { x: 31, y: 26, k: 28, dx: 380, dy: 100 },
  W_SOC: { x: 15, y: 10, k: 22, dx: 380, dy: 230 },
  W_WARD: { x: 47, y: 10, k: 28, dx: 380, dy: 150 },
  W_HOUSES: { x: 22, y: 30, k: 22, dx: 380, dy: 130 },
  W_PROC: { x: 45, y: 33, k: 22, dx: 380, dy: 120 },
  W_LOW: { x: 28, y: 22, k: 10, dx: 0, dy: 330 },
  // traffic city (60 × 48)
  T_WIDE: { x: 30, y: 24, k: 13.4, dx: 0, dy: 40 },
  T_MAP: { x: 30, y: 24, k: 12.4, dx: -160, dy: 50 },
  T_JUNC: { x: 15, y: 23, k: 30, dx: 400, dy: 160 },
  T_JUNC_L: { x: 15, y: 23, k: 26, dx: -420, dy: 200 },
  T_ZONES: { x: 30, y: 25, k: 18, dx: -330, dy: 150 },
  T_STOP: { x: 24, y: 21, k: 40, dx: 400, dy: 160 },
  T_POLICE: { x: 9, y: 12, k: 22, dx: 380, dy: 200 },
  T_DATA: { x: 28, y: 8, k: 22, dx: 380, dy: 200 },
  T_MONEY: { x: 50, y: 12, k: 19, dx: 380, dy: 280 },
  T_PMC: { x: 22, y: 33, k: 17, dx: 380, dy: 110 },
  T_HOME: { x: 8, y: 30, k: 26, dx: 380, dy: 160 },
  T_FRAME: { x: 22, y: 26, k: 14, dx: -640, dy: 300 },
  T_LOW: { x: 30, y: 24, k: 9.5, dx: 0, dy: 330 },
  WIDE: { x: 22, y: 22, k: 18.5, dx: 0, dy: 70 },
  BYE: { x: 19.5, y: 29.5, k: 46, dx: 0, dy: 60 },
  WIDE_R: { x: 22, y: 22, k: 15.5, dx: 330, dy: 80 },      // board right, text left
  WIDE_L: { x: 22, y: 22, k: 14, dx: -420, dy: 90 },      // board left, panel right
  SIDE_R: { x: 22, y: 22, k: 14, dx: 410, dy: 90 },       // board right, panel left
  LOW: { x: 22, y: 22, k: 11.5, dx: 0, dy: 300 },          // board low and small, under text
  JUNCTION: { x: 12, y: 29, k: 23, dx: -470, dy: 250 },
  JUNCTION_R: { x: 13, y: 29, k: 36, dx: 400, dy: 140 },
  SOCIETY: { x: 33, y: 18, k: 30, dx: 420, dy: 160 },
  SOCIETY_L: { x: 33, y: 18, k: 28, dx: -440, dy: 180 },
  SCOOTER: { x: 12.8, y: 31.2, k: 95, dx: 0, dy: 60 },
  PLATES: { x: 25, y: 38, k: 16, dx: -450, dy: 190 },
  ZONES: { x: 16, y: 28, k: 23, dx: -380, dy: 170 },
  ROUTE: { x: 20, y: 20, k: 14, dx: -200, dy: 10 },
  FRAME_R: { x: 18, y: 28, k: 17, dx: -620, dy: 260 },    // board bottom-left, big frame right
  FRAME_L: { x: 30, y: 20, k: 17, dx: 620, dy: 260 },
  WASTE_SITE: { x: 26.5, y: 13.5, k: 40, dx: 470, dy: 170 },    // society + feeder point, panel left
  WASTE_ROUTE: { x: 32, y: 15, k: 21, dx: -250, dy: -10 },  // society + feeder point, panel right, strip below
  FLOWS_MOB: { x: 14, y: 18, k: 21, dx: -40, dy: 110 },
  FLOWS_WASTE: { x: 27, y: 19, k: 18.5, dx: -60, dy: 170 },
};
const DEFAULT_A = { traffic: 1, shalini: 1, officer: 1, potholes: 0, jam: 0, bags: 0, signalDark: 0, plates: 0, zones: 0, people: 0, flows: 0, geo: 0, warn: 0, iso: 0, cartTag: 0, ring: 1, veil: 0, zoneTint: 0, returned: 0, binFixed: 0, repair: 0 };

// ---------- slide configs (steps inherit from the step before) ----------
const PEOPLE = [
  { at: [6, 26.6], c: '#9A8F86' }, { at: [20, 33.2], c: '#9A8F86' }, { at: [8.6, 26.4], c: HUE.citizen }, { at: [4, 33.4], c: '#9A8F86' },
  { at: [35.5, 28], c: '#8C7A6B' }, { at: [29, 25.8], c: '#9A8F86' }, { at: [41, 28.4], c: '#9A8F86' }, { at: [38.6, 28], c: HUE.citizen }, { at: [26.5, 33.5], c: '#8C7A6B' }, { at: [42, 41.5], c: '#9A8F86' },
];
const WARN_AT = [[17, 4.5], [15.8, 33.4], [5, 17], [37, 13], [31.2, 16], [33.3, 24.4], [38.6, 36.4], [20, 23]];
const S = (cam, more = {}) => ({ cam, ...more });
const WC = 'waste', TC = 'traffic', NONE = { city: 'none' };
const C = (x, y, k, dx, dy) => ({ x, y, k, dx, dy });
const WM = [[31.6, 41.5], [31.6, 31.7], [31.6, 15.6], [26.2, 17.4], [40, 8.5], [29.2, 26.8], [52.5, 6]];
const wmarks = n => WM.slice(0, n + 1).map((m, i) => [m[0], m[1], i + 1, i === n]);
const TM = [[18, 23.6], [12.6, 20.4], [6, 33], [25.2, 21.4], [5.5, 15], [26, 6.5], [53, 17.5], [34, 24.1]];
const tmarks = n => TM.slice(0, n + 1).map((m, i) => [m[0], m[1], i + 1, i === n]);
const WS = { city: WC, desat: .45, keep: ['waste', 'feeder', 'society', 'data', 'publicbin', 'civic'], a: { cartTag: 1 } };
const TS = { city: TC, desat: .45, keep: ['shalini', 'junction', 'camera', 'police', 'evidence', 'data', 'rto', 'insurer', 'fuel', 'pmc', 'homes'] };
const CONFIG = {
  p01: [S('WIDE_R', { a: { shalini: 0 } })],
  p02: [S('SIDE_R', { desat: .3 }), S('SIDE_R', { pins: [{ k: 'tr', at: [12, 30, .5], title: 'TRAFFIC', dir: 1, up: 240, len: 30 }, { k: 'wa', at: [34, 20, 9], title: 'WASTE', dir: -1, up: 140, len: 30 }] })],
  p03: [S('WIDE_L', { a: { veil: .15 } }), S('WIDE_L', { a: { potholes: 1 } }), S('WIDE_L', { a: { jam: 1 } }), S('WIDE_L', { a: { bags: 1 } }), S('WIDE_L', { a: { signalDark: 1 } }), S('WIDE_L')],
  p04: [S('WIDE', NONE), S('WIDE', NONE)],
  p05: [S('WIDE', NONE), S('WIDE', NONE), S('WIDE', NONE)],
  p06: [S('WIDE', NONE), S('WIDE', NONE)],
  p07: [S('WIDE', NONE), S('WIDE', NONE)],
  // ---------- waste ----------
  p08: [S(C(38.5, 10, 30, 470, 170), { city: WC, desat: .7, keep: ['feeder'], mixedWaste: 1 }), S(C(38.5, 10, 30, 470, 170)), S(C(38.5, 10, 30, 470, 170)), S(C(38.5, 10, 30, 470, 170))],
  p09: [0, 1, 2, 99].map(n => S(C(28, 22, 13.4, -170, 50), { city: WC, desat: 1, a: { flows: 1, traffic: .4 }, flowSet: 'waste', flowStep: n })),
  p10: [
    S(C(31.6, 37, 23, 440, 140), { ...WS, cartU: .02, marks: wmarks(0), bubbles: [[31.6, 42, 2.4, 'GPS tag on']] }),
    S(C(30, 25, 20, 440, 150), { ...WS, cartU: .3, a: { cartTag: 1, zones: 1 }, marks: wmarks(1), bubbles: [[31.6, 31.7, 2.6, 'Zone entered: alert sent to housekeeping'], [28.6, 13.8, 2.6, 'Picker in ~10 min', '#E8F7EE', .9]] }),
    S(C(29, 15, 27, 440, 170), { ...WS, cartU: .735, handover: true, a: { cartTag: 1, zones: 0 }, marks: wmarks(2), bubbles: [[31.6, 15.6, 2.8, '✓ sorted   ↩ returned   ✕ not given']] }),
    S(C(25, 14, 24, 440, 210), { ...WS, cartU: .735, a: { cartTag: 1, returned: 1 }, marks: wmarks(3), bubbles: [[26, 17.2, 2.4, 'To flat 1104: food in the dry bag'], [17, 8, 13, 'Group: one bag back from floor 11', '#E8F7EE', .9]] }),
    S(C(38.5, 10, 25, 440, 190), { ...WS, cartU: 1, a: { cartTag: 1, returned: 1 }, marks: wmarks(4), bubbles: [[40, 6, 2.6, 'Wet and dry kept separate']] }),
    S(C(28, 28, 24, 440, 150), { ...WS, cartU: 1, a: { cartTag: 1, returned: 1, binFixed: 1 }, marks: wmarks(5), bubbles: [[29, 26.5, 2.4, 'Ticket #4821 closed: "Is it fixed?"']] }),
    S(C(48, 9, 22, 440, 200), { ...WS, cartU: 1, marks: wmarks(6), bubbles: [[52.5, 6, 9, 'Society 92% · PMC on time 94%'], [48.6, 13.2, 4.4, 'Credit −₹101 on the bill', '#F3ECFB', .9]] }),
  ],
  p11: [S('WIDE', NONE)],
  p12: [S('WIDE', NONE), S('WIDE', { city: 'none', a: { iso: 1 }, isotype: { bg: [66, 454, 620, 554], n: 280, cols: 20, gap: 27, x: 112, y: 590, kind: 'coin' } })],
  p13: [S('WIDE', NONE), S('WIDE', NONE), S('WIDE', NONE)],
  p14: [S('WIDE', NONE), S('WIDE', NONE)],
  p15: [S('WIDE', NONE)],
  p16: [S('WIDE', NONE)],
  // ---------- traffic ----------
  p17: [S(C(15.5, 23.5, 30, -430, 180), { city: TC, desat: .65, keep: ['shalini', 'junction', 'police', 'camera'], redLight: true, ringOn: true, ringTag: 'SHALINI · OUR PERSONA' }), S(C(15.5, 23.5, 30, -430, 180)), S(C(15.5, 23.5, 30, -430, 180)), S(C(15.5, 23.5, 30, -430, 180))],
  p18: [0, 1, 2, 3, 99].map(n => S(C(30, 24, 12.6, -170, 50), { city: TC, desat: 1, a: { flows: 1, traffic: .4, shalini: 0 }, flowSet: 'mobility', flowStep: n })),
  p19: [
    S(C(15, 24, 24, 440, 170), { ...TS, redLight: true, marks: tmarks(0), bubbles: [[19.6, 21.4, 5.8, 'Red light · 8:05 am']] }),
    S(C(14, 22, 25, 440, 170), { ...TS, redLight: true, flash: true, marks: tmarks(1), bubbles: [[12.6, 20.4, 5.6, 'Plate MH12 AB 4821 read']] }),
    S(C(8, 31, 23, 440, 180), { ...TS, marks: tmarks(2), bubbles: [[6, 33, 4.6, 'Prakash: "The driver was Shalini"']] }),
    S(C(24.5, 21.5, 30, 440, 170), { ...TS, stopScene: true, marks: tmarks(3), bubbles: [[25.2, 21.4, 3.2, '● REC · camera Z3-07']] }),
    S(C(7, 12, 21, 440, 220), { ...TS, marks: tmarks(4), bubbles: [[5.5, 15, 4.6, 'Uploaded · logged · kept 180 days'], [6.5, 6, 10, 'AI flag → supervisor reviews', '#EEF0FA', .9]] }),
    S(C(30, 8, 20, 440, 230), { ...TS, marks: tmarks(5), bubbles: [[26, 6.5, 7.6, 'Driving Score 645 → 585'], [35.5, 6.5, 8.8, 'Renewal: standard test', '#E6F4F2', .9]] }),
    S(C(52, 12, 17, 440, 290), { ...TS, marks: tmarks(6), bubbles: [[51.5, 5.5, 18.6, 'Zone only: Yellow'], [53, 17.5, 4, '₹1/L back · Gold', '#F3ECFB', .9]] }),
    S(C(28, 26, 22, 440, 150), { ...TS, a: { repair: 1 }, marks: tmarks(7), bubbles: [[34, 24.1, 2, 'Pothole fixed in 41 h'], [11.4, 28.6, 4.2, 'Junction score updated', '#E6F4F2', .9]] }),
  ],
  p20: [S(C(30, 25, 14, -420, 210), { city: TC, desat: .5, keep: ['police'], a: { zones: 1, zoneTint: 1, geo: 1, shalini: 0 }, officerWalk: true }), S('WIDE', NONE)],
  p21: [S('WIDE', NONE), S('WIDE', NONE)],
  p22: [S('WIDE', NONE)],
  p23: [S('WIDE', NONE), S('WIDE', NONE)],
  p24: [S('WIDE', NONE), S('WIDE', NONE), S('WIDE', NONE)],
  p25: [S('WIDE', NONE)],
  p26: [S('WIDE', NONE)],
  p27: [S('WIDE', NONE)],
  p28: [S('WIDE', { desat: 0, a: { cartTag: 1 } }), S('BYE', { desat: 0, a: { cartTag: 0, shalini: 0, officer: 0 }, bye: true })],
};
function gapPins(withInset) {
  const T = ['GAP 1', 'GAP 2', 'GAP 3', 'GAP 4', 'GAP 5'];
  const D = [[-1, 90], [-1, 150], [1, 150], [1, 90], [1, 60]];
  return P.plates.map((p, i) => ({ k: 'g' + i, at: [p[0], p[1], .2], title: T[i], dir: D[i][0], up: D[i][1], len: 30, ts: 18 }));
}

// ---------- state ----------
const slides = [...document.querySelectorAll('.slide')];
let si = 0, st = 0;
const cur = { cam: { ...CAM.WIDE }, a: { ...DEFAULT_A }, desat: 0 };
let from = null, camT0 = 0, CAMDUR = 1.5;
let state = null;          // computed target state for this step
let routeT = {}; let flowT = 0; let stepT = 0; let byeT = 0; const SHOT = location.search.includes('shot');           // route id → start time
let pinT = {};             // pin key → appear time
let now = 0;

function compute(slide, step) {
  const steps = CONFIG[slide.id] || [S('WIDE')];
  let s = { cam: 'WIDE', a: {}, desat: 0, keep: [], pins: [], routes: [], filled: 0 };
  for (let i = 0; i <= Math.min(step, steps.length - 1); i++) { const o = steps[i]; s = { ...s, ...o, a: { ...s.a, ...(o.a || {}) } }; if (!o.pins && i > 0) s.pins = s.pins; }
  s.a = { ...DEFAULT_A, ...s.a };
  return s;
}
function stepsOf(slide) {
  const n1 = (CONFIG[slide.id] || [1]).length;
  let n2 = 0; slide.querySelectorAll('[data-s],[data-only]').forEach(e => { n2 = Math.max(n2, +(e.dataset.s ?? e.dataset.only) + 1); });
  return Math.max(n1, n2, 1);
}
function go(i, j, instant = false) {
  i = clamp(i, 0, slides.length - 1);
  const changedSlide = i !== si;
  si = i; st = clamp(j, 0, stepsOf(slides[si]) - 1);
  slides.forEach((s, k) => s.classList.toggle('active', k === si));
  const sl = slides[si];
  sl.querySelectorAll('[data-s]').forEach(e => e.classList.toggle('on', st >= +e.dataset.s));
  sl.querySelectorAll('[data-only]').forEach(e => e.classList.toggle('on', st === +e.dataset.only));
  sl.querySelectorAll('[data-upto]').forEach(e => e.classList.toggle('on', st <= +e.dataset.upto));
  // lazy-load frames on this slide and the next
  [sl, slides[si + 1]].forEach(s => s && s.querySelectorAll('iframe[data-src]').forEach(f => { if (!f.src) f.src = f.dataset.src; }));
  slides.forEach((s, k) => { if (k !== si) s.querySelectorAll('video').forEach(v => v.pause()); });
  const prev = state; state = compute(sl, st); stepT = now;
  if (prev && (prev.city || 'pune') !== (state.city || 'pune') && !instant) { cur.cam = { ...(CAM[state.cam] || state.cam) }; from = { ...cur.cam }; cv.classList.remove('fadein'); void cv.offsetWidth; cv.classList.add('fadein'); }
  // camera
  from = { ...cur.cam }; camT0 = now; CAMDUR = instant ? 0.001 : (changedSlide ? 1.7 : 1.2);
  // routes: keep start times of routes that continue
  const nr = {}; for (const r of state.routes) nr[r.id] = (prev && prev.routes.some(q => q.id === r.id) && routeT[r.id] != null && !changedSlide) ? routeT[r.id] : (r.done ? -99 : now + .4); routeT = nr;
  if (changedSlide || (prev && prev.flowStep !== state.flowStep)) flowT = now + .3;
  if (state.bye && !(prev && prev.bye && !changedSlide)) byeT = now + .8;
  const np = {}; for (const p of state.pins) np[p.k] = (pinT[p.k] != null && !changedSlide) ? pinT[p.k] : now + .5 + Object.keys(np).length * .15; pinT = np;
  if (instant) { cur.cam = { ...(CAM[state.cam] || state.cam) }; cur.a = { ...state.a }; cur.desat = state.desat; }
  document.getElementById('hud').textContent = `${si + 1} / ${slides.length}`;
  document.getElementById('prog').style.width = `${((si + (st + 1) / stepsOf(sl)) / slides.length) * 100}%`;
  document.getElementById('notes').innerHTML = (sl.querySelector('.notes')?.innerHTML || '');
  history.replaceState(null, '', `#${si + 1}.${st + 1}`);
  document.body.classList.toggle('onboard', state.city !== 'none');
  clearTimeout(go.auto);
  if (sl.dataset.auto && st < stepsOf(sl) - 1 && !SHOT) go.auto = setTimeout(() => go(si, st + 1), +sl.dataset.auto);
  sfx.step();
}
const next = () => { if (st < stepsOf(slides[si]) - 1) go(si, st + 1); else if (si < slides.length - 1) go(si + 1, 0); };
const prev = () => { if (st > 0) go(si, st - 1); else if (si > 0) go(si - 1, stepsOf(slides[si - 1]) - 1); };

// ---------- render loop ----------
let last = performance.now();
function lerpCam(a, b, t) { const k = Math.exp(lerp(Math.log(a.k), Math.log(b.k), t)); return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), k, dx: lerp(a.dx, b.dx, t), dy: lerp(a.dy, b.dy, t) }; }
function frame(ms) {
  const dt = Math.min(.05, (ms - last) / 1000); last = ms;
  update(dt); render(now);
  requestAnimationFrame(frame);
}
// test hook: advance the clock without waiting for the browser
window.__deck = { go: (i, j) => { document.body.classList.add('notrans'); go(i, j); }, tick(sec) { for (let s = 0; s < sec; s += 1 / 30) update(1 / 30); render(now); } };
addEventListener('hashchange', () => { const h = location.hash.match(/^#(\d+)\.?(\d+)?/); if (h) go(+h[1] - 1, h[2] ? +h[2] - 1 : 0); });
function update(dt) {
  now += dt;
  if (state) {
    const target = CAM[state.cam] || state.cam;
    cur.cam = lerpCam(from || target, target, eio((now - camT0) / CAMDUR));
    const f = 1 - Math.exp(-dt * 3.2);
    for (const k in state.a) cur.a[k] = lerp(cur.a[k] ?? 0, state.a[k], f);
    cur.desat = lerp(cur.desat, state.desat || 0, f);
  }
}
function background() {
  g.fillStyle = '#F8F4EC'; g.fillRect(0, 0, W, H);
  // faint isometric dot lattice on the ground plane under the board
  const k = iso.cam.k, step = 4; g.fillStyle = 'rgba(35,26,44,.06)';
  const c0 = iso.unP(0, 0, -6), c1 = iso.unP(W, H, -6), c2 = iso.unP(W, 0, -6), c3 = iso.unP(0, H, -6);
  const xs = [c0[0], c1[0], c2[0], c3[0]], ys = [c0[1], c1[1], c2[1], c3[1]];
  const x0 = Math.floor(Math.min(...xs) / step) * step, x1 = Math.max(...xs), y0 = Math.floor(Math.min(...ys) / step) * step, y1 = Math.max(...ys);
  if ((x1 - x0) / step * (y1 - y0) / step < 9000) for (let x = x0; x <= x1; x += step) for (let y = y0; y <= y1; y += step) { const [sx, sy] = iso.P(x, y, -6); if (sx > -5 && sx < W + 5 && sy > -5 && sy < H + 5) g.fillRect(sx - 1.3, sy - 1.3, 2.6, 2.6); }
  if (state?.city === 'none') return;
  // soft board shadow
  g.save(); g.filter = `blur(${Math.round(k * 1.6)}px)`; g.fillStyle = 'rgba(60,40,30,.16)'; g.beginPath(); (() => { const C = CITY[state?.city]; const bw = C ? C.W : 44, bd = C ? C.D : 44; return [[0, 0], [bw, 0], [bw, bd], [0, bd]]; })().forEach((p, i) => { const s = iso.P(p[0] + 1.5, p[1] + 1.5, -7); i ? g.lineTo(...s) : g.moveTo(...s); }); g.closePath(); g.fill(); g.restore();
}
function render(t) {
  const c = cur.cam;
  g.setTransform(1, 0, 0, 1, 0, 0);
  iso.cam = { x: c.x - (c.dx / (2 * 0.866 * c.k)) - (c.dy / c.k), y: c.y + (c.dx / (2 * 0.866 * c.k)) - (c.dy / c.k), z: 0, k: c.k };
  background();
  if (!state) return;
  const S = { ...state, a: cur.a, desat: cur.desat, keep: new Set(state.keep || []), _stepT: stepT };
  // Shalini fixed or moving
  if (state.shaliniU == null) S.shaliniU = undefined;
  if (state.officerWalk) { const u = .5 - .5 * Math.cos(t * .35); S.officerAt = [lerp(16.5, 26, u), 27.2]; }
  drawBoard(iso, t, S);
  if (cur.a.veil > .01) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = `rgba(248,244,236,${cur.a.veil * .82})`; g.fillRect(0, 0, W, H); g.restore(); }
  S.routes = (state.routes || []).map(r => ({ ...r, u: (r.done || SHOT) ? 1 : clamp((t - (routeT[r.id] ?? t)) / 12), done: r.done, token: false }));
  S.flowK = clamp((t - flowT) / 1.6); S.byeK = SHOT ? 1 : clamp((t - byeT) / 2.2);
  S.pins = (state.pins || []).map(p => ({ ...p, t0: pinT[p.k] ?? t }));
  drawOverlays(iso, t, S, t);
}

// ---------- sound: off by default, M toggles ----------
const sfx = (() => {
  let ac = null, on = false; const notes = [523.25, 587.33, 659.25, 783.99, 880]; let n = 0;
  return {
    toggle() { on = !on; if (on && !ac) ac = new AudioContext(); flash(on ? 'Sound on' : 'Sound off'); },
    step() { if (!on || !ac) return; const o = ac.createOscillator(), v = ac.createGain(); o.type = 'sine'; o.frequency.value = notes[n++ % notes.length]; v.gain.setValueAtTime(.0001, ac.currentTime); v.gain.exponentialRampToValueAtTime(.12, ac.currentTime + .01); v.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + .9); o.connect(v).connect(ac.destination); o.start(); o.stop(ac.currentTime + 1); },
  };
})();
function flash(msg) { const h = document.getElementById('help'); h.textContent = msg; h.style.opacity = 1; clearTimeout(flash.t); flash.t = setTimeout(() => { h.textContent = ''; }, 1400); }

// ---------- input ----------
addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('input,textarea')) return;
  const k = e.key;
  if (['ArrowRight', 'PageDown', ' ', 'Enter', 'ArrowDown'].includes(k)) { e.preventDefault(); next(); }
  else if (['ArrowLeft', 'PageUp', 'Backspace', 'ArrowUp'].includes(k)) { e.preventDefault(); prev(); }
  else if (k === 'Home') go(0, 0); else if (k === 'End') go(slides.length - 1, 0);
  else if (k === 'n' || k === 'N') document.body.classList.toggle('shownotes');
  else if (k === 'b' || k === 'B' || k === '.') document.body.classList.toggle('blank');
  else if (k === 'm' || k === 'M') sfx.toggle();
  else if (k === 'f' || k === 'F') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}); }
  else if (k === 'p' || k === 'P') { const fr = [...slides[si].querySelectorAll('.frame.on, .frame:not([data-s]):not([data-only])')].pop(); if (fr) fr.classList.toggle('max'); }
  else if (k === 'Escape') slides[si].querySelectorAll('.frame.max').forEach(f => { f.classList.remove('max'); const b = f.querySelector('.fs'); if (b) b.textContent = '⛶ Full screen'; });
  else if (k === 'v' || k === 'V') { const v = slides[si].querySelector('video'); if (v) v.paused ? v.play() : v.pause(); }
});
document.querySelectorAll('.frame .fs').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); const f = b.closest('.frame'); f.classList.toggle('max'); b.textContent = f.classList.contains('max') ? '✕ Close' : '⛶ Full screen'; }));
stage.addEventListener('click', e => { if (e.target.closest('.frame, .media, a, video, button')) return; next(); });
stage.addEventListener('contextmenu', e => { e.preventDefault(); prev(); });
// after using a prototype, hand the keyboard back to the deck as soon as the pointer leaves it
document.querySelectorAll('.frame').forEach(f => f.addEventListener('mouseleave', () => setTimeout(() => { if (document.activeElement && document.activeElement.tagName === 'IFRAME') { document.activeElement.blur(); window.focus(); } }, 50)));
setInterval(() => { if (document.activeElement && document.activeElement.tagName === 'IFRAME' && !document.querySelector('.frame:hover')) { document.activeElement.blur(); window.focus(); } }, 800);

// ---------- scale stage to window ----------
function fit() { const s = Math.min(innerWidth / W, innerHeight / H); stage.style.transform = `translate(-50%,-50%) scale(${s})`; stage.style.transformOrigin = 'center'; stage.style.left = '50%'; stage.style.top = '50%'; }
addEventListener('resize', fit); fit();


// ---------- videos: show the placeholder until a file exists ----------
document.querySelectorAll('video[data-fallback]').forEach(v => { const src = v.querySelector('source')?.getAttribute('src'); fetch(src, { method: 'HEAD' }).then(r => { if (!r.ok) throw 0; }).catch(() => { v.style.display = 'none'; const p = document.getElementById(v.dataset.fallback); if (p) p.style.display = 'grid'; }); });
document.querySelectorAll('video[data-fallback]').forEach(v => v.addEventListener('error', () => { v.style.display = 'none'; const p = document.getElementById(v.dataset.fallback); if (p) p.style.display = 'grid'; }, true));
document.querySelectorAll('video source').forEach(s => s.addEventListener('error', () => { const v = s.parentElement; v.style.display = 'none'; const p = document.getElementById(v.dataset.fallback); if (p) p.style.display = 'grid'; }));

// ---------- centre each slide's content vertically in the space under the title ----------
function centreSlides() {
  const TOP = 190, BOT = 1030;
  slides.forEach(sl => {
    if (sl.hasAttribute('data-nocenter')) return;
    const skip = e => e.classList.contains('ttl') || e.classList.contains('notes') || e.tagName === 'ASIDE' || getComputedStyle(e).position !== 'absolute';
    sl.classList.add('measure');
    const pinned = e => e.classList.contains('card') || e.classList.contains('team-legend');
    const els = [...sl.children].filter(e => !skip(e) && !pinned(e) && e.offsetHeight);
    sl.classList.remove('measure');
    if (!els.length) return;
    sl.classList.add('measure');
    let lo = 1e9, hi = -1e9, bot = BOT;
    [...sl.children].filter(e => !skip(e) && pinned(e) && e.offsetHeight).forEach(e => { bot = Math.min(bot, e.offsetTop - 28); });
    els.forEach(e => { e.style.marginTop = '0px'; lo = Math.min(lo, e.offsetTop); hi = Math.max(hi, e.offsetTop + e.offsetHeight); });
    sl.classList.remove('measure');
    const shift = Math.min(Math.round((TOP + bot - lo - hi) / 2), bot - hi);
    if (shift > 8) els.forEach(e => { e.style.marginTop = shift + 'px'; });
  });
}
(document.fonts ? document.fonts.ready : Promise.resolve()).then(centreSlides);

// ---------- start ----------
if (location.search.includes('shot')) document.body.classList.add('notrans');
const m = location.hash.match(/^#(\d+)\.?(\d+)?/);
Promise.all([document.fonts.ready, fetch('media/icons.svg').then(r => r.text()).then(t => { document.getElementById('sprite').innerHTML = t; }).catch(() => {})]).then(() => { go(m ? +m[1] - 1 : 0, m && m[2] ? +m[2] - 1 : 0, true); if (location.search.includes("shot")) { window.__deck.tick(8); document.title = "ready"; } else requestAnimationFrame(frame); });
