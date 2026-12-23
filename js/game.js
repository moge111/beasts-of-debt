// Game state, overworld, saving and rendering.
const SAVE_KEY = 'beasts-of-debt.save';
class Defeat extends Error {}
const freshState = () => ({ v: 1, on: false, name: 'Tally', look: 0, map: 'mossgate', x: 20, y: 10, dir: 'down', party: [], box: [], items: {}, coin: 45, F: {}, dead: {}, chests: {}, love: {}, allies: [], ally: null, respawn: { map: 'mossgate', x: 20, y: 13 }, time: 0, quick: false });
let G = freshState();
const cv = $('cv'), cx = cv.getContext('2d');
const View = { s: 3, w: 0, h: 0, ground: null, shake: 0, motes: [] };
const P = { px: 0, py: 0, t: 1, fx: 0, fy: 0, walk: 0, safe: 0 };
let foes = [], keys = new Set(), fresh = false, tapped = null; // tapped remembers presses shorter than a frame or made mid-step
const stopKeys = () => { keys.clear(); fresh = false; tapped = null; };
const map = () => MAPS[G.map];
const active = e => !e.if || e.if(G.F);

function hud() { $('hud').hidden = !G.on || Bat.on; $('place').textContent = map().name; $('goal').textContent = objective(); $('coin').textContent = `${G.coin} crowns`; $('touch').hidden = !G.on || Bat.on || !matchMedia('(pointer:coarse)').matches; }
function give(k, n) { G.items[k] = (G.items[k] || 0) + n; toast(`Received ${ITEMS[k].n}${n > 1 ? ` x${n}` : ''}.`); }
function coins(n) { G.coin = Math.max(0, G.coin + n); if (n) { toast(n > 0 ? `Gained ${n} crowns.` : `Spent ${-n} crowns.`); sfx('coin'); } hud(); }
function healAll() { for (const u of G.party.concat(G.box)) u.hp = maxHp(u); }
function shake(n) { View.shake = Math.max(View.shake, n); }
function redrawMap() { View.ground = drawGround(map(), G.F); }

const stateJson = () => JSON.stringify(G);
function save() { if (!G.on || G.F.ended) return; try { localStorage.setItem(SAVE_KEY, stateJson()); } catch { /* storage may be blocked; save codes still work */ } }
function readSave() { try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch { return null; } }
const saveCode = () => btoa(unescape(encodeURIComponent(stateJson())));
function restore(s) { if (!s || !MAPS[s.map] || !Array.isArray(s.party) || !s.party.every(u => SPECIES[u.sp])) return false; G = Object.assign(freshState(), s, { on: true }); enterMap(); return true; }
function loadCode(c) { try { return restore(JSON.parse(decodeURIComponent(escape(atob(c.trim()))))); } catch { return false; } }

function spawnFoes() { foes = map().ents.filter(e => e.k === 'foe' && !G.dead[e.id]).map(e => ({ e, x: e.x, y: e.y, px: e.x, py: e.y, t: 1, fx: e.x, fy: e.y, cd: Math.random(), stun: 0 })); }
function enterMap() { P.px = P.fx = G.x; P.py = P.fy = G.y; P.t = 1; P.safe = 1.2; P.ally = null; redrawMap(); spawnFoes(); View.motes = Array.from({ length: 34 }, () => ({ x: Math.random(), y: Math.random(), s: .2 + Math.random(), p: Math.random() * 6 })); $('title').hidden = true; if (G.F.ended) delete G.F.ended; music(map().music); hud(); }
async function travel(to, x, y) { UI.busy++; stopKeys(); $('veil').classList.add('on'); await wait(400); Object.assign(G, { map: to, x, y }); enterMap(); save(); $('veil').classList.remove('on'); UI.busy--; }

