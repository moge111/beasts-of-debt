// Maps are carved from solid terrain with a small builder, then drawn as pixel tiles.
// Cells: T forest, # wall, g ground, p path, c cobble, b boards, d soil, f floor, w water, l lava, H house, 1-3 floodwater
const T = 16;
const THEMES = {
  meadow: { g: '#7fae54', p: '#d2b27c', w: '#4a9ad0', tree: ['#3f7a42', '#4f8f48', '#5f9a4a'], trunk: '#6a4630', wall: '#8a7a6a', f: '#a89878', dark: 0, mote: '#fff6b0', sky: ['#8fd0ee', '#c8ecf0', '#f6f0c8'], hill: '#5f9a58', flora: ['#f2f2f2', '#f0c040', '#e86a7a'] },
  marsh:  { g: '#6a8a5a', p: '#a08a62', w: '#3f6a6a', tree: ['#38584a', '#486a4a', '#5a6a42'], trunk: '#4a3a34', wall: '#6a6a5a', f: '#8a8a6a', dark: .18, mote: '#b8ff90', sky: ['#5a7a8a', '#8aa898', '#c8c8a0'], hill: '#4a6a52', flora: ['#c8a0d8', '#a8c860', '#d8d0b0'] },
  coast:  { g: '#8ab060', p: '#dcc698', c: '#a8a29a', w: '#3a86b8', tree: ['#3a7058', '#4a8258', '#5a8a50'], trunk: '#6a4a3a', wall: '#8a8a90', f: '#a8a08a', dark: 0, mote: '#ffffff', sky: ['#7ab8e0', '#b8dcea', '#f0e4d0'], hill: '#4a7a88', flora: ['#ffffff', '#e88aa0', '#f0c040'] },
  ash:    { g: '#7a6a66', p: '#a08a7a', w: '#5a6a7a', tree: ['#4a3a42', '#54404a', '#5a4a4a'], trunk: '#3a2a30', wall: '#6a5258', f: '#8a7a70', dark: .14, mote: '#ff9a4a', sky: ['#4a3450', '#a0545a', '#f0a060'], hill: '#5a3a48', flora: ['#c8b0a0', '#d86a3a', '#a89890'] },
  gold:   { g: '#a8a878', p: '#e0cc98', c: '#cdb98c', w: '#5aa8c8', tree: ['#7a8a3a', '#8a9a42', '#9aa04a'], trunk: '#7a5a3a', wall: '#d8b45a', f: '#d8c088', dark: 0, mote: '#ffe890', sky: ['#f0c070', '#f8dca0', '#fff2d0'], hill: '#c89a50', flora: ['#ffffff', '#f0c040', '#e8a040'] },
  barrow: { g: '#6a6474', p: '#7a7484', w: '#3a4a6a', tree: [], wall: '#5e566e', f: '#7d7688', dark: .55, mote: '#c0a0ff', sky: ['#1e1830', '#34284a', '#4a3a5a'], hill: '#2a2240', flora: [] },
  drowned:{ g: '#5a7a80', p: '#6a8a90', w: '#2a5a78', tree: [], wall: '#4e6a78', f: '#7a969a', dark: .48, mote: '#a0f0ff', sky: ['#12283a', '#1e4458', '#34687a'], hill: '#1a3a4e', flora: [] },
  vault:  { g: '#a08a5a', p: '#b89a5a', w: '#8a6a2a', tree: [], wall: '#8a6a34', f: '#b49a68', dark: .42, mote: '#ffe070', sky: ['#2a1a18', '#5a3a1e', '#a87428'], hill: '#4a2e1a', flora: [] },
};
const OPEN = 'gpcbdf';
const seeded = s => () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0, ((s ^ s >>> 13) >>> 0) / 4294967296);

