import { readLook } from "./look.js";
// The shared language of the band. The room and every musician's site use this same file:
// it checks plans and parts, describes a song in words an agent can read, and turns parts into notes.
export const STEPS = 16;
import { shaken, technique } from "./tab.js"; import { mannerOf, obey, HIGH, tame } from "./manner.js";
export const ROLES = ["drums", "bass", "guitar", "keys"];
export const TUNINGS = { standard: [28, 40], "drop D": [26, 38], "drop C": [24, 36], "drop B": [23, 35] };
export const lowest = (song, role) => (TUNINGS[song?.tuning] || TUNINGS["drop D"])[role === "bass" ? 0 : 1];
export const THEMES = ["inferno", "sunshine", "ocean", "neon", "midnight", "candy"];
export const LANES = ["kick", "snare", "rim", "hat", "open", "ride", "crash", "china", "tomhi", "tomlo"];
export const SOUNDS = {
  drums: ["big", "tight", "soft", "electro"], bass: ["finger", "pick", "growl", "synth"],
  guitar: ["heavy", "crunch", "clean"], keys: ["pad", "organ", "piano", "bell", "lead"],
};
const PC = { C: 0, "C#": 1, Db: 1, D: 2, "D#": 3, Eb: 3, E: 4, F: 5, "F#": 6, Gb: 6, G: 7, "G#": 8, Ab: 8, A: 9, "A#": 10, Bb: 10, B: 11 };
export const KEYS = Object.keys(PC);
const QUAL = { "": [0, 4, 7], m: [0, 3, 7], 5: [0, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], m9: [0, 3, 10, 14], add9: [0, 4, 7, 14], sus2: [0, 2, 7], sus4: [0, 5, 7], dim: [0, 3, 6], m7b5: [0, 3, 6, 10], dim7: [0, 3, 6, 9], aug: [0, 4, 8], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 9: [0, 4, 10, 14], maj9: [0, 4, 11, 14], 11: [0, 5, 10, 14], 13: [0, 4, 10, 21], "7sus4": [0, 5, 7, 10], "7b9": [0, 4, 10, 13], "7#9": [0, 4, 10, 15], mmaj7: [0, 3, 7, 11] };
const DEG = { 1: 0, b2: 1, 2: 2, b3: 3, 3: 4, 4: 5, b5: 6, 5: 7, b6: 8, 6: 9, b7: 10, 7: 11, 8: 12 };
const VEL = { X: 1, x: 0.7, o: 0.32 };
const clamp = (x, a, b, d) => (Number.isFinite(+x) && x !== null && x !== "" ? Math.min(b, Math.max(a, +x)) : d);
const text = (s, n) => String(s ?? "").replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, n);
const no = (reason) => ({ ok: false, reason });

