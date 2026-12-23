// Types, moves, passives, species, items. Pure data: no DOM.
const TYPES = {
  ember: { name: 'Ember', color: '#e8603c', strong: ['thorn', 'gild'] },
  tide:  { name: 'Tide',  color: '#3f8fd6', strong: ['ember', 'stone'] },
  thorn: { name: 'Thorn', color: '#5aa845', strong: ['tide', 'stone'] },
  stone: { name: 'Stone', color: '#a08468', strong: ['ember', 'storm'] },
  storm: { name: 'Storm', color: '#7c78e0', strong: ['tide', 'hex'] },
  hex:   { name: 'Hex',   color: '#a04fa8', strong: ['thorn', 'gild'] },
  gild:  { name: 'Gild',  color: '#d9a520', strong: ['hex', 'storm'] },
};
const typeMult = (atk, def) =>
  TYPES[atk].strong.includes(def) ? 1.6 : (atk === def || TYPES[def].strong.includes(atk)) ? 0.6 : 1;

// p power, c Nerve cost, brk extra guard damage, fx on foe, me on self
const MOVES = {
  // Ember
  nip:      { n: 'Ember Nip', t: 'ember', p: 8, c: 0, d: 'A quick hot bite.' },
  scorch:   { n: 'Scorch', t: 'ember', p: 9, c: 1, fx: { burn: 3 }, d: 'Burns for 3 turns. Burning foes hit 15% softer.' },
  flare:    { n: 'Flare Rush', t: 'ember', p: 16, c: 2, d: 'Solid fire damage.' },
  immolate: { n: 'Immolate', t: 'ember', p: 27, c: 3, brk: 1, me: { recoil: .12 }, d: 'Huge damage. The user takes recoil.' },
  stoke:    { n: 'Stoke', t: 'ember', p: 0, c: 1, me: { atk: 2 }, d: 'Raises own Attack by 2 stages.' },
  // Tide
  slap:     { n: 'Wet Slap', t: 'tide', p: 8, c: 0, d: 'Exactly what it sounds like.' },
  undertow: { n: 'Undertow', t: 'tide', p: 9, c: 1, fx: { spd: -1, daze: 2 }, d: 'Slows and dazes. Dazed foes deal 30% less.' },
  belch:    { n: 'Swamp Belch', t: 'tide', p: 9, c: 2, fx: { rot: 3 }, d: 'Three stacks of rot. Ruins dinner.' },
  deluge:   { n: 'Deluge', t: 'tide', p: 24, c: 3, brk: 1, d: 'A wall of water.' },
  soothe:   { n: 'Soothe', t: 'tide', p: 0, c: 2, me: { heal: .35, cleanse: 1 }, d: 'Heals 35% and cures ailments.' },
  // Thorn
  prickle:  { n: 'Prickle', t: 'thorn', p: 8, c: 0, d: 'A small, spiteful scratch.' },
  vine:     { n: 'Barbed Vine', t: 'thorn', p: 9, c: 1, fx: { mark: 2 }, d: 'Marks the foe: it takes 25% more damage.' },
  leech:    { n: 'Leech Bloom', t: 'thorn', p: 13, c: 2, me: { drain: .6 }, d: 'Heals for 60% of damage dealt.' },
  crush:    { n: 'Bramble Crush', t: 'thorn', p: 24, c: 3, brk: 1, d: 'A hug, with intent.' },
  bark:     { n: 'Bark Up', t: 'thorn', p: 0, c: 1, me: { def: 1, shield: .15 }, d: 'Raises Defence and grants a shield.' },
  // Stone
  headbutt: { n: 'Headbutt', t: 'stone', p: 8, c: 0, d: 'Thinking with its head.' },
  shale:    { n: 'Shale Guard', t: 'stone', p: 0, c: 1, me: { shield: .28 }, d: 'A shield worth 28% of max health.' },
  slide:    { n: 'Rockslide', t: 'stone', p: 14, c: 2, brk: 2, d: 'Extra guard damage.' },
  toll:     { n: 'Heavy Toll', t: 'stone', p: 25, c: 3, fx: { spd: -1 }, d: 'Crushing damage. Slows the foe.' },
  // Storm
  peck:     { n: 'Quick Peck', t: 'storm', p: 7, c: 0, first: 1, d: 'Always strikes first.' },
  static:   { n: 'Static', t: 'storm', p: 9, c: 1, fx: { daze: 2 }, d: 'Dazes for 2 turns: foe deals 30% less.' },
  gale:     { n: 'Gale Cut', t: 'storm', p: 13, c: 2, brk: 2, first: 1, d: 'Strikes first. Extra guard damage.' },
  thunder:  { n: 'Thunderclap', t: 'storm', p: 25, c: 3, brk: 1, d: 'Rattles teeth three villages over.' },
  tailwind: { n: 'Tailwind', t: 'storm', p: 0, c: 1, me: { spd: 1, atk: 1 }, d: 'Raises own Speed and Attack.' },
  // Hex
  chill:    { n: 'Grave Chill', t: 'hex', p: 8, c: 0, d: 'A cold hand on the neck.' },
  curse:    { n: 'Curse', t: 'hex', p: 0, c: 1, fx: { mark: 3, rot: 2 }, d: 'Marks the foe and adds 2 rot.' },
  sip:      { n: 'Soul Sip', t: 'hex', p: 13, c: 2, me: { drain: .6 }, d: 'Heals for 60% of damage dealt.' },
  rites:    { n: 'Last Rites', t: 'hex', p: 18, c: 3, execute: 1, d: 'Double damage to foes under 35% health.' },
  // Gild
  coin:     { n: 'Coin Toss', t: 'gild', p: 8, c: 0, d: 'Heads you lose.' },
  audit:    { n: 'Audit', t: 'gild', p: 9, c: 1, brk: 2, d: 'Extra guard damage. Nobody is ready for it.' },
  glitter:  { n: 'Glitter', t: 'gild', p: 0, c: 1, fx: { daze: 2, def: -1 }, d: 'Dazes and lowers Defence. Never washes out.' },
  compound: { n: 'Compound Interest', t: 'gild', p: 10, c: 2, grow: 5, d: 'Gains 5 power each use this battle.' },
  foreclose:{ n: 'Foreclose', t: 'gild', p: 19, c: 3, execute: 1, d: 'Double damage to foes under 35% health.' },
  // Boss moves
  tithe:    { n: "Dead Man's Tithe", t: 'hex', p: 13, c: 2, fx: { nerve: -1 }, d: 'Steals 1 Nerve.' },
  gravetax: { n: 'Grave Tax', t: 'hex', p: 46, c: 3, d: 'A ruinous blow.' },
  rattle:   { n: 'Rattle', t: 'stone', p: 9, c: 0, fx: { daze: 1 }, d: 'A dry, mean little laugh.' },
  hymn:     { n: 'Drowned Hymn', t: 'tide', p: 10, c: 1, fx: { rot: 2 }, d: 'Beautiful, and bad for the lungs.' },
  baptise:  { n: 'Baptism', t: 'tide', p: 50, c: 3, d: 'Holds you under.' },
  absolve:  { n: 'Absolution', t: 'gild', p: 0, c: 2, me: { heal: .1, atk: 1 }, d: 'Heals and grows stronger.' },
  talon:    { n: 'Talon Writ', t: 'storm', p: 14, c: 1, fx: { mark: 2 }, d: 'Served in person.' },
  skyfall:  { n: 'Skyfall', t: 'storm', p: 46, c: 3, d: 'Drops from a great height.' },
  memo:     { n: 'Strongly Worded Memo', t: 'gild', p: 10, c: 0, fx: { def: -1 }, d: 'Per my last claw.' },
  bonus:    { n: 'Year-End Bonus', t: 'gild', p: 0, c: 1, me: { atk: 1, shield: .06 }, d: 'He gave it to himself.' },
  terminate:{ n: 'Termination', t: 'hex', p: 48, c: 3, d: 'Effective immediately.' },
  goldbreath:{ n: 'Molten Breath', t: 'gild', p: 50, c: 3, fx: { burn: 2 }, d: 'The treasury, liquid.' },
  wingbeat: { n: 'Wingbeat', t: 'storm', p: 13, c: 1, fx: { daze: 1 }, d: 'A gale with an accent.' },
  hoard:    { n: 'Hoardquake', t: 'stone', p: 17, c: 2, d: 'Four hundred years of savings, falling on you.' },
  collect:  { n: 'Collect', t: 'gild', p: 14, c: 1, me: { drain: .3 }, fx: { nerve: -1 }, d: 'Takes health and 1 Nerve.' },
  pyre:     { n: 'Pyre of Kings', t: 'ember', p: 54, c: 3, fx: { burn: 3 }, d: 'It has done this to actual kings.' },
  cinderclaw:{ n: 'Cinder Claw', t: 'ember', p: 15, c: 1, fx: { mark: 2 }, d: 'Burning talons.' },
};

