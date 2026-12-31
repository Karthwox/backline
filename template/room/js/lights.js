// The lights over the stage. One hangs over each spot, and a warm one follows the visitor. While a song plays, every musician's light
// comes up when they play and goes down when they rest, with a soft swell on the beat. Between songs the lights sway a little, and dust
// drifts through them. All of it stops for people who ask for less motion, and while the stage is out of sight.
import { notesFor, ROLES } from "./score.js";
const NS = "http://www.w3.org/2000/svg", make = (t, at = {}) => { const e = document.createElementNS(NS, t); for (const k in at) e.setAttribute(k, at[k]); return e; };
const calm = matchMedia("(prefers-reduced-motion:reduce)");
// The brighter of a song's two colours makes the better light.
const bright = (...l) => { const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true }), lum = (x) => { c.fillStyle = x; c.fillRect(0, 0, 1, 1); const [r, g, b] = c.getImageData(0, 0, 1, 1).data; return 0.3 * r + 0.59 * g + 0.11 * b; }; return l.sort((a, b) => lum(b) - lum(a))[0]; };
export class Lights {
  constructor(host, stage) {
    this.host = host; this.stage = stage; this.svg = make("svg", { class: "lights", "aria-hidden": "true" });
    this.svg.innerHTML = `<defs><linearGradient id="fall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".55" stop-color="#fff" stop-opacity=".6"/><stop offset="1" stop-color="#fff" stop-opacity=".3"/></linearGradient><mask id="fade" maskUnits="userSpaceOnUse" x="0" y="0"><rect fill="url(#fall)"/></mask></defs>`;
    const g = make("g", { mask: "url(#fade)" }); this.beams = {}; this.lamps = {}; for (const b of stage.querySelectorAll("button")) { g.append((this.beams[b.value] = make("polygon"))); this.lamps[b.value] = make("path", { d: "M-9 0h18l5 17h-28z" }); } g.append((this.spot = make("polygon", { class: "spot" }))); this.svg.append(g, ...Object.values(this.lamps)); this.dust = document.createElement("canvas"); this.dust.className = "dust"; this.dust.setAttribute("aria-hidden", "true"); host.prepend(this.svg, this.dust);
    this.lean = {}; this.ease = 1; this.level = {}; this.specks = Array.from({ length: innerWidth < 700 ? 40 : 75 }, (_, i) => ({ beam: i, u: Math.random() * 2 - 1, v: Math.sqrt(Math.random()), size: 0.8 + Math.random() ** 2 * 1.7, fall: 0.006 + Math.random() * 0.012, side: (Math.random() - 0.5) * 0.05, at: Math.random() * 7 }));
    new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; this.live(); }).observe(this.svg); document.addEventListener("visibilitychange", () => this.live()); calm.addEventListener("change", () => this.live());
    const see = new ResizeObserver(() => this.place()); see.observe(host); see.observe(host.parentElement); this.place();
  }
  place() {
    const h = this.host.getBoundingClientRect(), s = this.stage.getBoundingClientRect(); if (!h.width) return; const W = document.documentElement.clientWidth, up = h.top - this.host.parentElement.getBoundingClientRect().top; this.host.style.setProperty("--up", `${up}px`);
    const H = s.bottom - h.top + up; this.svg.setAttribute("viewBox", `0 0 ${W} ${H}`); this.svg.style.width = `${W}px`; this.svg.style.height = `${H}px`; for (const x of this.svg.querySelectorAll("mask, mask rect")) { x.setAttribute("width", W); x.setAttribute("height", H); } this.H = H; this.W = W; const dpr = Math.min(2, devicePixelRatio || 1); Object.assign(this.dust.style, { width: `${W}px`, height: `${H}px` }); this.dust.width = W * dpr; this.dust.height = H * dpr; this.dpr = dpr;
    // Every beam leans in a little, as if all the lamps hung from one bar.
    this.to = {}; [...this.stage.querySelectorAll("button")].forEach((b, i) => { const r = b.getBoundingClientRect(), x = r.left + r.width / 2, half = Math.min(r.width * 0.56, 120), top = x + (2 - i) * W * 0.018; this.to[b.value] = [top, x - half, x + half]; this.hang(b.value); });
    if (this.you) this.aim(this.to[this.you], 0);
  }
  draw(p, [t, a, b], lean = 0) { p.setAttribute("points", `${t - 11},12 ${t + 11},12 ${(b + lean).toFixed(1)},${this.H} ${(a + lean).toFixed(1)},${this.H}`); }
  hang(r) { const [t, a, b] = this.to[r], lean = this.lean[r] || 0; this.draw(this.beams[r], this.to[r], lean); this.lamps[r].setAttribute("transform", `translate(${t} 0) rotate(${((-Math.atan2((a + b) / 2 + lean - t, this.H) * 180) / Math.PI).toFixed(2)})`); }
  // The slow life of the stage, about thirty pictures a second.
  live() {
    cancelAnimationFrame(this.idle); if (calm.matches) { this.lean = {}; if (this.to) for (const r in this.to) this.hang(r); if (this.now) this.draw(this.spot, this.now); return this.dust.getContext("2d").clearRect(0, 0, this.dust.width, this.dust.height); } if (!this.seen || document.hidden) return; let last = 0;
    const tick = (t) => { this.idle = requestAnimationFrame(tick); if (t - last < 30 || !this.to) return; const dt = Math.min(0.1, (t - last) / 1000); last = t; this.sway(t / 1000, dt); this.drift(t / 1000, dt); }; this.idle = requestAnimationFrame(tick);
  }
  // A degree and a half each way. When a song starts the lights straighten up, and the beat takes over.
  sway(t, dt) { const on = this.svg.classList.contains("live"); this.ease += ((on ? 0 : 1) - this.ease) * Math.min(1, dt * (on ? 7 : 1.2)); if (on && this.ease < 0.004 && this.still) return; this.still = this.ease < 0.004; Object.keys(this.to).forEach((r, i) => { this.lean[r] = this.H * 0.026 * this.ease * Math.sin(t * (0.42 + i * 0.05) + i * 1.9); this.hang(r); }); if (this.now) this.draw(this.spot, this.now, this.lean[this.you] || 0); }
  // Dust only shows where light falls on it.
  drift(t, dt) {
    const c = this.dust.getContext("2d"), on = this.svg.classList.contains("live"), keys = Object.keys(this.to), all = this.svg.classList.contains("all"); c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.clearRect(0, 0, this.W, this.H); c.fillStyle = "#fff3e6"; this.pace = (this.pace ?? 1) + ((on ? 2.6 : 1) - (this.pace ?? 1)) * dt * 2;
    for (const p of this.specks) {
      p.v += p.fall * dt * this.pace; p.u += (p.side + 0.03 * Math.sin(t * 0.5 + p.at)) * dt * this.pace; if (p.v > 1) p.v = 0.12; if (Math.abs(p.u) > 1) p.u = -Math.sign(p.u) * 0.99;
      const r = keys[p.beam % keys.length], mine = r === this.you, [top, a, b] = mine && this.now ? this.now : this.to[r], lean = this.lean[r] || 0, mid = (a + b) / 2 + lean, half = 11 + ((b - a) / 2 - 11) * p.v, x = top + (mid - top) * p.v + p.u * half, lit = on ? 0.15 + 0.85 * (this.level[r] || 0) : mine || all ? 1 : 0.62;
      c.globalAlpha = Math.max(0, 0.95 * lit * (1 - p.u * p.u) * Math.min(1, (1 - p.v) * 6, p.v * 5) * (0.6 + 0.4 * Math.sin(t * 0.9 + p.at * 3))); c.beginPath(); c.arc(x, 12 + p.v * (this.H - 12), p.size, 0, 6.3); c.fill();
    } c.globalAlpha = 1;
  }
  aim(to, ms) { cancelAnimationFrame(this.swing); const from = this.now, start = performance.now(), step = (t) => { const k = ms ? Math.min(1, Math.max(0, (t - start) / ms)) : 1, e = 1 - (1 - k) ** 3; this.now = to.map((v, i) => (from ? from[i] + (v - from[i]) * e : v)); this.draw(this.spot, this.now, this.lean[this.you] || 0); if (k < 1) this.swing = requestAnimationFrame(step); }; step(start); }
  // The warm light swings over to the visitor. Someone who only listens gets the whole band lit.
  follow(you) { const moved = this.you && this.you !== you; this.you = you; this.svg.classList.toggle("all", you === "none"); for (const r in this.beams) { this.beams[r].classList.toggle("mine", r === you); this.lamps[r].classList.toggle("mine", r === you || you === "none"); } this.spot.classList.toggle("on", !!you); if (you) this.aim(this.to[you], moved && !calm.matches ? 650 : 0); }
  // Which bars each musician plays in, held notes included.
  play(song, player, look) {
    this.stop(); if (calm.matches) return; const bars = {}; for (const r of ROLES) { bars[r] = []; let at = 0; song.sections.forEach((s, i) => { if (song.parts[r]) for (const n of notesFor(song, song.parts[r], i)) for (let b = Math.floor(n.s / 16); b <= Math.floor((n.s + (n.l || 1) - 1) / 16); b++) if (b < s.bars) bars[r][at + b] = true; at += s.bars; }); }
    // Never more than about two and a half swells a second, however fast the song is.
    const beats = song.tempo > 150 ? 2 : 4, level = (this.level = {}); this.svg.classList.add("live"); this.svg.style.setProperty("--show", bright(look.page, look.hot));
    const frame = () => { const pos = player.position(), swell = Math.exp(-3.2 * ((pos * beats) % 1)); for (const r of ROLES) { const on = bars[r][Math.floor(pos)]; level[r] = (level[r] ?? 0.12) + ((on ? 1 : 0) - (level[r] ?? 0.12)) * 0.12; const v = 0.05 + level[r] * (0.2 + 0.2 * swell); this.beams[r].style.opacity = v.toFixed(3); if (r === this.you) this.spot.style.opacity = (v + 0.06).toFixed(3); } this.run = requestAnimationFrame(frame); }; frame();
  }
  stop() { cancelAnimationFrame(this.run); this.svg.classList.remove("live"); for (const p of [this.spot, ...Object.values(this.beams)]) p.style.opacity = ""; }
}
