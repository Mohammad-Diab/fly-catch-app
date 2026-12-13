import { G } from "./state";
import { clamp } from "./utils";

// The wooden tray the pictures wait in, in the modes where they are carried to their place ("Put it in its place",
// "Build the picture"). A strip along the side where reading starts on a wide screen, along the bottom on an upright one;
// its place depends only on the screen's shape, so it never moves between rounds.
// The pictures lie loosely along it, each a little turned, every other one to the other side; when many, they overlap a
// little, each a share p of a picture further on than the one before and under it, so each shows most of itself and the
// last lies on top. A lane is LANE.k times as thick as a picture; where one lane would leave the pictures small (a phone),
// a wider strip lets them zigzag in two loose rows. Z: a picture's size, the same in every level, the biggest that lets
// the level with the most pictures still leave the mode room enough

export interface Box { x: number; y: number; w: number; h: number }
export interface Lane { k: number; p: number; j: number }   // thickness, step along, how far apart the two sides are kept (0 to 1)
// room: the rest of the play area, under the HUD
export interface Strip { tray: Box; room: Box; p: number }
const ONE: Lane = { k: 1.6, p: .55, j: .55 }, SMALL = 120;
export const ZIGZAG: Lane = { k: 2.1, p: .38, j: .8 };
const PAD = .08, TRAY_MAX = .4;

export const rtl = () => document.documentElement.dir === "rtl";
export const traySide = () => G.W > G.H;
const margin = () => clamp(G.MIN * .03, 8, 18);

// n pictures of size Z
export function strip(n: number, Z: number, side: boolean, lane: Lane): Strip {
  const M = margin(), top = G.TOP_PAD + 4, T = Z * lane.k, L = side ? G.H - top - M : G.W - 2 * M;
  const p = n > 1 ? Math.min(Z * 1.06, (L - Z * (1 + 2 * PAD)) / (n - 1)) : 0, len = Z * (1 + 2 * PAD) + (n - 1) * p;
  if (!side) return { tray: { x: (G.W - len) / 2, y: G.H - M - T, w: len, h: T }, room: { x: M, y: top, w: G.W - 2 * M, h: G.H - M - T - M - top }, p };
  const x = rtl() ? G.W - M - T : M;
  return { tray: { x, y: top + (L - len) / 2, w: T, h: len }, room: { x: rtl() ? M : x + T + M, y: top, w: G.W - T - 3 * M, h: L }, p };
}
// The size for N pictures: the biggest that fits along the edge and still leaves the room ok
export function looseSize(N: number, side: boolean, ok: (room: Box, Z: number) => boolean) {
  const M = margin(), L = side ? G.H - G.TOP_PAD - 4 - M : G.W - 2 * M;
  const size = (lane: Lane) => {
    let Z = Math.min(G.MIN * TRAY_MAX, L / (1 + 2 * PAD + (N - 1) * lane.p));
    while (Z > 24 && !ok(strip(N, Z, side, lane).room, Z)) Z *= .96;
    return Z;
  };
  const one = size(ONE), two = one < SMALL ? size(ZIGZAG) : 0;
  return two > one * 1.15 ? { Z: two, lane: ZIGZAG } : { Z: one, lane: ONE };
}
// Where the k-th of n lies: jx, jy (-1 to 1) its own small nudge across and along
export function looseAt(t: Strip, Z: number, lane: Lane, side: boolean, n: number, k: number, jx: number, jy: number) {
  const { tray: b, p } = t, free = p - Z * .9;   // a little room to wander along when they don't overlap
  const along = Z * (PAD + .5) + k * p + (free > 0 ? jy * Math.min(free, Z * .3) / 2 : 0);
  const a = (lane.k - 1) / 2 - .04, across = b[side ? "w" : "h"] / 2 + (n > 1 ? (k % 2 ? 1 : -1) * a * (lane.j + (1 - lane.j) * (jx + 1) / 2) * Z : jx * .05 * Z);
  return { x: side ? b.x + (rtl() ? b.w - across : across) : b.x + (rtl() ? b.w - along : along), y: side ? b.y + along : b.y + across };
}
// A small random turn for a picture in the tray, straightened when it is lifted
export const looseTilt = () => (Math.random() < .5 ? 1 : -1) * (2 + Math.random() * 3) * Math.PI / 180;

export function makeTray() {
  const el = document.createElement("div");
  el.className = "dragtray";
  return el;
}
export function placeTray(el: HTMLElement, t: Strip, Z: number) {
  const { x, y, w, h } = t.tray, s = el.style;
  s.left = x + "px"; s.top = y + "px"; s.width = w + "px"; s.height = h + "px"; s.borderRadius = Z * .8 * .3 + "px";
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