const PASSIVES = {
  kindling: { n: 'Kindling', d: 'Deals 25% more to burning foes.' },
  slippery: { n: 'Slippery', d: 'Takes 70% less damage on the turn it swaps in.' },
  rooted:   { n: 'Rooted', d: 'Recovers 5% health each turn.' },
  hoarder:  { n: 'Hoarder', d: 'Starts battle with 1 extra Nerve if it leads.' },
  sturdy:   { n: 'Sturdy', d: 'Survives one lethal hit per battle on 1 health.' },
  omen:     { n: 'Bad Omen', d: 'Marks the foe when it enters.' },
  livewire: { n: 'Live Wire', d: 'The first hit it takes after entering dazes the attacker.' },
  vengeful: { n: 'Vengeful', d: 'Deals 20% more for each fallen ally.' },
  shell:    { n: 'Hard Shell', d: 'Takes 15% less damage.' },
  opportunist: { n: 'Opportunist', d: 'Deals 30% more to broken foes.' },
  toxic:    { n: 'Toxic', d: 'Applies 1 extra stack of rot.' },
  objection:{ n: 'Objection!', d: 'Immune to daze, mark and stat drops.' },
  none:     { n: 'None', d: '' },
};

// s: [hp, attack, defence, speed]; moves: [level, move]; catch: base chance
const SPECIES = {
  cindling:  { n: 'Cindling', t: 'ember', s: [45, 12, 9, 12], pa: 'kindling', evo: [10, 'pyrehound'], catch: .5, mv: [[1,'nip'],[1,'scorch'],[7,'flare'],[12,'stoke'],[14,'immolate']], d: 'Warm, loyal, and a menace to curtains.' },
  pyrehound: { n: 'Pyrehound', t: 'ember', s: [54, 14, 10, 14], pa: 'kindling', catch: .25, mv: [[1,'nip'],[1,'scorch'],[7,'flare'],[12,'stoke'],[14,'immolate']], d: 'Its howl sounds a lot like an apology.' },
  brookling: { n: 'Brookling', t: 'tide', s: [52, 10, 11, 9], pa: 'slippery', evo: [10, 'marshmaw'], catch: .5, mv: [[1,'slap'],[1,'undertow'],[7,'soothe'],[11,'belch'],[14,'deluge']], d: 'Burps when nervous. Always nervous.' },
  marshmaw:  { n: 'Marshmaw', t: 'tide', s: [63, 12, 13, 9], pa: 'slippery', catch: .25, mv: [[1,'slap'],[1,'undertow'],[7,'soothe'],[11,'belch'],[14,'deluge']], d: 'Swallowed a bailiff once. Gave back the hat.' },
  briarcub:  { n: 'Briarcub', t: 'thorn', s: [50, 11, 11, 9], pa: 'rooted', evo: [10, 'brambear'], catch: .5, mv: [[1,'prickle'],[1,'vine'],[7,'leech'],[11,'bark'],[14,'crush']], d: 'Wants a cuddle. You will need tweezers.' },
  brambear:  { n: 'Brambear', t: 'thorn', s: [61, 13, 13, 9], pa: 'rooted', catch: .25, mv: [[1,'prickle'],[1,'vine'],[7,'leech'],[11,'bark'],[14,'crush']], d: 'Still wants a cuddle. You will need a surgeon.' },
  purserat:  { n: 'Purserat', t: 'gild', s: [42, 11, 9, 13], pa: 'hoarder', catch: .65, mv: [[1,'coin'],[1,'audit'],[6,'glitter'],[10,'compound'],[15,'foreclose']], d: 'Keeps its savings in its cheeks. Both ends.' },
  pebblet:   { n: 'Pebblet', t: 'stone', s: [50, 10, 13, 6], pa: 'sturdy', evo: [12, 'tolltroll'], catch: .55, mv: [[1,'headbutt'],[1,'shale'],[7,'slide'],[13,'toll']], d: 'A rock with opinions.' },
  tolltroll: { n: 'Tolltroll', t: 'stone', s: [64, 13, 14, 6], pa: 'sturdy', catch: .28, mv: [[1,'headbutt'],[1,'shale'],[7,'slide'],[13,'toll']], d: 'Charges by the foot. Has very large feet.' },
  tattlecrow:{ n: 'Tattlecrow', t: 'storm', s: [42, 11, 9, 15], pa: 'omen', catch: .55, mv: [[1,'peck'],[1,'static'],[7,'gale'],[11,'tailwind'],[15,'thunder']], d: 'Knows who you slept with. Will rank them.' },
  wispwick:  { n: 'Wispwick', t: 'hex', s: [44, 12, 9, 11], pa: 'vengeful', catch: .5, mv: [[1,'chill'],[1,'curse'],[8,'sip'],[14,'rites']], d: 'Leans toward warm people and sighs.' },
  morelle:   { n: 'Morelle', t: 'thorn', s: [52, 10, 11, 7], pa: 'toxic', catch: .5, mv: [[1,'prickle'],[4,'curse'],[8,'leech'],[14,'crush']], d: 'Smells like a cellar, tastes like a lawsuit.' },
  bonejaw:   { n: 'Bonejaw', t: 'hex', s: [48, 13, 10, 11], pa: 'opportunist', catch: .42, mv: [[1,'chill'],[1,'headbutt'],[8,'sip'],[13,'rites']], d: 'Buries itself. Fetches others.' },
  slickeel:  { n: 'Slickeel', t: 'storm', s: [48, 12, 9, 13], pa: 'livewire', catch: .45, mv: [[1,'peck'],[1,'static'],[8,'undertow'],[13,'thunder']], d: 'Long, damp, and thrilled to meet you.' },
  mossback:  { n: 'Mossback', t: 'thorn', s: [60, 10, 14, 5], pa: 'shell', catch: .4, mv: [[1,'prickle'],[1,'bark'],[9,'leech'],[14,'crush']], d: 'Older than the road. Resents the road.' },
  barristacean:{ n: 'Barristacean', t: 'tide', s: [54, 11, 13, 9], pa: 'objection', catch: .4, mv: [[1,'slap'],[1,'audit'],[9,'shale'],[14,'deluge']], d: 'A crab of law. Bills in quarter-hours.' },
  gildmoth:  { n: 'Gildmoth', t: 'gild', s: [46, 12, 9, 14], pa: 'omen', catch: .42, mv: [[1,'coin'],[1,'glitter'],[10,'gale'],[14,'foreclose']], d: 'Drawn to flame, candles, and bad investments.' },
  slagworm:  { n: 'Slagworm', t: 'ember', s: [58, 13, 12, 6], pa: 'shell', catch: .38, mv: [[1,'nip'],[1,'scorch'],[11,'slide'],[14,'immolate']], d: 'Eats ore. The other end is a mine.' },
  stormram:  { n: 'Stormram', t: 'storm', s: [55, 14, 11, 11], pa: 'livewire', catch: .35, mv: [[1,'peck'],[1,'tailwind'],[11,'slide'],[14,'thunder']], d: 'Has never once backed down. Has concussions.' },
  basalisk:  { n: 'Basalisk', t: 'stone', s: [54, 13, 13, 9], pa: 'toxic', catch: .35, mv: [[1,'headbutt'],[1,'curse'],[11,'slide'],[14,'toll']], d: 'A look that could kill, and a schedule for it.' },
  repossessor:{ n: 'Repossessor', t: 'gild', s: [58, 13, 13, 7], pa: 'opportunist', catch: .32, mv: [[1,'coin'],[1,'audit'],[11,'compound'],[14,'foreclose']], d: 'Is it a chest? Is it an employee? Yes.' },
  // Bosses
  ossric:    { n: 'Baron Ossric', t: 'hex', s: [56, 11, 12, 8], pa: 'none', boss: 1, mv: [[1,'chill']] },
  saint:     { n: 'The Drowned Saint', t: 'tide', s: [60, 12, 12, 9], pa: 'none', boss: 1, mv: [[1,'hymn']] },
  gryphault: { n: 'Gryphault', t: 'storm', s: [56, 13, 11, 14], pa: 'none', boss: 1, mv: [[1,'talon']] },
  pike:      { n: 'Pike, Promoted', t: 'gild', s: [60, 12, 12, 9], pa: 'none', boss: 1, mv: [[1,'memo']] },
  auremaw:   { n: 'Auremaw the Gilded', t: 'gild', s: [70, 13, 13, 10], pa: 'none', boss: 1, mv: [[1,'collect']] },
};

