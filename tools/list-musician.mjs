#!/usr/bin/env node
// Adds a musician to the public list, musicians.json, after a person has approved the request.
// Usage: REQUEST="text with the musician's address" node tools/list-musician.mjs [--remove]
import { readFile, writeFile } from "node:fs/promises"; import { cleanCard } from "../shared/card.js";
const file = new URL("../musicians.json", import.meta.url), out = process.argv.includes("--remove"), stop = (m) => { console.error(m); process.exit(1); };
const found = /https:\/\/[^\s<>"')\]]+/.exec(process.env.REQUEST || ""); if (!found) stop("No https address in the request."); let u; try { u = new URL(found[0]); } catch { stop("That address can't be read."); }
u.hash = u.search = ""; const at = u.origin + u.pathname.replace(/[^/]*\.[a-z]+$/i, "").replace(/\/?$/, "/"), list = JSON.parse(await readFile(file, "utf8"));
if (!out) { if (/^(localhost|[\d.]+|\[.*)$/.test(u.hostname) || !u.hostname.includes(".")) stop("That address isn't on the public web."); let card; try { const r = await fetch(at + "musician.json", { redirect: "error", signal: AbortSignal.timeout(15000) }); card = cleanCard(JSON.parse((await r.text()).slice(0, 60000))); } catch (e) { stop(`${at} has no musician that can be read. ${e.message}`); } if (!card) stop("That site's musician card can't be read."); if (!card.public) stop(`${card.name}'s owner hasn't ticked Public and saved yet.`); console.log(`${card.name}, ${card.role}`); }
const next = list.filter((x) => x !== at); if (!out) next.push(at); await writeFile(file, JSON.stringify(next, null, 2) + "\n"); console.log(`${out ? "Removed" : "Listed"} ${at}. ${next.length} on the list.`);