export function chord(name) {
  const m = /^([A-G](?:#|b)?)(.*)$/.exec(String(name).trim().replace(/♯/g, "#").replace(/♭/g, "b").split("/")[0]); if (!m || !(m[1] in PC)) return null;
  const q = m[2].replace(/[()\s]/g, "").replace(/^(M7|Δ7?)$/, "maj7").replace(/^M9$/, "maj9").replace(/^min|^-/, "m").replace(/^(ø7?|m7-5)$/, "m7b5").replace(/^°/, "dim").replace(/^\+$/, "aug").replace(/^maj$|^M$/, "").replace(/^sus$/, "sus4").replace(/^m[Mm]aj7$|^mM7$/, "mmaj7");
  return Object.hasOwn(QUAL, q) ? { root: PC[m[1]], q, tones: QUAL[q], name: m[1] + q } : null;
}
const grid = (s, ok, n = STEPS) => { const t = String(s ?? "").replace(/[|\s]/g, "").split("").map((c) => (ok.includes(c) ? c : ".")); while (t.length < n) t.push("."); return t.slice(0, n).join(""); };

// ---- The plan: what the band leader decides ----
// Who the leader picked for a song, and why.
const castOf = (l) => (Array.isArray(l) ? l : []).slice(0, 4).map((n) => ({ who: text(n?.who, 24), why: text(n?.why, 70) })).filter((n) => n.who && n.why);
// A volume knob from 0 to 10: silent, as the band mixed it at 5, and a good deal louder at 10.
export const loudness = (v = 5) => (v <= 5 ? (v / 5) ** 1.6 : 1 + ((v - 5) / 5) * 0.9);
export function makeSong(p, id) {
  if (!p || !Array.isArray(p.sections) || !p.sections.length) return no("Give at least one section.");
  if (typeof p.key !== "string" || !Object.hasOwn(PC, p.key)) return no("key must be a note name such as D or F#.");
  const names = new Set(), sections = [];
  for (const s of p.sections.slice(0, 5)) {
    const chords = (Array.isArray(s.chords) ? s.chords : []).slice(0, 4).map(chord);
    if (!chords.length || chords.includes(null)) return no(`Section "${text(s.name, 20)}" needs 1 to 4 chords such as Dm, Bb, F5, Am7 or Bm7b5.`);
    let name = text(s.name, 16) || "Part"; while (names.has(name)) name += "'"; names.add(name);
    let groove = grid(s.groove, "xX"); if (!/x/i.test(groove)) groove = "x...x...x...x...";
    sections.push({ name, bars: +s.bars === 8 ? 8 : 4, energy: clamp(s.energy, 0, 1, 0.6), chords: chords.map((c) => c.name), groove, ...(INTO.includes(s.into) ? { into: s.into } : {}) });
  }
  return { ok: true, song: { id, title: text(p.title, 40) || "Untitled", key: p.key, mode: text(p.mode, 12) || "minor", tempo: Math.round(clamp(p.tempo, 40, 200, 110)), ...(p.home >= 40 && p.home <= 200 ? { home: Math.round(p.home) } : {}), feel: p.feel === "swing" ? "swing" : "straight", theme: THEMES.includes(p.theme) ? p.theme : "ocean", brief: text(p.brief, 200), ...(Object.hasOwn(TUNINGS, p.tuning) ? { tuning: p.tuning } : {}), ...(readLook(p.look) ? { look: readLook(p.look) } : {}), nods: (Array.isArray(p.nods) ? p.nods : []).slice(0, 4).map((n) => ({ who: text(n?.who, 24), how: text(n?.how, 120) })).filter((n) => n.who && n.how), ...(castOf(p.cast).length ? { cast: castOf(p.cast) } : {}), sections, parts: {} } };
}

// ---- Parts: what a musician sends back ----
// Pitched parts use steps of the chord, so they always follow the harmony: 1 is the root, b3, 5, 8 the octave.
// "m" mutes a note, "." lets it ring, "-" stops it.
function pitchedBar(s) {
  const t = String(s ?? "").replace(/\|/g, " ").trim().split(/\s+/).slice(0, STEPS); let bad = 0;
  const out = t.map((x) => { if (x === "." || x === "-") return x; const m = /^(b?[1-8])(m?)$/.exec(x); if (m && m[1] in DEG) return x; bad++; return "."; });
  while (out.length < STEPS) out.push(".");
  return { bar: out.join(" "), bad, count: t.length };
}
// Five knobs, 0 to 10, with 5 in the middle. A musician may lean a little away from their usual tone for one song.
export const KNOBS = ["drive", "bass", "mids", "treble", "room"];
export function toneOf(base = {}, lean) { const n = (v, d = 5) => clamp(v, 0, 10, d), old = base.bright; return Object.fromEntries(KNOBS.map((k) => [k, n(n(base[k] ?? (k === "treble" ? old : null)) + (lean ? clamp(lean[k], -2, 2, 0) : 0))])); }
// How far a part's tone sits from its musician's usual one, never more than 2 either way.
export const leanOf = (base, tone) => { const b = toneOf(base); return Object.fromEntries(KNOBS.map((k) => [k, clamp((tone?.[k] ?? b[k]) - b[k], -2, 2, 0)])); };
// Short messages between musicians. They come from other sites, so they are cleaned and kept short.
export const bandNotes = (l, from) => (Array.isArray(l) ? l : []).filter((n) => n && ROLES.includes(n.to) && n.to !== from && text(n.text, 140)).slice(0, 3).map((n) => ({ to: n.to, kind: ["ask", "yes", "no"].includes(n.kind) ? n.kind : "ask", text: text(n.text, 140) }));
export const talk = (song) => ROLES.flatMap((r) => (song.parts[r]?.notes || []).map((n) => ({ from: r, by: song.parts[r].by, ...n, toName: song.parts[n.to]?.by || n.to })));
// In rehearsal a musician sends only the sections they change. The rest stay as they were.
export function revisePart(role, input, song, who = {}) {
  const old = song.parts?.[role]; if (!old || old.sections?.[0]?.abs) return makePart(role, input, song, who);
  const given = Array.isArray(input?.sections) ? input.sections : [], same = (a, b) => text(a, 16).toLowerCase() === b.toLowerCase(), lost = given.find((g) => !song.sections.some((s) => same(g?.name, s.name))); if (lost) return no(`There is no section called "${text(lost.name, 16)}". Sections: ${song.sections.map((s) => s.name).join(", ")}.`);
  return makePart(role, { ...input, tone: input.tone || leanOf(who.tone, old.tone), sound: input.sound || old.sound, sections: song.sections.map((s, i) => ({ ...(old.sections[i].technique ? { technique: old.sections[i].technique } : {}), ...(given.find((g) => same(g?.name, s.name)) || old.sections[i]), name: s.name })) }, song, who);
}
// What a listener would notice between two versions of a part: notes added, taken out, or played differently, section by section.
export function partDiff(before, after, role) {
  const a = before.parts[role], b = after.parts[role]; if (!a || !b) return [];
  const at = (n) => `${n.s}/${n.d ?? n.p}`, read = (song, part, i) => new Map(notesFor(song, part, i).filter((n) => n.d !== "swell").map((n) => [at(n), n])), how = (n) => `${n.l ?? ""}/${!!n.m}/${Math.round((n.v ?? 1) * 5)}/${n.shake ? "~" : ""}`;
  return after.sections.map((sec, i) => { const x = read(before, a, i), y = read(after, b, i); return { name: sec.name, index: i, steps: sec.bars * 16, added: [...y].filter(([k]) => !x.has(k)).map(([, n]) => n), gone: [...x].filter(([k]) => !y.has(k)).map(([, n]) => n), altered: [...y].filter(([k, n]) => x.has(k) && how(n) !== how(x.get(k))).map(([, n]) => n), was: [...x].map(([k, n]) => ({ ...n, changed: !y.has(k) || how(n) !== how(y.get(k)) })), now: [...y].map(([k, n]) => ({ ...n, changed: !x.has(k) || how(n) !== how(x.get(k)) })) }; }).filter((d) => d.added.length || d.gone.length || d.altered.length);
}
// The sections a request names, such as "Hum" in "In Hum, leave out the ride". Very short names only count in the same case.
export const namedIn = (t, song) => song.sections.map((s) => s.name).filter((n) => new RegExp(`(^|[^\\p{L}\\p{N}])${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, n.length < 3 ? "u" : "iu").test(t));
// In rehearsal, a yes has to show up in the notes. Returns the requests this part says yes to without changing what was asked about.
export function emptyYes(role, song, part) {
  const old = song.parts[role], mine = (old?.notes || []).filter((n) => n.kind === "yes").map((n) => n.to); if (!old) return [];
  const yes = (part.notes || []).filter((n) => n.kind === "yes" && !mine.includes(n.to)), hit = partDiff(song, { ...song, parts: { ...song.parts, [role]: part } }, role).map((d) => d.name), sound = old.sound !== part.sound || JSON.stringify(old.tone) !== JSON.stringify(part.tone);
  return talk(song).filter((n) => n.to === role && n.kind === "ask" && yes.some((y) => y.to === n.from)).filter((n) => { const at = namedIn(n.text, song); return !sound && !(at.length ? at.some((x) => hit.includes(x)) : hit.length); });
}
export const changed = (a, b) => (a && b ? b.sections.filter((s, i) => JSON.stringify(s) !== JSON.stringify(a.sections[i])).map((s) => s.name) : []);
export function makePart(role, input, song, who = {}) {
  if (!ROLES.includes(role)) return no("Unknown instrument.");
  if (!song?.sections) return no("There is no song to play on yet.");
  const given = Array.isArray(input?.sections) ? input.sections : [];
  if (!given.length) return no("Send one entry in sections for each section of the song.");
  const sections = []; const notes = [];
  for (let i = 0; i < song.sections.length; i++) {
    const target = song.sections[i], g = given.find((x) => text(x?.name, 16).toLowerCase() === target.name.toLowerCase()) || given[i];
    if (!g) return no(`Section "${target.name}" is missing. Send bars for it, or set rest to true if you sit out.`);
    if (g.rest) { sections.push({ name: target.name, rest: true }); continue; }
    if (role === "drums") {
      const bars = (Array.isArray(g.bars) ? g.bars : []).slice(0, 4).map((b) => { const o = {}; for (const l of LANES) { const v = b && b[l] ? grid(b[l], "xXo") : ""; if (/[xXo]/.test(v)) o[l] = v; } return o; }).filter((b) => Object.keys(b).length);
      if (!bars.length) return no(`Section "${target.name}" has no drum hits.`);
      sections.push({ name: target.name, bars, fill: ["toms", "snare", "none"].includes(g.fill) ? g.fill : "none" });
    } else {
      const raw = (Array.isArray(g.bars) ? g.bars : []).slice(0, 4).map(pitchedBar), bad = raw.reduce((a, b) => a + b.bad, 0);
      const long = raw.find((b) => b.count !== STEPS); if (long) notes.push(`A bar in "${target.name}" had ${long.count} steps instead of 16, so it was padded or cut.`);
      if (bad > 3) return no(`Section "${target.name}" has ${bad} steps that aren't notes. Use 1 to 8 with an optional b before and m after, "." or "-".`);
      const has = raw.some((b) => /\d/.test(b.bar)), sec = { name: target.name };
      if (has) sec.bars = raw.map((b) => b.bar);
      if (role === "keys") { const c = grid(g.chords, "xX"); if (/x/i.test(c)) sec.chords = c; sec.sound = SOUNDS.keys.includes(g.sound) ? g.sound : "pad"; sec.tune = SOUNDS.keys.includes(g.tune) ? g.tune : "lead"; if (!has && !sec.chords) return no(`Section "${target.name}" is empty. Give chords or bars, or set rest to true.`); }
      else if (!has) return no(`Section "${target.name}" has no notes.`);
      if (role === "guitar") sec.style = g.style === "single" || g.style === "strum" ? g.style : "power";
      if ((role === "bass" || role === "guitar") && technique(g.technique)) sec.technique = technique(g.technique);
      sections.push(sec);
    }
  }
  if (sections.every((s) => s.rest)) return no("You can't sit out the whole song."); const manner = mannerOf(role, who.manner);
  const part = { role, songId: song.id, by: text(who.name, 24) || "Unknown", site: text(who.site, 120), sound: SOUNDS[role].includes(input.sound) ? input.sound : SOUNDS[role][0], tone: toneOf(who.tone, input.tone), terms: who.terms || {}, taste: { likes: text(who.taste?.likes, 140), wont: text(who.taste?.wont, 140) }, ...(technique(who.habit) && (role === "bass" || role === "guitar") ? { habit: technique(who.habit) } : {}), say: text(input.say, 180), notes: bandNotes(input.notes, role), ...(manner ? { manner } : {}), sections: obey(role, manner, sections, song.tempo) };
  return { ok: true, part, notes: [...notes, ...listen(song, part)] };
}

// A part the visitor writes: real notes over two bars, repeated through the song. Drums use d, the others p.
export const RANGE = { bass: [23, 50], guitar: [35, 67], keys: [52, 79] };
export function visitorPart(role, list, song) {
  const seen = new Set(), on = (Array.isArray(list) ? list : []).filter((n) => n && Number.isInteger(n.s) && n.s >= 0 && n.s < 32 && (role === "drums" ? LANES.includes(n.d) : n.p >= RANGE[role][0] && n.p <= RANGE[role][1])).filter((n) => { const k = n.s + ":" + (role === "keys" ? n.p : role === "drums" ? n.d : ""); return seen.has(k) ? false : seen.add(k); }).map((n) => (role === "drums" ? { s: n.s, d: n.d } : { s: n.s, p: Math.round(n.p) })).sort((a, b) => a.s - b.s);
  if (!on.length) return no("Add at least one note."); const at = [...new Set(on.map((n) => n.s))], abs = role === "drums" ? on : on.map((n) => ({ ...n, l: Math.min(16, (at[at.indexOf(n.s) + 1] ?? 32) - n.s) }));
  return { ok: true, part: { role, songId: song.id, by: "You", site: "", sound: { bass: "finger", drums: "tight", guitar: "clean", keys: "piano" }[role], tone: toneOf(), taste: {}, terms: {}, say: "", notes: [], sections: song.sections.map((s) => ({ name: s.name, abs })) } };
}
// Everything that arrives from outside, a partner site or a shared link, goes through the same checks again.
export function readPart(p, song) {
  if (!p || p.songId !== song.id) return no("That part was written for another song.");
  if (Array.isArray(p.sections?.[0]?.abs)) return visitorPart(p.role, p.sections[0].abs, song);
  return makePart(p.role, { ...p, tone: null }, song, { name: p.by, site: p.site, tone: p.tone, terms: { credit: text(p.terms?.credit || p.by, 40), adverts: p.terms?.adverts !== false }, taste: p.taste, habit: p.habit, manner: p.manner });
}
export function readSong(raw) {
  const m = makeSong(raw, text(raw?.id, 40) || "shared"); if (!m.ok) return m;
  for (const r of ROLES) if (raw.parts?.[r]) { const p = readPart({ ...raw.parts[r], role: r, songId: m.song.id }, m.song); if (p.ok) m.song.parts[r] = p.part; }
  // Tone changes the visitor made to this song.
  if (raw?.desk) { const d = {}; for (const r of ROLES) { const k = Object.fromEntries(KNOBS.filter((x) => Number.isFinite(raw.desk[r]?.[x])).map((x) => [x, clamp(raw.desk[r][x], 0, 10, 5)])); if (Object.keys(k).length) d[r] = k; } if (Object.keys(d).length) m.song.desk = d; }
  if (raw?.volume) { const v = Object.fromEntries(ROLES.filter((r) => Number.isFinite(raw.volume[r]) && raw.volume[r] !== 5).map((r) => [r, clamp(raw.volume[r], 0, 10, 5)])); if (Object.keys(v).length) m.song.volume = v; }
  return m;
}

// ---- Notes for one section ----
const rootAbove = (pc, low) => low + ((pc - low) % 12 + 12) % 12;
function interval(tok, c) { let d = DEG[tok]; if (tok === "3" && c.tones.includes(3)) d = 3; if (tok === "7" && c.tones.includes(10)) d = 10; if (tok === "5" && c.tones.includes(6)) d = 6; if (tok === "b3" && c.tones.includes(4)) d = 4; if (tok === "b7" && c.tones.includes(11)) d = 11; return d; }
function line(bars, sec, low, map) {
  const ev = [];
  for (let b = 0; b < sec.bars; b++) { const c = chord(sec.chords[b % sec.chords.length]), t = bars[b % bars.length].split(" "); t.forEach((x, i) => { if (x === ".") return; const s = b * STEPS + i; if (x === "-") return ev.push({ s, stop: true }); const m = x.endsWith("m"), tok = m ? x.slice(0, -1) : x; ev.push({ s, m, c, p: rootAbove(c.root, low) + interval(tok, c) }); }); }
  const end = sec.bars * STEPS; return ev.map((n, i) => ({ ...n, l: Math.min(32, (i + 1 < ev.length ? ev[i + 1].s : end) - n.s) })).filter((n) => !n.stop).map(map);
}
export function voicing(c, centre, prev) {
  const pcs = [...new Set(c.tones.map((t) => (c.root + t) % 12))]; let best = null, cost = 1e9;
  for (let inv = 0; inv < pcs.length; inv++) for (const base of [centre - 12, centre - 6, centre]) { let p = base; const v = []; for (let i = 0; i < pcs.length; i++) { while (p % 12 !== pcs[(i + inv) % pcs.length]) p++; v.push(p++); } let k = Math.abs(v.reduce((a, b) => a + b, 0) / v.length - centre) * 0.6; if (prev) k += v.reduce((a, x) => a + Math.min(...prev.map((y) => Math.abs(x - y))), 0); if (k < cost) { cost = k; best = v; } }
  return best;
}
// What the musician wrote, with nothing added.
export const plainNotes = (song, part, i) => tame(part?.role, part?.manner, song.tempo, written(song, part, i));
function written(song, part, i) {
  const sec = song.sections[i], p = part?.sections[i]; if (!sec || !p || p.rest) return [];
  const g = 0.72 + 0.28 * sec.energy;
  if (p.abs) { const out = []; for (let b = 0; b < sec.bars; b += 2) for (const n of p.abs) out.push({ ...n, s: n.s + b * STEPS, v: g * (n.d === "hat" || n.d === "ride" ? 0.7 : 1), ...(part.role === "guitar" ? { set: [n.p] } : part.role === "keys" ? { k: "piano", tune: true } : {}) }); return out.filter((n) => n.s < sec.bars * STEPS); }
  if (part.role === "drums") {
    const out = [];
    for (let b = 0; b < sec.bars; b++) {
      const bar = p.bars[b % p.bars.length], last = b === sec.bars - 1 && p.fill !== "none";
      for (const [d, t] of Object.entries(bar)) for (let s = 0; s < STEPS; s++) if (VEL[t[s]] && !(last && s >= 12)) out.push({ s: b * STEPS + s, d, v: VEL[t[s]] * g });
      if (last) for (const [s, d, v] of p.fill === "snare" ? [[12, "snare", 0.6], [13, "snare", 0.7], [14, "snare", 0.85], [15, "snare", 1], [12, "kick", 0.8]] : [[12, "tomhi", 0.9], [13, "tomhi", 0.7], [14, "tomlo", 0.95], [15, "tomlo", 1], [12, "kick", 0.8]]) out.push({ s: b * STEPS + s, d, v: v * g });
    }
    return out;
  }
  if (part.role === "bass") return line(p.bars, sec, lowest(song, "bass"), (n) => ({ s: n.s, l: n.l, p: n.p > HIGH && part.manner?.never?.includes("high") ? n.p - 12 : n.p, m: n.m, v: g }));
  if (part.role === "guitar") return line(p.bars, sec, lowest(song, "guitar"), (n) => ({ s: n.s, l: n.l, p: n.p, m: n.m, v: g, set: p.style === "single" ? [n.p + 12] : p.style === "strum" ? voicing({ ...n.c, tones: n.c.tones.length > 2 ? n.c.tones : [0, 7] }, 55).concat(n.p) : [n.p, n.p + 7, n.p + 12] }));
  const out = []; let prev = null;
  // Start from the shape the last section ended on, so the hands don't jump.
  for (let k = 0; k < i; k++) if (part.sections[k]?.chords) for (let b = 0; b < song.sections[k].bars; b++) prev = voicing(chord(song.sections[k].chords[b % song.sections[k].chords.length]), 60, prev);
  if (p.chords) { const hits = []; for (let b = 0; b < sec.bars; b++) for (let s = 0; s < STEPS; s++) if (/x/i.test(p.chords[s])) hits.push({ s: b * STEPS + s, b, v: p.chords[s] === "X" ? 1 : 0.8 }); hits.forEach((h, k) => { const v = voicing(chord(sec.chords[h.b % sec.chords.length]), 60, prev); prev = v; const l = Math.min(16, (hits[k + 1]?.s ?? sec.bars * STEPS) - h.s); v.forEach((q) => out.push({ s: h.s, l, p: q, k: p.sound, v: h.v * g })); }); }
  if (p.bars) out.push(...line(p.bars, sec, 57, (n) => ({ s: n.s, l: n.m ? 1 : Math.min(n.l, 12), p: n.p, k: p.tune, v: g, tune: true })));
  return out;
}

// ---- Joins: the last bar of a section leads into the next one ----
export const INTO = ["build", "fill", "fall", "stop", "none"];
const near = (i, n) => ((i % n) + n) % n;
// The leader can choose. Otherwise it follows the energy: build up to a bigger section, fall away into a smaller one.
export function joinAt(song, i) {
  const a = song.sections[i], b = song.sections[near(i + 1, song.sections.length)]; if (song.once && i === song.sections.length - 1) return "none"; if (a.into) return a.into;
  const d = b.energy - a.energy; return d > 0.1 ? "build" : d < -0.1 ? "fall" : "fill";
}
const MODES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], mixolydian: [0, 2, 4, 5, 7, 9, 10] };
function walk(song, to, n, up) { const set = new Set((Object.hasOwn(MODES, song.mode) ? MODES[song.mode] : MODES.minor).map((x) => (x + PC[song.key]) % 12)), out = []; let p = to; while (out.length < n) { p += up ? -1 : 1; if (set.has(near(p, 12))) out.unshift(p); } return out; }
// A drummer who never plays fills or toms doesn't get them from the joins between sections either.
const r0 = (part) => part?.role === "drums" && !!part.manner?.never?.some((x) => x === "fills" || x === "toms");
export const notesFor = (song, part, i) => tame(part?.role, part?.manner, song.tempo, joined(song, part, i));
function joined(song, part, i) {
  let out = plainNotes(song, part, i); const N = song.sections.length, sec = song.sections[i], p = part?.sections[i]; if (!sec || !p || p.abs) return out;
  const shy = r0(part), j = shy && ["build", "fill"].includes(joinAt(song, i)) ? "none" : joinAt(song, i), came = song.once && i === 0 ? "none" : joinAt(song, near(i - 1, N)), end = sec.bars * STEPS, k = near(i + 1, N), later = part.sections[k], nextOn = later && !later.rest, g = 0.72 + 0.28 * sec.energy, r = part.role;
  const cut = (from) => { out = out.filter((n) => n.s < from).map((n) => (n.l && n.s + n.l > from ? { ...n, l: from - n.s } : n)); };
  if (j === "build" || j === "fall") { const to = j === "build" ? 1.15 : 0.72; out = out.map((n) => (n.s < end - 16 ? n : { ...n, v: Math.min(1.1, n.v * (1 + (to - 1) * ((n.s - end + 16) / 16))) })); }
  if (r === "drums") {
    const soft = part.sound === "soft", own = !p.rest && p.fill !== "none", add = (l) => l.forEach(([s, d, v]) => out.push({ s: end + s, d, v: v * g * (soft ? 0.6 : 1) }));
    if (p.rest) { if (nextOn && (j === "build" || j === "fill" || j === "stop")) add([[-4, "snare", 0.45], [-3, "snare", 0.55], [-2, "tomhi", 0.75], [-1, "tomlo", 0.9]]); }
    else if (j === "build") { const last = own ? out.filter((n) => n.s >= end - 4) : []; out = out.filter((n) => n.s < end - 8); out.push(...last); add([[-8, "kick", 0.8], [-8, "snare", 0.45], [-6, "snare", 0.6]]); if (!own) add([[-4, "kick", 0.9], [-4, "tomhi", 0.75], [-3, "tomhi", 0.8], [-2, "tomlo", 0.9], [-1, "tomlo", 1]]); }
    else if (j === "fill" && !own) { out = out.filter((n) => n.s < end - 3); add([[-3, "snare", 0.4], [-2, "snare", 0.65], [-1, "tomlo", 0.8]]); }
    else if (j === "fall") { out = out.filter((n) => n.s < end - 4 || own); if (!own) add([[-4, soft ? "ride" : "open", 0.6]]); }
    else if (j === "stop") { out = out.filter((n) => n.s < end - 6); add([[-6, "crash", 0.7], [-6, "kick", 1], [-2, "snare", 0.6], [-1, "snare", 0.9]]); }
    if (j === "build" || (j === "stop" && nextOn)) out.push({ s: end - 12, l: 12, d: "swell", v: soft ? 0.5 : 0.9 });
    if (came !== "none" && !(p.rest && came !== "fall")) { out = out.filter((n) => !(n.s === 0 && n.d === "crash")); if (!part.manner?.never?.includes("crashes")) out.push({ s: 0, d: "crash", v: ({ build: 1, stop: 1, fill: 0.65, fall: p.rest ? 1 : 0.5 }[came]) * (soft ? 0.55 : 1) }); }
  } else if (out.length && r === "bass") {
    const first = nextOn ? plainNotes(song, part, k)[0] : null, to = first?.p ?? rootAbove(chord(song.sections[k].chords[0]).root, lowest(song, "bass")), here = out.filter((n) => n.s < end - 6).at(-1)?.p ?? to, up = here <= to && to > 31;
    const line2 = (from, n, step) => { cut(from); walk(song, to, n, up).forEach((q, x) => out.push({ s: from + x * step, l: step, p: q, m: false, v: g * (j === "fall" ? 0.75 : 0.9 + 0.08 * x) })); };
    if (nextOn) { if (j === "build") line2(end - 6, 3, 2); else if (j === "fill") line2(end - 4, 2, 2); else if (j === "fall") { const h = out.filter((n) => n.s <= end - 8 && !n.m).at(-1); cut(end - 8); if (h) out.push({ s: end - 8, l: 4, p: h.p, m: false, v: g * 0.85 }); line2(end - 4, 1, 4); } }
    if (j === "stop") cut(end - 6);
  } else if (out.length && r === "guitar") {
    const lastOne = out.filter((n) => n.s < end - 4 && !n.m).at(-1) || out.at(-1), hit = (s, l, m, v) => out.push({ ...lastOne, s: end + s, l, m, v: g * v });
    if (j === "build") { if (part.sound === "clean") { cut(end - 4); hit(-4, 2, false, 0.85); hit(-2, 2, false, 1.05); } else { cut(end - 4); hit(-4, 1, true, 0.8); hit(-3, 1, true, 0.9); hit(-2, 1, true, 1); hit(-1, 1, true, 1.1); } }
    else if (j === "fall") { cut(end - 8); hit(-8, nextOn ? 8 : 14, false, 0.85); }
    else if (j === "stop") cut(end - 6);
  } else if (r === "keys") {
    const held = (n) => !n.tune && n.s + n.l >= end;
    if (j === "stop") cut(end - 6);
    else if (out.length) out = out.map((n) => (held(n) ? { ...n, l: n.l + (nextOn ? 2 : 6), to: j === "build" ? n.v * 1.5 : j === "fall" ? n.v * 0.55 : n.v } : n));
    // Keys that come in next fade up under the last bar.
    else if (nextOn && j === "build") voicing(chord(sec.chords[(sec.bars - 1) % sec.chords.length]), 60).forEach((q) => out.push({ s: end - 16, l: 18, p: q, k: "pad", v: 0.08, to: g }));
  }
  out.sort((a, b) => a.s - b.s); return (r === "bass" || r === "guitar") && part.sound !== "synth" ? shaken(r, song.tuning, r === "guitar" && p.style === "strum", out, p.technique || part.habit, (n) => seconds(song, n.s + n.l) - seconds(song, n.s)) : out;
}

