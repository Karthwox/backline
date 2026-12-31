// Turns a song into a standard MIDI file, one track for each player, with the credits written inside.
import { notesFor, ROLES } from "./score.js";
const DRUM = { kick: 36, snare: 38, rim: 37, hat: 42, open: 46, ride: 51, crash: 49, china: 52, tomhi: 48, tomlo: 45 }, CH = { drums: 9, bass: 0, guitar: 1, keys: 2 }, SOUND = { bass: 33, guitar: 29, keys: 89 }, TPQ = 480, STEP = TPQ / 4;
const vlq = (n) => { const o = [n & 127]; while ((n >>= 7)) o.unshift((n & 127) | 128); return o; }, be = (n, w) => Array.from({ length: w }, (_, i) => (n >> (8 * (w - 1 - i))) & 255);
const words = (type, s) => { const b = [...new TextEncoder().encode(s)]; return [255, type, ...vlq(b.length), ...b]; };
const track = (events) => { let at = 0; const body = []; events.sort((a, b) => a.t - b.t || a.o - b.o).forEach((e) => { body.push(...vlq(e.t - at), ...e.d); at = e.t; }); body.push(0, 255, 47, 0); return [77, 84, 114, 107, ...be(body.length, 4), ...body]; };
export function toMidi(song, credits = "") {
  const tick = (s) => { const r = ((s % 4) + 4) % 4; return Math.round((Math.floor(s / 4) + (song.feel === "swing" ? [0, 1 / 3, 2 / 3, 5 / 6][r] : r / 4)) * TPQ); };
  const usec = Math.round(6e7 / song.tempo), head = [{ t: 0, o: 0, d: words(3, song.title) }, { t: 0, o: 1, d: [255, 81, 3, ...be(usec, 3)] }, { t: 0, o: 2, d: [255, 88, 4, 4, 2, 24, 8] }]; if (credits) head.push({ t: 0, o: 3, d: words(2, credits) });
  let start = 0; const starts = song.sections.map((s) => { const b = start; start += s.bars; head.push({ t: tick(b * 16), o: 4, d: words(6, s.name) }); return b; });
  const tracks = [track(head)];
  for (const r of ROLES) { const p = song.parts[r]; if (!p) continue; const c = CH[r], ev = [{ t: 0, o: 0, d: words(3, `${p.by} (${r})`) }]; if (r !== "drums") ev.push({ t: 0, o: 1, d: [0xc0 | c, SOUND[r]] });
    song.sections.forEach((_, i) => { for (const n of notesFor(song, p, i)) { if (n.d === "swell") continue; const s = n.s + starts[i] * 16, a = tick(s), z = Math.max(a + 30, tick(s + (n.m || r === "drums" ? 1 : n.l)) - 8), v = Math.max(1, Math.min(127, Math.round((n.v ?? 0.8) * 110))); for (const q of new Set(r === "drums" ? [DRUM[n.d]] : n.set || [n.p])) ev.push({ t: a, o: 3, d: [0x90 | c, q, v] }, { t: z, o: 2, d: [0x80 | c, q, 0] }); } }); tracks.push(track(ev)); }
  return new Uint8Array([77, 84, 104, 100, ...be(6, 4), ...be(1, 2), ...be(tracks.length, 2), ...be(TPQ, 2), ...tracks.flat()]);
}
