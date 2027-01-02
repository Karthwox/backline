import { readFile } from "node:fs/promises"; import test from "node:test"; import assert from "node:assert/strict"; import { execFileSync } from "node:child_process"; import path from "node:path";
import { root } from "./helpers.mjs"; import { EXAMPLES } from "../shared/examples.js"; import { readSong, report } from "../shared/score.js"; import { toMidi } from "../shared/midi.js";
test("the seven ready-made songs are complete and can be read back", () => { assert.equal(EXAMPLES.length, 7); for (const s of EXAMPLES) { assert.equal(Object.keys(s.parts).length, 4, s.title); assert.equal(readSong(JSON.parse(JSON.stringify(s))).song?.title, s.title); } });
test("a broken song file is refused", () => { for (const x of [null, {}, [], "song", { title: "x", sections: "no" }, { title: "x", parts: { bass: 1 } }]) assert.ok(!readSong(x)?.ok); });
test("the together score puts every real song above copied, repeated and shifted parts", () => { assert.match(execFileSync(process.execPath, [path.join(root, "tools/test-score.mjs")], { encoding: "utf8" }), /^PASS/m); });
test("a song exports as a MIDI file", () => { const b = Buffer.from(toMidi(EXAMPLES[0])); assert.equal(b.subarray(0, 4).toString(), "MThd"); assert.ok(b.length > 1000); });
test("the same song always gets the same score", () => { for (const s of EXAMPLES) assert.equal(report(s).together, report(structuredClone(s)).together); });
test("the song the live site wrote with a real model loads, and each part names its own website", async () => {
  const room = JSON.parse(await readFile(path.join(root, "docs/lazy-afternoon.json"), "utf8")).rooms[0], { song } = readSong(room.song); assert.equal(song.title, "Lazy Afternoon"); assert.equal(new Set(Object.values(song.parts).map((p) => new URL(p.site).origin)).size, 4); assert.equal(report(song).together, 96);
});
