import { type Fit, type Pic, basket, bed, bench, bush, cloth, fence, fern, ground, jetty, lawn, log, pond, rock, rows, steps, stump, toadstool, tree } from "../find/draw";
import { type Kind, type Prop, type Scene, landOf } from "../puzzle/art";
import { shuffle } from "../game/utils";

// "Put it in its place": the little landscapes the outlines sit in, painted from the Search parts like the pictures of
// "Build the picture". Each part offers the places that suit it (a mushroom by a stump, food on a cloth, a flower in a gap
// of the bed, a ladybug on a leaf or a log); air: where a butterfly, a bee or a fly hovers over the flowers; more: other
// places on the ground (an ant by its hill); hole: where an ant's hill is (u, v its middle), with the ant climbing out
// of it; always: painted in every round, else only in a round with that ant. Scene units: SH high and from SH (square) to SH * WIDE wide; u, v: shares of
// the width and height, sizes shares of SH, so a wider scene only spreads its parts apart

export const SH = 600, WIDE = 1.35;
export interface ShapeScene {
  id: string; horizon: number; paint(p: Pic): void;
  sky: [Kind, number, number, number][]; air: [number, number][]; more?: [number, number, Fit[]][]; hole?: [number, number, boolean?];
}
// The hill, HILL of SH across (half as high); the ant climbing out stands RIM below its middle
const HILL = .36, RIM = -.013, HILL_KIND: Kind = "hill";
// A place for a picture: x, y its middle (in the air) or where it stands (foot)
export interface Spot { id: string; x: number; y: number; fits: string[]; foot: boolean }
// The trees of a painted scene, trunk and crown, that only the flying things may cross
interface Block { x0: number; y0: number; x1: number; y1: number }
const trees = new WeakMap<Pic, Block[]>();
function T(p: Pic, id: string, u: number, v: number, r: number, leaves?: number, greens?: string[]) {
  tree(p, id, u, v, r, leaves, greens);
  const k = p.k, x = p.X(u), y = p.Y(v), cr = r * k, cy = y - k * .25 - cr * .55, tw = k * .065 * Math.min(1.2, r / .3);
  trees.set(p, [...trees.get(p) ?? [], { x0: x - tw, y0: cy, x1: x + tw, y1: y }, { x0: x - cr * 1.1, y0: cy - cr * 1.05, x1: x + cr * 1.1, y1: cy + cr * .9 }]);
}

const FOOD = ["food0", "food1", "food2", "food3", "food4"];
const FITS: Record<Fit, string[]> = { bug: ["ladybug", "ant"], flower: ["flower", "daisy"], mushroom: ["mushroom"], food: FOOD };
const FLY = ["butterfly", "bee", "fly"];
const NOT = /Bark|Reeds|Wheel|Frond|^f(Top|Behind|Rail1)$|^tree\d?Leaf/;   // places only for the small things of Search
const DARK = ["#3F9B53", "#378C49", "#4AA75C"], SOFT = ["#7FC46A", "#6DB85C", "#8FD079"];
const BLUE = ["#F2F7FF", "#2F6FB0", "#5B9BE0"], YELLOW = ["#FFFBEA", "#C9971C", "#F2C440"];

const AIR: [number, number][] = [[.24, .26], [.56, .22], [.8, .38], [.4, .5]], AIR5: [number, number][] = [[.18, .22], [.5, .17], [.82, .24], [.3, .45], [.7, .45]],
  AIR_HOLE: [number, number][] = [[.22, .27], [.5, .2], [.78, .27], [.3, .47], [.7, .47]];   // with the sun and a cloud in the corners
