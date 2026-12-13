import { ANT_SVG, FOODS, HILL_SVG } from "../ants/art";
import { BF_COLORS, butterflySVG, defsFor, gardenFlowerSVG } from "../butterflies/art";
import { LADYBUG_SVG, MUSHROOM_COLORS, mushroomSVG } from "../find/art";
import { Pic, f1, rng } from "../find/draw";
import { PETALS, flowerSVG } from "../flies/art";
import { wingsAt } from "../flies/look";

// "Build the picture": painted garden scenes (src/puzzle/scenes.ts) from the parts the Search pictures are built of and
// the game's own bugs, flowers and food. Any scene can be cut for any level, and it may come mirrored. Scene units: SW × SH

export const SW = 900, SH = 600, ROUND = 28;
export type Kind = "butterfly" | "bee" | "fly" | "ant" | "ladybug" | "mushroom" | "flower" | "daisy" | "food" | "hill" | "sun" | "cloud";
// x, y: the centre; s: the picture's longer side; look: its colour or which food
export interface Prop { k: Kind; x: number; y: number; s: number; look?: number; flip?: boolean; rot?: number }
// horizon: where the far hills meet the sky (a share of SH); paint: the land, from the Search parts
export interface Scene { id: string; horizon: number; paint(p: Pic): void; props: Prop[] }

// How each thing comes alive when the picture is whole
export type Life = "flap" | "buzz" | "walk" | "wiggle" | "bounce" | "sway";
export const LIFE: Partial<Record<Kind, Life>> = { butterfly: "flap", bee: "buzz", fly: "buzz", ant: "walk", ladybug: "wiggle", mushroom: "bounce", flower: "sway", daisy: "sway" };
const SKY: Partial<Record<Kind, true>> = { sun: true, cloud: true };   // behind the trees and hills

const SUN_SVG = `<svg viewBox="0 0 100 100"><g stroke="#FFB21E" stroke-width="7" stroke-linecap="round">${[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map(a => `<path d="M50 9V19" transform="rotate(${a} 50 50)"/>`).join("")}</g>
<circle cx="50" cy="50" r="27" fill="#FFD54A" stroke="#F2A516" stroke-width="3"/><circle cx="41" cy="45" r="3.4" fill="#5A3A14"/><circle cx="59" cy="45" r="3.4" fill="#5A3A14"/>
<path d="M40 56Q50 65 60 56" stroke="#5A3A14" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="34" cy="55" r="4" fill="#FF9E7A" opacity=".7"/><circle cx="66" cy="55" r="4" fill="#FF9E7A" opacity=".7"/>
<path d="M33 38Q38 30 46 28" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round" opacity=".5"/></svg>`;
const CLOUD_SVG = `<svg viewBox="0 0 120 70"><path d="M22 60Q4 60 6 45Q8 32 24 33Q26 14 46 13Q62 4 76 18Q96 12 102 32Q118 34 115 48Q113 60 98 60Z" fill="#fff" stroke="#A9C8E2" stroke-width="3" stroke-linejoin="round"/>
<path d="M30 30Q34 22 44 21M70 22Q78 19 86 26" stroke="#E2F0FB" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`;

const FLAP = [1, .73, .47, .2], BUZZ: (number | null)[] = [null, 0, .5, 1];
const antLegs = (a: number) => ANT_SVG.replace(/class="t([ab])" style="transform-origin:([\d.]+)px ([\d.]+)px"/g, (_, w: string, x: string, y: string) => `transform="rotate(${w === "a" ? a : -a} ${x} ${y})"`);
const noSticker = (svg: string) => svg.replace(/<path d="[^"]*" fill="none" stroke="#fff" stroke-width="7" stroke-linejoin="round"\/>/g, "");
// A thing's picture; frame 0 is how it sits in the still picture, the others its movement
export function artOf(p: Prop, frame = 0): string {
  const look = p.look ?? 0;
  switch (p.k) {
    case "butterfly": return noSticker(butterflySVG(BF_COLORS[look], false, FLAP[frame]));
    case "bee": case "fly": return wingsAt(p.k, BUZZ[frame]);
    case "ant": return frame ? antLegs(frame === 1 ? 12 : -12) : ANT_SVG;
    case "ladybug": return LADYBUG_SVG;
    case "mushroom": return mushroomSVG(MUSHROOM_COLORS[look]);
    case "flower": return gardenFlowerSVG(BF_COLORS[look], 0);
    case "daisy": return flowerSVG(PETALS[look]);
    case "food": return FOODS[look];
    case "hill": return HILL_SVG;
    case "sun": return SUN_SVG;
    case "cloud": return CLOUD_SVG;
  }
}
export const frameCount = (p: Prop) => p.k === "butterfly" ? FLAP.length : p.k === "bee" || p.k === "fly" ? BUZZ.length : p.k === "ant" ? 3 : 1;

