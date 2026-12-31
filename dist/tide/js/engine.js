// Sound engine. Each instrument is rendered section by section into audio ahead of time, so playback stays smooth on a phone.
import { notesFor, seconds } from "./score.js";
const SR = 44100, hz = (m) => 440 * 2 ** ((m - 69) / 12), cache = new Map();
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function pluck(f, secs, o) {
  const n = Math.floor(SR * secs), out = new Float32Array(n), D = SR / f - o.damp, size = Math.ceil(D) + 2, line = new Float32Array(size), r = rng(o.seed), g = 10 ** (-3 / (f * o.ring)), L = Math.floor(SR / f), ex = new Float32Array(L);
  let lp = 0, mean = 0; for (let i = 0; i < L; i++) { lp += o.bright * (r() * 2 - 1 - lp); ex[i] = lp; }
  const pos = Math.max(1, Math.floor(L * o.pos)), e2 = ex.map((x, i) => x - 0.9 * ex[(i - pos + L) % L]); for (const x of e2) mean += x / L;
  let w = 0, prev = 0, peak = 0; const di = Math.floor(D), fr = D - di;
  for (let i = 0; i < n; i++) { const a = line[(w - di + size * 2) % size], b = line[(w - di - 1 + size * 2) % size], x = a + fr * (b - a), y = g * ((1 - o.damp) * x + o.damp * prev); prev = x; const v = (i < L ? e2[i] - mean : 0) + y; line[w] = v; w = (w + 1) % size; out[i] = v; peak = Math.max(peak, Math.abs(v)); }
  for (let i = 0; i < n; i++) out[i] /= peak; return out;
}
function cymbal(secs, o) {
  const n = Math.floor(SR * secs), out = new Float32Array(n), r = rng(o.seed); let lp = 0, peak = 0;
  for (let k = 0; k < o.parts; k++) { const f = o.lo * (o.hi / o.lo) ** r(), a = (0.4 + r()) * (f / o.lo) ** o.tilt, dec = Math.exp(-1 / (SR * o.ring * (0.5 + r()) * (o.lo / f) ** 0.35)), c = 2 * Math.cos((2 * Math.PI * f) / SR); let y1 = Math.sin(r() * 6), y2 = Math.sin(r() * 6), e = a; for (let i = 0; i < n; i++) { const y = c * y1 - y2; y2 = y1; y1 = y; out[i] += y * e; e *= dec; if (e < 1e-4) break; } }
  const nd = Math.exp(-1 / (SR * o.ring * 0.45)); let e = o.noise * o.parts * 0.25; for (let i = 0; i < n; i++) { const x = r() * 2 - 1; lp += 0.55 * (x - lp); out[i] += (x - lp) * e; e *= nd; }
  for (let i = 0; i < n; i++) { if (i < o.soft * SR) out[i] *= i / (o.soft * SR); peak = Math.max(peak, Math.abs(out[i])); } for (let i = 0; i < n; i++) out[i] *= (1 / peak) * Math.min(1, (n - i) / (0.05 * SR)); return out;
}
const CYM = { hat: [0.12, { seed: 5, parts: 40, lo: 3200, hi: 14000, tilt: 0.1, ring: 0.028, noise: 1.6, soft: 0 }], open: [0.7, { seed: 6, parts: 46, lo: 2600, hi: 14000, tilt: 0.1, ring: 0.2, noise: 1.5, soft: 0.001 }], ride: [1.4, { seed: 9, parts: 40, lo: 1400, hi: 11000, tilt: -0.1, ring: 0.42, noise: 0.35, soft: 0 }], crash: [2.6, { seed: 12, parts: 80, lo: 700, hi: 13000, tilt: 0.05, ring: 0.75, noise: 1.5, soft: 0.003 }], china: [1.3, { seed: 21, parts: 70, lo: 900, hi: 9000, tilt: 0.1, ring: 0.24, noise: 2, soft: 0.001 }] };
const BASS = { finger: { bright: 0.13, drive: 0.02, top: 1400 }, pick: { bright: 0.3, drive: 0.05, top: 3200 }, growl: { bright: 0.18, drive: 0.1, top: 2800 }, synth: { synth: true, drive: 0.03, top: 1800 } };
const KIT = { big: { f: 0.94, r: 1.25, room: 0.24 }, tight: { f: 1.08, r: 0.75, room: 0.1 }, soft: { f: 1.12, r: 0.9, room: 0.2, soft: 1 }, electro: { f: 1, r: 1, room: 0.1, electro: 1 } };
const LEVEL = { drums: -13.5, bass: -17, guitar: -17, keys: -20 };
const jit = (s, k) => { const x = Math.sin(s * 91.7 + k * 47.3) * 43758.5; return x - Math.floor(x); };

