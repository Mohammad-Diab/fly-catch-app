// "Search": the parts the pictures are built from, each drawn in the style of the things that hide in them (dark
// outlines, soft highlights) and each adding its own hiding places. Sizes are fractions of the screen's shorter side

export type Fit = "bug" | "flower" | "mushroom" | "food";
export interface Spot { id: string; x: number; y: number; size: number; fits: Fit[]; angle: number; shadow: boolean }

export function rng(seed: number) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const f1 = (n: number) => n.toFixed(1);
export const EDGE = "#2F7A3E";
const GREENS = ["#4FAE5E", "#5DBB69", "#46A457"];
const BARK = ["#8A5A3B", "#5C3A22"], WOOD = ["#D9985A", "#9C6331"], WOOD_LIGHT = ["#E0A464", "#9C6331"];

// One picture being drawn: the screen, the random numbers, the mirror, and the places found so far
export class Pic {
  back = ""; front = ""; spots: Spot[] = []; decos: { x: number; y: number; r: number }[] = [];
  readonly k: number; readonly flip: boolean; readonly dir: number; readonly rand: () => number;
  constructor(readonly W: number, readonly H: number, seed: number, readonly top: number, flip?: boolean) {
    this.k = Math.min(W, H); this.rand = rng(seed); this.flip = flip ?? this.rand() < .5; this.dir = this.flip ? -1 : 1;
  }
  X(u: number) { return (this.flip ? 1 - u : u) * this.W; }
  Y(v: number) { return v * this.H; }
  pick<T>(a: T[]) { return a[Math.floor(this.rand() * a.length)]; }
  // A hiding place, kept only if what hides there would clear the strip at the top
  spot(id: string, x: number, y: number, size: number, fits: Fit[], angle = 0, shadow = false) {
    if (y - size * this.k * .6 > this.top) this.spots.push({ id, x, y, size, fits, angle, shadow });
  }
  tilt(range = 50) { return (this.rand() - .5) * range; }
  // Something in the picture that isn't ground, sky, a tree, a fence or water: tapping it is a mistake
  deco(x: number, y: number, r: number) { this.decos.push({ x, y, r }); }
}

// ---- Pieces (strings only) ----
export function clump(x: number, y: number, r: number, n: number, rand: () => number, greens = GREENS, edge = EDGE) {
  const cs: [number, number, number, string][] = [];
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2, d = rand() * r * .55;
    cs.push([x + Math.cos(a) * d, y + Math.sin(a) * d * .8, r * (.42 + rand() * .22), greens[Math.floor(rand() * greens.length)]]);
  }
  const w = Math.max(2.5, r * .05);
  return cs.map(([cx, cy, cr]) => `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(cr + w)}" fill="${edge}"/>`).join("") +
    cs.map(([cx, cy, cr, c]) => `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(cr)}" fill="${c}"/>`).join("") +
    cs.slice(0, 3).map(([cx, cy, cr]) => `<path d="M${f1(cx - cr * .5)} ${f1(cy - cr * .2)}q${f1(cr * .3)} ${f1(-cr * .4)} ${f1(cr * .7)} ${f1(-cr * .35)}" stroke="#fff" stroke-opacity=".3" stroke-width="${f1(w)}" fill="none" stroke-linecap="round"/>`).join("");
}
// Flowers in the same style as the ones to find (six outlined petals), in colours none of those use
export const DECO = [["#FF9FC4", "#C2457A"], ["#FFFFFF", "#9C8A70"], ["#FFB061", "#C46A1C"]];
export function bloom(x: number, y: number, r: number, c: string[], stem: boolean) {
  const sw = Math.max(1.5, r * .12);
  let s = stem ? `<path d="M${f1(x)} ${f1(y)}Q${f1(x - r * .2)} ${f1(y + r * 1.8)} ${f1(x)} ${f1(y + r * 3.2)}" stroke="#3F9B53" stroke-width="${f1(r * .3)}" fill="none" stroke-linecap="round"/>` : "";
  for (let i = 0; i < 6; i++) s += `<ellipse cx="${f1(x)}" cy="${f1(y - r * .55)}" rx="${f1(r * .32)}" ry="${f1(r * .5)}" fill="${c[0]}" stroke="${c[1]}" stroke-width="${f1(sw)}" transform="rotate(${i * 60} ${f1(x)} ${f1(y)})"/>`;
  return s + `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r * .3)}" fill="#FFE08A" stroke="${c[1]}" stroke-width="${f1(sw)}"/>`;
}
// Brown mushrooms, a colour none of the ones to find use
export function toadstool(x: number, y: number, r: number) {
  const w = Math.max(1.5, r * .08);
  return `<path d="M${f1(x - r * .25)} ${f1(y - r * .2)}Q${f1(x - r * .3)} ${f1(y + r * .5)} ${f1(x - r * .33)} ${f1(y + r * .7)}Q${f1(x)} ${f1(y + r * .82)} ${f1(x + r * .33)} ${f1(y + r * .7)}Q${f1(x + r * .3)} ${f1(y + r * .5)} ${f1(x + r * .25)} ${f1(y - r * .2)}Z" fill="#F4E6CC" stroke="#C9A97C" stroke-width="${f1(w)}"/>` +
    `<path d="M${f1(x - r)} ${f1(y - r * .15)}Q${f1(x - r)} ${f1(y - r * 1.1)} ${f1(x)} ${f1(y - r * 1.15)}Q${f1(x + r)} ${f1(y - r * 1.1)} ${f1(x + r)} ${f1(y - r * .15)}Q${f1(x)} ${f1(y + r * .05)} ${f1(x - r)} ${f1(y - r * .15)}Z" fill="#B07A45" stroke="#6E4524" stroke-width="${f1(w)}"/>` +
    `<circle cx="${f1(x - r * .35)}" cy="${f1(y - r * .65)}" r="${f1(r * .16)}" fill="#E8CFA6"/><circle cx="${f1(x + r * .3)}" cy="${f1(y - r * .78)}" r="${f1(r * .12)}" fill="#E8CFA6"/>`;
}
export const tuft = (x: number, y: number, k: number, c = "#4E9E4A") =>
  `<g fill="${c}" stroke="${EDGE}" stroke-width="1.6" stroke-linejoin="round" transform="translate(${f1(x)} ${f1(y)}) scale(${(k / 30).toFixed(3)})"><path d="M-14 0Q-14 -16 -22 -26Q-8 -16 -6 0Z"/><path d="M-6 0Q-4 -22 4 -34Q0 -16 4 0Z"/><path d="M2 0Q8 -18 20 -24Q8 -12 10 0Z"/></g>`;