// ---- Listening: plain code hears how a part fits, and says so ----
const pct = (a, b) => (b ? Math.round((100 * a) / b) : 100);
export function measure(song, i) {
  const at = (r) => plainNotes(song, song.parts[r], i), kick = at("drums").filter((n) => n.d === "kick"), bass = at("bass"), gtr = at("guitar"), tune = at("keys").filter((n) => n.tune);
  const g = song.sections[i].groove, on = new Set(bass.map((n) => n.s)), kon = new Set(kick.map((n) => n.s)), out = {};
  if (kick.length && bass.length) out.lock = pct(bass.filter((n) => n.s % 4 === 0 || n.l > 2).filter((n) => kon.has(n.s) || kon.has(n.s - 1) || n.s % 8 === 4).length, bass.filter((n) => n.s % 4 === 0 || n.l > 2).length);
  if (bass.length) out.groove = pct(bass.filter((n) => /x/i.test(g[n.s % 16])).length, bass.length);
  if (gtr.length && bass.length) out.tight = pct(gtr.filter((n) => on.has(n.s)).length, gtr.length);
  let rub = 0; for (const n of tune) { const b = bass.find((x) => x.s <= n.s && n.s < x.s + x.l); if (b && (n.p - b.p) % 12 === 1) rub++; } out.clashes = rub;
  out.busy = Math.round((kick.length + bass.length + gtr.length + tune.length) / song.sections[i].bars);
  return out;
}
export function listen(song, part) {
  const s2 = { ...song, parts: { ...song.parts, [part.role]: part } }, say = [];
  song.sections.forEach((sec, i) => { const m = measure(s2, i), n = [];
    if ((part.role === "drums" || part.role === "bass") && m.lock != null && m.lock < 45) n.push(`kick and bass only meet on ${m.lock}% of the bass's main notes`);
    if (part.role === "bass" && m.groove < 40) n.push(`only ${m.groove}% of notes land on the groove`);
    if (part.role === "keys" && m.clashes > 1 && song.mode !== "phrygian") n.push(`${m.clashes} tune notes rub against the bass`);
    if (part.role === "keys") { const t = plainNotes(s2, part, i).filter((q) => q.tune); if (t.length >= 6 && t.every((q) => q.s % 4 === 0)) n.push("every tune note lands on a beat, so it sounds stiff: move some off the beat"); }
    if (m.busy > 34 && sec.energy < 0.6) n.push("very busy for a quiet section");
    if (n.length) say.push(`${sec.name}: ${n.join("; ")}.`); });
  for (const x of report(s2).issues) if (x.section === "whole song" && x.who === part.role) say.push(x.problem + " Give at least one section a rhythm of your own.");
  return say;
}
// How well the players fit. Four things count: the kick and bass meet, the others share some of each other's rhythm,
// nobody just copies someone else all song, and sections differ. It can't tell whether a song is good.
const mean = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null), unit = (x) => Math.max(0, Math.min(1, x)), BEAT = [1, 0, 0.3, 0, 0.6, 0, 0.3, 0, 0.8, 0, 0.3, 0, 0.6, 0, 0.3, 0];
// Two rhythms often overlap by luck. So ask whether a part fits better where it is than if it had started anywhere else
// in the bar: 1 is the best place it could be, 0 is no better than chance.
function placed(part, others) {
  const fold = (set) => { const n = Array(16).fill(0); for (const x of set) n[x % 16]++; const top = Math.max(1, ...n); return n.map((v) => v / top); }, a = fold(part), refs = others.filter((o) => o.size).map(fold), ref = BEAT.map((w, i) => w * 0.7 + refs.reduce((t, x) => t + x[i], 0));
  const fit = Array.from({ length: 16 }, (_, k) => a.reduce((t, v, i) => t + v * ref[(i + k) % 16], 0)), top = Math.max(...fit), avg = mean(fit); return top - avg < 1e-6 ? 1 : unit((fit[0] - avg) / (top - avg));
}
export function report(song) {
  const sections = song.sections.map((s, i) => ({ name: s.name, ...measure(song, i) })), issues = [], by = (r) => song.parts[r]?.by || r;
  for (const s of sections) { if (s.lock != null && s.lock < 45) issues.push({ section: s.name, who: "drums", problem: `The kick meets the bass on only ${s.lock}% of its main notes.` }); if (s.clashes > 1 && song.mode !== "phrygian") issues.push({ section: s.name, who: "keys", problem: `${s.clashes} tune notes rub against the bass.` }); }
  // Where each player starts a note: per section, as steps in the bar pattern.
  const hits = song.sections.map((_, i) => Object.fromEntries(ROLES.map((r) => [r, new Set(plainNotes(song, song.parts[r], i).filter((n) => r !== "drums" || n.d === "kick" || n.d === "snare").map((n) => n.s))])));
  const kicks = song.sections.map((_, i) => new Set(plainNotes(song, song.parts.drums, i).filter((n) => n.d === "kick").map((n) => n.s))), pocket = mean(sections.map((s, i) => (s.lock != null ? unit(s.lock / 70) * placed(hits[i].bass, [kicks[i]]) : null)).filter((x) => x != null));
  const pairs = [["bass", "guitar"], ["bass", "keys"], ["guitar", "keys"]].map(([a, b]) => ({ a, b, shared: hits.filter((h) => h[a].size > 3 && h[b].size > 3).map((h) => [...h[a]].filter((x) => h[b].has(x)).length / Math.max(h[a].size, h[b].size)) })).filter((p) => p.shared.length);
  const listening = mean(hits.flatMap((h, i) => ["guitar", "keys"].filter((r) => h[r].size > 3 && (h.bass.size || kicks[i].size)).map((r) => placed(h[r], [h.bass, kicks[i]]))));
  const own = mean(pairs.map((p) => unit((1 - mean(p.shared)) / 0.25)));
  for (const p of pairs) if (mean(p.shared) > 0.9) issues.push({ section: "whole song", who: p.b, problem: `${by(p.b)} plays almost exactly ${by(p.a)}'s rhythm all the way through.` });
  const steps = pairs.length || sections.length > 1 ? song.sections.slice(1).map((_, k) => mean(ROLES.filter((r) => hits[k][r].size || hits[k + 1][r].size).map((r) => { const fold = (h, i) => { const n = Array(16).fill(0); for (const x of h[r]) n[x % 16] += 1 / song.sections[i].bars; return n; }, a = fold(hits[k], k), b = fold(hits[k + 1], k + 1), most = Math.max(a.reduce((x, y) => x + y, 0), b.reduce((x, y) => x + y, 0)); return a.reduce((t, x, q) => t + Math.abs(x - b[q]), 0) / most; }))).filter((x) => x != null) : [];
  const contrast = steps.length ? mean(steps.map((x) => unit(x / 0.35))) : null;
  steps.forEach((x, k) => { if (x < 0.12) issues.push({ section: song.sections[k + 1].name, who: "everyone", problem: `${song.sections[k + 1].name} has nearly the same rhythm as ${song.sections[k].name}.` }); });
  const parts = [["pocket", pocket, 0.35], ["listening", listening, 0.25], ["own_ideas", own, 0.2], ["contrast", contrast, 0.2]].filter((p) => p[1] != null), rub = song.mode === "phrygian" ? 0 : Math.min(15, 2 * sections.reduce((a, s) => a + s.clashes, 0));
  const total = parts.length ? Math.max(0, Math.round((100 * parts.reduce((a, p) => a + p[1] * p[2], 0)) / parts.reduce((a, p) => a + p[2], 0) - rub)) : null;
  return { together: total, ...Object.fromEntries(parts.map((p) => [p[0], Math.round(100 * p[1])])), sections, issues };
}

