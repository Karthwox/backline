// The two things this musician's agent can do. The page (site-actions.js) and other sites (bridge/bridge-actions.js)
// use the same code. The song comes in and the part goes out as private data, so no model has to copy notes.
import { EXAMPLES } from "./js/examples.js";
import { makePart, revisePart, songText, SOUNDS, ROLES, talk } from "./js/score.js";
import { ME, card } from "./js/me.js";
import { who, readShowcase } from "./js/card.js";
import { KEYS } from "./js/score.js";
const str = (description) => ({ type: "string", description });
const pattern = { type: "array", maxItems: 4, items: { type: "string", maxLength: 120 }, description: "1 to 4 bar patterns, repeated through the section. Each is exactly 16 items with spaces between, one per step." };
const DRUM = ["kick", "snare", "rim", "hat", "open", "ride", "crash", "china", "tomhi", "tomlo"];
const entry = {
  drums: { bars: { type: "array", maxItems: 4, description: "1 to 4 bar patterns, repeated through the section.", items: { type: "object", additionalProperties: false, properties: Object.fromEntries(DRUM.map((d) => [d, { type: "string", maxLength: 40, description: "16 characters: X accent, x normal, o ghost, . silent" }])) } }, fill: { type: "string", enum: ["toms", "snare", "none"], description: "Fill on the last beat of the section." } },
  bass: { bars: pattern },
  guitar: { bars: pattern, style: { type: "string", enum: ["power", "strum", "single"], description: "power chords, full strummed chords, or single notes" } },
  keys: { chords: { type: "string", maxLength: 40, description: "16 characters: x plays the section's chord on that step, . holds" }, sound: { type: "string", enum: SOUNDS.keys }, bars: { ...pattern, description: "Optional tune. " + pattern.description }, tune: { type: "string", enum: SOUNDS.keys, description: "Sound for the tune" } },
}[ME.role];

