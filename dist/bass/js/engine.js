// Sound engine. Each instrument is rendered section by section into audio ahead of time, so playback stays smooth on a phone.
import { lowest, notesFor, seconds } from "./score.js";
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

// How a person would play it: harder on the beat and with the drummer, softer in between, never the same twice. It changes the
// performance, not the notes. Returns, for each note, how hard it is played, which take of the string to use and how late it lands.
export function touch(song, part, notes, i) {
  const sec = song.sections[i], hard = ["heavy", "growl", "pick"].includes(part.sound), depth = (hard ? 0.75 : 1) * (sec.energy > 0.85 ? 0.8 : 1), slow = Math.min(1, Math.max(0, (118 - song.tempo) / 45)), swing = song.feel === "swing" ? 1 : 0;
  const kit = new Map(); if (song.parts.drums) for (const n of notesFor(song, song.parts.drums, i)) if (n.d === "kick" || n.d === "snare") kit.set(n.s, Math.max(kit.get(n.s) || 0, n.v));
  const beat = (s) => (s % 16 === 0 ? 1 : s % 8 === 0 ? 0.94 : s % 4 === 0 ? 0.9 : s % 2 === 0 ? 0.78 : 0.68), tops = {}, last = {}; for (const n of notes) { const b = Math.floor(n.s / 16); if (!n.m && n.p > (tops[b]?.p ?? -1)) tops[b] = n; }
  return notes.map((n, k) => {
    const before = notes[k - 1], rep = before && before.p === n.p && n.s - before.s <= 2, k1 = k * 7 + i * 131 + n.s; let a = beat(n.s);
    a += (kit.get(n.s) || 0) * 0.12; if (rep) a -= 0.1; if (tops[Math.floor(n.s / 16)] === n && n.s % 16) a += 0.12; if (!n.m && n.l >= 6) a += 0.05;
    a += 0.05 * Math.sin((Math.PI * (n.s % 64)) / 64) + 0.12 * (jit(k1, 11) - 0.5); a = 1 + (a - 0.95) * depth;
    const late = part.role === "bass" ? (hard ? 0.001 : 0.004 + 0.011 * slow + 0.004 * swing) : hard ? 0 : 0.002 + 0.005 * slow, loose = hard ? 0.003 : 0.004 + 0.007 * slow;
    let take = (k + Math.floor(n.s / 16) + (jit(k1, 5) > 0.7 ? 1 : 0)) % 3; if (last[n.p] === take) take = (take + 1) % 3; last[n.p] = take;
    return { v: Math.min(1.16, Math.max(0.42, a)), take, late: Math.max(0, late + loose * (jit(k1, 3) - 0.35)), cents: 5 * (jit(k1, 17) - 0.5), hold: hard || n.l >= 6 ? 1 : 0.9 + 0.1 * jit(k1, 23) };
  });
}
export const TAIL = 1.4;
// How loud a stem is below 160 Hz, in the middle and above 2.8 kHz. With that, turning a knob changes the tone and hardly the loudness.
function split(d) { const a = 1 - Math.exp((-2 * Math.PI * 160) / SR), h = 1 - Math.exp((-2 * Math.PI * 2800) / SR); let l = 0, m = 0, L = 0, M = 0, H = 0; for (let i = 0; i < d.length; i++) { const x = d[i]; l += a * (x - l); m += h * (x - m); L += l * l; M += (m - l) ** 2; H += (x - m) ** 2; } return [L, M, H]; }
// The ear hears low notes as quieter and high ones as louder than they measure.
const EAR = [0.45, 1, 1.9];
function even(bands, eq) { if (!bands || eq.every((g) => !g)) return 1; const now = bands.reduce((a, b, i) => a + b * EAR[i] * 10 ** ((i === 1 ? eq[i] * 0.75 : eq[i]) / 10), 0), was = bands.reduce((a, b, i) => a + b * EAR[i], 0); return Math.max(0.2, Math.min(3.2, (was / now) ** (now > was ? 0.38 : 0.45))); }
export async function renderStem(song, part, i) {
  const notes = notesFor(song, part, i), secs = seconds(song, song.sections[i].bars * 16); if (!notes.length) return null;
  const played = part.role === "bass" || part.role === "guitar" ? touch(song, part, notes, i) : null, key = JSON.stringify([song.tempo, song.feel, song.tuning, part.role, part.sound, part.tone?.drive ?? 5, secs, notes, played]); if (cache.has(key)) return cache.get(key);
  const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext, ctx = new Off(2, Math.ceil(SR * (secs + TAIL)), SR);
  const at = (s) => 0.004 + seconds(song, s), amt = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; }, chain = (...n) => { for (let k = 1; k < n.length; k++) n[k - 1].connect(n[k]); return n[n.length - 1]; };
  const fil = (type, f, gain, q) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; if (gain != null) n.gain.value = gain; if (q) n.Q.value = q; return n; };
  const shape = (fn) => { const w = ctx.createWaveShaper(), c = new Float32Array(4097); for (let k = 0; k < 4097; k++) c[k] = fn(k / 2048 - 1); w.curve = c; w.oversample = "2x"; return w; };
  const pan = (v) => { const p = ctx.createStereoPanner(); p.pan.value = v; return p; };
  const raw = (id, make) => { if (!cache.has(id)) cache.set(id, make()); const d = cache.get(id), b = ctx.createBuffer(1, d.length, SR); b.copyToChannel(d, 0); return b; }, bufs = {}, buf = (id, make) => (bufs[id] ||= raw(id, make));
  const osc = (type, f, t, d, to, det) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (det) o.detune.value = det; o.connect(to); o.start(t); o.stop(t + d); return o; };
  const env = (t, pk, dec, to) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pk, t + 0.001); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.001 + dec); g.connect(to); return g; };
  const out = amt(1), push = Number(part.tone?.drive ?? 5) - 5, dirt = 2 ** (push * (push < 0 ? 0.95 : 0.62)), thru = 2 ** (push * (push < 0 ? 0.55 : 0.34)); out.connect(ctx.destination);
  // Strings are only rendered for as long as this section needs them.
  const sus = played ? Math.min(4, Math.ceil(2 * Math.max(...notes.map((n) => at(n.s + n.l) - at(n.s))) + 0.2) / 2) : 4;
  // Played harder, a string is brighter as well as louder, and starts a hair sharp before it settles.
  const string = (b, t, dur, vel, to, fade, x, top = 0, move) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; if (move && s.detune) { const c = x.cents, on = t + move.after, o = ctx.createOscillator(), a = ctx.createGain(); s.detune.setValueAtTime(c, on); s.detune.linearRampToValueAtTime(c + move.shake * 0.7, on + move.grow); o.frequency.value = move.rate; a.gain.setValueAtTime(0, on); a.gain.linearRampToValueAtTime(move.shake, on + move.grow); o.connect(a).connect(s.detune); o.start(on); o.stop(Math.max(on, t + dur) + 0.02); }
    if (x && s.detune) { s.detune.setValueAtTime(x.cents + 9 * x.v * x.v, t); s.detune.setTargetAtTime(x.cents, t, 0.06); } g.gain.setValueAtTime(vel, t); g.gain.setValueAtTime(vel, Math.max(t + 0.01, t + dur - fade)); g.gain.linearRampToValueAtTime(0, Math.max(t + 0.012, t + dur)); if (top) chain(s, fil("lowpass", top * x.v ** 2.4, null, 0.5), g, to); else chain(s, g, to); s.start(t); s.stop(t + dur + 0.02); };

  // Vibrato starts a little after the note and grows. No two are the same speed, depth or start.
  const moveOf = (n, wide) => n.shake && { shake: wide * (0.75 + 0.5 * jit(n.s + i * 9, 29)), rate: 4.6 + 1.3 * jit(n.s + i * 9, 31), after: Math.min(0.42, (0.2 + 0.2 * jit(n.s + i * 9, 37)) * (at(n.s + n.l) - at(n.s))), grow: 0.22 + 0.25 * jit(n.s + i * 9, 41) };

  if (part.role === "drums") {
    const K = KIT[part.sound] || KIT.big, kit = amt(1), noise = buf("noise", () => { const r = rng(3); return Float32Array.from({ length: SR * 2 }, () => r() * 2 - 1); }), F = K.f, R = K.r; const hit_ = 2 ** (push * (push < 0 ? 0.5 : 0.62)); chain(kit, amt(hit_ ** 0.8), shape((x) => Math.tanh(1.4 * x) / 0.95), amt(hit_ ** (push < 0 ? -0.6 : -0.35)), fil("peaking", 165, -3, 1), fil("highshelf", 2600, 5), out);
    const hiss = (t, d, type, f, q, pk, off = 0) => { const s = ctx.createBufferSource(); s.buffer = noise; chain(s, fil(type, f, null, q), env(t, pk, d, kit)); s.start(t, off); s.stop(t + d + 0.02); };
    const cym = (k, t, v, p, rate = 1, run) => { const s = ctx.createBufferSource(), g = amt(v); s.buffer = buf(k, () => cymbal(...CYM[k])); s.playbackRate.value = rate; chain(s, g, pan(p), out); s.start(t); if (run) { g.gain.setValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(v * (k === "ride" ? 0.09 : 0.05), t + run); g.gain.linearRampToValueAtTime(0, t + run + 0.03); s.stop(t + run + 0.04); } };
    const sweep = (t, a, b, time, pk, dec) => osc("sine", a * F, t, dec * R + 0.05, env(t, pk, dec * R, kit)).frequency.exponentialRampToValueAtTime(b * F, t + time);
    const hit = {
      kick(t, v, s, n) { if (K.electro) { sweep(t, 120, 44, 0.06, v, 0.5); return; } sweep(t, K.soft ? 130 : 180, 56, 0.05, (K.soft ? 0.7 : 1.05) * v, 0.27); hiss(t, 0.012, "bandpass", 3600, 0.8, (K.soft ? 0.3 : 1.3) * v, n?.run ? 0.1 * (n.s % 7) : 0); },
      snare(t, v, s) { if (K.electro) { for (const x of [0, 0.011, 0.023]) hiss(t + x, 0.02, "bandpass", 1500, 0.9, 0.9 * v); hiss(t + 0.03, 0.15, "bandpass", 1600, 0.8, 0.9 * v); return; } sweep(t, 270, 188, 0.03, 0.5 * v, 0.13); hiss(t, (0.09 + 0.12 * v) * R, "bandpass", 1900, 0.4, 0.95 * v, (s % 7) * 0.1); hiss(t, 0.06 + 0.08 * v, "highpass", 5200, 0.6, 0.5 * v, (s % 5) * 0.2); },
      rim(t, v) { osc("triangle", 1650, t, 0.06, env(t, 0.5 * v, 0.035, kit)); osc("sine", 520, t, 0.06, env(t, 0.5 * v, 0.03, kit)); },
      tomhi(t, v) { sweep(t, 230, 138, 0.06, 0.85 * v, 0.3); hiss(t, 0.02, "bandpass", 2600, 0.7, 0.5 * v); }, tomlo(t, v) { sweep(t, 150, 82, 0.07, 0.95 * v, 0.4); hiss(t, 0.02, "bandpass", 2200, 0.7, 0.5 * v); },
      hat: (t, v, s) => cym("hat", t, 0.4 * v, 0.3, 1 + (s % 3) * 0.01), open: (t, v, s, n) => cym("open", t, 0.36 * v, 0.3, n.run ? 1 + (s % 3) * 0.012 : 1, n.run), ride: (t, v, s, n) => cym("ride", t, (K.soft ? 0.42 : 0.3) * v, -0.35, n.run ? 1 + (s % 3) * 0.008 : 1, n.run), crash: (t, v, s) => cym("crash", t, 0.5 * v, s % 16 < 8 ? -0.45 : 0.4, s % 16 < 8 ? 1 : 1.08), china: (t, v) => cym("china", t, 0.45 * v, 0.5),
      // A crash played backwards, so it rises into the next section.
      swell(t, v, s, n) { const b = buf("rev", () => Float32Array.from(cymbal(...CYM.crash)).reverse()), stop = at(n.s + n.l), W = Math.min(b.duration, stop - t), x = ctx.createBufferSource(), e = ctx.createGain(); x.buffer = b; e.gain.setValueAtTime(0.0001, stop - W); e.gain.exponentialRampToValueAtTime(0.42 * v, stop); chain(x, e, out); x.start(stop - W, b.duration - W); },
    };
    // In a fast run a drummer plays short strokes with accents, so cymbals don't ring over each other and pile up into a hiss. run is the time to the next stroke.
    const lay = song.feel === "swing" ? 0.006 : 0, hands = {}, voice = (d) => (d === "open" || d === "hat" ? "hat" : d), fast = 0.15; for (const n of notes) (hands[voice(n.d)] ||= []).push(n);
    for (const v of ["hat", "ride", "kick"]) (hands[v] || []).forEach((n, k, l) => { const gap = (a, b) => (a && b ? at(b.s) - at(a.s) : 9), before = gap(l[k - 1], n), after = gap(n, l[k + 1]), two = Math.min(gap(l[k - 2], l[k - 1]), gap(l[k + 1], l[k + 2])); if (Math.min(before, after) < fast && (Math.max(before, after) < fast || two < fast)) { n.run = Math.min(after, before === 9 ? after : Math.max(before, 0.05)); if (after > fast) n.run = 0; n.soft = n.s % 4 === 0 ? 1 : v === "kick" ? 0.92 : n.s % 2 === 0 ? 0.86 : 0.7; } });
    for (const n of notes) hit[n.d](at(n.s) + lay + 0.004 * jit(n.s, 3), n.v * (n.soft || 1) * (0.94 + 0.12 * jit(n.s, 5)), n.s, n);
  } else if (part.role === "bass") {
    const B = BASS[part.sound] || BASS.finger, bin = amt(1), blend = amt(1); chain(bin, fil("lowpass", 240), fil("peaking", 62, 7, 0.8), amt(1.5), blend); chain(bin, fil("highpass", 220), amt(7 * dirt), shape((x) => Math.tanh(3 * x + 0.2) - Math.tanh(0.2)), fil("lowpass", B.top), fil("peaking", 800, 3, 0.8), amt(B.drive * dirt ** (push < 0 ? 0.7 : 0.5)), blend);
    const c = ctx.createDynamicsCompressor(); c.threshold.value = part.sound === "growl" ? -20 : -17; c.ratio.value = part.sound === "growl" ? 3 : 2.2; c.attack.value = 0.012; chain(blend, c, out);
    const skin = buf("skin", () => { const r = rng(41); return Float32Array.from({ length: SR / 2 }, () => r() * 2 - 1); });
    for (const [k, o] of notes.entries()) { const x = played[k], n = { ...o, v: o.v * x.v }, t = at(n.s) + x.late, d = Math.min((at(n.s + n.l) - at(n.s)) * x.hold - 0.01, n.m ? 0.13 + 0.05 * x.v : 9); if (B.synth) { const g = ctx.createGain(), f = fil("lowpass", 1400, null, 4); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.4 * n.v, t + 0.005); g.gain.setValueAtTime(0.4 * n.v, t + Math.max(0.02, d - 0.03)); g.gain.linearRampToValueAtTime(0, t + Math.max(0.04, d)); f.frequency.setValueAtTime(1600, t); f.frequency.exponentialRampToValueAtTime(260, t + 0.25); chain(f, g, bin); osc("sawtooth", hz(n.p), t, d + 0.05, f, -6); osc("sawtooth", hz(n.p), t, d + 0.05, f, 6); } else { string(buf(`b${part.sound}${n.p}/${x.take}/${sus}`, () => pluck(hz(n.p), sus, { seed: n.p * 3 + x.take * 101, bright: B.bright * (1 + 0.18 * (x.take - 1)), damp: 0.3, ring: 5, pos: 0.2 + 0.035 * (x.take - 1) })), t, d, 0.8 * n.v, bin, 0.035, x, part.sound === "finger" ? 2600 : 5200, moveOf(n, 13)); const s = ctx.createBufferSource(); s.buffer = skin; chain(s, fil("bandpass", part.sound === "finger" ? 900 : 2400, null, 0.7), env(t, (part.sound === "finger" ? 0.05 : 0.085) * x.v * x.v, n.m ? 0.03 : 0.014, out)); s.start(t, (k % 9) * 0.05); s.stop(t + 0.06); } }
  } else if (part.role === "guitar") {
    const S = part.sound, clean = S === "clean", heavy = S === "heavy", thick = heavy && (song.tempo <= 90 || (song.tempo <= 125 && lowest(song, "guitar") < 38)), hands = [], thumps = [], scrape = clean ? null : buf("scrape", () => { const r = rng(43); return Float32Array.from({ length: SR / 4 }, () => r() * 2 - 1); });
    // Slow songs and low tunings get the thicker, darker amp. Fast ones get the sharper one.
    // The speaker cabinet: a low thump, a bite near 3 kHz, a steep drop above 5 kHz, and the small echo a second speaker adds. Left and right are different cabinets.
    const cab = (from, side) => {
      const sum = amt(1), L = side < 0; from.connect(sum); for (const [ms, g] of L ? [[0.16, 0.34], [0.83, -0.2], [2.1, 0.1]] : [[0.21, 0.3], [1.07, -0.22], [2.7, 0.1]]) { const e = ctx.createDelay(0.01); e.delayTime.value = ms / 1000; chain(from, e, amt(g), sum); }
      return chain(sum, fil("highpass", 72, null, 0.8), fil("peaking", L ? 112 : 124, thick ? 7 : 4.5, 1.2), fil("peaking", L ? 390 : 440, thick || !heavy ? -2 : -4, 0.9), fil("peaking", L ? 2700 : 3100, thick ? 3 : heavy ? 5 : 4, 1), fil("peaking", L ? 4100 : 4500, -4, 3), fil("lowpass", thick ? (L ? 4000 : 4400) : L ? 4900 : 5400, null, 0.9), fil("lowpass", thick ? (L ? 4800 : 5200) : L ? 5600 : 6000, null, 0.7));
    };
    const amps = [-1, 1].map((side) => { const input = amt(1), hand = amt(1);
      if (clean) return chain(input, fil("highpass", 110), fil("peaking", 420, -3, 0.9), fil("highshelf", 2500, 5), amt(dirt), shape((x) => Math.tanh(1.3 * x)), amt(dirt ** -0.6), hand, fil("peaking", side < 0 ? 2200 : 2550, 2.5, 1.2), fil("lowpass", 6500, null, 0.8), fil("lowpass", 7500, null, 0.6), amt(0.6), pan(side * 0.55), out), input;
      const thump = fil("peaking", side < 0 ? 105 : 118, 2, 1); hands.push(hand); thumps.push(thump);
      const drive = chain(input, fil("highpass", !heavy ? 95 : thick ? 105 : 125), fil("peaking", side < 0 ? 780 : 950, 6, 0.7), ...(push > 0 ? [fil("highshelf", 1400, push * 2.2)] : []), amt((heavy ? (side < 0 ? 7 : 5.5) + (thick ? 2 : 0) : 2.2) * dirt), shape((x) => Math.tanh(3.2 * x + 0.16) - Math.tanh(0.16)), fil("lowpass", 7500), fil("highpass", push > 0 ? 60 + push * 14 : 60), amt((heavy ? 1.6 : 0.9) * thru), shape((x) => Math.tanh(2.2 * x)), thump, hand);
      chain(cab(drive, side), amt(0.26), pan(side * 0.88), out); return input; });
    // Muted notes thump and ringing ones open up. Every pick stroke jumps out for a moment, then the amp settles behind it.
    if (!clean) for (const [q, n] of notes.entries()) { const w = played[q], t = at(n.s) + w.late, v = w.v ** 1.5; for (const g of hands) { g.gain.setTargetAtTime(v * (n.m ? 1.5 : 1.32), t, 0.002); g.gain.setTargetAtTime(v * (n.m ? 0.95 : 0.9), t + 0.022, 0.035); } for (const f of thumps) f.gain.setTargetAtTime(n.m ? 8 * w.v : 2, t, 0.006); }
    for (const [q, n] of notes.entries()) { const w = played[q], move = moveOf(n, n.set.length > 1 ? 11 : 24), d = (at(n.s + n.l) - at(n.s)) * w.hold - 0.012, m = n.m ? 1 : 0, up = n.s % 8 === 4 || n.s % 4 === 2, set = up ? [...n.set].reverse() : n.set; for (const side of [0, 1]) { const t = at(n.s) + 0.001 + w.late + (S === "clean" ? 0.009 : 0.007) * jit(n.s + i * 5, side + 1), v = (m ? 0.62 : S === "clean" ? 0.3 : 0.4) * n.v * w.v * (0.92 + 0.16 * jit(n.s, side + 7)); if (scrape) { const k = ctx.createBufferSource(); k.buffer = scrape; chain(k, fil("bandpass", 2600, null, 0.8), env(t, (heavy ? 0.1 : 0.16) * w.v ** 2, 0.012, amps[side])); k.start(t, 0.2 * jit(n.s, side + 21)); k.stop(t + 0.03); } set.forEach((p, k) => string(buf(`g${p}${side}${m}/${w.take}/${m || sus}`, () => pluck(hz(p) * (side ? 1.0012 : 0.9993), m ? 0.5 : sus, { seed: p * 7 + side * 31 + m + w.take * 211, bright: (m ? 0.24 : 0.42) * (1 + 0.14 * (w.take - 1)), damp: m ? 0.5 : 0.16, ring: m ? 0.28 : 7, pos: (side ? 0.13 : 0.17) + 0.025 * (w.take - 1) })), t + k * (S === "heavy" ? 0.002 : (up ? 0.005 : 0.008) * (1.35 - 0.45 * w.v)), m ? Math.min(d, 0.17) : d, v * [1, 0.8, 0.6, 0.55, 0.5, 0.45][k], amps[side], S === "clean" ? 0.03 : 0.012, w, S === "clean" ? 10500 : 7500, move)); } }
  } else {
    const low = fil("lowpass", push < 0 ? 6500 * (1 + push * 0.11) : 6500); if (dirt > 1.05) chain(low, amt(dirt ** 0.8 * 1.6), shape((x) => Math.tanh(x)), amt(0.7 / dirt ** 0.5), out); else low.connect(out);
    for (const n of notes) { const t = at(n.s) + 0.003 * jit(n.s, n.p), dur = Math.max(0.08, at(n.s + n.l) - at(n.s) - 0.01), f = hz(n.p), g = ctx.createGain(), x = n.v; chain(g, pan(n.tune ? 0 : (n.p % 5 - 2) * 0.12), low); const add = (list, d) => list.forEach(([ty, mu, v, c]) => { const q = amt(v); q.connect(g); osc(ty, f * mu, t, d, q, c); });
      const decay = (pk, a, d, list) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pk * x, t + a); g.gain.exponentialRampToValueAtTime(0.0002, t + d); add(list, d + 0.03); };
      if (n.k === "bell") decay(0.2, 0.003, 1.2, [["sine", 1, 1], ["sine", 2.01, 0.4], ["sine", 3.9, 0.22], ["triangle", 1, 0.3]]);
      else if (n.k === "piano") { const d = Math.min(1.8, dur + 0.5); decay(n.tune ? 0.34 : 0.2, 0.003, d, [["triangle", 1, 0.8], ["sine", 2.001, 0.4], ["sine", 3.004, 0.22], ["sine", 4.01, 0.14], ["sine", 5.02, 0.07]]); }
      else { const [pk, a, rel, list] = { pad: [0.085, 0.05, 0.3, [["sawtooth", 1, 0.6, -9], ["sawtooth", 1, 0.6, 8], ["triangle", 0.5, 0.4]]], organ: [0.09, 0.008, 0.05, [["sine", 0.5, 0.6], ["sine", 1, 1], ["sine", 2, 0.8], ["sine", 3, 0.5], ["sine", 4, 0.35], ["sine", 6, 0.2]]], lead: [0.17, 0.012, 0.12, [["sawtooth", 1, 0.5, -6], ["sawtooth", 1, 0.5, 6], ["square", 1, 0.3], ["sine", 2, 0.3]]] }[n.k] || [0.085, 0.05, 0.3, [["sawtooth", 1, 0.6]]]; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pk * x, t + a); if (n.to != null) g.gain.linearRampToValueAtTime(Math.max(0.0001, pk * n.to), Math.max(t + a + 0.01, t + dur - 0.02)); else g.gain.setValueAtTime(pk * x, Math.max(t + a, t + dur - 0.02)); g.gain.linearRampToValueAtTime(0.0001, Math.max(t + a, t + dur) + rel); add(list, Math.max(a, dur) + rel + 0.02); } }
  }
  const b = await new Promise((yes, fail) => { ctx.oncomplete = (e) => yes(e.renderedBuffer); const p = ctx.startRendering(); if (p?.catch) p.catch(fail); });
  let e = 0; for (let c = 0; c < 2; c++) for (const v of b.getChannelData(c)) e += v * v; b.rms = 10 * Math.log10(e / (2 * SR * secs) + 1e-12); b.bands = split(b.getChannelData(0)); cache.set(key, b); return b;
}

