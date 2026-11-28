// Two separate city boards: the WASTE city and the TRAFFIC city.
// Same coordinate rules as world.js: x runs screen down-right, y screen down-left, z up.
import { tri, mix, hex, clamp, lerp, eo, back, hash, TAU, person } from './engine.js';
import { HUE, T, NEUTRAL, CARS, car, scooter, truck, building, sign, along } from './world.js';

const shade = (t3, k) => t3.map(c => hex(mix(c, k > 0 ? '#FFF7E6' : '#231A2C', Math.abs(k))));
const GRASS = tri('#CFD9A8', .25, .15), PAVE = '#E6DCC8', PAVE2 = '#DCD1BB', KERB = tri('#D9CFBD');
const GLASS = tri('#A9C3D6', .3, .25), CONC = tri('#D8CFC0'), WALL = tri('#E9DFCB', .2, .18);

// ---------- shared scenery ----------
function slab(iso, W, D) {
  const L = [[-4.2, -3.2, NEUTRAL.soil], [-3.2, -2.1, NEUTRAL.clay], [-2.1, -1.1, NEUTRAL.stone], [-1.1, -0.35, NEUTRAL.soil], [-.35, 0, NEUTRAL.board]];
  L.forEach(([z0, z1, c], i) => iso.box(0, 0, z0, W, D, z1 - z0, c, { cull: false, bias: -400 + i, layer: 0 }));
}
const flat = (iso, x0, y0, x1, y1, c, d = -200) => iso.flat([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], .01, c, { layer: 0, depth: d });
function road(iso, x0, y0, x1, y1, o = {}) {
  flat(iso, x0, y0, x1, y1, o.c || NEUTRAL.asphalt, -200);
  const horiz = (x1 - x0) > (y1 - y0);
  if (o.mark !== false) {
    if (horiz) { const m = (y0 + y1) / 2; for (let x = x0 + .6; x < x1 - 1; x += 2.6) if (!(o.skip || []).some(([a, b]) => x > a && x < b)) flat(iso, x, m - .08, x + 1.3, m + .08, '#EFE6D3', -190); }
    else { const m = (x0 + x1) / 2; for (let y = y0 + .6; y < y1 - 1; y += 2.6) if (!(o.skip || []).some(([a, b]) => y > a && y < b)) flat(iso, m - .08, y, m + .08, y + 1.3, '#EFE6D3', -190); }
  }
}
function footpath(iso, x0, y0, x1, y1) { flat(iso, x0, y0, x1, y1, PAVE, -198); }
function zebra(iso, x0, y0, x1, y1, dir) { // dir 'x' stripes run along x
  if (dir === 'x') for (let y = y0; y < y1 - .2; y += .62) flat(iso, x0, y, x1, y + .34, '#F4ECDC', -189);
  else for (let x = x0; x < x1 - .2; x += .62) flat(iso, x, y0, x + .34, y1, '#F4ECDC', -189);
}
export function tree(iso, x, y, s = 1, i = 0) {
  iso.cyl(x, y, 0, .14 * s, 1.1 * s, tri('#8A6A4E'), { n: 6 });
  const c = [tri('#9DB37A', .25, .2), tri('#8FAA6C', .25, .2), tri('#B3BF84', .25, .2)][i % 3];
  iso.sphere(x, y, 1.6 * s, .95 * s, c, { hi: false }); iso.sphere(x - .25 * s, y + .2 * s, 2.25 * s, .7 * s, shade(c, .12), { hi: false });
}
function lamp(iso, x, y, dir = 1) { iso.cyl(x, y, 0, .06, 3.2, tri('#8F8A84'), { n: 5 }); iso.box(x - .05, y - (dir > 0 ? 0 : .7), 3.15, .1, .7, .08, tri('#8F8A84')); iso.sphere(x, y + (dir > 0 ? .7 : -.7), 3.05, .14, ['#FFF2C6', '#F6E2A0', '#E3C877'], { hi: false }); }
function bench(iso, x, y) { iso.box(x, y, .35, 1.2, .4, .08, tri('#A7865F')); iso.box(x + .05, y + .05, 0, .08, .3, .35, tri('#7C6A55')); iso.box(x + 1.07, y + .05, 0, .08, .3, .35, tri('#7C6A55')); }
function pers(iso, x, y, o = {}) { iso.bill(x, y, 0, (g) => person(g, { h: o.h || 2, body: o.c || '#9A8F86', hair: '#2E2230', skin: o.skin || '#B97B55', face: o.f || 1, arm: o.arm ?? .25, hat: o.hat, hatColor: o.hatColor, apron: o.apron, tool: o.tool }), { r: 2 }); }
// apartment tower with windows, balconies on the two visible faces and roof services
function tower(iso, x, y, w, d, h, t3, o = {}) {
  const floors = Math.max(2, Math.round(h / 2.2));
  building(iso, x, y, w, d, h, t3, { win: floors, roof: shade(t3, .3) });
  const rail = shade(t3, .35);
  for (let f = 1; f < floors; f++) { const z = f * (h / floors);
    for (let c = 0; c < Math.floor(w / 2.6); c++) { const bx = x + .6 + c * 2.6; iso.box(bx, y + d, z - .05, 1.5, .45, .1, rail, { bias: 2 }); iso.box(bx, y + d + .4, z + .05, 1.5, .05, .4, rail, { bias: 3 }); }
    for (let c = 0; c < Math.floor(d / 2.6); c++) { const by = y + .6 + c * 2.6; iso.box(x + w, by, z - .05, .45, 1.5, .1, rail, { bias: 2 }); iso.box(x + w + .4, by, z + .05, .05, 1.5, .4, rail, { bias: 3 }); }
  }
  iso.cyl(x + w * .7, y + d * .3, h + .35, .55, .9, tri('#5E6E7A'), { n: 12 });
  iso.box(x + .6, y + .6, h + .35, 1.4, 1.2, 1, shade(t3, .2));
  if (o.name) sign(iso, o.name, x + .3, y + d + .02, h - .9, { size: o.ns || .7 });
}
function house(iso, x, y, w, d, h, t3, ridge = 'x') {
  iso.box(x, y, 0, w, d, h, t3, { decal: (I) => { const q = [[x + w * .35, y + d, .1], [x + w * .35 + .9, y + d, .1], [x + w * .35 + .9, y + d, 1.6], [x + w * .35, y + d, 1.6]].map(p => I.L(...p)); I.poly(q, I.col('#6B4A3A', .85)); const q2 = [[x + w, y + d * .3, 1], [x + w, y + d * .3 + .9, 1], [x + w, y + d * .3 + .9, 1.7], [x + w, y + d * .3, 1.7]].map(p => I.L(...p)); I.poly(q2, I.col('#FBF4E6', .9)); } });
  iso.roof(x, y, h, w, d, 1.3, shade(t3, -.15), { ridge, over: .2 });
}
function shop(iso, x, y, w, d, h, t3, awn) {
  iso.box(x, y, 0, w, d, h, t3, { decal: (I) => { const q = [[x + .4, y + d, .1], [x + w - .4, y + d, .1], [x + w - .4, y + d, 1.9], [x + .4, y + d, 1.9]].map(p => I.L(...p)); I.poly(q, I.col('#4E4448', .7)); } });
  iso.box(x + .2, y + d, 2.1, w - .4, .9, .12, tri(awn), { bias: 2 });
  iso.box(x, y, h, w, d, .2, shade(t3, .25));
}
function wall(iso, x0, y0, x1, y1, h = .9) { iso.box(Math.min(x0, x1), Math.min(y0, y1), 0, Math.max(.3, Math.abs(x1 - x0)), Math.max(.3, Math.abs(y1 - y0)), h, WALL); }
function bin(iso, x, y, kind, r = .35) { iso.cyl(x, y, 0, r, r * 2.3, kind === 'wet' ? T.wet : T.dry, { n: 12 }); }
function bubbleMark(iso, x, y, z, t, c) { const [sx, sy] = iso.P(x, y, z), p = (t * 1.1) % 1; iso.add(x + y + z + 9, () => { const g = iso.g; g.save(); g.globalAlpha = 1 - p; g.strokeStyle = c; g.lineWidth = 3; g.beginPath(); g.arc(sx, sy, 6 + p * 30, 0, TAU); g.stroke(); g.restore(); g.save(); g.fillStyle = c; g.beginPath(); g.arc(sx, sy, 6, 0, TAU); g.fill(); g.restore(); }, 3); }
const keep = (iso, S, id) => { iso.keep = !!(S.keep && S.keep.has(id)); };

