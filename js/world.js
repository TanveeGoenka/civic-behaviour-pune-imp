// The Pune board: one isometric diorama that every slide moves around.
// x runs screen down-right, y screen down-left, z up. Board is 44 × 44 units.
import { drawWasteCity, drawTrafficCity, WASTE, TRAFFIC, coin } from './cities.js';
import { Iso, tri, mix, hex, clamp, lerp, seg, ss, eo, eio, back, hash, TAU, person, pin, ring, haloText, cutLine, ICON } from './engine.js';

// ---------- colour: one hue per meaning ----------
export const HUE = {
  citizen: '#E07A5F',   // coral: Shalini, Meera, residents, homes
  police: '#4F5DAE',    // indigo: officers, chowky, control room, body cam
  civic: '#2C9A90',     // teal: PMC, RTO, ward office, trucks
  data: '#E3A83A',      // mustard: cameras, bot, score, GPS, routes
  wet: '#6DA544',       // leaf: wet waste, biogas
  dry: '#4FA3D9',       // sky: dry waste, recycling
  ink: '#231A2C',
};
export const T = Object.fromEntries(Object.entries(HUE).map(([k, v]) => [k, tri(v)]));
export const NEUTRAL = { board: tri('#F8F2E6', .3, .1), asphalt: '#8E8780', asphaltDark: '#7C756E', stone: tri('#CEC6B8'), car: ['#D8D0C3', '#C4BBAD', '#A39A8C'], shrub: tri('#C9B98E'), soil: tri('#A98462'), clay: tri('#C9A67E'), pipe: tri('#B8AFA2') };
export const CARS = ['#D6CEC1', '#BEB5A8', '#E7E0D3', '#A9A196', '#CFC4B0'].map(c => tri(c));

// ---------- places ----------
export const P = {
  J: [12, 30],              // junction centre
  signal: [14.7, 27.3], camPole: [9.3, 32.7], chowky: [16.2, 25.3], dock: [16.2, 25.3],
  pmc: [5.5, 5.5], rto: [19, 4.5], data: [27, 4], control: [5, 17], fuel: [4, 24.5],
  home: [19, 23], tower1: [36.5, 10.5], tower2: [36.5, 18.5], gate: [33.2, 24.2], hold: [35.5, 25.2],
  ward: [38.5, 36.5], biogas: [41.5, 5], feeder: [25.8, 12.5], dump: [5, 39], pothole: [24, 30.8],
  plates: [[18, 36.5], [22.5, 36.5], [27, 36.5], [31.5, 36.5], [24.75, 41.2]],
};
export const ZONE3 = [[0.6, 22.6], [21.6, 22.6], [21.6, 43.4], [0.6, 43.4]];
export const ZONE4 = [[22.4, 22.6], [43.4, 22.6], [43.4, 43.4], [22.4, 43.4]];

// routes as world polylines (z added at draw time) with labelled stages (index into pts)
export const ROUTES = {
  traffic: { pts: [[24, 31], [12.6, 30.6], [9.6, 32.4], [12, 26], [26.5, 6], [19.5, 7.5], [19.5, 21.5], [12, 21.5], [5.5, 24]],
    stages: [[1, 'RIDER JUMPS THE SIGNAL', -1], [2, 'JUNCTION CAMERA', -1], [4, 'E-CHALLAN TO THE OWNER', 1], [6, 'OWNER NAMES THE DRIVER (15 DAYS)', 1], [7, 'DRIVING SCORE −60', -1], [8, 'INSURANCE · RENEWAL · FUEL', -1]] },
  enforce: { pts: [[5, 18.5], [12, 21], [16.2, 26.6], [12.4, 31.2], [12.4, 31.2], [16.2, 26.6], [9, 21], [5.2, 17.5]],
    stages: [[0, 'DUTY ROSTER: ZONE 3', 1], [2, 'COLLECTS CAMERA Z3-07 · UPLOADS AT END OF DUTY', 1], [3, 'STOP RECORDED · LICENCE QR', -1], [7, 'REVIEW: AI FLAGS + ~10%', -1]] },
  pmc: { pts: [[24, 30.8], [26.5, 6], [6.5, 6.5], [7.5, 13], [12, 22], [22, 29.5]],
    stages: [[0, 'POTHOLE + CRASH HOTSPOT', 1], [2, 'SHARED WITH PMC', -1], [5, 'FIXED IN 72 H · JUNCTION SCORECARD', 1]] },
  waste: { pts: [[31.2, 4], [31.2, 11], [34, 18.5], [33.2, 24.2], [31.2, 22], [31.2, 14.5], [27.6, 14.5], [27, 7], [33, 6.5], [35.8, 9.6]],
    stages: [[1, 'GPS CART ENTERS ZONE', -1], [2, 'ALERT TO HOUSEKEEPING', 1], [3, 'PICKER PRESSES ✓ / ↩ / ✕', 1], [6, 'SORTED WASTE TO FEEDER POINT', -1], [7, 'SOCIETY MONTHLY SCORE', -1], [9, 'CREDIT ON THE TAX BILL', 1]] },
};
export const FLOWS = {
  mobility: [ // [from, to, kind, label, bend]
    [P.control, P.chowky, 'policy', 'Duty zones + SOP', -70, 0],
    [P.chowky, P.home, 'service', 'Recorded stop', -50, 0],
    [P.chowky, P.data, 'data', 'Challan + footage', -80, 1, .68],
    [P.data, P.rto, 'data', 'Driving Score', -50, 1],
    [P.rto, P.home, 'service', 'Renewal / retest', -60, 1, .3],
    [P.data, P.fuel, 'data', 'Score zone', -110, 2],
    [P.fuel, P.home, 'money', 'Premium · cashback', 60, 2],
    [P.data, P.pmc, 'data', 'Crash + pothole hotspots', -60, 3],
    [P.pmc, P.pothole, 'service', 'Repair in 72 h', -90, 3],
  ],
  waste: [
    [[36.5, 18.5], P.gate, 'service', 'Sorted bins', -50, 0],
    [P.gate, P.feeder, 'service', 'Sorted waste', -70, 0],
    [P.gate, P.data, 'data', 'GPS + ✓ ↩ ✕ presses', -110, 1, .3],
    [P.data, P.tower1, 'data', 'Alerts + monthly score', -70, 1, .6],
    [P.tower1, P.data, 'data', 'Complaints', 70, 1],
    [P.pmc, P.ward, 'policy', 'Credit rule', -120, 2],
    [P.ward, [36.5, 18.5], 'money', 'Tax credit on bill', -60, 2],
    [P.pmc, P.gate, 'money', 'Picker bonus', 90, 2],
  ],
};
export const ENTITIES = {
  mobility: [[P.home, 'RIDER', 4, [70, -10]], [P.chowky, 'TRAFFIC POLICE', 3, [-110, 30]], [P.control, 'CONTROL ROOM', 7], [P.data, 'PARIVAHAN DATA', 5], [P.rto, 'RTO', 6], [P.fuel, 'INSURER · FUEL PUMP', 4], [P.pmc, 'PMC', 10], [P.pothole, 'ROAD', 1]],
  waste: [[P.tower1, 'SOCIETY', 13, [130, 70]], [P.gate, 'SWACH PICKER', 3], [P.feeder, 'FEEDER POINT', 4], [P.data, 'PMC BOT + DATA', 5, [-60, -20]], [P.ward, 'WARD OFFICE', 6], [P.pmc, 'PMC', 10]],
};

