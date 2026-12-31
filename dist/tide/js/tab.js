// Where to put your fingers: string and fret for a bass or guitar note. Uses drop D only when the part goes below low E.
const OPEN = { bass: [28, 33, 38, 43], guitar: [40, 45, 50, 55, 59, 64] };
export function tuning(role, pitches) { const o = OPEN[role]; if (!o) return null; const low = Math.min(...pitches), t = o.slice(); if (low < t[0]) t[0] -= 2; return t; }
export const tuningName = (role, t) => (t[0] < OPEN[role][0] ? "drop D tuning" : "standard tuning");
// Prefers low frets, staying near the last hand position.
export function finger(p, open, hand = 2) { let best = null, cost = 1e9; open.forEach((o, string) => { const fret = p - o; if (fret < 0 || fret > 17) return; const k = Math.abs(fret - hand) * (fret === 0 ? 0.3 : 1) + fret * 0.4; if (k < cost) { cost = k; best = { string, fret }; } }); return best; }