// Scenes run one at a time. Losing a fight unwinds the scene and returns you to the last shrine.
async function run(fn, ...a) {
  if (UI.busy) return;
  UI.busy++; stopKeys();
  try { await fn(...a); } catch (e) {
    if (!(e instanceof Defeat)) { UI.busy = 1; console.error(e); toast('Something went wrong in that scene.'); }
    else { UI.busy = 1; const lost = Math.floor(G.coin * .2); G.coin -= lost; healAll(); G.dead = {}; await fade(true); Object.assign(G, G.respawn); enterMap(); await fade(false); await say(null, `You wake at the last shrine you rested at. Someone has gone through your pockets${lost ? ` for ${lost} crowns` : ''} and left a receipt.`); }
  }
  UI.busy--; stopKeys(); P.safe = Math.max(P.safe, 1); hud(); save();
}
async function fight(o) {
  const list = o.foes.map(([sp, lv, mul, nick]) => { const u = newBeast(sp, lv); if (mul) u.hpMul = mul; if (nick) u.nick = nick; return u; });
  const { r, caught } = await runBattle(list, { wild: o.wild, smart: o.smart, boss: o.boss, bg: o.bg });
  if (r === 'lose' && !o.canLose) throw new Defeat();
  if (caught) {
    const w = DEBTORS[caught.who];
    if (G.party.length < 4) G.party.push(caught); else G.box.push(caught);
    await say(null, `${SPECIES[caught.sp].n} contracted. "${SPECIES[caught.sp].d}" ${G.F.truth ? `Formerly ${w[0]}, ${w[1]}.` : `The contract lists ${caught.owed} crowns outstanding, for "${w[2]}". Odd thing for a beast to owe.`}${G.party.includes(caught) ? '' : ' It waits for you in storage at any shrine.'}`);
  }
  if (o.canLose && r === 'lose') return r;
  if (!G.party.some(u => u.hp > 0)) G.party[0].hp = 1;
  return r;
}

function solid(x, y, forFoe) {
  const m = map(), v = m.at(x, y);
  if ('123'.includes(v) ? !G.F['valve' + v] : !OPEN.includes(v)) return true;
  if ((m.deco[x + ',' + y] || {}).solid) return true;
  if (m.ents.some(e => e.x === x && e.y === y && e.k !== 'foe' && e.k !== 'trigger' && active(e))) return true;
  return forFoe ? foes.some(f => f.x === x && f.y === y) || m.exits.some(z => x >= z.x - 1 && x <= z.x + z.w && y >= z.y - 1 && y <= z.y + z.h) : false;
}
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const entAt = (x, y) => map().ents.find(e => e.x === x && e.y === y && !['foe', 'trigger', 'prop'].includes(e.k) && active(e));
function interact(e) {
  if (!e) return;
  if (e.k === 'npc' && !e.beast) e.face = { up: 'down', down: 'up', left: 'right', right: 'left' }[G.dir];
  if (e.k === 'sign') return run(() => say(null, e.text));
  if (e.k === 'shrine') return run(shrineMenu);
  if (e.k === 'chest') return run(async () => { if (G.chests[e.id]) return say(null, 'Empty. You check again, in case.'); G.chests[e.id] = 1; sfx('open'); give(e.item, e.n); });
  if (e.scene) return run(SCENES[e.scene], e);
}
function act() { const [dx, dy] = DIRS[G.dir]; interact(entAt(G.x + dx, G.y + dy)); }