export const stone = (x: number, y: number, rx: number, ry: number, fill = "#B3ADA3", edge = "#7E786F") =>
  `<path d="M${f1(x - rx)} ${f1(y + ry * .4)}Q${f1(x - rx * 1.05)} ${f1(y - ry * .6)} ${f1(x - rx * .3)} ${f1(y - ry)}Q${f1(x + rx * .5)} ${f1(y - ry * 1.15)} ${f1(x + rx)} ${f1(y - ry * .1)}Q${f1(x + rx * 1.05)} ${f1(y + ry * .7)} ${f1(x)} ${f1(y + ry * .75)}Q${f1(x - rx * .7)} ${f1(y + ry * .8)} ${f1(x - rx)} ${f1(y + ry * .4)}Z" fill="${fill}" stroke="${edge}" stroke-width="${f1(Math.max(2, rx * .05))}"/>` +
  `<path d="M${f1(x - rx * .55)} ${f1(y - ry * .45)}Q${f1(x - rx * .1)} ${f1(y - ry * .85)} ${f1(x + rx * .35)} ${f1(y - ry * .7)}" stroke="#fff" stroke-opacity=".35" stroke-width="${f1(Math.max(2, rx * .08))}" fill="none" stroke-linecap="round"/>`;
const postShape = (x: number, top: number, bot: number, w: number) =>
  `<path d="M${f1(x)} ${f1(bot)}V${f1(top + w * .5)}L${f1(x + w / 2)} ${f1(top)}L${f1(x + w)} ${f1(top + w * .5)}V${f1(bot)}Z" fill="${WOOD_LIGHT[0]}" stroke="${WOOD_LIGHT[1]}" stroke-width="2.5" stroke-linejoin="round"/>`;
const plank = (x: number, y: number, w: number, h: number, c = WOOD) =>
  `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="3" fill="${c[0]}" stroke="${c[1]}" stroke-width="2.5"/>`;

