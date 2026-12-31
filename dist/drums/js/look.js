// How a song looks. The band leader picks two colours and a font. This file works out everything else, so text is always
// readable whatever was picked.
export const FONTS = {
  gothic: ["Pirata One", "dark, medieval, doom", 1], metal: ["Metal Mania", "thrash, aggressive, spiky", 0.86], horror: ["Creepster", "spooky, Halloween", 0.94], groovy: ["Shrikhand", "seventies, warm, confident", 0.84], bouncy: ["Chewy", "playful, cute, light", 0.96], retro: ["Righteous", "smooth eighties, synthwave", 0.86], electronic: ["Audiowide", "techno, futuristic", 0.72], jazz: ["Limelight", "art deco, smoky club", 0.84], western: ["Rye", "country, desert, blues", 0.76], arcade: ["Press Start 2P", "video games, chiptune", 0.46], punk: ["Permanent Marker", "scrawled, raw, garage", 0.78], elegant: ["Abril Fatface", "dramatic, romantic, classical", 0.84], epic: ["Cinzel Decorative", "cinematic, mythical, huge", 0.68], comic: ["Bangers", "energetic, superhero, ska", 1.02], stadium: ["Bebas Neue", "bold, hip hop, sport, anthem", 1.1], dreamy: ["Sacramento", "soft, floating, love song", 1.02], neon: ["Monoton", "disco, night city", 0.72], folk: ["Caveat Brush", "handmade, acoustic, campfire", 1.04], chunky: ["Modak", "fat, funky, bubblegum", 0.98], poster: ["Anton", "loud, simple, protest", 0.92],
};
export const hex = (c) => { const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(String(c ?? "").trim()); return m ? "#" + (m[1].length === 3 ? [...m[1]].map((x) => x + x).join("") : m[1]).toLowerCase() : null; };
export function readLook(l) { const page = hex(l?.page), accent = hex(l?.accent); return page && accent ? { page, accent, font: Object.hasOwn(FONTS, l.font) ? l.font : "poster" } : null; }
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255), lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const light = (c) => { const [r, g, b] = rgb(c).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const x = light(a), y = light(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
export const toHsl = (c) => { const [r, g, b] = rgb(c), hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, l = (hi + lo) / 2; return [d ? (hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 : 0, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l]; };
export const hsl = (h, s, l) => { const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return "#" + [0, 8, 4].map((n) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))).toString(16).padStart(2, "0")).join(""); };
// Moves a colour lighter or darker, keeping its hue, until it can be read on every background given.
function until(c, on, need) { const [h, s, l] = toHsl(c), dark = on.every((b) => light(b) < 0.18); for (let i = 0; i <= 50; i++) { const x = hsl(h, s, dark ? l + (1 - l) * (i / 50) : l * (1 - i / 50)); if (on.every((b) => contrast(x, b) >= need)) return x; } return dark ? "#ffffff" : "#000000"; }
export function makeLook(l) {
  let page = l.page; const [h, s] = toHsl(page), [ah, as] = toHsl(l.accent), sat = Math.min(s, 0.6);
  // Mid-tone pages leave no readable text colour, so nudge them.
  for (let i = 0; i < 40 && Math.max(contrast(page, "#ffffff"), contrast(page, "#000000")) < 6.2; i++) { const [a, b, c] = toHsl(page); page = hsl(a, b, c + (light(page) > 0.18 ? 0.012 : -0.012)); }
  const dark = contrast(page, "#ffffff") >= contrast(page, "#000000"), ink = until(dark ? hsl(h, 0.5, 0.95) : hsl(h, Math.min(1, s + 0.1), 0.1), [page], 6);
  const panel = dark ? hsl(h, Math.min(0.55, sat), light(page) < 0.012 ? 0.13 : 0.075) : hsl(h, Math.min(0.7, sat + 0.2), 0.975), raise = dark ? hsl(h, Math.min(0.45, sat), light(page) < 0.012 ? 0.2 : 0.15) : hsl(h, Math.min(0.6, sat), 0.91);
  const ink2 = until(dark ? hsl(h, 0.35, 0.93) : hsl(h, 0.45, 0.13), [panel, raise], 7), soft = until(dark ? hsl(h, 0.2, 0.72) : hsl(h, 0.2, 0.36), [panel, raise], 4.6), hot = until(l.accent, [panel, raise], 4.6);
  // The main button uses the accent where it stands out from the page, and the text colour where it doesn't.
  let btn = hsl(ah, as, toHsl(l.accent)[2]); if (contrast(btn, page) < 3.2) btn = contrast(hot, page) >= 3.2 ? hot : ink; const btnink = contrast(btn, "#ffffff") >= contrast(btn, "#0b0b0b") ? "#ffffff" : until(hsl(h, 0.4, 0.08), [btn], 4.6), f = FONTS[l.font] || FONTS.poster;
  if (contrast(btn, btnink) < 4.6) btn = until(btn, [btnink], 4.6);
  return { page, ink, panel, raise, ink2, soft, hot, rule: dark ? hsl(h, Math.min(0.4, sat), 0.27) : hsl(h, Math.min(0.5, sat), 0.8), btn, btnink, dark, face: f[0], size: f[2] };
}
// The six looks older songs used.
export const OLD = { inferno: { page: "#a30f16", accent: "#ff6a5c", font: "gothic" }, sunshine: { page: "#ffc928", accent: "#d63a12", font: "groovy" }, ocean: { page: "#0b5c7a", accent: "#6fe0d2", font: "retro" }, neon: { page: "#c2136b", accent: "#3ee6d6", font: "electronic" }, midnight: { page: "#4a1d33", accent: "#e6a56b", font: "jazz" }, candy: { page: "#ff9ac1", accent: "#1f54b8", font: "bouncy" } };
export const lookOf = (song) => makeLook(song.look || OLD[song.theme] || OLD.ocean);
