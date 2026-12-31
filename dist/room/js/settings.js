// Settings, behind the gear at the top of every page: the AI key, a copy of your rooms, and a clean start.
import { loadTabByokSetup, loadByokStore, deleteByokProfile, saveTabByokSetup } from "../runtime/byok.js";
import { icon } from "./icons.js";
const $ = (id) => document.getElementById(id);
const WHO = [["generativelanguage.googleapis.com", "Google"], ["openrouter.ai", "OpenRouter"], ["api.groq.com", "Groq"], ["otari.ai", "Otari"], ["localhost", "a model on this computer"], ["127.0.0.1", "a model on this computer"]];
export class Settings {
  constructor(room) {
    this.room = room; const d = (this.box = $("settings")); $("gear").append(icon("gear")); $("gear").onclick = () => this.open(); $("settings-close").onclick = () => d.close(); d.onclick = (e) => { if (e.target === d) d.close(); };
    $("keyset").onclick = () => { d.close(); room.pop.setup(true, "", !room.pop.keyless()); room.pop.show(true); };
    $("keygone").onclick = () => { Settings.dropKey(); location.reload(); };
    $("wipe").onclick = () => { const made = Object.keys(room.home.edits()).length; $("sure-what").textContent = `This removes every room, linked musician and AI key from this browser, and it can't be undone.${made ? ` It also removes the private edit ${made === 1 ? "link for the musician" : `links for the ${made} musicians`} you made. Copy ${made === 1 ? "that link" : "those links"} first. Paste ${made === 1 ? "it" : "them"} under "+ Add someone" to get your musicians back, on any device.` : ""}`; $("sure").hidden = false; $("wipe").hidden = true; $("wipe-no").focus(); };
    $("keys-copy").onclick = async () => { const t = Object.entries(room.home.edits()).map(([a, k]) => `${a}#edit=${k}`).join("\n"), b = $("keys-copy"); try { await navigator.clipboard.writeText(t); b.textContent = "Copied. Keep them private"; } catch { prompt("Copy these and keep them private", t); } };
    $("wipe-no").onclick = () => this.calm(); $("wipe-yes").onclick = () => { Settings.dropKey(); room.shelf.shut = true; for (const s of ["localStorage", "sessionStorage"]) try { window[s].clear(); } catch {} location.replace(location.pathname); };
  }
  calm() { $("sure").hidden = true; $("wipe").hidden = false; }
  open() {
    const t = loadTabByokSetup(), none = this.room.pop.keyless(); let host = ""; try { host = new URL(t.router).hostname; } catch {} const who = WHO.find(([h]) => host === h || host.endsWith("." + h))?.[1] || host;
    $("keynow").textContent = none ? "None yet. The band needs one to write new songs. The ready-made songs play without it." : `The band thinks with ${who || "the model you added"}${t.model ? `, using ${t.model}` : ""}. The key stays in this browser.`;
    $("keyset").textContent = none ? "Add a key" : "Change it"; $("keygone").hidden = !t.key; $("filed").textContent = ""; $("keys-copy").hidden = !Object.keys(this.room.home.edits()).length; $("keys-copy").textContent = "Copy your musicians' edit links"; this.calm(); this.box.showModal();
  }
  // Takes away every key saved here, through the runtime's own functions.
  static dropKey() { for (const p of loadByokStore().profiles) deleteByokProfile(p.id); saveTabByokSetup(null); }
}
