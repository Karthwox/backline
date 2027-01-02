// Where to put your fingers: string and fret for a bass or guitar note, in the song's tuning.
const OPEN = { bass: { standard: [28, 33, 38, 43], "drop D": [26, 33, 38, 43], "drop C": [24, 31, 36, 41], "drop B": [23, 30, 35, 40] }, guitar: { standard: [40, 45, 50, 55, 59, 64], "drop D": [38, 45, 50, 55, 59, 64], "drop C": [36, 43, 48, 53, 57, 62], "drop B": [35, 42, 47, 52, 56, 61] } };
// Without a named tuning, use drop D only when the part goes below low E.
export function tuning(role, pitches, named) { const o = OPEN[role]; if (!o) return null; const low = Math.min(...pitches), t = named && o[named] ? named : low < o.standard[0] ? "drop D" : "standard"; return { open: o[t], name: `${t} tuning` }; }
// Prefers low frets, staying near the last hand position.
export function finger(p, open, hand = 2) { let best = null, cost = 1e9; open.forEach((o, string) => { const fret = p - o; if (fret < 0 || fret > 17) return; const k = Math.abs(fret - hand) * (fret === 0 ? 0.3 : 1) + fret * 0.4; if (k < cost) { cost = k; best = { string, fret }; } }); return best; }

// ---- Chords on the neck ----
const reach = (l) => { const f = l.map((x) => x.fret).filter(Boolean); return f.length ? Math.max(...f) - Math.min(...f) : 0; };
// Fingers needed: one finger can hold down the lowest fret on several strings, unless an open string rings between them.
const fingers = (l) => { const f = l.filter((x) => x.fret); if (!f.length) return 0; const low = Math.min(...f.map((x) => x.fret)), bar = f.filter((x) => x.fret === low), a = Math.min(...bar.map((x) => x.string)), z = Math.max(...bar.map((x) => x.string)); return f.length - bar.length + (l.some((x) => !x.fret && x.string > a && x.string < z) ? bar.length : 1); };
const memo = new Map(), once = (k, f) => { if (!memo.has(k)) memo.set(k, f()); return memo.get(k); };
// These exact notes, one on each string, close together.
export function grip(pitches, open, hand = 2) { return once(`g${pitches}/${open}/${hand}`, () => { let best = null, cost = 1e9; const go = (i, from, got) => { if (i === pitches.length) { if (reach(got) > 3 || fingers(got) > 4) return; const low = Math.min(...got.map((x) => x.fret)), k = reach(got) + (got.at(-1).string - got[0].string + 1 - got.length) * 30 + Math.abs(low - hand) * (low ? 1 : 0.3) * 0.6 + low * 0.5; if (k < cost) { cost = k; best = [...got]; } return; } for (let s = from; s < open.length; s++) { const fret = pitches[i] - open[s]; if (fret >= 0 && fret <= 15) go(i + 1, s + 1, [...got, { string: s, fret }]); } }; go(0, 0, []); return best; }); }
// A chord a hand can hold, over the low note the part asks for. pitches are the chord's notes as pitch classes, root first. As many strings
// as fit, and every note of the chord if it can: the fifth is left out first, then the root, which the bass player has.
export function chordShape(low, pcs, open) { return once(`c${low}/${pcs}/${open}`, () => {
  const has = new Set(pcs), fifth = (pcs[0] + 7) % 12, miss = (got) => pcs.reduce((a, x) => a + (got.some((g) => (open[g.string] + g.fret) % 12 === x) ? 0 : x === fifth ? 1 : x === pcs[0] ? 1.5 : pcs.length > 3 ? 4 : 9), 0); let best = null, cost = 1e9;
  open.forEach((o, s0) => { const f0 = low - o; if (f0 < 0 || f0 > 12 || s0 > 3) return; const go = (s, got) => { if (reach(got) > 3) return; if (s === open.length) { if (got.length < 3 || fingers(got) > 4) return; const top = got.at(-1).string, f = got.map((g) => g.fret).filter(Boolean), base = f.length ? Math.min(...f) : 0, k = miss(got) + (top - s0 + 1 - got.length) * 4 + (open.length - 1 - top) * 1.2 + fingers(got) * 0.5 + reach(got) * 0.5 + base * 0.7 + (f.length && Math.max(...f) > 5 ? (got.length - f.length) * 2 : 0); if (k < cost) { cost = k; best = got; } return; } for (let f = 0; f <= 15; f++) if (open[s] + f > low && has.has((open[s] + f) % 12)) go(s + 1, [...got, { string: s, fret: f }]); go(s + 1, got); }; go(s0 + 1, [{ string: s0, fret: f0 }]); });
  return best; }); }
// Where the hand goes for one note of a part: a single note, a power chord exactly as it sounds, or a strummed chord as a shape.
export function hold(n, open, hand, tones) {
  const p = sounding(n); if (n.set?.length > 1) { const exact = n.set[1] - n.set[0] === 7 && n.set[2] - n.set[0] === 12, all = exact ? grip(n.set, open, hand) : tones && chordShape(n.p, tones, open); if (all) return all; }
  const f = n.at && open[n.at.string] + n.at.fret === p ? n.at : finger(p, open, hand); return f ? [f] : [];
}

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