// =====================================================================================
// WASTE CITY · 56 × 44
// =====================================================================================
export const WASTE = {
  W: 56, D: 44,
  P: { gate: [29.4, 14.6], hold: [26.2, 17], bins: [27.3, 14], feeder: [40, 8.5], ward: [52.5, 6], bot: [48.6, 13.2], towerA: [7, 6.5], society: [14, 9], houses: [13, 39], shops: [13, 28], mrf: [50.5, 31.5], biogas: [40.5, 33], publicBin: [29.2, 26.8], depot: [36.5, 17] },
  CART: [[31.6, 43], [31.6, 14.8], [31.6, 10], [36.4, 10]],
  ZONE: [[30.2, 18], [33, 18], [33, 34], [30.2, 34]],
};
WASTE.FLOWS = {
  waste: [
    [WASTE.P.society, WASTE.P.gate, 'service', 'Sorted bins at the gate', -60, 0, .45],
    [WASTE.P.gate, WASTE.P.feeder, 'service', 'Waste kept separate', -80, 0],
    [WASTE.P.feeder, WASTE.P.mrf, 'service', 'Wet → biogas · dry → sorting', 140, 0],
    [WASTE.P.gate, WASTE.P.bot, 'data', 'GPS + ✓ ↩ ✕ presses', -120, 1],
    [WASTE.P.bot, WASTE.P.society, 'data', 'Alerts · returned-bag notes · score', -150, 1, .55],
    [WASTE.P.houses, WASTE.P.bot, 'data', 'Complaints → tickets', -110, 1],
    [WASTE.P.ward, WASTE.P.publicBin, 'service', 'Ticket closed with a reply', 120, 1],
    [WASTE.P.ward, WASTE.P.society, 'money', 'Tax credit on the bill', -170, 2, .4],
    [WASTE.P.ward, WASTE.P.depot, 'money', 'Picker bonus via SWaCH', 80, 2],
    [WASTE.P.ward, WASTE.P.bot, 'policy', 'Credit rule + PMC targets', -50, 2],
  ],
};
WASTE.ENTITIES = { waste: [[WASTE.P.towerA, 'SOCIETY · RESIDENTS', 15, [40, 150]], [WASTE.P.gate, 'HOUSEKEEPING + PICKER', 2.5, [-150, 10]], [WASTE.P.feeder, 'FEEDER POINT · KARAMCHARIS', 3, [10, -60]], [WASTE.P.bot, 'PMC WHATSAPP BOT', 3.5, [60, 70]], [WASTE.P.ward, 'WARD OFFICE · PMC', 8.5, [90, -10]], [WASTE.P.mrf, 'PROCESSING', 4.5], [WASTE.P.houses, 'HOUSES + SHOPS', 4]] };

