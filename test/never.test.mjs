// Whatever an agent sends, nothing on its owner's "never" list may be heard, including in the joins between sections.
import test from "node:test"; import assert from "node:assert/strict";
import { makeSong, makePart, plainNotes, notesFor, readSong, LANES, INTO } from "../shared/score.js"; import { NEVER, strays } from "../shared/manner.js"; import { EXAMPLES } from "../shared/examples.js";
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = (l) => l[Math.floor(rnd() * l.length)];
const song = () => makeSong({ title: "T", key: pick(["E", "D", "F#"]), mode: pick(["minor", "major"]), tempo: pick([70, 120, 180]), feel: "straight", tuning: pick(["standard", "drop D", "drop B"]), sections: ["A", "B", "C"].map((name) => ({ name, bars: 4, energy: rnd(), chords: ["Em", "C"], groove: "x...x...x...x...", into: pick(INTO) })) }, "t").song;
const row = (marks, p) => Array.from({ length: 16 }, () => (rnd() < p ? pick(marks) : ".")).join(""), steps = (p) => Array.from({ length: 16 }, () => (rnd() < p ? pick(["1", "b3", "5", "8", "1m", "5m", "b7"]) : pick([".", ".", "-"]))).join(" ");
const write = { drums: () => ({ bars: [Object.fromEntries([...LANES].filter(() => rnd() < 0.4).map((l) => [l, row(["x", "X", "o"], 0.5)]))], fill: pick(["toms", "snare", "none"]) }), bass: () => ({ bars: [steps(0.6)] }), guitar: () => ({ bars: [steps(0.6)], style: pick(["single", "strum", "power"]) }), keys: () => ({ ...(rnd() < 0.6 ? { bars: [steps(0.4)] } : {}), ...(rnd() < 0.6 ? { chords: row(["x"], 0.3) } : {}) }) };
for (const role of Object.keys(NEVER)) for (const never of Object.keys(NEVER[role])) test(`${role}, never ${NEVER[role][never]}`, () => {
  let heard = 0; for (let i = 0; i < 400; i++) {
    const s = song(), m = { never: [never] }, r = makePart(role, { sections: s.sections.map((x) => ({ name: x.name, ...write[role]() })), sound: undefined, say: "", notes: [] }, s, { name: "N", manner: m }); if (!r.ok) continue; heard++; s.parts[role] = r.part;
    const { manner, ...raw } = r.part; for (const read of [plainNotes, notesFor]) assert.deepEqual(strays(role, m, s, raw, (k) => read(s, r.part, k)), [], `${read.name}: ${JSON.stringify(r.part.sections)} into ${s.sections.map((x) => x.into)}`);
  } assert.ok(heard > 50);
});
test("a song file with a made-up key can't freeze the page", () => { for (const k of ["constructor", "toString", "__proto__"]) { assert.equal(readSong({ ...structuredClone(EXAMPLES[0]), key: k }).ok, false); const odd = readSong({ ...structuredClone(EXAMPLES[0]), mode: k }).song; odd.sections.forEach((_, i) => notesFor(odd, odd.parts.bass, i)); } });
