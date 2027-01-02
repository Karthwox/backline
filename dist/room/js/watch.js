// A recording of a real session, for visitors without an AI key: what the band leader asked, what each musician's agent sent back,
// and how they answered each other in rehearsal. Nothing here is written live, and the page says so the whole time.
import { LIVE } from "./live.js";
import { EXAMPLES } from "./examples.js";
import { PLAYERS } from "./players.js";
const $ = (id) => document.getElementById(id), el = (t, x, p = {}) => { const e = document.createElement(t); if (x != null) e.textContent = x; return Object.assign(e, p); };
export class Watch {
  constructor(room) { this.room = room; $("skip").onclick = () => this.skip(); addEventListener("backline-watch", () => { if (location.hash === "#watch") room.route(); else location.hash = "#watch"; }); }
  get on() { return this.room.roomId === "watch"; }
  start() {
    const room = this.room, tape = LIVE.find((x) => x.rehearsal), full = structuredClone(EXAMPLES.find((x) => x.title === tape.plan.title)), { after, ...song } = full, role = (k) => PLAYERS[k].role, name = (k) => PLAYERS[k].name, run = (this.run = {}), steps = [], nameOf = (r) => song.parts[r].by;
    room.enter("watch", { song: { ...song, parts: {} } }); this.end = () => { room.song = song; room.before = song; room.after = after; room.rehearsing = false; }; document.body.classList.add("watching"); $("feed").replaceChildren(); $("skip").hidden = false; $("tape").textContent = "You're watching a recording. Four separate AI agents wrote this song while Backline was being built. Each one had only its own website's instructions and tools.";
    const say = (who, r, text, wait = 1500) => steps.push([wait, () => this.line(who, r, text)]), play = (keys) => { for (const k of keys) say(`Band leader to ${name(k)}`, role(k), tape.requests[k], 1300); steps.push([900, () => room.status(`${keys.map(name).join(" and ")} are writing`)]); for (const k of keys) steps.push([2200, () => { const r = role(k); room.song = { ...room.song, parts: { ...room.song.parts, [r]: song.parts[r] } }; room.arrive(room.song); this.line(name(k), r, song.parts[r].say); }]); };
    say("Band leader's plan", "", `“${song.title}”, ${song.tempo} beats a minute in ${song.key} ${song.mode}. ${song.brief}`, 700);
    play(["juniper", "mako"]); play(["cinder", "wren"]); steps.push([1200, () => { room.render(); this.line("Rehearsal", "", "Everyone hears the finished song, reads the notes they left each other, and answers."); }]);
    for (const r of ["drums", "bass", "guitar", "keys"]) for (const n of song.parts[r].notes || []) if (n.kind === "ask") say(`${nameOf(r)} asks ${nameOf(n.to)}`, r, n.text, 2300);
    for (const r of ["drums", "bass", "guitar", "keys"]) say(nameOf(r), r, after.parts[r].say, 2300);
    steps.push([1800, () => this.finish()]);
    (async () => { for (const [wait, f] of steps) { await new Promise((ok) => setTimeout(ok, wait)); while (this.run === run && this.on && !room.inside) await new Promise((ok) => setTimeout(ok, 300)); if (this.run !== run || !this.on) return; f(); } })();
  }
  line(who, r, text) { const li = el("li"); if (r) li.dataset.r = r; li.append(el("b", who), el("span", text)); $("feed").append(li); $("feed").scrollTo({ top: 1e6, behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); li.animate?.([{ opacity: 0, transform: "translateY(10px)" }, {}], 350); }
  skip() { this.run = null; this.finish(); }
  finish() {
    if (!this.on) return; const room = this.room; this.run = null; this.end(); room.song = room.after; room.opened_ = null; room.arrive(room.song); room.wantPlay = true; room.player.open(); room.player.ctx.resume(); room.render(); $("skip").hidden = true; room.open("rehearsal");
    $("tape").replaceChildren("That was a recording. Everything on this page works on it: play along, or open Rehearsal below to compare before and after. ", el("a", "Now ask for your own song", { href: "#new" }), ".");
  }
}
