// The server that hosts musicians visitors create. It runs here with its storage in memory.
import test from "node:test"; import assert from "node:assert/strict"; import path from "node:path"; import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"; import { tmpdir } from "node:os"; import { pathToFileURL } from "node:url";
import { dist, root } from "./helpers.mjs";
const ROOM = "https://room.example/", AT = "https://musicians.example", dir = await mkdtemp(path.join(tmpdir(), "backline-")), file = path.join(dir, "worker.mjs");
await writeFile(file, (await readFile(path.join(root, "server/worker.js"), "utf8")).replace(/import INDEX from "[^"]+";/, `const INDEX = ${await readFile(path.join(dist, "musicians/index.json"), "utf8")};`).replace(/from "\.\.\/shared\/([\w.]+)"/g, (_, f) => `from ${JSON.stringify(pathToFileURL(path.join(root, "shared", f)).href)}`));
const worker = (await import(pathToFileURL(file))).default; test.after(() => rm(dir, { recursive: true, force: true }));
function server() {
  const kept = new Map(), env = { ROOM, ADMIN_KEY: "only-for-this-test", MUSICIANS: { get: async (k) => kept.get(k) ?? null, put: async (k, v) => void kept.set(k, v), list: async ({ prefix }) => ({ keys: [...kept.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }) }, ASSETS: { fetch: async (u) => readFile(path.join(dist, "musicians", new URL(u).pathname)).then((b) => new Response(b), () => new Response("", { status: 404 })) } };
  return { kept, call: (at, method = "GET", body, headers = {}) => worker.fetch(new Request(at.startsWith("http") ? at : AT + at, { method, headers: { origin: new URL(ROOM).origin, ...headers }, body: body && JSON.stringify(body) }), env) };
}
const TIDE = { name: "Tide", role: "bass", line: "Slow water.", style: "Long round notes with lots of space.", likes: "Slow songs", wont: "Play slap" };
test("a new musician gets a working website at an address of their own", async () => {
  const s = server(), r = await s.call("/api/musicians", "POST", TIDE), made = await r.json(); assert.equal(r.status, 201); assert.match(made.address, /^https:\/\/musicians\.example\/tide_\w{3}\/$/);
  const page = await s.call(made.address); assert.equal(page.status, 200); assert.match(await page.text(), /Tide/);
  const net = await (await s.call(made.address + made.address.split("/")[3] + "_bass.network.json")).json(); assert.match(net.tools[0].instructions, /Tide/); assert.ok(![...s.kept.values()].some((v) => v.includes(made.edit)), "the private edit key is never stored as it is");
});
test("only the private edit link can change or delete a musician", async () => {
  const s = server(), { edit, address } = await (await s.call("/api/musicians", "POST", TIDE)).json(), at = address + "musician.json"; assert.equal((await s.call(at, "PUT", TIDE, { "x-edit-key": "wrong" })).status, 403); assert.equal((await s.call(at, "DELETE", null, { "x-edit-key": "wrong" })).status, 403);
  assert.equal((await s.call(at, "PUT", { ...TIDE, line: "Deep water." }, { "x-edit-key": edit })).status, 200); assert.equal((await (await s.call(at)).json()).line, "Deep water.");
});
test("a deleted musician's address says so, and nobody gets it again", async () => {
  const s = server(), { edit, address } = await (await s.call("/api/musicians", "POST", TIDE)).json(); await s.call(address + "musician.json", "DELETE", null, { "x-edit-key": edit }); assert.equal((await s.call(address)).status, 410);
  assert.notEqual((await (await s.call("/api/musicians", "POST", TIDE)).json()).address, address);
});
test("two people who pick the same name at the same moment get a musician each", async () => {
  const s = server(), made = await Promise.all([1, 2, 3].map(async () => (await s.call("/api/musicians", "POST", TIDE)).json())); assert.equal(new Set(made.map((m) => m.address)).size, 3);
  for (const m of made) assert.equal((await s.call(m.address + "musician.json", "PUT", { ...TIDE, line: "Mine." }, { "x-edit-key": m.edit })).status, 200);
});
test("musicians can't be made from other websites, or more than six an hour", async () => {
  const s = server(); assert.equal((await s.call("/api/musicians", "POST", TIDE, { origin: "https://elsewhere.example" })).status, 403);
  const all = []; for (let i = 0; i < 7; i++) all.push((await s.call("/api/musicians", "POST", TIDE)).status); assert.deepEqual(all, [201, 201, 201, 201, 201, 201, 429]);
});
test("the admin list needs the admin key", async () => { const s = server(); assert.equal((await s.call("/api/musicians")).status, 403); assert.equal((await s.call("/api/musicians", "GET", null, { "x-admin-key": "only-for-this-test" })).status, 200); });
