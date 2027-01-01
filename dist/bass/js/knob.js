// Turns a range input into an amp knob. The input stays underneath, so the keyboard and screen readers work as before.
// Drag up or right to turn it up. Hands drift, so it follows the way the drag is mostly going. Shift gives small steps, and a double-click goes
// back to the middle.
const NS = "http://www.w3.org/2000/svg", at = (deg, r) => { const a = ((deg - 90) * Math.PI) / 180; return [50 + r * Math.cos(a), 50 + r * Math.sin(a)].map((n) => n.toFixed(2)).join(" "); };
const FACE = `${Array.from({ length: 11 }, (_, i) => `<path class="tick" d="M${at(-135 + i * 27, 45)}L${at(-135 + i * 27, i % 5 ? 48 : 50)}"/>`).join("")}<path class="track" d="M${at(-135, 39)}A39 39 0 1 1 ${at(135, 39)}"/><path class="level" pathLength="100" d="M${at(-135, 39)}A39 39 0 1 1 ${at(135, 39)}"/><circle class="cap" cx="50" cy="50" r="30"/><path class="mark" d="M50 25V38"/>`;
export function knob(input) {
  const box = document.createElement("span"), svg = document.createElementNS(NS, "svg"), min = +input.min, max = +input.max, step = +input.step || 1; box.className = "knob"; svg.setAttribute("viewBox", "0 0 100 100"); svg.setAttribute("aria-hidden", "true"); svg.innerHTML = FACE; input.replaceWith(box); box.append(svg, input);
  const turn = () => { box.style.setProperty("--v", (input.value - min) / (max - min)); }, set = (v, done) => { const n = Math.min(max, Math.max(min, Math.round(v / step) * step)); if (n !== +input.value || done) { input.value = n; turn(); input.dispatchEvent(new Event(done ? "change" : "input", { bubbles: true })); } };
  input.turn = turn; input.addEventListener("input", turn); turn(); let from = null;
  box.addEventListener("pointerdown", (e) => { if (input.disabled || e.button) return; e.preventDefault(); input.focus({ preventScroll: true }); box.setPointerCapture(e.pointerId); box.classList.add("held"); from = { x: e.clientX, y: e.clientY, start: +input.value, v: +input.value, along: 0, up: 0, way: null }; });
  box.addEventListener("pointermove", (e) => { if (!from) return; const dx = e.clientX - from.x, dy = from.y - e.clientY; from.x = e.clientX; from.y = e.clientY; from.along = from.along * 0.85 + Math.abs(dx); from.up = from.up * 0.85 + Math.abs(dy); if (!from.way || from.along > from.up * 2 || from.up > from.along * 2) from.way = from.along > from.up ? "x" : "y"; from.v = Math.min(max, Math.max(min, from.v + ((from.way === "x" ? dx : dy) / (e.shiftKey ? 600 : 170)) * (max - min))); set(from.v); });
  const drop = () => { if (!from) return; const moved = from.start !== +input.value; from = null; box.classList.remove("held"); if (moved) set(+input.value, true); }; box.addEventListener("pointerup", drop); box.addEventListener("pointercancel", drop);
  box.addEventListener("click", (e) => e.preventDefault()); box.addEventListener("dblclick", () => { set((min + max) / 2); set((min + max) / 2, true); });
  return box;
}
