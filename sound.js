// sound.js: every sound of Shattered Worlds 3D, made in the browser from oscillators and noise (WebAudio).
// Nothing is downloaded and nothing was generated: no files, no credits, no licences to track.
// game.js owns one Sound as g.snd. play(name, {p, g}) plays an effect (p: pitch multiplier, g: gain multiplier);
// cast(kind) plays the sound of a skill kind; music('menu' | 'fight' | 'off') runs the looped music.
// A browser only starts audio after a key or a click: wake() is called from the first one.
// Tests: nothing sounds while window.__manual is set (the smoke test casts 648 skills in a few seconds).

const SCALE = [146.83, 174.61, 196.0, 220.0, 261.63, 293.66, 349.23, 392.0, 440.0, 523.25, 587.33, 698.46];   // D minor pentatonic, D3 up
const PHRASES = [
  [[0, 5], [3, 7], [6, 8], [8, 9], [11, 8], [14, 7]],
  [[0, 10], [2, 9], [4, 8], [8, 7], [10, 8], [12, 5]],
  [[0, 8], [4, 9], [6, 10], [8, 11], [12, 10], [14, 9]],
  [[0, 7], [3, 8], [6, 7], [8, 5], [12, 5]],
];
const FIGHT_BARS = [0, 1, 0, 3, 2, 1, 2, 3, -1, -1, 0, 3, -1, -1, 2, 1];       // -1: the lead rests, drums and bass carry on
const BASS = [73.42, 73.42, 87.31, 65.41];
const KIND_SOUND = {
  shot: 'c_shot', airshot: 'c_shot', rush: 'c_rush', strike: 'c_strike', dive: 'c_strike', pillar: 'c_quake', wave: 'c_wave',
  beam: 'c_beam', area: 'c_area', field: 'c_field', summon: 'c_summon', rise: 'c_rise', blink: 'c_blink', hold: 'c_hold',
  pull: 'c_hold', counter: 'c_counter', buff: 'c_buff', palm: 'c_area',
};

export class Sound {
  constructor() {
    this.ctx = null; this.last = {}; this.force = false; this.mode = 'off'; this.timer = null;
    this.vol = { sfx: 0.8, music: 0.45, muted: false };
    try { Object.assign(this.vol, JSON.parse(localStorage.getItem('sw3d_sound') || '{}')); } catch (e) { /* private mode: defaults */ }
  }

