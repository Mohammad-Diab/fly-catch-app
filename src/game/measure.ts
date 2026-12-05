import { FOODS } from "../ants/art";
import { antLV } from "../ants/game";
import { wantAnts, wantFoods } from "../ants/look";
import { BF_COLORS } from "../butterflies/art";
import { bfLV } from "../butterflies/game";
import { wantBugs, wantGarden, wantSlots } from "../butterflies/look";
import { PETALS } from "../flies/art";
import { wantFliers, wantFlowers, type Kind } from "../flies/look";
import { sizeIcons } from "../menu/icons";
import { fitCards } from "../ui/cards";
import { glass, hud, stage } from "./dom";
import { CH, SIZES, isCh } from "./levels";
import { cursorNet, sizeNet } from "./net";
import { G } from "./state";
import { clamp } from "./utils";

export interface MeasureDeps {
  bfMeasure(): void;
  antMeasure(): void;
  findMeasure(): void;
  bfLayout(): void;
}
let deps: MeasureDeps;
export function initMeasure(d: MeasureDeps) { deps = d; }

export function measure() {
  const r = glass.getBoundingClientRect();
  G.W = r.width; G.H = r.height; G.MIN = Math.min(G.W, G.H);
  G.S = clamp(G.MIN * 0.15, 58, Math.max(100, G.MIN * 0.09));   // caps only grow on very large screens
  G.NET_R = clamp(G.MIN * 0.12, 50, Math.max(86, G.MIN * 0.078));
  if (isCh()) G.NET_R = Math.max(40, G.NET_R * CH.net);
  G.TOP_PAD = hud.getBoundingClientRect().height + 12;   // includes CSS zoom on large screens
  glass.style.setProperty("--fly", G.S + "px");
  stage.resize(G.W, G.H);
  deps.bfMeasure(); deps.antMeasure(); deps.findMeasure(); prepareArt(); deps.bfLayout();
  sizeNet(cursorNet);
  fitCards(); sizeIcons();
}
// Pictures for this mode's flies, bees and flowers, made ahead at the size they'll be drawn
export function prepareArt() {
  const d = stage.dpr, pool = SIZES[G.MODE] || [];
  wantFliers([...pool.map((sc): [Kind, number] => ["fly", G.S * sc * d]), ...(G.MODE === "bees" ? pool.map((sc): [Kind, number] => ["bee", G.S * sc * d]) : [])]);
  if (G.MODE === "bees") wantFlowers(PETALS, G.S * 1.45 * d, d);
  if (G.MODE === "butterflies") {
    const ks = BF_COLORS.slice(0, bfLV().pool);
    wantBugs(ks, G.B * 1.12 * d, d); wantGarden(ks, G.F * d, d); wantSlots(ks, G.B * .9 * d);
  }
  if (G.MODE === "ants") { wantAnts(G.A * d, d); wantFoods(G.A * .5 * d, d, G.antPick ? FOODS.length : antLV().foods); }
}
export function bounds(h = G.S * 0.5) {
  return { minX: h + 6, maxX: G.W - h - 6, minY: G.TOP_PAD + h * 0.4, maxY: G.H - h - 6 };
}
