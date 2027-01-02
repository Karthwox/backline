// The tab is for practising, so every fret on it must be the note the band plays.
import test from "node:test"; import assert from "node:assert/strict";
import { hold, tuning, sounding, chordShape, grip } from "../shared/tab.js"; import { chord, KEYS, notesFor } from "../shared/score.js"; import { EXAMPLES } from "../shared/examples.js";
const TUNINGS = { standard: [40, 45, 50, 55, 59, 64], "drop D": [38, 45, 50, 55, 59, 64], "drop C": [36, 43, 48, 53, 57, 62], "drop B": [35, 42, 47, 52, 56, 61] }, pc = (x) => ((x % 12) + 12) % 12;
test("every note in the ready-made songs is on the tab at the right pitch", () => {
  for (const song of EXAMPLES) for (const role of ["bass", "guitar"]) { const part = song.parts[role], all = song.sections.map((_, i) => notesFor(song, part, i)), { open } = tuning(role, all.flat().map((n) => n.p), song.tuning); let hand = 2;
    song.sections.forEach((sec, i) => all[i].forEach((n) => { const strum = role === "guitar" && part.sections[i].style === "strum" && n.set?.length > 1, c = chord(sec.chords[Math.floor(n.s / 16) % sec.chords.length]), at = hold(n, open, hand, strum ? c.tones.map((t) => pc(c.root + t)) : null), heard = at.map((x) => open[x.string] + x.fret).sort((a, b) => a - b); if (at[0].fret) hand = at[0].fret;
      if (strum) { assert.equal(heard[0], n.p); assert.ok(heard.slice(1).every((p) => c.tones.some((t) => pc(c.root + t) === pc(p)))); } else assert.deepEqual(heard, n.set?.length > 1 ? [...n.set].sort((a, b) => a - b) : [sounding(n)], `${song.title}, ${role}`); })); }
});
test("every chord has a shape a hand can hold, in every tuning", () => {
  for (const open of Object.values(TUNINGS)) { for (const key of KEYS) for (const q of ["", "m", "7", "m7", "maj7", "sus4", "sus2", "dim", "m7b5", "add9"]) { const c = chord(key + q); if (!c) continue; let low = c.root; while (low < open[0]) low += 12; const at = chordShape(low, c.tones.map((t) => pc(c.root + t)), open), f = at.map((x) => x.fret).filter(Boolean); assert.ok(at.length >= 3 && Math.max(...f, 0) - Math.min(...f, 15) <= 3, key + q); }
    for (let p = open[0]; p < open[0] + 18; p++) assert.ok(grip([p, p + 7, p + 12], open), "power chord"); }
});
test("common chords come out the way a chord book has them", () => { const book = { C: "x32010", Am: "x02210", Em: "022000", D: "xx0232", E: "022100", A: "x02220" }; for (const [name, want] of Object.entries(book)) { const c = chord(name), open = TUNINGS.standard; let low = c.root; while (low < open[0]) low += 12; const at = chordShape(low, c.tones.map((t) => pc(c.root + t)), open); assert.equal([0, 1, 2, 3, 4, 5].map((s) => at.find((x) => x.string === s)?.fret ?? "x").join(""), want, name); } });
test("a power chord sits on neighbouring strings", () => { for (const open of Object.values(TUNINGS)) for (let p = open[0]; p < open[0] + 16; p++) { const at = grip([p, p + 7, p + 12], open); assert.equal(at[2].string - at[0].string, 2, `${p} in ${open}`); } });
