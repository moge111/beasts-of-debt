// Small chiptune sequencer and sound effects on Web Audio.
const Snd = { ctx: null, on: true, track: null, step: 0, next: 0 };
const SCALES = { maj: [0, 2, 4, 5, 7, 9, 11], min: [0, 2, 3, 5, 7, 8, 10], dor: [0, 2, 3, 5, 7, 9, 10] };
const _ = null;
const TRACKS = {
  title:  { bpm: 84, root: 50, sc: 'min', bass: [0, 5, 3, 4], mel: [4,_,_,2, 3,_,1,_, 0,_,_,1, 2,_,_,_, 5,_,_,4, 5,_,7,_, 6,_,4,_, 4,_,_,_], lead: 'triangle', arp: 1 },
  town:   { bpm: 112, root: 55, sc: 'maj', bass: [0, 3, 4, 0], mel: [4,_,2,4, 5,_,4,_, 2,_,1,2, 0,_,_,_, 3,_,5,3, 4,_,2,_, 1,2,1,-1, 0,_,_,_], lead: 'square', arp: 1 },
  road:   { bpm: 126, root: 52, sc: 'dor', bass: [0, 6, 3, 4], mel: [0,_,2,4, _,4,3,2, 1,_,3,6, _,5,4,_, 3,_,5,7, _,7,6,5, 4,_,2,_, 1,_,_,_], lead: 'square', arp: 1, drum: 1 },
  dungeon:{ bpm: 76, root: 45, sc: 'min', bass: [0, 0, 5, 4], mel: [7,_,_,_, _,_,6,_, 4,_,_,_, _,_,_,_, 5,_,_,_, 4,_,2,_, 1,_,_,_, _,_,_,_], lead: 'triangle', arp: 0 },
  city:   { bpm: 100, root: 53, sc: 'maj', bass: [0, 5, 1, 4], mel: [7,6,4,_, 2,_,4,_, 5,4,2,_, 0,_,_,_, 1,2,3,_, 5,_,3,_, 4,_,6,_, 4,_,_,_], lead: 'triangle', arp: 1 },
  battle: { bpm: 152, root: 50, sc: 'min', bass: [0, 0, 5, 6], mel: [0,_,0,2, 4,_,2,_, 0,_,0,2, 5,_,4,_, 5,_,5,4, 2,_,4,_, 6,_,4,6, 7,_,6,4], lead: 'square', arp: 0, drum: 2 },
  boss:   { bpm: 160, root: 46, sc: 'min', bass: [0, 1, 0, 4], mel: [7,_,4,7, _,4,7,8, _,7,_,4, 5,_,4,_, 7,_,4,7, _,9,8,7, 6,_,8,_, 4,_,6,_], lead: 'sawtooth', arp: 1, drum: 2 },
  camp:   { bpm: 72, root: 55, sc: 'maj', bass: [0, 5, 3, 4], mel: [2,_,_,4, _,_,2,_, 0,_,_,_, _,_,_,_, 3,_,_,5, _,_,3,_, 1,_,_,_, 2,_,_,_], lead: 'triangle', arp: 1 },
};
function audioStart() {
  if (Snd.ctx) { if (Snd.ctx.state === 'suspended') Snd.ctx.resume().catch(() => {}); return; }
  try {
    Snd.ctx = new (window.AudioContext || window.webkitAudioContext)();
    Snd.out = Snd.ctx.createGain(); Snd.out.gain.value = Snd.on ? .5 : 0; Snd.out.connect(Snd.ctx.destination);
    const n = Snd.ctx.sampleRate * .3, b = Snd.ctx.createBuffer(1, n, Snd.ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; Snd.noise = b;
    setInterval(tickMusic, 60);
  } catch { Snd.ctx = null; }
}
function tone(f, t, len, type, vol, slide) {
  const c = Snd.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g).connect(Snd.out); o.start(t); o.stop(t + len + .02);
}
function hiss(t, len, vol, freq) { const c = Snd.ctx, s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); s.buffer = Snd.noise; f.type = 'bandpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(f).connect(g).connect(Snd.out); s.start(t); s.stop(t + len); }
const midi = n => 440 * 2 ** ((n - 69) / 12);
function tickMusic() {
  const c = Snd.ctx, k = TRACKS[Snd.track]; if (!c || !k || document.hidden) return;
  if (Snd.next < c.currentTime) Snd.next = c.currentTime + .05;
  const deg = d => { const s = SCALES[k.sc]; return k.root + s[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7); }, dt = 30 / k.bpm;
  while (Snd.next < c.currentTime + .2) {
    const i = Snd.step % 64, t = Snd.next, b = k.bass[Math.floor(i / 8) % 4], m = k.mel[i % 32];
    if (i % 2 === 0) tone(midi(deg(b) - 12), t, dt * 1.8, 'triangle', .16);
    if (m !== null && !(i >= 32 && i % 8 === 3)) tone(midi(deg(m) + 12), t, dt * 2.2, k.lead, k.lead === 'triangle' ? .1 : .035);
    if (k.arp) tone(midi(deg(b + [0, 2, 4, 2][i % 4]) + 12), t, dt * .8, 'square', .012);
    if (k.drum) { if (i % 4 === 0) tone(120, t, .1, 'sine', .22, 40); if (i % 4 === 2) hiss(t, .09, .09, 1800); if (k.drum > 1 && i % 2) hiss(t, .03, .04, 6000); }
    Snd.step++; Snd.next += dt;
  }
}
function music(id) { if (Snd.track !== id) { Snd.track = id; Snd.step = 0; } }
function sfx(id) {
  if (!Snd.ctx || !Snd.on) return; const t = Snd.ctx.currentTime;
  ({ blip: () => tone(520, t, .03, 'square', .02), ok: () => { tone(660, t, .06, 'square', .05); tone(880, t + .05, .08, 'square', .05); }, no: () => tone(160, t, .14, 'square', .06), hit: () => { hiss(t, .14, .3, 900); tone(200, t, .12, 'square', .08, 60); }, strong: () => { hiss(t, .25, .45, 700); tone(300, t, .22, 'sawtooth', .12, 50); }, weak: () => hiss(t, .08, .14, 2400),
    heal: () => [523, 659, 784].forEach((f, i) => tone(f, t + i * .07, .16, 'triangle', .12)), buff: () => tone(300, t, .22, 'triangle', .12, 700), break: () => { hiss(t, .4, .5, 3000); [900, 700, 500].forEach((f, i) => tone(f, t + i * .05, .1, 'square', .07)); }, charge: () => tone(80, t, .7, 'sawtooth', .09, 320), faint: () => tone(400, t, .5, 'square', .07, 50), caught: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * .1, .2, 'square', .05)), coin: () => { tone(988, t, .07, 'square', .05); tone(1319, t + .07, .2, 'square', .05); }, open: () => tone(140, t, .25, 'sawtooth', .06, 90), gate: () => { hiss(t, .5, .3, 300); tone(70, t, .5, 'sawtooth', .1, 50); }, boom: () => { hiss(t, .3, .7, 200); tone(90, t, .7, 'sine', .4, 25); }, alert: () => { tone(700, t, .08, 'square', .06); tone(1000, t + .08, .12, 'square', .06); } }[id] || (() => {}))();
}
