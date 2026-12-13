import { ANT_SVG, FOODS, PEEK_SVG } from "../ants/art";
import { BF_COLORS, type BfColor, WING_UP, butterflySVG, gardenFlowerSVG, standalone } from "../butterflies/art";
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
  lines: string; dots?: string;   // inner features for the outline: a few lines and dots, in the picture's own units
  pair?: number[];   // colours clearly apart, for one kind shown big and small
}
const bfWings = (i: number) => [.2, .47, .73].map(s => butterflySVG(BF_COLORS[i], false, s));
export const SHAPE_ART: ShapeArt[] = [
  { id: "fly", looks: 1, svg: () => FLY_SVG, life: () => [1, .5, 0].map(p => wingsAt("fly", p)), beats: 3,
    lines: '<ellipse cx="37" cy="61" rx="11" ry="24" transform="rotate(26 37 61)"/><ellipse cx="63" cy="61" rx="11" ry="24" transform="rotate(-26 63 61)"/><circle cx="50" cy="28" r="9.5"/>' },
  { id: "bee", looks: 1, svg: () => BEE_SVG, life: () => [1, .5, 0].map(p => wingsAt("bee", p)), beats: 3,
    lines: '<path d="M36 57Q50 60.5 64 57M36 67Q50 70.5 64 67M39 76Q50 79 61 76"/><ellipse cx="33" cy="44" rx="16" ry="9.5" transform="rotate(-24 33 44)"/><ellipse cx="67" cy="44" rx="16" ry="9.5" transform="rotate(24 67 44)"/>' },
  { id: "butterfly", looks: BF_COLORS.length, svg: i => butterflySVG(BF_COLORS[i]), life: bfWings, beats: 1, defs: i => BF_COLORS[i], pair: [0, 1, 2, 3],
    lines: `<path d="M50 36V80"/><path d="${WING_UP}"/><path d="${WING_UP}" transform="matrix(-1 0 0 1 100 0)"/>` },
  { id: "ant", looks: 1, svg: () => ANT_SVG, lines: '<ellipse cx="32" cy="44" rx="23" ry="18"/><ellipse cx="67" cy="43" rx="11" ry="9"/><circle cx="90" cy="35" r="17"/>' },
  { id: "ladybug", looks: 1, svg: () => LADYBUG_SVG, lines: '<path d="M25 40Q50 22 75 40M50 34V89"/>', dots: '<circle cx="36" cy="54" r="6"/><circle cx="64" cy="54" r="6"/><circle cx="37" cy="75" r="5"/><circle cx="63" cy="75" r="5"/>' },
  { id: "flower", looks: BF_COLORS.length, svg: i => gardenFlowerSVG(BF_COLORS[i], 0), defs: i => BF_COLORS[i], pair: [0, 1, 2, 3], lines: `<circle cx="60" cy="50" r="14"/>${rays(60, 50, 14, 40)}` },
  { id: "daisy", looks: PETALS.length, svg: i => flowerSVG(PETALS[i]), pair: [0, 1, 2], lines: `<circle cx="50" cy="45" r="12"/>${rays(50, 45, 12, 30)}` },
  { id: "mushroom", looks: MUSHROOM_COLORS.length, svg: i => mushroomSVG(MUSHROOM_COLORS[i]), pair: [0, 1, 2], lines: '<path d="M12 58Q50 66 88 58"/>', dots: '<circle cx="34" cy="36" r="4.5"/><circle cx="60" cy="30" r="4"/><circle cx="74" cy="46" r="3.5"/>' },
  { id: "food0", looks: 1, svg: () => FOODS[0], lines: '<path d="M9 23L30 33L51 23M30 33V53"/>' },
  { id: "food1", looks: 1, svg: () => FOODS[1], lines: '<path d="M16 47V24C11 22 11 15 18 14C23 8 37 8 42 14C49 15 49 22 44 24V47"/>' },
  { id: "food2", looks: 1, svg: () => FOODS[2], lines: '<path d="M18 19L30 14L42 19"/>', dots: '<circle cx="22" cy="28" r="1.8"/><circle cx="32" cy="26" r="1.8"/><circle cx="40" cy="31" r="1.8"/><circle cx="26" cy="38" r="1.8"/><circle cx="35" cy="40" r="1.8"/>' },
  { id: "food3", looks: 1, svg: () => FOODS[3], lines: '<path d="M12 30A18 18 0 0 0 48 30"/>', dots: '<circle cx="25" cy="38" r="2.2"/><circle cx="35" cy="38" r="2.2"/>' },
  { id: "food4", looks: 1, svg: () => FOODS[4], dots: '<circle cx="22" cy="26" r="3"/><circle cx="36" cy="24" r="2.6"/><circle cx="38" cy="38" r="3"/><circle cx="24" cy="40" r="2.6"/>', lines: "" },
];
// The ant climbing out of its hole, as in "What does the ant want?": only what shows above the hole's rim
const OUT_SVG = PEEK_SVG.replace('viewBox="0 0 100 130"', 'viewBox="0 0 100 104"').replace(/(<svg[^>]*>)([\s\S]*)<\/svg>/,
  '$1<defs><clipPath id="ao-cut"><path d="M-5 -5H105V88Q50 118 -5 88Z"/></clipPath></defs><g clip-path="url(#ao-cut)">$2</g></svg>');
