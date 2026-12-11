import { ANT_SVG, FOODS, HILL_SVG } from "../ants/art";
import { BF_COLORS, butterflySVG, defsFor, gardenFlowerSVG } from "../butterflies/art";
import { LADYBUG_SVG, MUSHROOM_COLORS, mushroomSVG } from "../find/art";
import { f1, rng, tuft } from "../find/draw";
import { PETALS, flowerSVG } from "../flies/art";
import { wingsAt } from "../flies/look";

// "Build the picture": small garden scenes from the game's own art. Each is composed for one way of cutting it, with one
// thing of its own in every piece, so no two pieces look alike. Scene units: SW × SH, the board's shape

export const SW = 300, SH = 200;
export type Kind = "butterfly" | "bee" | "fly" | "ant" | "ladybug" | "mushroom" | "flower" | "daisy" | "food" | "hill" | "sun" | "cloud" | "leaf" | "stone";
// x, y: the centre; s: the picture's longer side; look: its colour or which food
export interface Prop { k: Kind; x: number; y: number; s: number; look?: number; flip?: boolean; rot?: number }
// cut: columns × rows it is made for; ground: where the grass starts
export interface Scene { id: string; cut: string; ground: number; props: Prop[] }

// How each thing comes alive when the picture is whole
export type Life = "flap" | "buzz" | "walk" | "wiggle" | "bounce" | "sway";
export const LIFE: Partial<Record<Kind, Life>> = { butterfly: "flap", bee: "buzz", fly: "buzz", ant: "walk", ladybug: "wiggle", mushroom: "bounce", flower: "sway", daisy: "sway" };

const SUN_SVG = `<svg viewBox="0 0 100 100"><g stroke="#FFB21E" stroke-width="7" stroke-linecap="round">${[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map(a => `<path d="M50 9V19" transform="rotate(${a} 50 50)"/>`).join("")}</g>
<circle cx="50" cy="50" r="27" fill="#FFD54A" stroke="#F2A516" stroke-width="3"/><circle cx="41" cy="45" r="3.4" fill="#5A3A14"/><circle cx="59" cy="45" r="3.4" fill="#5A3A14"/>
<path d="M40 56Q50 65 60 56" stroke="#5A3A14" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="34" cy="55" r="4" fill="#FF9E7A" opacity=".7"/><circle cx="66" cy="55" r="4" fill="#FF9E7A" opacity=".7"/>
<path d="M33 38Q38 30 46 28" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round" opacity=".5"/></svg>`;
const CLOUD_SVG = `<svg viewBox="0 0 120 70"><path d="M22 60Q4 60 6 45Q8 32 24 33Q26 14 46 13Q62 4 76 18Q96 12 102 32Q118 34 115 48Q113 60 98 60Z" fill="#fff" stroke="#A9C8E2" stroke-width="3" stroke-linejoin="round"/>
<path d="M30 30Q34 22 44 21M70 22Q78 19 86 26" stroke="#E2F0FB" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`;
const LEAF_SVG = `<svg viewBox="0 0 100 70"><path d="M6 40Q30 2 78 10Q96 14 94 32Q86 62 46 64Q20 64 6 40Z" fill="#5DBB69" stroke="#2F7A3E" stroke-width="3" stroke-linejoin="round"/>
<path d="M10 40Q48 34 88 20M40 37L52 22M60 31L74 16M38 38L50 52M60 31L72 46" stroke="#2F7A3E" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".7"/></svg>`;
const STONE_SVG = `<svg viewBox="0 0 100 60"><path d="M6 46Q2 20 30 10Q58 2 82 14Q98 24 94 44Q90 56 50 56Q10 56 6 46Z" fill="#B3ADA3" stroke="#7E786F" stroke-width="3.5"/>
<path d="M24 24Q38 13 56 14" stroke="#fff" stroke-opacity=".4" stroke-width="5" fill="none" stroke-linecap="round"/></svg>`;

const FLAP = [1, .73, .47, .2], BUZZ: (number | null)[] = [null, 0, .5, 1];
const antLegs = (a: number) => ANT_SVG.replace(/class="t([ab])" style="transform-origin:([\d.]+)px ([\d.]+)px"/g, (_, w: string, x: string, y: string) => `transform="rotate(${w === "a" ? a : -a} ${x} ${y})"`);
// A thing's picture; frame 0 is how it sits in the still picture, the others its movement
export function artOf(p: Prop, frame = 0): string {
  const look = p.look ?? 0;
  switch (p.k) {
    case "butterfly": return butterflySVG(BF_COLORS[look], false, FLAP[frame]);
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
    case "leaf": return LEAF_SVG;
    case "stone": return STONE_SVG;
  }
}
export const frameCount = (p: Prop) => p.k === "butterfly" ? FLAP.length : p.k === "bee" || p.k === "fly" ? BUZZ.length : p.k === "ant" ? 3 : 1;

