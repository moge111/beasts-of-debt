// Dialogue, menus, shops and the battle screen.
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const wait = ms => new Promise(r => setTimeout(r, UI.fast ? 0 : ms));
const UI = { busy: 0, fast: false, advance: null };
const typeTag = t => `<span class="type" style="--c:${TYPES[t].color}">${TYPES[t].name}</span>`;
const beastName = u => u.nick || SPECIES[u.sp].n;

function toast(s) { const d = document.createElement('div'); d.textContent = s; $('toast').append(d); while ($('toast').children.length > 3) $('toast').firstChild.remove(); setTimeout(() => d.remove(), 5200); }
async function fade(on) { $('veil').innerHTML = ''; $('veil').classList.toggle('on', on); await wait(470); }
function onAdvance() { return new Promise(r => UI.advance = () => { UI.advance = null; r(); }); }

const SPEAKER = { roz: 'Roz Tallow', bram: 'Sir Bram Holloway', vesper: 'Vesper', pike: 'Underclerk Pike', hob: 'Hob Arrowsmith', elsie: 'Elsie Arrowsmith', maren: 'Abbess Maren', crane: 'Captain Sella Crane', clerk: 'Clerk', merchant: 'Merchant', local: 'Local', dame: 'Local', guard: 'Bank guard', ossric: 'Baron Ossric', saint: 'The Drowned Saint', auremaw: 'Auremaw' };
function showFace(who) {
  const pic = who && facePic(who), c = $('face'); c.hidden = !pic;
  if (pic) { const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.clearRect(0, 0, 74, 74); g.drawImage(pic, Math.floor((74 - pic.width) / 2), 74 - pic.height); }
  $('who').textContent = who ? SPEAKER[who] || who : ''; $('who').hidden = !who;
}
async function type(s) {
  const el = $('text'); el.textContent = ''; $('more').hidden = true;
  let skip = false; UI.advance = () => { skip = true; };
  for (let i = 1; i <= s.length && !skip && !UI.fast; i += 2) { el.textContent = s.slice(0, i); if (i % 6 === 1) sfx('blip'); await wait(17); }
  el.textContent = s; UI.advance = null;
}
async function say(who, s) {
  UI.busy++; stopKeys(); $('dialog').hidden = false; $('opts').innerHTML = ''; showFace(who); await type(s); $('more').hidden = false;
  if (!UI.fast) await onAdvance(); $('dialog').hidden = true; UI.busy--;
}
async function ask(prompt, options, who = null) {
  UI.busy++; stopKeys(); $('dialog').hidden = false; $('opts').innerHTML = ''; showFace(who); await type(prompt);
  const i = await new Promise(r => { options.forEach((o, i) => { const b = document.createElement('button'); b.textContent = o; b.onclick = e => { e.stopPropagation(); r(i); }; $('opts').append(b); }); setTimeout(() => $('opts').firstChild?.focus(), 60); });
  sfx('ok'); $('opts').innerHTML = ''; $('dialog').hidden = true; UI.busy--; return i;
}
async function narrate(lines, keep) {
  UI.busy++; $('veil').classList.add('on');
  for (const s of lines) { $('veil').innerHTML = `<p>${esc(s)}</p>`; if (!UI.fast) await onAdvance(); }
  $('veil').innerHTML = ''; if (!keep) { $('veil').classList.remove('on'); await wait(450); } UI.busy--;
}
async function showEnding(title, slides) {
  UI.busy++; await narrate(slides, true); G.F.ended = title; G.endings = [...new Set([...(G.endings || []), title])];
  $('veil').innerHTML = `<div><h2>${esc(title.replace('Ending: ', ''))}</h2><p style="margin-top:20px">Beasts under contract: ${G.party.length + G.box.length}. Forgiven: ${G.F.forgiven || 0}. Time on the road: ${Math.max(1, Math.round(G.time / 60))} minutes.</p><p class="small" style="margin-top:20px">There are four endings. Your save is still in the vault, before the dragon.</p></div>`;
  music('title'); await onAdvance(); $('veil').classList.remove('on'); $('veil').innerHTML = ''; UI.busy--; toTitle();
}

function modal(html) { UI.busy++; stopKeys(); $('modal').innerHTML = `<div class="sheet">${html}</div>`; $('modal').hidden = false; return $('modal').firstChild; }
function closeModal() { if ($('modal').hidden) return; $('modal').hidden = true; $('modal').innerHTML = ''; UI.busy--; }
function mount(root) { root.querySelectorAll('canvas[data-sp]').forEach(c => { const p = beastSprite(c.dataset.sp); c.width = p.width; c.height = p.height; c.getContext('2d').drawImage(p, 0, 0); }); }

