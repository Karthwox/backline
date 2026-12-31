// The first step for a visitor without an AI key: one recommended free provider, a box for the key and a check that it works.
// The key goes into the runtime's own settings and nowhere else. Every other provider stays one press away.
const $ = (id) => document.getElementById(id), el = (t, x, p = {}) => { const e = document.createElement(t); if (x != null) e.textContent = x; return Object.assign(e, p); };
const KINDS = [
  { name: "OpenRouter", is: /^sk-or-/, url: "https://openrouter.ai/api/v1", models: async (key) => { const d = await (await fetch("https://openrouter.ai/api/v1/models")).json(); return d.data.filter((m) => /:free$/.test(m.id) && m.supported_parameters?.includes("tools") && (m.context_length || 0) >= 16000).sort((a, b) => b.context_length - a.context_length).slice(0, 3).map((m) => m.id); } },
  { name: "Groq", is: /^gsk_/, url: "https://api.groq.com/openai/v1", models: async () => ["openai/gpt-oss-120b", "openai/gpt-oss-20b"] },
  { name: "Google", is: /^(AIza|AQ\.)/, url: "https://generativelanguage.googleapis.com/v1beta/openai", models: async () => ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"] },
];
const OTHER = /^(sk-|otk_|xai-|tk-)/;
// Asks for a word or two, the same way the band will. Says what went wrong in plain words.
export async function check(key) {
  const k = KINDS.find((x) => x.is.test(key)); if (!k && OTHER.test(key)) return { ok: false, other: true, why: "That key is from another provider. Add it under Other providers." }; const kind = k || KINDS[2]; let last = "";
  let models; try { models = await kind.models(key); } catch { return { ok: false, why: `${kind.name} didn't answer. Check your connection and try again.` }; }
  for (const model of models) try {
    const r = await fetch(kind.url + "/chat/completions", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + key }, body: JSON.stringify({ model, messages: [{ role: "user", content: "Say ok." }], max_tokens: 20 }), signal: AbortSignal.timeout(40000) });
    if (r.ok) return { ok: true, kind, model }; const t = await r.text();
    if (r.status === 401 || r.status === 403 || /api.?key|credential|unauthor/i.test(t)) return { ok: false, why: `${kind.name} doesn't accept that key. Copy the whole key and paste it again.` };
    last = r.status === 429 ? `The key works, but ${kind.name} says its free limit is used up for now. Try again later, or add another provider.` : `${kind.name} is busy right now. Try again in a minute.`;
  } catch (e) { last = `${kind.name} didn't answer. Check your connection and try again.`; }
  return { ok: false, why: last };
}
export class KeyStep {
  constructor(pop, box) {
    this.pop = pop; const room = !!$("room"), f = el("form", null, { id: "keystep", hidden: true }), say = el("p", "", { id: "keysay", role: "status" }), link = el("a", "Get a free key from Google", { href: "https://aistudio.google.com/apikey", target: "_blank", rel: "noopener", className: "keylink" }), input = el("input", null, { id: "easykey", type: "password", autocomplete: "off", required: true, placeholder: "Paste the key" }), go = el("button", "Check and start", { className: "main" }), label = el("label", "Then paste it here", { htmlFor: "easykey" }), more = el("button", "Other providers", { type: "button", className: "quiet", onclick: () => this.show(false) });
    for (const k of ["data-1p-ignore", "data-lpignore", "data-bwignore"]) input.setAttribute(k, "true"); more.setAttribute("aria-controls", "agent-app");
    this.why = el("p", ""); this.head = el("h3", ""); f.append(this.head, this.why, link, el("p", "Sign in, accept the terms and copy the key.", { className: "small" }), label, input, go, say, el("p", "The key stays in this browser. What you ask goes to Google. On the free plan Google may use it to improve its products, so leave out anything private.", { className: "small" }));
    const row = el("p", null, { className: "keyrow" }); row.append(more); if (room) row.append(el("button", "Watch a recording instead", { type: "button", className: "quiet", onclick: () => { pop.show(false); dispatchEvent(new CustomEvent("backline-watch")); } })); f.append(row, el("p", "OpenRouter and Groq keys work in this box too.", { className: "small" }));
    f.onsubmit = async (e) => {
      e.preventDefault(); const key = input.value.trim(); if (!key || go.disabled) return; go.disabled = true; say.textContent = "Checking the key"; const r = await check(key); go.disabled = false;
      if (!r.ok) { say.textContent = r.why; if (!r.other) input.select(); return; } say.textContent = "It works. Getting the band ready"; input.value = "";
      // The key goes first: the runtime fills in its own model when it recognises one.
      for (const [id, v] of [["ns-key", key], ["ns-router", r.kind.url], ["ns-model", r.model]]) { const i = $(id); if (!i) return; i.value = v; i.dispatchEvent(new Event("input", { bubbles: true })); } $("ns-apply").click();
    };
    this.form = f; box.querySelector(".chat-top").after(f);
  }
  show(on, why = "", change) { this.form.hidden = !on; this.head.textContent = change ? "Change your AI key" : "One thing first: an AI key"; this.pop.box.classList.toggle("easy", on); if (why || !this.why.textContent) this.why.textContent = why || "The agents need an AI model to think with. Google's is free."; }
}
