#!/usr/bin/env node
// Puts the whole band online on your own Cloudflare account, or updates it. Usage: node tools/publish.mjs
// Needs: npx wrangler login, and the storage id in server/wrangler.toml. It builds into online/, so the copy on this computer keeps working.
import { spawnSync } from "node:child_process"; import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs"; import os from "node:os"; import path from "node:path";
const root = path.join(import.meta.dirname, ".."), list = path.join(root, "origins.online.json"), stop = (m) => { console.error("\n" + m); process.exit(1); };
const SITES = { room: ["backline-band", "room"], mako: ["backline-mako", "bass"], rook: ["backline-rook", "drums"], juniper: ["backline-juniper", "jazz"], cinder: ["backline-cinder", "guitar"], wren: ["backline-wren", "keys"] };
const wrangler = (args, { cwd = root, read = false, env = {} } = {}) => { const r = spawnSync("npx --yes wrangler " + args, { cwd, shell: true, encoding: "utf8", stdio: ["inherit", read ? "pipe" : "inherit", "inherit"], env: { ...process.env, ...env } }); if (r.status !== 0) stop(`Cloudflare's tool stopped at: wrangler ${args.split(" ").slice(0, 3).join(" ")}\nNothing is broken. Fix what it says above, then run this again.${read && r.stdout ? "\n" + r.stdout.slice(0, 1500) : ""}`); return r.stdout || ""; };
if (/PASTE_THE_ID/.test(readFileSync(path.join(root, "server/wrangler.toml"), "utf8"))) stop("The storage id is missing from server/wrangler.toml. See server/README.md.");
const homes = () => { const t = wrangler("pages project list --json", { read: true }), at = t.indexOf("["); let all; try { all = JSON.parse(t.slice(at, t.lastIndexOf("]") + 1)); } catch { stop("Couldn't read the list of your sites:\n" + t.slice(0, 1500)); } return Object.fromEntries(all.map((p) => [p["Project Name"], /[\w-]+\.pages\.dev/.exec(p["Project Domains"] || "")?.[0]])); };
console.log("1 of 4. Setting up six site addresses"); let have = homes();
const missing = Object.values(SITES).filter(([name]) => !(name in have)); for (const [name] of missing) wrangler(`pages project create ${name} --production-branch main`); if (missing.length) have = homes();
const saved = existsSync(list) ? JSON.parse(readFileSync(list, "utf8")) : {}, origins = { ...Object.fromEntries(Object.entries(SITES).map(([k, [name]]) => [k, have[name] ? "https://" + have[name] : stop(`${name} has no address yet. Run this again in a minute.`)])), ...(saved.musicians && { musicians: saved.musicians }), repo: saved.repo || "Karthwox/backline" };
const build = () => { writeFileSync(list, JSON.stringify(origins, null, 2) + "\n"); const r = spawnSync(process.execPath, ["build.mjs", "origins.online.json", "online"], { cwd: root, encoding: "utf8" }); if (r.status !== 0) stop("The build stopped:\n" + (r.stderr || r.stdout)); };
console.log("\n2 of 4. Putting the musicians' server online"); build(); const note = path.join(os.tmpdir(), `backline-${process.pid}.json`);
wrangler(`deploy --var ROOM:${origins.room}/`, { cwd: path.join(root, "server"), env: { WRANGLER_OUTPUT_FILE_PATH: note } });
const host = existsSync(note) ? /https:\/\/[\w.-]+\.workers\.dev/.exec(readFileSync(note, "utf8"))?.[0] : null; rmSync(note, { force: true });
if (!host && !origins.musicians) stop('The server is online, but its address couldn\'t be read. Copy the https://...workers.dev address printed above into origins.online.json as "musicians", then run this again.');
if (host && host !== origins.musicians) { origins.musicians = host; build(); }
console.log("\n3 of 4. Uploading the six sites"); for (const [name, dir] of Object.values(SITES)) { console.log("\n" + name); wrangler(`pages deploy online/${dir} --project-name ${name} --branch main --commit-dirty=true`); }
console.log("\n4 of 4. Checking that they answer"); let bad = 0;
for (const [k, u] of Object.entries(origins)) { if (k === "repo") continue; const at = u + (k === "musicians" ? "/admin" : "/agent-manifest.json"); let ok = false; for (let i = 0; i < 8 && !ok; i++) { ok = await fetch(at, { signal: AbortSignal.timeout(15000) }).then((r) => r.ok, () => false); if (!ok) await new Promise((r) => setTimeout(r, 5000)); } if (!ok) bad++; console.log(`${ok ? "online " : "waiting"}  ${u}/`); }
console.log(bad ? "\nNew addresses can take a few minutes. Open the waiting ones in a browser shortly." : `\nThe band is online: ${origins.room}/`);