const viewBox = (svg: string) => { const m = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/)!; return [+m[1], +m[2]]; };
// Its box in scene units
export function boxOf(p: Prop) {
  const [vw, vh] = viewBox(artOf(p)), a = vw / vh, w = a >= 1 ? p.s : p.s * a, h = a >= 1 ? p.s / a : p.s;
  return { x: p.x - w / 2, y: p.y - h / 2, w, h };
}
// A soft shadow where it stands on the ground: how far down its box, and how wide
const FOOT: Partial<Record<Kind, [number, number]>> = { mushroom: [.42, .6], ant: [.4, .72], food: [.36, .72], hill: [.28, .9], flower: [.48, .3], daisy: [.48, .3], ladybug: [.4, .6] };
export function fragOf(p: Prop, frame = 0) {
  const b = boxOf(p), foot = FOOT[p.k];
  let s = foot ? `<ellipse cx="${f1(p.x)}" cy="${f1(b.y + b.h * (.5 + foot[0]))}" rx="${f1(b.w * foot[1] / 2)}" ry="${f1(b.w * foot[1] * .09)}" fill="#1E5A2A" opacity=".22"/>` : "";
  s += artOf(p, frame).trim().replace("<svg", `<svg x="${f1(b.x)}" y="${f1(b.y)}" width="${f1(b.w)}" height="${f1(b.h)}" overflow="visible"`);
  if (p.flip) s = `<g transform="matrix(-1 0 0 1 ${f1(p.x * 2)} 0)">${s}</g>`;
  if (p.rot) s = `<g transform="rotate(${p.rot} ${f1(p.x)} ${f1(p.y)})">${s}</g>`;
  return s;
}
const defs = (W: number, H: number) => `<defs>${defsFor(BF_COLORS)}<linearGradient id="pz-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8FD3FF"/><stop offset=".7" stop-color="#D6F0FF"/></linearGradient>` +
  `<clipPath id="pz-round"><rect width="${W}" height="${H}" rx="${ROUND}"/></clipPath>` +
  `<filter id="pz-night" color-interpolation-filters="sRGB"><feColorMatrix values=".8 0 0 0 0 0 .82 0 0 0 0 0 .88 0 .02 0 0 0 1 0"/></filter></defs>`;
const DEFS = defs(SW, SH);
const dim = (s: string, night: boolean) => night ? `<g filter="url(#pz-night)">${s}</g>` : s;   // a little darker at night, still in colour