// ---------- helpers ----------
function polyLen(pts) { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; }
export function along(pts, u) { // point at fraction u of the polyline + heading
  const L = polyLen(pts) * clamp(u); let acc = 0;
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (acc + l >= L || i === pts.length - 1) { const f = l ? clamp((L - acc) / l) : 0; return [lerp(a[0], b[0], f), lerp(a[1], b[1], f), Math.atan2(b[1] - a[1], b[0] - a[0])]; } acc += l; }
  return [...pts[0], 0];
}
function fracAt(pts, idx) { let L = 0; for (let i = 1; i <= idx; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L / (polyLen(pts) || 1); }
function sub(pts, u) { const L = polyLen(pts) * clamp(u), out = [pts[0]]; let acc = 0; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (acc + l >= L) { const f = l ? (L - acc) / l : 0; out.push([lerp(a[0], b[0], f), lerp(a[1], b[1], f)]); return out; } out.push(b); acc += l; } return out; }
const keepIf = (iso, S, id) => { iso.keep = !!(S.keep && S.keep.has(id)); };

// ---------- vehicles ----------
export function car(iso, x, y, rot, t3, len = 2.2) {
  iso.push(x, y, 0, rot);
  iso.box(-len / 2, -.55, .15, len, 1.1, .55, t3);
  iso.box(-len * .25, -.48, .7, len * .5, .96, .42, t3.map(c => hex(mix(c, '#FFF7E6', .25))));
  iso.pop();
}
export function scooter(iso, x, y, rot, t3, rider) {
  iso.push(x, y, 0, rot);
  iso.box(-.55, -.2, .18, 1.1, .4, .32, t3);
  iso.box(.35, -.12, .5, .18, .24, .5, t3);
  iso.pop();
  if (rider) iso.bill(x, y, .55, (g) => person(g, { h: 1.6, body: rider, hair: '#2E2230', skin: '#B97B55' }), { r: 2 });
}
export function truck(iso, x, y, rot, t3) {
  iso.push(x, y, 0, rot);
  iso.box(-1.8, -.7, .15, 2.6, 1.4, 1.3, t3);
  iso.box(.9, -.65, .15, .9, 1.3, 1, t3.map(c => hex(mix(c, '#FFF7E6', .3))));
  iso.pop();
}
export function cart(iso, x, y, rot, S, t) {
  iso.push(x, y, 0, rot);
  iso.box(-.8, -.45, .3, .8, .9, .6, T.wet);
  iso.box(0, -.45, .3, .8, .9, .6, T.dry);
  iso.pop();
  iso.bill(x + Math.cos(rot) * -1.4, y + Math.sin(rot) * -1.4, 0, (g) => person(g, { h: 2, body: '#8C7A6B', hair: '#2E2230', skin: '#A86F4C', apron: '#C9B98E' }), { r: 2 });
  if (S.a.cartTag > .01) { // GPS tag pulses
    const [sx, sy] = iso.P(x, y, 1.2), p = (t * 1.2) % 1;
    iso.add(x + y + 5, () => { const g = iso.g; g.save(); g.globalAlpha = S.a.cartTag * (1 - p); g.strokeStyle = HUE.data; g.lineWidth = 3; g.beginPath(); g.arc(sx, sy, 6 + p * 28, 0, TAU); g.stroke(); g.restore(); g.save(); g.globalAlpha = S.a.cartTag; g.fillStyle = HUE.data; g.beginPath(); g.arc(sx, sy, 6, 0, TAU); g.fill(); g.restore(); }, 3);
  }
}

// ---------- buildings ----------
export function sign(iso, txt, x, y, z, o = {}) { iso.text3(txt, x, y, z, { plane: o.plane || 'xz', size: o.size || 1.1, tri: o.tri || ['#FBF4E6', '#E9DDC5', '#D2C2A4'], extrude: .05, weight: 600, track: 8, bias: 30 }); }
function windows(iso, b, rows, cols, col) {
  return (I) => { };
}
export function building(iso, x, y, w, d, h, t3, o = {}) {
  iso.box(x, y, 0, w, d, h, t3, { decal: o.win ? (I, B) => { // windows on the two visible faces
    const g = I.g, wc = I.col(o.winColor || '#FBF4E6', .85);
    for (let r = 0; r < o.win; r++) for (let c = 0; c < Math.floor(w / 1.4); c++) { const z0 = 1 + r * (h - 1.5) / o.win, x0 = x + .5 + c * 1.4; const q = [[x0, y + d, z0], [x0 + .7, y + d, z0], [x0 + .7, y + d, z0 + .6], [x0, y + d, z0 + .6]].map(p => I.L(...p)); I.poly(q, wc); }
    for (let r = 0; r < o.win; r++) for (let c = 0; c < Math.floor(d / 1.4); c++) { const z0 = 1 + r * (h - 1.5) / o.win, y0 = y + .5 + c * 1.4; const q = [[x + w, y0, z0], [x + w, y0 + .7, z0], [x + w, y0 + .7, z0 + .6], [x + w, y0, z0 + .6]].map(p => I.L(...p)); I.poly(q, wc); }
  } : null });
  if (o.roof) iso.box(x + .4, y + .4, h, w - .8, d - .8, .35, o.roof);
}