const HEROES = [{ skin: '#e0a880', hair: '#6a4428', cut: 'short', top: '#a83a4a', trim: '#e8c060' }, { skin: '#8a5a3c', hair: '#33262e', cut: 'messy', top: '#c8862a', trim: '#fff0c8' }, { skin: '#f0c8a8', hair: '#d8a850', cut: 'long', top: '#3f6a9a', trim: '#e8dcc0' }, { skin: '#6a4430', hair: '#4a3448', cut: 'long', top: '#5a8a5a', trim: '#e8c060' }, { skin: '#d8a078', hair: '#c0485a', cut: 'long', top: '#4a3a6a', trim: '#d8c0f0' }, { skin: '#c88a60', hair: '#d8d4dc', cut: 'slick', top: '#4a4a52', trim: '#b22f3c' }];
function createHero() {
  return new Promise(done => {
    const s = modal(`<h2>Sign here</h2><p>The bank needs a name for its records. You are a grown adult with a regrettable career.</p><label class="small" for="heroName">Name</label><input id="heroName" maxlength="14" value="Tally" autocomplete="off"><p class="small" style="margin:14px 0 6px">Appearance</p><div class="row" id="looks">${HEROES.map((_, i) => `<button data-i="${i}" aria-label="Look ${i + 1}" style="padding:4px"><canvas width="20" height="32" style="width:60px;display:block"></canvas></button>`).join('')}</div><p></p><button class="wax" id="signed">Sign the contract</button>`);
    let pick = 0; const b = [...s.querySelectorAll('#looks button')];
    b.forEach((x, i) => { drawPerson(x.querySelector('canvas').getContext('2d'), 2, 8, HEROES[i], 'down', 0); x.onclick = () => { pick = i; b.forEach((y, j) => y.classList.toggle('wax', i === j)); }; }); b[0].classList.add('wax');
    $('signed').onclick = () => { G.name = $('heroName').value.trim() || 'Tally'; G.look = pick; closeModal(); done(); };
    if (UI.fast) $('signed').click();
  });
}
function beastTile(u, extra = '', full = true) {
  const s = SPECIES[u.sp], m = maxHp(u), who = DEBTORS[u.who], name = u.starter ? 'Maddock Fenn' : who[0];
  const paper = G.F.truth ? `<span class="small"><b>${esc(name)}</b>, ${u.starter ? 'tallyman. Owed nine hundred crowns, for you' : `${who[1]}. Owed ${u.owed} crowns for ${who[2]}`}.</span>` : `<span class="small muted">Contract: ${u.starter ? 900 : u.owed} crowns outstanding${u.starter ? '' : `, "${who[2]}"`}.</span>`;
  return `<div class="tile"><canvas data-sp="${u.sp}"></canvas><h3>${esc(beastName(u))} <span class="muted">Lv ${u.lv}</span> ${typeTag(s.t)}</h3><div class="bar"><i class="${barClass(u.hp / m)}" style="width:${u.hp / m * 100}%"></i></div><span class="small">${u.hp}/${m} health. Attack ${Math.round(statAt(s.s[1], u.lv))}, Defence ${Math.round(statAt(s.s[2], u.lv))}, Speed ${Math.round(statAt(s.s[3], u.lv))}. ${xpNeed(u.lv) - u.xp} XP to next level.</span>${full ? `<span class="small"><b>${PASSIVES[s.pa].n}:</b> ${PASSIVES[s.pa].d}</span><span class="small muted">${knownMoves(u).map(i => MOVES[i].n).join(', ')}</span>${paper}` : ''}<div class="row">${extra}</div></div>`;
}
const barClass = f => f > .5 ? '' : f > .22 ? 'mid' : 'low';
function chooseStarter(list) {
  return new Promise(done => {
    const s = modal(`<h2>Three crates from the vault</h2><p>Pick the beast that will stay with you for the whole story.</p><div class="grid">${list.map((k, i) => `<div class="tile"><canvas data-sp="${k}"></canvas><h3>${SPECIES[k].n} ${typeTag(SPECIES[k].t)}</h3><span>${SPECIES[k].d}</span><span class="small"><b>${PASSIVES[SPECIES[k].pa].n}:</b> ${PASSIVES[SPECIES[k].pa].d}</span><span class="small muted">${['Fast and fragile. Wins by burning things down first.', 'Sturdy and tricky. Wins by outlasting.', 'Balanced. Heals itself. Marks targets for the team.'][i]}</span><button class="wax" data-i="${i}">Sign for ${SPECIES[k].n}</button></div>`).join('')}</div>`);
    mount(s); s.querySelectorAll('button').forEach(b => b.onclick = () => { closeModal(); done(+b.dataset.i); });
  });
}
function shop(who, line, stock) {
  return new Promise(done => {
    const s = modal(''); let msg = line;
    const draw = () => {
      s.innerHTML = `<h2>${SPEAKER[who]}</h2><p>${esc(msg)}</p><p><b>You have ${G.coin} crowns.</b></p><div class="grid">${stock.map(k => `<div class="tile"><h3>${ITEMS[k].n}</h3><span class="small">${ITEMS[k].d}</span><span class="small muted">You carry ${G.items[k] || 0}</span><button data-k="${k}" ${G.coin < ITEMS[k].price ? 'disabled' : ''}>Buy for ${ITEMS[k].price}</button></div>`).join('')}</div><p></p><button class="wax" id="leave">Leave the shop</button>`;
      s.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const k = b.dataset.k; G.coin -= ITEMS[k].price; G.items[k] = (G.items[k] || 0) + 1; sfx('coin'); msg = 'A pleasure robbing you.'; draw(); hud(); s.querySelector(`[data-k=${k}]`)?.focus(); });
      $('leave').onclick = () => { closeModal(); done(); };
    }; draw();
  });
}

