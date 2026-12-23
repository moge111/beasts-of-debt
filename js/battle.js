// Turn-based battle rules. No DOM: the UI and the balance simulator both drive this.
class Battle {
  constructor(party, foes, opt = {}) {
    this.rng = opt.rng || Math.random;
    this.opt = opt;
    this.party = party.map(u => this.wrap(u, 'me'));
    this.foes = foes.map(u => this.wrap(u, 'foe'));
    this.ai = Math.max(0, this.party.findIndex(p => p.hp > 0));
    this.fi = 0;
    this.nerve = 2 + (this.me.pa === 'hoarder' ? 1 : 0);
    this.turn = 1; this.itemsLeft = 2; this.assistUsed = false;
    this.over = null; this.needSwap = false; this.ev = [];
    this.enter(this.me); this.enterFoe();
    this.ev = [];
  }
  get me() { return this.party[this.ai]; }
  get foe() { return this.foes[this.fi]; }

  wrap(u, side) {
    const s = SPECIES[u.sp], g = 1 + (u.grace || 0), b = side === 'foe' ? BOSSES[u.sp] : null;
    const max = Math.round(maxHp(u) * (side === 'foe' ? (b ? b.hp : this.opt.smart ? 1.4 : 1) * (u.hpMul || 1) : 1));
    const x = { u, side, sp: u.sp, name: u.nick || s.n, t: s.t, pa: s.pa, lv: u.lv, max,
      hp: side === 'foe' ? max : u.hp,
      atk: statAt(s.s[1], u.lv) * g, def: statAt(s.s[2], u.lv) * g, spd: statAt(s.s[3], u.lv),
      stg: { atk: 0, def: 0, spd: 0 }, st: { burn: 0, rot: 0, daze: 0, mark: 0 }, shield: 0,
      grow: 0, saved: false, wired: true, fresh: false, brace: false };
    if (side === 'foe') Object.assign(x, { boss: b, dmg: b ? b.dmg : this.opt.smart ? 1.4 : 1.12,
      gmax: b ? b.guard : Math.min(4, 3 + Math.floor(u.lv / 12)), broken: 0, skip: 0, step: 0, cd: 2, charge: null, phase: 1 });
    x.guard = x.gmax;
    return x;
  }
  push(k, o = {}) {
    const m = this.me, f = this.foe;
    this.ev.push({ k, ...o, snap: { ai: this.ai, fi: this.fi, hp: m.hp, sh: m.shield, fhp: f.hp, fsh: f.shield, guard: f.guard, nerve: this.nerve,
      st: { ...m.st }, stg: { ...m.stg }, fst: { ...f.st }, fstg: { ...f.stg }, broken: f.broken } });
  }
  msg(s) { this.push('msg', { s }); }
  enter(x) { x.wired = true; if (x.pa === 'omen') this.foe.st.mark = Math.max(this.foe.st.mark, 2); }
  enterFoe() { const f = this.foe; f.wired = true; if (f.pa === 'omen') this.applyTo(this.me, { mark: 2 }); this.think(); }

  // Foe picks and reveals its next action.
  think() {
    const f = this.foe;
    if (f.charge) { f.intent = f.charge; f.charge = null; f.unleash = true; return; }
    f.unleash = false;
    if (f.boss) {
      const pat = f.phase === 2 ? f.boss.p2 : f.boss.p1;
      let m = pat[f.step++ % pat.length];
      if (m[0] === '!') { f.charge = m.slice(1); f.intent = 'charge'; } else f.intent = m;
      return;
    }
    f.cd--;
    const opts = knownMoves(f.u).filter(id => {
      const m = MOVES[id];
      if (m.c >= 3) return f.cd <= 0;
      if (m.p === 0) return this.rng() < .35 && !(m.me && m.me.shield && f.shield > 0);
      return true;
    });
    const scored = opts.map(id => {
      const m = MOVES[id];
      return [id, (m.p ? 1 + m.p / 10 * typeMult(m.t, this.me.t) * (this.opt.smart ? 1.6 : 1) : 1.2)];
    });
    let r = this.rng() * scored.reduce((a, s) => a + s[1], 0), pick = scored[0][0];
    for (const [id, w] of scored) { r -= w; if (r <= 0) { pick = id; break; } }
    if (MOVES[pick].c >= 3) { f.cd = 4; f.charge = pick; f.intent = 'charge'; } else f.intent = pick;
  }