// Its things where they are in the picture shown, mirrored or not. W, H: the picture's size in scene units
export const propsOf = (sc: Scene, mirror: boolean, W = SW) => mirror ? sc.props.map(p => ({ ...p, x: W - p.x, flip: !p.flip, rot: p.rot && -p.rot })) : sc.props;
const seedOf = (id: string) => [...id].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7);
// Its land, painted: the parts and the places they offer (p.spots), unmirrored
export function landOf(sc: Scene, W = SW, H = SH) { const p = new Pic(W, H, seedOf(sc.id), 0, false); sc.paint(p); return p; }
// The sky with far hills, the land, the things in it; actors false leaves out the things that come alive, drawn on their own
export function sceneSVG(sc: Scene, mirror: boolean, actors = true, night = false, W = SW, H = SH) {
  const p = landOf(sc, W, H), r = rng(seedOf(sc.id) + 1), g = sc.horizon * H, props = propsOf(sc, mirror, W);
  const turn = (s: string) => mirror ? `<g transform="matrix(-1 0 0 1 ${W} 0)">${s}</g>` : s, a = 20 + r() * 30, b = 20 + r() * 30;
  const back = `<rect width="${W}" height="${H}" fill="url(#pz-sky)"/><path d="M0 ${f1(g - a)}Q${f1(W * (.2 + r() * .15))} ${f1(g - a - 50)} ${f1(W * .5)} ${f1(g - 18)}T${W} ${f1(g - b)}V${H}H0Z" fill="#A6DA8E" stroke="#8CC777" stroke-width="3"/>`;
  let s = turn(back);
  for (const q of props) if (SKY[q.k]) s += fragOf(q);
  s += turn(p.back + p.front);
  for (const q of props) if (!SKY[q.k] && (actors || !LIFE[q.k])) s += fragOf(q);
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${W === SW && H === SH ? DEFS : defs(W, H)}<g clip-path="url(#pz-round)">${dim(s, night)}</g></svg>`;
}
// One thing alone, in its box with room round it for wings and steps, in scene units
export const ROOM = .3;
export function actorBox(p: Prop) {
  const b = boxOf(p), m = Math.max(b.w, b.h) * ROOM;
  return { x: b.x - m, y: b.y - m, w: b.w + 2 * m, h: b.h + 2 * m };
}
export function actorSVG(p: Prop, frame: number, night = false) {
  const b = actorBox(p);
  return `<svg viewBox="${f1(b.x)} ${f1(b.y)} ${f1(b.w)} ${f1(b.h)}">${DEFS}${dim(fragOf(p, frame), night)}</svg>`;
}

// ---- Cutting ----
// One side of a piece, from (ax, ay) to (bx, by) in its own units: straight, or with a knob out of the piece (out 1) or
// into it (out -1). S: the knob's size, the same on every side. Pieces go round clockwise, so out is to the left of the way
const KNOB = [[.30, 0, .45, 0, .43, .06], [.40, .14, .32, .27, .50, .27], [.68, .27, .60, .14, .57, .06], [.55, 0, .70, 0, 1, 0]];
export const KNOB_OUT = .28, KNOB_K = .85;   // KNOB_K: the knob's size in a puzzle, a share of the piece's shorter side
function side(ax: number, ay: number, bx: number, by: number, out: number, S: number, sx: number, sy: number) {
  const L = Math.hypot(bx - ax, by - ay), dx = (bx - ax) / L, dy = (by - ay) / L, nx = dy, ny = -dx;
  const at = (u: number, v: number) => {
    const along = u === 0 ? 0 : u === 1 ? L : (u - .5) * S + L / 2;
    return `${f1((ax + dx * along + nx * v * S * out) * sx)} ${f1((ay + dy * along + ny * v * S * out) * sy)}`;
  };
  return KNOB.map(([u1, v1, u2, v2, u3, v3]) => `C${at(u1, v1)} ${at(u2, v2)} ${at(u3, v3)}`).join("");
}
// A side: its stretches in the order the piece goes round, each [length, out]; out 0 straight, 1 a knob out, -1 a knob in
export type Side = [number, number][];
// sides: top, right, bottom, left, each a Side or one out for the whole side. sx, sy: scale to pixels. round: the corners'
// radii (top left, top right, bottom right, bottom left), only where two straight sides meet
export function piecePath(x0: number, y0: number, w: number, h: number, sides: (number | Side)[], S: number, sx = 1, sy = 1, round = [0, 0, 0, 0]) {
  const c = [[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]];
  const pt = (x: number, y: number) => `${f1(x * sx)} ${f1(y * sy)}`;
  const near = (i: number, j: number, r: number) => { const [ax, ay] = c[i], [bx, by] = c[j], L = Math.hypot(bx - ax, by - ay); return pt(ax + (bx - ax) * r / L, ay + (by - ay) * r / L); };
  let d = "M" + near(0, 1, round[0]);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, r = round[j], [ax, ay] = c[i], [bx, by] = c[j], L = Math.hypot(bx - ax, by - ay), sd = sides[i];
    const segs: Side = typeof sd === "number" ? [[L, sd]] : sd;
    let at = 0;
    segs.forEach(([len, out], n) => {
      const t0 = at / L, t1 = (at += len) / L;
      if (out) d += side(ax + (bx - ax) * t0, ay + (by - ay) * t0, ax + (bx - ax) * t1, ay + (by - ay) * t1, out, S, sx, sy);
      else d += "L" + (n === segs.length - 1 ? near(j, i, r) : pt(ax + (bx - ax) * t1, ay + (by - ay) * t1));
    });
    if (r) d += `A${f1(r * sx)} ${f1(r * sy)} 0 0 1 ${near(j, (j + 1) % 4, r)}`;
  }
  return d + "Z";
}
// How a picture is cut: rows, top to bottom, of equal height, each into its number of equal pieces. Pieces side by side
// share a knob; between rows each stretch where a piece meets one below gets a knob when it is long enough for one.
// S: the knobs' size, the same everywhere. Scene units; the pieces in reading order
export interface Part { x: number; y: number; w: number; h: number; sides: Side[] }
export interface Cut { rows: number[]; parts: Part[]; S: number }
export function cutFor(rows: number[]): Cut {
  const R = rows.length, h = SH / R, S = Math.min(h, ...rows.map(n => SW / n)) * KNOB_K, r = () => Math.random() < .5 ? 1 : -1;
  const line: Part[][] = rows.map((n, y) => Array.from({ length: n }, (_, x) => ({ x: x * SW / n, y: y * h, w: SW / n, h, sides: [[], [[h, 0]], [], [[h, 0]]] as Side[] })));
  for (const row of line) row.forEach((a, x) => { const b = row[x + 1]; if (!b) return; const o = r(); a.sides[1] = [[h, o]]; b.sides[3] = [[h, -o]]; });
  line.forEach((row, y) => {
    if (y === 0) row.forEach(a => a.sides[0].push([a.w, 0]));
    if (y === R - 1) row.forEach(a => a.sides[2].push([a.w, 0]));
    const below = line[y + 1];
    if (!below) return;
    const xs = [...new Set([...row, ...below].flatMap(p => [p.x, p.x + p.w]).map(v => Math.round(v * 1e3) / 1e3))].sort((a, b) => a - b);
    for (let k = 0; k < xs.length - 1; k++) {
      const a = xs[k], len = xs[k + 1] - a, mid = a + len / 2, o = len >= S * .7 ? r() : 0;   // knob into the row below: 1
      row.find(p => p.x < mid && mid < p.x + p.w)!.sides[2].push([len, o]);
      below.find(p => p.x < mid && mid < p.x + p.w)!.sides[0].push([len, -o]);
    }
  });
  for (const row of line) row.forEach(p => p.sides[2].reverse());   // the bottom goes right to left
  return { rows, parts: line.flat(), S };
}

// ---- The menu tile, the door's peek and the level banner ----
const PIC = (id: string, x: number, y: number, w: number, h: number) => `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${w * .12}"/></clipPath>`;
const HOLE = piecePath(44, 26, 34, 30, [0, 0, 1, 1], 30);
// A picture with one piece lifted out of it: the piece that holds the sun
export const PUZZLE_ICO = `<svg viewBox="0 0 100 100" aria-hidden="true"><defs>${PIC("pzi-p", 6, 26, 72, 62)}<clipPath id="pzi-h"><path d="${HOLE}"/></clipPath></defs>
<g clip-path="url(#pzi-p)"><rect x="6" y="26" width="72" height="62" fill="#8FD3FF"/><path d="M6 68Q42 58 78 68V88H6Z" fill="#6CC26A"/>
  <path d="M22 86Q20 76 22 70" stroke="#3F9B53" stroke-width="3" fill="none"/>${[0, 72, 144, 216, 288].map(a => `<ellipse cx="22" cy="62" rx="4.6" ry="6.4" fill="#F0282D" transform="rotate(${a} 22 68)"/>`).join("")}<circle cx="22" cy="68" r="3.6" fill="#FFF3C4"/>
  <path d="${HOLE}" fill="#3B6E9A" opacity=".45"/></g>
<rect x="6" y="26" width="72" height="62" rx="8.6" fill="none" stroke="#fff" stroke-width="5"/>
<path d="${HOLE}" fill="none" stroke="#fff" stroke-width="2.2" stroke-dasharray="4 3"/>
<g transform="translate(14 -17) rotate(12 61 41)"><path d="${HOLE}" fill="#000" opacity=".2" transform="translate(2 5)"/>
  <g clip-path="url(#pzi-h)"><rect x="40" y="20" width="44" height="46" fill="#8FD3FF"/><circle cx="61" cy="41" r="9" fill="#FFD54A" stroke="#F2A516" stroke-width="2"/></g>
  <path d="${HOLE}" fill="none" stroke="#fff" stroke-width="3.4" stroke-linejoin="round"/></g>
</svg>`;
// One piece with a bit of garden in it: for the door and the level banner (n: its own ids)
export function pieceSVG(n: string) {
  const d = piecePath(24, 24, 52, 52, [1, 1, -1, -1], 52);
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><clipPath id="pzp-${n}"><path d="${d}"/></clipPath></defs>
<g clip-path="url(#pzp-${n})"><rect width="100" height="100" fill="#8FD3FF"/><path d="M0 60Q50 50 100 60V100H0Z" fill="#6CC26A"/><circle cx="62" cy="30" r="9" fill="#FFD54A" stroke="#F2A516" stroke-width="2"/>
  ${[0, 72, 144, 216, 288].map(a => `<ellipse cx="40" cy="57" rx="4.4" ry="6" fill="#F0282D" transform="rotate(${a} 40 63)"/>`).join("")}<circle cx="40" cy="63" r="3.4" fill="#FFF3C4"/></g>
<path d="${d}" fill="none" stroke="#2F7A3E" stroke-width="3" stroke-linejoin="round"/></svg>`;
}