function tryMove(d) {
  G.dir = d; const [dx, dy] = DIRS[d], x = G.x + dx, y = G.y + dy;
  if (solid(x, y)) { const e = entAt(x, y); if (fresh && e && ['door', 'block'].includes(e.k)) interact(e); fresh = false; return; }
  fresh = false; const from = P.ally ? P.ally.to : [G.x, G.y]; P.ally = { from, to: [G.x, G.y], dir: G.x > from[0] ? 'right' : G.x < from[0] ? 'left' : G.y < from[1] ? 'up' : G.y > from[1] ? 'down' : d }; // the companion steps where you just stood
  P.fx = G.x; P.fy = G.y; G.x = x; G.y = y; P.t = 0;
}
function arrived() {
  const z = map().exits.find(z => G.x >= z.x && G.x < z.x + z.w && G.y >= z.y && G.y < z.y + z.h); if (z) return void run(() => travel(z.to, z.tx, z.ty));
  const t = map().ents.find(e => e.k === 'trigger' && active(e) && G.x >= e.x && G.x < e.x + e.w && G.y >= e.y && G.y < e.y + e.h); if (t) run(SCENES[t.scene], t);
}
function touchFoe(f) {
  run(async () => {
    sfx('alert'); const r = await fight({ foes: [[f.e.sp, f.e.lv], ...f.e.pack], wild: true });
    if (r === 'win') { G.dead[f.e.id] = 1; foes = foes.filter(o => o !== f); } else { f.stun = 4; P.safe = 2.5; }
  });
}
function update(dt) {
  if (!G.on) return; G.time += dt;
  let spare = 0; const place = () => { P.px = P.fx + (G.x - P.fx) * P.t; P.py = P.fy + (G.y - P.fy) * P.t; };
  if (P.t < 1) { P.walk += dt / .2; P.t += dt / .2; if (P.t > .999) { spare = Math.max(0, P.t - 1); P.t = 1; } place(); if (P.t === 1 && !UI.busy) arrived(); }
  for (const f of foes) if (f.t < 1) { f.t = Math.min(1, f.t + dt / f.sp); f.px = f.fx + (f.x - f.fx) * f.t; f.py = f.fy + (f.y - f.fy) * f.t; }
  if (UI.busy || Bat.on) return;
  P.safe -= dt;
  if (P.t === 1) { const d = keys.values().next().value || tapped; tapped = null; if (d) tryMove(d); if (P.t === 0) { P.t = Math.min(.9, spare); place(); } else P.walk = 0;  } // time left over from the last tile keeps the pace even
 
  if (UI.busy || !G.party.length) return;
  for (const f of foes) {
    f.stun -= dt; f.cd -= dt; const dx = G.x - f.x, dy = G.y - f.y, far = Math.abs(dx) + Math.abs(dy);
    if (f.stun <= 0 && P.safe <= 0 && Math.abs(P.px - f.px) + Math.abs(P.py - f.py) < 1.1) return touchFoe(f);
    if (f.cd > 0 || f.t < 1) continue;
    const hunt = far < 5 && f.stun <= 0 && P.safe <= 0; if (hunt && !f.saw) { f.saw = 1; f.alert = .6; sfx('blip'); } if (!hunt) f.saw = 0;
    let s = hunt ? (Math.abs(dx) > Math.abs(dy) ? [[Math.sign(dx), 0], [0, Math.sign(dy)]] : [[0, Math.sign(dy)], [Math.sign(dx), 0]]) : [Object.values(DIRS)[Math.floor(Math.random() * 4)]];
    s = s.find(([i, j]) => (i || j) && !solid(f.x + i, f.y + j, true) && !(f.x + i === G.x && f.y + j === G.y) && (hunt || Math.abs(f.x + i - f.e.x) + Math.abs(f.y + j - f.e.y) < 4));
    f.cd = hunt ? .34 : .8 + Math.random() * 1.6; if (s) { f.fx = f.x; f.fy = f.y; f.x += s[0]; f.y += s[1]; f.t = 0; f.sp = hunt ? .3 : .5; }
  }
}

