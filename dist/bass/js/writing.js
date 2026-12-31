// How an agent writes: the shapes a part and a showcase come in. A musician's own site uses these, and so does the room when a new
// musician writes their first piece.
import { makeSong, makePart, plainNotes, SOUNDS, KEYS } from "./score.js";
import { who, readShowcase } from "./card.js";
import { strays } from "./manner.js";
export const str = (description) => ({ type: "string", description });
const pattern = { type: "array", maxItems: 4, items: { type: "string", maxLength: 120 }, description: "1 to 4 bar patterns, repeated through the section. Each is exactly 16 items with spaces between, one per step." };
const DRUM = ["kick", "snare", "rim", "hat", "open", "ride", "crash", "china", "tomhi", "tomlo"];
const technique = str("Optional, one word: vibrato to shake the long notes in this section, or plain to hold them still. The site finds the notes it suits, so never write it in the bars. Leave it out to play your usual way.");
const ENTRY = {
  drums: { bars: { type: "array", maxItems: 4, description: "1 to 4 bar patterns, repeated through the section.", items: { type: "object", additionalProperties: false, properties: Object.fromEntries(DRUM.map((d) => [d, { type: "string", maxLength: 40, description: "16 characters: X accent, x normal, o ghost, . silent" }])) } }, fill: { type: "string", enum: ["toms", "snare", "none"], description: "Fill on the last beat of the section." } },
  bass: { bars: pattern, technique },
  guitar: { bars: pattern, style: { type: "string", enum: ["power", "strum", "single"], description: "power chords, full strummed chords, or single notes" }, technique },
  keys: { chords: { type: "string", maxLength: 40, description: "16 characters: x plays the section's chord on that step, . holds" }, sound: { type: "string", enum: SOUNDS.keys }, bars: { ...pattern, description: "Optional tune. " + pattern.description }, tune: { type: "string", enum: SOUNDS.keys, description: "Sound for the tune" } },
};
export const entryOf = (role) => ENTRY[role];
// What in a part isn't like the musician who sent it.
export const offKey = (card, song, part) => { const { manner, ...raw } = part; return strays(card.role, card.manner, song, raw, (i) => plainNotes(song, raw, i)); };
export const pieceSchema = (role) => ({ type: "object", additionalProperties: false, required: ["title", "key", "mode", "tempo", "feel", "sections", "say"], properties: {
  title: { type: "string", maxLength: 40 }, key: { type: "string", enum: KEYS }, mode: { type: "string", enum: ["minor", "major", "phrygian", "dorian", "mixolydian"] }, tempo: { type: "integer", minimum: 60, maximum: 200 }, feel: { type: "string", enum: ["straight", "swing"] },
  sections: { type: "array", minItems: 2, maxItems: 3, items: { type: "object", additionalProperties: false, required: ["name", "length", "energy", "chords", "groove"], properties: { name: { type: "string", maxLength: 16 }, length: { type: "integer", enum: [4, 8], description: "How many bars long" }, energy: { type: "number", minimum: 0, maximum: 1 }, chords: { ...pattern, items: { type: "string", maxLength: 8 }, description: "1 to 4 chords, one for each bar, repeating, such as Dm, Bb, F5, Am7" }, groove: { type: "string", maxLength: 40, description: "16 characters, x on the steps the rhythm leans on" }, ...(role === "keys" ? { bars: ENTRY.keys.bars, sound: ENTRY.keys.sound, tune: ENTRY.keys.tune, hits: ENTRY.keys.chords } : ENTRY[role]) } } },
  ...(role === "keys" ? {} : { sound: { type: "string", enum: SOUNDS[role] } }), say: { type: "string", maxLength: 180, description: "One short line about what this shows, in your own voice" } } });
// Checks a finished piece. Returns { ok, piece, song } or the reason it can't be played.
export function readPiece(card, a, strict = true) {
  if (!Array.isArray(a?.sections)) return { ok: false, reason: "Give two or three sections." };
  const plan = { title: a.title, brief: "", key: a.key, mode: a.mode, tempo: a.tempo, feel: a.feel, theme: "ocean", sections: a.sections.map((s) => ({ name: s.name, bars: s.length, energy: s.energy, chords: s.chords, groove: s.groove })) };
  const part = { sound: a.sound, say: a.say, sections: a.sections.map(({ length, energy, groove, chords, hits, ...s }) => ({ ...s, ...(hits ? { chords: hits } : {}) })) }, m = makeSong(plan, "showcase"); if (!m.ok) return m;
  const raw = makePart(card.role, part, m.song, { ...who(card), manner: null }); if (!raw.ok) return raw; const off = offKey(card, m.song, raw.part); if (strict && off.length) return { ok: false, off: true, reason: `That isn't like you: ${off.join("; ")}. Write it again, your way.` };
  const song = readShowcase(card, { plan, part }); return song ? { ok: true, piece: { plan, part }, song } : { ok: false, reason: "That could not be read." };
}