export const TAIL = 1.4;
export async function renderStem(song, part, i) {
  const notes = notesFor(song, part, i), secs = seconds(song, song.sections[i].bars * 16); if (!notes.length) return null;
  const key = JSON.stringify([song.tempo, song.feel, part.role, part.sound, part.tone, secs, notes]); if (cache.has(key)) return cache.get(key);
  const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext, ctx = new Off(2, Math.ceil(SR * (secs + TAIL)), SR);
  const at = (s) => 0.004 + seconds(song, s), amt = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; }, chain = (...n) => { for (let k = 1; k < n.length; k++) n[k - 1].connect(n[k]); return n[n.length - 1]; };
  const fil = (type, f, gain, q) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; if (gain != null) n.gain.value = gain; if (q) n.Q.value = q; return n; };
  const shape = (fn) => { const w = ctx.createWaveShaper(), c = new Float32Array(4097); for (let k = 0; k < 4097; k++) c[k] = fn(k / 2048 - 1); w.curve = c; w.oversample = "2x"; return w; };
  const pan = (v) => { const p = ctx.createStereoPanner(); p.pan.value = v; return p; };
  const raw = (id, make) => { if (!cache.has(id)) cache.set(id, make()); const d = cache.get(id), b = ctx.createBuffer(1, d.length, SR); b.copyToChannel(d, 0); return b; }, bufs = {}, buf = (id, make) => (bufs[id] ||= raw(id, make));
  const osc = (type, f, t, d, to, det) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (det) o.detune.value = det; o.connect(to); o.start(t); o.stop(t + d); return o; };
  const env = (t, pk, dec, to) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pk, t + 0.001); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.001 + dec); g.connect(to); return g; };
  const out = amt(1), tone = part.tone || {}, bright = (Number(tone.bright ?? 5) - 5) * 1.6; chain(out, fil("highshelf", 2800, Math.max(-8, Math.min(8, bright))), ctx.destination);
  const wet = { drums: KIT[part.sound]?.room ?? 0.2, bass: 0, guitar: part.sound === "clean" ? 0.22 : 0.07, keys: 0.3 }[part.role] * (Number(tone.room ?? 5) / 5);
  if (wet) { const len = Math.floor(SR * TAIL), ir = ctx.createBuffer(2, len, SR), r = rng(77); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let l = 0; for (let k = 0; k < len; k++) { l += 0.45 * (r() * 2 - 1 - l); d[k] = l * (1 - k / len) ** 4; } } const room = ctx.createConvolver(); room.buffer = ir; chain(out, fil("highpass", 180), amt(wet), room, ctx.destination); }
  const string = (b, t, dur, vel, to, fade) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.setValueAtTime(vel, t); g.gain.setValueAtTime(vel, Math.max(t + 0.01, t + dur - fade)); g.gain.linearRampToValueAtTime(0, Math.max(t + 0.012, t + dur)); chain(s, g, to); s.start(t); s.stop(t + dur + 0.02); };

  if (part.role === "drums") {
    const K = KIT[part.sound] || KIT.big, kit = amt(1), noise = buf("noise", () => { const r = rng(3); return Float32Array.from({ length: SR * 2 }, () => r() * 2 - 1); }), F = K.f, R = K.r; chain(kit, shape((x) => Math.tanh(1.4 * x) / 0.95), fil("peaking", 165, -3, 1), fil("highshelf", 2600, 5), out);
    const hiss = (t, d, type, f, q, pk, off = 0) => { const s = ctx.createBufferSource(); s.buffer = noise; chain(s, fil(type, f, null, q), env(t, pk, d, kit)); s.start(t, off); s.stop(t + d + 0.02); };
    const cym = (k, t, v, p, rate = 1) => { const s = ctx.createBufferSource(); s.buffer = buf(k, () => cymbal(...CYM[k])); s.playbackRate.value = rate; chain(s, amt(v), pan(p), out); s.start(t); };
    const sweep = (t, a, b, time, pk, dec) => osc("sine", a * F, t, dec * R + 0.05, env(t, pk, dec * R, kit)).frequency.exponentialRampToValueAtTime(b * F, t + time);
    const hit = {
      kick(t, v) { if (K.electro) { sweep(t, 120, 44, 0.06, v, 0.5); return; } sweep(t, K.soft ? 130 : 180, 56, 0.05, (K.soft ? 0.7 : 1.05) * v, 0.27); hiss(t, 0.012, "bandpass", 3600, 0.8, (K.soft ? 0.3 : 1.3) * v); },
      snare(t, v, s) { if (K.electro) { for (const x of [0, 0.011, 0.023]) hiss(t + x, 0.02, "bandpass", 1500, 0.9, 0.9 * v); hiss(t + 0.03, 0.15, "bandpass", 1600, 0.8, 0.9 * v); return; } sweep(t, 270, 188, 0.03, 0.5 * v, 0.13); hiss(t, (0.09 + 0.12 * v) * R, "bandpass", 1900, 0.4, 0.95 * v, (s % 7) * 0.1); hiss(t, 0.06 + 0.08 * v, "highpass", 5200, 0.6, 0.5 * v, (s % 5) * 0.2); },
      rim(t, v) { osc("triangle", 1650, t, 0.06, env(t, 0.5 * v, 0.035, kit)); osc("sine", 520, t, 0.06, env(t, 0.5 * v, 0.03, kit)); },
      tomhi(t, v) { sweep(t, 230, 138, 0.06, 0.85 * v, 0.3); hiss(t, 0.02, "bandpass", 2600, 0.7, 0.5 * v); }, tomlo(t, v) { sweep(t, 150, 82, 0.07, 0.95 * v, 0.4); hiss(t, 0.02, "bandpass", 2200, 0.7, 0.5 * v); },
      hat: (t, v, s) => cym("hat", t, 0.4 * v, 0.3, 1 + (s % 3) * 0.01), open: (t, v) => cym("open", t, 0.36 * v, 0.3), ride: (t, v) => cym("ride", t, (K.soft ? 0.42 : 0.3) * v, -0.35), crash: (t, v, s) => cym("crash", t, 0.5 * v, s % 16 < 8 ? -0.45 : 0.4, s % 16 < 8 ? 1 : 1.08), china: (t, v) => cym("china", t, 0.45 * v, 0.5),
      // A crash played backwards, so it rises into the next section.
      swell(t, v, s, n) { const b = buf("rev", () => Float32Array.from(cymbal(...CYM.crash)).reverse()), stop = at(n.s + n.l), W = Math.min(b.duration, stop - t), x = ctx.createBufferSource(), e = ctx.createGain(); x.buffer = b; e.gain.setValueAtTime(0.0001, stop - W); e.gain.exponentialRampToValueAtTime(0.42 * v, stop); chain(x, e, out); x.start(stop - W, b.duration - W); },
    };
    const lay = song.feel === "swing" ? 0.006 : 0; for (const n of notes) hit[n.d](at(n.s) + lay + 0.004 * jit(n.s, 3), n.v * (0.94 + 0.12 * jit(n.s, 5)), n.s, n);
  } else if (part.role === "bass") {
    const B = BASS[part.sound] || BASS.finger, bin = amt(1), blend = amt(1); chain(bin, fil("lowpass", 240), fil("peaking", 62, 7, 0.8), amt(1.5), blend); chain(bin, fil("highpass", 220), amt(7), shape((x) => Math.tanh(3 * x + 0.2) - Math.tanh(0.2)), fil("lowpass", B.top), fil("peaking", 800, 3, 0.8), amt(B.drive), blend);
    const c = ctx.createDynamicsCompressor(); c.threshold.value = -22; c.ratio.value = 4; c.attack.value = 0.008; chain(blend, c, out);
    for (const n of notes) { const t = at(n.s) + 0.002 * jit(n.s, 4), d = Math.min(at(n.s + n.l) - at(n.s) - 0.01, n.m ? 0.16 : 9); if (B.synth) { const g = ctx.createGain(), f = fil("lowpass", 1400, null, 4); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.4 * n.v, t + 0.005); g.gain.setValueAtTime(0.4 * n.v, t + Math.max(0.02, d - 0.03)); g.gain.linearRampToValueAtTime(0, t + Math.max(0.04, d)); f.frequency.setValueAtTime(1600, t); f.frequency.exponentialRampToValueAtTime(260, t + 0.25); chain(f, g, bin); osc("sawtooth", hz(n.p), t, d + 0.05, f, -6); osc("sawtooth", hz(n.p), t, d + 0.05, f, 6); } else string(buf(`b${part.sound}${n.p}`, () => pluck(hz(n.p), 4, { seed: n.p * 3, bright: B.bright, damp: 0.3, ring: 5, pos: 0.2 })), t, d, 0.8 * n.v, bin, 0.02); }
  } else if (part.role === "guitar") {
    const S = part.sound, amps = [-1, 1].map((side) => { const input = amt(1), end = [fil("peaking", side < 0 ? 2200 : 2550, 2.5, 1.2), fil("lowpass", S === "clean" ? 6500 : 4600, null, 0.8), fil("lowpass", S === "clean" ? 7500 : 5200, null, 0.6), amt(S === "clean" ? 0.6 : 0.24), pan(side * (S === "clean" ? 0.55 : 0.85)), out];
      if (S === "clean") chain(input, fil("highpass", 110), fil("peaking", 420, -3, 0.9), fil("highshelf", 2500, 5), shape((x) => Math.tanh(1.3 * x)), ...end);
      else chain(input, fil("highpass", 95), fil("peaking", side < 0 ? 820 : 900, 7, 0.7), amt(S === "crunch" ? 2.2 : 9), shape((x) => Math.tanh(3.2 * x + 0.12) - Math.tanh(0.12)), fil("lowpass", 6500), fil("highpass", 70), amt(S === "crunch" ? 0.9 : 1.9), shape((x) => Math.tanh(2.4 * x)), fil("peaking", 118, S === "crunch" ? 3 : 7, 0.9), fil("peaking", 420, -1.5, 0.9), fil("highshelf", 1700, S === "crunch" ? -2 : -5), ...end);
      return input; });
    for (const n of notes) { const d = at(n.s + n.l) - at(n.s) - 0.012, m = n.m ? 1 : 0, up = n.s % 8 === 4 || n.s % 4 === 2, set = up ? [...n.set].reverse() : n.set; for (const side of [0, 1]) { const t = at(n.s) + 0.001 + 0.009 * jit(n.s, side + 1), v = (m ? 0.62 : S === "clean" ? 0.3 : 0.4) * n.v * (0.92 + 0.16 * jit(n.s, side + 7)); set.forEach((p, k) => string(buf(`g${p}${side}${m}`, () => pluck(hz(p) * (side ? 1.0012 : 0.9993), m ? 0.5 : 4, { seed: p * 7 + side * 31 + m, bright: m ? 0.24 : 0.42, damp: m ? 0.5 : 0.16, ring: m ? 0.28 : 7, pos: side ? 0.13 : 0.17 })), t + k * (S === "heavy" ? 0.002 : 0.007), m ? Math.min(d, 0.17) : d, v * [1, 0.8, 0.6, 0.55, 0.5, 0.45][k], amps[side], 0.012)); } }
  } else {
    const low = fil("lowpass", 6500); low.connect(out);
    for (const n of notes) { const t = at(n.s) + 0.003 * jit(n.s, n.p), dur = Math.max(0.08, at(n.s + n.l) - at(n.s) - 0.01), f = hz(n.p), g = ctx.createGain(), x = n.v; chain(g, pan(n.tune ? 0 : (n.p % 5 - 2) * 0.12), low); const add = (list, d) => list.forEach(([ty, mu, v, c]) => { const q = amt(v); q.connect(g); osc(ty, f * mu, t, d, q, c); });
      const decay = (pk, a, d, list) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pk * x, t + a); g.gain.exponentialRampToValueAtTime(0.0002, t + d); add(list, d + 0.03); };
      if (n.k === "bell") decay(0.2, 0.003, 1.2, [["sine", 1, 1], ["sine", 2.01, 0.4], ["sine", 3.9, 0.22], ["triangle", 1, 0.3]]);
      else if (n.k === "piano") { const d = Math.min(1.8, dur + 0.5); decay(n.tune ? 0.34 : 0.2, 0.003, d, [["triangle", 1, 0.8], ["sine", 2.001, 0.4], ["sine", 3.004, 0.22], ["sine", 4.01, 0.14], ["sine", 5.02, 0.07]]); }
      else { const [pk, a, rel, list] = { pad: [0.085, 0.05, 0.3, [["sawtooth", 1, 0.6, -9], ["sawtooth", 1, 0.6, 8], ["triangle", 0.5, 0.4]]], organ: [0.09, 0.008, 0.05, [["sine", 0.5, 0.6], ["sine", 1, 1], ["sine", 2, 0.8], ["sine", 3, 0.5], ["sine", 4, 0.35], ["sine", 6, 0.2]]], lead: [0.17, 0.012, 0.12, [["sawtooth", 1, 0.5, -6], ["sawtooth", 1, 0.5, 6], ["square", 1, 0.3], ["sine", 2, 0.3]]] }[n.k] || [0.085, 0.05, 0.3, [["sawtooth", 1, 0.6]]]; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pk * x, t + a); if (n.to != null) g.gain.linearRampToValueAtTime(Math.max(0.0001, pk * n.to), Math.max(t + a + 0.01, t + dur - 0.02)); else g.gain.setValueAtTime(pk * x, Math.max(t + a, t + dur - 0.02)); g.gain.linearRampToValueAtTime(0.0001, Math.max(t + a, t + dur) + rel); add(list, Math.max(a, dur) + rel + 0.02); } }
  }
  const b = await new Promise((yes, fail) => { ctx.oncomplete = (e) => yes(e.renderedBuffer); const p = ctx.startRendering(); if (p?.catch) p.catch(fail); });
  let e = 0; for (let c = 0; c < 2; c++) for (const v of b.getChannelData(c)) e += v * v; b.rms = 10 * Math.log10(e / (2 * SR * secs) + 1e-12); cache.set(key, b); return b;
}

