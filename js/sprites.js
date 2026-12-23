// Pixel sprite engine: shapes are rasterised with quantised lighting and an outline.
const hex2rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const rgb2hex = c => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const x = hex2rgb(a), y = hex2rgb(b); return rgb2hex(x.map((v, i) => v + (y[i] - v) * t)); };
const rampCache = {};
const ramp = h => rampCache[h] ||= [mix(h, '#1a1030', .62), mix(h, '#2a1a48', .34), h, mix(h, '#ffe9b0', .28), mix(h, '#fff6d8', .58)];
const OUT = '#1c1226';

class Sculpt {
  constructor(size, k = 1) { this.k = k; this.n = Math.round(size * k); this.px = new Array(this.n * this.n).fill(null); }
  each(x0, y0, x1, y1, fn) {
    const { n, k } = this;
    for (let j = Math.max(0, Math.floor(y0 * k) - 1); j < Math.min(n, Math.ceil(y1 * k) + 1); j++)
      for (let i = Math.max(0, Math.floor(x0 * k) - 1); i < Math.min(n, Math.ceil(x1 * k) + 1); i++) fn((i + .5) / k, (j + .5) / k, j * n + i, i, j);
  }
  tone(r, nx, ny, i, j) {
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const v = -nx * .42 - ny * .62 + nz * .62 + ((i + j) & 1 ? .05 : -.05);
    return r[v < -.22 ? 0 : v < .2 ? 1 : v < .72 ? 2 : v < .93 ? 3 : 4];
  }
  put(id, c, rim) { this.px[id] = rim && this.px[id] ? mix(this.px[id], OUT, .6) : c; }
  // Ellipse
  e(cx, cy, rx, ry, col, rot = 0, merge = 0) {
    const r = ramp(col), c = Math.cos(rot), s = Math.sin(rot), m = Math.max(rx, ry), w = 1 / Math.min(rx, ry) / this.k;
    this.each(cx - m, cy - m, cx + m, cy + m, (x, y, id, i, j) => {
      const dx = x - cx, dy = y - cy, u = (dx * c + dy * s) / rx, v = (-dx * s + dy * c) / ry, d = Math.hypot(u, v);
      if (d <= 1) this.put(id, this.tone(r, u * c - v * s, u * s + v * c, i, j), !merge && d > 1 - w);
    });
    return this;
  }
  // Tapered limb
  l(x1, y1, x2, y2, w1, w2, col, merge = 0) {
    const r = ramp(col), dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy || 1, m = Math.max(w1, w2);
    this.each(Math.min(x1, x2) - m, Math.min(y1, y2) - m, Math.max(x1, x2) + m, Math.max(y1, y2) + m, (x, y, id, i, j) => {
      const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / L)), w = w1 + (w2 - w1) * t;
      const nx = (x - x1 - dx * t) / w, ny = (y - y1 - dy * t) / w, d = Math.hypot(nx, ny);
      if (d <= 1) this.put(id, this.tone(r, nx, ny, i, j), !merge && d > 1 - 1 / w / this.k);
    });
    return this;
  }
  // Polygon with bevelled edges
  p(pts, col, merge = 0) {
    const r = ramp(col), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const inside = (x, y) => { let c = false; for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) { const [xa, ya] = pts[a], [xb, yb] = pts[b]; if (ya > y !== yb > y && x < (xb - xa) * (y - ya) / (yb - ya) + xa) c = !c; } return c; };
    const o = 1.6 / Math.max(.5, this.k), y0 = Math.min(...ys), h = Math.max(...ys) - y0 || 1;
    this.each(Math.min(...xs), y0, Math.max(...xs), Math.max(...ys), (x, y, id, i, j) => {
      if (!inside(x, y)) return;
      const dark = !inside(x + o, y + o), lite = !inside(x - o, y - o), v = (y - y0) / h + ((i + j) & 1 ? .06 : -.06);
      this.put(id, r[dark ? 0 : lite ? 3 : v > .62 ? 1 : 2], !merge && dark);
    });
    return this;
  }
  // Soft fur shape: a smooth closed curve through pts, lit as if inflated. A third value of 1 makes that point a sharp tip.
  b(pts, col, round = 7, merge = 0) {
    const r = ramp(col), n = pts.length, line = [];
    for (let i = 0; i < n; i++) {
      const [p0, p1, p2, p3] = [-1, 0, 1, 2].map(d => pts[(i + d + n) % n]), t1 = p1[2] ? [0, 0] : [(p2[0] - p0[0]) / 2, (p2[1] - p0[1]) / 2], t2 = p2[2] ? [0, 0] : [(p3[0] - p1[0]) / 2, (p3[1] - p1[1]) / 2];
      for (let q = 0; q < 8; q++) { const t = q / 8, a = t * t, b = a * t; line.push([0, 1].map(k => (2 * b - 3 * a + 1) * p1[k] + (b - 2 * a + t) * t1[k] + (3 * a - 2 * b) * p2[k] + (b - a) * t2[k])); }
    }
    const xs = line.map(p => p[0]), ys = line.map(p => p[1]);
    this.each(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), (x, y, id, i, j) => {
      let inside = false, best = 1e9, ex = 0, ey = 0;
      for (let a = 0, b = line.length - 1; a < line.length; b = a++) {
        const [xa, ya] = line[a], [xb, yb] = line[b], dx = xb - xa, dy = yb - ya;
        if (ya > y !== yb > y && x < dx * (y - ya) / dy + xa) inside = !inside;
        const t = Math.max(0, Math.min(1, ((x - xa) * dx + (y - ya) * dy) / (dx * dx + dy * dy || 1))), px = xa + dx * t - x, py = ya + dy * t - y, d = px * px + py * py;
        if (d < best) { best = d; ex = px; ey = py; }
      }
      if (!inside) return;
      const d = Math.sqrt(best) || .01, edge = Math.max(0, 1 - d / round);
      this.put(id, this.tone(r, ex / d * edge, ey / d * edge, i, j), !merge && d < 1 / this.k);
    });
    return this;
  }
  // Flat dot
  d(x, y, col, rad = 1) {
    if (rad * this.k < .8) { const i = Math.floor(x * this.k), j = Math.floor(y * this.k); if (i >= 0 && j >= 0 && i < this.n && j < this.n) this.px[j * this.n + i] = col; return this; }
    this.each(x - rad, y - rad, x + rad, y + rad, (a, b, id) => { if (Math.hypot(a - x, b - y) <= rad) this.px[id] = col; });
    return this;
  }
  r(x, y, w, h, col) { this.each(x, y, x + w, y + h, (a, b, id) => { if (a >= x && a < x + w && b >= y && b < y + h) this.px[id] = col; }); return this; }
  eye(x, y, r = 3, iris = OUT, white = '#fff8e8') { return this.d(x, y, OUT, r + 1).d(x, y, white, r).d(x - r * .3, y + .2, iris, r * .62).d(x - r * .5, y - r * .4, '#ffffff', .6); }
  glow(x, y, r, col) { return this.d(x, y, mix(col, OUT, .45), r + 1).d(x, y, col, r).d(x - r * .2, y - r * .2, mix(col, '#ffffff', .75), r * .45); }
  canvas(outline = true) {
    const n = this.n, c = document.createElement('canvas'); c.width = c.height = n + 2;
    const g = c.getContext('2d'), at = (i, j) => i >= 0 && j >= 0 && i < n && j < n ? this.px[j * n + i] : null;
    for (let j = -1; j <= n; j++) for (let i = -1; i <= n; i++) {
      const v = at(i, j);
      if (v) { g.fillStyle = v; g.fillRect(i + 1, j + 1, 1, 1); }
      else if (outline && (at(i - 1, j) || at(i + 1, j) || at(i, j - 1) || at(i, j + 1))) { g.fillStyle = OUT; g.fillRect(i + 1, j + 1, 1, 1); }
    }
    return c;
  }
}