// Scripted patterns. "!" marks a charged move: telegraphed one full turn ahead.
const BOSSES = {
  ossric:   { hp: 3.5, dmg: 1.3, guard: 5, p1: ['chill','tithe','curse','!gravetax','rattle'], p2: ['tithe','!gravetax','sip','rattle'], at: .5, line: '"I paid for this tomb in instalments! INSTALMENTS!"' },
  saint:    { hp: 3.7, dmg: 1.3, guard: 5, p1: ['hymn','undertow','!baptise','chill'], p2: ['absolve','hymn','!baptise','deluge'], at: .5, line: 'The saint opens her other eyes.' },
  gryphault:{ hp: 2.8, dmg: 1.25, guard: 5, p1: ['talon','peck','gale','!skyfall'], p2: ['talon','!skyfall','gale'], at: .45, line: 'Gryphault screams with something very like a voice.' },
  pike:     { hp: 3.5, dmg: 1.25, guard: 6, p1: ['memo','bonus','audit','!terminate'], p2: ['foreclose','memo','!terminate','bonus'], at: .5, line: '"I was going to be a REGIONAL MANAGER!"' },
  auremaw:  { hp: 3.8, dmg: 1.08, guard: 6, p1: ['collect','wingbeat','hoard','!goldbreath'], p2: ['cinderclaw','hoard','!pyre','wingbeat','collect'], at: .55, type2: 'ember', line: 'The gold runs off its scales like wax. Underneath, it is all fire. (Auremaw is now Ember type.)' },
};

