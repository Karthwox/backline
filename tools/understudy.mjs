#!/usr/bin/env node
// Understudy: a stand-in AI model for testing agents. It follows a script instead of thinking, so tests are free, fast and the
// same every time. It speaks the OpenAI chat API, so anything that lets you set a model address can use it.
//
// Usage: npx understudy-llm script.mjs [--port 11500] [--quiet]
//
// A script exports a list of scenes. The first scene whose `agent` and `when` both fit is used.
//   { agent: /You are Rook/, when: /happy/i, turns: [{ hear_song: {} }, { play_part: { bars: 4 } }, "Done."] }
import http from "node:http";
import path from "node:path";
import { realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";

const textOf = (content) =>
  typeof content === "string" ? content : Array.isArray(content) ? content.map((part) => part.text || "").join("") : "";

// A rule can be a pattern, some words, or a function. No rule fits everything.
function fits(rule, text) {
  if (!rule) return true;
  if (typeof rule === "function") return !!rule(text);
  // The g and y flags make a pattern remember where it stopped, which would skip every other match.
  if (rule instanceof RegExp) return new RegExp(rule.source, rule.flags.replace(/[gy]/g, "")).test(text);
  return text.toLowerCase().includes(String(rule).toLowerCase());
}

// Tool names may be shortened: play_part finds website_play_part.
const findTool = (names, want) =>
  names.find((name) => name === want) || names.find((name) => name.endsWith("_" + want)) || names.find((name) => name.includes(want));

/** Works out the reply to one chat request. Returns { content } or { content: null, tool_calls }. */
export function answer(scenes, body) {
  const messages = body.messages || [];
  const system = messages.filter((m) => m.role === "system" || m.role === "developer").map((m) => textOf(m.content)).join("\n");
  const lastUser = messages.map((m) => m.role).lastIndexOf("user");
  const user = textOf(messages[lastUser]?.content);

  const scene = scenes.find((s) => fits(s.agent, system) && fits(s.when, user));
  if (!scene?.turns?.length) return { content: "Understudy: no scene in the script matches this agent and message." };

  // How many times the agent has already spoken since the user did says which turn comes next. The last turn repeats.
  const spoken = messages.slice(lastUser + 1).filter((m) => m.role === "assistant").length;
  const turn = scene.turns[Math.min(spoken, scene.turns.length - 1)];
  if (typeof turn === "string") return { content: turn };

  const names = (body.tools || []).map((tool) => tool.function?.name).filter(Boolean);
  const calls = [];
  for (const [want, args] of Object.entries(turn)) {
    const name = findTool(names, want);
    if (!name) return { content: `Understudy: the script calls "${want}", but this agent was only offered: ${names.join(", ") || "no tools"}.` };
    calls.push({ id: `call_${spoken}_${calls.length}`, type: "function", function: { name, arguments: JSON.stringify(args) } });
  }
  return { content: null, tool_calls: calls };
}

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "*",
  "access-control-allow-private-network": "true",
};

function reply(res, scenes, raw, log) {
  const json = (code, value) => res.writeHead(code, { ...CORS, "content-type": "application/json" }).end(JSON.stringify(value));
  let body;
  try { body = JSON.parse(raw); } catch { return json(400, { error: { message: "The request isn't JSON." } }); }
  let said;
  try { said = answer(scenes, body || {}); } catch (e) { return json(500, { error: { message: `Understudy: the script failed. ${e.message}` } }); }

  const { content, tool_calls } = said;
  log(tool_calls ? "calls " + tool_calls.map((call) => call.function.name).join(", ") : "says  " + content);
  const base = { id: "understudy", created: 0, model: body?.model || "understudy" };
  const finish = tool_calls ? "tool_calls" : "stop";

  if (!body?.stream) {
    const message = { role: "assistant", content, ...(tool_calls ? { tool_calls } : {}) };
    const usage = { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 };
    return json(200, { ...base, object: "chat.completion", choices: [{ index: 0, message, finish_reason: finish }], usage });
  }
  res.writeHead(200, { ...CORS, "content-type": "text/event-stream" });
  const send = (delta, finish_reason) =>
    res.write(`data: ${JSON.stringify({ ...base, object: "chat.completion.chunk", choices: [{ index: 0, delta, finish_reason }] })}\n\n`);
  send({ role: "assistant", content: content || "", ...(tool_calls ? { tool_calls: tool_calls.map((call, index) => ({ index, ...call })) } : {}) }, null);
  send({}, finish);
  res.end("data: [DONE]\n\n");
}

/** Starts the stand-in model on this computer. Resolves to a Node http.Server; port 0 picks a free port. */
export function serve(scenes, { port = 11500, log = () => {} } = {}) {
  const server = http.createServer((req, res) => {
    if (req.method === "OPTIONS") return res.writeHead(204, CORS).end();
    if (req.method === "GET") return res.writeHead(200, { ...CORS, "content-type": "application/json" }).end(JSON.stringify({ object: "list", data: [{ id: "understudy", object: "model" }] }));
    let raw = "";
    req.setEncoding("utf8");
    req.on("data", (chunk) => (raw += chunk));
    req.on("end", () => reply(res, scenes, raw, log));
  });
  return new Promise((resolve, reject) => server.once("error", reject).listen(port, "127.0.0.1", () => resolve(server)));
}

const isMain = () => { try { return import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href; } catch { return false; } };
if (isMain()) {
  const [, , file, ...rest] = process.argv;
  if (!file || file.startsWith("-")) {
    console.error("Usage: understudy-llm script.mjs [--port 11500] [--quiet]");
    process.exit(1);
  }
  const port = rest.includes("--port") ? Number(rest[rest.indexOf("--port") + 1]) : 11500;
  const scenes = (await import(pathToFileURL(path.resolve(file)).href)).default;
  if (!Array.isArray(scenes)) {
    console.error(`${file} should export a list of scenes: export default [...]`);
    process.exit(1);
  }
  await serve(scenes, { port, log: rest.includes("--quiet") ? () => {} : console.log });
  console.log(`Understudy is reading ${scenes.length} ${scenes.length === 1 ? "scene" : "scenes"}. Model address: http://localhost:${port}/v1`);
}