  stage(n) { return n >= 0 ? 1 + .2 * n : 1 / (1 - .2 * n); }
  estimate(a, d, id, roll = 1) {
    const m = MOVES[id];
    if (!m.p) return 0;
    let v = (m.p + (m.grow ? a.grow : 0)) * (a.atk * this.stage(a.stg.atk)) / (d.def * this.stage(d.stg.def)) * (1 + .12 * (a.lv - 1));
    v *= typeMult(m.t, d.t) * roll;
    if (a.side === 'foe') v *= a.dmg;
    v *= 1 + .06 * Math.max(0, this.turn - 20); // long fights escalate, so healing can't stall them
    if (a.st.daze) v *= .7;
    if (a.st.burn) v *= .85;
    if (d.st.mark) v *= 1.25;
    if (d.broken) v *= a.pa === 'opportunist' ? 1.95 : 1.5;
    if (d.brace) v *= .35;
    if (d.fresh) v *= d.pa === 'slippery' ? .3 : .75;
    if (a.pa === 'kindling' && d.st.burn) v *= 1.25;
    if (a.pa === 'vengeful') v *= 1 + .2 * (a.side === 'me' ? this.party : this.foes).filter(p => p.hp <= 0).length;
    if (d.pa === 'shell') v *= .85;
    if (m.execute && d.hp / d.max < .35) v *= 2;
    return Math.max(1, Math.round(v));
  }
  damage(d, n) {
    if (d.shield > 0) { const s = Math.min(d.shield, n); d.shield -= s; n -= s; }
    if (n >= d.hp && d.pa === 'sturdy' && !d.saved && d.hp > 1) { d.saved = true; d.hp = 1; this.msg(`${d.name} refuses to go down!`); return; }
    d.hp = Math.max(0, d.hp - n);
  }
  applyTo(d, fx) {
    const imm = d.pa === 'objection';
    for (const k in fx) {
      const v = fx[k];
      if (k === 'nerve') { if (d.side === 'me') this.nerve = Math.max(0, this.nerve + v); }
      else if (k in d.stg) { if (!(imm && v < 0)) d.stg[k] = Math.max(-3, Math.min(3, d.stg[k] + v)); }
      else if (k === 'rot') d.st.rot = Math.min(6, d.st.rot + v);
      else if (!(imm && (k === 'daze' || k === 'mark'))) d.st[k] = Math.max(d.st[k], v);
    }
  }
  heal(x, frac) { const n = Math.min(x.max - x.hp, Math.round(x.max * frac)); x.hp += n; this.push('heal', { side: x.side, n }); }

  use(a, d, id) {
    const m = MOVES[id], heavy = m.c >= 3;
    this.push('use', { side: a.side, id, s: `${a.name} uses ${m.n}.` });
    if (m.p) {
      const eff = typeMult(m.t, d.t), n = this.estimate(a, d, id, .95 + this.rng() * .1);
      const before = d.hp + d.shield;
      this.damage(d, n);
      if (m.grow) a.grow += m.grow;
      this.push('hit', { side: d.side, n, eff, t: m.t, heavy });
      if (m.me && m.me.drain) this.heal(a, Math.min(n, before) * m.me.drain / a.max);
      if (m.me && m.me.recoil) { a.hp = Math.max(1, a.hp - Math.round(a.max * m.me.recoil)); this.push('hit', { side: a.side, n: Math.round(a.max * m.me.recoil), eff: 1, t: m.t, recoil: 1 }); }
      if (d.side === 'foe' && d.hp > 0 && !d.broken) {
        const g = (eff > 1 ? 2 : eff < 1 ? 0 : 1) + (m.brk || 0);
        d.guard = Math.max(0, d.guard - g);
        if (d.guard === 0) {
          d.broken = 2; d.skip = 1; d.charge = null;
          this.push('break', { s: `${d.name}'s guard breaks!` });
        }
      }
      if (d.wired && d.pa === 'livewire') { d.wired = false; this.applyTo(a, { daze: 2 }); this.msg(`${a.name} gets a nasty shock.`); }
    }
    if (m.fx && d.hp > 0) {
      const fx = { ...m.fx };
      if (fx.rot && a.pa === 'toxic') fx.rot++;
      this.applyTo(d, fx); this.push('fx', { side: d.side, t: m.t });
    }
    if (m.me) {
      const { drain, recoil, heal, cleanse, shield, ...st } = m.me;
      if (cleanse) this.cleanse(a);
      if (heal) this.heal(a, heal);
      if (shield) a.shield = Math.max(a.shield, Math.round(a.max * shield));
      if (Object.keys(st).length) this.applyTo(a, st);
      if (shield || Object.keys(st).length) this.push('buff', { side: a.side, t: m.t });
    }
  }
  cleanse(x) { x.st = { burn: 0, rot: 0, daze: 0, mark: 0 }; for (const k in x.stg) x.stg[k] = Math.max(0, x.stg[k]); }

