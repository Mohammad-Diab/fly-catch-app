// "Search": five pictures, one per level, each drawn to fit the screen from the parts in draw.ts. Every part adds
// hiding places that suit it (bugs on leaves, bark, rails and stones; flowers and mushrooms in the ground; food on
// plates, cloths, crates and baskets), so each round seats the things in a new mix of places. Both screen shapes of a
// picture have the same places (by id), so turning the screen keeps every thing where it was
import { Pic, type Spot, basket, bed, bench, bush, cart, cloth, fence, fern, ground, jetty, lawn, log, pond, rock, rows, steps, stump, sunflowers, tree } from "./draw";

export type { Fit, Spot } from "./draw";
export interface Scene { back: string; front: string; spots: Spot[]; decos: { x: number; y: number; r: number }[] }

type Draw = (p: Pic, wide: boolean) => void;
const pick = (wide: boolean, w: number[], t: number[]) => wide ? w : t;

// 1. The garden: a tree, a picnic cloth, a fence with flowers, two bushes, a little pond, a rock, a flower bed
const garden: Draw = (p, w) => {
  ground(p, w ? .4 : .36);
  tree(p, "tree", ...(pick(w, [.13, .8, .3], [.21, .6, .33]) as [number, number, number]));
  const [cu, cv, cw] = pick(w, [.31, .84, .28], [.62, .67, .4]);
  cloth(p, "cloth", cu, cv, cw);
  basket(p, "basket", p.X(cu + (w ? .11 : .17)), p.Y(cv - (w ? .045 : .025)), .09);
  fence(p, "fence", ...(pick(w, [.56, .99, .58], [.45, 1.01, .47]) as [number, number, number]));
  bed(p, "bedB", ...(pick(w, [.57, .98, .75], [.5, .99, .56]) as [number, number, number]), .032, 2, false);
  bush(p, "bushA", ...(pick(w, [.46, .63, .11], [.83, .58, .14]) as [number, number, number]));
  bush(p, "bushB", ...(pick(w, [.87, .85, .14], [.17, .79, .16]) as [number, number, number]));
  pond(p, "pond", ...(pick(w, [.61, .9, .12, .065], [.6, .82, .25, .045]) as [number, number, number, number]));
  rock(p, "rock", ...(pick(w, [.75, .73, .065], [.9, .9, .085]) as [number, number, number]));
  bed(p, "bedA", ...(pick(w, [0, .45, .96], [0, 1, .96]) as [number, number, number]), .04, 3, true);
  lawn(p, "lawn", w ? [[.3, .58], [.47, .81], [.73, .97]] : [[.4, .55], [.88, .72], [.3, .9]]);
};

// 2. The pond: a big pond with lily pads and a jetty, stepping stones, a willow-like tree, reeds, rocks and flowers
const pondScene: Draw = (p, w) => {
  ground(p, w ? .38 : .34, "#7CC96F", "#70BE64");
  tree(p, "tree", ...(pick(w, [.85, .62, .26], [.8, .5, .3]) as [number, number, number]), 4, ["#7FC46A", "#6DB85C", "#8FD079"]);
  pond(p, "pond", ...(pick(w, [.44, .72, .3, .17], [.45, .7, .42, .12]) as [number, number, number, number]), 4);
  jetty(p, "jetty", ...(pick(w, [.16, .7, .2], [.05, .69, .3]) as [number, number, number]));
  steps(p, "steps", w ? [[.72, .88], [.8, .93], [.88, .97]] : [[.75, .86], [.85, .91], [.94, .95]]);
  rock(p, "rockA", ...(pick(w, [.13, .86, .07], [.15, .86, .09]) as [number, number, number]), true);
  rock(p, "rockB", ...(pick(w, [.66, .52, .05], [.88, .66, .07]) as [number, number, number]));
  bush(p, "bush", ...(pick(w, [.08, .55, .1], [.12, .45, .13]) as [number, number, number]));
  bed(p, "bed", ...(pick(w, [.3, .62, .97], [.05, .7, .97]) as [number, number, number]), .036, 2, true);
  lawn(p, "lawn", w ? [[.35, .48], [.6, .46], [.95, .8]] : [[.6, .42], [.35, .44], [.5, .9]], ["mushroom", "flower", "bug"]);
};

