// The home page: what you play, your rehearsal rooms and your musicians.
import { ROLES, loudness } from "./score.js";
import { Lineup } from "./lineup.js";
import { lookOf } from "./look.js"; import { EXAMPLES } from "./examples.js";
import { stage, SPOTS, STAGE_SIZE, icon } from "./icons.js";
import { Player } from "./engine.js"; import { Lights } from "./lights.js"; import { Bill, soloOf } from "./bill.js"; import { REPO } from "./sites.js"; import { slide, follow } from "./slide.js"; import { Reel, LANES } from "./reel.js"; import { PLAYERS } from "./players.js";
const $ = (id) => document.getElementById(id), el = (t, x, p = {}) => { const e = document.createElement(t); if (x != null) e.textContent = x; return Object.assign(e, p); };
const LABEL = { drums: "Drums", bass: "Bass", guitar: "Guitar", keys: "Keys" };
const EDITS = "backline-edits";
// Backline's own colours. Inside a room, the song's colours take over.
export const LOBBY = { page: "#17132a", ink: "#f4f1ff", panel: "#2a2150", raise: "#3f3370", ink2: "#f4f1ff", soft: "#c0b6de", hot: "#ff7a66", rule: "#4b3e7c", btn: "#ff7a66", btnink: "#17132a" };
// The song for the demo, from the first section where everyone plays.
const DEMO = EXAMPLES.find((s) => s.title === "Iron Monsoon") || EXAMPLES[0], START = (() => { let at = 0; for (const [i, s] of DEMO.sections.entries()) { if (ROLES.every((r) => DEMO.parts[r] && !DEMO.parts[r].sections[i]?.rest)) return at; at += s.bars; } return 0; })();
const INK = Object.fromEntries(ROLES.map((r) => [r, Object.values(PLAYERS).find((p) => p.name === DEMO.parts[r].by)?.colour[2] || "#ff7a66"]));
export class Home {
  constructor(room) {
    this.room = room; const pick = (r) => { room.shelf.sync(); room.shelf.you = r; room.shelf.keep(); this.you(); if (room.shelf.fresh) $("rooms-h").scrollIntoView({ block: "nearest" }); };
    // The stage is the picker. Every spot is a real button that covers its instrument and the name under it, so there are no gaps to miss.
    const art = stage(), g = (r) => art.querySelector(`[data-r="${r}"]`), [W, H] = STAGE_SIZE, pc = (x, of) => `${((100 * x) / of).toFixed(2)}%`; $("yous").append(art, ...Object.entries(SPOTS).map(([r, [x, end, y]]) => {
      const b = el("button", null, { value: r, onclick: () => pick(r) }), over = (on) => () => g(r).classList.toggle("over", on); b.append(el("i", "You", { ariaHidden: "true" }), el("span", r === "none" ? "Just listening" : LABEL[r])); Object.assign(b.style, { left: pc(x, W), width: pc(end - x, W), top: pc(y, H) }); b.onpointerenter = b.onfocus = over(true); b.onpointerleave = b.onblur = over(false); return b; }));
    this.lights = new Lights(document.querySelector(".hello"), $("yous"));
    // On a first visit the instruments light up once, one after another, to show that they can be picked.
    if (!room.shelf.you && !matchMedia("(prefers-reduced-motion:reduce)").matches) Object.keys(SPOTS).forEach((r, i) => { setTimeout(() => !room.shelf.you && g(r).classList.add("hint"), 700 + i * 170); setTimeout(() => g(r).classList.remove("hint"), 1150 + i * 170); });
    if (!room.shelf.lasts) $("saved-where").textContent = "The ready-made ones don't need an AI key. This browser won't let Backline save songs, so yours last until you close the page.";
    $("demo-play").onclick = () => (this.on === "demo" ? this.hush() : this.hear("demo")); $("demo-play").onpointerenter = $("demo-play").onfocus = () => this.warm("demo"); $("demo-out").onclick = () => this.leave(!this.out); this.reel = new Reel($("demo-notes"), DEMO, START, INK);
    $("sites").addEventListener("toggle", (e) => e.newState === "open" && follow($("sites")));
    $("undo").onclick = () => { room.shelf.undo(); this.gone(""); this.rooms(); }; $("refill").onclick = () => { room.shelf.refill(); this.rooms(); };
    $("saverooms").onclick = () => this.save(); $("loadrooms").onclick = () => $("roomfile").click(); $("roomfile").onchange = async (e) => { const f = e.target.files[0]; if (f) $("filed").textContent = await this.load(f); e.target.value = ""; };
    this.out = false; this.here = []; this.bill = new Bill(this); const { band } = room;
    band.onGone = (l) => this.forget(l); band.news = (l) => this.bill.tell(`${l.join(" and ")} ${l.length > 1 ? "were" : "was"} deleted. Songs they played on still play.`); band.gather(this.ours()); this.local();
    // Coming back from a musician's page, someone may have been changed or deleted there.
    document.addEventListener("visibilitychange", () => { if (document.hidden || Date.now() - (this.seen || 0) < 5000) return; this.seen = Date.now(); this.local().then(() => band.check()); });
  }
  // Edit links for musicians made in this browser. Whoever has one can change that musician, so they are shown only here.
  edits() { try { return JSON.parse(localStorage.getItem(EDITS) || "{}") || {}; } catch { return {}; } }
  // Everyone made in this browser, or on this computer. mine() says how they can be changed: an edit link's key, or "here".
  // Musicians made on this computer, and the ones deleted from it.
  async local() { if (location.hostname !== "127.0.0.1") return; let d; try { d = await (await fetch("http://localhost:8090/mine", { signal: AbortSignal.timeout(4000) })).json(); } catch { return; } this.here = Array.isArray(d?.made) ? d.made : []; await this.room.band.ready; const { band } = this.room, gone = Object.entries(d.deleted || {}).filter(([a]) => !band.dead.has(a) || band.known.includes(a)); if (gone.length) band.bury(gone); await band.gather(this.ours()); this.players(); }
  ours() { return [...new Set([...Object.keys(this.edits()), ...this.here])]; }
  mine(address) { return this.edits()[address] || (this.here.includes(address) ? "here" : null); }
  keep(address, edit, born) { if (born) (this.born ||= new Map()).set(address, Date.now()); try { localStorage.setItem(EDITS, JSON.stringify({ ...this.edits(), [address]: edit })); } catch {} }
  forget(list) { const e = this.edits(), n = Object.keys(e).length; for (const a of list) delete e[a]; if (Object.keys(e).length !== n) try { localStorage.setItem(EDITS, JSON.stringify(e)); } catch {} this.here = this.here.filter((a) => !list.includes(a)); }
  // How many of the visitor's songs someone plays on.
  plays(address) { const { shelf, band } = this.room; return shelf.ids.filter((id) => Object.values(shelf.get(id)?.song.parts || {}).some((p) => band.at(p) === address)).length; }
  // Deletes a musician the visitor made. They leave the page only once their website is really gone.
  async erase(address) {
    const key = this.mine(address), { band } = this.room, name = band.cards.get(address)?.name; if (!key) throw new Error("Only the person who made them can delete them."); let r;
    try { r = key === "here" ? await fetch("http://localhost:8090/delete", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ address }), signal: AbortSignal.timeout(15000) }) : await fetch(new URL("musician.json", address), { method: "DELETE", headers: { "x-edit-key": key }, signal: AbortSignal.timeout(15000) }); } catch { throw new Error(key === "here" ? "Backline isn't running on this computer any more" : "the server didn't answer"); }
    if (!r.ok && r.status !== 410) { if (r.status === 404 && !(Date.now() - (this.born?.get(address) || 0) < 180000)) return band.bury([[address, name]], true); if (r.status === 403) { this.forget([address]); this.players(); throw new Error("your edit link for them isn't right, so they count as borrowed now. Press Remove to take them off your page"); } throw new Error(r.status === 404 ? "their website is still being set up. Try again in a few minutes" : ((await r.json().catch(() => ({}))).reason || "the server said no").replace(/\.$/, "")); } band.bury([[address, name]], true);
  }
  // A link that asks for a place in the public list.
  place({ name, role }, address) { return el("a", "Ask for a place", { target: "_blank", rel: "noopener", href: `https://github.com/${REPO}/issues/new?${new URLSearchParams({ title: `List ${name}, ${role}`, body: `Musician: ${address}\n\nPlease add them to the public list.` })}` }); }
  made(card, address, edit) {
    const { name } = card, link = `${address}#edit=${edit}`, box = $("edits"), i = el("input", null, { readOnly: true, value: link, ariaLabel: `Private edit link for ${name}` }), c = el("button", "Copy", { onclick: async () => { try { await navigator.clipboard.writeText(link); c.textContent = "Copied"; } catch { i.select(); } } }), row = el("div", null, { className: "ask" }), ok = el("button", "Got it", { className: "quiet", onclick: () => slide(box, false) }); row.append(i, c); box.className = "form"; box.replaceChildren(el("h3", `${name} has their own website now`), el("p", `This is the private link for changing ${name} later. It's saved in this browser too. Keep a copy somewhere safe. On another device, paste it under “+ Borrow a musician” to get ${name} back.`), row);
    if (card.public && REPO) { const p = el("p", "Any band may use them now. They aren't in the public list yet. "); p.append(this.place(card, address), ". Someone checks each request. It opens on GitHub, where you need an account."); box.append(p); } box.append(ok); slide(box, true);
  }
  gone(t) { $("gone").textContent = t; $("undo").hidden = !t; }
  draw() { this.you(); this.rooms(); this.players(); }
  you() {
    const y = this.room.shelf.you; for (const b of $("yous").querySelectorAll("button")) b.setAttribute("aria-pressed", b.value === y); for (const g of $("yous").querySelectorAll("[data-r]")) g.classList.toggle("lit", y === "none" || g.dataset.r === y);
    this.try_(); this.lights.follow(y); $("youhelp").textContent = !y ? "Pick your spot. The band plays everything else." : y === "none" ? "Take a seat. Pick a song below and the whole band plays." : `You're on ${y}. Pick a song below and the band leaves that part to you, with the ${y === "keys" ? "notes" : "tab"} on screen.`;
  }
  // ---- The idea, in ten seconds ----
  // One song, with the whole band or with your part left out. The seat is the instrument you picked, or bass until you do.
  get seat() { const y = this.room.shelf.you; return ROLES.includes(y) ? y : "bass"; }
  leave(out) { this.out = out; if (this.on === "demo") this.try_(); else this.hear("demo"); }
  try_() {
    const r = this.seat, on = this.on === "demo", by = (k) => DEMO.parts[k].by, b = $("demo-play"); b.classList.toggle("on", on); b.classList.toggle("wait", on && this.wait); b.setAttribute("aria-label", on ? "Stop" : `Play ${DEMO.title}`); $("demo-out").setAttribute("aria-checked", this.out); $("demo-out").lastChild.textContent = `Leave out the ${r}`;
    const key = r + this.out; if (on && !this.wait && this.mixed !== key) { for (const k of ROLES) this.player.level(k, this.out && k === r ? 0 : 1); this.mixed = key; } if (!on) this.mixed = null;
    if ($("demo-band").dataset.key !== key) { $("demo-band").dataset.key = key; $("demo-band").replaceChildren(...LANES.map((k) => { const you = this.out && k === r, li = el("li", null, { className: you ? "you" : "" }); li.style.setProperty("--me", INK[k]); li.append(icon(k), el("b", you ? "You" : by(k)), el("span", LABEL[k])); return li; })); }
    const say = on && this.wait ? `Tuning up, ${Math.round(100 * (this.far || 0))}%` : this.out ? `${by(r)} has stepped out. That gap is yours to play.` : on ? `${DEMO.title}, with the whole band. Now leave out the ${r}.` : `This is ${DEMO.title}. Press play, then leave out the ${r}.`; if ($("demo-say").textContent !== say) $("demo-say").textContent = say; this.reel.show(r, this.out); if (on && !this.wait) this.reel.run(this.player);
  }
  rooms() {
    const { shelf } = this.room, all = shelf.ids.map((id) => [id, shelf.get(id)]).filter(([, s]) => s), add = el("li"), plus = el("a", null, { href: "#new", className: "new" }); plus.setAttribute("aria-controls", "room assistant"); plus.append(el("b", "New song"), el("span", "Describe it and the band writes it.")); add.append(plus);
    $("rooms").replaceChildren(add, ...all.map(([id, { song }]) => {
      const l = lookOf(song), li = el("li"), a = el("a", null, { href: `#room=${id}` }), t = el("b", song.title), who = Object.values(song.parts).map((p) => p.by).join(", "); Object.assign(li.style, { background: l.page, color: l.ink }); Object.assign(t.style, { fontFamily: `"${l.face}", Anton`, fontSize: `min(${40 * l.size}px, calc((100cqw - 26px) * ${(1.36 / Math.max(...song.title.split(" ").map((w) => w.length))).toFixed(3)}))` });
      const foot = el("span"); foot.append(el("span", song.brief, { className: "about" }), el("span", this.room.roomId === id && this.room.busy() ? "The band is writing" : who || "Nobody has played yet", { className: "cast" })); a.append(t, foot); a.onclick = () => (this.room.pressed = true);
      const x = el("button", "×", { className: "drop", ariaLabel: `Remove ${song.title}`, title: "Remove this room", onclick: () => { if (this.room.roomId === id && this.room.busy()) return this.gone_(`The band is still working in ${song.title}.`); shelf.remove(id); if (this.room.roomId === id) this.room.forget(); this.gone(`Removed ${song.title}.`); this.rooms(); $("undo").focus(); } }); li.append(a, x); if (who) { li.classList.add("plays"); li.append(this.button(id, song, l)); } return li; }));
    $("refill").hidden = !shelf.missing().length;
  }
  // ---- Hearing a room from here ----
  // One song at a time: starting one stops the last, and opening a room stops them all.
  button(id, song, l) { const b = el("button", null, { className: "hear", onclick: () => (this.on === id ? this.hush() : this.hear(id)) }); b.dataset.id = id; b.dataset.title = song.title; Object.assign(b.style, { background: l.ink, color: l.page }); b.onpointerenter = b.onfocus = () => this.warm(id); this.mark(b); return b; }
  mark(b) { const on = b.dataset.id === this.on; b.classList.toggle("on", on && !this.wait); b.classList.toggle("wait", on && !!this.wait); b.setAttribute("aria-label", `${on ? "Stop" : "Play"} ${b.dataset.title}`); b.title = on ? "Stop" : "Play"; if (on) b.style.setProperty("--p", this.far || 0); }
  marks() { for (const b of document.querySelectorAll("#rooms .hear")) this.mark(b); this.bill?.mark(); this.try_(); }
  // A room's song, or what one musician plays alone. A musician's id is their address after an @.
  songOf(id) { if (id === "demo") return DEMO; if (id[0] !== "@") return this.room.shelf.get(id)?.song; const a = id.slice(1), c = this.room.band.cards.get(a) || this.bill.pub.find((x) => x.address === a)?.card; return c && soloOf(c); }
  // Getting a song ready takes a few seconds, so it starts as soon as someone reaches for the button.
  warm(id) { const s = this.songOf(id); if (!s) return null; const key = JSON.stringify([s.id, s.tempo, s.feel, s.desk, s.volume, s.parts]); if (this.ready?.key !== key) { const r = (this.ready = { key, song: s, far: 0 }), n = Object.keys(s.parts).length * s.sections.length; const loud = { ...s, parts: Object.fromEntries(Object.entries(s.parts).map(([k, p]) => [k, { ...p, tone: this.room.toneFor(k, s) }])) }; r.take = Player.prepare(loud, (d) => { r.far = d / n; if (this.on === id && this.ready === r) { this.far = r.far; this.marks(); } }); } return this.ready; }
  async hear(id) {
    this.hush(); const r = this.warm(id), p = (this.player ||= new Player()); if (!r) return; p.onplay = this.aloud; p.open(); p.ctx.resume(); this.on = id; this.wait = true; this.far = r.far; this.marks();
    let take; try { take = await r.take; } catch (e) { console.error(e); this.ready = null; if (this.on === id) { this.hush(); id[0] === "@" ? this.bill.tell("That couldn't be played.") : this.gone_("That song couldn't be played."); } return; } if (this.on !== id || this.ready !== r) return;
    p.at = 0; p.load(take); for (const k of ROLES) { p.level(k, id[0] === "@" ? 1.25 : id === "demo" && this.out && k === this.seat ? 0 : loudness(r.song.volume?.[k])); p.tone(k, this.room.toneFor(k, r.song), r.song.parts[k]?.sound); } p.play(id === "demo" ? START : 0); this.lights.play(r.song, p, lookOf(r.song)); this.wait = false; this.marks(); this.end = setInterval(() => { if (!p.playing || (p.ctx.currentTime - p.zero) / p.bar() >= p.total) this.hush(); }, 100);
  }
  hush() { clearInterval(this.end); this.player?.pause(); this.lights.stop(); if (!this.on) return; this.on = null; this.wait = false; this.marks(); }
  // Everything the visitor made or changed goes into one file. Loading it adds those rooms next to the ones already here.
  save() { const l = this.room.shelf.pack(); if (!l.length) return ($("filed").textContent = "There's nothing to save yet. The ready-made rooms are always here, so only rooms you make or change go in the file."); this.file(l, "backline-rooms.json"); $("filed").textContent = `Saved ${l.length} ${l.length === 1 ? "room" : "rooms"} to backline-rooms.json.`; }
  file(rooms, name) { const a = el("a", null, { href: URL.createObjectURL(new Blob([JSON.stringify({ backline: 1, rooms })], { type: "application/json" })), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); }
  async load(file) { let d; try { if (file.size > 2e7) throw 0; d = JSON.parse(await file.text()); } catch { return "That file can't be read. Pick a file that Backline saved."; } if (d?.backline !== 1 || !Array.isArray(d.rooms)) return "That isn't a Backline rooms file."; const { added, same, bad, full } = this.room.shelf.unpack(d.rooms.slice(0, 200)); this.rooms(); const n = (k, w) => `${k} ${k === 1 ? "room" : "rooms"} ${w}`; return [added && n(added, "added"), same && n(same, "already here"), bad && n(bad, "couldn't be read"), full && "this browser is out of space"].filter(Boolean).join(", ").replace(/^./, (c) => c.toUpperCase()) + "." || "No rooms in that file."; }
  // Someone pressed "Open in Backline" on a musician's page. Nothing is linked until the visitor agrees.
  async invite(typed) {
    const box = $("invite"), shut = () => slide(box, false); slide(box, true); box.replaceChildren(el("p", "Looking for the musician"));
    try {
      const { address, card } = await Lineup.look(typed), have = this.room.band.known.includes(address), d = el("div"), say = el("p"); d.append(el("h2", have ? card.name : `Add ${card.name} to your musicians?`), el("p", `${LABEL[card.role]}. ${card.line}`), have ? el("p", "Already one of your musicians.", { className: "small" }) : el("p", `From ${new URL(address).host}. They can play in any of your songs, and you can remove them whenever you like.`, { className: "small" }));
      const yes = el("button", `Add ${card.name}`, { className: "main", onclick: async () => { yes.disabled = true; try { await this.room.band.link(address); box.replaceChildren(el("p", `${card.name} is one of your musicians now. To play with them, open a song and press Band.`), el("button", "Done", { onclick: shut })); } catch (x) { yes.disabled = false; say.textContent = x.message; } } }), no = el("button", have ? "Done" : "Not now", { onclick: shut }); box.replaceChildren(d, ...(have ? [] : [yes]), no, say); (have ? no : yes).focus({ preventScroll: true });
    } catch (x) { box.replaceChildren(el("p", `No musician could be found at that address. ${x.name === "TypeError" || x.name === "TimeoutError" ? "The site didn't answer." : x.message}`), el("button", "Done", { onclick: shut })); }
  }
  gone_(t) { $("gone").textContent = t; $("undo").hidden = true; }
  players() { this.bill?.players(); }
}