class MapB {
  constructor(id, w, h, base, theme, name, music) {
    Object.assign(this, { id, w, h, theme, name, music, g: new Array(w * h).fill(base), ents: [], exits: [], houses: [], deco: {} });
    this.rng = seeded(id.split('').reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7));
  }
  at(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? '#' : this.g[y * this.w + x]; }
  set(x, y, c) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.g[y * this.w + x] = c; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); return this; }
  blob(cx, cy, rx, ry, c) { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.02) this.set(x, y, c); return this; }
  road(pts, c = 'p', w = 2) { for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [x, y] = pts[i]; this.rect(Math.min(a, x), Math.min(b, y), Math.abs(a - x) + w, Math.abs(b - y) + w, c); } return this; }
  house(x, y, w, h, roof, dx, scene, sign) { this.rect(x, y, w, h, 'H'); this.houses.push({ x, y, w, h, roof, dx, sign }); if (scene) this.ents.push({ k: 'door', x: dx, y: y + h - 1, scene }); return this; }
  put(...e) { this.ents.push(...e); return this; }
  exit(x, y, w, h, to, tx, ty) { this.exits.push({ x, y, w, h, to, tx, ty }); return this; }
  foe(sp, lv, x, y, pack = []) { this.ents.push({ k: 'foe', id: `${this.id}_${x}_${y}`, sp, lv, x, y, pack }); return this; }
  // Solid props only where every neighbour is open ground, so they can never seal a route.
  scatter(kinds, n, solid) {
    const busy = new Set(this.ents.map(e => e.x + ',' + e.y));
    for (let t = 0, tries = 0; t < n && tries < n * 30; tries++) {
      const x = 1 + Math.floor(this.rng() * (this.w - 2)), y = 1 + Math.floor(this.rng() * (this.h - 2));
      let ok = 'gf'.includes(this.at(x, y)) && !this.deco[x + ',' + y] && !busy.has(x + ',' + y);
      if (solid) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (!'gf'.includes(this.at(x + i, y + j)) || busy.has((x + i) + ',' + (y + j)) || (this.deco[(x + i) + ',' + (y + j)] || {}).solid) ok = false;
      if (ok) { this.deco[x + ',' + y] = { kind: kinds[Math.floor(this.rng() * kinds.length)], solid }; t++; }
    }
    return this;
  }
}
const person = (id, x, y, look, scene, o = {}) => ({ k: 'npc', id, x, y, look, scene, dir: 'down', ...o });
const LOOKS = {
  roz: { skin: '#d99a6c', hair: '#b8402c', cut: 'long', top: '#3f6a58', trim: '#e8c060' },
  bram: { skin: '#8a5a3c', hair: '#2a2028', cut: 'short', beard: '#2a2028', fit: 'plate', top: '#7a8498', trim: '#4a6ab0' },
  vesper: { skin: '#d8c8d0', hair: '#7a68b0', cut: 'hood', cloth: '#4a3560', fit: 'robe', top: '#3a2a4a', trim: '#a04fa8' },
  pike: { skin: '#eab898', hair: '#6a4a2a', cut: 'slick', top: '#3a3450', trim: '#c03848' },
  hob: { skin: '#d8a078', hair: '#c8c0b0', cut: 'bald', beard: '#d0c8b8', hat: '#e0c060', fit: 'apron', cloth: '#7a9458', top: '#a07a4c' },
  elsie: { skin: '#e0a880', hair: '#d8a850', cut: 'long', fit: 'dress', cloth: '#f0e6d0', top: '#7a5a8a', trim: '#5a3f6a' },
  maren: { skin: '#6a4430', hair: '#c8c4c0', cut: 'hood', cloth: '#ece8e0', fit: 'robe', top: '#e0dcd4', trim: '#3f8fd6' },
  crane: { skin: '#f0c8a8', hair: '#2a2a38', cut: 'slick', top: '#8a2030', trim: '#d9a520' },
  guard: { skin: '#e0b090', hair: '#4a3a30', cut: 'helm', fit: 'plate', top: '#c03040', trim: '#8a2030' },
  dame: { skin: '#c08a68', hair: '#4a2a3a', cut: 'long', fit: 'dress', cloth: '#f0e0c0', top: '#a04a5a', trim: '#6e2c40' },
  local: { skin: '#d8a078', hair: '#7a5236', cut: 'messy', top: '#5a7a6a', trim: '#d8c8a0' },
  clerk: { skin: '#e0b090', hair: '#8a5a3a', cut: 'short', top: '#4a5a7a', trim: '#e8dcc0' },
  merchant: { skin: '#a86a48', hair: '#3a2a20', cut: 'bald', beard: '#3a2a20', fit: 'apron', cloth: '#e8d8b0', top: '#a8602c' },
};
const MAPS = {};
const addMap = (id, w, h, base, theme, name, music, fn) => { const m = new MapB(id, w, h, base, theme, name, music); fn(m); MAPS[id] = m; };

