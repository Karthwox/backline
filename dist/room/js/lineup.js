// The visitor's musicians, and who sits in each seat of the open room. Every one is a musician's own website. The links
// are kept in this browser, and each room keeps its own seats. The site's published defaults are in links.json.
import { cleanCard } from "./card.js";
import { ROLES } from "./score.js";
import { SITES, STARTERS, REPO } from "./sites.js";
// Backline's own musicians can always play on a song that is theirs, even when they aren't on the visitor's list. Anyone else has to be added first.
const OURS = Object.values(SITES);
// Their cards come with this site, so nobody's website is contacted until the visitor agrees. On this computer they are read from the
// musicians themselves, so an edit shows up at once.
let packed = null; const ours = (address) => (local(location) ? null : (packed ||= fetch(new URL("../cards.json", import.meta.url), { cache: "no-cache", signal: AbortSignal.timeout(8000) }).then((r) => (r.ok ? r.json() : {})).catch(() => ((packed = null), {}))).then((all) => cleanCard(all[Object.keys(SITES).find((n) => SITES[n] === address)])));
export const MOST = 100;
const KEEP = "backline-band-1", DEAD = "backline-deleted", load = (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch { return null; } }, local = (u) => ["localhost", "127.0.0.1"].includes(u.hostname);
export class Lineup {
  constructor(onChange, onSeats = () => {}) { this.onChange = onChange; this.onSeats = onSeats; this.cards = new Map(); this.known = STARTERS.map((n) => SITES[n]); this.seats = Object.fromEntries(ROLES.map((r) => [r, null])); this.picked = {}; this.dead = new Map(Object.entries(load(DEAD) || {})); this.news = () => {}; this.ready = this.start(); addEventListener("storage", (e) => this.elsewhere(e.key)); }
  async start() {
    this.recall(); await this.look_([...new Set([...this.known, ...OURS])]); this.settled = true; this.sit(...(this.want || []));
  }
  recall() { const kept = load(KEEP); if (Array.isArray(kept?.known)) this.known = [...new Set(kept.known.filter((x) => typeof x === "string"))].slice(0, 500).filter((a) => !this.dead.has(a)); }
  // Another tab added, removed or deleted someone. This one follows, so neither can undo the other.
  async elsewhere(key) { if (key !== KEEP && key !== DEAD && key !== null) return; this.dead = new Map(Object.entries(load(DEAD) || {})); this.recall(); this.unseat(); await this.look_(this.known.filter((a) => !this.cards.has(a))); this.onChange(); }
  // Reads everyone's card. A website that says its musician was deleted is believed. One that just doesn't answer stays on the list.
  async look_(list) { const lost = []; await Promise.all(list.map(async (a) => { try { this.cards.set(a, await Lineup.read(a)); } catch (e) { if (e.deleted) lost.push([a, e.name_ || this.cards.get(a)?.name]); else console.warn(`${a} could not be reached`, e.message); } })); if (lost.length) this.bury(lost); }
  // Checks again, for someone who was changed or deleted in another tab or on another device.
  async check() { if (!this.settled || this.checking) return; this.checking = true; const was = JSON.stringify([...this.cards]); await this.look_(this.known).catch(() => {}); this.checking = false; if (JSON.stringify([...this.cards]) !== was) this.onChange(); }
  // Takes deleted musicians off the list for good. Their songs keep what they played. `quiet` is for someone the visitor just deleted here.
  bury(list, quiet) { const here = list.filter(([a]) => this.known.includes(a)), fresh = list.filter(([a]) => !this.dead.has(a)); for (const [a, n] of fresh) this.dead.set(a, String(n || new URL(a).pathname.replace(/\//g, "") || "Someone").slice(0, 24)); this.known = this.known.filter((a) => !this.dead.has(a)); for (const [a] of list) this.cards.delete(a); this.unseat(); if (fresh.length) try { localStorage.setItem(DEAD, JSON.stringify(Object.fromEntries([...this.dead].slice(-300)))); } catch {} if (here.length) { this.save(); if (!quiet) this.news(here.map(([a]) => this.dead.get(a))); } this.onGone?.(list.map(([a]) => a)); if (this.settled) { if (here.length) this.onSeats(); this.onChange(); } }
  may(a) { return (this.known.includes(a) || OURS.includes(a)) && !this.dead.has(a); }
  unseat() { for (const r of ROLES) if (this.seats[r] && !this.may(this.seats[r])) { this.seats[r] = null; delete this.picked[r]; } this.apply(); }
  // Musicians the visitor made are always on the list. Someone whose site has nothing on it is left out until it does.
  async gather(list) { await this.ready; const more = list.filter((a) => !this.known.includes(a) && !this.dead.has(a)); if (!more.length) return; const found = await Promise.all(more.map(async (a) => { try { this.cards.set(a, await Lineup.read(a)); return a; } catch (e) { if (e.deleted) this.bury([[a, e.name_]]); return e.deleted || e.gone ? null : a; } })); const add = found.filter((a) => a && !this.known.includes(a) && !this.dead.has(a)); if (!add.length) return; this.known.push(...add); this.save(); this.onChange(); }
  // The address of whoever plays a part. Musicians are told apart by address, because two of them can have the same name.
  at(part) { if (!part || part.by === "You") return null; const a = Lineup.home(part); return a || this.find(part.by, part.role); }
  // A song may hold a part by someone who isn't on the list, so their site is asked once whether they are still around.
  async trace(song) { this.traced ||= new Set(); for (const r of ROLES) { const a = this.at(song?.parts[r]); if (!a || this.cards.has(a) || this.dead.has(a) || this.traced.has(a)) continue; this.traced.add(a); Lineup.read(a).catch((e) => { if (e.deleted) this.bury([[a, e.name_ || song.parts[r].by]]); }); } }
  // Seats the band for a room: whoever sat there last, else whoever plays on its song. If that musician is deleted, or isn't on the visitor's
  // list, the seat stays open and their part stays as it is. A seat with no part yet goes to the first musician for that instrument.
  sit(kept, picked, song) {
    this.want = [kept, picked, song]; if (!this.settled) return; this.picked = {};
    for (const r of ROLES) { const a = kept?.[r], part = song?.parts[r], own = this.at(part), fits = (x) => x && this.may(x) && (this.cards.get(x)?.role === r || !this.cards.has(x)); this.seats[r] = a === null && !(part && part.by !== "You") ? null : fits(a) ? a : part && part.by !== "You" ? (fits(own) ? own : null) : this.first(r); if (picked?.[r] && this.seats[r]) this.picked[r] = true; }
    this.apply(); this.onChange(); this.trace(song);
  }
  // Someone who plays on the open song and is back on the list gets their seat back. Returns whether anyone did.
  reseat(song) { let any = false; for (const r of ROLES) { const a = !this.seats[r] && this.at(song.parts[r]); if (a && this.may(a) && this.cards.get(a)?.role === r) { this.seats[r] = a; any = true; } } if (any) this.apply(); return any; }
  first(r) { return this.known.find((x) => this.cards.get(x)?.role === r) || null; }
  // The leader's choice for a new song. Seats the visitor chose stay, and a seat the leader left out goes to the first who plays it.
  cast(chosen, keep) { for (const r of ROLES) { if (keep && this.picked[r] && this.in(r)) continue; delete this.picked[r]; this.seats[r] = chosen[r] === null ? null : chosen[r] || this.first(r); } this.apply(); this.onSeats(); this.onChange(); }
  // Reads the card a musician publishes on their own site.
  static async read(address) {
    const mine = OURS.includes(address) && (await ours(address)); if (mine) return structuredClone(mine);
    const u = new URL("musician.json", address), r = await fetch(u, { cache: "no-store", credentials: "omit", signal: AbortSignal.timeout(8000) }); if (r.status === 410) { const d = await r.json().catch(() => ({})), n = String(d.name || "").replace(/[^\w ]/g, "").slice(0, 24); throw Object.assign(new Error(`${n || "That musician"} was deleted.`), { deleted: true, name_: n }); } if (!r.ok) throw Object.assign(new Error("That site has no musician on it."), { gone: r.status === 404 }); const raw = await r.text(); if (raw.length > 60000) throw new Error("That musician's card is too big."); let c; try { c = cleanCard(JSON.parse(raw)); } catch {} if (!c) throw new Error("That site's musician card can't be read."); return c;
  }
  // Finds the musician at an address, without linking them.
  static async look(typed) {
    let u; try { u = new URL(/^https?:\/\//.test(typed.trim()) ? typed.trim() : (/^(localhost|127\.0\.0\.1)(:|\/|$)/.test(typed.trim()) ? "http://" : "https://") + typed.trim()); } catch { throw new Error("That isn't a web address."); } if (u.protocol !== "https:" && !local(u)) throw new Error("The address must start with https.");
    // Accept the site's address, or the address of the network on it.
    const folder = u.origin + u.pathname.replace(/[^/]*\.[a-z]+$/i, "").replace(/\/?$/, "/"), up = u.origin + u.pathname.replace(/\/[^/]*\/?$/, "/"); let at = folder, card; try { card = await Lineup.read(folder); } catch (e) { if (up === folder || e.deleted) throw e; card = await Lineup.read((at = up)); }
    return { address: at, card };
  }
  async link(typed, own) { const { address, card } = await Lineup.look(typed); if (!own && this.full && !this.known.includes(address)) throw new Error(`You have ${this.known.length} musicians, and there's no room for more. Delete or remove one first.`); this.cards.set(address, card); if (!this.known.includes(address)) this.known.push(address); this.save(); this.onChange(); return { address, card }; }
  get full() { return this.known.length >= MOST; }
  // Links a musician whose card is already here, such as one that was just made.
  adopt(address, raw) { const card = cleanCard(raw); if (!card) return null; this.cards.set(address, card); if (!this.known.includes(address)) this.known.push(address); this.save(); this.onChange(); return { address, card }; }
  // The public list, read fresh each time. A musician is only shown while their own site still says they are public.
  static async listed() {
    const get = async (u) => { try { const r = await fetch(u, { cache: "no-store", signal: AbortSignal.timeout(8000) }), l = await r.json(); return Array.isArray(l) ? l : []; } catch { return []; } }, l = (await Promise.all([get("public.json"), REPO ? get(`https://raw.githubusercontent.com/${REPO}/main/musicians.json`) : []])).flat();
    const at = [...new Set(l.filter((x) => typeof x === "string").map((x) => { try { const u = new URL(x); return u.protocol === "https:" || (local(u) && local(location)) ? u.href : null; } catch { return null; } }).filter(Boolean))].slice(0, 300), out = [];
    for (let i = 0; i < at.length; i += 12) out.push(...(await Promise.all(at.slice(i, i + 12).map(async (address) => { try { const card = await Lineup.read(address); return card.public ? { address, card } : null; } catch { return null; } }))).filter(Boolean)); return out;
  }
  // Where a musician on a song lives, if the visitor hasn't linked them: the address the part came with, or one of Backline's own.
  static home(part) { for (const a of [part?.site, SITES[part?.by]]) try { const u = new URL(a); if (u.protocol === "https:" || (local(u) && local(location))) return u.href; } catch {} return null; }
  unlink(address) { const was = { address, at: this.known.indexOf(address), seats: ROLES.filter((r) => this.seats[r] === address) }; this.known = this.known.filter((a) => a !== address); this.unseat(); this.apply(); this.save(); this.onSeats(); this.onChange(); return was; }
  // Puts someone back where they were, on the list and in the open room.
  relink({ address, at, seats }) { if (this.known.includes(address)) return; this.known.splice(at, 0, address); for (const r of seats) if (!this.seats[r]) this.seats[r] = address; this.apply(); this.save(); this.onSeats(); this.onChange(); }
  seat(role, address, picked = true) { if (address && this.cards.get(address)?.role !== role) return false; this.seats[role] = address; this.picked[role] = picked; this.apply(); this.onSeats(); this.onChange(); return true; }
  in(role) { return this.cards.get(this.seats[role]) || null; }
  // A model may add the instrument after the name, as in "Mako (bass)".
  find(name, role) { const want = String(name).replace(/\s*[,([].*$/, "").trim().toLowerCase(), same = this.known.filter((a) => this.cards.get(a)?.name.toLowerCase() === want); return same.find((a) => this.cards.get(a).role === role) || same[0] || null; }
  // What to call someone, even when their site can't be reached.
  title(a) { const u = new URL(a); return this.cards.get(a)?.name || u.pathname.replace(/\//g, "").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()) || u.host; }
  url(role) { const c = this.in(role); return c ? this.seats[role] + c.network : null; }
  // Points the assistant's link slots at the musicians in the seats.
  attach(engine) { this.engine = engine; this.onEngine?.(); this.apply(); this.onChange(); }
  apply() { const n = this.engine?.top?.network; if (!n) return; for (const r of ROLES) { const ref = r + "_seat", url = this.url(r); this.engine._forgetLink?.(this.engine.top.base, n.name, ref); n.setLink(ref, url); if (url) n.linkLabels[url] = `${this.in(r).name}, ${r}`; } }
  label(ref) { const m = /^(\w+)_seat$/.exec(ref || ""), c = m && this.in(m[1]); return c ? `${c.name}, ${m[1]}` : ref; }
  save() { try { localStorage.setItem(KEEP, JSON.stringify({ known: this.known })); } catch {} }
}
