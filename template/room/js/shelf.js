// The visitor's rehearsal rooms, kept in this browser. Each room holds one song, with its line-up and its rehearsal.
// The ready-made rooms are only written down once the visitor changes something in them.
import { EXAMPLES } from "./examples.js";
import { readSong, ROLES } from "./score.js";
const LIST = "backline-rooms-1", ROOM = "backline-room-", OLD = "backline-1", READY = Object.fromEntries(EXAMPLES.map((s, i) => [`start-${i + 1}`, s]));
// Where storage is blocked, rooms last until the page closes.
const held = new Map(); let works = true; try { localStorage.setItem("backline-try", "1"); localStorage.removeItem("backline-try"); } catch { works = false; }
const store = works ? localStorage : { getItem: (k) => held.get(k) ?? null, setItem: (k, v) => held.set(k, v), removeItem: (k) => held.delete(k) };
const load = (k) => { try { return JSON.parse(store.getItem(k) || "null"); } catch { return null; } };
export class Shelf {
  constructor() {
    this.lasts = works;
    const l = load(LIST), at = (x) => typeof x === "string" && /^[\w-]{1,60}$/.test(x); this.fresh = !l; this.ids = Array.isArray(l?.ids) ? [...new Set(l.ids.filter(at))] : Object.keys(READY); this.you = ["none", ...ROLES].includes(l?.you) ? l.you : null;
    // The one song that earlier versions kept becomes a room of its own.
    if (!l) { const o = load(OLD); if (o?.song?.id && !/^example-/.test(o.song.id) && Object.keys(o.song.parts || {}).length) { const id = Shelf.id(); if (this.put(id, o)) this.ids.unshift(id); } this.keep(); }
  }
  static id() { return "room-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  // Another tab may have changed the list since. Each change is made to the newest one.
  sync() { const l = load(LIST); if (Array.isArray(l?.ids)) this.ids = [...new Set(l.ids.filter((x) => typeof x === "string" && /^[\w-]{1,60}$/.test(x)))]; }
  watch(on) { addEventListener("storage", (e) => { if (e.key === LIST) { this.sync(); on(null); } else if (e.key?.startsWith(ROOM)) on(e.key.slice(ROOM.length), !e.newValue); }); }
  keep() { if (this.shut) return false; try { store.setItem(LIST, JSON.stringify({ ids: this.ids, you: this.you })); return true; } catch { return false; } }
  has(id) { return this.ids.includes(id); }
  add(id, after) { this.sync(); if (this.has(id)) return; const i = this.ids.indexOf(after); if (i < 0) this.ids.unshift(id); else this.ids[i] = id; this.keep(); }
  // Everything that was saved goes through the same checks as a song from outside.
  get(id) {
    const k = load(ROOM + id), s = (x) => { const r = x && readSong(x); return r?.ok ? r.song : null; }, ready = READY[id] && structuredClone(READY[id]);
    if (k?.song) { const song = s(k.song); if (song) { const before = k.after && s(k.before), after = before && s(k.after), pair = after ? { before, after, song: k.first ? before : after } : { song }, p = k.prev && this.old(k.prev, s); return { ...pair, mine: Array.isArray(k.mine?.notes) && ROLES.includes(k.mine.role) ? k.mine : null, seats: k.seats, picked: k.picked, prev: p, chat: this.chat(k.chat), saved: true }; } }
    if (!ready) return null; const { after, ...song } = ready; return after ? { song, before: song, after } : { song };
  }
  // The band leader's conversation in this room, as text.
  chat(l) { return (Array.isArray(l) ? l : []).filter((m) => (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string").slice(-24).map((m) => ({ role: m.role, content: m.content.slice(0, 4000) })); }
  old(k, s) { const song = s(k.song), before = song && k.after && s(k.before), after = before && s(k.after); return song ? (after ? { before, after, song: k.first ? before : after } : { song }) : null; }
  put(id, state) { if (this.shut) return false; const t = JSON.stringify(state); try { if (store.getItem(ROOM + id) !== t) store.setItem(ROOM + id, t); return true; } catch { return false; } }
  // Taking a room away can be undone until the next one goes.
  remove(id) { this.sync(); const at = this.ids.indexOf(id); if (at < 0) return; this.gone = { id, at, raw: store.getItem(ROOM + id) }; this.ids.splice(at, 1); try { store.removeItem(ROOM + id); } catch {} this.keep(); }
  undo() { const g = this.gone; if (!g) return; this.sync(); this.ids.splice(g.at, 0, g.id); if (g.raw) try { store.setItem(ROOM + g.id, g.raw); } catch {} this.gone = null; this.keep(); return g.id; }
  // Rooms as plain data, for a file. Ready-made rooms are left out unless something in them changed.
  pack() { return this.ids.map((id) => [id, load(ROOM + id)]).filter(([id, s]) => s?.song && (!READY[id] || this.changed(id, s))).map(([id, s]) => ({ id, ...s })); }
  // One room, for a file of its own.
  one(id) { const s = load(ROOM + id); return s?.song ? { id, ...s } : null; }
  changed(id, s) { const r = READY[id], plain = (x) => JSON.stringify([x.title, x.tempo, x.feel, x.desk || {}, x.volume || {}, x.parts]); return !!s.mine || !!s.prev || !!s.chat?.length || plain(s.song) !== plain(readSong(r).song) && plain(s.song) !== plain(readSong({ ...r.after, id: r.id }).song || r); }
  unpack(list) {
    this.sync(); const t = { added: 0, same: 0, bad: 0, full: 0 }, here = new Set(this.ids.map((id) => { const s = load(ROOM + id); return s && JSON.stringify(s.song); }));
    for (const x of [...list].reverse()) { const { id: _, ...s } = x || {}, r = s.song && readSong(s.song); if (!r?.ok) { t.bad++; continue; } if (here.has(JSON.stringify(s.song))) { t.same++; continue; } const id = Shelf.id(); if (!this.put(id, s)) { t.full++; break; } this.ids.unshift(id); t.added++; } this.keep(); return t;
  }
  missing() { return Object.keys(READY).filter((id) => !this.has(id)); }
  refill() { this.sync(); this.ids.push(...this.missing()); this.keep(); }
}
