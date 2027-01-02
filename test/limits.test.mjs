// An owner can set hard limits. The musician's own site counts the notes, whatever the agent says.
import test from "node:test"; import assert from "node:assert/strict";
import { actionsOf, owner } from "./helpers.mjs";
import { EXAMPLES } from "../shared/examples.js";
const song = (role) => { const s = structuredClone(EXAMPLES[0]); delete s.parts[role]; return s; }, sent = (role, change) => { const p = structuredClone(EXAMPLES[0].parts[role]); change?.(p); return { sections: p.sections, say: "Here.", notes: [] }; };
test("a musician who never plays fills: the part goes back once, then the site takes the fills out", async () => {
  owner.drums = { manner: { never: ["fills"] } }; const a = await actionsOf("drums"), score = song("drums"), args = sent("drums");
  const first = await a.play_part.execute(args, { slyData: { score } }); assert.equal(first.ok, false); assert.match(first.reason, /drum fills, which you never play/);
  const second = await a.play_part.execute(args, { slyData: { score, ...first.sly_data } }); assert.equal(second.ok, true); assert.ok(second.sly_data.drums_part.sections.every((s) => !s.fill || s.fill === "none"));
});
