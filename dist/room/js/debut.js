// A musician writes a short piece of their own: as soon as they are made, or when someone presses New showcase on their page. It is their own agent's instructions, read from their own website,
// run once on the visitor's model. The page checks the piece the way their site would, then saves it on their site.
import { loadTabByokSetup } from "../runtime/byok.js"; import { pieceSchema, readPiece } from "./writing.js"; import { mannerText } from "./manner.js"; import { cleanCard } from "./card.js";
const KEEP = "http://localhost:8090/piece", NAME = "website_make_showcase", $ = (id) => document.getElementById(id);
const model = () => { const t = loadTabByokSetup(), router = (t.router || $("ns-router")?.value || "").replace(/\/$/, ""), m = t.model || $("ns-model")?.value || ""; return t.key && router && m ? { ...t, router, model: m } : null; };
export const ready = () => !!model();
// A website made seconds ago can take a moment to answer everywhere, so it gets a few tries.
async function instructions(address, card) { let r = null; for (let i = 0; i < 6; i++) { r = await fetch(new URL(`${card.network}.network.json`, address), { cache: "no-store", signal: AbortSignal.timeout(8000) }).catch(() => null); if (r?.ok) break; await new Promise((ok) => setTimeout(ok, 5000)); } if (!r?.ok) throw new Error("their website didn't answer"); const n = await r.json(), find = (x) => (x && typeof x === "object" ? (typeof x.instructions === "string" ? x.instructions : Object.values(x).map(find).find(Boolean)) : null), t = find(n); if (!t) throw new Error("their website didn't answer"); return t; }
// Writes it and saves it on their site. Returns the finished card, or throws with a reason in plain words.
export const debut = async (address, card, edit) => save(address, await write(address, card), edit, !!card.showcase);
// Writes it, and leaves saving to whoever asked. `want` is a visitor's wish, which the musician answers in their own way.
export async function write(address, card, want = "") {
  const m = model(); if (!m) throw new Error("no key"); const role = card.role, about = { name: card.name, plays: role, how_you_play: card.style, you_like: card.likes, you_wont: card.wont, ...mannerText(role, card.manner), sounds: card.sounds, your_usual_sound: card.sound }, tool = { type: "function", function: { name: NAME, description: `Write a short piece for ${role} alone that shows how you like to play. You choose everything.`, parameters: pieceSchema(role) } };
  const messages = [{ role: "system", content: await instructions(address, card) }, { role: "user", content: `Make a showcase. ${card.showcase ? `Your last one was called "${card.showcase.plan.title}". Write a different one, with another key, tempo and feel.` : "You have just joined, and this is the first thing anyone will hear from you."}${want ? ` A visitor asked for this: "${want.replace(/["\n]/g, " ").slice(0, 120)}". Take the idea and play it your way. Keep to what you never play.` : ""} website_about_me says:\n${JSON.stringify({ about_you: about })}\nCall ${NAME} now.` }]; let force = true, last = "", spare = null;
  // If they are asked to try again and don't, the first piece is used with the notes they never play taken out.
  for (let i = 0; i < 4; i++) {
    const r = await fetch(m.router + "/chat/completions", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + m.key }, body: JSON.stringify({ model: m.model, messages, tools: [tool], ...(force ? { tool_choice: { type: "function", function: { name: NAME } } } : {}) }), signal: AbortSignal.timeout(90000) });
    if (!r.ok) { if (r.status === 400 && force) { force = false; continue; } if (spare) break; throw new Error(r.status === 429 ? "the AI's free limit is used up for now" : "the AI model didn't answer"); }
    const msg = (await r.json()).choices?.[0]?.message, call = msg?.tool_calls?.[0]; if (!call) { if (spare) break; if (force) force = false; messages.push({ role: "assistant", content: msg?.content || "I'll write it." }, { role: "user", content: `Call ${NAME} with the piece.` }); continue; }
    let a = null; try { a = JSON.parse(call.function.arguments); } catch {} const p = readPiece(card, a, !spare); if (p.ok) return { ...card, showcase: p.piece }; last = p.reason; if (p.off) { const q = readPiece(card, a, false); if (q.ok) spare = q.piece; } messages.push({ role: "assistant", content: msg.content || null, tool_calls: [call] }, { role: "tool", tool_call_id: call.id, content: JSON.stringify({ ok: false, reason: p.reason }) });
  }
  if (spare) return { ...card, showcase: spare }; throw new Error("what they wrote couldn't be played");
}
async function save(address, card, edit, again) {
  const c = cleanCard(card); if (!c?.showcase) throw new Error("what they wrote couldn't be played");
  const r = edit ? await fetch(new URL("musician.json", address), { method: "PUT", headers: { "content-type": "application/json", "x-edit-key": edit }, body: JSON.stringify({ first: true, again, showcase: c.showcase }) }) : await fetch(KEEP, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ address, again, showcase: c.showcase }) });
  if (!r.ok) throw new Error("their website couldn't save it"); return c;
}