const viewBox = (svg: string) => { const m = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/)!; return [+m[1], +m[2]]; };
// Its box in scene units
export function boxOf(p: Prop) {
  const [vw, vh] = viewBox(artOf(p)), a = vw / vh, w = a >= 1 ? p.s : p.s * a, h = a >= 1 ? p.s / a : p.s;
  return { x: p.x - w / 2, y: p.y - h / 2, w, h };
}
// A soft shadow where it stands on the grass: how far down its box, and how wide
const FOOT: Partial<Record<Kind, [number, number]>> = { mushroom: [.42, .6], ant: [.4, .72], food: [.36, .72], hill: [.28, .9], stone: [.4, .9], flower: [.48, .3], daisy: [.48, .3] };
export function fragOf(p: Prop, frame = 0) {
  const b = boxOf(p), foot = FOOT[p.k];
  let s = foot ? `<ellipse cx="${f1(p.x)}" cy="${f1(b.y + b.h * (.5 + foot[0]))}" rx="${f1(b.w * foot[1] / 2)}" ry="${f1(b.w * foot[1] * .09)}" fill="#1E5A2A" opacity=".22"/>` : "";
  s += artOf(p, frame).trim().replace("<svg", `<svg x="${f1(b.x)}" y="${f1(b.y)}" width="${f1(b.w)}" height="${f1(b.h)}" overflow="visible"`);
  if (p.flip) s = `<g transform="matrix(-1 0 0 1 ${f1(p.x * 2)} 0)">${s}</g>`;
  if (p.rot) s = `<g transform="rotate(${p.rot} ${f1(p.x)} ${f1(p.y)})">${s}</g>`;
  return s;
}
const DEFS = `<defs>${defsFor(BF_COLORS)}<linearGradient id="pz-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8FD3FF"/><stop offset="1" stop-color="#E2F5FF"/></linearGradient></defs>`;

// The whole picture; actors false leaves out the things that come alive, drawn on their own over it
export function sceneSVG(sc: Scene, actors = true) {
  const g = sc.ground, r = rng(sc.id.length * 977 + sc.id.charCodeAt(2) * 31);
  let s = `<svg viewBox="0 0 ${SW} ${SH}" preserveAspectRatio="none">${DEFS}<rect width="${SW}" height="${SH}" fill="url(#pz-sky)"/>
<path d="M0 ${g - 12}Q60 ${g - 34} 130 ${g - 16}T300 ${g - 14}V${SH}H0Z" fill="#A6DA8E"/>
<path d="M0 ${g + 4}Q150 ${g - 14} 300 ${g + 4}V${SH}H0Z" fill="#6CC26A" stroke="#2F7A3E" stroke-width="1.6"/>`;
  for (let i = 0; i < 3; i++) s += `<ellipse cx="${f1(30 + r() * 240)}" cy="${f1(g + 22 + r() * (SH - g - 36))}" rx="${f1(26 + r() * 20)}" ry="5" fill="#62B861"/>`;
  for (let i = 0; i < 9; i++) s += tuft(6 + (i + r() * .8) * 32, g + 14 + r() * (SH - g - 20), 9 + r() * 5);
  for (const p of sc.props) if (actors || !LIFE[p.k]) s += fragOf(p);
  return s + "</svg>";
}
// One thing alone, in its box with room round it for wings and steps, in scene units
export const ROOM = .3;
export function actorBox(p: Prop) {
  const b = boxOf(p), m = Math.max(b.w, b.h) * ROOM;
  return { x: b.x - m, y: b.y - m, w: b.w + 2 * m, h: b.h + 2 * m };
}
export function actorSVG(p: Prop, frame: number) {
  const b = actorBox(p);
  return `<svg viewBox="${f1(b.x)} ${f1(b.y)} ${f1(b.w)} ${f1(b.h)}">${DEFS}${fragOf(p, frame)}</svg>`;
}

