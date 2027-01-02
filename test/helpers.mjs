// The tests use the built sites in dist/, the same files that go online. Run `node build.mjs` first if you changed anything.
import { readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
export const root = path.join(import.meta.dirname, ".."), dist = path.join(root, "dist");
export const SITES = { bass: "mako_bass", drums: "rook_drums", jazz: "juniper_drums", guitar: "cinder_guitar", keys: "wren_keys" };
export const read = (...p) => readFile(path.join(dist, ...p), "utf8"), json = async (...p) => JSON.parse(await read(...p));
// A site reads its own musician.json with fetch. Here that comes from disk, and a test can change what the owner set.
export const owner = {};
globalThis.fetch = async (u) => { const f = fileURLToPath(u), card = JSON.parse(await readFile(f, "utf8")); return Response.json({ ...card, ...owner[path.basename(path.dirname(f))] }); };
export async function actionsOf(site, file = "bridge/bridge-actions.js") { const all = {}; (await import(pathToFileURL(path.join(dist, site, file)))).registerActions({ register: (a) => (all[a.name] = a) }); return all; }