function openMenu(tab = 'party') {
  if (UI.busy || Bat.on || !G.on) return;
  const s = modal(''); sfx('ok');
  const draw = () => {
    const tabs = [['party', 'Beasts'], ['items', 'Items'], ['allies', 'Companions'], ['guide', 'How to fight'], ['system', 'System']]; let h = '';
    if (tab === 'party') h = `<p class="small">The first beast leads. Swap contracted beasts in and out at any shrine.</p><div class="grid">${G.party.map((u, i) => beastTile(u, i ? `<button data-lead="${i}">Make leader</button>` : '<span class="tag good">Leader</span>')).join('') || '<p>No beasts yet.</p>'}</div>`;
    if (tab === 'items') h = `<div class="grid">${Object.keys(ITEMS).filter(k => G.items[k]).map(k => `<div class="tile"><h3>${ITEMS[k].n} x${G.items[k]}</h3><span class="small">${ITEMS[k].d}</span><div class="row">${ITEMS[k].heal || ITEMS[k].revive ? G.party.map((u, i) => (ITEMS[k].revive ? u.hp <= 0 : u.hp > 0 && u.hp < maxHp(u)) ? `<button data-use="${k}" data-i="${i}">${esc(beastName(u))} ${u.hp}/${maxHp(u)}</button>` : '').join('') || '<span class="muted small">Nobody needs it.</span>' : '<span class="muted small">Used in battle.</span>'}</div></div>`).join('') || '<p>Your pockets contain lint and regret.</p>'}</div>`;
    if (tab === 'allies') h = `<p class="small">One companion travels at the front with you. Their Assist is free, once per battle.</p><div class="grid">${G.allies.map(a => `<div class="tile ${G.ally === a ? 'sel' : ''}"><canvas data-face="${a}"></canvas><h3>${SPEAKER[a]}</h3><span class="small"><b>${ASSISTS[a].n}:</b> ${ASSISTS[a].d}</span><span class="small muted">${(G.love[a] || 0) < -5 ? 'Will not speak to you.' : ['Tolerates you.', 'Warming to you.', 'Fond of you. Very fond.', 'Smitten, and annoyed about it.'][Math.min(3, Math.max(0, G.love[a] || 0))]}</span>${G.ally === a ? '<span class="tag good">With you</span>' : `<button data-ally="${a}">Travel together</button>`}</div>`).join('') || '<p>Nobody will be seen with you yet.</p>'}</div>`;
    if (tab === 'guide') h = `<p><b>Read the intent.</b> Your foe always shows its next move. A charged move lands the turn after it says "gathering".</p><p><b>Break the guard.</b> Hits chip the foe's shields: 2 if the type is strong, 1 if neutral, 0 if weak. At zero it loses its next action, drops any charged move, and takes 50% more damage.</p><p><b>Spend Nerve.</b> You gain 1 each turn, up to 6, and it is shared by the team. Brace cuts damage by 65% and earns 1 extra.</p><p><b>Swap with purpose.</b> A beast swapping in takes 25% less that turn, or far less if its type resists.</p><p><b>Two items per battle.</b> Fallen beasts stay down until you use Smelling Salts or a shrine.</p><div style="overflow-x:auto"><table class="chart"><tr><th>Type</th><th>Strong against</th><th>Weak against</th></tr>${Object.entries(TYPES).map(([k, t]) => `<tr><td>${typeTag(k)}</td><td>${t.strong.map(typeTag).join(' ')}</td><td>${Object.keys(TYPES).filter(o => TYPES[o].strong.includes(k)).map(typeTag).join(' ')}</td></tr>`).join('')}</table></div><p class="small" style="margin-top:10px">Strong hits deal 60% more. Hits into the same type, or into one that beats yours, deal 40% less.</p>`;
    if (tab === 'system') h = `<div class="row"><button id="snd">Sound: ${Snd.on ? 'on' : 'off'}</button><button id="spd">Battle speed: ${G.quick ? 'fast' : 'normal'}</button><button id="copy">Copy save code</button><button id="quit">Quit to title</button></div><p class="small" style="margin-top:12px">The game saves in this browser when you change area, finish a scene or rest at a shrine. A save code moves it to another device.</p><label class="small" for="code">Load a save code</label><textarea id="code" rows="3"></textarea><p></p><button id="load">Load this code</button> <span id="sysmsg" role="status"></span>`;
    s.innerHTML = `<div class="row tabs" role="tablist">${tabs.map(([k, n]) => `<button role="tab" data-tab="${k}" aria-selected="${k === tab}">${n}</button>`).join('')}<button class="wax" id="closeM" style="margin-left:auto">Close</button></div>${h}`;
    mount(s); s.querySelectorAll('canvas[data-face]').forEach(c => { const p = facePic(c.dataset.face); c.width = p.width; c.height = p.height; c.getContext('2d').drawImage(p, 0, 0); });
    s.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; draw(); });
    s.querySelectorAll('[data-lead]').forEach(b => b.onclick = () => { G.party.unshift(G.party.splice(+b.dataset.lead, 1)[0]); sfx('ok'); draw(); });
    s.querySelectorAll('[data-ally]').forEach(b => b.onclick = () => { G.ally = b.dataset.ally; sfx('ok'); draw(); });
    s.querySelectorAll('[data-use]').forEach(b => b.onclick = () => { const it = ITEMS[b.dataset.use], u = G.party[+b.dataset.i]; G.items[b.dataset.use]--; u.hp = it.revive ? Math.round(maxHp(u) * it.revive) : Math.min(maxHp(u), u.hp + Math.round(maxHp(u) * it.heal)); sfx('heal'); draw(); });
    $('closeM').onclick = () => { closeModal(); save(); };
    if (tab === 'system') {
      $('snd').onclick = () => { Snd.on = !Snd.on; if (Snd.out) Snd.out.gain.value = Snd.on ? .5 : 0; draw(); }; $('spd').onclick = () => { G.quick = !G.quick; draw(); };
      $('copy').onclick = async () => { const c = saveCode(); try { await navigator.clipboard.writeText(c); $('sysmsg').textContent = 'Copied.'; } catch { $('code').value = c; $('code').select(); $('sysmsg').textContent = 'Copy it from the box.'; } };
      $('load').onclick = () => { if (loadCode($('code').value)) { closeModal(); toast('Save loaded.'); } else $('sysmsg').textContent = "That code isn't valid."; };
      $('quit').onclick = () => { save(); closeModal(); toTitle(); };
    }
  }; draw();
}
async function shrineMenu() {
  for (;;) {
    const o = ['Rest and save (roaming beasts return)', 'Change your team', ...(G.F.ch2 ? ['Forgive a beast'] : []), 'Leave'], i = await ask('A wayside shrine. Somebody has left it a bun.', o);
    if (o[i] === 'Leave') return;
    if (i === 0) { await fade(true); healAll(); sfx('heal'); G.dead = {}; G.respawn = { map: G.map, x: G.x, y: G.y }; spawnFoes(); save(); await fade(false); toast('Rested and saved.'); return; }
    if (i === 1) await teamScreen(); else await forgiveScreen();
  }
}
function teamScreen() {
  return new Promise(done => {
    const s = modal(''), draw = () => {
      s.innerHTML = `<div class="row tabs"><h2 style="margin:0;flex:1">Your team</h2><button class="wax" id="closeM">Done</button></div><p class="small">Up to 4 beasts travel with you. Beasts in storage still earn 75% of the XP, so you can build a team for each boss.</p><div class="grid">${G.party.map((u, i) => beastTile(u, `${i ? `<button data-lead="${i}">Lead</button>` : '<span class="tag good">Leader</span>'}${G.party.length > 1 ? `<button data-out="${i}">Send to storage</button>` : ''}`, false)).join('')}</div>${G.box.length ? `<h2 style="margin-top:18px">In storage</h2><div class="grid">${G.box.map((u, i) => beastTile(u, `<button data-in="${i}" ${G.party.length > 3 ? 'disabled' : ''}>Add to team</button>`, false)).join('')}</div>` : ''}`;
      mount(s); $('closeM').onclick = () => { closeModal(); done(); };
      s.querySelectorAll('[data-lead]').forEach(b => b.onclick = () => { G.party.unshift(G.party.splice(+b.dataset.lead, 1)[0]); draw(); });
      s.querySelectorAll('[data-out]').forEach(b => b.onclick = () => { G.box.push(G.party.splice(+b.dataset.out, 1)[0]); draw(); });
      s.querySelectorAll('[data-in]').forEach(b => b.onclick = () => { G.party.push(G.box.splice(+b.dataset.in, 1)[0]); draw(); });
    }; draw();
  });
}
async function forgiveScreen() {
  const all = G.party.concat(G.box).filter(u => !u.starter);
  if (!all.length) return say(null, 'There is nobody left to forgive but the one who won\'t leave you.');
  if (G.party.length + G.box.length < 2) return say(null, 'You will need at least one beast at your side.');
  const i = await new Promise(done => {
    const s = modal(`<div class="row tabs"><h2 style="margin:0;flex:1">Forgive a debt</h2><button class="wax" id="closeM">Not today</button></div><p class="small">The beast leaves for good. Up to five times, everyone still with you gains 3% to health, Attack and Defence. Forgiven so far: ${G.F.forgiven || 0}.</p><div class="grid">${all.map((u, i) => beastTile(u, `<button data-i="${i}">Tear up the contract</button>`)).join('')}</div>`);
    mount(s); $('closeM').onclick = () => { closeModal(); done(-1); }; s.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { closeModal(); done(+b.dataset.i); });
  });
  if (i < 0) return;
  const u = all[i], w = DEBTORS[u.who];
  if (G.party.length === 1 && G.party[0] === u) return say(null, 'Add another beast to your team first.');
  if (await ask(`Release ${w[0]}, ${w[1]}? This can't be undone.`, ['Tear the contract', 'Wait'])) return;
  G.party = G.party.filter(x => x !== u); G.box = G.box.filter(x => x !== u); G.F.forgiven = (G.F.forgiven || 0) + 1; sfx('heal');
  if (G.F.forgiven <= 5) G.party.concat(G.box).forEach(x => { x.grace = (x.grace || 0) + .03; });
  await say(null, `The paper comes apart. For a moment ${w[0]} stands there in the evening light, patting their own face with both hands. "${['Oh', 'Is it spring?', 'Thank you', 'I left something on the stove', "I'd forgotten my knees"][u.who % 5]}," they say. Then there is only the light.`); save();
}