// ---- Rendering ----
function resize() {
  const W = View.W = innerWidth, H = View.H = innerHeight; View.split = W > H && H <= 700 && W <= 1000; document.body.classList.toggle('split', View.split); stopKeys(); Bat.top = 0; $('cmds').style.minHeight = '';
  View.s = Math.max(2, Math.round(Math.min(W / 210, H / 190)));
  View.w = Math.ceil(W / View.s); View.h = Math.ceil(H / View.s); setDetail(1); cv.style.width = View.w * View.s + 'px'; cv.style.height = View.h * View.s + 'px';
}
// How many canvas pixels each art pixel gets. More than 1 lets the map scroll in steps smaller than an art pixel.
function setDetail(k) { cv.width = View.w * k; cv.height = View.h * k; cx.setTransform(k, 0, 0, k, 0, 0); cx.imageSmoothingEnabled = false; }
// The map uses the phone's real pixels where that makes scrolling more even, unless the screen is too big to redraw quickly
function mapDetail() { const dpr = Math.min(3, Math.round(devicePixelRatio || 1)); return View.s % 3 && View.W * View.H * dpr * dpr < 6e6 ? View.s * dpr : View.s; }
function needDetail(k) { if (cv.width !== View.w * k) setDetail(k); }
// Safari keeps old button heights when their width changes, so rebuild their boxes
let cmdsWidth = 0;
function refitCommands() {
  const cmds = $('cmds'), width = cmds.clientWidth; if (!width || width === cmdsWidth) return;
  cmdsWidth = width; const focused = document.activeElement;
  cmds.style.display = 'none'; cmds.offsetHeight; cmds.style.display = ''; if (cmds.contains(focused)) focused.focus();
}
const lightCv = document.createElement('canvas');
function drawWorld(now) {
  const k = mapDetail(); needDetail(k); const m = map(), th = THEMES[m.theme], { w, h } = View, bob = Math.sin(now / 300), snap = v => Math.round(v * k) / k, heroX = snap(P.px * T), heroY = snap(P.py * T);
  const clampCam = (c, view, size) => size <= view ? (size - view) / 2 : Math.max(0, Math.min(size - view, c));
  let X = clampCam(heroX + 8 - (w >> 1), w, m.w * T), Y = clampCam(heroY + 8 - (h >> 1), h, m.h * T);
  if (View.shake > .5) { X += Math.round((Math.random() - .5) * View.shake); Y += Math.round((Math.random() - .5) * View.shake); }
  cx.fillStyle = OUT; cx.fillRect(0, 0, w, h); cx.drawImage(View.ground, -X, -Y);
  const x0 = Math.floor(X / T) - 2, x1 = x0 + Math.ceil(w / T) + 4, y0 = Math.floor(Y / T) - 1, y1 = y0 + Math.ceil(h / T) + 5;
  // Moving glints on liquids
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const v = m.at(x, y), wet = v === 'w' || v === 'l' || ('123'.includes(v) && !G.F['valve' + v]); if (!wet) continue; const k = Math.floor(now / 420 + x * 3 + y * 5) % 6; if (k < 3) { cx.fillStyle = v === 'l' ? '#ffd070' : mix(th.w, '#ffffff', .42); cx.fillRect(x * T - X + 3 + k * 2, y * T - Y + 5 + (x * 7 + y * 3) % 8, 5 - k, 1); } }
  const q = [], prop = (kind, x, y, v, z = 0) => q.push([y * T + 15 + z, () => { const c = propArt(kind, m.theme, v); cx.drawImage(c, x * T - X - 13, y * T - Y - 25); }]);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const v = m.at(x, y); if (v === 'T' && x >= 0 && y >= 0 && x < m.w && y < m.h) prop('tree', x, y, (x * 7 + y * 13) % 3); const d = m.deco[x + ',' + y]; if (d) { if (d.kind === 'flower') { const c = th.flora[(x + y * 3) % th.flora.length]; cx.fillStyle = mix(th.g, '#20304a', .35); cx.fillRect(x * T - X + 7, y * T - Y + 8, 1, 4); cx.fillStyle = c; cx.fillRect(x * T - X + 6, y * T - Y + 6, 3, 1); cx.fillRect(x * T - X + 7, y * T - Y + 5, 1, 3); } else if (d.kind === 'reed') { cx.fillStyle = '#8aa05a'; for (let i = 0; i < 3; i++) cx.fillRect(x * T - X + 4 + i * 3, y * T - Y + 5 + i % 2 * 2, 1, 8); } else if (d.kind === 'bone') { cx.fillStyle = '#e0d4b8'; cx.fillRect(x * T - X + 5, y * T - Y + 9, 6, 1); cx.fillRect(x * T - X + 4, y * T - Y + 8, 1, 3); cx.fillRect(x * T - X + 11, y * T - Y + 8, 1, 3); } else prop(d.kind, x, y, (x + y) % 3); } }
  for (const H of m.houses) q.push([(H.y + H.h) * T - 1, () => { const c = houseArt(H, m.theme); cx.drawImage(c, H.x * T - X - 4, (H.y + H.h) * T - Y - c.height); }]);
  const lights = [[heroX + 8 - X, heroY + 6 - Y, 58]];
  for (const e of m.ents) {
    if (!active(e) || e.k === 'foe' || e.k === 'door' || e.k === 'trigger' || e.x < x0 - 3 || e.x > x1 + 3 || e.y < y0 - 3 || e.y > y1 + 3) continue;
    const lit = e.light || (e.k === 'shrine' ? 2.6 : 0); if (lit) lights.push([e.x * T + 8 - X, e.y * T + 2 - Y, lit * 15 + bob * 2]);
    if (e.k === 'npc') { if (e.beast) q.push([e.y * T + 15, () => { const c = beastSprite(e.beast, e.big ? 1.3 : .72); cx.drawImage(c, e.x * T + 8 - X - Math.floor(c.width / 2), e.y * T + 18 - Y - c.height + (e.big ? 0 : Math.round(bob))); }]), lights.push([e.x * T + 8 - X, e.y * T - Y, e.big ? 80 : 44]); else q.push([e.y * T + 15, () => drawPerson(cx, e.x * T - X, e.y * T - Y - 7, LOOKS[e.look], e.face || e.dir, 0)]); }
    else prop({ shrine: 'shrine', sign: 'sign', chest: G.chests[e.id] ? 'chestopen' : 'chest' }[e.k] || e.art, e.x, e.y, 0);
  }
  for (const f of foes) q.push([f.py * T + 15, () => { if (f.stun > 0 && Math.floor(now / 120) % 2) return; const c = beastSprite(f.e.sp, .42), x = snap(f.px * T) + 8 - X - Math.floor(c.width / 2), y = snap(f.py * T) + 16 - Y - c.height + Math.round(Math.abs(Math.sin(now / 200 + f.e.x)) * -2); cx.fillStyle = 'rgba(20,10,30,.28)'; cx.fillRect(x + 6, snap(f.py * T) + 14 - Y, c.width - 12, 2); cx.drawImage(c, x, y); if (f.e.pack.length) { cx.fillStyle = '#b22f3c'; for (let i = 0; i <= f.e.pack.length; i++) cx.fillRect(x + c.width / 2 - 3 + i * 4, y - 4, 3, 3); } if (f.alert > 0) { f.alert -= .016; cx.fillStyle = OUT; cx.fillRect(x + c.width / 2 - 2, y - 13, 5, 10); cx.fillStyle = '#ffd84a'; cx.fillRect(x + c.width / 2 - 1, y - 12, 3, 5); cx.fillRect(x + c.width / 2 - 1, y - 6, 3, 2); } }]);
  const stride = P.t < 1 ? 1 + Math.floor(P.walk * 5) % 12 : 0; // one full stride every 2.4 tiles
  if (G.ally && P.ally) { const { from: f, to: t, dir } = P.ally, ax = f[0] + (t[0] - f[0]) * P.t, ay = f[1] + (t[1] - f[1]) * P.t; q.push([ay * T + 14, () => drawPerson(cx, snap(ax * T) - X, snap(ay * T) - Y - 7, LOOKS[G.ally], dir, stride)]); }
  q.push([P.py * T + 15, () => drawPerson(cx, heroX - X, heroY - Y - 7, HEROES[G.look], G.dir, stride)]);
  q.sort((a, b) => a[0] - b[0]).forEach(e => e[1]());
  if (th.dark) {
    const s = View.s; if (lightCv.width !== w * s || lightCv.height !== h * s) { lightCv.width = w * s; lightCv.height = h * s; }
    const g = lightCv.getContext('2d'); g.setTransform(s, 0, 0, s, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h); g.fillStyle = `rgba(18,10,40,${th.dark})`; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-out';
    for (const [x, y, r] of lights) for (const [k, a] of [[1, .35], [.72, .45], [.45, .7]]) { g.fillStyle = `rgba(0,0,0,${a})`; g.beginPath(); g.arc(x, y, r * k, 0, 7); g.fill(); }
    cx.drawImage(lightCv, 0, 0, w, h);
  }
  cx.fillStyle = th.mote; for (const p of View.motes) { p.y -= p.s * .0006; p.x += Math.sin(now / 900 + p.p) * .0004; if (p.y < 0) { p.y = 1; p.x = Math.random(); } cx.globalAlpha = .35 + .35 * Math.sin(now / 500 + p.p); cx.fillRect(Math.floor(p.x * w), Math.floor(p.y * h), p.s > .9 ? 2 : 1, p.s > .9 ? 2 : 1); } cx.globalAlpha = 1;
}
function drawSky(theme, w, h, horizon, now) {
  const th = THEMES[theme], [a, b, c] = th.sky, n = 14;
  for (let i = 0; i < n; i++) { const t = i / (n - 1); cx.fillStyle = t < .5 ? mix(a, b, t * 2) : mix(b, c, t * 2 - 1); cx.fillRect(0, Math.floor(horizon * i / n), w, Math.ceil(horizon / n) + 1); }
  const inside = th.dark > .3;
  if (!inside) { cx.fillStyle = mix(c, '#ffffff', .5); for (const [x, y, r] of [[.15, .3, 22], [.55, .16, 30], [.88, .42, 24]]) { const X = ((x * w + now / 260) % (w + 80)) - 40; cx.fillRect(X - r, y * horizon, r * 2, 5); cx.fillRect(X - r * .6, y * horizon - 5, r * 1.1, 5); } }
  for (let l = 0; l < 2; l++) { cx.fillStyle = mix(th.hill, c, l ? 0 : .45); for (let x = 0; x < w; x += 2) { const y = inside ? (Math.floor((x + l * 17) / 34) % 2 ? 46 : 0) + l * -14 : Math.sin(x / (46 - l * 14) + l * 2) * 12 + Math.sin(x / 19 + l) * 5; cx.fillRect(x, horizon - 24 + l * 12 - y, 2, h); } }
  const g = th.dark > .3 ? th.f : th.g; for (let i = 0; i < 6; i++) { cx.fillStyle = mix(g, OUT, .05 + i * .055); cx.fillRect(0, horizon + (h - horizon) * i / 6, w, h); }
  const r = seeded(theme.length * 77); for (let i = 0; i < 60; i++) { cx.fillStyle = mix(g, r() < .5 ? '#fff6d0' : OUT, .22); cx.fillRect(Math.floor(r() * w), Math.floor(horizon + 4 + r() * (h - horizon)), 3 + r() * 5, 1); }
}
const flashCv = document.createElement('canvas');
function drawBeast(sp, k, variant, cxp, base, flip, A, now, side) {
  const c = beastSprite(sp, k, variant); let x = cxp, y = base, a = 1, sq = 1 + Math.sin(now / 380 + (flip ? 1 : 0)) * .018;
  const T0 = (t, d) => t ? Math.min(1, Math.max(0, (now - t) / d)) : 1, dir = flip ? 1 : -1;
  if (A.enter) { const t = T0(A.enter, 380); x += -dir * (1 - t) * 90; a = t; }
  if (A.lunge) { const t = T0(A.lunge, 340); x += dir * Math.sin(t * Math.PI) * 26; y -= Math.sin(t * Math.PI) * 7; }
  const ht = A.hit ? now - A.hit : 1e9; if (ht < 260) x += (Math.floor(ht / 40) % 2 ? 3 : -3);
  if (A.faint) { const t = T0(A.faint, 620); y += t * 26; a = 1 - t; sq = 1 - t * .5; }
  cx.globalAlpha = a * .3; cx.fillStyle = OUT; cx.beginPath(); cx.ellipse(x, base - 1, c.width * .36, 5 * k, 0, 0, 7); cx.fill(); cx.globalAlpha = a;
  if (A.charge && side === 'foe') { const r = c.width * (.42 + Math.sin(now / 90) * .04); cx.globalAlpha = .32 * a; cx.fillStyle = '#ff5a3a'; cx.beginPath(); cx.arc(x, base - c.height / 2, r, 0, 7); cx.fill(); cx.globalAlpha = a; }
  let src = c; if (ht < 90) { flashCv.width = c.width; flashCv.height = c.height; const g = flashCv.getContext('2d'); g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); src = flashCv; }
  const hh = Math.round(c.height * sq); cx.save(); cx.translate(Math.round(x), Math.round(y)); if (flip) cx.scale(-1, 1); cx.drawImage(src, -Math.floor(c.width / 2), -hh + 3, c.width, hh); cx.restore(); cx.globalAlpha = 1;
  return { cx: x, cy: base - c.height / 2, x: x * View.s, y: (base - c.height * .6) * View.s };
}
function drawBattle(now, dt) {
  needDetail(1);
  const b = Bat.b, s = Bat.snap, { w, h } = View, panel = $(View.split ? 'meCard' : 'panel').offsetHeight / View.s, top = Bat.top = Math.max(Bat.top, ($('foeCard').offsetHeight + 12) / View.s), wide = !View.split && w * View.s > 700, floor = h - panel - (wide ? 0 : View.split ? 8 : 38) / View.s, stage = View.split ? $('cmds').offsetLeft / View.s : w;
  cx.save(); if (View.shake > .5) cx.translate(Math.round((Math.random() - .5) * View.shake), Math.round((Math.random() - .5) * View.shake));
  const fb = b.foes[s.fi], mb = b.party[s.ai], room = floor - (wide ? 14 : top);
  const fk = Math.min(fb.boss ? 1.5 : 1.15, Math.max(.45, Math.round(Math.min(room / (wide ? 105 : 115), stage / 165) * 20) / 20)), mk = Math.min(1.15, fk);
  const horizon = floor - Math.max(34, room * .42); drawSky(Bat.bg, w + 20, h, horizon, now);
  const fy = Math.max(wide ? 0 : top + 60 * fk, floor - 40), my = floor - 13; Bat.pos ||= {};
  cx.fillStyle = 'rgba(30,18,40,.16)'; cx.beginPath(); cx.ellipse(stage * .72, fy, 46 * fk, 9 * fk, 0, 0, 7); cx.fill(); cx.beginPath(); cx.ellipse(stage * .27, my, 46 * mk, 9 * mk, 0, 0, 7); cx.fill();
  Bat.pos.foe = drawBeast(fb.sp, fk, fb.sp === 'auremaw' && fb.phase === 2 ? 1 : 0, stage * .72, fy, false, Bat.anim.foe, now, 'foe');
  Bat.pos.me = drawBeast(mb.sp, mk, 0, stage * .27, my, true, Bat.anim.me, now, 'me');
  Bat.parts = Bat.parts.filter(p => (p.t -= dt) > 0); for (const p of Bat.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; cx.fillStyle = p.c; cx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s); }
  cx.restore();
}
function drawTitle(now) { needDetail(1);
  const { w, h } = View, wide = View.split || w > 260, text = $('title').firstElementChild.offsetTop / View.s, hz = Math.floor(wide ? h * .7 : text - 14); drawSky('ash', w, h, hz, now); cx.fillStyle = '#ffd070'; cx.beginPath(); cx.arc(w * .7, hz - 30, 34, 0, 7); cx.fill();
  const k = Math.min(3.4, Math.max(1, Math.min(w / 105, wide ? h / 82 : text / 72))), c = beastSprite('auremaw', Math.round(k * 10) / 10), r = seeded(5);
  cx.drawImage(c, Math.round(wide ? w - c.width * 1.02 : w / 2 - c.width / 2), Math.round((wide ? h * .93 : text - 3) - c.height + Math.sin(now / 900) * 1.5));
  for (let i = 0; i < 420; i++) { const x = r() * w, d = r(), y = (wide ? h * .84 : text - 9) + d * (wide ? h * .18 : 9) - Math.sin(x / w * 3.1) * (wide ? 14 : 6) * (1 - d); cx.fillStyle = ['#b8761c', '#d9a520', '#e8b42c', '#ffd84a', '#8a5a18'][Math.floor(r() * 5)]; cx.fillRect(Math.floor(x), Math.floor(y), 5, 2); if ((i + Math.floor(now / 160)) % 47 === 0) { cx.fillStyle = '#fff8d8'; cx.fillRect(Math.floor(x) + 1, Math.floor(y) - 1, 2, 2); } }
  if (!wide || View.split) return;
  const gx = Math.floor(w * .53), gy = Math.floor(h * .86); drawPerson(cx, gx, gy - 20, HEROES[0], 'right', 0); cx.save(); cx.translate(gx - 4, gy - 26); cx.scale(-1, 1); cx.drawImage(beastSprite('cindling', .42), 0, 0); cx.restore();
}
if (navigator.standalone) document.documentElement.style.height = '100vh'; // As a Home Screen app iOS leaves the clock's height off the page
let last = 0;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; View.shake *= .86;
  if (View.W !== innerWidth || View.H !== innerHeight) resize(); // Safari can change the viewport without a resize event
  if (scrollY && !document.activeElement.matches('input,textarea')) scrollTo(0, 0); // iOS can leave the page scrolled after a rotation, which offsets touches
  update(dt);
  if (Bat.on) { refitCommands(); drawBattle(now, dt); } else if (G.on) drawWorld(now); else drawTitle(now);
  requestAnimationFrame(frame);
}