  // called from the first key or click; safe to call again
  wake() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.build(new AC());
    if (this.mode !== 'off') this.startMusic();
  }

  build(ctx) {
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.2;
    this.master = ctx.createGain(); this.master.connect(comp); comp.connect(ctx.destination);
    this.sfx = ctx.createGain(); this.sfx.connect(this.master);
    this.mus = ctx.createGain(); this.mus.connect(this.master);
    this.duckG = ctx.createGain(); this.duckG.connect(this.mus);
    // a short hall made from decaying noise, for the big sounds
    const len = Math.floor(ctx.sampleRate * 1.7), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    const conv = ctx.createConvolver(); conv.buffer = ir;
    this.rev = ctx.createGain(); this.rev.gain.value = 0.5; this.rev.connect(conv); conv.connect(this.master);
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.noiseBuf = nb;
    this.applyVol();
  }

  applyVol() {
    if (!this.ctx) return;
    const m = this.vol.muted ? 0 : 1;
    this.sfx.gain.value = this.vol.sfx * m; this.mus.gain.value = this.vol.music * 0.42 * m;
    try { localStorage.setItem('sw3d_sound', JSON.stringify(this.vol)); } catch (e) { /* private mode */ }
  }
  setVol(which, v) { this.vol[which] = v; this.applyVol(); }
  mute(on = !this.vol.muted) { this.vol.muted = on; this.applyVol(); return on; }

  ready() { return this.ctx && (this.force || (this.ctx.state === 'running' && !window.__manual)); }

  // envelope: up in `a` seconds, then down to nothing by `dur`
  env(dur, gain, at, a = 0.004, dest) {
    const c = this.ctx, g = c.createGain(), t = c.currentTime + at;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(Math.max(0.0002, gain), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(dest || this.sfx);
    return g;
  }
  tone({ type = 'sine', f = 440, to, dur = 0.2, gain = 0.3, at = 0, a, rev = 0, dest, lp }) {
    const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = this.env(dur, gain, at, a, dest);
    o.type = type; o.frequency.setValueAtTime(Math.max(20, f), t);
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    if (lp) { const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; o.connect(fl); fl.connect(g); } else o.connect(g);
    if (rev) { const s = c.createGain(); s.gain.value = rev; g.connect(s); s.connect(this.rev); }
    o.start(t); o.stop(t + dur + 0.03);
  }
  noise({ dur = 0.2, gain = 0.3, type = 'bandpass', f = 1000, to, q = 1, at = 0, a, rev = 0, dest }) {
    const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = this.env(dur, gain, at, a, dest);
    s.buffer = this.noiseBuf; s.loop = true; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(Math.max(30, f), t);
    if (to) fl.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + dur);
    s.connect(fl); fl.connect(g);
    if (rev) { const w = c.createGain(); w.gain.value = rev; g.connect(w); w.connect(this.rev); }
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.03);
  }

  // an effect by name. The same name within `gap` seconds is dropped: twelve hits of an ultimate are not twelve bangs at once
  play(name, o = {}) {
    if (!this.ready()) return false;
    const fn = SFX[name]; if (!fn) return false;
    const now = this.ctx.currentTime, gap = o.gap ?? 0.04;
    if (!this.force && now - (this.last[name] ?? -9) < gap) return false;
    this.last[name] = now;
    fn(this, o.p || 1, (o.g || 1) * (TRIM[name] || 1));
    return true;
  }
  cast(kind, o = {}) { return this.play(KIND_SOUND[kind] || 'c_shot', o); }

  // ───────── music: a taiko pulse, a bass and a plucked lead, scheduled a quarter second ahead ─────────
  music(mode) {
    if (mode === this.mode) return;
    this.mode = mode; this.stopMusic();
    if (mode !== 'off' && this.ctx) this.startMusic();
  }
  stopMusic() { if (this.timer) { clearInterval(this.timer); this.timer = null; } }
  startMusic() {
    this.stopMusic(); if (!this.ctx) return;
    this.step = 0; this.nextT = this.ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.pump(), 80);
  }
  duck(sec = 2, to = 0.25) {
    if (!this.ctx) return;
    const g = this.duckG.gain, t = this.ctx.currentTime;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(to, t + 0.15); g.linearRampToValueAtTime(to, t + sec); g.linearRampToValueAtTime(1, t + sec + 0.8);
  }
  pump() {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    const fight = this.mode === 'fight', spb = 60 / (fight ? 124 : 80) / 4;
    if (this.nextT < c.currentTime - 0.5) this.nextT = c.currentTime + 0.05;      // the tab slept: do not play the backlog
    while (this.nextT < c.currentTime + 0.25) {
      const at = this.nextT - c.currentTime;
      if (fight) this.fightStep(this.step, at); else this.menuStep(this.step, at);
      this.step++; this.nextT += spb;
    }
  }
  drum(at, f = 105, gain = 0.5) {
    this.tone({ f, to: f * 0.42, dur: 0.3, gain, at, dest: this.duckG, rev: 0.2 });
    this.noise({ dur: 0.07, gain: gain * 0.35, type: 'lowpass', f: 900, to: 200, at, dest: this.duckG });
  }
  pluck(at, f, gain = 0.16, dur = 0.7) {
    this.tone({ type: 'triangle', f, dur, gain, at, a: 0.003, dest: this.duckG, rev: 0.45, lp: f * 5 });
    this.tone({ type: 'sine', f: f * 2.01, dur: dur * 0.4, gain: gain * 0.3, at, a: 0.003, dest: this.duckG });
  }
  fightStep(step, at) {
    const s = step % 16, bar = Math.floor(step / 16) % 16, fill = bar % 4 === 3;
    if ((fill ? [0, 3, 6, 8, 12, 14] : [0, 6, 8, 11]).includes(s)) this.drum(at, s === 0 ? 100 : 118, s === 0 ? 0.55 : 0.4);
    if (s === 4 || s === 12 || (fill && s === 15)) this.noise({ dur: 0.05, gain: 0.16, f: 1900, q: 3, at, dest: this.duckG, rev: 0.15 });
    if (s % 2 === 0) this.noise({ dur: 0.03, gain: s % 4 === 0 ? 0.05 : 0.03, type: 'highpass', f: 6500, at, dest: this.duckG });
    if (s === 0 || s === 8 || s === 11) this.tone({ type: 'sawtooth', f: BASS[bar % 4] * (s === 11 ? 1.5 : 1), dur: 0.32, gain: 0.2, at, dest: this.duckG, lp: 320 });
    const ph = FIGHT_BARS[bar];
    if (ph >= 0) for (const [st, n] of PHRASES[ph]) if (st === s) this.pluck(at, SCALE[n]);
  }
  menuStep(step, at) {
    const s = step % 16, bar = Math.floor(step / 16) % 8;
    if (s === 0) { for (const f of [73.42, 110.0, 146.83]) this.tone({ f, dur: 3.2, gain: 0.07, at, a: 0.9, dest: this.duckG, rev: 0.3 }); }
    if (s === 0 && bar % 2 === 0) this.drum(at, 88, 0.3);
    const ph = [3, -1, 0, -1, 1, -1, 3, -1][bar];
    if (ph >= 0) for (const [st, n] of PHRASES[ph]) if (st === s) this.pluck(at, SCALE[n] / 2, 0.13, 1.1);
  }
}

