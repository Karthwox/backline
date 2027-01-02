// Opens and closes a part of the page smoothly: its height, its spacing and its content move together, both ways.
const calm = matchMedia("(prefers-reduced-motion:reduce)"), going = new WeakMap(), EDGES = ["marginTop", "marginBottom", "paddingTop", "paddingBottom", "borderTopWidth", "borderBottomWidth"];
export const opening = (e) => (going.has(e) ? going.get(e).on : !e.hidden);
export function slide(e, on, { ms = 460, then } = {}) {
  if (opening(e) === on) return; const old = going.get(e), now = old ? getComputedStyle(e) : null, from = now && { height: now.height, opacity: now.opacity, ...Object.fromEntries(EDGES.map((k) => [k, now[k]])) }; old?.run.cancel(); going.delete(e);
  if (calm.matches || !e.animate) { e.hidden = !on; then?.(); return; } e.hidden = false; const s = getComputedStyle(e), full = { height: `${e.offsetHeight}px`, opacity: 1, ...Object.fromEntries(EDGES.map((k) => [k, s[k]])) }, none = { height: "0px", opacity: 0, ...Object.fromEntries(EDGES.map((k) => [k, "0px"])) };
  e.classList.add("sliding"); const run = e.animate([from || (on ? none : full), on ? full : none], { duration: on ? ms : ms * 0.8, easing: "cubic-bezier(.3,.7,.1,1)", fill: "both" }); going.set(e, { on, run });
  run.onfinish = () => { if (going.get(e)?.run !== run) return; going.delete(e); e.hidden = !on; e.classList.remove("sliding"); run.cancel(); then?.(); };
}
// Something inside changes: the old height glides to the new one.
export function morph(e, change) {
  if (calm.matches || e.hidden || going.has(e) || !e.animate) return change(); const a = e.offsetHeight; change(); const b = e.offsetHeight; if (Math.abs(a - b) < 2) return; e.classList.add("sliding"); const run = e.animate([{ height: `${a}px` }, { height: `${b}px` }], { duration: 420, easing: "cubic-bezier(.3,.7,.1,1)" }); run.onfinish = run.oncancel = () => { if (!going.has(e)) e.classList.remove("sliding"); };
}
// Keeps the top of something in view while it grows at the end of the page. Any scrolling by the visitor stops it.
export function follow(e, ms = 950) {
  const to = () => e.getBoundingClientRect().top + scrollY - 20; if (calm.matches) return scrollTo({ top: to(), behavior: "instant" }); const from = scrollY, t0 = performance.now(), stop = new AbortController(); for (const x of ["wheel", "touchstart", "keydown", "pointerdown"]) addEventListener(x, () => stop.abort(), { signal: stop.signal, passive: true });
  const step = (t) => { if (stop.signal.aborted || !e.isConnected) return; const k = Math.min(1, Math.max(0, (t - t0) / ms)), ease = k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2; scrollTo({ top: from + (to() - from) * ease, behavior: "instant" }); if (k < 1) requestAnimationFrame(step); else stop.abort(); }; requestAnimationFrame(step);
}
