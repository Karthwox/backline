// Makes a complete website for a new musician out of the starter files. Works in the browser (as a zip to download) and in Node.
import { cleanCard, okName, NAMES } from "./card.js";
import { SOUNDS } from "./score.js";
const enc = new TextEncoder(), dec = new TextDecoder();
export const keyOf = (name) => String(name).trim().toLowerCase().replace(/ +/g, "_");
export function newCard(c) {
  const name = String(c?.name || "").trim().replace(/ +/g, " "); if (!okName(name)) throw new Error(NAMES); if (!String(c.style || "").trim()) throw new Error("Say how they play.");
  const card = cleanCard({ ...c, name, network: `${keyOf(name)}_${c.role}`, line: c.line || `${name} plays ${c.role}.`, sounds: c.sounds || (SOUNDS[c.role] || []).join(", ") }); if (!card) throw new Error("Pick an instrument."); return card;
}
// The key is the address, which stays the same when a musician is renamed. read(path) gives the bytes of a file in the starter's home. Returns [path, bytes] for every file of the new site.
export async function assemble(card, index, read, key = keyOf(card.name)) {
  const swap = (t) => t.replaceAll("zznewcomer", key).replaceAll("Zznewcomer", card.name), out = [];
  for (const [path, from] of index[card.role]) { let b = await read(from); if (/\.(json|hocon|html|js)$/.test(path) && !path.startsWith("runtime/")) b = enc.encode(swap(dec.decode(b))); out.push([swap(path), b]); }
  out.push(["musician.json", enc.encode(JSON.stringify(card, null, 2) + "\n")]); return out;
}
const TABLE = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), crc = (b) => { let c = ~0; for (const x of b) c = TABLE[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
export function zip(files, folder) {
  const parts = [], dir = []; let at = 0; const le = (...v) => { const b = new Uint8Array(v.reduce((a, [, n]) => a + n, 0)), d = new DataView(b.buffer); let i = 0; for (const [x, n] of v) { n === 2 ? d.setUint16(i, x, true) : d.setUint32(i, x, true); i += n; } return b; };
  for (const [path, b] of files) { const name = enc.encode(`${folder}/${path}`), c = crc(b), core = [[20, 2], [0x800, 2], [0, 2], [0, 2], [0x5c21, 2], [c, 4], [b.length, 4], [b.length, 4], [name.length, 2], [0, 2]], h = le([0x04034b50, 4], ...core); parts.push(h, name, b); dir.push(le([0x02014b50, 4], [20, 2], ...core, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]), name); at += h.length + name.length + b.length; }
  const size = dir.reduce((a, b) => a + b.length, 0); return new Blob([...parts, ...dir, le([0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [size, 4], [at, 4], [0, 2])], { type: "application/zip" });
}
export async function starterZip(c) { const card = newCard(c), home = new URL("../", import.meta.url), get = async (p) => { const r = await fetch(new URL(p, home)); if (!r.ok) throw new Error("The starter files couldn't be loaded."); return new Uint8Array(await r.arrayBuffer()); }; const index = JSON.parse(dec.decode(await get("starter/index.json"))); return zip(await assemble(card, index, get), keyOf(card.name)); }