export const ANT_OUT: ShapeArt = { id: "antout", looks: 1, svg: () => OUT_SVG,
  lines: '<path d="M42 74Q50 80 58 74"/>', dots: '<circle cx="39" cy="57" r="5"/><circle cx="61" cy="57" r="5"/>' };
// Lines between petals, from the flower's middle outwards
function rays(cx: number, cy: number, r0: number, r1: number) {
  return [30, 90, 150, 210, 270, 330].map(a => {
    const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180);
    return `<path d="M${(cx + c * r0).toFixed(1)} ${(cy + s * r0).toFixed(1)}L${(cx + c * r1).toFixed(1)} ${(cy + s * r1).toFixed(1)}"/>`;
  }).join("");
}
// The inner features alone, white on nothing, at the picture's own size
export function featureSVG(a: ShapeArt) {
  const m = a.svg(0).match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/)!, w = +m[1], h = +m[2];
  return `<svg viewBox="0 0 ${w} ${h}"><g fill="none" stroke="#fff" stroke-width="${(Math.max(w, h) * .028).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round">${a.lines}</g><g fill="#fff">${a.dots ?? ""}</g></svg>`;
}
export const canvasSVG = (a: ShapeArt, look: number, svg = a.svg(look)) => a.defs ? standalone(svg, a.defs(look)) : svg;

// The flower kinds: one kind where a round's pictures are chosen
export const FLOWERS = ["flower", "daisy"];
// Pairs whose outlines are easy to mix up; the first two levels never show both of a pair. last: only in the last level
export const LOOKALIKES: { ids: [string, string]; last?: boolean }[] = [
  { ids: ["fly", "bee"] }, { ids: ["flower", "daisy"] }, { ids: ["food0", "food1"] }, { ids: ["food4", "ladybug"], last: true },
];

// The menu tile: a mushroom's outline and the mushroom on its way into it
const CAP = "M10 58Q10 18 50 16Q90 18 90 58Q50 66 10 58Z", STEM = "M38 58Q35 80 33 90Q50 96 67 90Q65 80 62 58Z";
export const SHAPES_ICO = `<svg viewBox="0 0 100 100" aria-hidden="true">
<g transform="translate(2 2) scale(.62)" stroke-linejoin="round">
  <g fill="none" stroke="#fff" stroke-width="10"><path d="${STEM}"/><path d="${CAP}"/></g>
  <g fill="#A9D47E"><path d="${STEM}"/><path d="${CAP}"/></g></g>
${mushroomSVG(MUSHROOM_COLORS[0]).replace("<svg", '<svg x="36" y="34" width="62" height="62"')}
</svg>`;
