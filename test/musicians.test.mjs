// What another website gets when it calls a musician, and what the musician's own site refuses to let through.
import test from "node:test"; import assert from "node:assert/strict";
import { SITES, actionsOf } from "./helpers.mjs";
import { EXAMPLES } from "../shared/examples.js";
const song = (role) => { const s = structuredClone(EXAMPLES[0]); delete s.parts[role]; return s; }, sent = (role, change) => { const p = structuredClone(EXAMPLES[0].parts[role]); change?.(p); return { sections: p.sections, say: "Here.", notes: [] }; };
for (const [site, network] of Object.entries(SITES)) {
  const role = network.split("_")[1];
  test(`${network}: any website can send a song and get a part back`, async () => {
    const a = await actionsOf(site); assert.deepEqual(Object.keys(a).sort(), ["about_me", "hear_song", "keep_part", "play_part"]);
    for (const x of Object.values(a)) { assert.equal(x.effect, "read"); assert.deepEqual(x.callerOrigins, ["*"]); }
    const score = song(role), heard = await a.hear_song.execute({}, { slyData: { score } }); assert.equal(heard.about_you.plays, role); assert.deepEqual(heard.sections, score.sections.map((s) => s.name));
    const r = await a.play_part.execute(sent(role), { slyData: { score } }); assert.equal(r.ok, true, r.reason); assert.equal(r.sly_data[role + "_part"].songId, score.id);
    assert.ok(!("sections" in r), "the notes come back as private data, not in the text the model reads");
  });
  test(`${network}: a part that doesn't fit the song is refused with a reason`, async () => {
    const a = await actionsOf(site), score = song(role), r = await a.play_part.execute(sent(role, (p) => p.sections.splice(1)), { slyData: { score } }); assert.equal(r.ok, false); assert.ok(r.reason.length > 10); assert.ok(!r.sly_data);
  });
}
test("a musician who says yes in rehearsal but changes nothing gets the part back once", async () => {
  const a = await actionsOf("bass"), score = { ...structuredClone(EXAMPLES[0]), rehearsal: true }; score.parts.drums.notes = [{ to: "bass", kind: "ask", text: "Fewer notes in the Riff?", by: "Rook" }];
  const args = { say: "Sure.", notes: [{ to: "drums", kind: "yes", text: "Yes, fewer notes in the Riff." }] }, first = await a.keep_part.execute(args, { slyData: { score } }); assert.equal(first.ok, false); assert.match(first.reason, /You said yes/);
  const second = await a.keep_part.execute(args, { slyData: { score, ...first.sly_data } }); assert.equal(second.ok, true);
});