export function drawWasteCity(iso, t, S) {
  const a = S.a, P = WASTE.P;
  iso.desat = S.desat || 0; iso.keep = false;
  slab(iso, WASTE.W, WASTE.D);
  // ground: roads, lanes, footpaths, gardens
  footpath(iso, 0, 18.8, 56, 20); footpath(iso, 0, 24, 56, 25.2); footpath(iso, 29, 0, 30.2, 44); footpath(iso, 33, 0, 34.2, 44);
  road(iso, 0, 20, 56, 24, { skip: [[29.5, 34]] }); road(iso, 30.2, 0, 33, 44, { c: NEUTRAL.asphaltDark, skip: [[19, 25]] }); road(iso, 0, 33.2, 30.2, 35.6, { c: NEUTRAL.asphaltDark });
  zebra(iso, 27.4, 20, 29.2, 24, 'y'); zebra(iso, 34.4, 20, 36.2, 24, 'y');
  flat(iso, 2, 2, 28, 18.6, '#EFE6D4', -199); flat(iso, 3, 11.5, 11, 17.8, '#D7DDB2', -197); flat(iso, 36, 27, 55, 43, '#E4DACA', -199);
  // GPS alert zone on the lane
  if (a.zones > .01) iso.add(-100, () => { const g = iso.g; g.save(); g.globalAlpha = a.zones; g.beginPath(); WASTE.ZONE.forEach((p, i) => { const s = iso.P(p[0], p[1], .05); i ? g.lineTo(...s) : g.moveTo(...s); }); g.closePath(); g.fillStyle = 'rgba(227,168,58,.16)'; g.fill(); g.setLineDash([12, 8]); g.lineDashOffset = -t * 20; g.strokeStyle = HUE.data; g.lineWidth = 3; g.stroke(); g.restore(); }, 0);

  // ---------- the society: Green Meadows CHS ----------
  keep(iso, S, 'society');
  wall(iso, 2, 2, 28, 2.3); wall(iso, 2, 2, 2.3, 18.6); wall(iso, 2, 18.3, 28, 18.6); wall(iso, 27.7, 2, 28, 12.6); wall(iso, 27.7, 16.6, 28, 18.6);
  tower(iso, 3.5, 3.2, 7, 6.5, 15, T.citizen, { name: 'A-WING', ns: .8 });
  tower(iso, 12.5, 3.2, 6.5, 6.5, 12.5, shade(T.citizen, .12), { name: 'B-WING', ns: .8 });
  tower(iso, 20.8, 3.2, 5.6, 6, 10, shade(T.citizen, -.06), { name: 'C-WING', ns: .7 });
  iso.box(4, 12.4, 0, 3.6, 2.6, 2.4, CONC, { decal: (I) => { const q = [[4.6, 15, .1], [5.6, 15, .1], [5.6, 15, 1.6], [4.6, 15, 1.6]].map(p => I.L(...p)); I.poly(q, I.col('#6B4A3A', .8)); } });
  sign(iso, 'OFFICE', 4.2, 15.02, 1.9, { size: .45 });
  [[13.2, 15.4, 0], [16.4, 15.4, 2], [19.6, 15.4, 4]].forEach(([x, y, i]) => car(iso, x, y, Math.PI / 2, CARS[i % 5], 2.3));
  [[9, 13], [10.4, 16.5], [24, 12], [8.2, 17]].forEach(([x, y], i) => tree(iso, x, y, .9, i)); bench(iso, 6, 16.6);
  // gate, holding area, floor bins
  iso.box(27.6, 12.4, 0, .45, .45, 2.2, CONC); iso.box(27.6, 16.4, 0, .45, .45, 2.2, CONC); iso.box(27.6, 12.4, 2.2, .45, 4.45, .35, CONC); sign(iso, 'GREEN MEADOWS CHS', 27.3, 17.5, 2.35, { plane: 'yz', size: .42 });
  keep(iso, S, 'waste');
  iso.box(24.6, 15.8, 0, 2.6, 2.2, 1.3, tri('#B9AE9C'), { decal: (I) => { const q = [[24.6, 18, .2], [27.2, 18, .2], [27.2, 18, 1.1], [24.6, 18, 1.1]].map(p => I.L(...p)); I.poly(q, I.col('#8E8476', .6)); } });
  sign(iso, 'HOLDING AREA', 24.7, 18.02, 1.45, { size: .32 });
  if ((a.returned ?? 0) > .01) for (let i = 0; i < 2; i++) iso.sphere(25.4 + i * .9, 17.2, 1.75, .38 * back(clamp(a.returned * 1.5 - i * .3), 2), tri(i ? '#6E9A4A' : '#2F7FB0'), { hi: false });
  [[26.6, 13.3, 'wet'], [26.6, 14.2, 'dry'], [25.8, 13.3, 'wet'], [25.8, 14.2, 'dry']].forEach(([x, y, k]) => bin(iso, x, y, k, .32));

  // ---------- houses and small shops on the lower lanes ----------
  keep(iso, S, 'homes');
  [[2.5, 36.6, 4.6, 5, 3, 0], [8.2, 36.6, 4.2, 5.2, 3.4, 1], [13.6, 36.6, 4.6, 5, 2.8, 2], [19.2, 36.6, 4.4, 5.2, 3.2, 3], [24.4, 36.6, 4.4, 5, 3, 4]].forEach(([x, y, w, d, h, i]) => { house(iso, x, y, w, d, h, shade(T.citizen, [-.1, .1, .02, .16, -.04][i]), i % 2 ? 'y' : 'x'); bin(iso, x + .6, y - .5, 'wet', .26); bin(iso, x + 1.3, y - .5, 'dry', .26); });
  [[2.5, 26, 5, 4, 3.4, '#E3A83A'], [8.3, 26, 5, 4, 3.2, '#4FA3D9'], [14.1, 26, 5, 4, 3.6, '#E07A5F'], [19.9, 26, 5, 4, 3.3, '#2C9A90']].forEach(([x, y, w, d, h, c]) => shop(iso, x, y, w, d, h, tri('#E2D6C2'), c));
  sign(iso, 'SHOPS', 2.7, 30.02, 2.9, { size: .45 });
  // public bin at the corner (overflowing until a ticket closes it)
  keep(iso, S, 'publicbin');
  iso.box(28.3, 26.2, 0, 1.6, 1.1, 1.5, T.civic); const over = 1 - (a.binFixed ?? 0);
  for (let i = 0; i < 6; i++) { const r = .32 * over; if (r > .05) iso.sphere(28.2 + (i % 3) * .7, 25.8 + (i > 2 ? 1.8 : 0), .3, r, tri(['#3A3533', '#6E9A4A', '#2F7FB0'][i % 3]), { hi: false }); }
  [[3, 31.8], [11, 31.8], [19, 31.8], [27, 31.8]].forEach(([x, y], i) => tree(iso, x, y, .8, i));

  // ---------- feeder point: pad, skip, wet/dry bays, karamcharis at work ----------
  keep(iso, S, 'feeder');
  const [fx, fy] = P.feeder;
  iso.box(fx - 5, fy - 5, 0, 10.5, 9.5, .16, CONC);
  iso.box(fx - 4.4, fy - 4.4, .16, 4.4, 2.6, 1.8, tri('#5E6B66'), { decal: (I) => { const q = [[fx - 4.4, fy - 1.8, .6], [fx, fy - 1.8, .6], [fx, fy - 1.8, 1.4], [fx - 4.4, fy - 1.8, 1.4]].map(v => I.L(...v)); I.poly(q, I.col('#4B5752', .9)); } });
  for (let i = 0; i < 8; i++) iso.sphere(fx - 4 + (i % 4) * 1.05, fy - 3.8 + (i > 3 ? 1.1 : 0), 2.05, .45, (S.mixedWaste ?? 0) && i % 2 ? T.dry : T.wet, { hi: false });
  iso.box(fx + .8, fy - 4.4, .16, 2.2, 2, 1.3, T.wet); iso.box(fx + 3.2, fy - 4.4, .16, 2.2, 2, 1.3, T.dry);
  sign(iso, 'WET', fx + 1, fy - 2.38, .55, { size: .45 }); sign(iso, 'DRY', fx + 3.4, fy - 2.38, .55, { size: .45 });
  [[fx - 3.4, fy + 1, .5], [fx - 2.2, fy + 2.1, .44]].forEach(([x, y, r], i) => iso.sphere(x, y, r + .16, r, i % 2 ? T.dry : T.wet, { hi: false }));
  sign(iso, 'FEEDER POINT', fx - 4.8, fy + 4.52, 1, { size: .85 });
  [[fx + 1.8, fy - .2, 1], [fx - .8, fy + .8, -1], [fx + .6, fy + 2.8, 1]].forEach(([x, y, f], i) => pers(iso, x, y, { c: '#7A6C5E', skin: '#A86F4C', apron: '#C9B98E', f, arm: .5 + .45 * Math.sin(t * 2.2 + i * 1.7), tool: (g2, ex, ey, h) => { g2.strokeStyle = '#6B5A3E'; g2.lineWidth = .05 * h; g2.beginPath(); g2.moveTo(ex, ey); g2.lineTo(ex + .32 * h, ey + .34 * h); g2.stroke(); g2.strokeStyle = '#C9A867'; g2.lineWidth = .11 * h; g2.beginPath(); g2.moveTo(ex + .26 * h, ey + .36 * h); g2.lineTo(ex + .42 * h, ey + .3 * h); g2.stroke(); } }));
  keep(iso, S, 'civic'); truck(iso, fx + 3.6, fy + 2.6, Math.PI / 2, T.civic);
  // SWaCH cart depot
  keep(iso, S, 'waste'); iso.box(35, 15.6, 0, 4, 2.6, 2, tri('#C9B98E'), { decal: (I) => { const q = [[35.6, 18.2, .1], [37.6, 18.2, .1], [37.6, 18.2, 1.6], [35.6, 18.2, 1.6]].map(v => I.L(...v)); I.poly(q, I.col('#5E5248', .8)); } }); sign(iso, 'SWaCH', 35.2, 18.22, 1.75, { size: .42 });

  // ---------- ward office + PMC WhatsApp bot ----------
  keep(iso, S, 'civic');
  tower(iso, 49.5, 2.5, 6, 7, 8, T.civic, { name: 'WARD OFFICE', ns: .55 });
  iso.cyl(48.8, 9.8, 0, .07, 4.5, tri('#8F8A84'), { n: 5 }); iso.box(48.8, 9.8, 3.6, .05, 1.3, .8, tri('#F2994A'));
  keep(iso, S, 'data');
  iso.box(47.4, 12.2, 0, 2.6, 2.2, 2.4, T.data, { decal: (I) => { for (let i = 0; i < 2; i++) { const q = [[47.7 + i * 1.1, 14.4, .4], [48.4 + i * 1.1, 14.4, .4], [48.4 + i * 1.1, 14.4, 2], [47.7 + i * 1.1, 14.4, 2]].map(p => I.L(...p)); I.poly(q, I.col('#7A5A1E', .5)); } } });
  iso.cyl(48.7, 13.3, 2.4, .06, 1.6, tri('#8F8A84'), { n: 5 }); bubbleMark(iso, 48.7, 13.3, 4.1, t, '#25D366');
  sign(iso, 'PMC BOT', 47.5, 14.42, 2.1, { size: .42 });

  // ---------- processing: biogas + dry-waste sorting shed ----------
  keep(iso, S, 'process');
  iso.cyl(40.5, 33, 0, 2.4, 2.4, T.wet, { n: 28 }); iso.sphere(40.5, 33, 2.9, 1.9, T.wet); iso.cyl(43.6, 31.2, 0, .5, 3.6, tri('#9A938A'), { n: 10 });
  sign(iso, 'BIOGAS', 38.4, 35.42, 1, { size: .6 });
  iso.box(46, 27.8, 0, 9, 7.4, 3.4, T.dry, { decal: (I) => { const q = [[47.5, 35.2, .1], [50.5, 35.2, .1], [50.5, 35.2, 2.6], [47.5, 35.2, 2.6]].map(v => I.L(...v)); I.poly(q, I.col('#2B5E80', .7)); } }); iso.roof(46, 27.8, 3.4, 9, 7.4, 1.6, shade(T.dry, -.18), { ridge: 'x', over: .3 });
  sign(iso, 'DRY-WASTE SORTING', 46.3, 35.22, 3, { size: .5 });
  [[38, 39.5], [42, 39.5], [46, 39.5], [50, 39.5]].forEach(([x, y], i) => iso.box(x, y, 0, 2.6, 2.4, .5, tri(i % 2 ? '#8C6E4E' : '#A98462')));
  sign(iso, 'COMPOST', 38.2, 41.92, .55, { size: .5 });

  // ---------- street trees + lamps ----------
  iso.keep = false;
  for (let x = 3; x < 55; x += 6.5) { if (x > 27 && x < 35) continue; tree(iso, x, 19.4, .75, x | 0); lamp(iso, x + 3, 24.6, -1); }
  for (let y = 27; y < 43; y += 5) tree(iso, 34.6, y, .7, y | 0);

  // ---------- moving things ----------
  if (a.traffic > .01) {
    for (let i = 0; i < 4; i++) { const u = ((t * .03 + i / 4) % 1); car(iso, lerp(-2, 58, u), 21, 0, CARS[i % 5]); }
    for (let i = 0; i < 3; i++) { const u = ((t * .028 + i / 3 + .4) % 1); car(iso, lerp(58, -2, u), 23, Math.PI, CARS[(i + 2) % 5]); }
    for (let i = 0; i < 3; i++) { const u = ((t * .04 + i / 3) % 1); scooter(iso, lerp(58, -2, u), 22.4, Math.PI, NEUTRAL.car, '#9A8F86'); }
    keep(iso, S, 'civic'); { const u = (t * .018) % 1; truck(iso, lerp(-3, 32, u), 34.4, 0, T.civic); if (a.cartTag > .01) bubbleMark(iso, lerp(-3, 32, u), 34.4, 2.6, t, HUE.data); }
  }
  // SWaCH cart + Lata: fixed by the story, else loops on the lane
  keep(iso, S, 'waste');
  const cu = S.cartU ?? (.5 - .5 * Math.cos(t * .12));
  const [cx, cy, ch] = along(WASTE.CART, cu);
  iso.push(cx, cy, 0, ch); iso.box(-.9, -.5, .3, .9, 1, .7, T.wet); iso.box(0, -.5, .3, .9, 1, .7, T.dry); iso.cyl(-.6, -.55, 0, .25, .06, tri('#3A3236'), { axis: 'y', n: 10 }); iso.pop();
  pers(iso, cx - Math.cos(ch) * 1.5, cy - Math.sin(ch) * 1.5, { c: '#2E4E7E', skin: '#A86F4C', apron: '#C9B98E', hat: 'cap', hatColor: '#2E4E7E' });
  if (a.cartTag > .01) bubbleMark(iso, cx, cy, 1.6, t, HUE.data);
  // housekeeping (Raju) at the gate
  keep(iso, S, 'society'); pers(iso, 28.6, 13.8, { c: '#8E9399', f: -1, arm: S.handover ? .9 + .3 * Math.sin(t * 3) : .2 });
  // residents
  iso.keep = false; [[8, 18.9], [18, 18.95], [40, 24.6], [22, 24.6], [12, 33]].forEach(([x, y], i) => pers(iso, x + Math.sin(t * .3 + i) * .6, y, { c: ['#C9A48E', '#9A8F86', '#B3A38C', '#8FA3A8', '#C79A7A'][i], f: i % 2 ? 1 : -1 }));
  iso.keep = false; iso.flush(); iso.desat = 0;
}