// ---- Battle screen ----
const Bat = { on: false, anim: { me: {}, foe: {} }, parts: [] };
const pause = ms => new Promise(r => { if (UI.fast) return r(); const t = setTimeout(done, G.quick ? ms * .5 : ms); function done() { clearTimeout(t); Bat.skip = null; r(); } Bat.skip = done; });
function floatNum(side, s, cls = '') { const p = Bat.pos?.[side]; if (!p) return; const b = document.createElement('b'); b.textContent = s; b.className = cls; b.style.left = p.x + (Math.random() * 30 - 15) + 'px'; b.style.top = p.y + 'px'; $('floats').append(b); setTimeout(() => b.remove(), 900); }
function burst(side, color, n) { const p = Bat.pos?.[side]; if (!p) return; for (let i = 0; i < n; i++) Bat.parts.push({ x: p.cx, y: p.cy, vx: (Math.random() - .5) * 150, vy: -Math.random() * 110 - 10, c: Math.random() < .3 ? '#ffffff' : color, t: .4 + Math.random() * .35, s: Math.random() < .4 ? 3 : 2 }); }
const statusTags = (st, stg) => [st.burn && ['Burn ' + st.burn, 'bad'], st.rot && ['Rot x' + st.rot, 'bad'], st.daze && ['Dazed ' + st.daze, 'bad'], st.mark && ['Marked ' + st.mark, 'bad'], ...[['atk', 'Atk'], ['def', 'Def'], ['spd', 'Spd']].map(([k, n]) => stg[k] && [`${n} ${stg[k] > 0 ? '+' : ''}${stg[k]}`, stg[k] > 0 ? 'good' : 'bad'])].filter(Boolean).map(([s, c]) => `<span class="tag ${c}">${s}</span>`).join('');
const bar = (hp, sh, max) => `<div class="bar"><i class="${barClass(hp / max)}" style="width:${hp / max * 100}%"></i><u style="width:${Math.min(100, sh / max * 100)}%"></u></div>`;
function drawCards(showIntent) {
  const b = Bat.b, s = Bat.snap, f = b.foes[s.fi], m = b.party[s.ai], left = b.foes.length - s.fi - 1, im = MOVES[f.intent];
  let intent = '';
  if (showIntent && !b.over && f.hp > 0) {
    if (f.skip) intent = '<div class="intent"><b>Reeling.</b> It will lose its next action.</div>';
    else if (f.intent === 'charge') intent = `<div class="intent danger"><b>Gathering for ${MOVES[f.charge].n}</b> ${typeTag(MOVES[f.charge].t)} It lands next turn.<span class="tip"> Break its guard to stop it.</span></div>`;
    else { const n = b.estimate(f, b.me, f.intent); intent = `<div class="intent ${f.unleash ? 'danger' : ''}"><b>${f.unleash ? 'About to unleash' : 'Intends'}: ${im.n}</b> ${typeTag(im.t)} ${n ? `About ${n} damage${n >= b.me.hp + b.me.shield ? ', which is lethal' : ''}.` : im.d}</div>`; }
  }
  $('foeCard').innerHTML = `<div class="top"><b>${esc(f.name)} <span class="muted">Lv ${f.lv}</span></b>${typeTag(f.t)}</div>${bar(s.fhp, s.fsh, f.max)}<div class="guard">${s.broken ? '<span class="tag good">Guard broken</span>' : Array.from({ length: f.gmax }, (_, i) => `<i class="${i < s.guard ? '' : 'off'}"></i>`).join('')}${statusTags(s.fst, s.fstg)}${left ? `<span class="muted">+${left} more</span>` : ''}</div>${intent}`;
  $('meCard').innerHTML = `<div class="top"><b>${esc(m.name)} <span class="muted">Lv ${m.lv}</span></b>${typeTag(m.t)}</div>${bar(s.hp, s.sh, m.max)}<div class="small hp">${Math.round(s.hp)}/${m.max}<span class="tip"> health</span>${s.sh ? ` +${s.sh}<span class="tip"> shield</span>` : ''}</div><div class="nerve">Nerve ${Array.from({ length: 6 }, (_, i) => `<i class="${i < s.nerve ? 'on' : ''}"></i>`).join('')}</div><div class="guard">${statusTags(s.st, s.stg)}</div>`;
}
// Short effect summary for small screens, where full move text doesn't fit.
function brief(m) {
  const out = [], names = { burn: 'burn', rot: 'rot', daze: 'daze', mark: 'mark', atk: 'Atk', def: 'Def', spd: 'Spd', nerve: 'Nerve' };
  for (const k in m.fx || {}) out.push(`${m.fx[k] < 0 ? 'foe ' : ''}${names[k]} ${m.fx[k]}`);
  for (const k in m.me || {}) out.push({ drain: 'drains', recoil: 'recoil', heal: `heal ${m.me[k] * 100}%`, shield: `shield ${Math.round(m.me[k] * 100)}%`, cleanse: 'cures' }[k] || `${names[k]} +${m.me[k]}`);
  if (m.first) out.unshift('first'); if (m.brk) out.push('guard -' + m.brk); if (m.execute) out.push('x2 under 35%'); if (m.grow) out.push('grows each use');
  return out.join(', ');
}
async function play(events) {
  $('cmds').innerHTML = '';
  for (const e of events) {
    const old = Bat.snap; Bat.snap = e.snap; if (e.k === 'faint') Bat.snap = { ...e.snap, [e.side === 'me' ? 'hp' : 'fhp']: 0, fi: e.side === 'foe' ? old.fi : e.snap.fi };
    const A = Bat.anim, t = performance.now(); if (e.s) $('log').textContent = e.s; drawCards(false);
    if (e.k === 'use') { A[e.side].lunge = t; await pause(430); }
    else if (e.k === 'hit') { A[e.side].hit = t; burst(e.side, TYPES[e.t].color, e.heavy ? 34 : 14); floatNum(e.side, Math.round(e.n), e.eff > 1 ? 'big' : e.eff < 1 ? 'weak' : ''); sfx(e.eff > 1 || e.heavy ? 'strong' : e.eff < 1 ? 'weak' : 'hit'); shake(e.heavy ? 9 : e.eff > 1 ? 5 : 2); await pause(480); }
    else if (e.k === 'heal') { if (e.n > 0) { floatNum(e.side, '+' + Math.round(e.n), 'heal'); sfx('heal'); burst(e.side, '#8af07a', 8); await pause(330); } }
    else if (e.k === 'dot') { floatNum(e.side, Math.round(e.n), 'weak'); burst(e.side, TYPES[e.t].color, 7); sfx('weak'); await pause(330); }
    else if (e.k === 'buff' || e.k === 'fx') { if (e.k === 'buff') sfx('buff'); burst(e.side, TYPES[e.t].color, 10); await pause(260); }
    else if (e.k === 'break') { sfx('break'); shake(8); burst('foe', '#9fd6f2', 30); await pause(720); }
    else if (e.k === 'charge') { A.foe.charge = true; sfx('charge'); await pause(780); }
    else if (e.k === 'swap' || e.k === 'foe') { A[e.k === 'swap' ? 'me' : 'foe'] = { enter: t }; sfx('ok'); await pause(620); }
    else if (e.k === 'faint') { A[e.side].faint = t; sfx('faint'); await pause(780); }
    else if (e.k === 'writ') { sfx('charge'); for (let i = 0; i < 3; i++) { A.foe.hit = performance.now(); await pause(330); } }
    else if (e.k === 'caught') { A.foe.faint = t; sfx('caught'); burst('foe', '#ffd84a', 40); await pause(950); }
    else if (e.k === 'phase') { sfx('boom'); shake(16); burst('foe', '#ff7a2e', 60); await pause(1900); }
    else if (e.k === 'assist') { sfx('caught'); await pause(700); }
    else if (e.k === 'msg' || e.k === 'brace') await pause(620);
  }
  if (!Bat.b.foe.charge) Bat.anim.foe.charge = false;
}
function command() {
  return new Promise(res => {
    const b = Bat.b, me = b.me, C = $('cmds'), go = a => { C.style.minHeight = C.offsetHeight + 'px'; C.innerHTML = ''; sfx('ok'); res(a); };
    C.style.minHeight = ''; drawCards(!b.needSwap);
    const party = (label, ok, fn, back = true) => { C.innerHTML = `<div class="pick">${b.party.map((p, i) => `<button data-i="${i}" ${ok(p, i) ? '' : 'disabled'}>${esc(p.name)} <em class="type" style="--c:${TYPES[p.t].color};font-style:normal">${TYPES[p.t].name}</em><span>${Math.round(p.hp)}/${p.max} health${b.foe.hp > 0 && MOVES[b.foe.intent]?.p && !b.needSwap ? `. Would take about ${(p.fresh = true, p.est = b.estimate(b.foe, p, b.foe.intent), p.fresh = false, p.est)}` : ''}</span></button>`).join('')}</div>${back ? '<div class="acts"><button data-back>Back</button></div>' : ''}`; $('log').textContent = label; C.querySelectorAll('[data-i]').forEach(x => x.onclick = () => fn(+x.dataset.i)); C.querySelector('[data-back]')?.addEventListener('click', main); C.querySelector('button:not(:disabled)')?.focus({ preventScroll: true }); };
    const items = kind => { const ks = Object.keys(ITEMS).filter(k => G.items[k] && (kind === 'writ') === !!ITEMS[k].writ); C.innerHTML = `<div class="pick">${ks.map(k => `<button data-k="${k}">${ITEMS[k].n} x${G.items[k]}<span>${kind === 'writ' ? `${Math.round(b.catchChance(ITEMS[k].writ) * 100)}% chance` : ITEMS[k].d}</span></button>`).join('') || '<span style="color:#fff0cf">None left.</span>'}</div><div class="acts"><button data-back>Back</button></div>`; $('log').textContent = kind === 'writ' ? 'Lower health, ailments and a broken guard all improve the odds.' : `${b.itemsLeft} item${b.itemsLeft === 1 ? '' : 's'} left this battle.`;
      C.querySelector('[data-back]').onclick = main; C.querySelectorAll('[data-k]').forEach(x => x.onclick = () => { const k = x.dataset.k, it = ITEMS[k]; if (it.writ) { G.items[k]--; return go({ k: 'writ', id: k }); } if (it.nerve) { G.items[k]--; return go({ k: 'item', id: k }); } party(`Use ${it.n} on whom?`, p => it.revive ? p.hp <= 0 : p.hp > 0 && p.hp < p.max, i => { G.items[k]--; go({ k: 'item', id: k, i }); }); }); C.querySelector('button').focus({ preventScroll: true }); };
    const main = () => {
      $('log').textContent = b.turn === 1 ? `What will ${me.name} do?` : '';
      C.innerHTML = `<div class="moves">${knownMoves(me.u).map((id, i) => { const m = MOVES[id], e = typeMult(m.t, b.foe.t), n = b.estimate(me, b.foe, id); return `<button class="move" style="--c:${mix(TYPES[m.t].color, OUT, .26)};--hi:${mix(TYPES[m.t].color, '#fff0cf', .15)}" data-m="${id}" ${b.canUse(id) ? '' : 'disabled'}><span class="cap">${glyph(m.t, '#fff0cf')}<b><i class="n">${i + 1}. </i>${m.n}</b>${m.p ? `<em class="${e > 1 ? 'up' : e < 1 ? 'dn' : ''}">${n}${e > 1 ? '<small> strong</small>' : e < 1 ? '<small> weak</small>' : ''}</em>` : ''}</span><span class="foot"><span class="d">${m.d}</span><span class="b">${brief(m) || 'damage only'}</span><span class="cost">${m.c ? `<span role="img" aria-label="${m.c} Nerve">${Array.from({ length: m.c }, (_, j) => `<i class="${j < b.nerve ? 'on' : ''}"></i>`).join('')}</span>` : 'Free'}</span></span></button>`; }).join('')}</div><div class="acts"><button data-a="brace">${glyph('brace', '#f2c14a')}Brace</button><button data-a="swap" ${b.party.filter(p => p.hp > 0).length > 1 ? '' : 'disabled'}>${glyph('swap', '#f2c14a')}Swap</button><button data-a="item" ${b.itemsLeft ? '' : 'disabled'}>${glyph('item', '#f2c14a')}Items</button>${b.opt.wild ? `<button data-a="writ">${glyph('writ', '#f2c14a')}Serve writ</button>` : ''}${G.ally ? `<button data-a="assist" ${b.assistUsed ? 'disabled' : ''} title="${esc(ASSISTS[G.ally].d)}">${glyph('assist', '#f2c14a')}${SPEAKER[G.ally].replace('Sir ', '').split(' ')[0]}'s assist</button>` : ''}${b.opt.wild ? `<button data-a="flee">${glyph('flee', '#f2c14a')}Flee</button>` : ''}</div>`;
      C.querySelectorAll('[data-m]').forEach(x => x.onclick = () => go({ k: 'move', id: x.dataset.m }));
      const on = (a, f) => C.querySelector(`[data-a=${a}]`)?.addEventListener('click', f);
      on('brace', () => go({ k: 'brace' })); on('swap', () => party('Swap to whom? This uses your turn.', (p, i) => i !== b.ai && p.hp > 0, i => go({ k: 'swap', i }))); on('item', () => items('use')); on('writ', () => items('writ')); on('assist', () => go({ k: 'assist' })); on('flee', () => go({ k: 'flee' }));
      C.querySelector('.move:not(:disabled)')?.focus({ preventScroll: true });
    };
    if (b.needSwap) party('Who steps in?', p => p.hp > 0, i => go({ k: 'swap', i }), false); else main();
  });
}
async function runBattle(foes, opt) {
  UI.busy++; stopKeys(); const prev = Snd.track; music(opt.boss ? 'boss' : 'battle'); sfx('alert');
  $('veil').classList.add('on'); await wait(420);
  const b = new Battle(G.party, foes, opt); $('cmds').style.minHeight = ''; Object.assign(Bat, { on: true, b, top: 0, bg: opt.bg || MAPS[G.map].theme, anim: { me: { enter: performance.now() + 300 }, foe: { enter: performance.now() + 300 } }, parts: [] });
  b.push('turn'); Bat.snap = b.ev.pop().snap; $('hud').hidden = $('touch').hidden = true; $('battle').hidden = false; $('log').textContent = `${b.foe.name} ${opt.wild ? 'blocks the way' : 'wants a word'}.`; drawCards(true); $('veil').classList.remove('on'); await pause(900);
  while (!b.over) { const a = await command(); await play(a.k === 'assist' ? b.assist(G.ally) : b.act(a)); }
  if (b.over !== 'win') b.party.forEach(p => { p.u.hp = Math.max(0, Math.round(p.hp)); });
  const out = { r: b.over, caught: b.caught, lines: [] };
  if (b.over === 'win') {
    const beaten = b.foes.filter(f => !f.gone); let purse = 0;
    for (const u of G.party) if (u.hp > 0) for (const f of b.foes) out.lines.push(...gainXp(u, xpGain(f.lv, u.lv, !!f.boss)));
    for (const u of G.box) for (const f of b.foes) gainXp(u, Math.round(xpGain(f.lv, u.lv, !!f.boss) * .75));
    for (const f of beaten) purse += 5 + f.lv + Math.floor(Math.random() * 6);
    if (opt.wild && purse) { G.coin += purse; out.lines.unshift(`You collect ${purse} crowns.`); sfx('coin'); }
    $('cmds').innerHTML = ''; drawCards(false);
    for (const l of out.lines) { $('log').textContent = l; if (/became|learned/.test(l)) sfx('caught'); await pause(1000); }
  }
  $('veil').classList.add('on'); await wait(430); Bat.on = false; $('battle').hidden = true; $('hud').hidden = false; music(prev); $('veil').classList.remove('on'); UI.busy--; hud(); return out;
}