// Beasts face left on a 64x64 stage; feet near y=60.
const EMBER = { fur: '#e2652f', far: '#a8432c', cream: '#fbe3b4', soot: '#4b2434', red: '#e8452a', fire: '#ff9a2c', hot: '#ffe680' };
const canineEye = (s, x, y, w, h, iris) => { s.e(x, y, w + .9, h + .9, OUT, 0, 1); for (let i = 0; i < 2; i++) s.e(x - i * .2, y + i * .9, w - i * .5, h - i * .9, i ? iris : '#6a2418', 0, 1); s.d(x - .3, y + .5, OUT, w * .5).d(x - w * .4, y - h * .45, '#ffffff', w * .38); };
const cindling = s => {
  const { fur, far, cream, soot, red, fire, hot } = EMBER;
  s.b([[42, 46], [52, 48], [60, 40], [61, 29], [55, 11, 1], [53, 21], [47, 15, 1], [46, 27], [41, 36]], red).b([[45, 44], [53, 45], [58, 37], [57, 28], [54, 19, 1], [52, 28], [48, 23, 1], [48, 33], [44, 39]], fire, 6, 1).b([[48, 42], [53, 41], [55, 35], [53, 27, 1], [51, 34], [48, 37]], hot, 5, 1);
  s.b([[26, 46], [32, 46], [31, 54], [32, 60], [25, 60], [26, 53]], far, 4).b([[26, 56], [31, 55], [32, 60], [25, 60]], soot, 3, 1).b([[42, 46], [50, 46], [49, 53], [52, 60], [45, 60], [44, 54]], far, 4).b([[45, 55], [50, 55], [52, 60], [45, 60]], soot, 3, 1);
  s.b([[20, 40], [30, 35], [42, 35], [50, 41], [48, 50], [38, 51], [28, 53], [20, 50]], fur, 9);
  s.b([[36, 41], [44, 39], [49, 45], [46, 52], [46, 60], [38, 60], [39, 54], [36, 49]], fur, 6).b([[39, 56], [46, 55], [46, 60], [36.5, 60], [37, 58]], soot, 3, 1);
  s.b([[18, 46], [27, 46], [26, 54], [26, 60], [18, 60], [19, 54]], fur, 5).b([[19, 56], [26, 55], [26, 60], [16, 60], [16.5, 58]], soot, 3, 1).l(19, 58.4, 19, 60, .3, .3, OUT, 1).l(22, 58.4, 22, 60, .3, .3, OUT, 1).l(39.4, 58.4, 39.4, 60, .3, .3, OUT, 1).l(42.4, 58.4, 42.4, 60, .3, .3, OUT, 1);
  s.b([[15, 36], [29, 36], [32, 42, 1], [28, 43], [27, 48, 1], [23, 46], [20, 52, 1], [18, 46], [14, 47, 1], [14, 41]], cream, 6);
  s.b([[9, 20], [8, 3, 1], [20, 14]], fur, 5).b([[11, 16], [10, 8, 1], [16, 14]], soot, 3, 1);
  s.b([[6, 26], [10, 17], [20, 13], [31, 16], [35, 24], [40, 32, 1], [34, 33], [35, 38, 1], [26, 38], [14, 38], [7, 33]], fur, 11);
  s.b([[23, 17, 1], [27, 7], [35, 1, 1], [37, 11], [34, 23, 1]], fur, 6, 1).b([[27, 17, 1], [30, 10], [34, 6, 1], [34.6, 12], [32, 20, 1]], soot, 4, 1);
  s.b([[13, 18, 1], [12, 12], [16, 9], [15, 4, 1], [21, 8], [25, 3, 1], [25, 11], [22, 15], [22, 21, 1], [18, 16], [15, 20, 1]], fire, 5).b([[15, 16, 1], [16, 12], [19, 10], [23, 7, 1], [22, 12], [19, 14], [18, 17, 1]], hot, 4, 1);
  s.b([[25, 33], [33, 30], [39, 32, 1], [34, 33], [35, 38, 1], [26, 38]], cream, 5, 1).b([[3, 31], [8, 27], [15, 28], [20, 32], [20, 37], [12, 39], [5, 36]], cream, 6, 1);
  s.e(5.2, 29.6, 2.6, 1.9, OUT, 0, 1).d(4.6, 28.9, '#8a7a90', .6).l(6, 34, 10, 35.4, .5, .5, soot, 1).l(10, 35.4, 14, 33.6, .5, .5, soot, 1);
  canineEye(s, 11, 24.4, 1.9, 3, '#ffb02e'); canineEye(s, 23, 24.6, 2.7, 3.6, '#ffb02e'); s.l(8.6, 19, 12, 20.2, .6, .6, soot, 1).l(21, 19.8, 26, 18.4, .7, .6, soot, 1);
};
const pyrehound = s => {
  const { fur, far, cream, soot, red, fire, hot } = EMBER;
  s.b([[44, 42], [52, 43], [60, 35], [63, 22], [58, 4, 1], [55, 16], [49, 8, 1], [49, 22], [42, 33]], red).b([[47, 40], [53, 40], [59, 32], [59, 22], [57, 12, 1], [54, 23], [51, 17, 1], [50, 28], [46, 35]], fire, 6, 1).b([[49, 37], [54, 36], [57, 29], [56, 20, 1], [53, 28], [50, 32]], hot, 5, 1);
  s.b([[24, 42], [31, 42], [29, 51], [29, 60], [22, 60], [24.5, 52]], far, 4).b([[24.5, 52], [29, 51], [29, 60], [21.5, 60], [23, 57]], soot, 3, 1).b([[45, 42], [54, 42], [54, 49], [52, 54], [54, 60], [47, 60], [48, 52]], far, 4).b([[48, 53], [52, 52], [54, 60], [46.5, 60], [48, 57]], soot, 3, 1);
  s.b([[16, 36], [28, 29], [44, 30], [53, 36], [51, 45], [40, 45], [28, 50], [17, 47]], fur, 10);
  s.b([[38, 36], [47, 33], [53, 40], [48, 48], [46, 53], [47, 60], [40, 60], [42, 51], [37, 45]], fur, 7).b([[42, 52], [46, 52], [47, 60], [38.5, 60], [41, 57]], soot, 4, 1);
  s.b([[15, 42], [26, 42], [23, 50], [22, 60], [15, 60], [17, 51]], fur, 6).b([[17, 52], [22.6, 51], [22, 60], [13, 60], [15.5, 57]], soot, 4, 1).l(15.6, 58.4, 15.6, 60, .3, .3, OUT, 1).l(18.6, 58.4, 18.6, 60, .3, .3, OUT, 1).l(41, 58.4, 41, 60, .3, .3, OUT, 1).l(44, 58.4, 44, 60, .3, .3, OUT, 1);
  s.b([[22, 34], [24, 14, 1], [30, 20], [35, 12, 1], [37, 23], [44, 18, 1], [43, 28], [50, 27, 1], [46, 35], [34, 35]], red, 6).b([[25, 34], [27, 22, 1], [31, 26], [35, 19, 1], [36, 28], [42, 24, 1], [41, 32], [34, 34]], fire, 5, 1).b([[28, 34], [29, 28], [34, 25, 1], [35, 31], [38, 33]], hot, 4, 1);
  s.b([[13, 33], [28, 32], [31, 39, 1], [27, 41], [26, 47, 1], [21, 44], [18, 51, 1], [16, 44], [11, 45, 1], [12, 39]], cream, 6);
  s.b([[11, 15], [10, 1, 1], [19, 11]], fur, 4).b([[12.5, 11], [11.5, 5, 1], [16, 10]], soot, 3, 1);
  s.b([[8, 20], [13, 13], [21, 11], [29, 14], [31, 21], [36, 29, 1], [30, 29], [30, 35, 1], [22, 34], [12, 34], [8, 28]], fur, 9);
  s.b([[21, 13], [31, 0, 1], [33, 19]], fur, 5).b([[25, 13], [30, 5, 1], [31, 17]], soot, 3, 1);
  s.b([[22, 29], [29, 26], [35, 29, 1], [30, 30], [30, 35, 1], [22, 34]], cream, 4, 1).b([[0, 27], [5, 23], [12, 23], [18, 28], [18, 33], [9, 35], [2, 32]], cream, 5, 1).b([[4, 23.5], [10, 20], [15, 23], [10, 25]], fur, 4, 1);
  s.e(2.6, 25.2, 2.7, 1.9, OUT, 0, 1).d(2, 24.5, '#8a7a90', .6).l(3, 30.4, 14, 31, .6, .5, OUT, 1).p([[6, 31], [9, 31], [7.6, 35]], '#ffffff', 1).p([[11, 31], [13, 31], [12, 33.6]], '#ffffff', 1);
  canineEye(s, 11, 19.6, 1.6, 1.9, '#ffd23e'); canineEye(s, 20.5, 19.8, 2.4, 2.3, '#ffd23e'); s.l(8.5, 16, 12.6, 18, .9, .8, soot, 1).l(17.8, 17.8, 24.4, 15.2, .9, .9, soot, 1);
};
const frog = (s, big) => {
  const c = big ? '#2f86a8' : '#4aa3d0', b = '#cfeedd', dk = '#1d4a78';
  s.e(48, 52, 9, 8, mix(c, OUT, .2)).e(35, 43, big ? 22 : 17, big ? 17 : 15, c).e(29, 48, big ? 16 : 12, 11, b);
  s.e(20, 58, 7, 3, c).e(48, 59, 8, 3, c).e(30, 32, big ? 19 : 15, big ? 13 : 11, c);
  s.e(20, 21, 6, 6, c).e(39, 21, 6, 6, c).eye(19, 20, 3.4, '#1d4a78', '#fff2b0').eye(38, 20, 3.4, '#1d4a78', '#fff2b0');
  s.l(15, 35, 45, 34, 1, 1, dk).d(24, 29, dk, .8).d(28, 29, dk, .8);
  if (big) { s.p([[18, 36], [20, 42], [23, 36]], '#ffffff').p([[37, 36], [40, 42], [42, 35]], '#ffffff'); for (const [x, y] of [[48, 36], [52, 44], [44, 28]]) s.e(x, y, 3, 2.4, '#e09a4a'); s.p([[26, 14], [22, 12], [34, 11], [32, 15]], '#4a3a5a').p([[25, 12], [26, 3], [32, 3], [32, 12]], '#4a3a5a'); }
  else s.e(47, 38, 2.4, 2, dk).e(43, 45, 2, 1.6, dk).l(29, 12, 31, 20, .8, 1.2, '#5aa845').e(27, 10, 4, 2.4, '#7ac860', .5);
};
const bear = (s, big) => {
  const c = big ? '#4f7a3a' : '#6a9a48', br = '#7a5236', cream = '#d8c490';
  s.e(38, 44, big ? 20 : 15, big ? 15 : 12, br).l(48, 48, 50, 59, 6, 5, br).l(28, 50, 26, 59, 6, 5, br).l(39, 50, 38, 60, 6, 5, mix(br, '#ffffff', .08));
  for (let i = 0; i < (big ? 9 : 6); i++) { const x = 27 + i * (big ? 3.6 : 4.4), y = (big ? 31 : 34) + Math.abs(i - (big ? 4 : 2.5)) * 1.2; s.p([[x - 2.5, y + 5], [x + .5, y - (big ? 7 : 4)], [x + 3, y + 5]], c); }
  s.e(40, 38, big ? 17 : 13, 7, c).e(13, 18, 4.5, 4.5, br).e(32, 17, 4.5, 4.5, br).e(22, 27, 13, 11.5, br).e(17, 32, 7, 5.5, cream).d(13, 29, OUT, 2).l(13, 34, 18, 35, .8, .8, OUT);
  s.eye(17, 23, 2.2, '#3a2010').eye(27, 24, 2.2, '#3a2010').e(25, 15, 6, 3, c, -.3).d(29, 13, '#e85a7a', big ? 2.4 : 1.6).d(29, 13, '#ffd84a', .8);
  if (big) s.d(47, 34, '#e85a7a', 2.2).d(47, 34, '#ffd84a', .8).p([[13, 36], [14, 40], [16, 36]], '#ffffff').p([[18, 36], [20, 40], [21, 36]], '#ffffff');
};
const ART = {
  cindling, pyrehound, brookling: s => frog(s), marshmaw: s => frog(s, 1), briarcub: s => bear(s), brambear: s => bear(s, 1),
  purserat: s => {
    const c = '#8d7a86', g = '#e8b42c', pk = '#e8a0a0';
    s.l(50, 54, 60, 42, 1.8, 1, pk).l(60, 42, 54, 34, 1, .7, pk).e(38, 46, 15, 12, c).e(35, 49, 10, 8, '#d8c8c0');
    s.e(48, 58, 6, 2.6, pk).e(30, 59, 5, 2.4, pk).e(28, 20, 7, 7, c).e(28, 20, 4, 4, pk, 0, 1).e(14, 21, 5.5, 6, c).e(14, 21, 3, 3.6, pk, 0, 1);
    s.e(21, 32, 12, 10, c).e(25, 37, 7, 5.5, '#c8b0ac').l(14, 35, 8, 36, 4, 2, c).d(6.5, 35, pk, 1.8).eye(17, 29, 2.8, '#401020').r(10, 39, 3, 4, '#ffffff');
    s.e(40, 40, 8, 9, '#8a5a30').r(36, 32, 8, 2, g).glow(39, 42, 3, g).glow(17, 53, 3, g).l(24, 46, 18, 50, 2.4, 1.8, c);
  },
  pebblet: s => {
    const c = '#93877c', m = '#6f9a50';
    s.l(24, 50, 22, 59, 5, 5.5, c).l(44, 50, 45, 59, 5, 5.5, c).p([[14, 46], [16, 28], [27, 18], [43, 19], [54, 32], [52, 48], [40, 55], [24, 54]], c);
    s.p([[17, 28], [27, 18], [43, 19], [50, 27], [40, 25], [32, 28], [25, 24]], m).l(12, 40, 6, 50, 4, 4.5, c).l(54, 40, 58, 50, 4, 4.5, c);
    s.glow(25, 36, 3.2, '#ffcf5a').glow(39, 36, 3.2, '#ffcf5a').l(26, 46, 38, 45, 1.2, 1.2, OUT).l(44, 40, 48, 46, .7, .7, '#5a5048').l(33, 12, 33, 19, .8, .8, m).e(36, 11, 3.4, 2, '#8cc060', -.4);
  },
  tolltroll: s => {
    const c = '#7f8a70', dk = '#5a4a3a';
    s.l(28, 48, 25, 58, 6, 6, c).l(44, 48, 46, 58, 6, 6, c).e(36, 38, 18, 16, c).p([[20, 46], [53, 46], [50, 56], [22, 56]], dk);
    s.l(50, 30, 58, 48, 6, 6, c).e(58, 51, 5.5, 5, c).l(8, 6, 14, 60, 2, 2.6, '#8a6a42').p([[1, 5], [18, 3], [18, 14], [2, 16]], '#b08a50').r(6, 8, 8, 1.4, dk).r(6, 11, 6, 1.4, dk);
    s.l(24, 30, 14, 40, 5.5, 5, c).e(13, 41, 5, 4.4, c).e(30, 20, 12, 10, c).e(25, 25, 6, 4.6, mix(c, '#d8a080', .4)).eye(23, 17, 2.4, '#a02020', '#ffe890').eye(33, 17, 2.4, '#a02020', '#ffe890');
    s.l(21, 13, 26, 14, 1.2, 1, OUT).l(31, 14, 37, 12, 1, 1.2, OUT).l(24, 29, 34, 28, .9, .9, OUT).p([[25, 29], [26, 24], [28, 29]], '#fff2d0').p([[32, 29], [34, 23], [35, 28]], '#fff2d0');
    s.p([[22, 10], [30, 5], [40, 12], [36, 13], [28, 9]], '#6f9a50').e(43, 21, 4, 3, c, .4);
  },
  tattlecrow: s => {
    const c = '#474a78', lt = '#7c78e0';
    s.l(34, 50, 32, 60, 1.3, 1.2, '#d8a040').l(41, 50, 43, 60, 1.3, 1.2, '#d8a040').p([[46, 40], [62, 50], [58, 54], [44, 50]], c).e(37, 40, 13, 12, c, .3);
    s.p([[34, 32], [60, 16], [60, 24], [56, 30], [58, 35], [50, 38], [50, 44], [38, 44]], c).l(40, 36, 56, 24, 1, .8, lt).l(42, 40, 53, 33, 1, .8, lt);
    s.e(24, 24, 11, 10, c).p([[22, 15], [28, 3], [31, 10], [38, 6], [33, 19]], lt).p([[15, 22], [1, 27], [15, 30]], '#e8b040').l(3, 27, 15, 26, .6, .6, OUT).eye(20, 22, 3.4, '#a02060', '#fff2b0').e(29, 40, 6, 7, mix(c, '#ffffff', .2), .2, 1);
  },
  wispwick: s => {
    const w = '#e8dcc8', p = '#a04fa8', f = '#d07aff';
    s.p([[18, 30], [46, 30], [50, 50], [46, 60], [41, 53], [36, 61], [30, 54], [24, 61], [20, 53], [13, 58]], w).e(32, 32, 14, 13, w).l(20, 40, 8, 34, 3.4, 2, w).l(45, 40, 57, 34, 3.4, 2, w);
    s.l(24, 27, 23, 37, 2, 1.6, mix(w, '#ffffff', .5), 1).l(42, 26, 43, 40, 2, 1.8, mix(w, '#ffffff', .5), 1).l(32, 20, 33, 14, 1, 1, OUT).e(33, 10, 5, 9, p).e(33, 12, 3.2, 6, f, 0, 1).e(33, 14, 1.6, 3, '#fff0ff', 0, 1);
    s.d(26, 34, OUT, 3.2).d(38, 34, OUT, 3.2).d(26, 34, f, 1.5).d(38, 34, f, 1.5).e(32, 43, 3, 4, '#3a1a40');
  },
  morelle: s => {
    const cap = '#a8784a', st = '#ead9b0', dk = '#5f3d28';
    s.l(25, 52, 23, 59, 4, 4, st).l(40, 52, 42, 59, 4, 4, st).e(32, 46, 13, 11, st).l(20, 44, 12, 50, 3, 2.6, st).l(45, 44, 53, 50, 3, 2.6, st);
    s.e(32, 22, 20, 17, cap); for (const [x, y] of [[20, 20], [28, 12], [38, 11], [46, 20], [36, 22], [26, 26], [44, 29], [18, 29]]) s.e(x, y, 3.4, 3, dk);
    s.eye(27, 42, 2.6, '#40601a').eye(38, 42, 2.6, '#40601a').l(29, 49, 35, 49, .8, .8, dk).e(53, 56, 3, 2.4, cap).l(53, 57, 53, 60, 1.2, 1.2, st).d(10, 30, '#b8d860', 1.2).d(56, 16, '#b8d860', 1.2).d(52, 8, '#b8d860', .9);
  },
  bonejaw: s => {
    const b = '#e6dcc4', dk = '#4a3a5a', g = '#c070ff';
    s.l(50, 38, 62, 26, 1.8, 1, b).l(48, 42, 49, 59, 2.6, 2, b).l(30, 44, 29, 59, 2.6, 2, b).e(40, 40, 13, 8, dk).l(27, 36, 52, 36, 2, 2, b);
    for (let i = 0; i < 5; i++) s.l(31 + i * 4.4, 36, 32 + i * 4.4, 47, 1.2, 1, b); s.l(43, 44, 42, 60, 3, 2.2, b).l(26, 42, 23, 60, 3, 2.2, b);
    s.p([[24, 16], [32, 4], [34, 20]], b).p([[16, 16], [18, 4], [25, 14]], b).e(24, 23, 12, 10, b).p([[18, 21], [2, 26], [3, 31], [20, 31]], b).p([[5, 35], [20, 33], [26, 38], [10, 41]], b);
    for (let i = 0; i < 4; i++) s.p([[4 + i * 4, 30], [5.5 + i * 4, 35], [7 + i * 4, 30]], '#ffffff', 1); s.d(20, 22, OUT, 3.4).d(20, 22, g, 1.7).d(29, 23, OUT, 3).d(29, 23, g, 1.4).d(4, 27, OUT, 1.2);
  },
  slickeel: s => {
    const c = '#5a62c8', y = '#ffe45a', b = '#c8d4ff';
    s.l(54, 58, 40, 56, 3, 6, c).l(40, 56, 22, 54, 6, 7, c).l(22, 54, 30, 42, 7, 7.5, c).l(30, 42, 44, 34, 7.5, 7.5, c).l(44, 34, 34, 20, 7.5, 8, c).l(44, 38, 38, 26, 3, 3, b, 1);
    s.p([[40, 12], [54, 16], [51, 26], [55, 34], [47, 38], [46, 26]], y).e(25, 18, 14, 9, c).e(18, 22, 9, 4.6, b).eye(20, 13, 3, '#20206a', y).l(10, 21, 22, 23, .8, .8, OUT).p([[13, 22], [14, 26], [16, 22]], '#ffffff');
    for (const [x, q] of [[28, 53], [34, 41], [44, 56]]) s.d(x, q, y, 1.6); s.l(8, 8, 4, 12, .7, .7, y).l(4, 12, 8, 14, .7, .7, y).l(8, 14, 3, 19, .7, .7, y);
  },
  mossback: s => {
    const c = '#8a9a5a', sh = '#4a6a3a';
    s.l(48, 50, 50, 59, 5, 5, c).l(27, 50, 26, 59, 5, 5, c).e(37, 40, 22, 17, sh).e(37, 50, 21, 6, '#c8b078');
    for (const [x, y, r] of [[28, 34, 5], [39, 30, 6], [50, 37, 5], [36, 42, 5]]) s.e(x, y, r, r * .8, '#6a8a48');
    s.l(44, 26, 46, 10, 2, 1.6, '#7a5236').e(46, 9, 9, 7, '#6ab04a').e(40, 13, 5, 4, '#8acc5a').d(50, 9, '#e85a5a', 1.4).d(43, 7, '#e85a5a', 1.4).l(20, 46, 14, 38, 5, 5, c).e(11, 35, 9, 7.5, c).eye(9, 33, 2.4, '#40301a').l(4, 39, 12, 40, .8, .8, OUT).l(6, 28, 12, 29, 1.2, 1.2, sh);
  },
  barristacean: s => {
    const c = '#d0563c', w = '#eeeae0';
    for (const x of [18, 25, 44, 51]) s.l(x + (x < 32 ? 4 : -4), 48, x + (x < 32 ? -5 : 5), 59, 2.2, 1.4, c);
    s.l(18, 42, 7, 34, 3.4, 3, c).e(7, 26, 6.5, 8, c, -.3).p([[5, 17], [9, 26], [11, 17]], OUT, 1).l(50, 42, 57, 34, 3.4, 3, c).e(57, 27, 5.5, 7, c, .3).p([[55, 19], [58, 27], [60, 20]], OUT, 1);
    s.e(34, 44, 18, 11, c).p([[26, 47], [42, 47], [38, 56], [34, 50], [30, 56]], '#ffffff').l(27, 36, 26, 26, 1.6, 1.6, c).l(41, 36, 42, 26, 1.6, 1.6, c);
    s.e(34, 17, 13, 9, w); for (const [x, y] of [[21, 20], [20, 26], [47, 20], [48, 26]]) s.e(x, y, 4, 3.4, w); for (let i = 0; i < 4; i++) s.e(26 + i * 5.4, 13, 3, 3, w);
    s.eye(26, 26, 3.4, '#401a10').eye(41, 26, 3.4, '#401a10').l(28, 42, 40, 42, .9, .9, OUT).r(1, 38, 9, 7, '#f6ecd0').r(2, 40, 6, 1, '#8a7a5a').r(2, 42, 5, 1, '#8a7a5a');
  },
  gildmoth: s => {
    const g = '#e8b42c', o = '#b8762a', f = '#f4e4b8';
    s.e(48, 20, 14, 13, g, -.4).e(46, 42, 10, 10, o, .4).e(17, 20, 13, 12, g, .4).e(20, 42, 9, 9, o, -.4);
    for (const x of [16, 50]) s.e(x, 19, 5, 5, '#6a3a5a').glow(x, 19, 2.4, '#ff8a5a'); s.d(20, 43, '#ffe890', 2).d(46, 43, '#ffe890', 2);
    s.e(32, 40, 6, 14, f).l(28, 46, 36, 46, 1, 1, o).l(28, 51, 36, 51, 1, 1, o).e(32, 27, 9, 6, f).e(31, 20, 7.5, 7, f).eye(28, 20, 2.8, '#6a2a5a').eye(36, 20, 2.6, '#6a2a5a').l(29, 14, 22, 5, .8, 1.6, o).l(34, 14, 42, 5, .8, 1.6, o);
  },
  slagworm: s => {
    const c = '#54424a', h = '#ff7a2e';
    for (const [x, y, r] of [[56, 55, 5], [48, 52, 7.5], [38, 48, 10], [29, 39, 12]]) s.e(x, y, r, r, c).e(x - 1, y + r * .55, r * .7, r * .26, h, 0, 1);
    s.e(22, 25, 16, 14, c).e(16, 28, 10, 9.5, '#2a1218').e(16, 28, 7, 6.6, h, 0, 1).e(16, 28, 3.6, 3.4, '#ffe890', 0, 1);
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; s.l(16 + Math.cos(a) * 9.5, 28 + Math.sin(a) * 9, 16 + Math.cos(a) * 5.5, 28 + Math.sin(a) * 5, 1.7, .5, '#fff2d0'); }
    s.glow(27, 15, 2.2, '#ffd84a').glow(33, 19, 1.8, '#ffd84a').p([[24, 12], [30, 2], [31, 13]], '#8a7078').p([[36, 18], [46, 12], [39, 25]], '#8a7078').p([[46, 45], [52, 36], [53, 47]], '#8a7078');
  },
  stormram: s => {
    const w = '#c8ccec', f = '#4a4668', h = '#e0c070';
    for (const [x, d] of [[28, 1], [49, 1], [23, 0], [44, 0]]) s.l(x, 46, x, 59, 3, 2.4, d ? mix(f, OUT, .3) : f);
    s.e(38, 38, 17, 12, w); for (const [x, y] of [[26, 32], [34, 27], [43, 27], [51, 33], [53, 42], [30, 45], [40, 47], [48, 46], [37, 37]]) s.e(x, y, 6, 5.4, w);
    s.e(17, 28, 8, 10, f, .35).e(12, 34, 5, 5, f, 0, 1).eye(14, 25, 2.2, '#2020a0', '#ffe45a').d(9, 34, OUT, 1);
    s.e(25, 22, 9, 9, h).e(25, 22, 5.6, 5.6, mix(h, OUT, .35)).e(25, 22, 3, 3, h).l(18, 16, 24, 14, 3, 4, h).p([[42, 20], [38, 10], [44, 12], [42, 2], [50, 13], [45, 13], [48, 21]], '#ffe45a');
  },
  basalisk: s => {
    const c = '#6a8478', b = '#d0c090', r = '#c8503c';
    s.l(50, 52, 62, 44, 5, 1.5, c).l(47, 48, 50, 58, 5, 3.4, c).l(26, 48, 24, 58, 4.6, 3.4, c).e(38, 45, 17, 9.5, c).e(36, 50, 13, 4.5, b).e(23, 60, 5, 2, c).e(50, 60, 5, 2, c);
    for (let i = 0; i < 6; i++) s.p([[25 + i * 5, 38], [28 + i * 5, 27 + Math.abs(i - 2) * 1.6], [31 + i * 5, 39]], r); s.l(26, 40, 20, 28, 7, 7, c);
    s.p([[18, 14], [15, 3], [21, 9], [24, 1], [27, 9], [33, 5], [30, 17]], r).e(20, 22, 12, 8.5, c).e(12, 26, 8, 4.6, c, 0, 1).e(14, 28, 7, 2.6, b).glow(18, 19, 3.6, '#ffe45a').l(18, 17, 18, 21.5, .8, .8, OUT).l(4, 29, 0, 33, .7, .5, r).d(6, 24, OUT, .8);
  },
  repossessor: s => {
    const w = '#8a5230', g = '#e8b42c', t = '#d86a8a';
    s.l(20, 54, 16, 60, 3, 2.6, '#54424a').l(46, 54, 50, 60, 3, 2.6, '#54424a').p([[9, 34], [55, 34], [53, 56], [11, 56]], w).p([[11, 32], [53, 32], [50, 38], [14, 38]], '#2a1018');
    s.p([[8, 27], [12, 10], [22, 5], [44, 5], [54, 12], [57, 27]], w).r(8, 26, 49, 3, g).r(9, 38, 46, 3, g).r(17, 6, 3, 21, g).r(44, 6, 3, 21, g).r(17, 40, 3, 16, g).r(44, 40, 3, 16, g);
    for (let i = 0; i < 7; i++) s.p([[11 + i * 6.4, 29], [14 + i * 6.4, 35], [17 + i * 6.4, 29]], '#fff2d0').p([[13 + i * 6, 39], [16 + i * 6, 33], [19 + i * 6, 39]], '#fff2d0');
    s.l(30, 37, 20, 46, 4, 4, t).l(20, 46, 14, 55, 4, 2.6, t).glow(26, 18, 3.6, '#ffe45a').glow(39, 18, 3.6, '#ffe45a').d(25, 18, OUT, 1.3).d(38, 18, OUT, 1.3).l(20, 12, 29, 14, 1.3, 1.3, OUT).l(36, 14, 44, 11, 1.3, 1.3, OUT);
  },
  ossric: s => {
    const b = '#e6dcc4', r = '#6a2a52', g = '#e8b42c', e = '#80ffb0';
    s.p([[20, 28], [44, 28], [54, 61], [10, 61]], r).p([[27, 30], [37, 30], [38, 58], [26, 58]], '#3a1a38'); for (let i = 0; i < 4; i++) s.l(27, 34 + i * 4, 37, 34 + i * 4, 1, 1, b);
    s.e(20, 30, 6, 5, g).e(44, 30, 6, 5, g).l(18, 32, 9, 42, 3, 2, b).l(46, 32, 53, 42, 3, 2, b).l(53, 6, 53, 60, 1.4, 1.4, '#7a5236').e(53, 8, 5, 5, g).glow(53, 8, 2.6, e).e(8, 45, 5, 5.5, '#8a5a30').r(5, 40, 6, 1.6, g);
    s.e(32, 19, 10, 9.5, b).p([[25, 24], [39, 24], [37, 31], [27, 31]], b).d(28, 19, OUT, 2.8).d(36, 19, OUT, 2.8).d(28, 19, e, 1.3).d(36, 19, e, 1.3).p([[31, 22], [32, 20], [33.5, 24]], OUT, 1); for (let i = 0; i < 4; i++) s.r(28 + i * 2.4, 26.5, .9, 3, OUT);
    s.p([[21, 13], [20, 2], [26, 8], [32, 0], [38, 8], [44, 2], [43, 13]], g).d(32, 9, '#e84a5a', 1.6);
  },
  saint: s => {
    const c = '#a8d0d0', r = '#2a5a7a', g = '#e8c860';
    s.e(32, 16, 15, 15, g).e(32, 16, 11.5, 11.5, '#17324a'); s.p([[22, 30], [42, 30], [52, 50], [46, 61], [40, 55], [32, 62], [25, 55], [17, 61], [12, 50]], r);
    s.l(20, 34, 6, 24, 4, 2.2, r).l(44, 34, 58, 24, 4, 2.2, r).e(5, 22, 3, 3, c).e(59, 22, 3, 3, c).e(32, 18, 9, 10, c).p([[22, 16], [32, 5], [42, 16], [45, 34], [39, 30], [40, 16], [32, 11], [24, 16], [25, 30], [19, 34]], '#3f7a94');
    s.l(26, 18, 30, 19, .8, .8, OUT).l(34, 19, 38, 18, .8, .8, OUT).glow(32, 12, 2, '#fff0a0').l(30, 24, 34, 24, .8, .8, '#3a5a6a').l(27, 21, 27, 27, .6, .6, '#e8ffff').l(37, 21, 37, 27, .6, .6, '#e8ffff');
    for (const [x, y] of [[26, 42], [37, 40], [31, 50], [42, 51], [20, 50]]) s.eye(x, y, 2.2, '#1a3a5a', '#f0ffe0');
  },
  gryphault: s => {
    const f = '#a8763a', w = '#e8dcc0', b = '#5a62a0';
    s.l(52, 44, 62, 52, 2, 1.4, f).e(61, 54, 3, 3, '#5a3a20').l(48, 44, 50, 59, 5, 3, f).e(41, 42, 14, 9.5, f).p([[34, 38], [32, 12], [42, 2], [60, 3], [62, 12], [58, 14], [61, 21], [55, 22], [56, 29], [49, 29], [48, 38]], b);
    for (const [x, y] of [[54, 8], [52, 17], [48, 25]]) s.l(38, 32, x, y, 1.2, .8, '#9aa2e0'); s.l(40, 46, 41, 59, 4, 3, f).l(26, 44, 22, 57, 3.4, 2.2, w).l(20, 59, 26, 59, 1.6, 1.6, '#e8b040').e(41, 60, 4, 2, f);
    s.e(28, 36, 9, 11, w, .3).e(20, 22, 11, 10, w).p([[20, 13], [28, 4], [30, 16]], w).p([[12, 20], [1, 25], [4, 32], [13, 28]], '#e8b040').eye(17, 20, 2.8, '#a01010', '#ffe45a').l(12, 16, 20, 17, 1.4, 1.2, OUT).r(23, 30, 12, 3, '#d9a520').glow(29, 34, 2.2, '#ffe45a');
  },
  pike: s => {
    const g = '#e0ac2c', k = '#3a3450', skin = '#e8c070';
    s.l(26, 50, 24, 60, 4.5, 4, k).l(39, 50, 41, 60, 4.5, 4, k).e(33, 41, 17, 15, k).p([[27, 28], [39, 28], [36, 46], [33, 50], [30, 46]], '#f0e8d8').p([[31, 30], [35, 30], [36, 42], [33, 46], [30, 42]], '#b03040');
    s.l(48, 34, 58, 44, 5, 5, g).p([[54, 44], [63, 42], [62, 56], [58, 50], [56, 58], [53, 50]], g).l(18, 34, 8, 40, 4, 3.4, k).e(7, 41, 3.4, 3.4, skin).r(1, 24, 10, 14, '#f6ecd0'); for (let i = 0; i < 4; i++) s.r(3, 27 + i * 2.6, 6, 1, '#8a6a5a');
    s.e(32, 18, 12, 11, skin).p([[36, 8], [46, 12], [45, 26], [38, 29], [37, 18]], g).e(24, 9, 7, 3, '#6a4a2a', -.4).eye(27, 17, 3, '#402010').glow(39, 17, 3, '#ff5a3a').l(24, 13, 30, 15, 1, 1, OUT).e(25, 17, 4.6, 4.6, g).d(25, 17, '#d8f0ff', 3.4).d(25, 17, OUT, 1.4);
    s.l(26, 25, 38, 24, 1, 1.4, OUT).l(28, 22, 35, 22, 1.3, 1.3, '#6a4a2a').p([[42, 10], [50, 1], [48, 14]], g).p([[33, 25], [35, 29], [37, 25]], '#ffffff', 1);
  },
  auremaw: (s, molten) => {
    const g = molten ? '#e0502a' : '#dda928', d = molten ? '#5a1a22' : '#9a6418', b = molten ? '#ffc04a' : '#f8e8a8', w = molten ? '#8a2430' : '#b0761c';
    s.p([[34, 34], [36, 8], [46, 1], [63, 4], [58, 14], [62, 22], [54, 25], [55, 34], [46, 36]], w); for (const [x, y] of [[46, 2], [58, 14], [54, 25]]) s.l(37, 32, x, y, 1.6, .8, d);
    s.l(50, 52, 62, 58, 5, 2, g).l(47, 46, 50, 58, 7, 4.5, g).e(39, 45, 17, 12, g).e(33, 49, 11, 8, b); for (let i = 0; i < 3; i++) s.l(25, 45 + i * 4, 40, 46 + i * 4, .7, .7, d);
    s.l(27, 48, 22, 58, 5, 3.6, g).e(20, 60, 5.5, 2.4, g).e(50, 60, 6, 2.4, g).l(30, 40, 26, 22, 8, 6.5, g).l(27, 40, 21, 26, 4, 3, b, 1);
    for (let i = 0; i < 5; i++) s.p([[31 + i * 3.6, 22 + i * 4.6], [37 + i * 4, 18 + i * 4], [35 + i * 3.6, 27 + i * 4.6]], d);
    s.l(28, 12, 42, 3, 2.6, .8, b).l(24, 10, 34, -1, 2.4, .8, b).e(22, 18, 11, 8.5, g).p([[18, 13], [1, 18], [2, 24], [19, 26]], g).p([[4, 27], [18, 26], [25, 29], [10, 33]], g).l(4, 25.4, 19, 26, 1.2, 1.4, '#6a1020', 1);
    for (let i = 0; i < 4; i++) s.p([[4 + i * 4, 24], [5.4 + i * 4, 28], [7 + i * 4, 24]], '#ffffff', 1); s.glow(19, 16, 2.8, molten ? '#fff0a0' : '#ff5a3a').l(19, 14, 19, 18, .7, .7, OUT).l(13, 12, 22, 12, 1.4, 1.2, d).d(4, 19.5, OUT, 1);
    if (!molten) for (const [x, y] of [[12, 60], [32, 61], [40, 60], [58, 61], [6, 61]]) s.glow(x, y, 1.7, '#ffd84a');
  },
};
const artCache = {};
function beastSprite(id, k = 1, variant = 0) {
  const key = id + k + variant;
  if (!artCache[key]) { const s = new Sculpt(64, k); ART[id](s, variant); artCache[key] = s.canvas(); }
  return artCache[key];
}