// Plays rendered songs. A new version of the song takes over on the next bar.
export class Player {
  constructor(onBar = () => {}) { this.onBar = onBar; this.vol = {}; this.src = []; this.take = null; this.playing = false; }
  open() {
    if (this.ctx) return; const c = (this.ctx = new (window.AudioContext || window.webkitAudioContext)()), g = c.createDynamicsCompressor(), l = c.createDynamicsCompressor(), s = c.createWaveShaper(), k = new Float32Array(4097), pre = c.createGain(), post = c.createGain();
    for (let i = 0; i < 4097; i++) { const x = (i / 2048 - 1) * 2, a = Math.abs(x); k[i] = Math.sign(x) * (a < 0.8 ? a : 0.8 + 0.17 * Math.tanh((a - 0.8) / 0.17)); }
    s.curve = k; pre.gain.value = 0.95; post.gain.value = 0.38; g.threshold.value = -14; g.ratio.value = 2; g.attack.value = 0.02; g.release.value = 0.15; l.threshold.value = -4; l.ratio.value = 20; l.attack.value = 0.002; l.release.value = 0.08; pre.connect(g).connect(l).connect(post).connect(s).connect(c.destination);
    for (const r of Object.keys(LEVEL)) { this.vol[r] = c.createGain(); this.vol[r].connect(pre); }
  }
  static async prepare(song, progress = () => {}) {
    const stems = {}, jobs = []; for (const r of Object.keys(LEVEL)) if (song.parts[r]) { stems[r] = []; song.sections.forEach((_, i) => jobs.push([r, i])); }
    let done = 0; const next = async () => { while (jobs.length) { const [r, i] = jobs.shift(); stems[r][i] = await renderStem(song, song.parts[r], i); progress(++done); } }; await Promise.all([next(), next()]);
    const gain = {}; for (const r in stems) { const top = Math.max(...stems[r].map((b) => b?.rms ?? -99)); gain[r] = 10 ** ((LEVEL[r] + (r === "keys" && !song.parts.guitar ? 3 : 0) - top) / 20); } return { song, stems, gain };
  }
  get total() { return this.take ? this.take.song.sections.reduce((a, s) => a + s.bars, 0) : 0; }
  bar(song = this.take.song) { return 240 / song.tempo; }
  position() { if (!this.playing) return this.at || 0; const p = (this.ctx.currentTime - this.zero) / this.bar(); return this.wrap(Math.max(this.from || 0, p)); }
  // Counts bars round the song, or round one section when it is looped.
  wrap(c) { const l = this.loop; return l ? l.a + ((((c - l.a) % l.n) + l.n) % l.n) : c % this.total; }
  setLoop(i) { const s = this.take?.song.sections; this.loop = s && i != null && s[i] ? { a: s.slice(0, i).reduce((a, x) => a + x.bars, 0), n: s[i].bars } : null; if (this.loop) { this.at = this.loop.a; if (this.playing) this._run(this.at, this.ctx.currentTime + 0.05); } else if (this.playing) this._run(Math.floor(this.position()), this.ctx.currentTime + 0.05); }
  click(t, v) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.frequency.value = v ? 1600 : 1100; g.gain.setValueAtTime(0.28, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05); o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + 0.06); this.src.push({ s: o, g }); }
  // Start the take at a bar, at audio time t.
  _run(bar, t) { this.zero = t - bar * this.bar(); this.queued = 0; this.from = 0; this._stop(t); this._fill(bar); }
  _stop(t) { for (const x of this.src) { try { x.g.gain.setValueAtTime(1, t); x.g.gain.linearRampToValueAtTime(0, t + 0.03); x.s.stop(t + 0.04); } catch {} } this.src = []; }
  _fill(from) {
    const { song, stems, gain } = this.take, bar = this.bar(); if (from != null) this.cursor = from; const now = this.ctx.currentTime;
    while (this.zero + this.cursor * bar < now + 1.5) { const pos = this.wrap(this.cursor); let start = 0, i = 0; while (pos >= start + song.sections[i].bars) start += song.sections[i++].bars; const off = (pos - start) * bar, when = this.zero + this.cursor * bar;
      for (const r in stems) { const b = stems[r][i]; if (!b) continue; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), lvl = this.ctx.createGain(); s.buffer = b; lvl.gain.value = gain[r]; s.connect(lvl).connect(g).connect(this.vol[r]); s.start(Math.max(when, now), off); this.src.push({ s, g }); s.onended = () => { this.src = this.src.filter((x) => x.s !== s); }; }
      this.cursor += song.sections[i].bars - (pos - start); }
  }
  play(bar = this.at || 0) { if (!this.take) return; this.open(); this.ctx.resume(); this.playing = true; const b = this.wrap(bar), t = this.ctx.currentTime + 0.08, wait = this.countIn ? this.bar() : 0; this._run(b, t + wait); if (wait) { this.from = b; for (let i = 0; i < 4; i++) this.click(t + (i * wait) / 4, i === 0); } clearInterval(this.timer); this.timer = setInterval(() => this._fill(), 250); this.onBar(this.take.song, 0); }
  pause() { if (!this.playing) return; this.at = Math.floor(this.position()); this.playing = false; clearInterval(this.timer); this._stop(this.ctx.currentTime); }
  load(take) {
    const old = this.take; if (!this.playing) { this.take = take; this.at = Math.min(this.at || 0, take.song.sections.reduce((a, s) => a + s.bars, 0) - 1); if (old?.song.id !== take.song.id) this.at = 0; this.onBar(take.song, 0); return; }
    const pos = this.position(), next = Math.ceil(pos + 0.05), t = this.ctx.currentTime + (next - pos) * this.bar(), same = old.song.id === take.song.id; this.take = take; if (!same) this.loop = null; this._run(same ? this.wrap(next) : 0, t); this.onBar(take.song, (t - this.ctx.currentTime) * 1000);
  }
  level(r, v) { this.open(); this.vol[r].gain.setTargetAtTime(v, this.ctx.currentTime, 0.02); }
}