const ITEMS = {
  salve:   { n: 'Salve', price: 18, d: 'Heals 40% of one beast.', heal: .4 },
  balm:    { n: 'Royal Balm', price: 45, d: 'Heals 85% and cures ailments.', heal: .85, cleanse: 1 },
  salts:   { n: 'Smelling Salts', price: 55, d: 'Wakes a fallen beast at 50% health.', revive: .5 },
  tonic:   { n: 'Nerve Tonic', price: 30, d: 'Gain 3 Nerve in battle. Mostly gin.', nerve: 3 },
  writ:    { n: 'Writ of Binding', price: 14, d: 'Contracts a weakened wild beast.', writ: 1 },
  sealed:  { n: 'Sealed Writ', price: 34, d: 'A stronger writ, with wax on.', writ: 1.6 },
  royal:   { n: 'Royal Writ', price: 80, d: 'Almost nothing refuses this.', writ: 2.6 },
};

const ASSISTS = {
  roz:    { n: "Roz's Dirty Trick", d: 'Gain 3 Nerve and mark the foe.' },
  bram:   { n: "Bram's Shield", d: 'Shield your beast for 40% of its max health.' },
  vesper: { n: "Vesper's Mercy", d: 'Heal 30%, cure ailments, add 2 rot to the foe.' },
};

