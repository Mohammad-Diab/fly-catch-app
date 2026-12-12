import { G } from "./state";
import { clamp } from "./utils";

// The wooden tray of cream cells the pictures wait in, in the modes where they are carried to their place ("Put it in
// its place", "Build the picture"). Along the bottom of an upright screen, at the side where reading starts on a wide one;
// its place depends only on the screen's shape, so it never moves between rounds

export interface Box { x: number; y: number; w: number; h: number }
// cells: the cells' centres in reading order; C: a cell's size; room: the rest of the play area, under the HUD
export interface Tray { tray: Box; cells: { x: number; y: number }[]; C: number; room: Box }

export const rtl = () => document.documentElement.dir === "rtl";
export const traySide = () => G.W > G.H;

// n cells of size C in one or more lines; null when it doesn't fit along its edge
export function trayAt(n: number, C: number, lines: number, side = traySide()): Tray | null {
  const g = C * .08, pad = C * .09, M = clamp(G.MIN * .03, 8, 18), top = G.TOP_PAD + 4, m = Math.ceil(n / lines);
  const len = m * C + (m - 1) * g + 2 * pad, thick = lines * C + (lines - 1) * g + 2 * pad;
  let tray: Box, x0: number, x1: number, y1: number;
  if (!side) {
    if (len > G.W - 2 * M) return null;
    tray = { x: (G.W - len) / 2, y: G.H - M - thick, w: len, h: thick };
    x0 = M; x1 = G.W - M; y1 = tray.y - M;
  } else {
    if (len > G.H - top - M) return null;
    tray = { x: rtl() ? G.W - M - thick : M, y: top + (G.H - top - M - len) / 2, w: thick, h: len };
    x0 = rtl() ? M : tray.x + thick + M; x1 = rtl() ? tray.x - M : G.W - M; y1 = G.H - M;
  }
  // A short last line sits in the middle
  const cells: { x: number; y: number }[] = [];
  for (let k = 0; k < n; k++) {
    const line = Math.floor(k / m), at = k % m, inLine = Math.min(m, n - line * m), off = (m - inLine) * (C + g) / 2;
    const along = off + pad + C / 2 + at * (C + g), across = pad + C / 2 + line * (C + g);
    cells.push(side ? { x: tray.x + (rtl() ? tray.w - across : across), y: tray.y + along } : { x: tray.x + (rtl() ? tray.w - along : along), y: tray.y + across });
  }
  return { tray, cells, C, room: { x: x0, y: top, w: x1 - x0, h: y1 - top } };
}

export function makeTray() {
  const el = document.createElement("div");
  el.className = "dragtray";
  return el;
}
// cells false: no cream cells, the pictures sit on the wood
export function placeTray(el: HTMLElement, t: Tray, cells = true) {
  const { x, y, w, h } = t.tray, s = el.style;
  s.left = x + "px"; s.top = y + "px"; s.width = w + "px"; s.height = h + "px"; s.borderRadius = t.C * .3 + "px";
  const n = cells ? t.cells.length : 0;
  if (el.children.length !== n) el.innerHTML = "<i></i>".repeat(n);
  [...el.children].forEach((c, k) => {
    const e = (c as HTMLElement).style, p = t.cells[k];
    e.left = p.x - x - t.C / 2 + "px"; e.top = p.y - y - t.C / 2 + "px"; e.width = e.height = t.C + "px";
  });
}
export const trayBox = (el: HTMLElement | null) => el ? { x: parseFloat(el.style.left), y: parseFloat(el.style.top), w: parseFloat(el.style.width), h: parseFloat(el.style.height) } : null;

// Keyboard: the first in reading order, and the nearest one in an arrow's direction
export const readingFirst = <T extends { x: number; y: number }>(list: T[]) =>
  [...list].sort((a, b) => Math.round(a.y / (G.MIN * .1)) - Math.round(b.y / (G.MIN * .1)) || (rtl() ? b.x - a.x : a.x - b.x))[0] ?? null;
export function toward<T extends { x: number; y: number }>(from: { x: number; y: number }, list: T[], dx: number, dy: number): T | null {
  let best: T | null = null, wrap: T | null = null, bs = Infinity, ws = Infinity;
  for (const o of list) {
    if (o === from) continue;
    const vx = o.x - from.x, vy = o.y - from.y, ahead = vx * dx + vy * dy, s = ahead + Math.abs(vx * dy - vy * dx) * 2;
    if (ahead > 4 && s < bs) { bs = s; best = o; }
    if (s < ws) { ws = s; wrap = o; }   // nothing that way: round to the far side
  }
  return best ?? wrap;
}