// =====================================================================================
// TRAFFIC CITY · 60 × 48
// =====================================================================================
export const TRAFFIC = {
  W: 60, D: 48,
  P: { J1: [16.5, 24.5], J2: [43.5, 24.5], cam1: [12.6, 20.4], signal1: [19.6, 21.4], chowky3: [21, 18], chowky4: [48, 29.5], control: [6.5, 6], evidence: [5.5, 15], parivahan: [26, 6.5], rto: [35.5, 6.5], insurer: [51.5, 5.5], fuel: [53, 17.5], pmc: [6, 42], home: [6, 33], pothole: [34, 24.1], board: [11.4, 28.6] },
  Z3: [[.3, .3], [30, .3], [30, 47.7], [.3, 47.7]], Z4: [[30, .3], [59.7, .3], [59.7, 47.7], [30, 47.7]], zoneX: 30,
};
const TP = TRAFFIC.P;
TRAFFIC.FLOWS = {
  mobility: [
    [TP.control, TP.chowky3, 'policy', 'Duty zone + camera Z3-07', -70, 0],
    [TP.chowky3, TP.home, 'service', 'Recorded stop', 120, 0, .6],
    [TP.cam1, TP.parivahan, 'data', 'Plate read at the red light', -120, 1],
    [TP.chowky3, TP.evidence, 'data', 'Footage uploaded at end of duty', -60, 1, .5],
    [TP.evidence, TP.parivahan, 'data', 'Evidence linked to the challan', -90, 1],
    [TP.parivahan, TP.home, 'data', 'Challan to the rider · Driving Score', 180, 1, .62],
    [TP.parivahan, TP.rto, 'data', 'Score at renewal / retest', -60, 2],
    [TP.parivahan, TP.insurer, 'data', 'Score zone only', -90, 2],
    [TP.insurer, TP.home, 'money', 'Premium −20% … +50%', 220, 2, .72],
    [TP.fuel, TP.home, 'money', '₹1/L cashback (Gold)', 170, 2, .6],
    [TP.parivahan, TP.pmc, 'data', 'Crash + pothole hotspots', 200, 3, .35],
    [TP.pmc, TP.pothole, 'service', 'Repair within 72 h', -110, 3],
  ],
};
TRAFFIC.ENTITIES = { mobility: [[TP.home, 'RIDERS (SHALINI)', 4, [-40, -40]], [TP.chowky3, 'TRAFFIC POLICE · ZONE 3', 3], [TP.control, 'CONTROL ROOM', 9], [TP.evidence, 'EVIDENCE PLATFORM', 4.5, [-30, 20]], [TP.parivahan, 'PARIVAHAN', 7.5], [TP.rto, 'RTO', 8.5], [TP.insurer, 'INSURER', 18], [TP.fuel, 'FUEL PUMP', 4.5], [TP.pmc, 'PMC ROADS', 7.5, [0, 20]], [TP.pothole, 'ROAD', 1]] };