// ---------- the board ----------
export const CITY = { waste: WASTE, traffic: TRAFFIC };
export function drawBoard(iso, t, S) {
  if (S.city === 'waste') return drawWasteCity(iso, t, S);
  if (S.city === 'traffic') return drawTrafficCity(iso, t, S);
  if (S.city === 'none') return;
  const a = S.a;
  iso.desat = S.desat || 0;
  // slab with strata on the two front faces
  iso.keep = false;
  const L = [[-4.2, -3.2, NEUTRAL.soil], [-3.2, -2.1, NEUTRAL.clay], [-2.1, -1.1, NEUTRAL.stone], [-1.1, -0.35, NEUTRAL.soil], [-.35, 0, NEUTRAL.board]];
  L.forEach(([z0, z1, c], i) => iso.box(0, 0, z0, 44, 44, z1 - z0, c, { cull: false, bias: -400 + i, layer: 0 }));
  // drain pipe ends on the front strata
  for (let i = 0; i < 4; i++) { const px = 6 + i * 11; iso.add(-300, () => { const [sx, sy] = iso.P(px, 44, -1.6), r = .45 * iso.cam.k; const g = iso.g; g.save(); g.fillStyle = iso.col('#6F675E'); g.beginPath(); g.ellipse(sx, sy, r * .8, r, 0, 0, TAU); g.fill(); g.fillStyle = iso.col('#4A433C'); g.beginPath(); g.ellipse(sx, sy, r * .5, r * .65, 0, 0, TAU); g.fill(); g.restore(); }, 0); }

  // roads
  const road = (pts, c) => iso.flat(pts, .01, c, { layer: 0, depth: -200 });
  road([[0, 28], [44, 28], [44, 32], [0, 32]], NEUTRAL.asphalt);
  road([[10, 0], [14, 0], [14, 44], [10, 44]], NEUTRAL.asphalt);
  road([[30, 5], [32.4, 5], [32.4, 28], [30, 28]], NEUTRAL.asphaltDark);
  // lane marks + zebra
  for (let x = 1; x < 44; x += 2.4) if (x < 9 || x > 15) iso.flat([[x, 29.92], [x + 1.2, 29.92], [x + 1.2, 30.08], [x, 30.08]], .02, '#EFE6D3', { layer: 0, depth: -190 });
  for (let y = 1; y < 44; y += 2.4) if (y < 27 || y > 33) iso.flat([[11.92, y], [12.08, y], [12.08, y + 1.2], [11.92, y + 1.2]], .02, '#EFE6D3', { layer: 0, depth: -190 });
  for (let i = 0; i < 6; i++) { const yy = 28.3 + i * .62; iso.flat([[8.4, yy], [9.6, yy], [9.6, yy + .34], [8.4, yy + .34]], .02, '#F4ECDC', { layer: 0, depth: -190 }); iso.flat([[14.4, yy], [15.6, yy], [15.6, yy + .34], [14.4, yy + .34]], .02, '#F4ECDC', { layer: 0, depth: -190 }); }
  // footpaths / plots
  iso.flat([[16, 20], [27, 20], [27, 27], [16, 27]], .005, '#EADFC9', { layer: 0, depth: -195 });

  // potholes (slide 3, PMC route)
  if (a.potholes > .01) { iso.keep = S.keep?.has('pmc'); [[24, 30.8, 1], [6, 29.4, .7], [12.2, 18, .8], [34, 30.6, .6]].forEach(([x, y, r], i) => { const rr = r * back(clamp(a.potholes * 1.6 - i * .2), 1.6); if (rr > .05) iso.add(-150, () => { const g = iso.g, [sx, sy] = iso.P(x, y, .02), R = rr * iso.cam.k; g.save(); g.fillStyle = iso.col('#5E5750'); g.beginPath(); g.ellipse(sx, sy, R, R * .55, 0, 0, TAU); g.fill(); g.fillStyle = iso.col('#8FB2C4', .8); g.beginPath(); g.ellipse(sx - R * .1, sy - R * .05, R * .55, R * .28, 0, 0, TAU); g.fill(); g.restore(); }, 0); }); }

  // zones (geofence)
  if (a.zones > .01) {
    iso.keep = true;
    for (const [Z, name, on] of [[ZONE3, 'ZONE 3', 1], [ZONE4, 'ZONE 4', 0]]) {
      iso.add(-100, () => { const g = iso.g; g.save(); g.globalAlpha = a.zones; g.beginPath(); Z.forEach((p, i) => { const s = iso.P(p[0], p[1], .05); i ? g.lineTo(...s) : g.moveTo(...s); }); g.closePath(); g.fillStyle = on ? 'rgba(79,93,174,.08)' : 'rgba(35,26,44,.04)'; g.fill(); g.setLineDash([14, 9]); g.lineDashOffset = -t * 20; g.strokeStyle = on ? HUE.police : HUE.ink; g.lineWidth = 3; g.stroke(); g.restore(); }, 0);
      iso.text3(name, Z[3][0] + 1.6, Z[3][1] - 1.2, .06, { plane: 'xy', size: 1.6, tri: on ? T.police : ['#6B6168', '#6B6168', '#6B6168'], weight: 700, a: a.zones, depth: -99, layer: 0 });
    }
  }

  // ---------- civic & police buildings ----------
  keepIf(iso, S, 'civic');
  building(iso, 2, 2, 7, 7, 7.5, T.civic, { win: 3, roof: T.civic.map(c => hex(mix(c, '#FFF7E6', .35))) });
  sign(iso, 'PMC', 2.6, 9.02, 6.2, { size: 1.5 });
  building(iso, 16, 2, 6, 5, 4.2, T.civic, { win: 2 });
  sign(iso, 'RTO', 16.6, 7.02, 3.3, { size: 1.2 });
  building(iso, 36, 34, 5, 5, 3.6, T.civic, { win: 1 });
  sign(iso, 'WARD', 36.4, 39.02, 2.8, { size: .9 });
  // PMC truck parks at the ward office
  keepIf(iso, S, 'police');
  building(iso, 2, 14, 6, 6, 5, T.police, { win: 2 });
  iso.cyl(5, 17, 5, .12, 2.5, T.police, { n: 6 });
  sign(iso, 'CONTROL', 2.3, 20.02, 4.1, { size: .78 });
  // chowky + dock
  iso.box(15.1, 24.2, 0, 2.2, 2.2, 2.1, T.police);
  iso.box(14.9, 24, 2.1, 2.6, 2.6, .25, T.police.map(c => hex(mix(c, '#FFF7E6', .3))));
  // data centre (systems)
  keepIf(iso, S, 'data');
  iso.box(24.5, 2, 0, 5, 4, 3.2, T.data, { decal: (I) => { for (let i = 0; i < 4; i++) { const q = [[24.9 + i * 1.1, 6, .5], [25.6 + i * 1.1, 6, .5], [25.6 + i * 1.1, 6, 2.6], [24.9 + i * 1.1, 6, 2.6]].map(p => I.L(...p)); I.poly(q, I.col('#7A5A1E', .55)); } } });
  sign(iso, 'DATA', 25, 6.02, 2.9, { size: .8 });
  // signal pole + junction camera
  keepIf(iso, S, 'junction');
  const [sx, sy] = P.signal; iso.cyl(sx, sy, 0, .1, 3.6, NEUTRAL.stone, { n: 6 }); iso.box(sx - .3, sy - .25, 3.3, .6, .5, 1.3, ['#3A3236', '#2E272A', '#221C1F']);
  const phase = (t % 12) / 12, red = a.signalDark > .5 ? -1 : S.redLight ? 0 : (phase < .45 ? 0 : phase < .55 ? 1 : 2);
  if (S.redLight) { const [qx, qy] = iso.P(sx + .32, sy, 4.35), p = (t * .9) % 1; iso.add(sx + sy + 9, () => { const g = iso.g; g.save(); g.strokeStyle = '#E0533F'; g.globalAlpha = 1 - p; g.lineWidth = 3; g.beginPath(); g.arc(qx, qy, 8 + p * 34, 0, TAU); g.stroke(); g.restore(); }, 3); }
  ['#E0533F', '#E3A83A', '#5BB45A'].forEach((c, i) => iso.sphere(sx + .32, sy, 4.35 - i * .4, .15, i === red ? [c, c, c] : ['#4A4144', '#4A4144', '#4A4144'], { bias: 3, hi: false }));
  const [cx, cy] = P.camPole; iso.cyl(cx, cy, 0, .1, 3.8, NEUTRAL.stone, { n: 6 }); iso.box(cx - .2, cy - .7, 3.8, .45, 1, .45, T.data);

  // ---------- homes, fuel pump ----------
  keepIf(iso, S, 'homes');
  [[17, 21, 3.4, 2.8, 2.6], [22, 21, 3, 3, 3.2], [17, 24.6, 3, 2.2, 2], [22.6, 24.8, 3.6, 2, 2.4]].forEach(([x, y, w, d, h]) => { iso.box(x, y, 0, w, d, h, T.citizen); iso.roof(x, y, h, w, d, 1, T.citizen.map(c => hex(mix(c, '#231A2C', .12))), { ridge: 'x' }); });
  keepIf(iso, S, 'fuel');
  iso.box(2, 23, 0, 4.4, 3, .2, NEUTRAL.stone); iso.box(2.2, 23.2, 2.4, 4, 2.6, .35, NEUTRAL.stone); iso.cyl(2.6, 24.5, 0, .14, 2.4, NEUTRAL.stone, { n: 6 }); iso.cyl(5.8, 24.5, 0, .14, 2.4, NEUTRAL.stone, { n: 6 }); iso.box(3.7, 24.1, .2, .9, .8, 1.3, NEUTRAL.stone);

  // ---------- society ----------
  keepIf(iso, S, 'society');
  building(iso, 34, 8, 5, 5, 11, T.citizen, { win: 5 });
  building(iso, 34, 16, 5, 5, 8.5, T.citizen, { win: 4 });
  building(iso, 40, 10, 3, 4, 5.5, T.citizen, { win: 2 });
  iso.box(33, 23.6, 0, .3, .3, 1.6, NEUTRAL.stone); iso.box(33, 25.2, 0, .3, .3, 1.6, NEUTRAL.stone); iso.box(33, 23.6, 1.6, .3, 1.9, .3, NEUTRAL.stone);
  iso.box(35, 24.6, 0, 2, 1.4, 1.2, NEUTRAL.stone); // holding area
  // society bins at gate: wet + dry
  keepIf(iso, S, 'waste');
  iso.cyl(34.2, 26.8, 0, .35, .8, T.wet, { n: 10 }); iso.cyl(35.2, 26.8, 0, .35, .8, T.dry, { n: 10 });
  // feeder point: concrete pad, a large skip, sorting bins and safai karamcharis at work
  const [fx, fy] = P.feeder;
  iso.box(fx - 3.4, fy - 3.4, 0, 6.6, 6.8, .14, NEUTRAL.stone);
  iso.box(fx - 3, fy - 3, .14, 3.4, 2.2, 1.5, tri('#5E6B66'), { decal: (I) => { const q = [[fx - 3, fy - .8, .5], [fx + .4, fy - .8, .5], [fx + .4, fy - .8, 1.2], [fx - 3, fy - .8, 1.2]].map(v => I.L(...v)); I.poly(q, I.col('#4B5752', .9)); } });
  for (let i = 0; i < 7; i++) iso.sphere(fx - 2.6 + (i % 4) * .8, fy - 2.4 + (i > 3 ? .9 : 0), 1.75, .38, (S.mixedWaste ?? 1) && i % 2 ? T.dry : T.wet, { hi: false });
  iso.box(fx + 1, fy - 3, .14, 1.4, 1.4, 1.1, T.wet); iso.box(fx + 1, fy - 1.3, .14, 1.4, 1.4, 1.1, T.dry);
  [[fx - 2.4, fy + 1.4, .5], [fx - 1.4, fy + 2.2, .42], [fx + .2, fy + 1.9, .46], [fx + 1.6, fy + 2.4, .4]].forEach(([x, y, r], i) => iso.sphere(x, y, r, r, i % 2 ? T.dry : T.wet, { hi: false }));
  sign(iso, 'FEEDER POINT', fx - 3.2, fy + 3.42, .9, { size: .7 });
  [[fx + 2.4, fy + .4, 1], [fx - .4, fy + 1.1, -1], [fx + .9, fy + 3, 1]].forEach(([x, y, f], i) => iso.bill(x, y, 0, (g) => person(g, { h: 2, body: '#7A6C5E', hair: '#2E2230', skin: '#A86F4C', apron: '#C9B98E', face: f, arm: .5 + .45 * Math.sin(t * 2.2 + i * 1.7), tool: (g2, ex, ey, h) => { g2.strokeStyle = '#6B5A3E'; g2.lineWidth = .05 * h; g2.beginPath(); g2.moveTo(ex, ey); g2.lineTo(ex + .32 * h, ey + .34 * h); g2.stroke(); g2.strokeStyle = '#C9A867'; g2.lineWidth = .11 * h; g2.beginPath(); g2.moveTo(ex + .26 * h, ey + .36 * h); g2.lineTo(ex + .42 * h, ey + .3 * h); g2.stroke(); } }), { r: 2 }));
  // biogas + recycling
  iso.cyl(41.5, 5, 0, 1.5, 1.8, T.wet, { n: 20 }); iso.sphere(41.5, 5, 2.1, 1.35, T.wet);
  iso.box(36, 1.5, 0, 3.4, 3, 2, T.dry); iso.roof(36, 1.5, 2, 3.4, 3, .8, T.dry.map(c => hex(mix(c, '#231A2C', .15))), { ridge: 'y' });

  // dump corner (slide 3)
  if (a.bags > .01) { iso.keep = false; for (let i = 0; i < 14; i++) { const k = clamp(a.bags * 1.4 - i * .05); if (k <= 0) continue; const x = 3 + hash(i) * 4, y = 37 + hash(i + 9) * 4, s = .5 + hash(i + 3) * .3, z = (i > 8 ? .6 : 0) + (1 - back(k, 2)) * 3; iso.sphere(x, y, z + s, s, tri(['#3A3533', '#5A5350', '#2F7FB0', '#6E9A4A'][i % 4])); } }

  // shrubs (neutral)
  iso.keep = false;
  [[1.5, 12], [9, 12], [1.5, 34], [6, 34], [42, 26], [42, 6], [27, 26], [1.5, 42]].forEach(([x, y], i) => { iso.cyl(x, y, 0, .12, .6, NEUTRAL.stone, { n: 5 }); iso.sphere(x, y, 1.1, .7 + hash(i) * .3, NEUTRAL.shrub); });

  // ---------- empty gap plates (slides 4, 8) ----------
  if (a.plates > .01) { iso.keep = true; P.plates.forEach((p, i) => { const k = clamp(a.plates * 1.5 - i * .1); if (k <= 0) return; const [x, y] = p; iso.add(-90, () => { const g = iso.g; g.save(); g.globalAlpha = k; const q = [[x - 1.6, y - 1.6], [x + 1.6, y - 1.6], [x + 1.6, y + 1.6], [x - 1.6, y + 1.6]].map(v => iso.P(v[0], v[1], .05)); g.beginPath(); q.forEach((s, j) => j ? g.lineTo(...s) : g.moveTo(...s)); g.closePath(); g.fillStyle = 'rgba(251,244,230,.9)'; g.fill(); g.setLineDash([8, 6]); g.strokeStyle = HUE.ink; g.lineWidth = 2.2; g.stroke(); g.restore(); }, 0); iso.text3(String(i + 1), x - .55, y + .75, .06, { plane: 'xy', size: 2.2, tri: [HUE.ink, HUE.ink, HUE.ink], weight: 600, a: k, depth: -89, layer: 0 }); const f = clamp((S.filled || 0) - i); if (f > 0) { const hue = [T.citizen, T.civic, T.data, T.police, T.civic][i]; const h = 1.8 * back(f, 1.8); iso.box(x - 1.1, y - 1.1, 0, 2.2, 2.2, Math.max(.05, h), hue); } }); }

  // ---------- moving things ----------
  iso.keep = false;
  if (S.bye) { } else if (a.traffic > .01 && S.redLight) {
    for (let i = 0; i < 5; i++) car(iso, 7.2 - i * 2.7, 31.3, 0, CARS[i % 5]);
    for (let i = 0; i < 4; i++) car(iso, 17 + i * 2.7, 28.8, Math.PI, CARS[(i + 2) % 5]);
    for (let i = 0; i < 3; i++) { const u = ((t * .035 + i / 3) % 1); car(iso, 11, lerp(-1, 45, u), Math.PI / 2, CARS[(i + 1) % 5], 2); }
  } else if (a.traffic > .01) {
    const n = 4 + Math.round((a.jam || 0) * 8), speed = a.jam > .5 ? .25 : 1;
    for (let i = 0; i < n; i++) { const u = ((t * .035 * speed + i / n) % 1); const x = lerp(-1, 45, u); if (x > 9 && x < 15 && phase < .45 && !(a.jam > .5)) { } car(iso, x, 31, 0, CARS[i % 5]); }
    for (let i = 0; i < n; i++) { const u = ((t * .03 * speed + i / n + .3) % 1); car(iso, lerp(45, -1, u), 29, Math.PI, CARS[(i + 2) % 5]); }
    for (let i = 0; i < 3 + Math.round((a.jam || 0) * 4); i++) { const u = ((t * .03 * speed + i / 3) % 1); car(iso, 11, lerp(-1, 45, u), Math.PI / 2, CARS[(i + 1) % 5], 2); }
    for (let i = 0; i < 4 + Math.round((a.jam || 0) * 6); i++) { const u = ((t * .045 * speed + i / 4 + .5) % 1); scooter(iso, lerp(45, -1, u), 28.8 + (i % 2) * .6, Math.PI, NEUTRAL.car, '#9A8F86'); }
    // PMC truck on road B
    keepIf(iso, S, 'civic'); { const u = (t * .02) % 1; truck(iso, 13, lerp(45, -1, u), -Math.PI / 2, T.civic); }
    // SWaCH cart on society lane
    keepIf(iso, S, 'waste'); { const u = .5 - .5 * Math.cos(t * .18); cart(iso, 31.2, lerp(6, 26, u), Math.PI / 2, S, t); }
  }
  // Shalini (always tracked)
  if (a.shalini > .01) {
    keepIf(iso, S, 'shalini'); iso.keep = iso.keep || S.keepShalini;
    const u = S.shaliniU ?? ((t * .045) % 1);
    const jy = S.redLight ? 30.4 : 31.2, x = S.redLight ? lerp(4, 22, (t * .09) % 1) : lerp(-1, 45, u);
    scooter(iso, x, jy, 0, T.citizen, HUE.citizen);
    S._shalini = [x, jy];
  }
  // officer at chowky
  if (a.officer > .01) { keepIf(iso, S, 'police'); const ox = S.officerAt ? S.officerAt[0] : 15.4, oy = S.officerAt ? S.officerAt[1] : 27.4; iso.bill(ox, oy, 0, (g) => person(g, { h: 2.2, body: HUE.police, hat: 'cap', hatColor: '#2E3770', skin: '#B97B55', arm: .9 + .3 * Math.sin(t * 2) }), { r: 2 }); S._officer = [ox, oy]; }


  // goodbye scene (last slide): cars park, everyone steps out and waves
  if (S.bye) {
    const k = S.byeK ?? 1, BYE = [];
    const CC = [tri('#E07A5F'), tri('#4F5DAE'), tri('#2C9A90'), tri('#E3A83A'), tri('#8A63B5')];
    const ppl = ['#E07A5F', '#4F5DAE', '#2C9A90', '#C98A12', '#8A63B5', '#6DA544'];
    [[15.5, 31, 0, 1], [19.5, 31, 0, 1], [23.5, 31, 0, 1], [17.5, 29, Math.PI, -1], [21.5, 29, Math.PI, -1]].forEach(([x, y, rot, side], i) => {
      car(iso, x, y, rot, CC[i % 5]);
      [-.5, .5].forEach((dx, j) => { const n = i * 2 + j, kk = clamp(k * 1.6 - n * .07); const py = y + side * (0.2 + 1.7 * eo(kk)), px = x + dx * 1.3;
        const wave = kk > .9 ? 2.7 + .45 * Math.sin(t * 9 + n) : .2;
        iso.bill(px, py, 0, (g) => person(g, { h: 2.3, body: ppl[n % 6], hair: '#2E2230', skin: n % 3 ? '#B97B55' : '#A86F4C', arm: wave, face: n % 2 ? 1 : -1 }), { r: 2 });
        if (kk > .9 && n % 2 === 0) BYE.push([px, py, n]); });
    });
    // the officer and the picker join in
    [[13.6, 27.2, HUE.police, 'cap'], [26.6, 27.4, '#8C7A6B', null]].forEach(([x, y, c, hat], i) => iso.bill(x, y, 0, (g) => person(g, { h: 2.4, body: c, hat, hatColor: '#2E3770', hair: '#2E2230', skin: '#B97B55', arm: k > .6 ? 2.7 + .45 * Math.sin(t * 9 + i * 2) : .2, apron: hat ? null : '#C9B98E' }), { r: 2 }));
    if (k > .6) BYE.push([13.6, 27.2, 11], [26.6, 27.4, 12]);
    S._bye = BYE;
  }
  // research people (slide 5)
  if (a.people > .01 && S.people) { S.people.forEach((p, i) => { const k = clamp(a.people * 1.6 - i * .08); if (k <= 0) return; iso.keep = true; iso.bill(p.at[0], p.at[1], (1 - back(k, 2)) * 4, (g) => person(g, { h: 2.4, body: p.c, hair: '#2E2230', skin: '#B97B55', face: i % 2 ? 1 : -1 }), { r: 3 }); }); }

  iso.keep = false;
  iso.flush();
  iso.desat = 0;
}