// Who each contracted beast used to be. Shown only after the truth comes out.
const DEBTORS = [
  ['Agnes Pell', 'baker', 'flour, one hard winter'], ['Tom Wick', 'chandler', "his daughter's wedding"],
  ['Greta Voss', 'midwife', 'a cart horse'], ['Old Penn', 'ferryman', 'a new rudder'],
  ['Ada Marrow', 'gravedigger', 'her own plot, in advance'], ['Lucan Frye', 'actor', 'a truly terrible play'],
  ['Hetty Sark', 'laundress', 'soap'], ['Colm Dray', 'carter', 'two wheels'],
  ['Isolde Finch', 'schoolteacher', 'books for other people'], ['Garrick Moss', 'roofer', 'the fall, and the doctor'],
  ['Nan Tibbet', 'brewer', 'a bad batch'], ['Percival Stroud', 'gentleman', 'cards'],
  ['Wilhelmina Oake', 'carpenter', 'a crutch for her wife'], ['Dunstan Creel', 'fisher', 'one missed payment'],
  ['Mabel Thorne', 'herbalist', 'medicine she gave away'], ['Joss Hartley', 'musician', 'a fiddle'],
  ['Edda Crane-Hill', 'soldier', 'her own sword'], ['Bertrand Loom', 'weaver', 'candles, to work later'],
];