export function drawTrafficCity(iso, t, S) {
  const a = S.a;
  iso.desat = S.desat || 0; iso.keep = false;
  slab(iso, TRAFFIC.W, TRAFFIC.D);
  // footpaths + roads
  footpath(iso, 0, 20.8, 60, 22); footpath(iso, 0, 27, 60, 28.2); footpath(iso, 12.8, 0, 14, 48); footpath(iso, 19, 0, 20.2, 48); footpath(iso, 39.8, 0, 41, 48); footpath(iso, 46, 0, 47.2, 48);
  road(iso, 0, 22, 60, 27, { skip: [[12, 21.5], [39, 48.5]] }); road(iso, 14, 0, 19, 48, { skip: [[20.5, 28.5]] }); road(iso, 41, 0, 46, 48, { skip: [[20.5, 28.5]] });
  zebra(iso, 11.6, 22, 13.6, 27, 'y'); zebra(iso, 19.4, 22, 21.4, 27, 'y'); zebra(iso, 14, 19.6, 19, 21.6, 'x'); zebra(iso, 14, 27.4, 19, 29.4, 'x');
  zebra(iso, 38.6, 22, 40.6, 27, 'y'); zebra(iso, 46.4, 22, 48.4, 27, 'y');
  flat(iso, 22, 29.5, 38, 34, '#D7DDB2', -197);
  // pothole
  keep(iso, S, 'pmc');
  if ((a.repair ?? 0) < .95) iso.add(-150, () => { const g = iso.g, [sx, sy] = iso.P(TP.pothole[0], TP.pothole[1], .02), R = 1.1 * (1 - (a.repair ?? 0)) * iso.cam.k; if (R < 1) return; g.save(); g.fillStyle = iso.col('#5E5750'); g.beginPath(); g.ellipse(sx, sy, R, R * .55, 0, 0, TAU); g.fill(); g.fillStyle = iso.col('#8FB2C4', .8); g.beginPath(); g.ellipse(sx - R * .1, sy - R * .05, R * .55, R * .28, 0, 0, TAU); g.fill(); g.restore(); }, 0);
  if ((a.repair ?? 0) > .05) { iso.cone(TP.pothole[0] - 1.4, TP.pothole[1] + .3, 0, .25, .8, tri('#F28C38'), { n: 8 }); iso.cone(TP.pothole[0] + 1.4, TP.pothole[1] + .3, 0, .25, .8, tri('#F28C38'), { n: 8 }); pers(iso, TP.pothole[0] + .3, TP.pothole[1] + 1, { c: HUE.civic, arm: .8 + .4 * Math.sin(t * 3) }); }
  // zones
  if (a.zones > .01) {
    iso.keep = true;
    for (const [Z, name, on] of [[TRAFFIC.Z3, 'ZONE 3', 1], [TRAFFIC.Z4, 'ZONE 4', 0]]) {
      iso.add(-100, () => { const g = iso.g; g.save(); g.globalAlpha = a.zones; g.beginPath(); Z.forEach((p, i) => { const s = iso.P(p[0], p[1], .05); i ? g.lineTo(...s) : g.moveTo(...s); }); g.closePath(); g.setLineDash([14, 9]); g.lineDashOffset = -t * 20; g.strokeStyle = on ? HUE.police : '#3D78C9'; g.lineWidth = 3; g.stroke(); g.restore(); }, 0);
      iso.text3(name, Z[3][0] + 2, Z[3][1] - 1.4, .06, { plane: 'xy', size: 2.2, tri: on ? T.police : tri('#3D78C9'), weight: 700, a: a.zones, depth: -99, layer: 0 });
    }
  }

  // ---------- police: control room, evidence platform, chowkies with camera docks ----------
  keep(iso, S, 'police');
  tower(iso, 2, 2, 9, 8, 9, T.police, { name: 'CONTROL ROOM', ns: .7 }); iso.cyl(9.5, 3.5, 9.35, .08, 3, tri('#8F8A84'), { n: 5 });
  keep(iso, S, 'evidence');
  iso.box(2.5, 12.5, 0, 6.5, 5, 3.6, T.data, { decal: (I) => { for (let i = 0; i < 5; i++) { const q = [[3 + i * 1.2, 17.5, .5], [3.7 + i * 1.2, 17.5, .5], [3.7 + i * 1.2, 17.5, 3], [3 + i * 1.2, 17.5, 3]].map(p => I.L(...p)); I.poly(q, I.col('#7A5A1E', .5)); } } });
  sign(iso, 'EVIDENCE', 2.8, 17.52, 3.25, { size: .55 });
  keep(iso, S, 'police');
  for (const [x, y, lab] of [[21, 17.2, 'ZONE 3'], [48, 29.2, 'ZONE 4']]) { iso.box(x, y, 0, 2.6, 2.4, 2.4, T.police); iso.box(x - .25, y - .25, 2.4, 3.1, 2.9, .28, shade(T.police, .3)); sign(iso, lab, x + .1, y + 2.42, 1.7, { size: .38 }); iso.box(x + 2.7, y + .4, 0, .6, 1.6, 1.3, tri('#3A3236')); }
  // ---------- systems: Parivahan, RTO ----------
  keep(iso, S, 'data');
  iso.box(22, 2.5, 0, 9, 7.5, 6.5, T.data, { decal: (I) => { for (let i = 0; i < 6; i++) { const q = [[22.6 + i * 1.4, 10, .8], [23.4 + i * 1.4, 10, .8], [23.4 + i * 1.4, 10, 5.4], [22.6 + i * 1.4, 10, 5.4]].map(p => I.L(...p)); I.poly(q, I.col('#7A5A1E', .5)); } } });
  sign(iso, 'PARIVAHAN', 22.3, 10.02, 5.9, { size: .9 });
  keep(iso, S, 'rto');
  tower(iso, 32.5, 2.5, 7, 7.5, 7.5, T.civic, { name: 'RTO', ns: 1.1 });
  iso.box(32.5, 12, 0, 6.5, 5, .1, tri('#B8AFA2')); for (let i = 0; i < 4; i++) iso.cone(33.3 + i * 1.6, 14.5, .1, .2, .6, tri('#F28C38'), { n: 8 });
  // ---------- insurer + fuel pump ----------
  keep(iso, S, 'insurer');
  building(iso, 48.5, 2.5, 7, 7, 17, GLASS, { win: 8, winColor: '#E3EEF5', roof: shade(GLASS, .3) }); sign(iso, 'INSURER', 48.8, 9.52, 15.6, { size: .75 });
  keep(iso, S, 'fuel');
  iso.box(49, 15, 0, 9, 5.2, .18, tri('#DCD3C4')); iso.box(49.3, 15.3, 3, 8.4, 4.6, .45, tri('#E9EEF0'), { decal: (I) => { const q = [[49.3, 19.9, 3.05], [57.7, 19.9, 3.05], [57.7, 19.9, 3.4], [49.3, 19.9, 3.4]].map(p => I.L(...p)); I.poly(q, I.col(HUE.data, .95)); } });
  [[50.2, 16], [56.8, 16], [50.2, 19.2], [56.8, 19.2]].forEach(([x, y]) => iso.cyl(x, y, 0, .13, 3, tri('#DCD3C4'), { n: 6 })); [[52.5, 17.2], [54.8, 17.2]].forEach(([x, y]) => iso.box(x, y, .18, .8, .9, 1.4, tri('#E9EEF0')));
  sign(iso, 'FUEL', 49.5, 19.95, 3.08, { size: .4 }); scooter(iso, 53.6, 18.6, 0, NEUTRAL.car, '#9A8F86');
  // ---------- PMC roads ----------
  keep(iso, S, 'pmc');
  tower(iso, 2, 38, 8.5, 7.5, 6.5, T.civic, { name: 'PMC ROADS', ns: .65 }); truck(iso, 11, 45.5, 0, T.civic);
  // ---------- homes (Shalini's lane) + apartments + offices ----------
  keep(iso, S, 'homes');
  [[2, 29.5, 4.4, 4.6, 3, 0], [7, 29.5, 4.4, 4.6, 3.4, 1], [2, 34.2, 4.6, 3.4, 2.8, 2], [7.3, 34.2, 4.2, 3.4, 3.2, 3]].forEach(([x, y, w, d, h, i]) => house(iso, x, y, w, d, h, shade(T.citizen, [0, .14, -.08, .08][i]), i % 2 ? 'y' : 'x'));
  iso.keep = false;
  tower(iso, 22, 35.5, 6.5, 6.5, 11, tri('#D9CCB8')); tower(iso, 30.5, 35.5, 6.5, 6.5, 13, tri('#CFC1AB')); tower(iso, 22, 43, 15, 4, 5, tri('#E0D4C1'));
  tower(iso, 48.5, 31, 9, 6.5, 8, tri('#D4C7B3')); [[48.5, 39.5, 4.2, 5, 3.4, '#E07A5F'], [53.2, 39.5, 4.5, 5, 3.2, '#4FA3D9']].forEach(([x, y, w, d, h, c]) => shop(iso, x, y, w, d, h, tri('#E2D6C2'), c));
  // park
  [[24, 31], [28, 32.6], [32, 30.6], [36, 32.4]].forEach(([x, y], i) => tree(iso, x, y, 1, i)); bench(iso, 29.5, 30.4);
  // junction scorecard board
  keep(iso, S, 'pmc'); iso.cyl(TP.board[0], TP.board[1], 0, .08, 2.2, tri('#8F8A84'), { n: 5 }); iso.box(TP.board[0] - .1, TP.board[1] - 1.4, 2.2, .2, 2.8, 1.6, tri('#F4EFE6')); sign(iso, 'JUNCTION SCORE', TP.board[0] + .12, TP.board[1] - 1.3, 3.4, { plane: 'yz', size: .28 });
  // signals + junction cameras
  keep(iso, S, 'junction');
  const phase = (t % 12) / 12, red = S.redLight ? 0 : (phase < .45 ? 0 : phase < .55 ? 1 : 2);
  for (const [sx, sy, r] of [[TP.signal1[0], TP.signal1[1], red], [46.6, 21.4, (red + 2) % 3]]) { iso.cyl(sx, sy, 0, .1, 3.8, NEUTRAL.stone, { n: 6 }); iso.box(sx - .3, sy - .25, 3.5, .6, .5, 1.3, ['#3A3236', '#2E272A', '#221C1F']); ['#E0533F', '#E3A83A', '#5BB45A'].forEach((c, i) => iso.sphere(sx + .32, sy, 4.55 - i * .4, .15, i === r ? [c, c, c] : ['#4A4144', '#4A4144', '#4A4144'], { bias: 3, hi: false })); }
  if (S.redLight) { const [qx, qy] = iso.P(TP.signal1[0] + .32, TP.signal1[1], 4.55), p = (t * .9) % 1; iso.add(60, () => { const g = iso.g; g.save(); g.strokeStyle = '#E0533F'; g.globalAlpha = 1 - p; g.lineWidth = 3; g.beginPath(); g.arc(qx, qy, 8 + p * 34, 0, TAU); g.stroke(); g.restore(); }, 3); }
  keep(iso, S, 'camera');
  { const [cx, cy] = TP.cam1; iso.cyl(cx, cy, 0, .1, 4.2, NEUTRAL.stone, { n: 6 }); iso.box(cx - .2, cy - .2, 4.2, .9, .45, .45, T.data); if (S.flash) bubbleMark(iso, cx + .5, cy, 4.4, t, HUE.data); }
  // street trees + lamps
  iso.keep = false;
  for (let x = 3; x < 58; x += 7) { if ((x > 11 && x < 22) || (x > 38 && x < 49)) continue; tree(iso, x, 20.4, .75, x | 0); lamp(iso, x + 3.5, 28.6, -1); }

  // ---------- moving things ----------
  if (S.redLight) { // queue waits at the red, Shalini rides through
    for (let i = 0; i < 4; i++) car(iso, 10.6 - i * 2.8, 23.2, 0, CARS[i % 5]);
    for (let i = 0; i < 3; i++) car(iso, 22.6 + i * 2.8, 25.8, Math.PI, CARS[(i + 2) % 5]);
    for (let i = 0; i < 3; i++) { const u = ((t * .035 + i / 3) % 1); car(iso, 15.5, lerp(-2, 50, u), Math.PI / 2, CARS[(i + 1) % 5], 2.1); }
  } else if (a.traffic > .01) {
    for (let i = 0; i < 6; i++) { const u = ((t * .028 + i / 6) % 1); car(iso, lerp(-2, 62, u), 23.2, 0, CARS[i % 5]); }
    for (let i = 0; i < 5; i++) { const u = ((t * .026 + i / 5 + .3) % 1); car(iso, lerp(62, -2, u), 25.8, Math.PI, CARS[(i + 2) % 5]); }
    for (let i = 0; i < 3; i++) { const u = ((t * .03 + i / 3) % 1); car(iso, 15.5, lerp(-2, 50, u), Math.PI / 2, CARS[(i + 1) % 5], 2.1); car(iso, 44.5, lerp(50, -2, u), -Math.PI / 2, CARS[(i + 3) % 5], 2.1); }
    for (let i = 0; i < 5; i++) { const u = ((t * .042 + i / 5 + .5) % 1); scooter(iso, lerp(62, -2, u), 25.2 + (i % 2) * .5, Math.PI, NEUTRAL.car, '#9A8F86'); }
  }
  // Shalini
  if (a.shalini > .01) { keep(iso, S, 'shalini'); const x = S.redLight ? lerp(4, 30, (t * .07) % 1) : (S.shaliniAt ? S.shaliniAt[0] : lerp(-2, 62, (t * .04) % 1)), y = S.shaliniAt ? S.shaliniAt[1] : 23.6; scooter(iso, x, y, 0, T.citizen, HUE.citizen); S._shalini = [x, y]; }
  // officer: at the Zone 3 chowky, walking across the zone line, or at a stop
  if (a.officer > .01) {
    keep(iso, S, 'police');
    let ox = 23.6, oy = 20.4;
    if (S.officerWalk) { const u = .5 - .5 * Math.cos(t * .3); ox = lerp(22, 39, u); oy = 27.6; }
    if (S.stopScene) { ox = 25.2; oy = 21.4; scooter(iso, 26.4, 22.6, Math.PI * .1, NEUTRAL.car, '#B3A38C'); pers(iso, 26.8, 21.5, { c: '#B3A38C', f: -1 }); }
    pers(iso, ox, oy, { h: 2.3, c: HUE.police, hat: 'cap', hatColor: '#2E3770', arm: .9 + .3 * Math.sin(t * 2) });
    S._officer = [ox, oy];
  }
  iso.keep = false; iso.flush(); iso.desat = 0;
}

// rupee coin for the isotype (tax bill slide)
export function coin(g, x, y, s) {
  g.save(); g.translate(x, y);
  g.beginPath(); g.ellipse(0, s * .12, s * .42, s * .2, 0, 0, TAU); g.fillStyle = '#B9862A'; g.fill();
  g.fillRect(-s * .42, -s * .02, s * .84, s * .14);
  g.beginPath(); g.ellipse(0, -s * .02, s * .42, s * .2, 0, 0, TAU); g.fillStyle = '#E8B84A'; g.fill(); g.lineWidth = s * .04; g.strokeStyle = '#C9952F'; g.stroke();
  g.fillStyle = '#9A6B17'; g.font = `700 ${s * .26}px Jost`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.scale(1, .55); g.fillText('₹', 0, -s * .04 / .55); g.restore();
  g.restore();
}
