// A musician's card: everything its owner can edit, in one public file (musician.json) on the musician's own site.
// The musician's agent plays by it, and a band reads it when it links the musician.
import { habitOf } from "./tab.js"; import { hex } from "./look.js"; import { mannerOf } from "./manner.js";
import { ROLES, SOUNDS, toneOf, makeSong, makePart } from "./score.js";
const text = (s, n) => String(s ?? "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
// Names go into addresses and page files, so new and changed ones keep to letters, digits and spaces.
export const okName = (n) => /^[A-Za-z][A-Za-z0-9 ]{1,18}$/.test(n), NAMES = "Use 2 to 19 letters, digits or spaces for the name, starting with a letter.";
export function cleanCard(c) {
  if (!c || !ROLES.includes(c.role) || !text(c.name, 24)) return null; const role = c.role;
  const card = { version: 1, name: text(c.name, 24), role, network: /^[a-z0-9_]{2,40}$/.test(c.network) ? c.network : "", line: text(c.line, 80), style: text(c.style, 600), likes: text(c.likes, 140), wont: text(c.wont, 140), sounds: text(c.sounds, 160), sound: SOUNDS[role].includes(c.sound) ? c.sound : SOUNDS[role][0], tone: toneOf(c.tone), ...(habitOf(role, c.habit) ? { habit: habitOf(role, c.habit) } : {}), terms: { credit: text(c.terms?.credit || c.name, 40), adverts: c.terms?.adverts !== false }, ...(mannerOf(role, c.manner) ? { manner: mannerOf(role, c.manner) } : {}), ...(hex(c.colour) ? { colour: hex(c.colour) } : {}), ...(c.public === true ? { public: true } : {}) };
  const s = c.showcase && readShowcase(card, c.showcase); if (s) card.showcase = { plan: c.showcase.plan, part: c.showcase.part }; return card.network ? card : null;
}
// A showcase is a short piece the musician wrote alone, to show how it likes to play.
export function readShowcase(card, x) { const m = makeSong(x?.plan, "showcase"); if (!m.ok) return null; const p = makePart(card.role, x.part, m.song, who(card)); if (!p.ok) return null; m.song.parts[card.role] = p.part; return m.song; }
export const who = (card, site = "") => ({ name: card.name, site, tone: card.tone, habit: card.habit, manner: card.manner, terms: card.terms, taste: { likes: card.likes, wont: card.wont } });