export const SHAPE_SCENES: ShapeScene[] = [
  { id: "garden", horizon: .42, paint(p) {
    ground(p, .45);
    fence(p, "f", .4, 1.02, .5);
    T(p, "tree", .1, .66, .24, 2);
    bush(p, "bu", .88, .64, .12);
    bed(p, "b", .02, .98, .9, .04, 3, true);
    rock(p, "r", .56, .72, .07);
  }, sky: [["sun", .9, .09, .12], ["cloud", .5, .07, .15]], air: [[.3, .26], [.62, .3], [.84, .42], [.42, .5], [.14, .2]], hole: [.32, .74] },

  { id: "picnic", horizon: .4, paint(p) {
    ground(p, .43);
    T(p, "tree", .92, .6, .22, 2);
    bench(p, "be", .26, .6, .46);
    cloth(p, "c", .48, .86, .78, 3, BLUE);
    basket(p, "ba", p.X(.88), p.Y(.84), .14);
  }, sky: [["sun", .1, .09, .12], ["cloud", .62, .07, .15]], air: [[.26, .26], [.56, .22], [.76, .36], [.5, .46]],
  more: [[.5, .63, ["mushroom", "flower"]], [.12, .8, ["mushroom", "flower"]]] },

  { id: "forest", horizon: .43, paint(p) {
    ground(p, .46, "#5FAF5C", "#55A352");
    T(p, "tree", .08, .62, .24, 2, DARK);
    T(p, "tree2", .92, .58, .22, 2, DARK);
    fern(p, "fa", .52, .66, .14);
    log(p, "l", .34, .9, .46);
    stump(p, "s", .8, .86, .1);
    p.back += toadstool(p.X(.66), p.Y(.66), 18);
  }, sky: [["cloud", .5, .07, .15]], air: [[.3, .28], [.6, .24], [.74, .44], [.42, .48]], hole: [.62, .78] },

  { id: "anthill", horizon: .42, paint(p) {
    ground(p, .45);
    T(p, "tree", .95, .58, .16, 2);
    bush(p, "bu", .08, .6, .12);
    bed(p, "b", .02, .6, .97, .036, 1, true);
    rock(p, "r", .78, .93, .07);
  }, sky: [["sun", .92, .08, .1], ["cloud", .08, .07, .12]], air: AIR_HOLE, hole: [.5, .8, true],
  more: [[.16, .76, ["bug", "food"]], [.84, .74, ["bug", "food"]], [.2, .92, ["food", "bug"]], [.8, .92, ["food", "bug"]],
    [.15, .62, ["mushroom", "flower"]], [.86, .9, ["mushroom", "flower"]], [.64, .93, ["mushroom", "flower", "food"]],
    [.28, .6, ["mushroom", "flower"]], [.72, .62, ["mushroom", "flower"]], [.6, .56, ["food", "mushroom"]]] },

  { id: "pond", horizon: .4, paint(p) {
    ground(p, .43, "#7CC96F", "#70BE64");
    T(p, "tree", .1, .6, .22, 2, SOFT);
    pond(p, "p", .58, .8, .34, .14, 3);
    bed(p, "b", .3, .98, .58, .032, 1, false);
    lawn(p, "l", [[.14, .96]]);
  }, sky: [["sun", .88, .09, .12], ["cloud", .42, .07, .15]], air: [[.3, .26], [.6, .24], [.82, .4], [.52, .5]] },

  { id: "lake", horizon: .38, paint(p) {
    ground(p, .41);
    T(p, "tree", .08, .62, .2, 2);
    pond(p, "p", .74, .7, .3, .18, 2);
    jetty(p, "j", .46, .64, .3);
    cloth(p, "c", .36, .88, .6, 2, YELLOW);
    basket(p, "ba", p.X(.74), p.Y(.95), .13);
  }, sky: [["sun", .9, .09, .12], ["cloud", .4, .07, .15]], air: AIR, more: [[.26, .74, ["mushroom", "flower"]], [.88, .92, ["mushroom", "flower"]]] },

  { id: "orchard", horizon: .42, paint(p) {
    ground(p, .45);
    T(p, "tree", .12, .62, .24, 2);
    bench(p, "be", .6, .62, .46);
    stump(p, "s", .88, .9, .09);
    basket(p, "ba", p.X(.16), p.Y(.82), .13);
    bed(p, "b", .3, .76, .95, .04, 1, true);
    rows(p, "ro", .36, .98, .78, 4);
  }, sky: [["sun", .9, .09, .12], ["cloud", .42, .07, .15]], air: [[.34, .26], [.62, .22], [.86, .38], [.44, .48]] },

  { id: "stream", horizon: .4, paint(p) {
    ground(p, .43, "#7CC96F", "#70BE64");
    bush(p, "bu", .9, .58, .12);
    pond(p, "p", .5, .76, .52, .1, 2);
    steps(p, "s", [[.3, .76], [.5, .78], [.7, .75]], true);
    fern(p, "f", .1, .62, .14);
    log(p, "l", .7, .94, .36);
    lawn(p, "l2", [[.28, .97]]);
  }, sky: [["sun", .1, .09, .12], ["cloud", .62, .07, .15]], air: AIR },

  { id: "meadow", horizon: .44, paint(p) {
    ground(p, .47, "#7CC96F", "#70BE64");
    T(p, "tree", .9, .6, .18, 2, SOFT);
    bed(p, "a", 0, .7, .66, .032, 2, false);
    bed(p, "c", .02, .98, .93, .04, 2, true);
    p.back += toadstool(p.X(.84), p.Y(.72), 16);
  }, sky: [["sun", .08, .08, .1], ["cloud", .9, .07, .12]], air: AIR_HOLE, hole: [.42, .8], more: [[.72, .78, ["bug", "food"]], [.13, .82, ["bug", "food"]], [.86, .86, ["food", "mushroom"]]] },

  { id: "lawn", horizon: .42, paint(p) {
    ground(p, .45, "#7CC96F", "#70BE64");
    bed(p, "b", 0, 1, .5, .03, 0, false);
    bush(p, "bu", .94, .64, .08);
    cloth(p, "c", .5, .9, .9, 3, YELLOW);
  }, sky: [["sun", .9, .09, .12], ["cloud", .3, .07, .15]], air: AIR5,
  more: [[.16, .58, ["mushroom", "flower"]], [.5, .56, ["mushroom", "flower"]], [.84, .58, ["mushroom", "flower"]]] },

  { id: "park", horizon: .42, paint(p) {
    ground(p, .45);
    fence(p, "f", -.02, 1.02, .5);
    bench(p, "be", .44, .86, .5);
    stump(p, "s", .86, .9, .07);
    rock(p, "r", .1, .94, .05);
  }, sky: [["sun", .1, .09, .12], ["cloud", .66, .07, .15]], air: AIR5,
  more: [[.16, .6, ["mushroom", "flower"]], [.5, .58, ["mushroom", "flower"]], [.84, .6, ["mushroom", "flower"]]] },
];