// ───────── the effects. s: the Sound, p: pitch, g: gain ─────────
const SFX = {
  // blows
  hit: (s, p, g) => { s.noise({ dur: 0.07, gain: 0.5 * g, f: 1900 * p, to: 500, q: 0.8 }); s.tone({ f: 190 * p, to: 70, dur: 0.09, gain: 0.5 * g }); },
  heavy: (s, p, g) => { s.noise({ dur: 0.2, gain: 0.7 * g, type: 'lowpass', f: 2600 * p, to: 260, rev: 0.3 }); s.tone({ f: 125 * p, to: 38, dur: 0.26, gain: 0.8 * g }); s.tone({ type: 'square', f: 900 * p, to: 200, dur: 0.03, gain: 0.2 * g }); },
  cut: (s, p, g) => { s.noise({ dur: 0.09, gain: 0.45 * g, type: 'highpass', f: 2600 * p, to: 5200 }); s.tone({ f: 170 * p, to: 80, dur: 0.07, gain: 0.35 * g }); },
  block: (s, p, g) => { s.tone({ type: 'square', f: 880 * p, dur: 0.06, gain: 0.16 * g }); s.tone({ type: 'square', f: 1320 * p, dur: 0.05, gain: 0.12 * g }); s.noise({ dur: 0.05, gain: 0.3 * g, type: 'highpass', f: 3000 }); },
  perfect: (s, p, g) => { for (const [f, at] of [[1320, 0], [1980, 0.03], [2640, 0.07]]) s.tone({ f: f * p, dur: 0.5, gain: 0.2 * g, at, rev: 0.6 }); s.noise({ dur: 0.05, gain: 0.3 * g, type: 'highpass', f: 5000 }); },
  break: (s, p, g) => { s.tone({ type: 'sawtooth', f: 320 * p, to: 70, dur: 0.35, gain: 0.35 * g, lp: 1800 }); s.noise({ dur: 0.3, gain: 0.5 * g, type: 'lowpass', f: 3000, to: 300, rev: 0.3 }); },
  // the body
  swing: (s, p, g) => s.noise({ dur: 0.13, gain: 0.2 * g, f: 600 * p, to: 2400 * p, q: 1.4, a: 0.03 }),
  blade: (s, p, g) => { s.noise({ dur: 0.14, gain: 0.2 * g, f: 1800 * p, to: 5600 * p, q: 2.2, a: 0.03 }); s.tone({ f: 2400 * p, to: 3600 * p, dur: 0.1, gain: 0.03 * g }); },
  gun: (s, p, g) => { s.noise({ dur: 0.12, gain: 0.7 * g, type: 'lowpass', f: 7000, to: 500, rev: 0.35 }); s.tone({ type: 'square', f: 230 * p, to: 55, dur: 0.09, gain: 0.35 * g }); },
  dash: (s, p, g) => s.noise({ dur: 0.18, gain: 0.3 * g, f: 700 * p, to: 3200 * p, q: 1, a: 0.02 }),
  jump: (s, p, g) => { s.tone({ f: 250 * p, to: 520 * p, dur: 0.1, gain: 0.12 * g }); s.noise({ dur: 0.08, gain: 0.12 * g, f: 900, to: 1800 }); },
  step: (s, p, g) => s.noise({ dur: 0.04, gain: 0.08 * g, type: 'lowpass', f: 500 * p }),
  thud: (s, p, g) => { s.tone({ f: 95 * p, to: 40, dur: 0.18, gain: 0.6 * g }); s.noise({ dur: 0.12, gain: 0.35 * g, type: 'lowpass', f: 500, to: 120 }); },
  charge: (s, p, g) => { s.tone({ type: 'sawtooth', f: 110 * p, to: 220 * p, dur: 0.3, gain: 0.09 * g, lp: 900, a: 0.1 }); s.noise({ dur: 0.28, gain: 0.07 * g, f: 1200, to: 3800, q: 2, a: 0.1 }); },
  heal: (s, p, g) => { for (const [f, at] of [[523, 0], [659, 0.07], [784, 0.14], [1046, 0.21]]) s.tone({ type: 'triangle', f: f * p, dur: 0.35, gain: 0.14 * g, at, rev: 0.4 }); },
  // a plain blow on a thing: timber, stone, and a crate that bursts
  wood: (s, p, g) => { s.tone({ type: 'triangle', f: 330 * p, to: 150 * p, dur: 0.08, gain: 0.5 * g }); s.noise({ dur: 0.05, gain: 0.5 * g, f: 1300 * p, to: 600, q: 1.5 }); s.noise({ dur: 0.13, gain: 0.16 * g, f: 2700 * p, to: 1000, q: 3, at: 0.02 }); },
  stone: (s, p, g) => { s.tone({ f: 135 * p, to: 50, dur: 0.14, gain: 0.6 * g }); s.noise({ dur: 0.1, gain: 0.5 * g, type: 'lowpass', f: 1600 * p, to: 240 }); s.noise({ dur: 0.05, gain: 0.16 * g, type: 'highpass', f: 3600, at: 0.01 }); s.noise({ dur: 0.22, gain: 0.1 * g, f: 1900 * p, to: 700, q: 2, at: 0.07 }); },
  splinter: (s, p, g) => { s.tone({ type: 'triangle', f: 260 * p, to: 90 * p, dur: 0.12, gain: 0.5 * g }); for (let k = 0; k < 6; k++) s.noise({ dur: 0.04 + Math.random() * 0.04, gain: (0.5 - k * 0.06) * g, f: (900 + Math.random() * 1900) * p, q: 2.4, at: k * 0.034 * (0.7 + Math.random() * 0.6) }); s.noise({ dur: 0.25, gain: 0.2 * g, type: 'lowpass', f: 1500 * p, to: 200, at: 0.04 }); },
  // the stage
  crumble: (s, p, g) => { s.noise({ dur: 0.9, gain: 0.5 * g, type: 'lowpass', f: 1100 * p, to: 140, rev: 0.3 }); for (let k = 0; k < 5; k++) s.tone({ f: (70 + Math.random() * 60) * p, to: 35, dur: 0.16, gain: 0.35 * g, at: 0.05 + Math.random() * 0.6 }); },
  // a house builds itself: knocks of wood that climb and quicken, under a shimmer
  build: (s, p, g) => { for (let k = 0; k < 9; k++) { const at = 1.15 * (1 - (1 - k / 9) ** 1.5); s.tone({ type: 'triangle', f: (170 + k * 26) * p, to: (120 + k * 20) * p, dur: 0.09, gain: 0.34 * g, at, rev: 0.25 }); s.noise({ dur: 0.04, gain: 0.22 * g, f: 1500 + k * 130, q: 2.5, at }); } s.tone({ type: 'triangle', f: 392 * p, to: 784 * p, dur: 1.3, gain: 0.07 * g, a: 0.7, rev: 0.5 }); },
  boom: (s, p, g) => { s.tone({ f: 75 * p, to: 27, dur: 0.75, gain: 0.9 * g }); s.noise({ dur: 0.6, gain: 0.6 * g, type: 'lowpass', f: 2000 * p, to: 90, rev: 0.5 }); },
  bigboom: (s, p, g) => { s.tone({ f: 62 * p, to: 22, dur: 1.7, gain: 1.0 * g }); s.tone({ f: 124 * p, to: 30, dur: 0.9, gain: 0.5 * g }); s.noise({ dur: 1.6, gain: 0.8 * g, type: 'lowpass', f: 3200, to: 70, rev: 0.7 }); s.noise({ dur: 0.08, gain: 0.7 * g, type: 'highpass', f: 2000 }); },
  // the match
  gong: (s, p, g) => { for (const [f, k] of [[110, 1], [163, 0.6], [247, 0.45], [331, 0.3], [498, 0.16]]) s.tone({ f: f * p, to: f * p * 0.985, dur: 2.4, gain: 0.22 * k * g, rev: 0.6 }); s.noise({ dur: 0.12, gain: 0.25 * g, type: 'lowpass', f: 1500 }); },
  fight: (s, p, g) => { for (const at of [0, 0.11]) { s.tone({ f: 150 * p, to: 52, dur: 0.3, gain: 0.8 * g, at, rev: 0.3 }); s.noise({ dur: 0.08, gain: 0.4 * g, type: 'lowpass', f: 1400, at }); } s.tone({ type: 'sawtooth', f: 440 * p, to: 660 * p, dur: 0.3, gain: 0.1 * g, at: 0.1, lp: 2400, rev: 0.4 }); },
  ko: (s, p, g) => { SFX.boom(s, 0.9, g); for (const [f, at] of [[880, 0.05], [660, 0.2], [440, 0.38], [220, 0.6]]) s.tone({ type: 'triangle', f, dur: 0.9, gain: 0.16 * g, at, rev: 0.7 }); },
  win: (s, p, g) => { for (const [f, at] of [[293.66, 0], [440, 0.14], [587.33, 0.28], [880, 0.44]]) s.tone({ type: 'triangle', f, dur: 1.1, gain: 0.2 * g, at, rev: 0.6, lp: 4000 }); s.tone({ f: 100, to: 45, dur: 0.4, gain: 0.6 * g, at: 0.44 }); },
  lose: (s, p, g) => { for (const [f, at] of [[440, 0], [349.23, 0.22], [293.66, 0.44], [220, 0.7]]) s.tone({ type: 'triangle', f, dur: 1.0, gain: 0.18 * g, at, rev: 0.6, lp: 2500 }); },
  // menus
  tick: (s, p, g) => s.tone({ f: 1100 * p, dur: 0.035, gain: 0.08 * g }),
  pick: (s, p, g) => { s.tone({ type: 'triangle', f: 660 * p, to: 990 * p, dur: 0.12, gain: 0.2 * g }); s.tone({ f: 1320 * p, dur: 0.25, gain: 0.08 * g, at: 0.06, rev: 0.4 }); },
  back: (s, p, g) => s.tone({ type: 'triangle', f: 520 * p, to: 330 * p, dur: 0.12, gain: 0.16 * g }),
  deny: (s, p, g) => s.tone({ type: 'square', f: 150 * p, dur: 0.09, gain: 0.12 * g, lp: 900 }),
  pause: (s, p, g) => { s.tone({ f: 660, dur: 0.08, gain: 0.14 * g }); s.tone({ f: 440, dur: 0.12, gain: 0.14 * g, at: 0.08 }); },
  ready: (s, p, g) => { s.tone({ f: 1568 * p, dur: 0.18, gain: 0.07 * g, rev: 0.3 }); },
  full: (s, p, g) => { for (const [f, at] of [[784, 0], [1175, 0.08], [1568, 0.16]]) s.tone({ type: 'triangle', f, dur: 0.4, gain: 0.14 * g, at, rev: 0.5 }); },
  // skills, by kind
  c_shot: (s, p, g) => { s.tone({ f: 480 * p, to: 1150 * p, dur: 0.13, gain: 0.2 * g }); s.noise({ dur: 0.16, gain: 0.25 * g, f: 1400 * p, to: 4200, q: 1.5 }); },
  c_rush: (s, p, g) => { s.noise({ dur: 0.34, gain: 0.4 * g, f: 500 * p, to: 3600, q: 0.9, a: 0.04 }); s.tone({ type: 'sawtooth', f: 90 * p, to: 260 * p, dur: 0.3, gain: 0.2 * g, lp: 1200 }); },
  c_strike: (s, p, g) => { s.tone({ f: 1900 * p, to: 260 * p, dur: 0.45, gain: 0.12 * g, a: 0.05, rev: 0.4 }); s.noise({ dur: 0.45, gain: 0.18 * g, f: 3000, to: 500, q: 2, a: 0.1 }); },
  c_quake: (s, p, g) => { s.noise({ dur: 0.7, gain: 0.6 * g, type: 'lowpass', f: 420 * p, to: 90, a: 0.06, rev: 0.3 }); s.tone({ f: 60 * p, to: 34, dur: 0.6, gain: 0.7 * g, a: 0.03 }); },
  c_wave: (s, p, g) => { s.noise({ dur: 0.5, gain: 0.45 * g, f: 320 * p, to: 2200 * p, q: 0.8, a: 0.08, rev: 0.25 }); s.tone({ f: 140 * p, to: 70, dur: 0.3, gain: 0.3 * g }); },
  c_beam: (s, p, g) => { for (const d of [1, 1.503, 2.01]) s.tone({ type: 'sawtooth', f: 196 * p * d, to: 220 * p * d, dur: 0.7, gain: 0.11 * g, a: 0.05, lp: 2600, rev: 0.3 }); s.noise({ dur: 0.7, gain: 0.2 * g, type: 'highpass', f: 3500, a: 0.05 }); },
  c_area: (s, p, g) => { s.tone({ f: 90 * p, to: 34, dur: 0.5, gain: 0.8 * g }); s.noise({ dur: 0.45, gain: 0.5 * g, type: 'lowpass', f: 2400, to: 200, rev: 0.45 }); s.tone({ f: 380 * p, to: 950 * p, dur: 0.25, gain: 0.1 * g }); },
  c_field: (s, p, g) => { for (const at of [0, 0.12, 0.24, 0.36]) s.tone({ type: 'triangle', f: 330 * p, to: 300 * p, dur: 0.14, gain: 0.14 * g, at, rev: 0.4 }); s.noise({ dur: 0.6, gain: 0.12 * g, f: 800, to: 1600, q: 3, a: 0.2 }); },
  c_summon: (s, p, g) => { for (const [f, at] of [[660, 0], [990, 0.09], [880, 0.18]]) s.tone({ type: 'triangle', f: f * p, to: f * p * 1.25, dur: 0.12, gain: 0.16 * g, at, rev: 0.4 }); s.noise({ dur: 0.3, gain: 0.15 * g, f: 2000, to: 5000, q: 2 }); },
  c_rise: (s, p, g) => { s.tone({ f: 190 * p, to: 950 * p, dur: 0.28, gain: 0.22 * g }); s.noise({ dur: 0.3, gain: 0.3 * g, f: 500, to: 3600, q: 1, a: 0.03 }); },
  c_blink: (s, p, g) => { s.tone({ f: 1700 * p, to: 280 * p, dur: 0.1, gain: 0.18 * g }); s.tone({ f: 280 * p, to: 1700 * p, dur: 0.1, gain: 0.14 * g, at: 0.16 }); s.noise({ dur: 0.08, gain: 0.2 * g, type: 'highpass', f: 4000 }); },
  c_hold: (s, p, g) => { s.tone({ type: 'sawtooth', f: 115 * p, to: 235 * p, dur: 0.4, gain: 0.2 * g, lp: 1400, a: 0.05 }); s.tone({ type: 'square', f: 58 * p, dur: 0.4, gain: 0.1 * g, lp: 500 }); },
  c_counter: (s, p, g) => { s.tone({ f: 990 * p, dur: 0.4, gain: 0.16 * g, rev: 0.5 }); s.tone({ f: 1485 * p, dur: 0.3, gain: 0.1 * g, rev: 0.5 }); },
  c_buff: (s, p, g) => { for (const [f, at] of [[440, 0], [554, 0.06], [659, 0.12], [880, 0.18]]) s.tone({ type: 'triangle', f: f * p, dur: 0.4, gain: 0.16 * g, at, rev: 0.5 }); s.noise({ dur: 0.5, gain: 0.2 * g, f: 600, to: 4200, q: 1.2, a: 0.25 }); },
  // the ultimate: a riser under the close-up, the sky breaking, then the last blast (bigboom)
  ult: (s, p, g) => { SFX.gong(s, 0.8, g); s.noise({ dur: 1.3, gain: 0.4 * g, f: 180, to: 4800, q: 1.6, a: 1.0 }); s.tone({ type: 'sawtooth', f: 55, to: 240, dur: 1.3, gain: 0.2 * g, a: 0.9, lp: 1800 }); },
  ultsky: (s, p, g) => { s.tone({ f: 100, to: 30, dur: 0.9, gain: 0.9 * g }); s.noise({ dur: 0.9, gain: 0.5 * g, type: 'lowpass', f: 5000, to: 200, rev: 0.6 }); },
};
// each effect's level, set from measured peaks (an offline render of every effect): blows about 0.3, swings and steps
// about 0.1, menus about 0.1, skills 0.2 to 0.3, the music about 0.15
const TRIM = {
  hit: 2.7, heavy: 2.6, cut: 2, block: 2.5, perfect: 1.3, break: 3, swing: 7, blade: 5, gun: 2.2, dash: 4, jump: 2.7, step: 36, thud: 2.7,
  charge: 1.3, heal: 1.3, crumble: 0.9, boom: 1.4, gong: 1.2, fight: 0.7, ko: 1.2, win: 0.6, lose: 1.2, tick: 6, pick: 2.8, back: 3.3, deny: 3.3,
  pause: 1.3, ready: 5, full: 1.2, c_shot: 5, c_rush: 3, c_strike: 2.5, c_wave: 2.5, c_area: 1.1, c_field: 1.8, c_summon: 1.5, c_rise: 3,
  wood: 3.3, stone: 2.7, splinter: 3.7, build: 1.5, c_blink: 1.7, c_hold: 1.5, c_counter: 3, ult: 1.1,
};
export const SOUND_NAMES = Object.keys(SFX);
