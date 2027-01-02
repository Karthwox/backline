// How a musician stays in character. Next to the words their owner wrote, a card can hold two plain settings that a site can check in the
// notes: how much they play, and what they never do. The musician's own site sends a part back once if it breaks them. If the
// second try still does, the site takes those notes out.
export const NEVER = {
  drums: { fills: "drum fills", toms: "toms", crashes: "crash cymbals", ghosts: "ghost notes", fast: "fast double kicks" },
  bass: { fast: "fast runs", high: "high notes", muted: "muted notes" },
  guitar: { strum: "strummed chords", lead: "lead lines", muted: "muted chugs", fast: "fast runs" },
  keys: { tune: "tunes", chords: "chords", fast: "fast runs" },
};
export const BUSY = { 1: "Very few notes", 2: "Few notes", 3: "Whatever the song needs", 4: "Plenty of notes", 5: "As many as fit" };
// Notes in a bar: the most for quiet players, and the least, in their busiest section, for busy ones. Hats, rides and the bar with a fill don't count.
const MOST = { drums: { 1: 4, 2: 7 }, bass: { 1: 3, 2: 5 }, guitar: { 1: 3, 2: 5 }, keys: { 1: 3, 2: 5 } }, LEAST = { drums: { 4: 8, 5: 11 }, bass: { 4: 7, 5: 10 }, guitar: { 4: 7, 5: 10 }, keys: { 4: 5, 5: 7 } };
export const HIGH = 45;
const STEPS = 16, ORDER = [0, 8, 4, 12, 2, 6, 10, 14, 3, 7, 11, 15, 1, 5, 9, 13];
export const mannerOf = (role, m) => { const busy = [1, 2, 4, 5].includes(Number(m?.busy)) ? Number(m.busy) : 0, never = (Array.isArray(m?.never) ? m.never : []).filter((x, i, l) => typeof x === "string" && Object.hasOwn(NEVER[role] || {}, x) && l.indexOf(x) === i); if (never.includes("tune") && never.includes("chords")) never.pop(); return busy || never.length ? { ...(busy ? { busy } : {}), ...(never.length ? { never } : {}) } : null; };
export const mannerText = (role, m) => ({ ...(m?.busy ? { how_much_you_play: `${BUSY[m.busy]}${MOST[role][m.busy] ? `: at most ${MOST[role][m.busy]} in a bar${role === "drums" ? ", not counting hats and rides" : ""}` : `: at least ${LEAST[role][m.busy]} in a bar in your busiest section`}. This site counts them.` } : {}), ...(m?.never?.length ? { you_never_play: `${m.never.map((x) => NEVER[role][x]).join(", ")}. This site sends your part back if you do.` } : {}) });
// What in this part isn't like them, in words for their agent. read(i) gives the notes written for a section.
export function strays(role, m, song, part, read) {
  if (!m) return []; const out = [], quick = 15 / song.tempo < 0.165, most = MOST[role][m.busy], least = LEAST[role][m.busy]; let top = 0;
  song.sections.forEach((s, i) => {
    const p = part.sections[i]; if (!p || p.rest) return; const n = read(i), at = (f) => [...new Set(n.filter(f).map((x) => x.s))].sort((a, b) => a - b), on = at((x) => (role === "drums" ? !["hat", "open", "ride"].includes(x.d) : true)), run = (l, len) => l.some((x, k) => k >= len - 1 && l[k - len + 1] === x - len + 1), fill = role === "drums" && p.fill && p.fill !== "none" && s.bars > 1, last = (s.bars - 1) * STEPS, per = fill ? on.filter((x) => x < last).length / (s.bars - 1) : on.length / s.bars; top = Math.max(top, per); if (most && per > most + 0.25) out.push(`${s.name} has ${Math.round(per)} notes in a bar, and you play at most ${most}`);
    const bad = { fills: () => p.fill && p.fill !== "none", toms: () => p.fill === "toms" || n.some((x) => /^tom/.test(x.d)), crashes: () => n.some((x) => x.d === "crash" || x.d === "china"), ghosts: () => (p.bars || []).some((b) => /o/.test(b.snare || "")), high: () => n.some((x) => x.p > HIGH), muted: () => n.some((x) => x.m), strum: () => p.style === "strum", lead: () => p.style === "single", tune: () => !!p.bars, chords: () => !!p.chords, fast: () => quick && (role === "drums" ? run(at((x) => x.d === "kick"), 2) : run(on, 3)) };
    for (const x of m.never || []) if (bad[x]?.()) out.push(`${s.name} has ${NEVER[role][x]}, which you never play`);
  });
  if (least && top < least - 0.25) out.push(`your busiest section has ${Math.round(top)} notes in a bar, and you like at least ${least}`); return out;
}
// Makes a part keep to the settings, whatever was sent.
export function obey(role, m, sections, tempo) {
  if (!m) return sections; const no = (x) => m.never?.includes(x), most = MOST[role][m.busy], quick = 15 / tempo < 0.165;
  return sections.map((s) => {
    if (s.rest) return s; s = { ...s }; if (role === "drums") {
      if (no("fills") || (no("toms") && s.fill === "toms")) s.fill = "none";
      const kick = (b, i) => /[xX]/.test(b?.kick?.[i] || ""), bars = s.bars.map((b, k, all) => { b = { ...b }; if (no("toms")) { delete b.tomhi; delete b.tomlo; } if (no("crashes")) { delete b.crash; delete b.china; } if ((no("ghosts") || most) && b.snare) b.snare = b.snare.replace(/o/g, "."); if (no("fast") && quick && b.kick) b.kick = [...b.kick].map((c, i, a) => (i === 11 && s.fill !== "none" ? "." : i % 2 && /[xX]/.test(c) && (/[xX]/.test(a[i - 1]) || (i < 15 ? /[xX]/.test(a[i + 1]) : kick(all[(k + 1) % all.length], 0))) ? "." : c)).join("");
        if (most) { const on = ["kick", "snare", "rim", "crash", "china", "tomhi", "tomlo"].filter((l) => b[l]), keep = ORDER.filter((i) => on.some((l) => /[xXo]/.test(b[l][i]))).slice(0, most); for (const l of on) b[l] = [...b[l]].map((c, i) => (keep.includes(i) ? c : ".")).join(""); } return b; }).filter((b) => Object.values(b).some((l) => /[xXo]/.test(l)));
      // Nothing left means everything was off limits. Plain kicks keep the section alive.
      s.bars = bars.length ? bars : [{ kick: "x.......x......." }]; return s;
    }
    if (no("strum") && s.style === "strum") s.style = "power"; if (no("lead") && s.style === "single") s.style = "power"; if (role === "keys") { if (no("tune")) delete s.bars; if (no("chords")) delete s.chords; if (most && s.chords) { const keep = ORDER.filter((i) => /[xX]/.test(s.chords[i])).slice(0, s.bars ? 1 : most); s.chords = [...s.chords].map((c, i) => (/[xX]/.test(c) && !keep.includes(i) ? "." : c)).join(""); } if (!s.bars && !s.chords) { if (no("chords")) s.bars = ["1 . . . . . . . . . . . . . . ."]; else s.chords = "x..............."; } }
    if (s.bars) s.bars = s.bars.map((b) => { let t = b.split(" "); const note = (x) => /\d/.test(x || ""); if (no("muted")) t = t.map((x) => x.replace("m", "")); if (no("fast") && quick) t = t.map((x, i) => (i % 2 && note(x) && note(t[i - 1]) ? "." : x)); if (most) { const keep = ORDER.filter((i) => note(t[i])).slice(0, s.chords ? most - 1 : most); t = t.map((x, i) => (note(x) && !keep.includes(i) ? "." : x)); } return t.join(" "); }); return s;
  });
}
// The last word on what is heard. The joins between sections add notes of their own, so the "never" list is applied to the finished notes too.
export function tame(role, m, tempo, notes) {
  const never = m?.never; if (!never?.length) return notes; const no = (x) => never.includes(x); let out = notes;
  if (role === "drums") { if (no("toms")) out = out.filter((n) => !/^tom/.test(n.d)); if (no("crashes")) out = out.filter((n) => n.d !== "crash" && n.d !== "china"); }
  else if (no("muted")) out = out.map((n) => (n.m ? { ...n, m: false } : n));
  if (no("fast") && 15 / tempo < 0.165) { const mine = (n) => role !== "drums" || n.d === "kick", most = role === "drums" ? 1 : 2, cut = new Set(); let last = -9, run = 0; for (const s of [...new Set(out.filter(mine).map((n) => n.s))].sort((a, b) => a - b)) { run = s === last + 1 ? run + 1 : 1; if (run > most) { cut.add(s); run = 0; last = -9; } else last = s; } out = out.filter((n) => !mine(n) || !cut.has(n.s)); }
  return out;
}
