#!/usr/bin/env node
// Pacer: sits on your computer between an app with several agents and a free AI plan. Free plans allow few requests a minute, and
// a group of agents can use those up on one task. Pacer spaces requests out, waits and retries when the provider is busy, and
// moves to another free model when it can. Your key passes straight through and is never stored or printed.
//
// Usage: npx pacer-llm [--port 11600] [--origin https://my-site.example] [--provider name,https://api.example.com/v1,20]
// Then set the app's model address to http://localhost:11600/openrouter/v1 (or /google/v1, /groq/v1), and the model to auto.
import http from "node:http";
import { realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";

// `perMinute` stays one under each free plan's limit. `auto` lists the models to use when the app asks for "auto", best first.
// `shared` means the limit counts for the whole account, not for each model.
export const PROVIDERS = {
  openrouter: { base: "https://openrouter.ai/api/v1", perMinute: 19, shared: true },
  google: { base: "https://generativelanguage.googleapis.com/v1beta/openai", perMinute: 14, auto: ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"] },
  groq: { base: "https://api.groq.com/openai/v1", perMinute: 9, auto: ["openai/gpt-oss-120b", "openai/gpt-oss-20b"] },
};
const PATIENCE = 80_000; // How long one request may wait in all.
const TRIES = 12;
const SLOW = 12_000; // A model slower than this goes to the back of the line for five minutes.

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const isLocal = (origin) => /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);

// OpenRouter's free models that accept tools, largest context first.
async function freeModels(base) {
  const { data = [] } = await (await fetch(base + "/models", { signal: AbortSignal.timeout(15_000) })).json();
  const free = data.filter((m) => /:free$/.test(m.id) && m.supported_parameters?.includes("tools") && (m.context_length || 0) >= 16_000);
  if (!free.length) throw new Error("OpenRouter lists no free model with tools right now.");
  return free.sort((a, b) => (b.context_length || 0) - (a.context_length || 0)).map((m) => m.id);
}

/** Starts Pacer on this computer. Resolves to a Node http.Server; port 0 picks a free port. */
export function pace({ port = 11600, hosts = PROVIDERS, origins = [], log = console.log, window = 60_000 } = {}) {
  const sent = {}; // When recent requests went out, for each limit.
  const busy = {}; // Until when a model should be left alone.
  const slow = {}; // Until when a model counts as slow.
  const found = {}; // Free models that were looked up.
  let total = 0;

  const slot = (name, model) => (hosts[name].shared ? name : `${name} ${model}`);
  const recent = (name, model) => (sent[slot(name, model)] = (sent[slot(name, model)] || []).filter((at) => Date.now() - at < window));
  // Milliseconds until this limit has room again.
  const untilRoom = (name, model) => {
    const times = recent(name, model), { perMinute } = hosts[name];
    return times.length < perMinute ? 0 : times[times.length - perMinute] + window - Date.now();
  };
  // Waits for room and takes it. Checking and taking happen together, so two requests can't take the same place.
  async function takeTurn(name, model, signal) {
    while (!signal.aborted) {
      const wait = untilRoom(name, model);
      if (wait <= 0) return void sent[slot(name, model)].push(Date.now());
      await sleep(Math.min(1000, wait + 20));
    }
  }
  async function spareModels(name) {
    if (hosts[name].auto) return hosts[name].auto;
    if (name !== "openrouter") return [];
    if (!found[name]) {
      found[name] = await freeModels(hosts[name].base);
      log(`Free models that can use tools: ${found[name].length}`);
    }
    return found[name];
  }

  // Sends one chat request, however long that takes within reason. `out` writes the answer or the failure.
  async function chat(name, raw, headers, signal, out) {
    let body;
    try { body = JSON.parse(raw); } catch { return out.fail(400, "The request isn't JSON."); }
    const wanted = String(body.model || "").replace(/^models\//, "");
    const auto = !wanted || wanted === "auto";
    // Someone who picked a paid OpenRouter model gets that model and no other.
    const maySwap = auto || name !== "openrouter" || /:free$/.test(wanted);
    const spares = maySwap ? await spareModels(name).catch((e) => { if (auto) throw e; return []; }) : [];
    let models = [...new Set([...(auto ? [] : [wanted]), ...spares])];
    if (!models.length) return out.fail(400, `Pacer has no models to pick from for ${name}. Name one instead of "auto".`);

    const restOf = (model) => Math.max(0, (busy[`${name} ${model}`] || 0) - Date.now(), untilRoom(name, model));
    const cost = (model) => restOf(model) + (slow[`${name} ${model}`] > Date.now() ? 8000 : 0);
    const deadline = Date.now() + PATIENCE;
    let last = "The provider is busy.", status = 429;

    for (let tries = 0; tries < TRIES && Date.now() < deadline && !signal.aborted; tries++) {
      const model = [...models].sort((a, b) => cost(a) - cost(b))[0], id = `${name} ${model}`;
      for (let until = Date.now() + Math.min(restOf(model), 20_000); Date.now() < until && !signal.aborted; ) await sleep(Math.min(500, until - Date.now()));
      await takeTurn(name, model, signal);
      if (signal.aborted) break;

      const started = Date.now();
      const res = await fetch(hosts[name].base + "/chat/completions", { method: "POST", headers, body: JSON.stringify({ ...body, model }), signal });
      total++;
      if (res.ok) {
        await out.pass(res);
        const took = Date.now() - started;
        if (took > SLOW) slow[id] = Date.now() + 300_000;
        return log(`#${total} ${model} answered in ${(took / 1000).toFixed(1)} s${took > SLOW && models.length > 1 ? ", which is slow, so the next ones go to another model" : ""}`);
      }

      const text = await res.text();
      status = res.status;
      try { const { error } = JSON.parse(text); last = error?.metadata?.raw || error?.message || last; } catch {}
      last = String(last).slice(0, 300);
      log(`#${total} ${model} said ${status}: ${last.slice(0, 120)}`);

      if (status === 401 || status === 403) return out.fail(status, last);
      if (status === 429 && /per.?day|daily/i.test(text)) {
        models = models.filter((m) => m !== model);
        if (hosts[name].shared || !models.length) return out.fail(429, `Today's free requests are used up. ${last}`);
        busy[id] = Date.now() + 3_600_000;
        continue;
      }
      // A request the provider won't take from this model may still suit another one.
      if (status !== 429 && status < 500 && models.length < 2) return out.fail(status, last);
      const wait = Number(res.headers.get("retry-after")) * 1000 || (models.length > 1 ? 45_000 : 6000);
      busy[id] = Date.now() + wait;
    }
    if (signal.aborted) throw new Error("aborted");
    out.fail(status, `Still busy after waiting. ${last}`);
  }

  const server = http.createServer(async (req, res) => {
    // Only pages on this computer, and the ones you name, may use Pacer. Programs send no origin and may too.
    const origin = req.headers.origin || "";
    if (origin && !isLocal(origin) && !origins.includes(origin)) return res.writeHead(403).end();
    const cors = {
      ...(origin ? { "access-control-allow-origin": origin } : {}),
      "access-control-allow-headers": req.headers["access-control-request-headers"] || "*",
      "access-control-allow-methods": "GET, POST",
      "access-control-allow-private-network": "true",
      vary: "Origin",
    };
    if (req.method === "OPTIONS") return res.writeHead(204, cors).end();

    const json = (code, value) => res.writeHead(code, { ...cors, "content-type": "application/json" }).end(JSON.stringify(value));
    const fail = (code, message) => json(code, { error: { message } });
    const pass = async (from) => {
      res.writeHead(200, { ...cors, "content-type": from.headers.get("content-type") || "application/json" });
      for await (const chunk of from.body) res.write(chunk);
      res.end();
    };
    const [, name, what] = /^\/([\w-]+)\/v1\/(models|chat\/completions)$/.exec(req.url.split("?")[0]) || [];
    if (!name || !Object.hasOwn(hosts, name)) return fail(404, `Use ${Object.keys(hosts).map((h) => `/${h}/v1`).join(", ")}.`);
    if (req.method !== (what === "models" ? "GET" : "POST")) return fail(405, "Use GET for models and POST for chat.");

    // When the app gives up on a request, so does Pacer, so nothing is spent on an answer nobody waits for.
    const gone = new AbortController();
    res.on("close", () => { if (!res.writableFinished) gone.abort(); });
    const headers = { "content-type": "application/json", ...(req.headers.authorization ? { authorization: req.headers.authorization } : {}) };
    try {
      if (what === "models") {
        const from = await fetch(hosts[name].base + "/models", { headers, signal: gone.signal });
        if (!from.ok) return fail(from.status, "The provider didn't accept that key.");
        return json(200, { object: "list", data: [{ id: "auto", object: "model" }, ...((await from.json()).data || [])] });
      }
      let raw = "";
      req.setEncoding("utf8");
      for await (const chunk of req) raw += chunk;
      await chat(name, raw, headers, gone.signal, { fail, pass });
    } catch (e) {
      if (gone.signal.aborted) return log("The app gave up on a request, so it was dropped.");
      if (res.headersSent) return res.destroy();
      fail(502, `Pacer couldn't reach the provider: ${e.message}`);
    }
  });
  return new Promise((resolve, reject) => server.once("error", reject).listen(port, "127.0.0.1", () => resolve(server)));
}

const isMain = () => { try { return import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href; } catch { return false; } };
if (isMain()) {
  const args = process.argv.slice(2), all = (flag) => args.flatMap((a, i) => (a === flag && args[i + 1] ? [args[i + 1]] : []));
  if (args.includes("--help")) {
    console.log("Usage: pacer-llm [--port 11600] [--origin https://my-site.example] [--provider name,https://api.example.com/v1,20]");
    process.exit(0);
  }
  const hosts = { ...PROVIDERS };
  for (const p of all("--provider")) {
    const [name, base, perMinute] = p.split(",");
    if (!/^[\w-]+$/.test(name) || !/^https?:\/\//.test(base || "") || !(perMinute > 0)) { console.error(`Can't read --provider ${p}. Write name,address,requests-a-minute.`); process.exit(1); }
    hosts[name] = { base: base.replace(/\/$/, ""), perMinute: Number(perMinute) };
  }
  const port = Number(all("--port")[0] || 11600);
  await pace({ port, hosts, origins: all("--origin").map((o) => o.replace(/\/$/, "")) });
  console.log(`Pacer is on. Set the app's model address to one of these, and the model to auto:\n${Object.keys(hosts).map((h) => `  http://localhost:${port}/${h}/v1`).join("\n")}`);
}