// Plays rendered songs. A new version of the song takes over on the next bar.
// ---- Sound on phones ----
// Phones only let a page make sound after a tap, and they can take it away again after a call or a locked screen. So the page has one
// sound output for everything, and every tap wakes it.
let out = null, hush = null;
const wake = () => { if (out && out.state !== "running" && out.state !== "closed") out.resume().catch(() => {}); };
const output = () => { if (!out || out.state === "closed") out = new (window.AudioContext || window.webkitAudioContext)(); return out; };
// An iPhone on silent mutes web pages, but not music or video. This says that a song is music. Older iPhones only believe it while a sound
// file plays, so they get a silent one.
const old = () => !navigator.audioSession && /iP(hone|ad|od)/.test(navigator.userAgent);
const loud = () => { try { if (navigator.audioSession && navigator.audioSession.type !== "playback") navigator.audioSession.type = "playback"; } catch {} };
function silence() { const n = 4000, b = new DataView(new ArrayBuffer(44 + n)), t = (at, x) => [...x].forEach((c, i) => b.setUint8(at + i, c.charCodeAt(0))); t(0, "RIFF"); b.setUint32(4, 36 + n, true); t(8, "WAVEfmt "); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 8000, true); b.setUint32(28, 8000, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true); t(36, "data"); b.setUint32(40, n, true); for (let i = 0; i < n; i++) b.setUint8(44 + i, 128); const a = new Audio(URL.createObjectURL(new Blob([b], { type: "audio/wav" }))); a.loop = true; a.setAttribute("playsinline", ""); return a; }
for (const on of ["touchend", "click", "keydown"]) addEventListener(on, () => { output(); wake(); if (old()) { hush ||= silence(); if (hush.paused) hush.play().catch(() => {}); } }, { capture: true, passive: true });
document.addEventListener("visibilitychange", () => { if (document.hidden) hush?.pause(); else wake(); });
export class Player {
  constructor(onBar = () => {}) { this.onBar = onBar; this.vol = {}; this.src = []; this.take = null; this.playing = false; }
  open() {
    if (this.ctx) return; const c = (this.ctx = output()), g = c.createDynamicsCompressor(), l = c.createDynamicsCompressor(), s = c.createWaveShaper(), k = new Float32Array(4097), pre = c.createGain(), post = c.createGain();
    for (let i = 0; i < 4097; i++) { const x = (i / 2048 - 1) * 2, a = Math.abs(x); k[i] = Math.sign(x) * (a < 0.8 ? a : 0.8 + 0.17 * Math.tanh((a - 0.8) / 0.17)); }
    s.curve = k; pre.gain.value = 0.95; post.gain.value = 0.38; g.threshold.value = -14; g.ratio.value = 2; g.attack.value = 0.02; g.release.value = 0.15; l.threshold.value = -4; l.ratio.value = 20; l.attack.value = 0.002; l.release.value = 0.08; pre.connect(g).connect(l).connect(post).connect(s).connect(c.destination);
    // Each musician has a small mixing desk: bass, mids, treble and a shared room. These move while the song plays.
    const ir = c.createBuffer(2, Math.floor(c.sampleRate * TAIL), c.sampleRate), rnd = rng(77); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let y = 0; for (let i = 0; i < d.length; i++) { y += 0.45 * (rnd() * 2 - 1 - y); d[i] = y * (1 - i / d.length) ** 4; } }
    const hp = c.createBiquadFilter(), room = c.createConvolver(); hp.type = "highpass"; hp.frequency.value = 180; room.buffer = ir; hp.connect(room).connect(pre); this.desk = {};
    for (const r of Object.keys(LEVEL)) { const v = (this.vol[r] = c.createGain()), f = (type, hz, q) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = hz; if (q) n.Q.value = q; return n; }, d = (this.desk[r] = { bass: f("lowshelf", r === "bass" ? 90 : 160), mids: f("peaking", r === "bass" ? 700 : 900, 0.7), treble: f("highshelf", 2800), room: c.createGain(), trim: c.createGain() }); v.connect(d.trim).connect(d.bass).connect(d.mids).connect(d.treble).connect(pre); d.treble.connect(d.room).connect(hp); d.room.gain.value = 0; }
  }
  static async prepare(song, progress = () => {}) {
    const stems = {}, jobs = []; for (const r of Object.keys(LEVEL)) if (song.parts[r]) { stems[r] = []; song.sections.forEach((_, i) => jobs.push([r, i])); }
    let done = 0; const next = async () => { while (jobs.length) { const [r, i] = jobs.shift(); stems[r][i] = await renderStem(song, song.parts[r], i); progress(++done); } }; await Promise.all([next(), next()]);
    const bands = {}; for (const r in stems) bands[r] = [...stems[r]].filter(Boolean).sort((a, b) => b.rms - a.rms)[0]?.bands; const gain = {}; for (const r in stems) { const top = Math.max(...stems[r].map((b) => b?.rms ?? -99)); gain[r] = 10 ** ((LEVEL[r] + (r === "keys" && !song.parts.guitar ? 3 : 0) - top) / 20); } return { song, stems, gain, bands };
  }
  get total() { return this.take ? this.take.song.sections.reduce((a, s) => a + s.bars, 0) : 0; }
  bar(song = this.take.song) { return 240 / song.tempo; }
  position() { if (!this.playing) return this.at || 0; const p = (this.ctx.currentTime - this.zero) / this.bar(); return this.wrap(Math.max(this.from || 0, p)); }
  // Counts bars round the song, or round one section when it is looped.
  wrap(c) { const l = this.loop; return l ? l.a + ((((c - l.a) % l.n) + l.n) % l.n) : c % this.total; }
  setLoop(i) { const s = this.take?.song.sections; this.loop = s && i != null && s[i] ? { a: s.slice(0, i).reduce((a, x) => a + x.bars, 0), n: s[i].bars } : null; if (this.loop) { this.at = this.loop.a; if (this.playing) this._run(this.at, this.ctx.currentTime + 0.05); } else if (this.playing) this._run(Math.floor(this.position()), this.ctx.currentTime + 0.05); }
  click(t, v, alone) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.frequency.value = v ? 1600 : 1100; g.gain.setValueAtTime(0.28, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05); o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + 0.06); if (!alone) this.src.push({ s: o, g }); }
  // Start the take at a bar, at audio time t.
  _run(bar, t) { this.zero = t - bar * this.bar(); this.queued = 0; this.from = 0; this._stop(t); this._fill(bar); }
  _stop(t) { for (const x of this.src) { try { x.g.gain.setValueAtTime(1, t); x.g.gain.linearRampToValueAtTime(0, t + 0.03); x.s.stop(t + 0.04); } catch {} } this.src = []; }
  _fill(from) {
    const { song, stems, gain } = this.take, bar = this.bar(); if (from != null) this.cursor = from; const now = this.ctx.currentTime;
    while (this.zero + this.cursor * bar < now + 1.5) { const pos = this.wrap(this.cursor); let start = 0, i = 0; while (pos >= start + song.sections[i].bars) start += song.sections[i++].bars; const off = (pos - start) * bar, when = this.zero + this.cursor * bar;
      for (const r in stems) { const b = stems[r][i]; if (!b) continue; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), lvl = this.ctx.createGain(); s.buffer = b; lvl.gain.value = gain[r]; s.connect(lvl).connect(g).connect(this.vol[r]); s.start(Math.max(when, now), off); this.src.push({ s, g }); s.onended = () => { this.src = this.src.filter((x) => x.s !== s); }; }
      this.cursor += song.sections[i].bars - (pos - start); }
  }
  play(bar = this.at || 0) { if (!this.take) return; this.onplay?.(); this.open(); loud(); this.ctx.resume(); this.playing = true; const b = this.wrap(bar), t = this.ctx.currentTime + 0.08, wait = this.countIn ? this.bar() : 0, silent = this.ticking; this._run(b, t + wait); if (wait) { this.from = b; for (let i = 0; i < 4 && !silent; i++) this.click(t + (i * wait) / 4, i === 0); } clearInterval(this.timer); this.timer = setInterval(() => this._fill(), 250); this.onBar(this.take.song, 0); }
  pause() { if (!this.playing) return; this.at = Math.floor(this.position()); this.playing = false; clearInterval(this.timer); this._stop(this.ctx.currentTime); }
  load(take) {
    const old = this.take; if (!this.playing) { this.take = take; this.at = Math.min(this.at || 0, take.song.sections.reduce((a, s) => a + s.bars, 0) - 1); if (old?.song.id !== take.song.id) this.at = 0; this.onBar(take.song, 0); return; }
    const pos = this.position(), next = Math.ceil(pos + 0.05), t = this.ctx.currentTime + (next - pos) * this.bar(), same = old.song.id === take.song.id; this.take = take; if (!same) this.loop = null; this._run(same ? this.wrap(next) : 0, t); this.onBar(take.song, (t - this.ctx.currentTime) * 1000);
  }
  // Sets one musician's knobs, 0 to 10 with 5 in the middle.
  tone(r, t = {}, sound) { this.open(); const d = this.desk[r], at = this.ctx.currentTime, k = (x) => Math.max(0, Math.min(10, Number(x ?? 5))) - 5, wet = { drums: KIT[sound]?.room ?? 0.2, bass: 0.03, guitar: sound === "clean" ? 0.22 : 0.07, keys: 0.3 }[r]; const eq = [k(t.bass) * 3, k(t.mids) * 2.7, k(t.treble) * 3]; d.bass.gain.setTargetAtTime(eq[0], at, 0.03); d.mids.gain.setTargetAtTime(eq[1], at, 0.03); d.treble.gain.setTargetAtTime(eq[2], at, 0.03); d.trim.gain.setTargetAtTime(even(this.take?.bands?.[r], eq), at, 0.03); d.room.gain.setTargetAtTime(wet * (k(t.room) + 5 <= 5 ? (k(t.room) + 5) / 5 : 1 + k(t.room) * 1.05) * (r === "bass" && k(t.room) <= 0 ? 0 : 1), at, 0.03); }
  // A click on every beat, louder on the first. It follows the song, and runs alone when the band is stopped.
  metronome(on, bpm) {
    this.bpm = bpm; if (on === this.ticking) return; this.ticking = on; clearInterval(this.beat); if (!on) return; this.open(); loud(); this.ctx.resume(); let last = -1, free = this.ctx.currentTime + 0.06;
    let was = this.playing; this.beat = setInterval(() => { const now = this.ctx.currentTime, d = this.playing && this.take ? this.bar() / 4 : 60 / this.bpm; if (was && !this.playing) free = last + d; was = this.playing; const t0 = this.playing ? this.zero : free; for (let k = Math.max(this.playing ? -Infinity : 0, Math.ceil((Math.max(now, last + d * 0.6) - t0) / d)); t0 + k * d < now + 0.2; k++) { const t = t0 + k * d; if (t < now - 0.01) continue; this.click(t, ((k % 4) + 4) % 4 === 0, true); last = t; if (!this.playing && k > 400) { free = t; break; } } }, 40);
  }
  level(r, v) { this.open(); this.vol[r].gain.setTargetAtTime(v, this.ctx.currentTime, 0.02); }
}