// The scene as "Build the picture" paints it, W units wide; hole: with its ant's hill
export function sceneAt(sc: ShapeScene, W: number, hole = false): Scene {
  const props = sc.sky.map(([k, u, v, s]): Prop => ({ k, x: u * W, y: v * SH, s: s * SH })), h = sc.hole;
  if (h && (hole || h[2])) props.push({ k: HILL_KIND, x: h[0] * W, y: h[1] * SH, s: HILL * SH });
  return { id: sc.id, horizon: sc.horizon, paint: sc.paint, props };
}
// Its places at width W, unmirrored, with its trees and the line below which things stand on the ground
export function placesOf(sc: ShapeScene, W: number) {
  const p = landOf(sceneAt(sc, W), W, SH), out: Spot[] = [];
  for (const s of p.spots) if (!NOT.test(s.id)) {   // an ant walks on the ground, a log or a stump: not on water, leaves, rails or flowers
    const fits = [...new Set(s.fits.flatMap(f => FITS[f]))].filter(k => k !== "ant" || !/Pad|Leaf|Rail|Bug$/.test(s.id));
    out.push({ id: s.id, x: s.x, y: s.y + s.size * p.k / 2, fits: s.id.includes("Pad") ? ["ladybug"] : fits, foot: true });
  }
  sc.air.forEach(([u, v], i) => out.push({ id: "air" + i, x: u * W, y: v * SH, fits: FLY, foot: false }));
  sc.more?.forEach(([u, v, f], i) => out.push({ id: "more" + i, x: u * W, y: v * SH, fits: [...new Set(f.flatMap(x => FITS[x]))], foot: true }));
  if (sc.hole) out.push({ id: "hole", x: sc.hole[0] * W, y: (sc.hole[1] + RIM) * SH, fits: ["antout"], foot: true });
  const h = sc.hole, hill = h?.[2] ? [{ x0: (h[0] - HILL * .42) * W, x1: (h[0] + HILL * .42) * W, y0: (h[1] - HILL * .2) * SH, y1: (h[1] + HILL * .22) * SH }] : [];
  const sky = sc.sky.map(([, u, v, z]) => ({ x0: (u - z * .5) * W, x1: (u + z * .5) * W, y0: (v - z * .4) * SH, y1: (v + z * .4) * SH }));   // z: a share of SH, as is W
  return { spots: out, trees: [...trees.get(p) ?? [], ...hill], sky, ground: (sc.horizon + GROUND) * SH };   // a hill always there is kept clear too
}
export const spotsOf = (sc: ShapeScene, W: number) => placesOf(sc, W).spots;
// Everything but the flying things stands below the horizon and keeps off the trees; the flying things keep off the sun
// and the clouds (their boxes a little smaller)
const GROUND = .04;
export function standsWell(pl: ReturnType<typeof placesOf>, s: Spot, kind: string, x: number, y: number, w: number, h: number) {
  const k = .4, off = (b: Block) => x + w * k <= b.x0 || b.x1 <= x - w * k || y + h * k <= b.y0 || b.y1 <= y - h * k;
  if (FLY.includes(kind)) return pl.sky.every(off);   // not over the sun or a cloud
  return kind === "antout" || (s.y > pl.ground && pl.trees.every(off));
}
// For the development tools: every scene's places, trees and ground line, square
export const scenesInfo = () => SHAPE_SCENES.map(sc => ({ id: sc.id, ...placesOf(sc, SH) }));

