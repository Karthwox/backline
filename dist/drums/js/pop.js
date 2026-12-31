// The chat lives in a pop-up in the corner. It opens by itself when an agent needs an answer and closes again afterwards. While it is
// closed, the button shows that the band is working and what it said last.
import { KeyStep } from "./key.js";
const $ = (id) => document.getElementById(id);
export class Pop {
  constructor() {
    this.box = $("assistant"); this.button = $("chat-open"); this.peek = $("chat-peek"); this.key = new KeyStep(this, this.box); this.show(false, false);
    this.button.onclick = () => this.show(true); $("chat-close").onclick = () => this.show(false); $("chat-gear").onclick = () => this.setup(!this.box.classList.contains("setup")); $("chat-new").onclick = () => { this.setup(false); $("ns-newchat")?.click(); $("ns-input")?.focus(); }; this.peek.onclick = () => this.show(true);
    addEventListener("keydown", (e) => { if (e.key === "Escape" && this.on && !document.querySelector("dialog[open]")) this.show(false); });
    let was = false, asked = false, quiet = 0; setInterval(() => {
      const ask = !!document.querySelector("#agent-app .ns-consent-actions, #agent-app .ns-linker-form"), busy = !!document.querySelector("#agent-app .ns-send-steering"); this.button.classList.toggle("busy", busy); this.dress(busy, ask); $("chat-label").textContent = busy ? "Working" : this.button.dataset.name;
      if (ask) { quiet = 0; if (!asked && !this.on) { this.show(true, false); this.lent = true; } } else if (this.lent && ++quiet > 8) { this.lent = false; this.show(false, false); } asked = ask;
      if (was && !busy && !this.on) { const l = [...document.querySelectorAll("#agent-app .ns-msg.bot")].at(-1)?.textContent.trim(); if (l) this.say(l); } was = busy;
    }, 300);
  }
  show(on, focus = true) {
    this.on = on; this.lent = false; this.box.classList.toggle("open", on); this.box.inert = !on; this.button.classList.toggle("away", on); this.button.setAttribute("aria-expanded", on); this.button.inert = on; if (on) this.say("");
    // Someone who clicks or types in it wants it to stay.
    this.box.onpointerdown ||= (e) => { if (!e.target.closest(".ns-consent-actions")) this.lent = false; };
    if (focus) (on ? (this.box.classList.contains("easy") ? $("easykey") : $("ns-input")) || $("chat-close") : this.button).focus({ preventScroll: true });
  }
  // The settings take the place of the conversation. Without a key they come first.
  setup(on, why, change) { this.key.show(on && (change || this.keyless()), why, change); this.box.classList.toggle("setup", on); $("chat-gear").setAttribute("aria-pressed", on); const d = document.querySelector("#agent-app .ns-settings"); if (on && d) d.open = true; }
  keyless() { return /key required/i.test(document.querySelector("#agent-app .ns-llmbadge")?.textContent || ""); }
  dress(busy, ask) {
    const badge = document.querySelector("#agent-app .ns-llmbadge"), input = $("ns-input"), keyless = /key required/i.test(badge?.textContent || ""), at = [...document.querySelectorAll("#agent-app .ns-anode.active .ns-aname")].map((x) => x.textContent.trim()).filter((x) => x && x !== "Backline" && !/[:.]/.test(x)), names = [...new Set(at)].join(", ").replace(/, ([^,]*)$/, " and $1");
    if (!this.ready && input) { this.ready = true; input.autocomplete = "off"; for (const k of ["data-1p-ignore", "data-lpignore", "data-bwignore"]) input.setAttribute(k, "true"); $("ns-apply")?.addEventListener("click", () => setTimeout(() => { if (!/key required/i.test(document.querySelector("#agent-app .ns-llmbadge")?.textContent || "")) this.setup(false); }, 400)); if (keyless) this.setup(true); }
    if (input && /^Type a request/.test(input.placeholder)) input.placeholder = this.box.dataset.hint || "Ask for a song or a change"; $("chat-new").disabled = busy || !input;
    const say = !input ? $("assistant-status").textContent : ask ? "Waiting for your answer" : busy ? (names ? `${names} ${at.length > 1 && names.includes(" and ") ? "are" : "is"} working` : "Thinking") : keyless ? "Needs an AI key" : "Ready"; if ($("chat-state").textContent !== say) $("chat-state").textContent = say; this.box.classList.toggle("busy", busy); this.box.classList.toggle("asleep", !input || keyless);
    // Once a contact is answered, its card shrinks to one line. Pressing it shows the whole card again.
    for (const c of document.querySelectorAll("#agent-app .ns-consent:not(.tidy)")) { const done = c.querySelector(".ns-consent-done"); if (!done || c.querySelector(".ns-consent-actions")) continue; const b = document.createElement("button"), who = document.createElement("b"), what = document.createElement("span"), name = (c.querySelector("b")?.textContent || "them").split(",")[0]; b.type = "button"; b.className = "sum"; who.textContent = /allow/i.test(done.textContent) ? `Asked ${name}` : `Didn't ask ${name}`; what.textContent = (c.querySelector(".ns-consent-req")?.textContent || "").replace(/^[“"]|[”"]$/g, ""); b.append(who, what); b.setAttribute("aria-expanded", "false"); b.onclick = () => b.setAttribute("aria-expanded", c.classList.toggle("wide")); c.prepend(b); c.classList.add("tidy"); }
  }
  say(t) { clearTimeout(this.wait); this.peek.classList.toggle("open", !!t); this.peek.inert = !t; if (t) { this.peek.textContent = t.length > 140 ? t.slice(0, 137) + "..." : t; this.wait = setTimeout(() => this.say(""), 9000); } }
}
