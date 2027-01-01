// The demo song as moving notes: one row for each musician, sliding past a line where they are played. The row you take over turns into
// outlines, so the gap can be seen as well as heard.
import { notesFor } from "./score.js";
export const LANES = ["drums", "keys", "guitar", "bass"];
const calm = matchMedia("(prefers-reduced-motion:reduce)"), DRUM = { crash: 0, china: 0, ride: 1, open: 1, hat: 1, snare: 2, rim: 2, tomhi: 3, tomlo: 3, kick: 4 };
export class Reel {
  constructor(canvas, song, start, ink) {
    this.c = canvas; this.ink = ink; this.from = start * 16; this.at = this.from; this.seat = "bass"; this.out = false; this.total = song.sections.reduce((a, s) => a + s.bars, 0) * 16; let t = 0; const all = Object.fromEntries(LANES.map((r) => [r, []]));
    song.sections.forEach((s, i) => { for (const r of LANES) for (const n of notesFor(song, song.parts[r], i)) if (n.d !== "swell") all[r].push({ s: n.s + t, l: n.d ? 0.8 : Math.max(0.6, (n.m ? 1 : n.l) - 0.2), d: n.d, p: n.p, v: n.v }); t += s.bars * 16; });
    for (const r of LANES) { const p = all[r].map((n) => n.p).filter(Number.isFinite), low = Math.min(...p), high = Math.max(...p, low + 7); for (const n of all[r]) n.y = n.d ? DRUM[n.d] / 4 : 1 - (n.p - low) / (high - low); } this.notes = all; new ResizeObserver(() => this.draw()).observe(canvas);
  }
  show(seat, out) { if (seat !== this.seat || out !== this.out) { this.seat = seat; this.out = out; } this.draw(); }
  // Follows the player until it stops, then goes back to the start.
  run(player) { if (this.going) return; this.going = true; const tick = () => { if (!player.playing) { this.going = false; this.at = this.from; return this.draw(); } this.at = player.position() * 16; this.draw(); requestAnimationFrame(tick); }; tick(); }
  draw() {
    const { c } = this, W = c.clientWidth, H = c.clientHeight, k = Math.min(2, devicePixelRatio || 1); if (!W) return; if (c.width !== Math.round(W * k) || c.height !== Math.round(H * k)) { c.width = Math.round(W * k); c.height = Math.round(H * k); }
    const g = c.getContext("2d"), step = W < 420 ? 9 : 15, line = Math.round(W * 0.16), row = H / 4, still = calm.matches, at = this.at, view = still ? Math.floor((at - this.from) / 32) * 32 + this.from : at, X = (s) => line + (s - view) * step, now = still ? X(at) : line; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H);
    g.fillStyle = "rgb(244 241 255/.07)"; for (let b = Math.ceil((view - line / step) / 16) * 16; X(b) < W; b += 16) if (b >= 0) g.fillRect(X(b), 0, 1, H);
    LANES.forEach((r, i) => {
      const mine = this.out && r === this.seat, top = i * row + row * 0.17, tall = row * 0.66, h = r === "drums" ? Math.max(4, tall / 6) : r === "keys" ? 4 : 7; g.strokeStyle = g.fillStyle = this.ink[r]; g.lineWidth = 1.5;
      for (const n of this.notes[r]) { const x = X(n.s), w = Math.max(4, n.l * step - 1); if (x + w < 0) continue; if (x > W) break; const hit = this.going && at >= n.s && at < n.s + Math.max(1.4, n.l), y = top + n.y * (tall - h); g.globalAlpha = mine ? (hit ? 1 : 0.75) : hit ? 1 : x + w < now ? 0.3 : 0.62; g.beginPath(); g.roundRect(x, y - (hit && !mine ? 1 : 0), w, h + (hit && !mine ? 2 : 0), Math.min(h / 2, 3)); if (mine) { g.stroke(); if (hit) { g.globalAlpha = 0.28; g.fill(); } } else g.fill(); }
      if (i) { g.globalAlpha = 1; g.fillStyle = "rgb(244 241 255/.08)"; g.fillRect(0, i * row, W, 1); }
    }); g.globalAlpha = 1; g.fillStyle = "#f4f1ff"; g.fillRect(now - 1, 0, 2, H);
  }
}