// How far down its box a thing stands
const STAND: Record<string, number> = { mushroom: .42, ant: .4, ladybug: .4, flower: .48, daisy: .48, antout: .5 };
const stand = (kind: string) => STAND[kind] ?? (kind.startsWith("food") ? .36 : 0);
// A picture's middle on a spot; h: its height in scene units
export const centreOn = (s: Spot, kind: string, h: number) => ({ x: s.x, y: s.foot ? s.y - h * stand(kind) : s.y });

export interface Want { kind: string; w: number; h: number }
// A spot for each want, by id: where it fits, inside the scene and clear of the others (their boxes, a little smaller,
// don't touch). Tried on the square scene, the narrowest, so it holds at every width. null: no way
export function seat(sc: ShapeScene, wants: Want[]): string[] | null {
  const pl = placesOf(sc, SH), spots = pl.spots, M = 6, K = .45, HW = HILL * SH, HH = HW / 2;
  // Its box, a little smaller; the ant climbing out keeps its hill clear too
  const area = (i: number, c: { s: Spot; x: number; y: number }, k = K) => {
    const w = wants[i], hill = w.kind === "antout", rx = Math.max(w.w * k, hill ? HW * k : 0);
    return { x0: c.x - rx, x1: c.x + rx, y0: c.y - w.h * k, y1: hill ? Math.max(c.y + w.h * k, c.s.y + HH * k) : c.y + w.h * k };
  };
  const boxes = wants.map((w, i) => shuffle(spots.filter(s => s.fits.includes(w.kind)).map(s => ({ s, ...centreOn(s, w.kind, w.h) }))
    .filter(c => { const b = area(i, c, .5); return b.x0 > M && b.x1 < SH - M && b.y0 > M && b.y1 < SH - M && standsWell(pl, c.s, w.kind, c.x, c.y, w.w, w.h); })));
  const order = wants.map((_, i) => i).sort((a, b) => boxes[a].length - boxes[b].length), got: ({ s: Spot; x: number; y: number } | null)[] = wants.map(() => null);
  const clear = (i: number, c: { s: Spot; x: number; y: number }) => got.every((g, j) => {
    if (!g) return true;
    const a = area(i, c), b = area(j, g);
    return a.x1 <= b.x0 || b.x1 <= a.x0 || a.y1 <= b.y0 || b.y1 <= a.y0;
  });
  const go = (n: number): boolean => {
    if (n === order.length) return true;
    const i = order[n];
    for (const c of boxes[i]) {
      if (got.some(g => g?.s.id === c.s.id) || !clear(i, c)) continue;
      got[i] = c;
      if (go(n + 1)) return true;
      got[i] = null;
    }
    return false;
  };
  return go(0) ? got.map(g => g!.s.id) : null;
}
