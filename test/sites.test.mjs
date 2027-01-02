// Every site is a complete agentic website of its own.
import test from "node:test"; import assert from "node:assert/strict"; import path from "node:path"; import { readdir, readFile } from "node:fs/promises";
import { SITES, dist, root, read, json } from "./helpers.mjs";
const ALL = { room: "backline_room", ...SITES };
for (const [site, network] of Object.entries(ALL)) {
  test(`${site}: publishes an agent network, a manifest and the runtime`, async () => {
    const net = await json(site, network + ".network.json"), m = await json(site, "agent-manifest.json");
    assert.ok(net.tools[0].function && net.tools[0].instructions, "the first agent can be called and has instructions");
    assert.ok(JSON.stringify(m.networks).includes(network)); assert.ok((await readdir(path.join(dist, site, "runtime"))).length > 3);
  });
  test(`${site}: runs the challenge's runtime without changes`, async () => {
    const from = path.join(root, "kit/runtime"); for (const f of await readdir(from, { recursive: true, withFileTypes: true })) { if (!f.isFile()) continue; const at = path.join(f.parentPath, f.name); assert.ok((await readFile(at)).equals(await readFile(path.join(dist, site, "runtime", path.relative(from, at)))), path.relative(from, at)); }
  });
}
test("the score crosses sites as private data, and nothing else is let through", async () => {
  const room = (await json("room", "backline_room.network.json")).tools.find((t) => t.name === "band_leader");
  assert.deepEqual(room.allow.to_downstream.sly_data, ["score"]); assert.deepEqual(room.allow.from_downstream.sly_data, ["bass_part", "drums_part", "guitar_part", "keys_part"]);
  for (const [site, network] of Object.entries(SITES)) { const a = (await json(site, network + ".network.json")).tools[0], role = network.split("_")[1]; assert.deepEqual(a.allow.to_upstream.sly_data, [role + "_part"]); }
});
test("each seat in the band is a link to another website", async () => {
  const seats = (await json("room", "links.json")).networks.backline_room, home = new Set(Object.values(seats).map((u) => new URL(u).origin)); assert.equal(Object.keys(seats).length, 4); assert.equal(home.size, 4, "four musicians, four websites");
});
test("the home page carries its musicians' cards, so it contacts nobody before the visitor agrees", async () => { const cards = await json("room", "cards.json"); for (const site of Object.keys(SITES)) { const c = await json(site, "musician.json"); assert.equal(cards[c.name].name, c.name); } });
test("no AI key is in any page or script", async () => { for (const site of Object.keys(ALL)) for (const f of await readdir(path.join(dist, site), { recursive: true })) if (/\.(js|html|json|hocon)$/.test(f) && !f.startsWith("runtime")) assert.doesNotMatch(await read(site, f), /\b(sk-[A-Za-z0-9_-]{20,}|AIza[\w-]{30,}|gsk_\w{30,})/, `${site}/${f}`); });
