import { ANT_SVG, FOODS } from "../ants/art";
import { BF_COLORS, type BfColor, butterflySVG, gardenFlowerSVG, standalone } from "../butterflies/art";
import { LADYBUG_SVG, MUSHROOM_COLORS, mushroomSVG } from "../find/art";
import { BEE_SVG, FLY_SVG, PETALS, flowerSVG } from "../flies/art";
import { wingsAt } from "../flies/look";

// "Put it in its place": the pictures to carry to their outlines, from the game's own art

export interface ShapeArt {
  id: string;
  looks: number;   // colours it comes in
  svg(look: number): string;   // for the page; canvasSVG() for a picture on its own
  life?(look: number): string[];   // a small movement when it lands, most moved first: wings beat or flap
  beats?: number;
  defs?(look: number): BfColor;
}
const bfWings = (i: number) => [.2, .47, .73].map(s => butterflySVG(BF_COLORS[i], false, s));
export const SHAPE_ART: ShapeArt[] = [
  { id: "fly", looks: 1, svg: () => FLY_SVG, life: () => [1, .5, 0].map(p => wingsAt("fly", p)), beats: 3 },
  { id: "bee", looks: 1, svg: () => BEE_SVG, life: () => [1, .5, 0].map(p => wingsAt("bee", p)), beats: 3 },
  { id: "butterfly", looks: BF_COLORS.length, svg: i => butterflySVG(BF_COLORS[i]), life: bfWings, beats: 1, defs: i => BF_COLORS[i] },
  { id: "ant", looks: 1, svg: () => ANT_SVG },
  { id: "ladybug", looks: 1, svg: () => LADYBUG_SVG },
  { id: "flower", looks: BF_COLORS.length, svg: i => gardenFlowerSVG(BF_COLORS[i], 0), defs: i => BF_COLORS[i] },
  { id: "daisy", looks: PETALS.length, svg: i => flowerSVG(PETALS[i]) },
  { id: "mushroom", looks: MUSHROOM_COLORS.length, svg: i => mushroomSVG(MUSHROOM_COLORS[i]) },
  ...FOODS.map((f, i): ShapeArt => ({ id: "food" + i, looks: 1, svg: () => f })),
];
export const canvasSVG = (a: ShapeArt, look: number, svg = a.svg(look)) => a.defs ? standalone(svg, a.defs(look)) : svg;

// Pairs whose outlines are easy to mix up; the first two levels never show both of a pair
export const LOOKALIKES = [["fly", "bee"], ["flower", "daisy"], ["food0", "food1"], ["food4", "ladybug"]];
// Kinds that come big and small in the last level
export const SIZED = ["butterfly", "ladybug", "mushroom", "food2"];

// The menu tile: a mushroom's outline and the mushroom on its way into it
const CAP = "M10 58Q10 18 50 16Q90 18 90 58Q50 66 10 58Z", STEM = "M38 58Q35 80 33 90Q50 96 67 90Q65 80 62 58Z";
export const SHAPES_ICO = `<svg viewBox="0 0 100 100" aria-hidden="true">
<g transform="translate(2 2) scale(.62)" stroke-linejoin="round">
  <g fill="none" stroke="#fff" stroke-width="10"><path d="${STEM}"/><path d="${CAP}"/></g>
  <g fill="#A9D47E"><path d="${STEM}"/><path d="${CAP}"/></g></g>
${mushroomSVG(MUSHROOM_COLORS[0]).replace("<svg", '<svg x="36" y="34" width="62" height="62"')}
</svg>`;