// Portrait busts, 72x72.
const FACES = {
  roz:    { skin: '#d99a6c', hair: '#b8402c', cut: 'long', top: '#3f6a58', trim: '#e8c060', eye: '#3f7a3a', brow: 1, smirk: 1, freckle: 1, earring: 1 },
  bram:   { skin: '#8a5a3c', hair: '#2a2028', cut: 'short', beard: '#2a2028', top: '#7a8498', trim: '#4a6ab0', eye: '#5a3a1a', scar: 1, broad: 1 },
  vesper: { skin: '#d8c8d0', hair: '#5a4a8a', cut: 'bob', streak: '#d8d0f0', top: '#3a2a4a', trim: '#a04fa8', eye: '#a04fa8', hood: 1 },
  pike:   { skin: '#eab898', hair: '#6a4a2a', cut: 'comb', top: '#3a3450', trim: '#d9a520', eye: '#403020', monocle: 1, tache: '#6a4a2a', frown: 1 },
  hob:    { skin: '#d8a078', hair: '#c8c0b0', cut: 'bald', beard: '#c8c0b0', top: '#8a6a42', trim: '#5a7a3a', eye: '#4a6a8a', old: 1, straw: 1 },
  elsie:  { skin: '#e0a880', hair: '#d8a850', cut: 'braid', top: '#7a5a8a', trim: '#e8dcc0', eye: '#4a6a8a', brow: 1, frown: 1 },
  maren:  { skin: '#6a4430', hair: '#e8e4dc', cut: 'veil', top: '#e8e4dc', trim: '#3f8fd6', eye: '#3a2a1a', old: 1 },
  crane:  { skin: '#f0c8a8', hair: '#2a2a38', cut: 'slick', top: '#8a2030', trim: '#d9a520', eye: '#6a7a8a', brow: 1, frown: 1, scar: 1 },
  maddock:{ skin: '#c88a60', hair: '#5a3a24', cut: 'messy', beard: '#5a3a24', top: '#6a5a48', trim: '#c84a3a', eye: '#5a8a5a', smirk: 1 },
  clerk:  { skin: '#e0b090', hair: '#8a5a3a', cut: 'short', top: '#4a5a7a', trim: '#e8dcc0', eye: '#403020' },
  merchant:{ skin: '#a86a48', hair: '#3a2a20', cut: 'bald', beard: '#3a2a20', top: '#a8602c', trim: '#ffd84a', eye: '#403020', smirk: 1, earring: 1 },
  local:  { skin: '#d8a078', hair: '#7a5236', cut: 'messy', top: '#5a7a6a', trim: '#d8c8a0', eye: '#403020' },
  dame:   { skin: '#c08a68', hair: '#4a2a3a', cut: 'bob', top: '#a04a5a', trim: '#f0e0c0', eye: '#403020', brow: 1 },
  guard:  { skin: '#e0b090', hair: '#4a3a30', cut: 'helm', top: '#8a2030', trim: '#d9a520', eye: '#403020', frown: 1 },
};
function drawFace(f) {
  const s = new Sculpt(72), h = f.hair, sk = f.skin, dk = mix(sk, '#4a1a2a', .45), bw = f.broad ? 4 : 0;
  if (f.hood) s.e(36, 32, 25, 27, f.top);
  if (f.cut === 'long') s.e(36, 32, 21, 22, h).l(20, 34, 16, 60, 8, 6, h).l(52, 34, 56, 60, 8, 6, h);
  if (f.cut === 'bob') s.e(36, 32, 20, 20, h).l(20, 34, 20, 46, 6, 5, h).l(52, 34, 52, 46, 6, 5, h);
  if (f.cut === 'braid') s.e(36, 30, 19, 19, h);
  if (f.cut === 'veil') s.e(36, 32, 24, 25, h).l(18, 34, 14, 66, 9, 10, h).l(54, 34, 58, 66, 9, 10, h);
  s.p([[8 - bw, 74], [14 - bw, 58], [28, 51], [44, 51], [58 + bw, 58], [64 + bw, 74]], f.top).l(36, 44, 36, 55, 7, 8, mix(sk, dk, .3));
  s.p([[27, 51], [36, 61], [45, 51], [49, 54], [37, 72], [35, 72], [23, 54]], f.trim);
  if (f.cut !== 'veil' && !f.hood) s.e(20, 35, 3.4, 5, sk).e(52, 35, 3.4, 5, sk);
  s.e(36, 32, 15.5, 18, sk).e(36, 40, 11.5, 11, sk, 0, 1);
  if (f.beard) s.p([[22, 36], [26, 42], [36, 39], [46, 42], [50, 36], [48, 50], [41, 57], [31, 57], [24, 50]], f.beard);
  if (f.straw) s.e(36, 17, 29, 5, '#d8b860').e(36, 11, 15, 9, '#d8b860').r(22, 14, 28, 3, '#a04030');
  if (f.cut === 'long') s.p([[20, 32], [20, 14], [34, 8], [50, 12], [53, 32], [47, 22], [36, 19], [27, 21]], h);
  if (f.cut === 'bob') s.p([[19, 36], [19, 16], [34, 9], [50, 14], [53, 36], [49, 24], [30, 22]], h);
  if (f.cut === 'short') s.p([[20, 30], [20, 16], [34, 9], [50, 14], [52, 30], [48, 21], [25, 21]], h);
  if (f.cut === 'messy') s.p([[19, 32], [16, 20], [22, 19], [20, 9], [30, 12], [36, 5], [42, 12], [52, 9], [50, 19], [56, 21], [52, 32], [47, 22], [38, 24], [32, 20], [25, 25]], h);
  if (f.cut === 'comb') s.p([[20, 30], [20, 20], [26, 13], [48, 12], [52, 22], [52, 30], [48, 20], [28, 19], [24, 22]], h).l(26, 14, 48, 15, .7, .7, dk);
  if (f.cut === 'slick') s.p([[20, 32], [21, 14], [36, 8], [51, 14], [52, 32], [49, 18], [36, 15], [23, 18]], h).e(54, 20, 6, 5, h);
  if (f.cut === 'braid') s.p([[20, 32], [20, 15], [36, 9], [52, 15], [52, 32], [47, 20], [36, 17], [25, 20]], h).e(54, 42, 5, 5, h).e(55, 50, 4.6, 5, h).e(55, 58, 4, 5, h).r(52, 62, 6, 2, f.top);
  if (f.cut === 'veil') s.p([[17, 36], [18, 14], [36, 6], [54, 14], [55, 36], [49, 19], [36, 15], [23, 19]], h).r(29, 14, 14, 2, f.trim);
  if (f.cut === 'helm') s.p([[18, 32], [19, 13], [36, 5], [53, 13], [54, 32], [49, 24], [23, 24]], '#a8acb8').p([[33, 18], [39, 18], [38, 38], [34, 38]], '#a8acb8').r(19, 20, 34, 2, f.trim);
  if (f.cut === 'bald' && !f.straw) s.e(31, 20, 5, 3, mix(sk, '#ffffff', .35), -.3, 1);
  if (f.streak) s.l(29, 13, 23, 34, 1.8, 1.4, f.streak);
  for (const x of [29.5, 42.5]) { s.r(x - 3.5, 32, 7, 5, '#fff6e8').r(x - 3.5, 31, 7, 1.4, OUT).r(x - 1.5, 32, 3.4, 4.6, f.eye).r(x - .5, 33, 1.6, 2, OUT).r(x - 1.5, 32, 1, 1, '#ffffff'); }
  const by = f.frown ? 1.6 : 0; s.l(25.5, 28 - by, 33, 28 + by, 1, 1, f.old ? '#e8e4dc' : mix(h, OUT, .3)).l(39, 28 + by, 46.5, 28 - by, 1, 1, f.old ? '#e8e4dc' : mix(h, OUT, .3));
  s.l(37, 36, 38, 41, .8, 1, dk).l(35, 41.6, 38, 41.8, .7, .7, dk);
  const lip = mix(sk, '#a02038', .5);
  if (f.smirk) s.l(31, 47, 39, 47.4, 1, 1, lip).l(39, 47.4, 43, 45, 1, .6, lip); else if (f.frown) s.l(32, 47.6, 36, 46.6, .8, .9, lip).l(36, 46.6, 41, 47.8, .9, .8, lip); else s.l(32, 46.6, 41, 46.6, .9, .9, lip);
  if (f.tache) s.l(36, 44, 28, 46, 1.6, .7, f.tache).l(36, 44, 45, 46, 1.6, .7, f.tache);
  if (f.freckle) for (const [x, y] of [[26, 40], [29, 41], [44, 40], [47, 40.5], [31, 39]]) s.d(x, y, dk, .5);
  if (f.scar) s.l(46, 25, 48, 41, .7, .7, mix(sk, '#ffffff', .4));
  if (f.old) s.l(25, 39, 29, 40, .5, .5, dk).l(43, 40, 47, 39, .5, .5, dk);
  if (f.monocle) { for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; s.d(42.5 + Math.cos(a) * 6, 34 + Math.sin(a) * 6, '#ffd84a', .8); } s.l(48, 37, 52, 54, .6, .6, '#d9a520'); }
  if (f.earring) s.d(20, 42, '#ffd84a', 1.6);
  return s.canvas();
}
const faceCache = {};
function facePic(id) {
  if (faceCache[id]) return faceCache[id];
  if (FACES[id]) return faceCache[id] = drawFace(FACES[id]);
  if (ART[id]) return faceCache[id] = beastSprite(id);
  return null;
}