addMap('mossgate', 36, 26, 'T', 'meadow', 'Mossgate', 'town', m => {
  m.rect(3, 4, 30, 18, 'g').road([[9, 8], [9, 10], [27, 10], [27, 8]]).road([[17, 8], [17, 13], [35, 13]]).road([[7, 19], [7, 20], [17, 20], [17, 13]]).rect(11, 15, 5, 4, 'd').blob(23, 18, 2, 1.4, 'w');
  m.house(6, 4, 7, 4, '#8a6a2a', 9, 'bank', 'coin').house(15, 4, 6, 4, '#a8483a', 17, 'tavern', 'mug').house(25, 4, 5, 4, '#4a6a9a', 27, 'shop1', 'bag').house(5, 15, 5, 4, '#9a7a4a', 7, 'hobDoor').house(27, 16, 5, 4, '#6a8a5a', 29, 'cottage');
  m.put({ k: 'shrine', x: 20, y: 12 }, person('hob', 10, 18, 'hob', 'hob', { if: F => F.hob !== 'took' || !F.ch1 }), person('elsie', 12, 19, 'elsie', 'elsie', { if: F => F.starter }),
    person('gossip', 23, 12, 'dame', 'gossip'), person('drunk', 14, 9, 'local', 'drunk'), { k: 'sign', x: 32, y: 12, text: 'EAST: King\'s Road, Port Grievance. NORTH OF THE ROAD: Ossric family barrow. Trespassers will be charged, then haunted.' },
    { k: 'chest', id: 'm1', x: 31, y: 6, item: 'salve', n: 2 }, { k: 'block', x: 34, y: 13, art: 'gate', if: F => !F.starter, scene: 'needStarter' }, { k: 'block', x: 34, y: 14, art: 'gate', if: F => !F.starter, scene: 'needStarter' });
  m.exit(35, 13, 1, 2, 'kingsroad', 1, 13).scatter(['flower'], 40).scatter(['bush', 'stump'], 7, 1);
});
addMap('kingsroad', 48, 26, 'T', 'meadow', "The King's Road", 'road', m => {
  m.blob(8, 13, 6, 5, 'g').blob(18, 9, 6, 5, 'g').blob(30, 15, 6, 6, 'g').blob(43, 12, 4, 5, 'g').blob(22, 20, 6, 4, 'g').blob(22, 4, 4, 3, 'g').blob(9, 20, 4, 3, 'g');
  m.road([[0, 13], [10, 13], [10, 9], [20, 9], [20, 14], [30, 14], [30, 12], [47, 12]]).road([[22, 9], [22, 1]]).road([[22, 14], [22, 20]]).road([[9, 14], [9, 20]]).blob(33, 18, 2, 1.4, 'w');
  m.put({ k: 'shrine', x: 25, y: 4 }, { k: 'sign', x: 21, y: 4, text: 'OSSRIC. Baron, beloved father, forty thousand crowns in arrears. "I shall not be paying."' }, { k: 'sign', x: 5, y: 12, text: 'Beware of rats. They have started charging.' },
    { k: 'chest', id: 'k1', x: 8, y: 22, item: 'writ', n: 3 }, { k: 'chest', id: 'k2', x: 27, y: 21, item: 'tonic', n: 2 }, { k: 'chest', id: 'k3', x: 35, y: 17, item: 'salve', n: 2 },
    { k: 'block', x: 37, y: 12, art: 'gate', if: F => !F.ch1, scene: 'roadGate' }, { k: 'block', x: 37, y: 13, art: 'gate', if: F => !F.ch1, scene: 'roadGate' }, person('roadguard', 35, 14, 'guard', 'roadGuard'));
  m.foe('purserat', 3, 8, 11).foe('tattlecrow', 4, 16, 7).foe('pebblet', 4, 20, 20, [['purserat', 4]]).foe('morelle', 5, 24, 18).foe('tattlecrow', 5, 28, 17, [['pebblet', 4]]).foe('purserat', 5, 31, 11, [['morelle', 5]]).foe('mossback', 7, 43, 14).foe('morelle', 4, 11, 20);
  m.exit(0, 13, 1, 2, 'mossgate', 33, 13).exit(22, 1, 2, 1, 'barrow', 17, 31).exit(47, 12, 1, 2, 'mire', 1, 14).scatter(['flower'], 60).scatter(['bush', 'rock', 'stump'], 14, 1);
});
addMap('barrow', 34, 34, '#', 'barrow', 'The Ossric Barrow', 'dungeon', m => {
  m.rect(14, 27, 7, 6, 'f').rect(16, 33, 3, 1, 'f').road([[17, 27], [17, 22]], 'f').rect(11, 16, 13, 7, 'f').rect(2, 16, 6, 7, 'f').road([[8, 19], [11, 19]], 'f').rect(27, 16, 5, 7, 'f').road([[24, 19], [27, 19]], 'f').road([[17, 16], [17, 12]], 'f').rect(10, 3, 15, 9, 'f').rect(3, 26, 7, 5, 'f').road([[10, 28], [14, 28]], 'f').rect(25, 26, 6, 5, 'f').road([[21, 28], [25, 28]], 'f');
  for (const [x, y] of [[13, 17], [21, 17], [13, 21], [21, 21], [12, 5], [22, 5], [12, 9], [22, 9]]) m.put({ k: 'prop', x, y, art: 'pillar', solid: 1 });
  for (const [x, y] of [[14, 3], [20, 3], [15, 16], [20, 16], [15, 27], [19, 27]]) m.put({ k: 'prop', x, y: y, art: 'torch', solid: 1, light: 3 });
  m.put({ k: 'sign', x: 16, y: 17, text: 'HIS LORDSHIP RECEIVES CREDITORS IN ORDER OF AGE. Wake the family, eldest debt first, and the gate will open.' },
    { k: 'switch', x: 29, y: 18, id: 'odile', art: 'coffin', scene: 'coffin' }, { k: 'switch', x: 4, y: 18, id: 'fenwick', art: 'coffin', scene: 'coffin' }, { k: 'switch', x: 5, y: 27, id: 'barnaby', art: 'coffin', scene: 'coffin' },
    { k: 'block', x: 17, y: 13, art: 'bars', if: F => !F.barrowGate, scene: 'barrowGate' }, { k: 'block', x: 18, y: 13, art: 'bars', if: F => !F.barrowGate, scene: 'barrowGate' },
    { k: 'chest', id: 'b1', x: 29, y: 28, item: 'salts', n: 1 }, { k: 'chest', id: 'b2', x: 3, y: 21, item: 'writ', n: 2 }, { k: 'chest', id: 'b3', x: 30, y: 21, item: 'tonic', n: 1 }, { k: 'shrine', x: 19, y: 30 },
    { k: 'npc', id: 'ossric', x: 17, y: 5, beast: 'ossric', scene: 'ossric', dir: 'down' });
  m.foe('wispwick', 6, 15, 19).foe('bonejaw', 6, 20, 20, [['wispwick', 6]]).foe('bonejaw', 7, 6, 20).foe('wispwick', 7, 28, 21, [['purserat', 6]]).foe('bonejaw', 7, 27, 29, [['pebblet', 6]]);
  m.exit(16, 33, 3, 1, 'kingsroad', 22, 3);
});
addMap('mire', 46, 30, 'T', 'marsh', 'Lowmarrow Mire', 'road', m => {
  m.blob(8, 13, 6, 5, 'g').blob(20, 9, 7, 5, 'g').blob(24, 17, 7, 5, 'g').blob(34, 15, 6, 5, 'g').blob(42, 12, 4, 4, 'g').blob(27, 26, 5, 2, 'g').blob(10, 21, 5, 4, 'g').rect(17, 3, 7, 6, 'g');
  m.blob(6, 11, 2, 1.2, 'w').blob(26, 15, 2, 1.3, 'w').blob(35, 18, 2.4, 1.3, 'w').blob(24, 8, 1.6, 1.2, 'w');
  m.road([[0, 14], [9, 14], [9, 9], [20, 9], [20, 17], [33, 17], [33, 12], [45, 12]]).road([[20, 7], [20, 9]]).road([[26, 17], [26, 29]]).road([[10, 14], [10, 21]]);
  m.house(18, 3, 5, 4, '#5a4a7a', 20, 'hut', 'eye');
  m.put({ k: 'shrine', x: 23, y: 11 }, { k: 'sign', x: 28, y: 20, text: 'SOUTH: St. Undine\'s Abbey. Service every tide. Bring a towel.' }, { k: 'chest', id: 'r1', x: 9, y: 23, item: 'sealed', n: 2 }, { k: 'chest', id: 'r2', x: 37, y: 16, item: 'balm', n: 1 }, { k: 'chest', id: 'r3', x: 30, y: 26, item: 'tonic', n: 2 },
    { k: 'block', x: 26, y: 23, art: 'reeds', if: F => !F.bramJoined, scene: 'causeway' }, { k: 'block', x: 27, y: 23, art: 'reeds', if: F => !F.bramJoined, scene: 'causeway' },
    { k: 'trigger', x: 38, y: 12, w: 1, h: 2, scene: 'crane1', if: F => !F.crane1 });
  m.foe('morelle', 9, 7, 16).foe('slickeel', 9, 10, 20, [['morelle', 9]]).foe('mossback', 10, 17, 11).foe('slickeel', 10, 24, 14).foe('tattlecrow', 10, 31, 15, [['slickeel', 9]]).foe('barristacean', 11, 34, 13).foe('mossback', 11, 28, 26, [['morelle', 11]]);
  m.exit(0, 14, 1, 2, 'kingsroad', 45, 12).exit(45, 12, 1, 2, 'grievance', 1, 13).exit(26, 29, 2, 1, 'abbey', 17, 2).scatter(['flower', 'reed'], 60).scatter(['bush', 'stump', 'rock'], 12, 1);
});
addMap('grievance', 38, 27, 'T', 'coast', 'Port Grievance', 'town', m => {
  m.rect(2, 4, 34, 15, 'g').rect(0, 19, 38, 8, 'w').rect(3, 9, 30, 3, 'c').road([[0, 13], [21, 13]], 'c').rect(13, 11, 14, 5, 'c').road([[32, 10], [33, 10], [33, 0]], 'p').rect(10, 15, 3, 9, 'b').rect(24, 15, 3, 10, 'b').rect(7, 22, 6, 2, 'b').rect(24, 23, 6, 2, 'b');
  m.house(5, 5, 6, 4, '#8a2f3a', 7, 'harbour', 'coin').house(15, 5, 6, 4, '#2f6a7a', 17, 'mermaid', 'mug').house(25, 5, 5, 4, '#a8702c', 27, 'shop2', 'bag').house(29, 13, 5, 4, '#6a6a8a', 31, 'widow').house(4, 15, 4, 3, '#7a5a4a', 5, 'fishhut');
  m.put({ k: 'shrine', x: 19, y: 13 }, person('bram', 11, 21, 'bram', 'bram', { if: F => !F.bramJoined }), person('fishwife', 14, 14, 'dame', 'fishwife'), person('sailor', 25, 20, 'local', 'sailor', { dir: 'right' }), person('oldsalt', 9, 22, 'hob', 'oldsalt', { dir: 'left' }),
    { k: 'chest', id: 'g1', x: 29, y: 23, item: 'sealed', n: 2 }, { k: 'chest', id: 'g2', x: 7, y: 23, item: 'salts', n: 1 }, { k: 'sign', x: 31, y: 9, text: 'NORTH: Cinder Pass, then Auric, the Golden City. Smile! You are being valued.' },
    { k: 'block', x: 33, y: 3, art: 'gate', if: F => !F.ch2, scene: 'northGate' }, { k: 'block', x: 34, y: 3, art: 'gate', if: F => !F.ch2, scene: 'northGate' });
  m.exit(0, 13, 1, 2, 'mire', 43, 12).exit(33, 0, 2, 1, 'cinder', 15, 41).scatter(['flower'], 26).scatter(['bush', 'barrel'], 6, 1);
});
addMap('abbey', 36, 34, '#', 'drowned', "St. Undine's Abbey", 'dungeon', m => {
  m.rect(14, 1, 8, 6, 'f').rect(17, 0, 2, 1, 'f').road([[17, 7], [17, 9]], 'f').rect(10, 9, 16, 8, 'f').rect(2, 9, 5, 8, 'f').road([[7, 12], [9, 12]], 'f').road([[26, 12], [28, 12]], '1').rect(29, 9, 5, 8, 'f').road([[12, 17], [12, 20]], '2').rect(4, 21, 11, 7, 'f').road([[20, 17], [20, 21]], '3').rect(18, 22, 15, 10, 'f');
  for (const [x, y] of [[13, 11], [22, 11], [13, 14], [22, 14], [20, 24], [30, 24], [20, 29], [30, 29]]) m.put({ k: 'prop', x, y, art: 'pillar', solid: 1 });
  for (const [x, y] of [[15, 1], [20, 1], [11, 9], [24, 9], [23, 22], [27, 22], [3, 9], [32, 9], [9, 21]]) m.put({ k: 'prop', x, y, art: 'torch', solid: 1, light: 3 });
  m.put({ k: 'shrine', x: 20, y: 5 }, { k: 'switch', x: 3, y: 13, id: '1', art: 'valve', scene: 'valve' }, { k: 'switch', x: 32, y: 13, id: '2', art: 'valve', scene: 'valve' }, { k: 'switch', x: 6, y: 24, id: '3', art: 'valve', scene: 'valve' },
    { k: 'sign', x: 16, y: 9, text: 'Order of drainage: WEST, EAST, UNDERCROFT, SANCTUM. Kindly do not drown out of sequence.' }, { k: 'chest', id: 'a1', x: 4, y: 16, item: 'balm', n: 1 }, { k: 'chest', id: 'a2', x: 30, y: 16, item: 'sealed', n: 2 }, { k: 'chest', id: 'a3', x: 5, y: 27, item: 'salts', n: 1 }, { k: 'shrine', x: 13, y: 23 },
    { k: 'npc', id: 'saint', x: 25, y: 25, beast: 'saint', scene: 'saint', dir: 'down', if: F => !F.saint }, person('maren', 25, 24, 'maren', 'maren', { if: F => F.saint }));
  m.foe('barristacean', 12, 15, 15).foe('slickeel', 12, 21, 13, [['wispwick', 12]]).foe('bonejaw', 12, 5, 11, [['barristacean', 11]]).foe('wispwick', 13, 31, 11, [['slickeel', 12]]).foe('barristacean', 13, 9, 25, [['bonejaw', 13]]);
  m.exit(17, 0, 2, 1, 'mire', 26, 27);
});
addMap('cinder', 32, 44, '#', 'ash', 'Cinder Pass', 'road', m => {
  m.blob(16, 38, 7, 4, 'g').blob(22, 32, 6, 5, 'g').blob(12, 28, 6, 4, 'g').blob(9, 21, 6, 4, 'g').blob(22, 21, 5, 3, 'g').blob(20, 11, 6, 4, 'g').blob(11, 9, 5, 4, 'g').blob(26, 26, 3, 3, 'g').blob(16, 5, 4, 3, 'g');
  m.blob(25, 34, 1.6, 1.2, 'l').blob(9, 30, 2, 1, 'l').blob(24, 10, 1.6, 1.4, 'l').blob(8, 8, 1.6, 1.2, 'l').blob(13, 37, 1.6, 1.2, 'l');
  m.road([[15, 43], [15, 36], [22, 36], [22, 29], [10, 29], [10, 21], [20, 21], [20, 13], [15, 13], [15, 0]]);
  m.put({ k: 'shrine', x: 18, y: 39 }, { k: 'switch', x: 7, y: 20, id: 'camp', art: 'fire', scene: 'camp', light: 4 }, { k: 'block', x: 20, y: 16, art: 'dusk', if: F => !F.camp, scene: 'tooDark' }, { k: 'block', x: 21, y: 16, art: 'dusk', if: F => !F.camp, scene: 'tooDark' }, { k: 'shrine', x: 18, y: 5 },
    { k: 'chest', id: 'c1', x: 27, y: 26, item: 'royal', n: 1 }, { k: 'chest', id: 'c2', x: 8, y: 11, item: 'balm', n: 2 }, { k: 'chest', id: 'c3', x: 6, y: 23, item: 'tonic', n: 2 }, { k: 'sign', x: 13, y: 41, text: 'CINDER PASS. The mountain is not on fire. The mountain is a tenant.' });
  m.foe('slagworm', 14, 19, 37).foe('stormram', 15, 23, 31, [['slagworm', 14]]).foe('gildmoth', 15, 13, 27, [['tattlecrow', 15]]).foe('basalisk', 16, 22, 22).foe('stormram', 16, 19, 11, [['basalisk', 15]]).foe('slagworm', 16, 11, 10, [['gildmoth', 16]]).foe('basalisk', 15, 25, 27);
  m.exit(15, 43, 2, 1, 'grievance', 33, 2).exit(15, 0, 2, 1, 'auric', 17, 25).scatter(['flower', 'bone'], 34).scatter(['rock', 'deadtree'], 12, 1);
});
addMap('auric', 36, 28, '#', 'gold', 'Auric, the Golden City', 'city', m => {
  m.rect(2, 3, 32, 22, 'c').rect(17, 25, 2, 3, 'p').road([[17, 9], [17, 25]], 'p').road([[4, 10], [31, 10]], 'p').rect(3, 19, 5, 4, 'g').rect(28, 19, 5, 4, 'g').blob(13, 15, 2, 1.4, 'w').blob(23, 15, 2, 1.4, 'w');
  m.house(12, 3, 12, 6, '#d9a520', 17, 'vaultDoor', 'coin').house(4, 5, 5, 4, '#a8702c', 6, 'shop3', 'bag').house(26, 5, 6, 4, '#8a3a5a', 28, 'gilded', 'mug').house(4, 13, 5, 4, '#c89a3a', 6, 'auricHouse').house(27, 13, 5, 4, '#b8862a', 29, 'auricHouse2');
  m.put({ k: 'shrine', x: 20, y: 20 }, person('crane', 17, 10, 'crane', 'craneFinal', { if: F => !F.crane }), person('smiler', 11, 12, 'dame', 'smiler'), person('smiler2', 24, 12, 'local', 'smiler2'), person('citizen', 14, 21, 'clerk', 'citizen'), { k: 'chest', id: 'u1', x: 4, y: 20, item: 'royal', n: 1 }, { k: 'chest', id: 'u2', x: 31, y: 21, item: 'balm', n: 2 },
    { k: 'sign', x: 16, y: 23, text: 'WELCOME TO AURIC. By entering you have agreed.' });
  m.exit(17, 27, 2, 1, 'cinder', 15, 2).scatter(['flower'], 12);
});
addMap('vault', 36, 44, '#', 'vault', 'The Counting Deep', 'dungeon', m => {
  m.rect(14, 37, 8, 5, 'f').rect(17, 42, 2, 2, 'f').road([[17, 37], [17, 34]], 'f').rect(8, 26, 20, 8, 'f').rect(1, 26, 5, 8, 'f').road([[6, 29], [8, 29]], 'f').rect(30, 26, 5, 8, 'f').road([[27, 29], [30, 29]], 'f').road([[17, 26], [17, 21]], 'f').rect(9, 13, 18, 8, 'f').road([[17, 13], [17, 10]], 'f').rect(6, 2, 24, 8, 'f');
  for (const [x, y] of [[10, 28], [25, 28], [10, 31], [25, 31], [12, 28], [23, 28], [12, 31], [23, 31]]) m.put({ k: 'prop', x, y, art: 'shelf', solid: 1 });
  for (const [x, y] of [[15, 37], [20, 37], [15, 26], [20, 26], [11, 13], [24, 13], [8, 2], [27, 2], [2, 26], [33, 26]]) m.put({ k: 'prop', x, y, art: 'torch', solid: 1, light: 3 });
  for (const [x, y] of [[8, 4], [10, 3], [26, 4], [24, 3], [7, 7], [28, 7], [12, 4], [22, 4]]) m.put({ k: 'prop', x, y, art: 'gold', solid: 1, light: 1.5 });
  m.put({ k: 'shrine', x: 20, y: 39 }, { k: 'switch', x: 3, y: 28, id: 'west', art: 'book', scene: 'ledger' }, { k: 'switch', x: 32, y: 28, id: 'east', art: 'book', scene: 'ledger' }, { k: 'switch', x: 18, y: 28, id: 'hall', art: 'book', scene: 'ledger' },
    { k: 'block', x: 17, y: 23, art: 'bars', if: F => !F.sum, scene: 'sumGate' }, { k: 'block', x: 18, y: 23, art: 'bars', if: F => !F.sum, scene: 'sumGate' }, { k: 'npc', id: 'pike2', x: 17, y: 15, beast: 'pike', scene: 'pike2', dir: 'down', if: F => !F.pike },
    { k: 'block', x: 17, y: 11, art: 'bars', if: F => !F.pike, scene: 'pikeGate' }, { k: 'block', x: 18, y: 11, art: 'bars', if: F => !F.pike, scene: 'pikeGate' }, { k: 'shrine', x: 11, y: 18 }, { k: 'chest', id: 'v1', x: 2, y: 32, item: 'balm', n: 2 }, { k: 'chest', id: 'v2', x: 33, y: 32, item: 'salts', n: 2 }, { k: 'chest', id: 'v3', x: 25, y: 19, item: 'tonic', n: 3 },
    { k: 'trigger', x: 30, y: 29, w: 1, h: 2, scene: 'hobFight', if: F => F.hob === 'took' && !F.hobFight }, { k: 'npc', id: 'dragon', x: 17, y: 6, beast: 'auremaw', scene: 'dragon', dir: 'down', big: 1 });
  m.foe('repossessor', 17, 14, 30, [['gildmoth', 17]]).foe('repossessor', 18, 21, 32).foe('basalisk', 17, 4, 31, [['repossessor', 17]]).foe('stormram', 18, 32, 31, [['slagworm', 17]]).foe('repossessor', 18, 22, 17, [['barristacean', 18]]);
  m.exit(17, 43, 2, 1, 'auric', 18, 11);
});