const statAt = (base, lv) => base * (1 + .06 * (lv - 1));
const maxHp = u => Math.round(SPECIES[u.sp].s[0] * (1 + .12 * (u.lv - 1)) * (1 + (u.grace || 0)));
const xpNeed = lv => 40 + 14 * lv;
const xpGain = (foeLv, lv, boss) => Math.round((11 + 3.6 * foeLv) * (boss ? 3 : 1) * Math.min(1.8, Math.max(.1, 1 + (foeLv - lv) * .22)));
const knownMoves = u => SPECIES[u.sp].mv.filter(m => m[0] <= u.lv).map(m => m[1]);
function newBeast(sp, lv, rng = Math.random) {
  const u = { sp, lv, xp: 0, hp: 0, who: Math.floor(rng() * DEBTORS.length), owed: 12 + Math.floor(rng() * 380) };
  u.hp = maxHp(u);
  return u;
}
// Returns lines describing what changed.
function gainXp(u, amount) {
  const out = [];
  u.xp += amount;
  while (u.lv < 25 && u.xp >= xpNeed(u.lv)) {
    u.xp -= xpNeed(u.lv);
    const before = maxHp(u);
    u.lv++;
    if (u.hp > 0) u.hp += maxHp(u) - before;
    out.push(`${u.nick || SPECIES[u.sp].n} reached level ${u.lv}.`);
    const learned = SPECIES[u.sp].mv.filter(m => m[0] === u.lv).map(m => MOVES[m[1]].n);
    if (learned.length) out.push(`It learned ${learned.join(' and ')}.`);
    const evo = SPECIES[u.sp].evo;
    if (evo && u.lv >= evo[0]) {
      const old = u.nick || SPECIES[u.sp].n, mh = maxHp(u);
      u.sp = evo[1];
      if (u.hp > 0) u.hp += maxHp(u) - mh;
      out.push(`${old} accrued interest and became a ${SPECIES[u.sp].n}!`);
    }
  }
  return out;
}