// ---- Parts that add hiding places ----
export function ground(p: Pic, v: number, fill = "#6CC26A", patch = "#62B861") {
  const g = p.Y(v), k = p.k;
  p.back += `<path d="M0 ${f1(g + k * .05)}Q${f1(p.W / 2)} ${f1(g - k * .06)} ${f1(p.W)} ${f1(g + k * .05)}V${f1(p.H)}H0Z" fill="${fill}" stroke="${EDGE}" stroke-width="3"/>`;
  for (let i = 0; i < 4; i++) p.back += `<ellipse cx="${f1(p.rand() * p.W)}" cy="${f1(g + k * .12 + p.rand() * (p.H - g - k * .2))}" rx="${f1(k * (.12 + p.rand() * .1))}" ry="${f1(k * .035)}" fill="${patch}"/>`;
  for (let i = 0; i < 10; i++) p.back += tuft(p.rand() * p.W, g + k * .07 + p.rand() * (p.H - g - k * .1), k * (.045 + p.rand() * .03));
  return g;
}
// A tree: bugs on the bark and among the leaves, something at its roots. leaves: how many leaf places
export function tree(p: Pic, id: string, u: number, v: number, r: number, leaves = 3, greens = GREENS) {
  const k = p.k, tx = p.X(u), tb = p.Y(v), cr = r * k, cy = tb - k * .25 - cr * .55, tw = k * .065 * Math.min(1.2, r / .3), d = p.dir;
  p.back += `<path d="M${f1(tx - tw * 1.5)} ${f1(tb + tw * .1)}Q${f1(tx - tw * .8)} ${f1(tb - tw * .3)} ${f1(tx - tw * .7)} ${f1(tb - tw)}Q${f1(tx - tw * .6)} ${f1(cy + cr * .4)} ${f1(tx - tw * .45)} ${f1(cy)}L${f1(tx + tw * .45)} ${f1(cy)}Q${f1(tx + tw * .6)} ${f1(cy + cr * .4)} ${f1(tx + tw * .7)} ${f1(tb - tw)}Q${f1(tx + tw * .8)} ${f1(tb - tw * .3)} ${f1(tx + tw * 1.5)} ${f1(tb + tw * .1)}Q${f1(tx)} ${f1(tb + tw * .45)} ${f1(tx - tw * 1.5)} ${f1(tb + tw * .1)}Z" fill="${BARK[0]}" stroke="${BARK[1]}" stroke-width="3" stroke-linejoin="round"/>`;
  p.back += `<path d="M${f1(tx - tw * .2)} ${f1(cy + cr * .7)}q${f1(tw * .3)} ${f1(tw)} 0 ${f1(tw * 2)}M${f1(tx + tw * .25)} ${f1(tb - tw * 2.6)}q${f1(-tw * .3)} ${f1(tw * .8)} 0 ${f1(tw * 1.6)}" stroke="${BARK[1]}" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
  p.back += clump(tx, cy, cr, 15, p.rand, greens);
  const mid = (cy + cr * .6 + tb) / 2;
  p.spot(id + "Bark1", tx, mid - k * .03, .075, ["bug"], -90 * d);
  p.spot(id + "Bark2", tx + tw * .15, mid + k * .07, .07, ["bug"], 90 * d);
  p.spot(id + "Roots1", tx - tw * 2.3 * d, tb - k * .025, .1, ["mushroom", "flower"], 0, true);
  p.spot(id + "Roots2", tx + tw * 2.1 * d, tb + k * .02, .1, ["mushroom", "flower"], 0, true);
  p.front += tuft(tx - tw * 3.4 * d, tb + k * .035, k * .075);
  const at = [[-.75, .1], [-2.35, .12], [-1.55, -.15], [-.2, .35], [-2.9, .3]].slice(0, leaves);
  at.forEach(([a, dy], i) => {
    const lx = tx + Math.cos(a) * cr * .58, ly = cy + Math.sin(a) * cr * .45 + cr * (.25 + dy);
    p.spot(id + "Leaf" + i, lx, ly, .075, ["bug"], p.tilt());
    p.front += clump(lx + k * .035, ly + k * .05, k * .05, 3, p.rand, greens);
  });
}
// A bush: a bug in its leaves, a mushroom or flower at its foot
export function bush(p: Pic, id: string, u: number, v: number, r: number) {
  const k = p.k, bx = p.X(u), by = p.Y(v), rr = r * k;
  p.back += clump(bx, by, rr, 11, p.rand);
  const sx = bx + rr * .25 * (p.rand() < .5 ? 1 : -1), sy = by - rr * .15;
  p.spot(id + "Leaf", sx, sy, .075, ["bug"], p.tilt());
  p.front += clump(sx + rr * .28, sy + rr * .45, rr * .34, 3, p.rand);
  p.spot(id + "Foot", bx - rr * .7, by + rr * .3, .09, ["mushroom", "flower"], 0, true);
  p.front += tuft(bx - rr * .2, by + rr * .75, k * .07);
}
// A picket fence from u0 to u1: bugs on the rails and a post top, one peeking from behind a post
export function fence(p: Pic, id: string, u0: number, u1: number, v: number) {
  const k = p.k, x0 = Math.min(p.X(u0), p.X(u1)), x1 = Math.max(p.X(u0), p.X(u1)), fy = p.Y(v), ph = k * .2, pw = k * .04, step = k * .11;
  const posts: number[] = [];
  for (let x = x0 + pw; x < x1 - pw; x += step) posts.push(x);
  posts.forEach(x => { p.back += postShape(x, fy - ph * .5, fy + ph * .6, pw); });
  p.back += plank(x0, fy - ph * .25, x1 - x0, k * .03) + plank(x0, fy + ph * .2, x1 - x0, k * .03);
  p.spot(id + "Rail1", x0 + (x1 - x0) * .22, fy - ph * .25 - k * .02, .075, ["bug"]);
  p.spot(id + "Rail2", x0 + (x1 - x0) * .7, fy + ph * .2 - k * .02, .07, ["bug"]);
  if (posts.length > 2) p.spot(id + "Top", posts[1] + pw / 2, fy - ph * .5 - k * .02, .065, ["bug"], p.tilt(30));
  if (posts.length > 3) {
    const px = posts[posts.length - 2];
    p.spot(id + "Behind", px + pw * .5 + k * .045, fy + ph * .02, .075, ["bug"]);   // peeks out beside the post
    p.front += postShape(px, fy - ph * .5, fy + ph * .6, pw);
  }
}
// A row of flowers from u0 to u1, with gaps where the flowers to find grow, and a bug on one of them
export function bed(p: Pic, id: string, u0: number, u1: number, v: number, r: number, gaps: number, front: boolean) {
  const k = p.k, x0 = Math.min(p.X(u0), p.X(u1)), x1 = Math.max(p.X(u0), p.X(u1)), y = p.Y(v), rr = k * r;
  const gx = Array.from({ length: gaps }, (_, i) => x0 + (x1 - x0) * ((i + .5) / gaps + p.tilt(.08)));
  gx.forEach((x, i) => p.spot(id + i, x, y - rr * 1.2, .1 * r / .035, ["flower", "mushroom"], 0, i % 2 === 1));
  let s = "";
  for (let x = x0 + rr; x < x1; x += rr * (3.2 + p.rand() * 1.4)) if (gx.every(g => Math.abs(x - g) > rr * 1.7)) {
    const fy = y + p.tilt(rr);
    s += bloom(x, fy, rr * (.85 + p.rand() * .3), p.pick(DECO), true);
    p.deco(x, fy, rr * 1.1);
  }
  if (front) p.front += s; else p.back += s;
  p.spot(id + "Bug", x0 + (x1 - x0) * (.3 + p.rand() * .4), y - rr * 1.5, .065, ["bug"], p.tilt(30));
}
// A pond: lily pads to sit on, reeds at one end, something on the shore. pads: how many pads
export function pond(p: Pic, id: string, u: number, v: number, rxu: number, ryv: number, pads = 1) {
  const k = p.k, x = p.X(u), y = p.Y(v), rx = rxu * p.W, ry = ryv * p.H, d = p.dir;
  p.back += `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="#5BB8E8" stroke="#2F7FB0" stroke-width="3"/>`;
  p.back += `<path d="M${f1(x - rx * .55)} ${f1(y - ry * .3)}q${f1(rx * .25)} ${f1(-ry * .25)} ${f1(rx * .5)} 0" stroke="#fff" stroke-opacity=".5" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  [[.35, .1], [-.2, .35], [.05, -.35], [.6, -.2]].slice(0, pads).forEach(([a, b], i) => {
    const lx = x + rx * a * d, ly = y + ry * b, pr = k * (.06 + p.rand() * .015), s = i % 2 ? -d : d, ex = lx + pr * .9 * s;
    p.back += `<path d="M${f1(lx)} ${f1(ly)}L${f1(ex)} ${f1(ly - pr * .18)}A${f1(pr)} ${f1(pr * .42)} 0 1 ${s > 0 ? 0 : 1} ${f1(ex)} ${f1(ly + pr * .18)}Z" fill="#4FAE5E" stroke="${EDGE}" stroke-width="2" stroke-linejoin="round"/>`;
    p.spot(id + "Pad" + i, lx, ly - k * .022, .07, ["bug"], p.tilt(40), true);
  });
  const rdx = x - rx * .85 * d;
  p.back += `<g stroke="#3F7F3A" stroke-width="${f1(k * .008)}" stroke-linecap="round">${[-1, 0, 1].map(i => `<path d="M${f1(rdx + i * k * .015)} ${f1(y + ry * .2)}V${f1(y - ry * .2 - k * (.09 + i * i * .02))}"/>`).join("")}</g>` +
    `<g fill="#8A5A3B" stroke="#5C3A22" stroke-width="1.5">${[-1, 1].map(i => `<rect x="${f1(rdx + i * k * .015 - k * .008)}" y="${f1(y - ry * .2 - k * (.13 + .02))}" width="${f1(k * .016)}" height="${f1(k * .04)}" rx="${f1(k * .008)}"/>`).join("")}</g>`;
  p.spot(id + "Reeds", rdx, y - ry * .2 - k * .06, .065, ["bug"], 90 * d);
  p.spot(id + "Shore", x + rx * .95 * d, y - ry * .45, .085, ["mushroom", "flower"], 0, true);
  p.front += tuft(rdx - k * .01, y + ry * .5, k * .09) + tuft(rdx + k * .03, y + ry * .6, k * .07, "#5DAE57");
}
// A rock: a bug on top, something behind it
export function rock(p: Pic, id: string, u: number, v: number, r: number, moss = false) {
  const k = p.k, x = p.X(u), y = p.Y(v), rs = r * k;
  p.deco(x, y, rs); p.deco(x + rs * .95 * p.dir, y + rs * .25, rs * .55);
  p.back += stone(x, y, rs, rs * .6) + (moss ? `<path d="M${f1(x - rs * .7)} ${f1(y - rs * .35)}Q${f1(x)} ${f1(y - rs * .9)} ${f1(x + rs * .6)} ${f1(y - rs * .4)}" stroke="#5DAE57" stroke-width="${f1(rs * .18)}" fill="none" stroke-linecap="round"/>` : "");
  p.spot(id + "Top", x - rs * .1, y - rs * .65, .065, ["bug"], 0, true);
  p.spot(id + "Behind", x + rs * .75 * p.dir, y - rs * .5, .085, ["mushroom", "flower"]);
  p.front += stone(x + rs * .95 * p.dir, y + rs * .25, rs * .55, rs * .33);
}
// Grass clumps with something half hidden in each
export function lawn(p: Pic, id: string, at: number[][], fits: Fit[] = ["mushroom", "flower", "bug"]) {
  at.forEach(([u, v], i) => {
    const x = p.X(u), y = p.Y(v), k = p.k;
    p.spot(id + i, x, y - k * .085, .09, fits, 0, true);
    p.front += tuft(x - k * .03, y, k * .07) + tuft(x + k * .03, y + k * .005, k * .06, "#5DAE57");
  });
}
// A checked cloth: food on plates, a bug that came for it
export function cloth(p: Pic, id: string, u: number, v: number, w: number, plates = 1, colour = ["#FFF6F2", "#B3363E", "#E5545C"]) {
  const k = p.k, cx = p.X(u), cy = p.Y(v), cw = w * k, ch = cw * .36, d = p.dir;
  p.back += `<path d="M${f1(cx - cw * .5)} ${f1(cy + ch * .5)}L${f1(cx - cw * .36)} ${f1(cy - ch * .5)}H${f1(cx + cw * .5)}L${f1(cx + cw * .36)} ${f1(cy + ch * .5)}Z" fill="${colour[0]}" stroke="${colour[1]}" stroke-width="2.5" stroke-linejoin="round"/>`;
  for (let i = 1; i < 6; i++) {
    const t = i / 6;
    p.back += `<path d="M${f1(cx - cw * .5 + cw * .14 * t)} ${f1(cy + ch * .5 - ch * t)}H${f1(cx + cw * .36 + cw * .14 * t)}" stroke="${colour[2]}" stroke-width="${f1(ch * .08)}" opacity=".7"/>` +
      `<path d="M${f1(cx - cw * .5 + cw * .86 * t)} ${f1(cy + ch * .5)}L${f1(cx - cw * .36 + cw * .86 * t)} ${f1(cy - ch * .5)}" stroke="${colour[2]}" stroke-width="${f1(ch * .08)}" opacity=".7"/>`;
  }
  for (let i = 0; i < plates; i++) {
    const px = cx + cw * (plates === 1 ? -.12 : -.27 + .54 * i / (plates - 1)) * d, py = cy + ch * (i % 2 ? -.12 : .08);
    p.back += `<ellipse cx="${f1(px)}" cy="${f1(py)}" rx="${f1(cw * .14)}" ry="${f1(ch * .27)}" fill="#fff" stroke="#9AA9B8" stroke-width="2.5"/><ellipse cx="${f1(px)}" cy="${f1(py)}" rx="${f1(cw * .09)}" ry="${f1(ch * .16)}" fill="none" stroke="#C9D3DD" stroke-width="2"/>`;
    p.spot(id + "Plate" + i, px, py - k * .025, .085, ["food"], 0, true);
    p.deco(px, py, cw * .14);
  }
  p.spot(id + "A", cx + cw * .26 * d, cy - ch * .12, .08, ["food", "bug"], p.tilt(40), true);
  p.spot(id + "B", cx - cw * .36 * d, cy + ch * .25, .075, ["food", "bug"], p.tilt(40), true);
}
// A wicker basket with something peeking out of it
export function basket(p: Pic, id: string, x: number, y: number, w: number) {
  const bw = w * p.k;
  p.back += `<path d="M${f1(x - bw * .45)} ${f1(y - bw * .1)}Q${f1(x)} ${f1(y - bw * .95)} ${f1(x + bw * .45)} ${f1(y - bw * .1)}" stroke="${WOOD[1]}" stroke-width="${f1(bw * .09)}" fill="none"/>`;
  p.spot(id, x, y - bw * .42, .075 * w / .09, ["food", "flower"]);
  p.deco(x, y + bw * .15, bw * .5);
  p.front += `<path d="M${f1(x - bw * .55)} ${f1(y - bw * .1)}H${f1(x + bw * .55)}L${f1(x + bw * .42)} ${f1(y + bw * .45)}H${f1(x - bw * .42)}Z" fill="${WOOD[0]}" stroke="${WOOD[1]}" stroke-width="2.5" stroke-linejoin="round"/>` +
    `<path d="M${f1(x - bw * .5)} ${f1(y + bw * .12)}H${f1(x + bw * .5)}M${f1(x - bw * .46)} ${f1(y + bw * .3)}H${f1(x + bw * .46)}" stroke="${WOOD[1]}" stroke-width="2"/>`;
}
// A wooden jetty into the water: things on its planks, one under its edge
export function jetty(p: Pic, id: string, u: number, v: number, len: number) {
  const k = p.k, x = p.X(u), y = p.Y(v), L = len * k, w = k * .07, d = p.dir, x2 = x + L * d;
  const xa = Math.min(x, x2);
  p.back += `<g fill="${WOOD[1]}">${[.15, .55, .9].map(t => `<rect x="${f1(xa + L * t - k * .008)}" y="${f1(y)}" width="${f1(k * .016)}" height="${f1(k * .07)}"/>`).join("")}</g>`;
  p.back += plank(xa, y - w * .5, L, w, WOOD_LIGHT);
  for (let i = 1; i < 6; i++) p.back += `<path d="M${f1(xa + L * i / 6)} ${f1(y - w * .5)}V${f1(y + w * .5)}" stroke="${WOOD[1]}" stroke-width="2"/>`;
  p.spot(id + "A", x + L * .3 * d, y - w * .45, .075, ["food", "bug"], p.tilt(30), true);
  p.spot(id + "B", x + L * .75 * d, y - w * .45, .075, ["food", "bug"], p.tilt(30), true);
}
// Stepping stones across the grass or water: bugs sunning on them
export function steps(p: Pic, id: string, at: number[][], water = false) {
  at.forEach(([u, v], i) => {
    const x = p.X(u), y = p.Y(v), r = p.k * .05;
    p.back += stone(x, y, r, r * .45, water ? "#C9C2B6" : "#B3ADA3");
    p.deco(x, y, r);
    if (i % 2 === 0) p.spot(id + i, x, y - r * .5, .065, ["bug"], p.tilt(60), true);
  });
}
// A fallen log: bugs on it, mushrooms behind and beside it
export function log(p: Pic, id: string, u: number, v: number, len: number) {
  const k = p.k, x = p.X(u), y = p.Y(v), L = len * k, r = k * .05, xa = x - L / 2;
  p.spot(id + "Behind", x + L * .15 * p.dir, y - r * 1.5, .09, ["mushroom", "flower"]);
  p.back += toadstool(x - L * .3 * p.dir, y - r * .7, k * .025);
  p.deco(x - L * .3 * p.dir, y - r * .9, k * .03);
  p.front += `<path d="M${f1(xa)} ${f1(y - r)}H${f1(xa + L)}A${f1(r * .6)} ${f1(r)} 0 0 1 ${f1(xa + L)} ${f1(y + r)}H${f1(xa)}Z" fill="${BARK[0]}" stroke="${BARK[1]}" stroke-width="3" stroke-linejoin="round"/>` +
    `<ellipse cx="${f1(xa)}" cy="${f1(y)}" rx="${f1(r * .6)}" ry="${f1(r)}" fill="#D9B07A" stroke="${BARK[1]}" stroke-width="3"/><ellipse cx="${f1(xa)}" cy="${f1(y)}" rx="${f1(r * .3)}" ry="${f1(r * .5)}" fill="none" stroke="#B07A45" stroke-width="2"/>` +
    `<path d="M${f1(xa + L * .25)} ${f1(y - r * .3)}h${f1(L * .2)}M${f1(xa + L * .55)} ${f1(y + r * .35)}h${f1(L * .25)}" stroke="${BARK[1]}" stroke-width="2.5" stroke-linecap="round"/>` +
    `<path d="M${f1(xa + L * .4)} ${f1(y - r)}q${f1(L * .05)} ${f1(-r * .5)} ${f1(L * .1)} 0" fill="#5DAE57" stroke="${EDGE}" stroke-width="2"/>`;
  p.spot(id + "Top", x + L * .25 * p.dir, y - r * 1.9, .07, ["bug"], p.tilt(20));
  p.spot(id + "Side", x - L * .62 * p.dir, y + r * .3, .085, ["mushroom", "flower"], 0, true);
}
// A tree stump: a bug on its top, a mushroom at its side
export function stump(p: Pic, id: string, u: number, v: number, r: number) {
  const k = p.k, x = p.X(u), y = p.Y(v), w = r * k, h = w * .8;
  p.back += `<path d="M${f1(x - w)} ${f1(y - h)}V${f1(y)}Q${f1(x - w * 1.2)} ${f1(y + w * .25)} ${f1(x - w * 1.35)} ${f1(y + w * .3)}H${f1(x + w * 1.35)}Q${f1(x + w * 1.2)} ${f1(y + w * .25)} ${f1(x + w)} ${f1(y)}V${f1(y - h)}Z" fill="${BARK[0]}" stroke="${BARK[1]}" stroke-width="3" stroke-linejoin="round"/>` +
    `<ellipse cx="${f1(x)}" cy="${f1(y - h)}" rx="${f1(w)}" ry="${f1(w * .35)}" fill="#D9B07A" stroke="${BARK[1]}" stroke-width="3"/><ellipse cx="${f1(x)}" cy="${f1(y - h)}" rx="${f1(w * .55)}" ry="${f1(w * .18)}" fill="none" stroke="#B07A45" stroke-width="2"/>`;
  p.spot(id + "Top", x, y - h - w * .15, .07, ["bug", "food"], p.tilt(40), true);
  p.spot(id + "Side", x + w * 1.6 * p.dir, y - w * .1, .085, ["mushroom", "flower"], 0, true);
  p.front += tuft(x + w * 2.4 * p.dir, y + w * .35, k * .07);
}
// Ferns: a bug on a frond, something under them
export function fern(p: Pic, id: string, u: number, v: number, r: number) {
  const k = p.k, x = p.X(u), y = p.Y(v), rr = r * k;
  const frond = (a: number, s: number) => {
    const ex = x + Math.cos(a) * rr * s, ey = y + Math.sin(a) * rr * s;
    let leaves = "";
    for (let t = .2; t < 1; t += .16) {
      const px = x + (ex - x) * t, py = y + (ey - y) * t, l = rr * .22 * (1 - t * .6);
      leaves += `<ellipse cx="${f1(px)}" cy="${f1(py)}" rx="${f1(l)}" ry="${f1(l * .35)}" transform="rotate(${f1(a * 180 / Math.PI + 70)} ${f1(px)} ${f1(py)})"/><ellipse cx="${f1(px)}" cy="${f1(py)}" rx="${f1(l)}" ry="${f1(l * .35)}" transform="rotate(${f1(a * 180 / Math.PI - 70)} ${f1(px)} ${f1(py)})"/>`;
    }
    return `<path d="M${f1(x)} ${f1(y)}L${f1(ex)} ${f1(ey)}" stroke="${EDGE}" stroke-width="2.5"/><g fill="#5DAE57" stroke="${EDGE}" stroke-width="1.4">${leaves}</g>`;
  };
  p.back += [-2.6, -2, -1.15].map(a => frond(a, 1)).join("");
  p.spot(id + "Under", x - rr * .35 * p.dir, y - rr * .3, .085, ["mushroom", "flower", "bug"], 0, true);
  p.front += frond(p.flip ? -2.6 : -.55, .8);
  p.spot(id + "Frond", x + Math.cos(-2) * rr * .7, y + Math.sin(-2) * rr * .7, .065, ["bug"], -30 * p.dir);
}
// A wooden bench or table: things on its top
export function bench(p: Pic, id: string, u: number, v: number, w: number) {
  const k = p.k, x = p.X(u), y = p.Y(v), bw = w * k, h = bw * .35;
  p.back += `<g fill="${WOOD[1]}"><rect x="${f1(x - bw * .42)}" y="${f1(y)}" width="${f1(k * .02)}" height="${f1(h)}"/><rect x="${f1(x + bw * .42 - k * .02)}" y="${f1(y)}" width="${f1(k * .02)}" height="${f1(h)}"/></g>`;
  p.back += plank(x - bw / 2, y - k * .02, bw, k * .035);
  p.spot(id + "A", x - bw * .22, y - k * .045, .075, ["food", "bug"], p.tilt(20), true);
  p.spot(id + "B", x + bw * .22, y - k * .045, .075, ["food", "bug"], p.tilt(20), true);
}
// Vegetable rows: cabbages with a bug on a leaf, gaps where a mushroom or flower grows
export function rows(p: Pic, id: string, u0: number, u1: number, v: number, n: number) {
  const k = p.k, x0 = Math.min(p.X(u0), p.X(u1)), x1 = Math.max(p.X(u0), p.X(u1)), y = p.Y(v), r = k * .045;
  p.back += `<path d="M${f1(x0)} ${f1(y + r * .6)}H${f1(x1)}" stroke="#8A6A45" stroke-width="${f1(r * .7)}" stroke-linecap="round" opacity=".55"/>`;
  const gap = Math.floor(n / 2);
  for (let i = 0; i < n; i++) {
    const x = x0 + (x1 - x0) * (i + .5) / n;
    if (i === gap) { p.spot(id + "Gap", x, y - r * .3, .09, ["mushroom", "flower"], 0, true); continue; }
    p.back += clump(x, y - r * .2, r, 6, p.rand, ["#9BD86A", "#86C85A", "#B3E27E"], "#4E8A2E");
    p.deco(x, y - r * .2, r * .8);
    if (i === 1 || i === n - 2) p.spot(id + "Leaf" + i, x + r * .2, y - r * .5, .065, ["bug"], p.tilt());
  }
}
// A cart with crates of food: things in the crates and on the wheel
export function cart(p: Pic, id: string, u: number, v: number, w: number) {
  const k = p.k, x = p.X(u), y = p.Y(v), cw = w * k, ch = cw * .3, d = p.dir;
  p.back += `<path d="M${f1(x + cw * .5 * d)} ${f1(y - ch * .3)}L${f1(x + cw * .9 * d)} ${f1(y - ch * .1)}" stroke="${WOOD[1]}" stroke-width="${f1(k * .015)}" stroke-linecap="round"/>`;
  p.back += plank(x - cw / 2, y - ch, cw, ch, WOOD_LIGHT);
  const crate = (cx: number, top: number, cwid: number, i: number) => {
    p.spot(id + "Crate" + i, cx, top - k * .035, .075, ["food"]);
    p.deco(cx, top + ch * .45, cwid * .45);
    p.front += plank(cx - cwid / 2, top, cwid, ch * .9, WOOD) + `<path d="M${f1(cx - cwid / 2)} ${f1(top + ch * .45)}H${f1(cx + cwid / 2)}" stroke="${WOOD[1]}" stroke-width="2"/>`;
  };
  crate(x - cw * .24, y - ch * 1.75, cw * .4, 0);
  crate(x + cw * .24, y - ch * 1.75, cw * .4, 1);
  const wr = ch * .9;
  p.front += `<circle cx="${f1(x)}" cy="${f1(y + wr * .3)}" r="${f1(wr)}" fill="none" stroke="${WOOD[1]}" stroke-width="${f1(k * .014)}"/>` +
    `<g stroke="${WOOD[1]}" stroke-width="2.5">${[0, 60, 120].map(a => `<path d="M${f1(x - Math.cos(a * Math.PI / 180) * wr)} ${f1(y + wr * .3 - Math.sin(a * Math.PI / 180) * wr)}L${f1(x + Math.cos(a * Math.PI / 180) * wr)} ${f1(y + wr * .3 + Math.sin(a * Math.PI / 180) * wr)}"/>`).join("")}</g>`;
  p.spot(id + "Wheel", x - wr * .1, y + wr * .3 - wr * 1.05, .06, ["bug"], p.tilt(30));
}
// Sunflowers: tall, big, a bug on a leaf; their yellow is darker and bigger than the flowers to find
export function sunflowers(p: Pic, id: string, u0: number, u1: number, v: number, n: number) {
  const k = p.k, x0 = Math.min(p.X(u0), p.X(u1)), x1 = Math.max(p.X(u0), p.X(u1)), y = p.Y(v), r = k * .06;
  for (let i = 0; i < n; i++) {
    const x = x0 + (x1 - x0) * (i + .5) / n, top = y - k * (.2 + p.rand() * .06);
    let s = `<path d="M${f1(x)} ${f1(y)}V${f1(top)}" stroke="#3F7F3A" stroke-width="${f1(k * .012)}"/>` +
      `<path d="M${f1(x)} ${f1(y - k * .08)}q${f1(k * .05)} ${f1(-k * .04)} ${f1(k * .08)} 0q${f1(-k * .04)} ${f1(k * .03)} ${f1(-k * .08)} 0Z" fill="#5DAE57" stroke="${EDGE}" stroke-width="1.6"/>`;
    for (let j = 0; j < 12; j++) s += `<ellipse cx="${f1(x)}" cy="${f1(top - r * .6)}" rx="${f1(r * .2)}" ry="${f1(r * .45)}" fill="#F2B21B" stroke="#B57A0C" stroke-width="1.4" transform="rotate(${j * 30} ${f1(x)} ${f1(top)})"/>`;
    s += `<circle cx="${f1(x)}" cy="${f1(top)}" r="${f1(r * .45)}" fill="#7A4A22" stroke="#4A2C12" stroke-width="1.6"/>`;
    p.deco(x, top, r);
    p.back += s;
    if (i % 2 === 1) p.spot(id + i, x + k * .04, y - k * .1, .06, ["bug"], p.tilt(30));
  }
}
