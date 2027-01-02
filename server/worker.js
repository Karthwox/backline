// Hosts musicians that visitors create. Each one gets its own address on this server, with the same files as any musician's website,
// and only the card (musician.json) is stored for each. Runs on Cloudflare Workers with one KV namespace.
import INDEX from "../dist/musicians/index.json";
import { newCard, keyOf } from "../shared/starter.js";
import { cleanCard, okName, NAMES } from "../shared/card.js";
const TYPE = { html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", mjs: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8", json: "application/json; charset=utf-8", hocon: "text/plain; charset=utf-8", txt: "text/plain; charset=utf-8", wasm: "application/wasm", woff2: "font/woff2", svg: "image/svg+xml" };
const OPEN = { "access-control-allow-origin": "*", "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin" };
const FEW = { hour: 6, day: 15, all: 150 }, BIG = 60000, DAY = 86400;
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join(""), hash = async (t) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)));
const same = (a, b) => { if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const json = (v, status = 200, h = {}) => new Response(JSON.stringify(v), { status, headers: { ...OPEN, "content-type": TYPE.json, "cache-control": "no-store", ...h } });
class No extends Error { constructor(m, status = 400) { super(m); this.status = status; } }
async function body(q) { if (Number(q.headers.get("content-length")) > BIG) throw new No("That's too big.", 413); const t = await q.text(); if (t.length > BIG) throw new No("That's too big.", 413); try { return JSON.parse(t); } catch { throw new No("That can't be read."); } }
// Counts what one visitor made lately, without keeping their address: only a scrambled form of it, for a day at most.
async function allow(env, ip) {
  const now = new Date(), day = now.toISOString().slice(0, 10), who = (await hash(`${ip}|${day}|${env.ADMIN_KEY || "local"}`)).slice(0, 24), marks = [[`n:h:${who}:${now.getUTCHours()}`, FEW.hour, 3700], [`n:d:${who}`, FEW.day, DAY + 60], [`n:all:${day}`, FEW.all, DAY + 60]], seen = await Promise.all(marks.map(([k]) => env.MUSICIANS.get(k)));
  marks.forEach(([, most], i) => { if (Number(seen[i] || 0) >= most) throw new No(i === 2 ? "Too many musicians were made today. Try again tomorrow, or download the website and host it yourself." : "You've made a lot of musicians. Try again later.", 429); });
  await Promise.all(marks.map(([k, , ttl], i) => env.MUSICIANS.put(k, String(Number(seen[i] || 0) + 1), { expirationTtl: ttl })));
}
// A deleted musician leaves a note with their name on it. It tells bands that they are gone for good, and keeps anyone else from getting the
// same address, so an old song never credits somebody new.
const bury = (env, key, name) => env.MUSICIANS.put("m:" + key, JSON.stringify({ gone: name || key, on: new Date().toISOString().slice(0, 10) }), { metadata: { gone: 1 } });
const gone = (saved, path) => (path === "index.html" ? new Response(`<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Deleted</title><body style="font:20px/1.5 system-ui,sans-serif;background:#17132a;color:#f4f1ff;margin:0;display:grid;place-items:center;min-height:100vh"><p style="padding:24px">${String(saved.gone).replace(/[^\w ]/g, "")} was deleted by the person who made them.`, { status: 410, headers: { ...OPEN, "content-type": TYPE.html, "cache-control": "no-store" } }) : json({ deleted: true, name: saved.gone, reason: `${saved.gone} was deleted.` }, 410));
async function create(q, env, url) {
  const card0 = await body(q); let card; try { card = newCard(card0); } catch (e) { throw new No(e.message); } await allow(env, q.headers.get("cf-connecting-ip") || "local");
  // The address is the name and three random characters. The storage can't check and write in one step, so if two people picked the same name
  // at the same moment, a plain name could give both the same address.
  const base = keyOf(card.name).slice(0, 24), tag = () => [...crypto.getRandomValues(new Uint8Array(3))].map((b) => "23456789abcdefghjkmnpqrstuvwxyzz"[b % 32]).join(""); let key = `${base}_${tag()}`; for (let i = 0; await env.MUSICIANS.get("m:" + key); i++) { if (i > 40) throw new No("That name is very popular. Pick another."); key = `${base}_${tag()}`; }
  const edit = hex(crypto.getRandomValues(new Uint8Array(18))); card.network = `${key}_${card.role}`; await env.MUSICIANS.put("m:" + key, JSON.stringify({ card, edit: await hash(edit), made: new Date().toISOString().slice(0, 10) }), { metadata: { n: card.name, r: card.role } }); return json({ address: `${url.origin}/${key}/`, edit, card }, 201);
}
async function change(q, env, key, saved) {
  if (!same(await hash(q.headers.get("x-edit-key") || ""), saved.edit)) throw new No("That edit link isn't right for this musician.", 403);
  if (q.method === "DELETE") { await bury(env, key, saved.card.name); return json({ ok: true }); }
  // A first piece comes on its own, and never replaces one. A page that was open before it arrived can't wipe it out either.
  const b = await body(q), was = saved.card; if (!b || typeof b !== "object") throw new No("That can't be read."); if (b.first) { if (was.showcase && !b.again) throw new No("They already have a piece.", 409); } else if (b.name !== was.name && !okName(String(b.name || ""))) throw new No(NAMES);
  const card = cleanCard({ ...(b.first ? was : b), showcase: b.showcase || was.showcase, role: saved.card.role, network: saved.card.network }); if (!card) throw new No("That can't be saved."); await env.MUSICIANS.put("m:" + key, JSON.stringify({ ...saved, card }), { metadata: { n: card.name, r: card.role } }); return json({ ok: true });
}
// For the person who runs this server.
async function admin(q, env, name) {
  if (!env.ADMIN_KEY || !same(await hash(q.headers.get("x-admin-key") || ""), await hash(env.ADMIN_KEY))) throw new No("Not allowed.", 403);
  if (q.method === "DELETE" && name) { const was = JSON.parse((await env.MUSICIANS.get("m:" + name)) || "null"); if (was && !was.gone) await bury(env, name, was.card.name); return json({ ok: true }); }
  const out = []; let cursor; do { const l = await env.MUSICIANS.list({ prefix: "m:", cursor }); out.push(...l.keys.filter((k) => !k.metadata?.gone).map((k) => ({ key: k.name.slice(2), name: k.metadata?.n, role: k.metadata?.r }))); cursor = l.list_complete ? null : l.cursor; } while (cursor && out.length < 5000); return json(out);
}
const FILES = Object.fromEntries(Object.entries(INDEX).map(([role, l]) => [role, new Map(l)]));
async function site(env, key, path, url, q) {
  const saved = JSON.parse((await env.MUSICIANS.get("m:" + key)) || "null"); if (!saved) return null; if (saved.gone) return gone(saved, path); if (path === "musician.json") return q.method === "GET" || q.method === "HEAD" ? json(saved.card) : change(q, env, key, saved);
  if (q.method !== "GET" && q.method !== "HEAD") throw new No("Not allowed.", 405); const mark = `${key}_${saved.card.role}`, own = path.startsWith(mark) ? "zznewcomer_" + saved.card.role + path.slice(mark.length) : path, from = FILES[saved.card.role].get(own); if (!from) return new Response("Not found", { status: 404, headers: OPEN });
  const a = await env.ASSETS.fetch(new URL("/" + from, url.origin)); if (!a.ok) return new Response("Not found", { status: 404, headers: OPEN }); const ext = path.split(".").pop().toLowerCase(), h = { ...OPEN, "content-type": TYPE[ext] || "application/octet-stream", "cache-control": /^(runtime|fonts)\//.test(path) ? "public, max-age=86400" : "public, max-age=300" };
  if (path === "runtime/sandbox-worker.js") h["content-security-policy"] = "default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'";
  if (!/^(html|js|json|hocon)$/.test(ext) || path.startsWith("runtime/")) return new Response(a.body, { headers: h });
  const name = saved.card.name.replace(/[^A-Za-z0-9 ]/g, "") || "Musician"; let t = (await a.text()).replaceAll("zznewcomer", key).replaceAll("Zznewcomer", name); if (path === "js/me.js") t = t.replace("export const ME = {", "export const ME = { hosted: true,"); return new Response(t, { headers: h });
}
export default {
  async fetch(q, env) {
    const url = new URL(q.url), room = env.ROOM || "", from = q.headers.get("origin");
    if (q.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...OPEN, "access-control-allow-methods": "GET, HEAD, POST, PUT, DELETE", "access-control-allow-headers": "content-type, x-edit-key, x-admin-key", "access-control-max-age": "86400" } });
    try {
      if (url.pathname === "/") return Response.redirect(room || "https://example.com", 302);
      if (url.pathname === "/api/musicians" && q.method === "POST") { if (room && from !== new URL(room).origin) throw new No("Musicians are made in Backline.", 403); return await create(q, env, url); }
      const ad = /^\/api\/musicians(?:\/([a-z0-9_]{1,40}))?$/.exec(url.pathname); if (ad) return await admin(q, env, ad[1]); if (url.pathname === "/admin") return await env.ASSETS.fetch(new URL("/admin.html", url.origin));
      const m = /^\/([a-z0-9_]{1,40})(\/.*)?$/.exec(url.pathname); if (m) { if (!m[2]) return Response.redirect(`${url.origin}/${m[1]}/${url.search}`, 301); let p; try { p = decodeURIComponent(m[2].slice(1)); } catch { throw new No("That address can't be read."); } if (!p || p.endsWith("/")) p += "index.html"; const r = await site(env, m[1], p, url, q); if (r) return q.method === "HEAD" ? new Response(null, r) : r; }
      return new Response("There is no musician here.", { status: 404, headers: { ...OPEN, "content-type": TYPE.txt } });
    } catch (e) { if (!(e instanceof No)) console.error(e); return json({ reason: e instanceof No ? e.message : "Something went wrong on the server. Try again." }, e.status || 500); }
  },
};