const P = (k: Kind, x: number, y: number, s: number, more: Partial<Prop> = {}): Prop => ({ k, x, y, s, ...more });
export const SCENES: Scene[] = [
  // Two halves, side by side
  { id: "h-ant", cut: "2x1", ground: 128, props: [P("sun", 40, 40, 58), P("cloud", 226, 46, 80), P("food", 228, 142, 84, { look: 2 }), P("ant", 76, 146, 118)] },
  { id: "h-bf", cut: "2x1", ground: 128, props: [P("stone", 236, 170, 40), P("flower", 74, 118, 140), P("butterfly", 226, 76, 100, { look: 1 })] },
  { id: "h-bee", cut: "2x1", ground: 128, props: [P("stone", 64, 172, 38), P("daisy", 226, 118, 140, { look: 1 }), P("bee", 76, 72, 96)] },
  { id: "h-mush", cut: "2x1", ground: 128, props: [P("cloud", 54, 40, 66), P("leaf", 226, 148, 118), P("mushroom", 76, 132, 108), P("ladybug", 222, 136, 70, { rot: 20 })] },
  { id: "h-fly", cut: "2x1", ground: 128, props: [P("stone", 70, 170, 40), P("flower", 226, 118, 140, { look: 3 }), P("fly", 76, 74, 92)] },
  // Three strips
  { id: "s-garden", cut: "3x1", ground: 128, props: [P("sun", 250, 38, 52), P("flower", 50, 122, 112, { look: 2 }), P("mushroom", 250, 146, 80, { look: 1 }), P("butterfly", 150, 72, 84)] },
  { id: "s-ants", cut: "3x1", ground: 128, props: [P("sun", 46, 40, 52), P("cloud", 250, 46, 72), P("hill", 50, 156, 96), P("food", 250, 152, 70, { look: 3 }), P("ant", 150, 156, 92)] },
  { id: "s-fly", cut: "3x1", ground: 128, props: [P("stone", 50, 168, 40), P("daisy", 150, 124, 116), P("fly", 50, 76, 74), P("bee", 250, 74, 74)] },
  { id: "s-bugs", cut: "3x1", ground: 128, props: [P("cloud", 150, 46, 72), P("leaf", 50, 150, 90), P("mushroom", 150, 146, 82, { look: 2 }), P("ladybug", 50, 142, 56, { rot: -15 }), P("butterfly", 250, 76, 80, { look: 2 })] },
  { id: "s-sweet", cut: "3x1", ground: 128, props: [P("sun", 50, 40, 52), P("mushroom", 50, 146, 80, { look: 3 }), P("daisy", 250, 124, 116, { look: 2 }), P("bee", 150, 72, 76)] },
  // Four quarters
  { id: "q-sun", cut: "2x2", ground: 108, props: [P("sun", 75, 50, 72), P("mushroom", 75, 152, 80), P("butterfly", 225, 50, 82, { look: 3 }), P("ant", 225, 156, 104, { flip: true })] },
  { id: "q-bee", cut: "2x2", ground: 108, props: [P("cloud", 225, 50, 100), P("leaf", 225, 156, 100), P("daisy", 75, 150, 88, { look: 3 }), P("bee", 75, 50, 78), P("ladybug", 222, 148, 60, { rot: 15 })] },
  { id: "q-ant", cut: "2x2", ground: 108, props: [P("food", 225, 152, 72, { look: 1 }), P("butterfly", 75, 50, 82, { look: 1 }), P("fly", 225, 50, 72), P("ant", 75, 156, 104)] },
  { id: "q-mush", cut: "2x2", ground: 108, props: [P("sun", 75, 50, 70), P("flower", 75, 150, 92), P("mushroom", 225, 152, 78, { look: 4 }), P("bee", 225, 52, 76)] },
  { id: "q-hill", cut: "2x2", ground: 108, props: [P("cloud", 75, 48, 96), P("hill", 75, 158, 110), P("mushroom", 225, 152, 78, { look: 2 }), P("butterfly", 225, 50, 82)] },
  // Six: three across, two down
  { id: "x-red", cut: "3x2", ground: 106, props: [P("sun", 50, 48, 64), P("mushroom", 50, 152, 74), P("daisy", 150, 150, 90, { look: 1 }), P("butterfly", 150, 50, 74), P("bee", 250, 50, 70), P("ant", 250, 156, 90, { flip: true })] },
  { id: "x-blue", cut: "3x2", ground: 106, props: [P("cloud", 50, 48, 84), P("leaf", 50, 156, 88), P("flower", 150, 150, 90, { look: 2 }), P("food", 250, 152, 64, { look: 2 }), P("fly", 150, 50, 66), P("butterfly", 250, 50, 74, { look: 1 }), P("ladybug", 48, 148, 54, { rot: -12 })] },
  { id: "x-bread", cut: "3x2", ground: 106, props: [P("sun", 150, 48, 64), P("food", 150, 152, 66, { look: 1 }), P("mushroom", 250, 152, 74, { look: 1 }), P("bee", 50, 50, 70), P("butterfly", 250, 50, 74, { look: 3 }), P("ant", 50, 156, 90)] },
  { id: "x-hill", cut: "3x2", ground: 106, props: [P("cloud", 150, 48, 84), P("hill", 150, 158, 94), P("leaf", 250, 156, 88), P("daisy", 50, 150, 90), P("butterfly", 50, 50, 74, { look: 2 }), P("fly", 250, 50, 66), P("ladybug", 250, 148, 54, { rot: 12 })] },
  { id: "x-cookie", cut: "3x2", ground: 106, props: [P("sun", 150, 48, 64), P("food", 50, 152, 62, { look: 4 }), P("flower", 250, 150, 90, { look: 1 }), P("fly", 50, 50, 66), P("butterfly", 250, 50, 74), P("ant", 150, 156, 90, { flip: true })] },
  { id: "x-pink", cut: "3x2", ground: 106, props: [P("cloud", 50, 48, 84), P("food", 150, 152, 62), P("mushroom", 50, 152, 74, { look: 3 }), P("daisy", 250, 150, 90, { look: 2 }), P("bee", 150, 50, 70), P("butterfly", 250, 50, 74, { look: 2 })] },
  { id: "x-melon", cut: "3x2", ground: 106, props: [P("sun", 150, 48, 64), P("food", 50, 152, 66, { look: 3 }), P("mushroom", 250, 152, 74, { look: 2 }), P("butterfly", 50, 50, 74, { look: 1 }), P("bee", 250, 50, 70), P("ant", 150, 156, 90, { flip: true })] },
  { id: "x-leaf", cut: "3x2", ground: 106, props: [P("sun", 50, 48, 64), P("cloud", 250, 48, 84), P("leaf", 250, 156, 88), P("mushroom", 50, 152, 74, { look: 4 }), P("flower", 150, 150, 90), P("fly", 150, 50, 66), P("ladybug", 250, 148, 54, { rot: 10 })] },
  { id: "x-stone", cut: "3x2", ground: 106, props: [P("cloud", 150, 48, 84), P("hill", 50, 158, 94), P("daisy", 150, 150, 90, { look: 3 }), P("butterfly", 50, 50, 74, { look: 3 }), P("bee", 250, 50, 70), P("ant", 250, 156, 90, { flip: true })] },
];