function toTitle() {
  G.on = false; $('hud').hidden = true; $('touch').hidden = true; $('title').hidden = false; music('title');
  const s = readSave(), B = $('titleBtns'); B.innerHTML = '';
  const add = (t, f, c) => { const b = document.createElement('button'); b.textContent = t; b.className = c || ''; b.onclick = e => { e.stopPropagation(); audioStart(); f(); }; B.append(b); };
  if (s) add(`Continue as ${s.name}`, () => { if (!restore(s)) toast('That save could not be read.'); }, 'wax');
  add('New game', async () => { if (s && B.dataset.sure !== '1') { B.dataset.sure = '1'; B.lastChild.textContent = 'Replace the old save?'; return; } B.dataset.sure = ''; G = freshState(); G.on = true; enterMap(); run(SCENES.intro); }, s ? '' : 'wax');
}
const KEYMAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
addEventListener('keydown', e => {
  audioStart(); if (/INPUT|TEXTAREA/.test(e.target.tagName)) return;
  const d = KEYMAP[e.code], go = ['Enter', 'Space', 'KeyE'].includes(e.code);
  if (UI.advance && go) { e.preventDefault(); if (!e.repeat) UI.advance(); return; }
  if (Bat.on || !$('opts').matches(':empty') || !$('modal').hidden || !G.on) {
    const box = !$('opts').matches(':empty') ? $('opts') : Bat.on ? $('cmds') : !$('modal').hidden ? $('modal') : $('titleBtns'), b = [...box.querySelectorAll('button:not(:disabled)')], i = b.indexOf(document.activeElement), arrow = e.code.startsWith('Arrow');
    if (arrow && b.length) { e.preventDefault(); const step = d === 'down' || d === 'right' ? 1 : -1; b[(i + step + b.length) % b.length].focus(); }
    if (/^Digit[1-9]$/.test(e.code)) { const n = +e.code[5] - 1, t = Bat.on && box === $('cmds') && box.querySelector('.moves') ? [...box.querySelectorAll('.move')][n] : b[n]; if (t && !t.disabled) t.click(); }
    if (e.code === 'KeyE' && i >= 0) b[i].click(); if (Bat.on && go && Bat.skip) { e.preventDefault(); Bat.skip(); }
    if (e.code === 'Escape') (box.querySelector('[data-back]') || $('closeM') || $('leave'))?.click(); return;
  }
  if (UI.busy) return;
  if (d) { e.preventDefault(); if (!e.repeat) { fresh = true; tapped = d; } keys.delete(d); keys = new Set([d, ...keys]); } else if (go && !e.repeat) { e.preventDefault(); if (P.t === 1) act(); } else if (e.code === 'Escape' || e.code === 'KeyM') openMenu();
});
addEventListener('keyup', e => { const d = KEYMAP[e.code]; if (d) keys.delete(d); });
addEventListener('blur', stopKeys);
addEventListener('pagehide', () => { if (!UI.busy) save(); });
$('dialog').onclick = () => UI.advance?.(); $('veil').onclick = () => UI.advance?.(); $('menuBtn').onclick = () => openMenu();
cv.addEventListener('pointerdown', () => { audioStart(); if (Bat.on) Bat.skip?.(); });
document.querySelectorAll('.pad button').forEach(b => { const k = b.dataset.k; b.onpointerdown = e => { e.preventDefault(); audioStart(); fresh = true; tapped = k; keys = new Set([k]); }; b.onpointerup = b.onpointerleave = b.onpointercancel = () => keys.delete(k); });
$('actBtn').onclick = () => { if (!UI.busy && P.t === 1) act(); };
addEventListener('resize', resize);
resize();
// Phones keep old copies of the game, so ask the site for the latest page on opening and reload if its ?v= number is different
const build = document.currentScript.src.match(/\?v=(\d+)$/)?.[1];
if (build) fetch('index.html', { cache: 'reload' }).then(r => r.ok ? r.text() : '').then(html => {
  const latest = html.match(/game\.js\?v=(\d+)/)?.[1];
  if (latest && latest !== build && !G.on && sessionStorage.getItem('updatedTo') !== latest) { sessionStorage.setItem('updatedTo', latest); location.reload(); }
}).catch(() => {}); // offline: play the copy already here
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ save: G.on ? stateJson() : null }));
function boot(d) { let ok = false; try { ok = !!d?.save && restore(JSON.parse(d.save)); } catch { ok = false; } if (!ok) toTitle(); requestAnimationFrame(frame); }
if (hot?.ready) hot.ready(boot); else boot(hot?.data);