  catchChance(tier) {
    const f = this.foe;
    if (!this.opt.wild) return 0;
    const ail = f.st.burn || f.st.rot || f.st.daze || f.st.mark;
    return Math.min(.97, SPECIES[f.sp].catch * (1.25 - f.hp / f.max) * (f.broken ? 1.5 : 1) * (ail ? 1.2 : 1) * tier);
  }
  canUse(id) { return MOVES[id].c <= this.nerve; }

  // Free action, once per battle.
  assist(who) {
    this.ev = [];
    if (this.assistUsed || this.over || this.needSwap) return this.ev;
    this.assistUsed = true;
    this.push('assist', { who, s: ASSISTS[who].n + '!' });
    if (who === 'roz') { this.nerve = Math.min(6, this.nerve + 3); this.applyTo(this.foe, { mark: 2 }); }
    if (who === 'bram') this.me.shield = Math.max(this.me.shield, Math.round(this.me.max * .4));
    if (who === 'vesper') { this.cleanse(this.me); this.heal(this.me, .3); this.applyTo(this.foe, { rot: 2 }); }
    this.push('buff', { side: 'me', t: 'gild' });
    return this.ev;
  }

  // act: {k:'move',id} {k:'brace'} {k:'swap',i} {k:'item',id,i} {k:'writ',id} {k:'flee'}
  act(a) {
    this.ev = [];
    if (this.over) return this.ev;
    if (this.needSwap) {
      if (a.k !== 'swap' || !this.party[a.i] || this.party[a.i].hp <= 0) return this.ev;
      this.ai = a.i; this.needSwap = false; this.enter(this.me);
      this.push('swap', { s: `${this.me.name}, you're up!` });
      return this.ev;
    }
    const me = this.me;
    let extra = 0, quick = true;
    if (a.k === 'move') {
      if (!this.canUse(a.id)) return this.ev;
      this.nerve -= MOVES[a.id].c; quick = false;
    } else if (a.k === 'brace') { me.brace = true; extra = 1; this.push('brace', { s: `${me.name} braces.` }); }
    else if (a.k === 'swap') {
      if (a.i === this.ai || !this.party[a.i] || this.party[a.i].hp <= 0) return this.ev;
      me.stg = { atk: 0, def: 0, spd: 0 }; me.shield = 0; me.grow = 0; me.st.mark = 0; me.st.daze = 0;
      this.ai = a.i; this.me.fresh = true; this.enter(this.me);
      this.push('swap', { s: `${me.name} falls back. ${this.me.name} steps in.` });
    } else if (a.k === 'item') {
      if (this.itemsLeft <= 0) return this.ev;
      const it = ITEMS[a.id], x = this.party[a.i ?? this.ai];
      this.itemsLeft--;
      this.msg(`You use ${it.n}.`);
      if (it.nerve) this.nerve = Math.min(6, this.nerve + it.nerve);
      if (it.revive && x.hp <= 0) { x.hp = Math.round(x.max * it.revive); x.st = { burn: 0, rot: 0, daze: 0, mark: 0 }; this.msg(`${x.name} staggers upright.`); }
      if (it.cleanse) this.cleanse(x);
      if (it.heal && x.hp > 0) { if (x === this.me) this.heal(x, it.heal); else x.hp = Math.min(x.max, x.hp + Math.round(x.max * it.heal)); }
    } else if (a.k === 'writ') {
      const p = this.catchChance(ITEMS[a.id].writ), ok = this.rng() < p;
      this.push('writ', { ok, s: `You serve ${this.foe.name} a ${ITEMS[a.id].n}…` });
      if (ok) {
        const f = this.foe;
        f.u.hp = Math.max(1, Math.round(maxHp(f.u) * f.hp / f.max));
        this.caught = f.u;
        this.push('caught', { s: `${f.name} is under contract!` });
        f.hp = 0; f.gone = true;
        if (!this.nextFoe()) return this.finish('win');
        this.endTurn(0, true);
        return this.ev;
      }
      this.msg('It eats the paperwork.');
    } else if (a.k === 'flee') {
      if (!this.opt.wild) return this.ev;
      if (this.rng() < .55 + (this.me.spd - this.foe.spd) * .03) { this.msg('You leg it, with dignity.'); return this.finish('flee'); }
      this.msg('You trip over your own dignity.');
    }

    const mv = a.k === 'move' ? MOVES[a.id] : null;
    const foeMove = MOVES[this.foe.intent];
    const speed = x => x.spd * this.stage(x.stg.spd) + (x.side === 'me' ? .01 : 0);
    const meFirst = quick || (!!mv.first !== !!(foeMove && foeMove.first) ? !!mv.first : speed(this.me) >= speed(this.foe));
    let replaced = false;
    const mine = () => {
      if (quick || me.hp <= 0) return;
      this.use(me, this.foe, a.id);
      if (this.foe.hp <= 0) replaced = true;
    };
    const theirs = () => {
      const f = this.foe;
      if (f.hp <= 0 || this.me.hp <= 0) return;
      if (f.skip) { f.skip = 0; this.msg(`${f.name} is reeling and can't act.`); return; }
      if (f.intent === 'charge') { this.push('charge', { s: `${f.name} gathers itself for ${MOVES[f.charge].n}…` }); return; }
      this.use(f, this.me, f.intent);
    };
    if (meFirst) { mine(); theirs(); } else { theirs(); mine(); }
    this.endTurn(extra, replaced);
    return this.ev;
  }