// ---- The score in words, for an agent to read ----
export function songText(song) {
  const L = [`"${song.title}": ${song.key} ${song.mode}, ${song.tempo} beats a minute, ${song.feel} feel, ${song.tuning || "drop D"} tuning.`]; if (song.brief) L.push(`Brief: ${song.brief}`);
  L.push("Each bar has 16 steps. Steps 1, 5, 9 and 13 are the beats. A bar pattern repeats until its section ends.");
  song.sections.forEach((s, i) => { L.push(`\n[${s.name}] ${s.bars} bars, energy ${s.energy}, chords ${s.chords.join(" | ")} (one a bar, repeating), groove ${s.groove}. Its last bar will ${{ build: "build up into", fill: "fill into", fall: "fall away into", stop: "stop dead before", none: "run straight into" }[joinAt(song, i)]} ${song.sections[(i + 1) % song.sections.length].name}, and the site plays that join for you.`);
    for (const r of ROLES) { const p = song.parts[r]?.sections[i]; if (!p) continue; if (p.rest) { L.push(`  ${r}: sits out`); continue; }
      if (p.abs) L.push(`  ${r} (2 bars, played by the visitor): ${p.abs.map((n) => `step ${n.s + 1} ${n.d || name(n.p)}`).join(", ")}`);
      else if (r === "drums") p.bars.forEach((b, k) => L.push(`  drums bar ${k + 1}: ${Object.entries(b).map(([d, t]) => `${d} ${t}`).join(", ")}`));
      else { if (p.chords) L.push(`  ${r} chords: ${p.chords}`); (p.bars || []).forEach((b, k) => L.push(`  ${r} bar ${k + 1}: ${b}`)); if (p.technique && p.technique !== "plain") L.push(`  ${r} technique: ${p.technique}`); } } });
  return L.join("\n");
}
const NN = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
export const name = (p) => NN[p % 12] + (Math.floor(p / 12) - 1);
export const swung = (s, feel) => Math.floor(s / 4) + (feel === "swing" ? [0, 1 / 3, 2 / 3, 5 / 6][s % 4] : (s % 4) / 4);
export const seconds = (song, s) => { const b = Math.floor(s / 16); return ((b * 4 + swung(s - b * 16, song.feel)) * 60) / song.tempo; };