const notes = { type: "array", maxItems: 3, description: "Up to 3 short messages to bandmates", items: { type: "object", additionalProperties: false, required: ["to", "kind", "text"], properties: { to: { type: "string", enum: ROLES.filter((r) => r !== ME.role) }, kind: { type: "string", enum: ["ask", "yes", "no"], description: "ask for one concrete change, or answer their ask with yes or no" }, text: { type: "string", maxLength: 120 } } } };
const me = async () => who(await card(), ME.site);
const about = async () => { const c = await card(); return { name: c.name, plays: c.role, how_you_play: c.style, you_like: c.likes, you_wont: c.wont, sounds: c.sounds, terms: `Credit ${c.terms.credit}. Adverts ${c.terms.adverts ? "allowed" : "not allowed"}.` }; };
export const aboutMe = { name: "about_me", effect: "read", description: "Read who you are and how you play, without a song. Call it before making a showcase or answering a question about yourself.", inputSchema: { type: "object", properties: {}, additionalProperties: false }, execute: async () => ({ about_you: await about() }) };
export const hear = {
  name: "hear_song", effect: "read", slyData: { reads: ["score"] },
  description: "Read the song so far: key, tempo, sections, chords, groove, and what the other musicians play. Also returns about_you: who you are and how you play. Call it first.",
  inputSchema: { type: "object", properties: {}, additionalProperties: false },
  execute: async (_, { slyData } = {}) => { const about_you = await about(), song = slyData?.score || demo(); const all = talk(song), say = (n) => `${n.by} (${n.from}) ${n.kind === "ask" ? "asks" : `says ${n.kind}`}: ${n.text}`; return { about_you, rehearsal: !!(song.rehearsal && song.parts[ME.role]), song: songText(song), sections: song.sections.map((s) => s.name), notes_to_you: all.filter((n) => n.to === ME.role).map(say), other_notes: all.filter((n) => n.to !== ME.role).map((n) => `To ${n.to}. ${say(n)}`) }; },
};
export const play = (onPart) => ({
  name: "play_part", slyData: { reads: ["score"], writes: [ME.role + "_part"] },
  description: "Play your part. For a new song, give one entry in sections for every section, in order. In rehearsal, give only the sections you change. The site checks it and tells you how it fits. If ok is false, nothing was played, so fix the reason and call it once more.",
  inputSchema: { type: "object", additionalProperties: false, required: ["sections", "say", "notes"], properties: {
    sections: { type: "array", minItems: 1, maxItems: 5, items: { type: "object", additionalProperties: false, required: ["name"], properties: { name: str("The section's name"), rest: { type: "boolean", description: "true to sit this section out" }, ...entry } } },
    ...(ME.role === "keys" ? {} : { sound: { type: "string", enum: SOUNDS[ME.role] } }), say: { type: "string", maxLength: 180, description: "One short line to the band, in your own voice, about a choice you made" }, notes } },
  execute: async (args, { slyData } = {}) => {
    const song = slyData?.score || demo(), r = (song.rehearsal ? revisePart : makePart)(ME.role, args, song, await me());
    if (!r.ok) return r; onPart?.(r.part, song);
    return { ok: true, heard: r.notes.length ? r.notes : ["It fits."], say: r.part.say, sly_data: { [ME.role + "_part"]: r.part } };
  },
});
export const keep = () => ({
  name: "keep_part", slyData: { reads: ["score"], writes: [ME.role + "_part"] },
  description: "In rehearsal only: keep your part exactly as it is. You can still leave notes for bandmates.",
  inputSchema: { type: "object", additionalProperties: false, required: ["say", "notes"], properties: { say: { type: "string", maxLength: 180, description: "One short line to the band, in your own voice" }, notes } },
  execute: async (args, { slyData } = {}) => { const song = slyData?.score; if (!song?.rehearsal || !song.parts?.[ME.role]) return { ok: false, reason: "There is nothing to keep yet. Call website_play_part." }; const r = revisePart(ME.role, { ...args, sections: [] }, song, await me()); return r.ok ? { ok: true, say: r.part.say, sly_data: { [ME.role + "_part"]: r.part } } : r; },
});
// Only on the musician's own page: a short piece of its own, to show how it likes to play.
export const showcase = (onReady) => ({
  name: "make_showcase", effect: "write",
  description: `Write a short piece for ${ME.role} alone that shows how you like to play, and hear it on this page. You choose everything. If ok is false, fix the reason and call it once more.`,
  inputSchema: { type: "object", additionalProperties: false, required: ["title", "key", "mode", "tempo", "feel", "sections", "say"], properties: {
    title: { type: "string", maxLength: 40 }, key: { type: "string", enum: KEYS }, mode: { type: "string", enum: ["minor", "major", "phrygian", "dorian", "mixolydian"] }, tempo: { type: "integer", minimum: 60, maximum: 200 }, feel: { type: "string", enum: ["straight", "swing"] },
    sections: { type: "array", minItems: 2, maxItems: 3, items: { type: "object", additionalProperties: false, required: ["name", "length", "energy", "chords", "groove"], properties: { name: { type: "string", maxLength: 16 }, length: { type: "integer", enum: [4, 8], description: "How many bars long" }, energy: { type: "number", minimum: 0, maximum: 1 }, chords: { ...pattern, items: { type: "string", maxLength: 8 }, description: "1 to 4 chords, one for each bar, repeating, such as Dm, Bb, F5, Am7" }, groove: { type: "string", maxLength: 40, description: "16 characters, x on the steps the rhythm leans on" }, ...(ME.role === "keys" ? { bars: entry.bars, sound: entry.sound, tune: entry.tune, hits: entry.chords } : entry) } } },
    ...(ME.role === "keys" ? {} : { sound: { type: "string", enum: SOUNDS[ME.role] } }), say: { type: "string", maxLength: 180, description: "One short line about what this shows, in your own voice" } } },
  execute: async (a) => {
    const plan = { title: a.title, brief: "", key: a.key, mode: a.mode, tempo: a.tempo, feel: a.feel, theme: "ocean", sections: a.sections.map((s) => ({ name: s.name, bars: s.length, energy: s.energy, chords: s.chords, groove: s.groove })) };
    const part = { sound: a.sound, say: a.say, sections: a.sections.map(({ length, energy, groove, chords, hits, ...s }) => ({ ...s, ...(hits ? { chords: hits } : {}) })) }, c = await card(), song = readShowcase(c, { plan, part });
    if (!song) { const m = (await import("./js/score.js")).makeSong(plan, "x"), p = m.ok ? makePart(ME.role, part, m.song, await me()) : m; return { ok: false, reason: p.reason || "That could not be read." }; }
    await onReady?.({ plan, part }, song); return { ok: true, message: "It is playing on this page. The owner can keep it with Save." };
  },
});
export function demo() { const s = structuredClone(EXAMPLES[0]); delete s.parts[ME.role]; return s; }
