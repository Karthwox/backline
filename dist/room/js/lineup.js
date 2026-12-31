// The musicians the visitor has linked, and who sits in each seat of the open room. Every one is a musician's own website. The links
// are kept in this browser, and each room keeps its own seats. The site's published defaults are in links.json.
import { cleanCard } from "./card.js";
import { ROLES } from "./score.js";
import { SITES, STARTERS, REPO } from "./sites.js";
const KEEP = "backline-band-1", local = (u) => ["localhost", "127.0.0.1"].includes(u.hostname);
export class Lineup {
  constructor(onChange, onSeats = () => {}) { this.onChange = onChange; this.onSeats = onSeats; this.cards = new Map(); this.known = STARTERS.map((n) => SITES[n]); this.seats = Object.fromEntries(ROLES.map((r) => [r, null])); this.picked = {}; this.ready = this.start(); }
  async start() {
    let kept = null; try { kept = JSON.parse(localStorage.getItem(KEEP) || "null"); } catch {}
    if (Array.isArray(kept?.known)) this.known = kept.known.filter((x) => typeof x === "string").slice(0, 40);
    await Promise.all(this.known.map(async (a) => { try { this.cards.set(a, await Lineup.read(a)); } catch (e) { console.warn(`${a} could not be reached`, e.message); } }));
    this.settled = true; this.sit(...(this.want || []));
  }
  // Seats the band for a room: whoever sat there last, else whoever plays on its song, else the first musician for that instrument.
  sit(kept, picked, song) { this.want = [kept, picked, song]; if (!this.settled) return; this.picked = {}; for (const r of ROLES) { const a = kept?.[r], by = song?.parts[r]?.by, own = by && this.find(by); this.seats[r] = a === null ? null : this.cards.get(a)?.role === r ? a : this.cards.get(own)?.role === r ? own : this.known.find((x) => this.cards.get(x)?.role === r) || null; if (picked?.[r]) this.picked[r] = true; } this.apply(); this.onChange(); }
  // Reads the card a musician publishes on their own site.
  static async read(address) {
    const u = new URL("musician.json", address), r = await fetch(u, { cache: "no-store", credentials: "omit", signal: AbortSignal.timeout(8000) }); if (!r.ok) throw Object.assign(new Error("That site has no musician on it."), { gone: r.status === 404 }); const raw = await r.text(); if (raw.length > 60000) throw new Error("That musician's card is too big."); let c; try { c = cleanCard(JSON.parse(raw)); } catch {} if (!c) throw new Error("That site's musician card can't be read."); return c;
  }
  // Finds the musician at an address, without linking them.
  static async look(typed) {
    let u; try { u = new URL(/^https?:\/\//.test(typed.trim()) ? typed.trim() : (/^(localhost|127\.0\.0\.1)(:|\/|$)/.test(typed.trim()) ? "http://" : "https://") + typed.trim()); } catch { throw new Error("That isn't a web address."); } if (u.protocol !== "https:" && !local(u)) throw new Error("The address must start with https.");
    // Accept the site's address, or the address of the network on it.
    const folder = u.origin + u.pathname.replace(/[^/]*\.[a-z]+$/i, "").replace(/\/?$/, "/"), up = u.origin + u.pathname.replace(/\/[^/]*\/?$/, "/"); let at = folder, card; try { card = await Lineup.read(folder); } catch (e) { if (up === folder) throw e; card = await Lineup.read((at = up)); }
    return { address: at, card };
  }
  async link(typed) { const { address, card } = await Lineup.look(typed); this.cards.set(address, card); if (!this.known.includes(address)) this.known.push(address); this.save(); this.onChange(); return { address, card }; }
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
  unlink(address) { const was = { address, at: this.known.indexOf(address), seats: ROLES.filter((r) => this.seats[r] === address) }; this.known = this.known.filter((a) => a !== address); for (const r of ROLES) if (this.seats[r] === address) this.seats[r] = null; this.apply(); this.save(); this.onSeats(); this.onChange(); return was; }
  // Puts someone back where they were, on the list and in the open room.
  relink({ address, at, seats }) { if (this.known.includes(address)) return; this.known.splice(at, 0, address); for (const r of seats) if (!this.seats[r]) this.seats[r] = address; this.apply(); this.save(); this.onSeats(); this.onChange(); }
  seat(role, address, picked = true) { if (address && this.cards.get(address)?.role !== role) return false; this.seats[role] = address; this.picked[role] = picked; this.apply(); this.onSeats(); this.onChange(); return true; }
  in(role) { return this.cards.get(this.seats[role]) || null; }
  find(name) { return this.known.find((a) => this.cards.get(a)?.name.toLowerCase() === String(name).trim().toLowerCase()) || null; }
  url(role) { const c = this.in(role); return c ? this.seats[role] + c.network : null; }
  // Points the assistant's link slots at the musicians in the seats.
  attach(engine) { this.engine = engine; this.onEngine?.(); this.apply(); this.onChange(); }
  apply() { const n = this.engine?.top?.network; if (!n) return; for (const r of ROLES) { const ref = r + "_seat", url = this.url(r); this.engine._forgetLink?.(this.engine.top.base, n.name, ref); n.setLink(ref, url); if (url) n.linkLabels[url] = `${this.in(r).name}, ${r}`; } }
  label(ref) { const m = /^(\w+)_seat$/.exec(ref || ""), c = m && this.in(m[1]); return c ? `${c.name}, ${m[1]}` : ref; }
  save() { try { localStorage.setItem(KEEP, JSON.stringify({ known: this.known })); } catch {} }
}
