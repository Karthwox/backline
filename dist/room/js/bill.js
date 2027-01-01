// Your musicians, as the line-up on a festival poster. Pick a name to meet them. The last name on the bill adds someone: one box takes
// a description or a web address. A description starts an audition, where the band leader's idea of them walks on line by line.
import { ROLES } from "./score.js"; import { PLAYERS } from "./players.js"; import { EXAMPLES } from "./examples.js"; import { readShowcase } from "./card.js"; import { SITES } from "./sites.js"; import { REPO } from "./sites.js"; import { Lineup } from "./lineup.js"; import { icon, art } from "./icons.js"; import { colourOf, bright, apart, fresh, colourIn } from "./hue.js"; import { NEVER, BUSY } from "./manner.js"; import { slide, morph, opening } from "./slide.js"; import { debut, ready } from "./debut.js";
const $ = (id) => document.getElementById(id), el = (t, x, p = {}) => { const e = document.createElement(t); if (x != null) e.textContent = x; return Object.assign(e, p); };
const LABEL = { drums: "Drums", bass: "Bass", guitar: "Guitar", keys: "Keys" };
// The instrument, written upwards and sized so the word is exactly as tall as the name beside it. The numbers are how long each word is in Anton, in font sizes.
const LONG = { drums: 2.61, bass: 1.846, guitar: 2.484, keys: 1.751 };
const upright = (role) => { const size = 100 / LONG[role], wide = size * 0.86; return `<svg viewBox="0 0 ${wide.toFixed(1)} 100"><text transform="translate(${wide.toFixed(1)} 100) rotate(-90)" x="${(-0.03 * size).toFixed(1)}" font-size="${size.toFixed(2)}">${LABEL[role].toUpperCase()}</text></svg>`; };
const calm = matchMedia("(prefers-reduced-motion:reduce)"), ADDRESS = /^(https?:\/\/\S+|(localhost|127\.0\.0\.1)(:\d+)?(\/\S*)?|[\w-]+(\.[\w-]+)+(:\d+)?(\/\S*)?)$/i;
const low = (t) => (/^[A-Z][a-z ]/.test(t) && !/^I /.test(t) ? t[0].toLowerCase() + t.slice(1) : t), stop = (t) => t.replace(/[.\s]+$/, "") + ".";
export const hueOf = (card, address) => (!card?.colour && Object.values(PLAYERS).find((p) => SITES[p.name] === address)?.colour[2]) || (card ? colourOf(card) : "#f4f1ff");
// What a musician plays on their own: the piece they wrote, or a borrowed part until they have one.
export function soloOf(card) { const own = card.showcase && readShowcase(card, card.showcase); if (own) return own; const s = EXAMPLES.find((x) => x.parts[card.role]?.by === card.name) || EXAMPLES.find((x) => x.parts[card.role]), { after, ...song } = structuredClone(s); return { ...song, parts: { [card.role]: song.parts[card.role] } }; }
const SPARKS = ["A lazy reggae bassist", "A drummer who never plays fills", "A shy pianist who loves rain"];
export class Bill {
  constructor(home) {
    this.home = home; this.room = home.room; this.sel = {}; this.role = "all"; this.pub = []; this.on = {}; this.writing = new Map(); const f = $("create"), e = f.elements;
    $("scout").onsubmit = (x) => { x.preventDefault(); this.look($("idea").value.trim()); }; $("idea").oninput = () => ($("call").textContent = ADDRESS.test($("idea").value.trim()) ? "Add them" : "Call them in");
    $("sparks").append(...SPARKS.map((t) => el("button", t, { type: "button", onclick: () => { $("idea").value = t; $("idea").oninput(); $("call").focus({ preventScroll: true }); } })));
    $("lookup").onsubmit = async (x) => { x.preventDefault(); const t = $("place").value.trim(), say = $("seeking"); if (!t) return $("place").focus(); if ($("bring").disabled) return; $("bring").disabled = true; try { if (!(await this.bring(t, say))) say.textContent = "That isn't a web address. To describe someone instead, press “+ Invent a musician”."; } finally { $("bring").disabled = false; } }; // Several links can be copied at once, one on each line. A text box would run them together.
    $("place").onpaste = (x) => { const t = x.clipboardData?.getData("text"); if (!t || !/\n/.test(t)) return; x.preventDefault(); $("place").value = t.trim().replace(/\s+/g, " "); }; $("place").oninput = () => ($("seeking").textContent = "");
    $("borrow").onclick = () => this.lend(!opening($("open-to-all")));
    $("addplayer").onclick = () => this.open(!opening($("adder"))); for (const t of f.querySelectorAll("textarea")) t.onkeydown = (x) => { if (x.key === "Enter") { x.preventDefault(); f.requestSubmit(); } };
    $("byhand").onclick = () => { this.idea = ""; f.reset(); this.cast(e.role.value); this.paint(); this.said(""); $("created").textContent = ""; $("audition").classList.remove("walks"); this.stage("ready"); setTimeout(() => e.name.focus({ preventScroll: true }), 60); };
    $("casting").append(...ROLES.map((r) => { const b = el("button", null, { type: "button", value: r, title: LABEL[r], onclick: () => this.cast(r) }); b.setAttribute("aria-label", LABEL[r]); b.append(icon(r)); return b; }));
    $("rehue").onclick = () => this.paint(); $("hue").oninput = () => this.tint();
    $("another").onclick = () => this.look(this.idea, e.name.value); $("dismiss").onclick = () => { this.stage(null); this.said(""); $("idea").focus({ preventScroll: true }); }; e.name.addEventListener("input", () => this.fit());
    $("findrole").append(...["all", ...ROLES].map((r) => { const b = el("button", r === "all" ? "Everyone" : null, { value: r, onclick: () => { this.role = r; this.publics(); } }); if (r !== "all") { b.append(icon(r)); b.setAttribute("aria-label", LABEL[r]); b.title = LABEL[r]; } return b; }));
    $("relink").onclick = () => { const u = this.undo; this.undo = null; if (!u) return; this.room.band.relink(u); this.sel.players = u.address; this.tell(`${u.name} is back.`); this.players(); };
  }
  // One line of news under the poster, with Undo when something can be undone.
  tell(t, undo) { const box = $("told"); if (!undo) this.undo = null; if (!t) return slide(box, false, { then: () => { $("linked").textContent = ""; } }); $("linked").textContent = t; $("relink").hidden = !undo; slide(box, true); }
  said(t) { $("filling").textContent = t; }
  // ---- The poster ----
  // Names stay where they are while others come and go, so every change can be seen happening.
  names(list, id) {
    const box = $(id), had = (this.on[id] ||= new Map()), first = !had.size, want = new Set(list.map((x) => x.address)); this[id + "List"] = list; if (this.sel[id] && !want.has(this.sel[id])) this.sel[id] = null;
    for (const [a, li] of had) if (!want.has(a)) { had.delete(a); const gone = li.getBoundingClientRect(); if (calm.matches || !gone.width) { li.remove(); continue; } li.style.pointerEvents = "none"; li.classList.remove("on"); li.animate([{ width: `${gone.width}px`, opacity: 1 }, { width: `${gone.width}px`, opacity: 0, offset: 0.35 }, { width: "0px", opacity: 0, marginRight: "calc(-1 * var(--gap))" }], { duration: 520, easing: "cubic-bezier(.3,.7,.1,1)" }).onfinish = () => li.remove(); }
    list.forEach(({ address, card }, i) => {
      let li = had.get(address); if (!li) { li = el("li"); const b = el("button", null, { onclick: () => { this.home.hush(); this.sel[id] = this.sel[id] === address ? null : address; this.light(id); this.meet(id); } }); b.dataset.at = address; b.setAttribute("aria-controls", `${id}-cue`); const tag = el("span", null, { className: "tag", ariaHidden: "true", onclick: () => b.click() }); li.append(el("i", null, { className: "cone" }), tag, b); had.set(address, li); if (!first && box.offsetParent) li.classList.add("enters"); }
      const b = li.lastChild, n = card?.name || this.room.band.title(address); if (b.textContent !== n) b.textContent = n; li.style.setProperty("--me", hueOf(card, address)); li.classList.toggle("yours", !!this.mine(address)); if (card && li.dataset.role !== card.role) { li.dataset.role = card.role; li.querySelector(".tag").innerHTML = upright(card.role); } b.setAttribute("aria-label", `${n}${card ? `, ${LABEL[card.role].toLowerCase()}` : ""}${this.mine(address) ? ", made by you" : ""}`); const next = [...had.values()].filter((x) => x.parentElement === box)[i]; if (li.parentElement !== box || next !== li) box.insertBefore(li, next || null);
    }); this.light(id); this.meet(id);
  }
  light(id) { const sel = this.sel[id]; for (const [a, li] of this.on[id]) { const on = a === sel; li.classList.toggle("on", on); li.lastChild.classList.toggle("sel", on); li.lastChild.setAttribute("aria-expanded", on); } $(id).classList.toggle("picked", !!sel); }
  players() { const { band } = this.room; this.names(band.known.map((address) => ({ address, card: band.cards.get(address) })), "players"); $("legend").hidden = !band.known.some((a) => this.mine(a)); if (opening($("open-to-all"))) this.publics(); }
  mine(address) { return this.home.mine(address); }
  // The line under the poster: who they are, and what you can do with them.
  meet(id) {
    const box = $(`${id}-cue`), x = this[id + "List"]?.find((y) => y.address === this.sel[id]), { band } = this.room; if (!x) { box.dataset.key = ""; return slide(box, false); } const { address, card } = x, mine = band.known.includes(address), key0 = this.mine(address), busy = this.writing.has(address), key = JSON.stringify([address, card, mine, key0, band.settled, busy]); if (box.dataset.key === key) { this.mark(); return slide(box, true); }
    const other = box.dataset.at !== address, shown = opening(box); box.dataset.key = key; box.dataset.at = address;
    const text = el("div"), acts = el("div", null, { className: "acts" }), name = card?.name || band.title(address); if (card) {
      const own = !!card.showcase, by = own ? card.name : soloOf(card).parts[card.role].by, never = (card.manner?.never || []).map((n) => NEVER[card.role][n]), habits = [card.manner?.busy && `${BUSY[card.manner.busy]}.`, never.length && `Never plays ${never.join(" or ")}.`].filter(Boolean).join(" ");
      text.append(el("b", `${LABEL[card.role]}. ${card.line}`), el("p", [card.likes && `Likes ${stop(low(card.likes))}`, card.wont && `Won't ${stop(low(card.wont))}`, habits].filter(Boolean).join(" ")));
      if (key0) { const p = text.appendChild(el("p")); if (!card.public) p.textContent = "You made them. Private, so only people with their address can find them."; else if (this.pub.some((y) => y.address === address)) p.textContent = "You made them. Public, and in the list for every band."; else { p.textContent = "You made them. Any band may use them, but they aren't in the public list yet. "; if (key0 === "here") p.append("They can join it once they're online."); else if (REPO) p.append(this.home.place(card, address), "."); if (!this.asked) { this.asked = true; Lineup.listed().then((l) => { this.pub = l; box.dataset.key = ""; this.meet(id); }); } } } if (busy) { const p = el("p", `${name} is writing ${own ? "a new" : "their first"} piece`, { className: "news" }); p.append(Object.assign(el("span", null, { className: "dots" }), { innerHTML: "<i></i><i></i><i></i>" })); text.append(p); } else if (by !== card.name) text.append(el("p", `${card.name} hasn't written a piece yet, so you'll hear ${by}'s part.`));
      const h = el("button", `Hear ${name}`, { className: "go", onclick: () => (this.home.on === "@" + address ? this.home.hush() : this.home.hear("@" + address)) }); h.dataset.solo = address; h.dataset.name = name; h.onpointerenter = h.onfocus = () => this.home.warm("@" + address); acts.append(h); if (id === "players" && !busy && this.mine(address)) acts.append(el("button", own ? "Ask for a new piece" : "Ask for a first piece", { onclick: () => this.first(address, true) }));
    } else text.append(el("b", band.settled ? `${name} can't be reached right now.` : `Looking for ${name}.`));
    const v = el("a", "Visit website", { href: address, target: "_blank", rel: "noopener", title: new URL(address).host }); v.append(icon("out")); acts.append(v);
    if (id === "players") { if (key0) acts.append(el("a", "Edit", { href: `${address}#edit${key0 === "here" ? "" : "=" + key0}`, target: "_blank", rel: "noopener" })); if (key0) { if (!busy) acts.append(this.deleter(address, name, card)); } else acts.append(el("button", "Remove", { className: "quiet", ariaLabel: `Remove ${name} from your musicians`, onclick: () => { this.home.hush(); this.undo = { ...band.unlink(address), name }; this.tell(`${name} is removed. Songs they already played stay as they are.`, true); $("relink").focus({ preventScroll: true }); } })); }
    else acts.append(el("button", mine ? "One of your musicians" : "Add to my musicians", { className: "add", disabled: mine, onclick: async (e) => { e.target.disabled = true; try { await band.link(address); this.sel.players = address; this.players(); this.tell(`${name} is one of your musicians now. To play with them, open a song and press Band.`); } catch (err) { this.tell(err.message); e.target.disabled = false; } } }));
    const fill = () => { box.style.setProperty("--me", hueOf(card, address)); box.replaceChildren(...(card ? [art(card.role)] : []), text, acts); this.mark(); }; if (!shown) { fill(); slide(box, true); } else { morph(box, fill); if (other && !calm.matches) for (const c of box.children) c.animate([{ opacity: 0, transform: "translateY(10px)" }, {}], { duration: 380, easing: "cubic-bezier(.2,.8,.2,1)" }); }
  }
  // Deleting takes two presses. The first one says what it does. The second has to come a moment later, so a double-click can't do it.
  deleter(address, name, card) {
    const { room } = this, box = $("players-cue"), b = el("button", "Delete", { className: "quiet", ariaLabel: `Delete ${name}` }); let sure = 0, timer, note;
    const back = () => { clearTimeout(timer); sure = 0; if (!b.isConnected) return; morph(box, () => { note?.remove(); b.textContent = "Delete"; b.setAttribute("aria-label", `Delete ${name}`); b.className = "quiet"; }); };
    b.onclick = async () => {
      if (room.busy()) return this.tell(`The band is working right now. Delete ${name} when they've finished.`);
      if (!sure) { sure = Date.now(); const n = this.home.plays(address), t = [n ? `${name} plays on ${n === 1 ? "one" : n} of your songs. ${n === 1 ? "It'll" : "They'll"} still play, but ${name} can't change ${n === 1 ? "it" : "them"} any more.` : `This deletes ${name} and their website.`, card?.public && `Other people may be using ${name} too.`, "It can't be undone."].filter(Boolean).join(" "); this.tell(""); morph(box, () => { note = el("p", t, { className: "warn" }); note.setAttribute("role", "alert"); box.firstElementChild.tagName === "svg" ? box.children[1].append(note) : box.firstElementChild.append(note); b.textContent = `Delete ${name} for good`; b.removeAttribute("aria-label"); b.className = "danger"; }); timer = setTimeout(back, 12000); return; }
      if (Date.now() - sure < 700) return; clearTimeout(timer); b.disabled = true; b.textContent = "Deleting"; this.home.hush();
      try { await this.home.erase(address); this.tell(`${name} is deleted.`); $("addplayer").focus({ preventScroll: true }); } catch (e) { b.disabled = false; back(); this.tell(`${name} wasn't deleted: ${e.message}. They're still here.`); }
    }; return b;
  }
  // Keeps the Hear buttons in step with what is playing.
  mark() { const { on, wait, far } = this.home; for (const b of document.querySelectorAll("[data-solo]")) { const me = on === "@" + b.dataset.solo; b.textContent = !me ? `Hear ${b.dataset.name}` : wait ? `Tuning up, ${Math.round(100 * (far || 0))}%` : "Stop"; } for (const m of Object.values(this.on)) for (const [a, li] of m) li.classList.toggle("live", !!on && !wait && on === "@" + a); }
  // ---- Adding someone ----
  // Inventing and borrowing each have their own section, and only one is open at a time. What was being filled in stays there.
  lend(on) { const box = $("open-to-all"); $("borrow").setAttribute("aria-expanded", on); if (!on) return slide(box, false); if (opening($("adder"))) { $("addplayer").setAttribute("aria-expanded", false); slide($("adder"), false); } this.tell(""); this.find(); slide(box, true); setTimeout(() => box.scrollIntoView({ block: "nearest", behavior: calm.matches ? "auto" : "smooth" }), 500); }
  open(on) { const box = $("adder"); $("addplayer").setAttribute("aria-expanded", on); if (!on) { this.said(""); return slide(box, false, { then: () => this.stage(null, true) }); } this.lend(false); this.tell(""); this.find(); slide(box, true); $("idea").focus({ preventScroll: true }); setTimeout(() => $("scout").scrollIntoView({ block: "center", behavior: calm.matches ? "auto" : "smooth" }), 60); }
  async look(t, not = "") {
    const { room } = this; if (!t) return $("idea").focus(); this.home.hush(); $("created").textContent = ""; if (await this.bring(t, $("filling"))) return;
    if (room.busy()) return this.said(`The band is still working in ${room.song.blank ? "your new room" : room.song.title}. Try again when they've finished.`);
    this.idea = t; const none = room.pop.keyless(); this.said(none ? "" : "Calling someone in. This takes a few seconds."); if (!none) this.stage("waiting"); room.filling = true; room.ask(`Fill in the form for a new musician: ${t}${not ? `. Someone different from ${not}, with another name.` : ""}`);
  }
  // Adds whoever lives at a web address. Returns false if the text isn't an address.
  async bring(t, say) {
    const { room } = this, said = (x) => (say.textContent = x);
    // A private edit link brings a musician back as yours, on any device. Several can be pasted at once.
    const links = t.split(/\s+/), own = links.map((x) => /^(https?:\/\/[^#\s]+)#edit=([\w-]+)$/.exec(x)); if (own.every(Boolean)) { said("Looking for your musicians"); let last, bad = 0, why = ""; for (const [, a, k] of own) try { const { address } = await room.band.link(a, true); this.home.keep(address, k); last = address; } catch (e) { bad++; if (e.deleted) why = e.message; } said(last ? (own.length - bad === 1 ? `${room.band.cards.get(last).name} is back, and yours to edit.` : `${own.length - bad} of your musicians are back, and yours to edit.`) + (bad ? ` ${bad} couldn't be reached.` : "") : why || "That musician can't be reached right now."); if (last) this.welcome(last, false, say.textContent); return true; }
    if (!ADDRESS.test(t)) return false; said("Looking for the musician"); if (await room.linkUp(t, say)) this.welcome(t, false, say.textContent); return true;
  }
  // A new name drops into its place on the poster. Someone who was just made writes their first piece straight away.
  welcome(address, made, news) { const a = [...this.room.band.known].reverse().find((x) => x === address || x.startsWith(address.replace(/\/$/, ""))) || this.room.band.known.at(-1), said = news || $("created").textContent || $("filling").textContent; this.sel.players = a; this.players(); this.open(false); this.lend(false); $("place").value = $("seeking").textContent = ""; $("idea").value = ""; $("idea").oninput(); $("created").textContent = ""; this.tell(said); setTimeout(() => $("players").scrollIntoView({ block: "center", behavior: calm.matches ? "auto" : "smooth" }), 120); if (made && ready()) this.first(a); }
  async first(address, asked) {
    const { band, pop } = this.room, card = band.cards.get(address), key = this.mine(address); if (!card || !key || (card.showcase && !asked) || this.writing.has(address)) return;
    if (!ready()) { if (asked) { this.room.wanting({ debut: address, at: location.hash }); pop.setup(true, `${card.name} needs an AI model to write with. Google's is free. After this, ${card.name} starts on it.`); pop.show(true); } return; }
    this.writing.set(address, true); this.players(); let news; try { const c = await debut(address, card, key === "here" ? null : key); band.cards.set(address, c); news = `${c.name} wrote “${c.showcase.plan.title}”. Press Hear ${c.name} to listen.`; } catch (e) { console.warn(e); news = `${card.name} couldn't write a piece: ${e.name === "TimeoutError" ? "the AI model took too long" : e.message}. You can ask again.`; } this.writing.delete(address); this.players(); this.tell(news);
  }
  // ---- The audition ----
  stage(state, at_once) { const a = $("audition"); if (!state) { if (at_once) { a.hidden = true; a.dataset.state = ""; return; } return slide(a, false, { ms: 520 }); } const go = () => { a.dataset.state = state; $("another").hidden = !this.idea; $("called").textContent = this.idea || ""; }; if (opening(a)) morph(a, go); else { go(); slide(a, true, { ms: 520 }); } setTimeout(() => a.scrollIntoView({ block: "center", behavior: calm.matches ? "auto" : "smooth" }), 80); }
  cast(role) { const s = $("create").elements.role; s.value = role; s.onchange(); }
  // What they never play, as buttons. The list depends on the instrument.
  never(set) { const box = $("never"); if (!set) return [...box.querySelectorAll("[aria-pressed=true]")].map((b) => b.value); for (const b of box.children) b.setAttribute("aria-pressed", set.includes(b.value)); return set; }
  // Called whenever the instrument changes, by hand or by the band leader.
  dress(role) {
    for (const b of $("casting").children) b.setAttribute("aria-pressed", b.value === role); if ($("figure").dataset.role !== role) { $("figure").dataset.role = role; const a = art(role); $("figure").replaceChildren(a); if (!calm.matches) a.animate([{ opacity: 0, transform: "translateX(-50px)" }, {}], { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" }); }
    $("never").replaceChildren(...Object.entries(NEVER[role]).map(([k, t]) => { const b = el("button", t, { type: "button", value: k, onclick: () => { const on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", on); const other = { tune: "chords", chords: "tune" }[k]; if (on && role === "keys" && other) $("never").querySelector(`[value=${other}]`).setAttribute("aria-pressed", false); } }); b.setAttribute("aria-pressed", false); return b; })); this.fit();
  }
  // Their colour: what the band leader chose, or a random one. Both keep clear of your other musicians.
  colour() { return bright(colourIn($("hue").value) || "#d6f04a"); }
  paint(c) { const { band } = this.room, taken = band.known.map((a) => band.cards.has(a) && hueOf(band.cards.get(a), a)).filter(Boolean); if (!c) taken.push(this.colour()); $("hue").value = colourIn(c) ? apart(colourIn(c), taken) : fresh(taken); this.tint(); }
  tint() { $("audition").style.setProperty("--me", this.colour()); }
  fit() { const n = $("create").elements.name; n.style.setProperty("--n", Math.max(4, n.value.length || 4)); $("sign").textContent = n.value.trim() ? `Create ${n.value.trim()}` : "Create"; }
  arrive() { const a = $("audition"), box = $("adder"); $("addplayer").setAttribute("aria-expanded", true); this.lend(false); this.find(); this.said("Here they are. Press any line to change it, then press Create."); this.fit(); a.classList.remove("walks"); void a.offsetWidth; a.classList.add("walks"); if (!opening(box)) slide(box, true); this.stage("ready"); }
  missed() { this.said("Nobody came. Try again, or fill in the lines yourself."); this.stage(null); }
  // ---- Open to any band ----
  async find() { if (this.pub.length) return this.publics(); $("found").textContent = "Looking"; this.pub = await Lineup.listed(); this.publics(); }
  publics() { for (const b of $("findrole").children) b.setAttribute("aria-pressed", b.value === this.role); const l = this.pub.filter((x) => this.role === "all" || x.card.role === this.role); $("found").textContent = l.length ? "" : this.pub.length ? `No public ${this.role} players yet.` : "The list can't be reached right now."; this.names(l, "publics"); }
}