// ---------- screen-space overlays drawn after the board ----------
export function drawOverlays(iso, t, S, now) {

  if (S._bye) { const g = iso.g; S._bye.forEach(([x, y, n]) => { const [px, py] = iso.P(x, y, 3.1); const txt = n === 11 ? 'Thank you!' : n === 12 ? 'Bye!' : 'Bye byeee!'; const bob = Math.sin(t * 3 + n) * 3;
    g.save(); g.font = '700 22px Jost'; const w = g.measureText(txt).width + 28, h = 40, bx = px - w / 2, by = py - h - 18 + bob;
    g.fillStyle = '#FFFFFF'; g.strokeStyle = HUE.ink; g.lineWidth = 2.5; g.beginPath(); g.roundRect(bx, by, w, h, 20); g.moveTo(px - 8, by + h); g.lineTo(px, by + h + 14); g.lineTo(px + 8, by + h); g.fill(); g.stroke();
    g.fillStyle = '#FFFFFF'; g.fillRect(px - 7, by + h - 3, 14, 4); g.fillStyle = HUE.ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, px, by + h / 2 + 1); g.restore(); }); }
  const g = iso.g, a = S.a, CD = CITY[S.city];
  // routes
  for (const r of S.routes || []) {
    const R = ROUTES[r.id]; if (!R) continue; const u = r.u;
    const pts = sub(R.pts, u);
    g.save(); g.globalAlpha = r.fade ?? 1; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); pts.forEach((p, i) => { const s = iso.P(p[0], p[1], .25); i ? g.lineTo(...s) : g.moveTo(...s); });
    g.strokeStyle = 'rgba(251,244,230,.85)'; g.lineWidth = 11; g.stroke();
    g.setLineDash([16, 10]); g.lineDashOffset = 0; g.strokeStyle = HUE.data; g.lineWidth = 5; g.stroke(); g.setLineDash([]);
    if (u < 1) { const [x, y] = along(R.pts, u); const [px, py] = iso.P(x, y, .25); g.beginPath(); g.arc(px, py, 10, 0, TAU); g.fillStyle = HUE.data; g.fill(); g.lineWidth = 3; g.strokeStyle = HUE.ink; g.stroke(); }
    g.restore();
    if (r.numbered) R.stages.forEach(([idx], i) => { const f = fracAt(R.pts, idx); if (u + 1e-3 < f) return; const p = R.pts[idx]; const [px, py] = iso.P(p[0], p[1], .3); const k = (r.done || u >= 1) ? 1 : clamp((u - f) / .08); const rr = 20 * back(k, 2); if (rr <= 0) return; g.save(); g.globalAlpha = r.fade ?? 1; g.beginPath(); g.arc(px, py, rr, 0, TAU); g.fillStyle = r.prefix ? '#FFFCF6' : HUE.data; g.fill(); g.lineWidth = 3; g.strokeStyle = HUE.ink; g.stroke(); g.fillStyle = HUE.ink; g.font = `700 ${r.prefix ? 17 : 21}px Jost`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((r.prefix || '') + (i + 1), px, py + 1); g.restore(); });
    if (!r.quiet && !r.numbered) R.stages.forEach(([idx, title, dir], i) => { const f = fracAt(R.pts, idx); if (u + 1e-3 < f) return; const p = R.pts[idx]; const ap = clamp((u - f) / .12 + (r.done ? 1 : 0)); pin(iso, p[0], p[1], .3, { title, a: Math.max(ap, r.done ? 1 : 0), dir, up: r.up?.[i] ?? (90 + (i % 2) * 50), len: 40, ts: 20, fade: r.fade ?? 1 }); });
  }
  // ecosystem flows: one colour per kind, moving dashes, an arrowhead and a label chip on every line
  if (a.flows > .01 && S.flowSet) {
    const col = { policy: '#3E8E4E', data: '#C98A12', money: '#8A4FC4', service: '#D2552E' };
    const dash = { policy: [], data: [14, 8], money: [3, 7], service: [22, 8] };
    const bez = (s1, m, s2, q) => [(1 - q) * (1 - q) * s1[0] + 2 * (1 - q) * q * m[0] + q * q * s2[0], (1 - q) * (1 - q) * s1[1] + 2 * (1 - q) * q * m[1] + q * q * s2[1]];
    const F = (CD ? CD.FLOWS : FLOWS)[S.flowSet] || [];
    const fs = S.flowStep ?? 99, fk = S.flowK ?? 1; let ci = 0; const LBL = [];
    F.forEach(([A, B, kind, label, bend, gr = 0, lt = .5], i) => { if (fs < 99 && gr > fs) return; const curr = fs >= 99 || gr === fs; const k = curr ? (fs >= 99 ? clamp(a.flows * 2) : clamp(a.flows * fk * 1.8 - (ci++) * .25)) : 1; if (k <= 0) return; const showLab = curr && fs < 99; const s1 = iso.P(A[0], A[1], 2.5), s2 = iso.P(B[0], B[1], 2.5); const m = [(s1[0] + s2[0]) / 2, (s1[1] + s2[1]) / 2 + (bend ?? -60)]; const e = eo(k), N = 30;
      g.save(); g.globalAlpha = curr ? 1 : .22; g.strokeStyle = col[kind]; g.lineWidth = curr ? 5 : 4; g.lineCap = 'round'; g.setLineDash(dash[kind]); g.lineDashOffset = -t * 30; g.beginPath(); g.moveTo(...s1); for (let j = 1; j <= N * e * .94; j++) g.lineTo(...bez(s1, m, s2, j / N)); g.stroke(); g.setLineDash([]);
      if (k > .9) { const p1 = bez(s1, m, s2, .9), p2 = bez(s1, m, s2, .97), ang = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]); g.fillStyle = col[kind]; g.beginPath(); g.moveTo(p2[0] + Math.cos(ang) * 6, p2[1] + Math.sin(ang) * 6); g.lineTo(p2[0] - Math.cos(ang - .45) * 18, p2[1] - Math.sin(ang - .45) * 18); g.lineTo(p2[0] - Math.cos(ang + .45) * 18, p2[1] - Math.sin(ang + .45) * 18); g.closePath(); g.fill();
        if (!showLab) { g.restore(); return; } LBL.push({ s1, m, s2, lt, label, c: col[kind] }); g.restore(); return; const [lx, ly] = bez(s1, m, s2, lt); g.font = '600 22px Jost'; const w = g.measureText(label).width + 26; g.fillStyle = '#FFFFFF'; g.strokeStyle = col[kind]; g.lineWidth = 2.5; g.beginPath(); g.roundRect(lx - w / 2, ly - 18, w, 36, 18); g.fill(); g.stroke(); g.fillStyle = HUE.ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, lx, ly + 1); }
      g.restore(); });
    const RECTS = [];
    ((CD ? CD.ENTITIES : ENTITIES)[S.flowSet] || []).forEach(([P0, name, z, off = [0, 0]]) => { let [px, py] = iso.P(P0[0], P0[1], z + 1.2); px += off[0]; py += off[1]; g.save(); g.globalAlpha = clamp(a.flows * 2); g.font = '700 18px Jost'; g.letterSpacing = '2px'; const w = g.measureText(name).width + 26; g.fillStyle = HUE.ink; g.beginPath(); g.roundRect(px - w / 2, py - 32, w, 30, 5); g.fill(); g.fillStyle = '#FFFFFF'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, px, py - 16); g.restore(); RECTS.push([px - w / 2 - 6, py - 38, w + 12, 42]); });
    const hit = (r) => RECTS.some(q => r[0] < q[0] + q[2] && r[0] + r[2] > q[0] && r[1] < q[1] + q[3] && r[1] + r[3] > q[1]);
    LBL.forEach(L => { g.save(); g.font = '600 22px Jost'; const w = g.measureText(L.label).width + 26, h = 36; let best = null;
      outer: for (const dt of [0, -.1, .1, -.2, .2, -.3, .3]) for (const dy of [0, -44, 44, -88, 88]) { const t2 = Math.min(.9, Math.max(.1, L.lt + dt)); const [x, y] = bez(L.s1, L.m, L.s2, t2); const r = [x - w / 2, y - h / 2 + dy, w, h]; if (!hit(r)) { best = r; break outer; } }
      if (!best) { const [x, y] = bez(L.s1, L.m, L.s2, L.lt); best = [x - w / 2, y - h / 2, w, h]; }
      RECTS.push([best[0] - 4, best[1] - 4, best[2] + 8, best[3] + 8]);
      g.fillStyle = '#FFFFFF'; g.strokeStyle = L.c; g.lineWidth = 2.5; g.beginPath(); g.roundRect(best[0], best[1], w, h, 18); g.fill(); g.stroke(); g.fillStyle = HUE.ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(L.label, best[0] + w / 2, best[1] + h / 2 + 1); g.restore(); });
  }
  // chat bubbles (story steps): [x, y, z, text, colour]
  for (const b of S.bubbles || []) { const k = clamp((now - (S._stepT ?? 0) - (b[5] ?? .4)) / .5); if (k <= 0) continue; const [px, py] = iso.P(b[0], b[1], b[2]); const txt = b[3]; g.save(); g.globalAlpha = k; g.font = '600 21px Jost'; const w = g.measureText(txt).width + 30, h = 40, bx = px - w / 2, by = py - h - 16 - (1 - eo(k)) * 12;
    g.fillStyle = b[4] || '#FFFFFF'; g.strokeStyle = HUE.ink; g.lineWidth = 2.5; g.beginPath(); g.roundRect(bx, by, w, h, 12); g.moveTo(px - 8, by + h); g.lineTo(px, by + h + 14); g.lineTo(px + 8, by + h); g.fill(); g.stroke(); g.fillStyle = b[4] || '#FFFFFF'; g.fillRect(px - 7, by + h - 3, 14, 4);
    g.fillStyle = HUE.ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, px, by + h / 2 + 1); g.restore(); }
  // numbered story markers: [x, y, n, active]
  for (const m of S.marks || []) { const [px, py] = iso.P(m[0], m[1], .3); const on = m[3]; g.save(); g.globalAlpha = on ? 1 : .55; g.beginPath(); g.arc(px, py, on ? 22 : 16, 0, TAU); g.fillStyle = on ? HUE.data : '#FFFCF6'; g.fill(); g.lineWidth = 3; g.strokeStyle = HUE.ink; g.stroke(); g.fillStyle = HUE.ink; g.font = `700 ${on ? 22 : 17}px Jost`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(m[2]), px, py + 1); g.restore(); }
  // world pins
  for (const p of S.pins || []) { const k = clamp((now - p.t0) / 1.1); pin(iso, p.at[0], p.at[1], p.at[2] ?? .5, { title: p.title, num: p.num, unit: p.unit, dir: p.dir ?? 1, up: p.up ?? 110, len: p.len ?? 50, a: k * (p.fade ?? 1) > 0 ? k : 0, fade: p.fade ?? 1, ts: p.ts || 22, ns: p.ns || 40 }); }
  // tracked subject ring
  if (S.ringOn && S._shalini && a.shalini > .5) { const [px, py] = iso.P(S._shalini[0], S._shalini[1], 1); ring(g, px, py, Math.max(28, iso.cam.k * 1.6), a.ring ?? 1, t, S.ringTag || 'SHALINI', { color: HUE.ink }); }
  // duty-zone tint (slide: body cams). Each zone is shaded as a volume, then the officer is drawn on top in full colour
  if (a.zoneTint > .01) {
    const tint = (Z, c) => { const pts = []; Z.forEach(p => { pts.push(iso.P(p[0], p[1], 0)); pts.push(iso.P(p[0], p[1], 11)); }); const hull = pts.slice().sort((A, B) => A[0] - B[0] || A[1] - B[1]); const cr = (o, A, B) => (A[0] - o[0]) * (B[1] - o[1]) - (A[1] - o[1]) * (B[0] - o[0]); const lo = [], up = []; for (const q of hull) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); } for (const q of hull.slice().reverse()) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); } const poly = lo.slice(0, -1).concat(up.slice(0, -1)); g.save(); g.globalAlpha = a.zoneTint; g.fillStyle = c; g.beginPath(); poly.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.closePath(); g.fill(); g.restore(); };
    tint(CD?.Z3 || ZONE3, 'rgba(120,120,128,.30)'); tint(CD?.Z4 || ZONE4, 'rgba(66,128,214,.26)');
    if (S._officer) { const [ox, oy] = S._officer, [sx, sy] = iso.P(ox, oy, 0), k = iso.cam.k; g.save(); g.translate(sx, sy); g.scale(k, k); person(g, { h: 2.4, body: HUE.police, hat: 'cap', hatColor: '#2E3770', skin: '#B97B55', arm: .9 + .3 * Math.sin(t * 2) }); g.restore(); }
  }
  // body cam geofence demo: officer camera status chip
  if (a.geo > .01 && S._officer) { const [ox, oy] = S._officer, inZ = ox < (CD?.zoneX ?? 21.6), [px, py] = iso.P(ox, oy, 2.6); g.save(); g.globalAlpha = a.geo; g.font = '600 20px Jost'; const label = inZ ? 'ZONE 3 · Z3-07 RECORDING' : 'ZONE 4 · CAMERA LOCKED'; const w = g.measureText(label).width + 44; g.fillStyle = inZ ? '#EEEEF0' : '#E2ECFA'; g.strokeStyle = inZ ? '#6E6E78' : '#3D78C9'; g.lineWidth = 2; g.beginPath(); g.roundRect(px - w / 2, py - 46, w, 36, 6); g.fill(); g.stroke(); g.beginPath(); g.arc(px - w / 2 + 18, py - 28, 7, 0, TAU); g.fillStyle = inZ ? (Math.sin(t * 6) > 0 ? '#D8452F' : '#F09A8C') : '#9A9095'; g.fill(); g.fillStyle = HUE.ink; g.textBaseline = 'middle'; g.fillText(label, px - w / 2 + 32, py - 27); g.restore(); }
  // warning flags (limitations)
  if (a.warn > .01 && S.warnAt) S.warnAt.forEach(([x, y], i) => { const k = clamp(a.warn * 1.6 - i * .1); if (k <= 0) return; const [px, py] = iso.P(x, y, 0); const h = 70 * eo(k); g.save(); g.strokeStyle = HUE.ink; g.lineWidth = 2.5; g.beginPath(); g.moveTo(px, py); g.lineTo(px, py - h); g.stroke(); g.beginPath(); g.moveTo(px, py - h); g.lineTo(px + 30 * k, py - h + 11); g.lineTo(px, py - h + 22); g.closePath(); g.fillStyle = '#FBF4E6'; g.fill(); g.stroke(); g.font = '700 16px Jost'; g.fillStyle = HUE.ink; g.fillText('!', px + 7, py - h + 17); g.restore(); });
  // isotype rows
  if (S.isotype && a.iso > .01) { const I = S.isotype, m = I.n * clamp(a.iso); if (I.bg) { g.save(); g.globalAlpha = clamp(a.iso * 3); g.fillStyle = '#FBF4E6'; g.fillRect(...I.bg); g.restore(); } for (let i = 0; i < I.n; i++) { const c = i % I.cols, r = (i / I.cols) | 0, on = i < m; const pop = on ? back(clamp(m - i), 2.4) : 0; if (pop <= 0) continue; g.save(); g.translate(I.x + c * I.gap, I.y + r * I.gap); g.scale(pop, pop); if (I.kind === 'coin') coin(g, 0, 0, I.gap * 1.05); else ICON.box(g, 0, 0, I.gap * .9, I.color, 1); g.restore(); } }
}
