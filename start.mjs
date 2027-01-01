// Runs the band on this computer, each site at its own address. Usage: node start.mjs [--understudy]
import path from "node:path"; import http from "node:http"; import { existsSync, readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { serve } from "./tools/serve.mjs"; import { pace } from "./tools/pacer.mjs"; import { serve as understudy } from "./tools/understudy.mjs"; import { cleanCard, okName, NAMES } from "./shared/card.js"; import { newCard, assemble, keyOf } from "./shared/starter.js";
const root = import.meta.dirname, ROOM = "http://127.0.0.1:8080", say = (t) => () => { console.error(t); };
// address -> [folder being served, key]. Musicians made on this computer live in mine/, and keep their address.
const homes = {}, open = async (folder, port, key, host = "localhost") => { const server = await serve(folder, port, host); if (key) homes[`http://localhost:${port}`] = [folder, key, server]; };
for (const [d, port, key] of [["room", 8080], ["bass", 8081, "mako"], ["drums", 8082, "rook"], ["jazz", 8083, "juniper"], ["guitar", 8084, "cinder"], ["keys", 8085, "wren"]]) await open(path.join(root, "dist", d), port, key, d === "room" ? "127.0.0.1" : "localhost").catch(() => { console.error(`The ${d} site couldn't start. Is port ${port} already in use?`); process.exit(1); });
const mine = path.join(root, "mine"), list = path.join(mine, "addresses.json"), ports = existsSync(list) ? JSON.parse(readFileSync(list, "utf8")) : {};
// Deleted musicians: address -> name. Their addresses are never given to anyone else, so an old song never credits somebody new.
const buried = path.join(mine, "deleted.json"), gone = existsSync(buried) ? JSON.parse(readFileSync(buried, "utf8")) : {};
async function make(raw, port) {
  const card = newCard(raw), key = keyOf(card.name), dir = path.join(mine, key); if (ports[key] || Object.values(homes).some(([, k]) => k === key)) throw new Error(`There is already a musician called ${card.name}. Pick another name.`);
  const home = path.join(root, "dist/room"), files = await assemble(card, JSON.parse(readFileSync(path.join(home, "starter/index.json"), "utf8")), async (p) => new Uint8Array(readFileSync(path.join(home, p)))); for (const [p, b] of files) { const to = path.join(dir, p); mkdirSync(path.dirname(to), { recursive: true }); writeFileSync(to, b); }
  for (let at = port || 8087; at < 8500; at++) { if (Object.values(ports).includes(at) || at === 8090 || Object.hasOwn(gone, `http://localhost:${at}/`)) continue; try { await open(dir, at, key); ports[key] = at; writeFileSync(list, JSON.stringify(ports, null, 2)); return `http://localhost:${at}/`; } catch {} } throw new Error("No free address left on this computer.");
}
// Takes a musician made on this computer away for good: the website, the folder and the address.
const own = (at) => !!at && at[0].startsWith(mine + path.sep) && at[1] !== "tide";
function remove(address) {
  const from = new URL(address).origin, at = Object.hasOwn(homes, from) && homes[from]; if (Object.hasOwn(gone, from + "/")) return; if (!own(at)) throw new Error("That musician isn't yours to delete.");
  const [dir, key, server] = at; let name = key; try { name = JSON.parse(readFileSync(path.join(dir, "musician.json"), "utf8")).name; } catch {}
  try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch (e) { if (existsSync(path.join(dir, "musician.json"))) throw new Error(`${name}'s folder is in use by another program. Close it and try again.`); }
  gone[from + "/"] = name; writeFileSync(buried, JSON.stringify(gone, null, 2)); delete ports[key]; writeFileSync(list, JSON.stringify(ports, null, 2)); delete homes[from]; server.close(); server.closeAllConnections?.();
}
// Musicians made earlier get this version's page and tools. What their owner decided, in musician.json, is never touched.
async function refresh(key) {
  const dir = path.join(mine, key), own = JSON.parse(readFileSync(path.join(dir, "musician.json"), "utf8"));
  const home = path.join(root, "dist/room"), files = await assemble(newCard(own), JSON.parse(readFileSync(path.join(home, "starter/index.json"), "utf8")), async (p) => new Uint8Array(readFileSync(path.join(home, p))), key);
  for (const [p, b] of files) { const to = path.join(dir, p); if (p === "musician.json") continue; if (existsSync(to) && Buffer.compare(readFileSync(to), Buffer.from(b)) === 0) continue; mkdirSync(path.dirname(to), { recursive: true }); writeFileSync(to, b); }
}
for (const key of Object.keys(ports)) if (existsSync(path.join(mine, key, "musician.json"))) await refresh(key).catch((e) => console.error(`${key} kept its older version: ${e.message}`));
for (const [key, port] of Object.entries(ports)) if (existsSync(path.join(mine, key))) await open(path.join(mine, key), port, key).catch(say(`${key} couldn't start. Is port ${port} already in use?`));
// Tide is a guest who isn't linked to the band. Paste http://localhost:8086 under "Your band" to try linking.
if (!ports.tide) await make({ name: "Tide", role: "bass", line: "Slow water, deep bass.", style: "Slow reggae and dub bass. Long notes, big gaps, and the first beat often left empty. Warm finger sound, always behind the beat.", likes: "Songs under 100 bpm, and leaving the first beat empty", wont: "Play fast eighth notes", sound: "finger" }, 8086).catch((e) => console.error(e.message));
await pace().catch(say("Pacer couldn't start. Is port 11600 in use?"));
if (process.argv.includes("--understudy")) await understudy((await import("./tools/backline-script.mjs")).default).catch(say("The stand-in model couldn't start. Is port 11500 in use?"));
// Saving. A musician's own page may change its own card, and the rehearsal room may create musicians. Nobody else may write.
http.createServer((q, r) => {
  const from = q.headers.origin, home = Object.hasOwn(homes, from) && homes[from], deleting = q.url === "/delete" && (from === ROOM || own(home)), asking = q.url === "/own" && q.method === "GET" && home, creating = from === ROOM && q.url === "/create", debut = from === ROOM && q.url === "/piece", listing = from === ROOM && q.url === "/mine" && q.method === "GET", ok = home || creating || debut || listing || deleting, h = ok ? { "access-control-allow-origin": from, "access-control-allow-headers": "content-type", "access-control-allow-methods": "PUT, POST", vary: "Origin", "content-type": "application/json" } : {};
  if (!ok) return r.writeHead(403).end(); if (q.method === "OPTIONS") return r.writeHead(204, h).end(); if (asking) return r.writeHead(200, h).end(JSON.stringify({ own: own(home) })); if (listing) return r.writeHead(200, h).end(JSON.stringify({ deleted: gone, made: Object.entries(ports).filter(([k]) => k !== "tide" && existsSync(path.join(mine, k, "musician.json"))).map(([, p]) => `http://localhost:${p}/`) })); if (q.method !== (creating ? "POST" : "PUT")) return r.writeHead(405, h).end();
  let raw = ""; q.on("data", (d) => { raw += d; if (raw.length > 60000) q.destroy(); }); q.on("end", async () => {
    try {
      if (creating) { const address = await make(JSON.parse(raw)); return r.writeHead(200, h).end(JSON.stringify({ address })); }
      // The room may delete a musician made here. A musician's own page may delete only itself.
      if (deleting) { remove(from === ROOM ? JSON.parse(raw).address : from + "/"); return r.writeHead(200, h).end("{}"); }
      // The room may save a new musician's first piece, for musicians made on this computer that have none yet.
      if (debut) { const { address, showcase, again } = JSON.parse(raw), at = Object.hasOwn(homes, new URL(address).origin) && homes[new URL(address).origin]; if (!at || !at[0].startsWith(mine)) throw new Error("That musician isn't yours to change."); const f = path.join(at[0], "musician.json"), old = JSON.parse(readFileSync(f, "utf8")); if (old.showcase && !again) throw new Error("They already have a piece."); const c = cleanCard({ ...old, showcase }); if (!c?.showcase) throw new Error("That can't be played."); writeFileSync(f, JSON.stringify(c, null, 2) + "\n"); return r.writeHead(200, h).end("{}"); }
      const file = path.join(home[0], "musician.json"), now = JSON.parse(readFileSync(file, "utf8")), sent = JSON.parse(raw); if (sent.name !== now.name && !okName(String(sent.name || ""))) throw new Error(NAMES); const c = cleanCard({ ...sent, showcase: sent.showcase || now.showcase, role: now.role, network: now.network }); if (!c) throw new Error("That can't be saved."); const out = JSON.stringify(c, null, 2) + "\n"; writeFileSync(file, out);
      if (!home[0].startsWith(mine)) { mkdirSync(path.join(root, "saved"), { recursive: true }); writeFileSync(path.join(root, "saved", home[1] + ".json"), out); } r.writeHead(200, h).end("{}");
    } catch (e) { r.writeHead(400, h).end(JSON.stringify({ reason: e.message })); }
  });
}).on("error", say("Saving and creating musicians is off: port 8090 is in use.")).listen(8090, "127.0.0.1");
if (process.argv.includes("--understudy")) console.log("Stand-in model: in AI model settings, set the router address to http://localhost:11500/v1, the model to understudy and the key to understudy.");
console.log("Real AI: paste your OpenRouter, Google AI Studio or Groq key in AI model settings and press Save and start. Each request shows up here.");
console.log(`The band is up. Open ${ROOM}\nPress Ctrl+C to stop.`);