// Map people: 18x24 pixel layers (head, hair, outfit, legs) coloured per character, outlined, and cached. Side views are drawn facing left.
// S/s skin, H/h/L hair, T/t/l top, R/r trim, P/p trousers, B belt, b/g boots, W/E eye, c blush, m mouth, F/f beard, X/x/Y metal, V/v/u hat or cloth
const PEOPLE = {
  headDown: [3, '....SSSSSSSSSS....|...SSSSSSSSSSSS...|...SSSSSSSSSSSS...|...SSSSSSSSSSSS...|...SSWESSSSWESS...|...SSEESSSSEESS...|...ScSSSssSSScS...|....SSSSmmSSSS....|.....ssssssss.....'],
  headLeft: [3, '....SSSSSSSSSS....|...SSSSSSSSSSSS...|...SSSSSSSSSSSS...|...SSSSSSSSSSSS...|...SWESSSSSSSSs...|..SSEESSSSSSSSs...|...ScSSSSSSSSss...|....mmSSSSSSs.....|.....ssssssss.....'],
  headUp: [3, '....SSSSSSSSSS....|...SSSSSSSSSSSS...|...SSSSSSSSSSSS...|...SSSSSSSSSSSS...|...SSSSSSSSSSSS...|...SSSSSSSSSSSS...|...sSSSSSSSSSSs...|....ssssssssss....|.....ssssssss.....'],
  hair: {
    short: { down: [0, '......LLHHHH......|....HLLLHHHHHH....|...HLLHHHHHHHHh...|..HHLHHHHHHHHHHh..|..HHHHHHHHHHHHHh..|..HHhHhSHHhSHHhh..|..Hh..........hh..|..h............h..'],
      left: [0, '......LLHHHHH.....|....LLLHHHHHHHH...|...LLHHHHHHHHHHh..|...HHHHHHHHHHHHh..|...HHHHHHHHHHHHh..|...hShHHHHHHHHhh..|........HHHHHHhh..|.........HsSHHhh..|.........HSsHHh...|...........HHh....|............h.....'],
      up: [0, '......LLHHHH......|....HLLLHHHHHH....|...HLLHHHHHHHHh...|..HHLHHHHHHHHHHh..|..HHHHHHHHHHHHHh..|..HHHHHHHHHHHHHh..|..HHHHHHHHHHHHhh..|..hHHHHHHHHHHHhh..|...hHHHHHHHHHhh...|....hhHhHHhHhh....'] },
    long: { down: [0, '......LLHHHH......|....HLLLHHHHHH....|...HLLLHHHHHHHh...|..HHLLHHHHHHHHHh..|..HHLHHHHHHHHHHh..|..HHHhSSShHHHHhh..|..HHh......hHHhh..|..HH.........Hhh..|..HH..........hh..|..HH..........hh..|..HHh........hhh..|..HHh........hhh..|..hHh........hhh..|...hh........hh...|...h..........h...'],
      left: [0, '......LLHHHHH.....|....LLLHHHHHHHH...|...LLLHHHHHHHHHh..|...LHHHHHHHHHHHh..|...HHHHHHHHHHHHh..|...hSShHHHHHHHhh..|........HHHHHHhh..|........HHHHHHhh..|.........HHHHHhh..|.........HHHHHhh..|.........HHHHHhh..|.........HHHHhhh..|..........HHHhhh..|..........hHHhh...|...........hhh....'],
      up: [0, '......LLHHHH......|....HLLLHHHHHH....|...HLLLHHHHHHHh...|..HHLLHHHHHHHHHh..|..HHLHHHHHHHHHHh..|..HHHHHHHHHHHHHh..|..HHHHHHHHHHHHhh..|..HHHHHhHHHHhHhh..|..HHHHHhHHHHhHhh..|..HHHhHhHHhHhHhh..|..HHHhHHHHhHhHhh..|..HHHhHHHHhHhhhh..|..hHHhHHhHhHhhhh..|...hhHHhHHhhhhh...|....hh.hh.hhh.....'] },
    messy: { down: [-1, '....H...HH...H....|...HHLLHHHH.HHH...|...HLLLHHHHHHHH...|..HHLLHHHHHHHHhhh.|.HHHLHHHHHHHHHHh..|..HHHHHHHHHHHHHhh.|..HhHHhHHSHHhHhh..|..HhhShS.ShS.hhh..|..h............h..'],
      left: [-1, '....H..HH...H.....|...HHLLHHHHHHH.H..|...HLLLHHHHHHHHH..|..LLHHHHHHHHHHHhh.|..HHHHHHHHHHHHHh..|...HHhHHHHHHHHHhhh|...hSShHHHHHHHhh..|........hHHHHHhhh.|.........hsSHHhh..|..........SsHHhh..|............Hh....'],
      up: [-1, '....H...HH...H....|...HHLLHHHH.HHH...|...HLLLHHHHHHHH...|..HHLLHHHHHHHHhhh.|.HHHLHHHHHHHHHHh..|..HHHHHHHHHHHHHhh.|..HHHHHHHHHHHHhhh.|.HHHHHHHHHHHHHhh..|..hHHHHHHHHHHhhh..|...hHhHHhHHhHh....|....h.hh.hh.h.....'] },
    slick: { down: [0, '......LLHHHH......|....LLLHLHHHHH....|...HLLHHLHHHHHh...|...HLHHHHLHHHHh...|..HHh.......hHhh..|..Hh..........hh..|..h............h..'],
      left: [0, '......LLHHHHH.....|....LLHLHHLHHHh...|...hHHHHLHHLHHHh..|......hHHHHHHHHh..|........HHHHHHhh..|.........HHHHHhh..|.........HHHHHhh..|.........HsSHHh...|..........SsHHHh..|............HHhh..|............hh....'],
      up: [0, '......LLHHHH......|....LLHLHLHHHH....|...HLHHLHHLHHHh...|..HHLHHLHHLHHHHh..|..HHHHHHHHHHHHHh..|..HHHHHHHHHHHHHh..|..hHHHHHHHHHHHhh..|...hHHHHHHHHHhh...|....hhHHHHHHhh....|......hHHHHh......|.......hhhh.......'] },
    bald: { down: [2, '.....LSSSSSSS.....|....LLSSSSSSSS....|..................|..................|..H............h..|..Hh..........hh..|..h............h..'],
      left: [2, '.....LSSSSSSS.....|....LLSSSSSSSS....|..................|..................|...........HHHh...|...........HHHhh..|...........hHhh...'],
      up: [2, '.....SSSSSSSS.....|....SSSSSSSSSS....|..................|..................|..HHHHHHHHHHHHHh..|..HHHHHHHHHHHHhh..|...hHhHhHhHhHhh...'] },
  },
  beard: { down: [8, '...F..........f...|...FF.FFFFFF.Ff...|...FFFFFmmFFFFf...|....FFFFFFFFFf....|.....fFFFFFff.....|.......ffff.......'], left: [8, '...........F......|..FFFF...FFF......|..FFmFFFFFFF......|...FFFFFFFFf......|...fFFFFFff.......|....ffff..........'] },
  body: {
    coat: { down: [12, '......TRssRT......|....lTTRssRTTt....|....lTTTRRTTTt....|....lTTTTrTTTt....|....lTTTTRTTTt....|....tBBBBRBBBB....|....lTTTTrTTTt....|....lTTtTTtTTt....|....TTtt..tttt....'],
      left: [12, '......RsTTTt......|.....lTTTTTTt.....|.....RTTTTTTt.....|.....rTTTTTTt.....|.....RTTTTTTt.....|.....BBBBBBBB.....|.....lTTTTTTt.....|.....lTTTTtTt.....|.....TTTTttTTt....'],
      up: [12, '......TTTTTT......|....lTTTTTTTTt....|....lTTTTTTTTt....|....lTTTTTTTTt....|....lTTTTTTTTt....|....BBBBBBBBBB....|....lTTTttTTTt....|....lTTTttTTTt....|....TTTt..tTtt....'] },
    robe: { down: [12, '......TRssRT......|....lTTRRRRTTt....|....lTTTRRTTTt....|....lTTTRRTTTt....|....tTTTRRTTtt....|....RRRRRRRRRR....|....lTTTTTTTTt....|...lTTTtTTtTTTt...|...lTTTtTTtTTTt...|...lTTtTTTTtTTt...|...RRRRRRRRRRRr...'],
      left: [12, '......RRTTTt......|.....lTTTTTTt.....|.....lTTTTTTt.....|.....lTTTTTTt.....|.....tTTTTTtt.....|.....RRRRRRRR.....|.....lTTTTTTt.....|....lTTtTTtTTt....|....lTTtTTtTTtt...|...lTTTtTTTtTTt...|...RRRRRRRRRRRr...'],
      up: [12, '......TTTTTT......|....lTTTTTTTTt....|....lTTTTTTTTt....|....lTTTTTTTTt....|....tTTTTTTTtt....|....RRRRRRRRRR....|....lTTTTTTTTt....|...lTTTtTTtTTTt...|...lTTTtTTtTTTt...|...lTTtTTTTtTTt...|...RRRRRRRRRRRr...'] },
    dress: { down: [12, '......RssssR......|....lTTRssRTTt....|....lTTTRRTTTt....|....tTTTTTTTtt....|.....RRRRRRRR.....|....lTVVVVVVTt....|....lTVVVVVVTt....|...lTTVVVVvVTTt...|...lTTVVVvvVTTt...|...tTTtVvvvtTtt...|.....ttttttt......'],
      left: [12, '......ssTTTt......|.....RTTTTTTt.....|.....lTTTTTTt.....|.....tTTTTTtt.....|......RRRRRR......|.....VTTTTTTt.....|.....VVTTTTTt.....|....VVVTTtTTTt....|....VVvTTtTTTtt...|....vvvTtTTTttt...|.....tttttttt.....'],
      up: [12, '......TTTTTT......|....lTTTTTTTTt....|....lTTTTTTTTt....|....tTTTTTTTtt....|.....RRRRRRRR.....|....lTTTVVTTTt....|....lTTVTTVTTt....|...lTTTtTTtTTTt...|...lTTTtTTtTTTt...|...tTTtTTTTtTtt...|.....ttttttt......'] },
    plate: { down: [12, '......XRRRRx......|...YXXRRRRRRXXx...|...YXXYXXXXxXXx...|....xYXXXXXXx.....|....xYXXXXXXx.....|....BBBBYYBBBB....|....RRRRxxRRRr....|....RRRr..RRrr....|....Xx......xx....'],
      left: [12, '......RRRXXx......|.....YXXYXXXx.....|.....YXXYXXXx.....|.....YXXXXXXx.....|.....YXXXXXXx.....|.....BBBBBBBB.....|.....RRRRRRRr.....|.....RRRRRrrr.....|......Xx..xx......'],
      up: [12, '......XRRRRx......|...YXXRRRRRRXXx...|...YXRRRRRRRRXx...|....xRRRRRRRr.....|....RRRRRRRRRr....|....RRRRRRRRRr....|....RRRRRRRRRr....|....RRrRRRRrRr....|....rrr.rr.rrr....'] },
    apron: { down: [12, '......TRssRT......|....lTTVTTVTTt....|....lTTVVVVTTt....|....lTTVVVVTTt....|....tBBVVVVBBt....|....lTVVVVVVTt....|....lTVVVVVvTt....|....lTVvVVvvTt....|.....PVVVvvvp.....'],
      left: [12, '......RsTTTt......|.....VTTTTTTt.....|.....VVTTTTTt.....|.....VVTTTTTt.....|.....VVBBBBBB.....|.....VVTTTTTt.....|.....VVTTTTTt.....|.....VvvTTTtt.....|......vvPPpp......'],
      up: [12, '......TTTTTT......|....lTVTTTTVTt....|....lTTVTTVTTt....|....lTTTVVTTTt....|....tBBBVVBBBt....|....lTTTTTTTTt....|....lTTTTTTTTt....|....lTTtTTtTTt....|.....PPpppPpp.....'] },
  },
  hat: { down: [-2, '......uVVVVv......|.....uVVVVVVv.....|.....uVVVVVVv.....|.....RRRRRRRR.....|..uVVVVVVVVVVVVv..|.uVVVVVVVVVVVVVVv.|...vvvvvvvvvvvv...'] },
  helm: { down: [-3, '........TT........|.......TTTt.......|........Tt........|.....YXXXXXXx.....|...YYXXXXXXXXXx...|...YXXXXXXXXXXx...|..YXXXXXXXXXXXXx..|..YXXXXXxxXXXXXx..|..xxxxxxXxxxxxxx..|..Xx....Xx....Xx..|..Xx....xx....Xx..|..Xx..........Xx..|...x..........x...'],
    left: [-3, '........TTT.......|.......TTTTt......|........TTt.......|.....YXXXXXXx.....|...YYXXXXXXXXXx...|...YXXXXXXXXXXXx..|...XXXXXXXXXXXXx..|...XXXXXXXXXXXXx..|...xxxxxxxxxxxxx..|..........XXXXxx..|..........XXXXxx..|..........XXXXx...|...........XXx....'],
    up: [-3, '........TT........|.......TTTt.......|........Tt........|.....YXXXXXXx.....|...YYXXXXXXXXXx...|...YXXXXXXXXXXx...|..YXXXXXXXXXXXXx..|..YXXXXXXXXXXXXx..|..YXXXXXXXXXXXXx..|..XXXXXXXXXXXXxx..|..XXXXXXXXXXXxxx..|...xXXXXXXXXxxx...|....xxxxxxxxxx....'] },
  hood: { down: [-1, '.......uVVV.......|.....uuVVVVVV.....|...uuVVVVVVVVVv...|..uVVVVVVVVVVVVv..|..uVVVvvvvvvVVVv..|.uVVvHHHHHHHHvVVv.|.uVvhHhHSHHhHhvVv.|.uVvHh......hHvVv.|.uVvH........hvVv.|.uVVv........vVvv.|..uVv........vVv..|..uVVv......vVvv..|...uVVv....vVvv...|....uVVv..vVvv....'],
    left: [-1, '.......uVVVV......|.....uuVVVVVVV....|...uuVVVVVVVVVVv..|...uVVVVVVVVVVVVv.|...vvvvvVVVVVVVVv.|...HHHHhvVVVVVVVv.|...hHSHHhvVVVVVVvv|.......hHvVVVVVvv.|........hvVVVVVvv.|........hvVVVVvvv.|.........vVVVVvv..|........vVVVVvvv..|......vVVVVVVvv...|......vVVVVVvv....'],
    up: [-1, '.......uVVV.......|.....uuVVVVVV.....|...uuVVVVVVVVVv...|..uVVVVVVVVVVVVv..|..uVVVVVVVVVVVVv..|.uVVVVVVVVVVVVVVv.|.uVVVVVVVVVVVVVVv.|.uVVVVVVvVVVVVVVv.|.uVVVVVVvVVVVVVvv.|.uVVVVVVvVVVVVVvv.|..uVVVVVvVVVVVvv..|..uVVVVVvVVVVvvv..|...vVVVVvVVVvvv...|....vvvvvvvvvv....'] },
};
const personCache = {};
function personSprite(o, dir, step) {
  const key = [o.skin, o.hair, o.cut, o.top, o.trim, o.fit, o.cloth, dir, step].join();
  if (personCache[key]) return personCache[key];
  const view = dir === 'right' ? 'left' : dir, side = view === 'left', W = 20, H = 32, px = new Array(W * H).fill(null), D = PEOPLE;
  const shade = (c, a = .34) => mix(c, '#2a1038', a), lit = (c, a = .3) => mix(c, '#fff0c0', a), legs = o.legs || '#4a3f58', trim = o.trim || lit(o.top, .45), cloth = o.cloth || '#e8dcc0', beard = o.beard || o.hair;
  const C = { S: o.skin, s: mix(o.skin, '#7a2a40', .3), c: mix(o.skin, '#e0405a', .3), m: mix(o.skin, '#7a2030', .42), W: '#fff8ea', E: '#2a1830', H: o.hair, h: shade(o.hair), L: lit(o.hair), F: beard, f: shade(beard), T: o.top, t: shade(o.top), l: lit(o.top, .22), R: trim, r: shade(trim), P: legs, p: shade(legs), B: '#4a2c24', b: '#38242c', g: '#6e4c48', X: '#a4a9ba', x: '#6d7186', Y: '#e2e6f0', V: cloth, v: shade(cloth, .28), u: lit(cloth, .5) };
  const put = (layer, dy = 0, flip = 0) => layer[1].split('|').forEach((row, j) => { for (let i = 0; i < 18; i++) { const k = row[flip ? 17 - i : i], y = layer[0] + j + dy + 5; if (k !== '.' && k && y >= 0 && y < H) px[y * W + i + 1] = C[k]; } });
  const fit = D.body[o.fit || 'coat'];
  // step 0 stands still; 1 to 12 are one full stride, and the feet never move more than a pixel between frames
  const swing = step ? Math.sin((step - 1) / 12 * Math.PI * 2) : 0, lift = step ? Math.cos((step - 1) / 12 * Math.PI * 2) : 0, reach = Math.round(swing * 2.4);
  const dot = (x, y, c) => { px[(y + 5) * W + x + 1] = C[c]; };
  const leg = (x, dx, up, cloth, boot) => { for (let y = 20; y < 24; y++) { const foot = y >= 22, X = x + Math.round(dx * (y === 20 ? .3 : y === 21 ? .6 : 1)); for (let i = foot ? -1 : 0; i < 3; i++) dot(X + i, foot ? y - up : y, foot ? (i === -1 && y === 22 ? 'g' : boot) : cloth); } };
  if (side) { leg(8, -reach, lift < -.6 ? 1 : 0, 'p', 'b'); leg(7, reach, lift < -.6 ? 0 : lift > .6 ? 1 : 0, 'P', 'b'); }
  else for (const [x, up, c] of [[5, Math.max(0, Math.round(swing * 1.4)), 'P'], [10, Math.max(0, Math.round(-swing * 1.4)), 'p']]) for (let y = 20; y < 24; y++) for (let i = 0; i < 3; i++) { const foot = y >= 22; if (foot || !up) dot(x + i, foot ? y - up : y, foot ? (y === 22 && i === 1 ? 'g' : 'b') : c); }
  const arm = (x, y, n, a, b) => { for (let j = 0; j < n; j++) { px[(y + j + 5) * W + x + 1] = j > n - 2 ? C.S : C[a]; px[(y + j + 5) * W + x + 2] = j > n - 2 ? C.s : C[b]; } };
  const plate = o.fit === 'plate', [a1, a2] = plate ? ['X', 'x'] : ['T', 't'];
  if (!side) { arm(2, 13, 6, plate ? 'Y' : 'l', a1); arm(14, 13, 6, a1, a2); }
  put(fit[view]);
  if (side) for (let j = 0; j < 6; j++) { const x = 8 - Math.round(swing * j / 5); for (let i = 0; i < 3; i++) px[(14 + j + 5) * W + x + i + 1] = j === 5 ? (i < 2 ? C.S : C.s) : C[i === 0 ? (plate ? 'Y' : 'l') : i === 1 ? a1 : a2]; if (j < 5) px[(14 + j + 5) * W + x + 4] = C[a2]; }
  put(D['head' + view[0].toUpperCase() + view.slice(1)]);
  if (o.cut === 'hood' || o.cut === 'helm') put(D[o.cut][view]); else put(D.hair[o.cut || (o.long ? 'long' : 'short')][view]);
  if (o.beard && view !== 'up') put(D.beard[view]);
  if (o.hat) { C.V = o.hat; C.v = shade(o.hat, .3); C.u = lit(o.hat, .5); C.R = '#a83a3a'; put(D.hat.down); }
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), at = (i, j) => i >= 0 && j >= 0 && i < W && j < H ? px[j * W + i] : null; if (dir === 'right') { g.translate(W, 0); g.scale(-1, 1); }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const v = at(i, j) || ((at(i - 1, j) || at(i + 1, j) || at(i, j - 1) || at(i, j + 1)) ? OUT : null); if (v) { g.fillStyle = v; g.fillRect(i, j, 1, 1); } }
  return personCache[key] = c;
}
// x, y is the top left of a 16x22 box; the feet land on its bottom edge.
function drawPerson(g, x, y, o, dir, step) {
  g.fillStyle = 'rgba(20,10,30,.28)'; for (const [a, b, w] of [[3, 19, 10], [1, 20, 14], [1, 21, 14], [3, 22, 10]]) g.fillRect(x + a, y + b, w, 1);
  g.drawImage(personSprite(o, dir, step), x - 2, y - 8);
}