// ---- Tile and prop drawing ----
function speck(g, x, y, c, rnd, n) { g.fillStyle = c; for (let i = 0; i < n; i++) g.fillRect(x + Math.floor(rnd() * 15), y + Math.floor(rnd() * 15), rnd() < .4 ? 2 : 1, 1); }
function drawGround(m, F) {
  const c = document.createElement('canvas'); c.width = m.w * T; c.height = m.h * T;
  const g = c.getContext('2d'), th = THEMES[m.theme], R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const code = (x, y) => { const v = m.at(x, y); return '123'.includes(v) ? (F['valve' + v] ? 'f' : 'w') : v; };
  const fam = v => v === 'T' || v === 'H' || v === 'd' ? 'g' : v;
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const v = code(x, y), X = x * T, Y = y * T, rnd = seeded(x * 7349 + y * 9151 + 3); rnd();
    const nb = (i, j) => fam(code(x + i, y + j));
    const edge = (col, own) => { for (const [i, j, a] of [[0, -1, [0, 0, 16, 2]], [0, 1, [0, 14, 16, 2]], [-1, 0, [0, 0, 2, 16]], [1, 0, [14, 0, 2, 16]]]) if (nb(i, j) !== own) { R(X + a[0], Y + a[1], a[2], a[3], col); }
      for (const [i, j, px, py] of [[-1, -1, 0, 0], [1, -1, 13, 0], [-1, 1, 0, 13], [1, 1, 13, 13]]) if (nb(i, 0) !== own && nb(0, j) !== own) R(X + px, Y + py, 3, 3, nb(i, 0) === 'g' || nb(0, j) === 'g' ? th.g : col); };
    if ('gTHd'.includes(v)) {
      R(X, Y, 16, 16, th.g); speck(g, X, Y, mix(th.g, '#fff8c0', .16), rnd, 4); speck(g, X, Y, mix(th.g, '#20304a', .16), rnd, 4);
      if (rnd() < .3) { const a = X + 3 + Math.floor(rnd() * 9), b = Y + 4 + Math.floor(rnd() * 8), k = mix(th.g, '#20304a', .28); R(a, b, 1, 3, k); R(a + 2, b - 1, 1, 4, k); R(a + 4, b, 1, 3, k); }
      if (v === 'd') { R(X, Y, 16, 16, '#8a6240'); for (let i = 0; i < 4; i++) R(X, Y + i * 4 + 3, 16, 1, '#6a4630'); for (let i = 0; i < 2; i++) { R(X + 3 + i * 8, Y + 4, 2, 6, '#6aa048'); R(X + 1 + i * 8, Y + 3, 6, 2, '#8ac058'); R(X + 3 + i * 8, Y + 2, 2, 2, '#e8c050'); } }
    } else if (v === 'p') { R(X, Y, 16, 16, th.p); speck(g, X, Y, mix(th.p, '#fff8e0', .3), rnd, 5); speck(g, X, Y, mix(th.p, '#4a2a3a', .22), rnd, 5); edge(mix(th.p, '#4a2a3a', .22), 'p'); }
    else if (v === 'c') { const k = th.c; R(X, Y, 16, 16, mix(k, '#30203a', .26)); for (let j = 0; j < 4; j++) for (let i = -1; i < 3; i++) { const a = X + i * 6 + (j % 2) * 3, w0 = Math.max(X, a), w1 = Math.min(X + 16, a + 5); if (w1 > w0) R(w0, Y + j * 4, w1 - w0, 3, mix(k, rnd() < .5 ? '#ffffff' : '#30203a', rnd() * .12)); } }
    else if (v === 'b') { R(X, Y, 16, 16, '#9a7048'); for (let j = 0; j < 4; j++) { R(X, Y + j * 4 + 3, 16, 1, '#5f4030'); R(X + Math.floor(rnd() * 13), Y + j * 4 + 1, 3, 1, '#b88a5a'); } }
    else if (v === 'f') { const k = th.f; R(X, Y, 16, 16, mix(k, '#1a1030', .28)); for (const [i, j] of [[0, 0], [8, 0], [0, 8], [8, 8]]) R(X + i, Y + j, 7, 7, mix(k, rnd() < .5 ? '#fff0d0' : '#1a1030', rnd() * .14)); speck(g, X, Y, mix(k, '#1a1030', .3), rnd, 2); if (code(x, y - 1) === '#') R(X, Y, 16, 4, 'rgba(10,5,25,.35)'); }
    else if (v === 'w' || v === 'l') { const k = v === 'l' ? '#e8602a' : th.w; R(X, Y, 16, 16, k); speck(g, X, Y, mix(k, '#ffffff', .2), rnd, 3); speck(g, X, Y, mix(k, '#101040', .2), rnd, 3);
      if (nb(0, -1) !== v) { R(X, Y, 16, 4, mix(th.g, '#2a1a30', .5)); R(X, Y + 4, 16, 1, mix(k, '#ffffff', .6)); } for (const [i, j, a] of [[-1, 0, [0, 0, 1, 16]], [1, 0, [15, 0, 1, 16]], [0, 1, [0, 15, 16, 1]]]) if (nb(i, j) !== v) R(X + a[0], Y + a[1], a[2], a[3], mix(k, '#ffffff', .5)); }
    else { const k = th.wall, below = code(x, y + 1); if (below !== '#') { R(X, Y, 16, 16, mix(k, '#1a1030', .4)); for (let j = 0; j < 3; j++) for (let i = -1; i < 2; i++) { const a = X + i * 9 + (j % 2) * 5, w0 = Math.max(X, a), w1 = Math.min(X + 16, a + 8); if (w1 > w0) { R(w0, Y + 3 + j * 4, w1 - w0, 3, mix(k, '#1a1030', rnd() * .16)); R(w0, Y + 3 + j * 4, w1 - w0, 1, mix(k, '#fff0d0', .22)); } } R(X, Y, 16, 3, mix(k, '#fff0d0', .34)); }
      else { R(X, Y, 16, 16, mix(k, '#120a20', .72)); speck(g, X, Y, mix(k, '#120a20', .6), rnd, 3); for (const [i, a] of [[-1, 0], [1, 14]]) if (code(x + i, y) !== '#') R(X + a, Y, 2, 16, mix(k, '#fff0d0', .1)); if (code(x, y - 1) !== '#') R(X, Y, 16, 2, mix(k, '#fff0d0', .1)); } }
  }
  return c;
}
const propCache = {};
function propArt(kind, theme, v = 0) {
  const key = kind + theme + v; if (propCache[key]) return propCache[key];
  const th = THEMES[theme], s = new Sculpt(40), t = th.tree[v % (th.tree.length || 1)] || '#5a5a5a', wl = th.wall;
  // Drawn on a 40x40 stage: base centre is (20, 38)
  ({
    tree: () => { s.l(20, 28, 20, 37, 3, 3.4, th.trunk); if (theme === 'marsh' && v % 2) s.e(20, 18, 11, 9, t).l(11, 20, 10, 30, 2, 1, t).l(29, 20, 30, 31, 2, 1, t).l(16, 24, 15, 32, 1.6, 1, t); else if (v === 1) s.p([[20, 3], [30, 18], [10, 18]], t).p([[20, 10], [32, 26], [8, 26]], t).p([[20, 17], [34, 33], [6, 33]], t); else s.e(13, 22, 8, 7, t).e(27, 22, 8, 7, t).e(20, 14, 10, 9, t).e(20, 23, 10, 7, t); },
    deadtree: () => s.l(20, 37, 20, 16, 3, 1.8, th.trunk).l(20, 24, 10, 14, 1.8, .8, th.trunk).l(20, 20, 29, 10, 1.6, .8, th.trunk).l(13, 17, 12, 9, .9, .6, th.trunk),
    bush: () => s.e(15, 33, 6, 5, t).e(25, 33, 6, 5, t).e(20, 30, 7, 6, t).d(17, 30, '#e85a6a', 1.1).d(24, 32, '#e85a6a', 1.1),
    stump: () => s.p([[13, 31], [27, 31], [29, 37], [11, 37]], th.trunk).e(20, 31, 7, 3.4, '#d8b080').e(20, 31, 4, 1.8, '#a87a4a', 0, 1).d(20, 31, '#d8b080', .8), rock: () => s.p([[11, 37], [12, 30], [18, 26], [26, 28], [30, 37]], mix(wl, '#ffffff', .1)), barrel: () => s.e(20, 34, 6, 4, '#8a5a30').r(14, 25, 12, 9, '#9a6a3a').e(20, 25, 6, 2.6, '#b88a50').r(14, 28, 12, 1.4, '#4a4a5a'),
    pillar: () => { s.r(14, 8, 12, 28, wl).r(14, 8, 3, 28, mix(wl, '#ffffff', .3)).r(23, 8, 3, 28, mix(wl, OUT, .4)).r(12, 34, 16, 4, mix(wl, '#ffffff', .15)).r(12, 5, 16, 4, mix(wl, '#ffffff', .3)); },
    torch: () => s.l(20, 27, 20, 35, 1.6, 1.2, '#7a5236').e(20, 21, 4, 6, '#ff8a2e').e(20, 23, 2.4, 3.6, '#ffe890', 0, 1),
    shelf: () => { s.r(12, 8, 16, 30, '#6a4428').r(13, 10, 14, 7, '#2a1820').r(13, 19, 14, 7, '#2a1820').r(13, 28, 14, 7, '#2a1820'); for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) s.r(13.5 + i * 2.7, 11 + j * 9 + (i * 7 + j) % 2, 2, 6 - (i * 7 + j) % 2, ['#a83a3a', '#3a6a8a', '#d9a520', '#5a8a4a', '#8a5a9a'][(i + j * 2) % 5]); },
    gold: () => { s.e(20, 35, 13, 6, '#d9a520').e(20, 30, 8, 5, '#e8b42c'); for (const [x, y] of [[12, 33], [27, 33], [20, 27], [17, 31], [24, 30], [22, 35]]) s.glow(x, y, 1.6, '#ffd84a'); },
    coffin: () => s.p([[14, 37], [11, 22], [15, 12], [25, 12], [29, 22], [26, 37]], '#7a6a8a').p([[16, 34], [14, 22], [17, 15], [23, 15], [26, 22], [24, 34]], '#94849f').r(19, 18, 2, 10, '#e8d8a0').r(16.5, 20.5, 7, 2, '#e8d8a0'),
    valve: () => { s.r(18, 28, 4, 10, '#6a7a8a'); for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283; s.d(20 + Math.cos(a) * 8, 21 + Math.sin(a) * 8, '#c84a3a', 1.5); } s.l(13, 21, 27, 21, 1, 1, '#c84a3a').l(20, 14, 20, 28, 1, 1, '#c84a3a').d(20, 21, '#e8d8a0', 2); },
    book: () => s.p([[14, 37], [16, 28], [24, 28], [26, 37]], '#6a4428').p([[8, 27], [19, 24], [19, 31], [8, 33]], '#f2e6c8').p([[21, 24], [32, 27], [32, 33], [21, 31]], '#f2e6c8').l(11, 28, 17, 27, .5, .5, '#8a6a5a').l(23, 27, 29, 28.5, .5, .5, '#8a6a5a'),
    fire: () => s.l(11, 36, 29, 33, 2, 2, '#6a4630').l(11, 33, 29, 36, 2, 2, '#6a4630').e(20, 26, 6, 9, '#ff7a2e').e(20, 28, 4, 6, '#ffb83a', 0, 1).e(20, 30, 2, 3.4, '#fff2b0', 0, 1),
    shrine: () => s.e(20, 36, 10, 3, '#8a8a98').r(16, 20, 8, 15, '#a8a8b8').r(16, 20, 2, 15, '#d0d0dc').p([[12, 21], [20, 10], [28, 21]], '#b8b8c8').glow(20, 25, 3, '#7ae0ff'),
    sign: () => s.r(18.5, 28, 3, 10, '#6a4630').p([[10, 20], [30, 20], [30, 29], [10, 29]], '#a87a4a').r(13, 23, 14, 1, '#5a3a28').r(13, 25.5, 10, 1, '#5a3a28'),
    chest: () => s.r(11, 27, 18, 10, '#8a5230').p([[11, 27], [13, 21], [27, 21], [29, 27]], '#a8683a').r(11, 26, 18, 2, '#e8b42c').r(18, 25, 4, 5, '#ffd84a'), chestopen: () => s.r(11, 28, 18, 9, '#8a5230').r(12, 26, 16, 3, '#2a1820').p([[11, 25], [12, 17], [28, 17], [29, 25]], '#6a3f28').r(11, 28, 18, 2, '#e8b42c'),
    gate: () => { for (let i = 0; i < 4; i++) s.p([[12 + i * 4.2, 38], [12 + i * 4.2, 21], [13.8 + i * 4.2, 18], [15.6 + i * 4.2, 21], [15.6 + i * 4.2, 38]], '#a87a4a'); s.r(11, 25, 18, 2, '#7a5236').r(11, 32, 18, 2, '#7a5236'); },
    bars: () => { for (let i = 0; i < 4; i++) s.l(14 + i * 4, 8, 14 + i * 4, 37, 1.2, 1.2, '#9a9ab0'); s.r(12, 14, 16, 2, '#6a6a80').r(12, 28, 16, 2, '#6a6a80'); },
    reeds: () => { for (let i = 0; i < 7; i++) s.l(12 + i * 2.7, 38, 11 + i * 2.9, 18 + (i * 5) % 7, 1.2, .7, '#6a8a4a'); s.l(14, 24, 14, 20, 1.6, 1.6, '#7a5236').l(25, 22, 25, 18, 1.6, 1.6, '#7a5236'); },
    dusk: () => { for (let i = 0; i < 9; i++) s.e(13 + (i * 7) % 15, 22 + (i * 5) % 15, 5, 4, '#3a2a48'); },
  }[kind] || (() => {}))();
  return propCache[key] = s.canvas();
}
function houseArt(h, theme) {
  const key = `house${h.x}${h.y}${theme}`; if (propCache[key]) return propCache[key];
  const W = h.w * T, H = h.h * T, c = document.createElement('canvas'); c.width = W + 8; c.height = H + 18;
  const g = c.getContext('2d'), R = (x, y, w, hh, col) => { g.fillStyle = col; g.fillRect(x, y, w, hh); }, wall = theme === 'gold' ? '#f0e2c0' : theme === 'marsh' ? '#a89a88' : '#e8dcc0', wood = '#6a4630', r = ramp(h.roof), wy = H - 14;
  R(4, wy - 4, W, 36, OUT); R(5, wy - 4, W - 2, 35, wall); R(5, wy + 26, W - 2, 5, '#8a8088'); R(5, wy - 4, W - 2, 5, mix(wall, OUT, .35));
  for (let i = 0; i <= h.w; i += Math.max(2, Math.floor(h.w / 3))) R(Math.min(W, 5 + i * T), wy - 4, 3, 30, wood); R(5, wy + 12, W - 2, 2, wood);
  R(0, 6, W + 8, wy, OUT); for (let y = 0; y < wy - 1; y++) { const inset = Math.max(0, 5 - y); for (let x = 1 + inset; x < W + 7 - inset; x++) { const row = Math.floor(y / 5), k = (x + (row % 2) * 4) % 8; g.fillStyle = y % 5 === 4 ? r[0] : k === 0 ? r[1] : y % 5 === 0 ? r[3] : r[2]; g.fillRect(x, y + 6, 1, 1); } if (inset) { g.clearRect(0, y + 6, inset, 1); g.clearRect(W + 8 - inset, y + 6, inset, 1); } }
  R(4, 5, W, 2, OUT); R(5, 6, W - 2, 1, r[4]); R(W - 14, 0, 9, 14, OUT); R(W - 13, 1, 7, 12, '#9a6a5a'); R(W - 13, 1, 7, 2, '#c08a78');
  const dx = (h.dx - h.x) * T + 4; R(dx, wy + 6, 16, 26, OUT); R(dx + 1, wy + 7, 14, 24, '#8a5a34'); R(dx + 7, wy + 7, 1, 24, wood); R(dx + 11, wy + 19, 2, 2, '#ffd84a');
  for (let i = 0; i < h.w; i++) if (Math.abs(i - (h.dx - h.x)) > 1 && (i + h.dx) % 2 === 0) { const x = i * T + 6; R(x, wy + 8, 12, 12, wood); R(x + 1, wy + 9, 10, 10, '#ffe08a'); R(x + 1, wy + 9, 10, 3, '#fff2c0'); R(x + 5, wy + 9, 1, 10, wood); R(x + 1, wy + 13, 10, 1, wood); }
  if (h.sign) { const x = dx + 20; R(x, wy + 1, 14, 14, OUT); R(x + 1, wy + 2, 12, 12, '#b88a50'); const col = { coin: '#ffd84a', mug: '#f6f0e0', bag: '#d86a4a', eye: '#c08aff' }[h.sign]; if (h.sign === 'mug') { R(x + 3, wy + 4, 6, 8, col); R(x + 9, wy + 6, 2, 4, col); } else { R(x + 4, wy + 4, 6, 8, col); R(x + 3, wy + 6, 8, 4, col); } }
  return propCache[key] = c;
}