// 3. The picnic: a big cloth with plates, a basket, a bench, a tree, flowers and a bush
const picnic: Draw = (p, w) => {
  ground(p, w ? .42 : .38);
  tree(p, "tree", ...(pick(w, [.82, .7, .28], [.78, .55, .3]) as [number, number, number]), 4);
  const [cu, cv, cw] = pick(w, [.4, .75, .5], [.42, .7, .7]);
  cloth(p, "cloth", cu, cv, cw, 3, ["#F2F7FF", "#2F6FB0", "#5B9BE0"]);
  basket(p, "basket", p.X(cu + (w ? .22 : .3)), p.Y(cv - (w ? .1 : .055)), .1);
  bench(p, "bench", ...(pick(w, [.16, .58, .2], [.25, .5, .3]) as [number, number, number]));
  bush(p, "bush", ...(pick(w, [.05, .7, .12], [.1, .8, .14]) as [number, number, number]));
  rock(p, "rock", ...(pick(w, [.64, .52, .05], [.92, .82, .08]) as [number, number, number]));
  bed(p, "bed", ...(pick(w, [.55, 1, .96], [0, 1, .96]) as [number, number, number]), .038, 3, true);
  lawn(p, "lawn", w ? [[.3, .52], [.15, .95], [.95, .8]] : [[.6, .45], [.12, .58], [.85, .78]], ["mushroom", "flower", "bug", "food"]);
};

// 4. The forest: three trees, a fallen log, a stump, ferns, mossy rocks, brown mushrooms and a few flowers
const forest: Draw = (p, w) => {
  ground(p, w ? .45 : .4, "#5FAF5C", "#55A352");
  const greens = ["#3F9B53", "#378C49", "#4AA75C"];
  tree(p, "treeA", ...(pick(w, [.1, .7, .24], [.15, .56, .26]) as [number, number, number]), 2, greens);
  tree(p, "treeB", ...(pick(w, [.48, .62, .2], [.6, .48, .22]) as [number, number, number]), 2, greens);
  tree(p, "treeC", ...(pick(w, [.88, .74, .25], [.88, .66, .22]) as [number, number, number]), 2, greens);
  log(p, "log", ...(pick(w, [.3, .85, .3], [.4, .82, .4]) as [number, number, number]));
  stump(p, "stump", ...(pick(w, [.68, .9, .06], [.82, .9, .07]) as [number, number, number]));
  fern(p, "fernA", ...(pick(w, [.24, .62, .12], [.38, .62, .14]) as [number, number, number]));
  fern(p, "fernB", ...(pick(w, [.62, .72, .12], [.2, .74, .14]) as [number, number, number]));
  fern(p, "fernC", ...(pick(w, [.96, .95, .12], [.65, .96, .13]) as [number, number, number]));
  rock(p, "rock", ...(pick(w, [.4, .58, .06], [.9, .78, .08]) as [number, number, number]), true);
  bed(p, "bed", ...(pick(w, [.0, .2, .97], [0, .3, .97]) as [number, number, number]), .034, 1, true);
  lawn(p, "lawn", w ? [[.56, .5], [.78, .58], [.12, .9]] : [[.42, .45], [.1, .88], [.6, .7]], ["mushroom", "flower", "bug"]);
};

// 5. The vegetable field: cabbage rows, a cart with crates, sunflowers along a fence, a scarecrow-free tree and grass
const field: Draw = (p, w) => {
  ground(p, w ? .4 : .36, "#8FCB6B", "#83C060");
  sunflowers(p, "sun", ...(pick(w, [.55, .99, .5], [.4, .99, .46]) as [number, number, number]), w ? 5 : 4);
  fence(p, "fence", ...(pick(w, [.52, 1.01, .55], [.38, 1.01, .5]) as [number, number, number]));
  tree(p, "tree", ...(pick(w, [.1, .66, .22], [.15, .55, .24]) as [number, number, number]), 2);
  rows(p, "rowA", ...(pick(w, [.25, .75, .66], [.05, .7, .63]) as [number, number, number]), w ? 7 : 6);
  rows(p, "rowB", ...(pick(w, [.2, .7, .8], [.05, .65, .76]) as [number, number, number]), w ? 7 : 6);
  rows(p, "rowC", ...(pick(w, [.15, .65, .94], [.05, .6, .89]) as [number, number, number]), w ? 7 : 6);
  cart(p, "cart", ...(pick(w, [.85, .86, .2], [.82, .77, .26]) as [number, number, number]));
  basket(p, "basket", p.X(w ? .73 : .9), p.Y(w ? .96 : .95), .09);
  bush(p, "bush", ...(pick(w, [.04, .85, .1], [.9, .6, .1]) as [number, number, number]));
  lawn(p, "lawn", w ? [[.35, .5], [.45, .55], [.96, .97]] : [[.25, .45], [.75, .95], [.6, .5]]);
};

const SCENES: Draw[] = [garden, pondScene, picnic, forest, field];

export function buildScene(W: number, H: number, seed: number, top: number, n = 0): Scene {
  const p = new Pic(W, H, seed, top);
  SCENES[Math.min(n, SCENES.length - 1)](p, W > H * 1.1);
  return { back: p.back, front: p.front, spots: p.spots, decos: p.decos };
}