// 11x11 icons for move types and battle actions
const GLYPHS = {
  ember: '....#......|....##.....|...###..#..|..####.##..|..#######..|.#########.|.####.####.|.###...###.|.###...###.|..###.###..|...#####...',
  tide: '.....#.....|.....#.....|....###....|....###....|...#####...|..#######..|..#######..|.##.######.|.##..#####.|..##.####..|...#####...',
  thorn: '........###|.....######|...########|..#####.##.|.#####.###.|.####.####.|.###.####..|.##.####...|..#####....|.#.........|#..........',
  stone: '...........|...#####...|..#######..|.####.####.|.###.#####.|####.######|###.#######|###########|##########.|.########..|...........',
  storm: '......###..|.....###...|....###....|...###.....|..#######..|.....###...|....###....|...###.....|..##.......|.##........|.#.........',
  hex: '...........|...#####...|..#.....#..|.#..###..#.|#..##.##..#|#..#...#..#|#..##.##..#|.#..###..#.|..#.....#..|...#####...|...........',
  gild: '...#####...|..#######..|.###...###.|.##.###.##.|###.#######|###.#######|.##.###.##.|.###...###.|..#######..|...#####...|...........',
  brace: '###########|#....#....#|#....#....#|#....#....#|#....#....#|###########|#....#....#|.#...#...#.|..#..#..#..|...#.#.#...|....###....',
  swap: '.......#...|.......##..|.#########.|.##########|.......##..|...........|..##.......|##########.|.#########.|..##.......|...#.......',
  item: '...#####...|....#.#....|....#.#....|...#...#...|..#.....#..|.#.......#.|.#########.|.##.######.|.##.######.|.#########.|..#######..',
  writ: '.#########.|##.......#.|.#.#####.#.|.#.......#.|.#.#####.#.|.#.......#.|.#.###...#.|.#.....##..|.#.....###.|.#########.|...........',
  assist: '.....#.....|.....#.....|....###....|....###....|###########|.#########.|..#######..|..#######..|.####.####.|.##.....##.|.#.......#.',
  flee: '..####.....|..####.....|..####.....|..####.....|..#####....|..########.|..#########|..#########|...........|..##.###...|...........',
};
const glyphCache = {};
function glyph(name, color) {
  if (!glyphCache[name]) {
    const c = document.createElement('canvas'); c.width = c.height = 11; const g = c.getContext('2d'); g.fillStyle = color;
    GLYPHS[name].split('|').forEach((row, y) => [...row].forEach((p, x) => p === '#' && g.fillRect(x, y, 1, 1))); glyphCache[name] = c.toDataURL();
  }
  return `<img class="glyph" src="${glyphCache[name]}" alt="">`;
}