// ---- Cutting ----
// One side of a piece, from (ax, ay) to (bx, by) in its own units: straight, or with a knob out of the piece (out 1) or
// into it (out -1). S: the knob's size, the same on every side. Pieces go round clockwise, so out is to the left of the way
const KNOB = [[.30, 0, .45, 0, .43, .06], [.40, .14, .32, .27, .50, .27], [.68, .27, .60, .14, .57, .06], [.55, 0, .70, 0, 1, 0]];
export const KNOB_OUT = .28;
function side(ax: number, ay: number, bx: number, by: number, out: number, S: number, sx: number, sy: number) {
  if (!out) return `L${f1(bx * sx)} ${f1(by * sy)}`;
  const L = Math.hypot(bx - ax, by - ay), dx = (bx - ax) / L, dy = (by - ay) / L, nx = dy, ny = -dx;
  const at = (u: number, v: number) => {
    const along = u === 0 ? 0 : u === 1 ? L : (u - .5) * S + L / 2;
    return `${f1((ax + dx * along + nx * v * S * out) * sx)} ${f1((ay + dy * along + ny * v * S * out) * sy)}`;
  };
  return KNOB.map(([u1, v1, u2, v2, u3, v3]) => `C${at(u1, v1)} ${at(u2, v2)} ${at(u3, v3)}`).join("");
}
// outs: top, right, bottom, left. sx, sy: scale to pixels
export function piecePath(x0: number, y0: number, w: number, h: number, outs: number[], S: number, sx = 1, sy = 1) {
  const x1 = x0 + w, y1 = y0 + h;
  return `M${f1(x0 * sx)} ${f1(y0 * sy)}` + side(x0, y0, x1, y0, outs[0], S, sx, sy) + side(x1, y0, x1, y1, outs[1], S, sx, sy) +
    side(x1, y1, x0, y1, outs[2], S, sx, sy) + side(x0, y1, x0, y0, outs[3], S, sx, sy) + "Z";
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
