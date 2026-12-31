// Where to put your fingers: string and fret for a bass or guitar note, in the song's tuning.
const OPEN = { bass: { standard: [28, 33, 38, 43], "drop D": [26, 33, 38, 43], "drop C": [24, 31, 36, 41], "drop B": [23, 30, 35, 40] }, guitar: { standard: [40, 45, 50, 55, 59, 64], "drop D": [38, 45, 50, 55, 59, 64], "drop C": [36, 43, 48, 53, 57, 62], "drop B": [35, 42, 47, 52, 56, 61] } };
// Without a named tuning, use drop D only when the part goes below low E.
export function tuning(role, pitches, named) { const o = OPEN[role]; if (!o) return null; const low = Math.min(...pitches), t = named && o[named] ? named : low < o.standard[0] ? "drop D" : "standard"; return { open: o[t], name: `${t} tuning` }; }
// Prefers low frets, staying near the last hand position.
export function finger(p, open, hand = 2) { let best = null, cost = 1e9; open.forEach((o, string) => { const fret = p - o; if (fret < 0 || fret > 17) return; const k = Math.abs(fret - hand) * (fret === 0 ? 0.3 : 1) + fret * 0.4; if (k < cost) { cost = k; best = { string, fret }; } }); return best; }

// ---- Vibrato ----
// A musician says vibrato or plain for a section. This puts it only where a real hand could: a fretted note, held long enough to hear it,
// once a bar at most. The notes stay as they were written.
export const technique = (x) => { const t = String(x ?? "").toLowerCase(); return /plain|none|straight/.test(t) ? "plain" : /vib|shak/.test(t) ? "vibrato" : ""; };
export const sounding = (n) => (n.set?.length === 1 ? n.set[0] : n.p);
// notes: sorted, one role, one section. long(n) gives a note's length in seconds. Shaken notes come back with shake: true.
export function shaken(role, named, strummed, notes, how, long) {
  if (how !== "vibrato" || strummed || !OPEN[role]) return notes; const open = OPEN[role][named] || OPEN[role]["drop D"], used = new Set(); let hand = 2;
  return notes.map((n) => { const f = finger(sounding(n), open, hand), bar = Math.floor(n.s / 16); if (f?.fret) hand = f.fret; if (!f?.fret || n.m || long(n) < 0.5 || used.has(bar)) return n; used.add(bar); return { ...n, shake: true, at: f }; });
}
export const habitOf = (role, said) => (OPEN[role] ? technique(said) || "vibrato" : "");