  nextFoe() {
    if (this.fi + 1 >= this.foes.length) return false;
    this.fi++;
    this.enterFoe();
    this.push('foe', { s: `${this.foe.name} steps up.` });
    return true;
  }
  phaseCheck() {
    const f = this.foe;
    if (f.boss && f.phase === 1 && f.hp > 0 && f.hp / f.max <= f.boss.at) {
      f.phase = 2; f.step = 0; f.charge = null; f.st.rot = 0; f.st.burn = 0; f.broken = 0; f.skip = 0; f.guard = f.gmax;
      if (f.boss.type2) f.t = f.boss.type2;
      this.push('phase', { s: f.boss.line });
      return true;
    }
  }
  endTurn(extra, replaced) {
    const dot = x => {
      if (x.hp <= 0) return;
      const k = x.boss ? .35 : 1;
      let n = 0;
      if (x.st.burn) n += x.max * .06 * k;
      if (x.st.rot) n += x.max * .02 * x.st.rot * k;
      if (n) { n = Math.max(1, Math.round(n)); x.hp = Math.max(0, x.hp - n); this.push('dot', { side: x.side, n, t: x.st.burn ? 'ember' : 'hex' }); }
      if (x.pa === 'rooted' && x.hp > 0 && x.hp < x.max) this.heal(x, .05);
    };
    const tick = x => { for (const k of ['burn', 'daze', 'mark']) if (x.st[k]) x.st[k]--; x.brace = false; x.fresh = false; };
    if (this.me.hp > 0) dot(this.me);
    if (!this.foe.gone) dot(this.foe);
    tick(this.me);
    const f = this.foe;
    if (f.hp <= 0) {
      this.push('faint', { side: 'foe', s: `${f.name} is settled.` });
      if (!this.nextFoe()) { if (this.me.hp <= 0) this.push('faint', { side: 'me', s: `${this.me.name} collapses.` }); return this.finish('win'); }
    } else if (!(replaced && f.fresh)) {
      tick(f);
      const shifted = this.phaseCheck();
      if (f.broken && --f.broken === 0) { f.guard = f.gmax; f.skip = 0; }
      if (this.turn || shifted) this.think();
    }
    this.nerve = Math.min(6, this.nerve + 1 + extra);
    this.turn++;
    if (this.turn === 21) this.msg('The fight drags on. Everyone starts hitting harder.');
    if (this.me.hp <= 0) {
      this.push('faint', { side: 'me', s: `${this.me.name} collapses.` });
      if (!this.party.some(p => p.hp > 0)) return this.finish('lose');
      this.needSwap = true;
    }
    this.push('turn');
    return this.ev;
  }
  finish(r) {
    this.over = r;
    this.party.forEach(p => { p.u.hp = Math.max(0, Math.round(p.hp)); });
    this.push('end', { r });
    return this.ev;
  }
}
