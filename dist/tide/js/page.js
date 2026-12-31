// The musician's own page: hear the showcase, make a new one, and edit who this musician is.
import { EXAMPLES } from "./examples.js";
import { Player } from "./engine.js";
import { ME, card, preview } from "./me.js";
import { cleanCard, readShowcase, who } from "./card.js";
import { SOUNDS } from "./score.js";
const $ = (id) => document.getElementById(id), SAVER = "http://localhost:8090/musician";
export class Page {
  static current = null;
  constructor() { this.player = new Player(); $("hear").onclick = () => this.toggle(); $("new").onclick = () => this.ask("Make a new showcase."); $("edit").onsubmit = (e) => { e.preventDefault(); this.save(); }; $("edit").oninput = () => this.read(); this.start(); }
  async start() { this.card = structuredClone(await card()); this.fill(); this.draw(); }
  get song() { return this.now || (this.card.showcase && readShowcase(this.card, this.card.showcase)) || this.old(); }
  old() { const s = structuredClone(EXAMPLES.find((x) => x.parts[ME.role]?.by === ME.name) || EXAMPLES[0]); delete s.after; return { ...s, parts: s.parts[ME.role] ? { [ME.role]: s.parts[ME.role] } : {} }; }
  async toggle(again) {
    if (this.player.playing) { this.player.pause(); $("hear").textContent = "Hear me play"; if (!again) return; }
    this.player.open(); $("hear").disabled = true; $("hear").textContent = "Tuning up";
    try { const song = this.song; this.player.at = 0; this.player.load(await Player.prepare(song)); for (const r of ["drums", "bass", "guitar", "keys"]) this.player.level(r, 1.3); this.player.play(0); $("hear").textContent = "Stop"; this.now = null; } catch (e) { console.error(e); $("hear").textContent = "Couldn't play. Try again"; } $("hear").disabled = false;
  }
  // A part written for a song, played with the rest of that song.
  async show(part, song) { $("say").textContent = `“${part.say}”`; this.now = { ...song, parts: { ...song.parts, [ME.role]: part } }; await this.toggle(true); }
  async showcase(x, song) { this.card.showcase = x; preview(this.card); this.changed("New showcase. Save to keep it."); this.draw(); this.now = song; await this.toggle(true); }
  draw() { const c = this.card, s = c.showcase; document.title = `${c.name}, ${c.role}`; $("name").textContent = c.name; $("line").textContent = c.line; $("piece").textContent = s ? `${s.plan.title}, ${s.plan.tempo} bpm` : ""; $("say").textContent = s ? `“${s.part.say}”` : ""; $("likes").textContent = `I like: ${c.likes}.`; $("wont").textContent = `I won't: ${c.wont}.`; $("terms").textContent = `Credit me as ${c.terms.credit}. ${c.terms.adverts ? "Adverts are fine." : "No adverts."}`; }
  fill() { const f = $("edit").elements, c = this.card; f.sound.replaceChildren(...SOUNDS[ME.role].map((s) => new Option(s, s))); for (const k of ["name", "line", "style", "likes", "wont", "sound"]) f[k].value = c[k]; f.credit.value = c.terms.credit; f.adverts.checked = c.terms.adverts; f.bright.value = c.tone.bright; f.room.value = c.tone.room; }
  read() { const f = $("edit").elements, c = cleanCard({ ...this.card, ...Object.fromEntries(["name", "line", "style", "likes", "wont", "sound"].map((k) => [k, f[k].value])), tone: { bright: f.bright.value, room: f.room.value }, terms: { credit: f.credit.value, adverts: f.adverts.checked } }); if (!c) return this.changed("Give the musician a name."); this.card = c; preview(c); this.draw(); this.changed("Not saved yet. Your changes work on this page until you leave."); return c; }
  changed(t) { $("saved").textContent = t; }
  async save() {
    const c = this.read(); if (!c) return; const body = JSON.stringify(c, null, 2);
    if (["localhost", "127.0.0.1"].includes(location.hostname)) try { const r = await fetch(SAVER, { method: "PUT", headers: { "content-type": "application/json" }, body }); if (r.ok) return this.changed("Saved. Every band that links me gets this version."); } catch {}
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([body], { type: "application/json" })); a.download = "musician.json"; a.click(); this.changed("Downloaded musician.json. Put it in this site's folder, in place of the old one, to publish the change.");
  }
  ask(words) { $("assistant").scrollIntoView(); const box = document.querySelector("#ns-input"), send = document.querySelector("#agent-app .ns-send"); if (!box || !send) return; box.value = words; box.dispatchEvent(new Event("input", { bubbles: true })); if (send.disabled) box.focus(); else send.click(); }
}
Page.current = new Page();
