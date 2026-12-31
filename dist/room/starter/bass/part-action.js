// The two things this musician's agent can do. The page (site-actions.js) and other sites (bridge/bridge-actions.js)
// use the same code. The song comes in and the part goes out as private data, so no model has to copy notes.
import { EXAMPLES } from "./js/examples.js";
import { makePart, revisePart, songText, SOUNDS, ROLES, KNOBS, talk, emptyYes, namedIn } from "./js/score.js";
import { str, entryOf, offKey, pieceSchema, readPiece } from "./js/writing.js"; import { mannerText } from "./js/manner.js";
import { ME, card } from "./js/me.js";
import { who } from "./js/card.js";
const entry = entryOf(ME.role);

const notes = { type: "array", maxItems: 3, description: "Up to 3 short messages to bandmates", items: { type: "object", additionalProperties: false, required: ["to", "kind", "text"], properties: { to: { type: "string", enum: ROLES.filter((r) => r !== ME.role) }, kind: { type: "string", enum: ["ask", "yes", "no"], description: "ask for one concrete change, or answer their ask with yes or no" }, text: { type: "string", maxLength: 120 } } } };
const me = async () => who(await card(), ME.site);
const about = async () => { const c = await card(); return { name: c.name, plays: c.role, how_you_play: c.style, you_like: c.likes, you_wont: c.wont, ...mannerText(c.role, c.manner), ...(c.habit ? { your_usual_technique: c.habit } : {}), sounds: c.sounds, terms: `Credit ${c.terms.credit}. Adverts ${c.terms.adverts ? "allowed" : "not allowed"}.` }; };
export const aboutMe = { name: "about_me", effect: "read", description: "Read who you are and how you play, without a song. Call it before making a showcase or answering a question about yourself.", inputSchema: { type: "object", properties: {}, additionalProperties: false }, execute: async () => ({ about_you: await about() }) };
export const hear = {
  name: "hear_song", effect: "read", slyData: { reads: ["score"] },
  description: "Read the song so far: key, tempo, sections, chords, groove, and what the other musicians play. Also returns about_you: who you are and how you play. Call it first.",
  inputSchema: { type: "object", properties: {}, additionalProperties: false },
  execute: async (_, { slyData } = {}) => { const about_you = await about(), song = slyData?.score || demo(); const all = talk(song), say = (n) => `${n.by} (${n.from}) ${n.kind === "ask" ? "asks" : `says ${n.kind}`}: ${n.text}`; return { about_you, rehearsal: !!(song.rehearsal && song.parts[ME.role]), song: songText(song), sections: song.sections.map((s) => s.name), notes_to_you: all.filter((n) => n.to === ME.role).map(say), other_notes: all.filter((n) => n.to !== ME.role).map((n) => `To ${n.to}. ${say(n)}`) }; },
};
// A musician who says yes in rehearsal is held to it. The part goes back once, marked, so a second try is taken as it is and nothing is
// lost if there is no second try. The band's page shows whether anything changed.
function held(song, part, slyData) {
  const empty = song.rehearsal && slyData?.[ME.role + "_part"]?.sentBack !== song.id ? emptyYes(ME.role, song, part) : []; if (!empty.length) return null;
  return { ok: false, reason: `You said yes to ${empty.map((n) => `${n.by} ("${n.text}")`).join(" and ")}, but ${namedIn(empty[0].text, song)[0] || "your part"} still has the same notes. Either change those notes with website_play_part, or answer no and say why, for example that your part already does it.`, sly_data: { [ME.role + "_part"]: { ...part, sentBack: song.id, astray: slyData?.[ME.role + "_part"]?.astray } } };
}
// A part that breaks what its owner set is sent back once. If the second try still does, the site takes those notes out.
async function astray(song, args, slyData) {
  const c = await card(), key = ME.role + "_part"; if (!c.manner || slyData?.[key]?.astray === song.id) return null; const r = (song.rehearsal ? revisePart : makePart)(ME.role, args, song, { ...who(c, ME.site), manner: null }); if (!r.ok) return null; const off = offKey(c, song, r.part); if (!off.length) return null;
  const kept = (song.rehearsal ? revisePart : makePart)(ME.role, args, song, await me()); return { ok: false, reason: `That isn't you, ${c.name}: ${off.slice(0, 3).join("; ")}. Write those sections again, your way, and call website_play_part once more.`, sly_data: { [key]: { ...kept.part, astray: song.id } } };
}
export const play = (onPart) => ({
  name: "play_part", slyData: { reads: ["score", ME.role + "_part"], writes: [ME.role + "_part"] },
  description: "Play your part. For a new song, give one entry in sections for every section, in order. In rehearsal, give only the sections you change. The site checks it and tells you how it fits. If ok is false, nothing was played, so fix the reason and call it once more.",
  inputSchema: { type: "object", additionalProperties: false, required: ["sections", "say", "notes"], properties: {
    signature: { type: "string", maxLength: 140, description: "Decide this first: one habit from how_you_play that makes this part yours and nobody else's. Then make it heard in every section you play." },
    sections: { type: "array", minItems: 1, maxItems: 5, items: { type: "object", additionalProperties: false, required: ["name"], properties: { name: str("The section's name"), rest: { type: "boolean", description: "true to sit this section out" }, ...entry } } },
    ...(ME.role === "keys" ? {} : { sound: { type: "string", enum: SOUNDS[ME.role] } }), say: { type: "string", maxLength: 180, description: "One short line to the band, in your own voice, about a choice you made" }, notes, tone: { type: "object", additionalProperties: false, description: "Optional. Lean your usual sound for this song, each from -2 to 2. drive is dirt", properties: Object.fromEntries(KNOBS.map((k) => [k, { type: "integer", minimum: -2, maximum: 2 }])) } } },
  execute: async (args, { slyData } = {}) => {
    const song = slyData?.score || demo(), r = (song.rehearsal ? revisePart : makePart)(ME.role, args, song, await me());
    if (!r.ok) return r; const off = await astray(song, args, slyData); if (off) return off; const no = held(song, r.part, slyData); if (no) return no; onPart?.(r.part, song);
    return { ok: true, heard: r.notes.length ? r.notes : ["It fits."], say: r.part.say, sly_data: { [ME.role + "_part"]: r.part } };
  },
});
export const keep = () => ({
  name: "keep_part", slyData: { reads: ["score", ME.role + "_part"], writes: [ME.role + "_part"] },
  description: "In rehearsal only: keep your part exactly as it is. You can still leave notes for bandmates.",
  inputSchema: { type: "object", additionalProperties: false, required: ["say", "notes"], properties: { say: { type: "string", maxLength: 180, description: "One short line to the band, in your own voice" }, notes } },
  execute: async (args, { slyData } = {}) => { const song = slyData?.score; if (!song?.rehearsal || !song.parts?.[ME.role]) return { ok: false, reason: "There is nothing to keep yet. Call website_play_part." }; const r = revisePart(ME.role, { ...args, sections: [] }, song, await me()); if (!r.ok) return r; const no = held(song, r.part, slyData); return no || { ok: true, say: r.part.say, sly_data: { [ME.role + "_part"]: r.part } }; },
});
// Only on the musician's own page: a short piece of its own, to show how it likes to play.
let tries = 0;
export const showcase = (onReady) => ({
  name: "make_showcase", effect: "write",
  description: `Write a short piece for ${ME.role} alone that shows how you like to play, and hear it on this page. You choose everything. If ok is false, fix the reason and call it once more.`,
  inputSchema: pieceSchema(ME.role),
  execute: async (a) => { const r = readPiece(await card(), a, tries++ % 2 === 0); if (!r.ok) return { ok: false, reason: r.reason }; tries = 0; await onReady?.(r.piece, r.song); return { ok: true, message: "It is playing on this page. The owner can keep it with Save." }; },
});
export function demo() { const s = structuredClone(EXAMPLES[0]); delete s.parts[ME.role]; return s; }
