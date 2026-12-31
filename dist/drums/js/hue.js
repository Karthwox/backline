// Every musician has a colour of their own. The band leader picks one from the description, or it's picked at random. Either way it
// stays readable on the dark pages and clear of the colours your other musicians already have.
import { hex, toHsl, hsl, contrast, makeLook } from "./look.js"; import { PLAYERS } from "./players.js";
const DARK = "#2b2150", GAP = 26, away = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); }, room = (h, taken) => Math.min(360, ...taken.map((t) => away(h, toHsl(t)[0])));
// Lifts a colour until it can be read on a dark page, and keeps it from washing out.
export function bright(c) { let [h, s, l] = toHsl(c); s = Math.max(s, 0.5); l = Math.min(Math.max(l, 0.5), 0.78); while (l < 0.86 && contrast(hsl(h, s, l), DARK) < 5.5) l += 0.01; return hsl(h, s, l); }
// Moves a colour just far enough round the wheel to not look like anyone else's.
export function apart(c, taken = []) {
  const [h, s, l] = toHsl(bright(c)); if (room(h, taken) >= GAP) return hsl(h, s, l); let best = h;
  for (let d = 1; d <= 180; d++) for (const x of [h + d, h - d + 360]) { if (room(x % 360, taken) >= GAP) return bright(hsl(x % 360, s, l)); if (room(x % 360, taken) > room(best, taken)) best = x % 360; } return bright(hsl(best, s, l));
}
export const fresh = (taken = []) => apart(hsl(Math.random() * 360, 0.72 + Math.random() * 0.28, 0.58 + Math.random() * 0.14), taken);
export const colourIn = (c) => (hex(c) ? hex(c) : null);
// A musician with no colour saved gets one from their name, so it's the same everywhere. Backline's own five keep theirs.
export function colourOf(card) { const own = Object.values(PLAYERS).find((p) => p.name === card.name && p.network === card.network); if (card.colour) return bright(card.colour); if (own) return own.colour[2]; let n = 7; for (const x of card.name + card.role) n = (n * 31 + x.charCodeAt(0)) >>> 0; return bright(hsl((n * 137.5) % 360, 0.85, 0.62)); }
// The colours of a musician's own page: their colour, on a dark page from the other side of the wheel. Null keeps the page as it was built.
export function pageOf(card) { if (!card.colour && Object.values(PLAYERS).some((p) => p.network === card.network)) return null; const accent = colourOf(card), [h] = toHsl(accent); return { ...makeLook({ page: hsl((h + 190) % 360, 0.42, 0.15), accent, font: "poster" }), raise: hsl((h + 190) % 360, 0.36, 0.23), panel: hsl((h + 190) % 360, 0.42, 0.1), hot: accent, btn: accent, btnink: "#120d1c" }; }
