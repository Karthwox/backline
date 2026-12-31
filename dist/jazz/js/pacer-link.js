// Free AI plans are often busy. This looks after requests to OpenRouter, Google AI Studio and Groq for the whole page: when a free
// model is busy it waits or moves to another one, so a song isn't lost. Other providers and paid models are left alone.
// On this computer the requests go through Pacer (tools/pacer.mjs) when it is running, which does the same and shows a log.
const ROUTES = {
  openrouter: { base: "https://openrouter.ai/api/v1/", free: /:free$/ },
  google: { base: "https://generativelanguage.googleapis.com/v1beta/openai/", free: /^gemini.*flash/, spare: ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"] },
  groq: { base: "https://api.groq.com/openai/v1/", free: /./, spare: ["openai/gpt-oss-120b", "openai/gpt-oss-20b"] },
};
const direct = window.fetch.bind(window), here = ["localhost", "127.0.0.1"].includes(location.hostname), busy = {}, slow = {};
const nap = (ms, signal) => new Promise((ok, no) => { const t = setTimeout(ok, ms); signal?.addEventListener("abort", () => { clearTimeout(t); no(signal.reason); }, { once: true }); });
// OpenRouter's free models that can use tools, largest context first. Asked once, only when the chosen one is busy.
const spares = async (r) => (r.spare ||= await direct(r.base + "models").then((x) => x.json()).then((d) => d.data.filter((m) => /:free$/.test(m.id) && m.supported_parameters?.includes("tools") && (m.context_length || 0) >= 16000).sort((a, b) => b.context_length - a.context_length).map((m) => m.id).slice(0, 8)).catch(() => []));
async function patient(name, route, url, options) {
  const body = JSON.parse(options.body), want = String(body.model || "").replace(/^models\//, ""), signal = options.signal, rest = (m) => Math.max(0, (busy[m] || 0) - Date.now()), order = (m) => rest(m) + (slow[m] > Date.now() ? 8000 : 0);
  if (!route.free.test(want)) return direct(url, options);
  let list = [want, ...(route.spare || []).filter((m) => m !== want)], last;
  for (let i = 0; i < 10 && list.length; i++) {
    const model = [...list].sort((a, b) => order(a) - order(b))[0]; if (rest(model)) await nap(Math.min(rest(model), 20000), signal);
    const t = Date.now(), x = await direct(url, { ...options, body: JSON.stringify({ ...body, model }) });
    if (x.ok) { if (Date.now() - t > 12000) slow[model] = Date.now() + 300000; return x; }
    const text = await x.text(); last = new Response(text, { status: x.status, headers: x.headers }); const day = x.status === 429 && /per.?day|daily/i.test(text);
    if (x.status === 401 || x.status === 403 || (day && name === "openrouter")) return last;
    if (day || x.status === 404 || (x.status === 400 && model !== want)) { list = list.filter((m) => m !== model); continue; }
    if (x.status !== 429 && x.status < 500) return last;
    if (list.length < 2) list = [want, ...(await spares(route)).filter((m) => m !== want)];
    busy[model] = Date.now() + (Number(x.headers.get("retry-after")) * 1000 || (list.length > 1 ? 45000 : 6000));
  }
  return last;
}
window.fetch = async (url, options) => {
  const [name, route] = (typeof url === "string" && url.endsWith("/chat/completions") && typeof options?.body === "string" && Object.entries(ROUTES).find(([, r]) => url.startsWith(r.base))) || [];
  if (!name) return direct(url, options);
  if (here) try { return await direct(`http://localhost:11600/${name}/v1/chat/completions`, options); } catch (e) { if (options.signal?.aborted) throw e; }
  return patient(name, route, url, options);
};
