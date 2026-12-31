#!/usr/bin/env node
// Make a musician from the command line: a website with one agent that plays one instrument. The "Create a musician" form does the same.
// Usage: node tools/new-musician.mjs --name Tide --role bass --style "Slow reggae bass, lots of space" --likes "Songs under 90 bpm" --wont "Play slap" [--line "..."] [--sound finger] [--no-adverts]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"; import path from "node:path"; import { newCard, assemble, keyOf } from "../shared/starter.js";
const a = {}, v = process.argv.slice(2); for (let i = 0; i < v.length; i++) if (v[i].startsWith("--")) a[v[i].slice(2)] = v[i + 1] && !v[i + 1].startsWith("--") ? v[++i] : true;
try {
  const root = path.join(import.meta.dirname, ".."), home = path.join(root, "dist/room"), card = newCard({ ...a, terms: { credit: a.credit || a.name, adverts: !a["no-adverts"] } }), dir = path.join(process.cwd(), keyOf(card.name));
  for (const [p, b] of await assemble(card, JSON.parse(readFileSync(path.join(home, "starter/index.json"), "utf8")), async (p) => new Uint8Array(readFileSync(path.join(home, p))))) { mkdirSync(path.dirname(path.join(dir, p)), { recursive: true }); writeFileSync(path.join(dir, p), b); }
  console.log(`${card.name}'s website is in ${dir}. Upload the folder to any web host, or try it here:\n  node ${path.relative(process.cwd(), path.join(root, "tools/serve.mjs"))} ${keyOf(card.name)} 8099\nThen paste its address under "Your band".`);
} catch (e) { console.error(e.message); process.exit(1); }
