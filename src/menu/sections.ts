import { ANT_SVG, FOODS } from "../ants/art";
import { BF_COLORS, butterflySVG, gardenFlowerSVG } from "../butterflies/art";
import { LADYBUG_SVG, MUSHROOM_COLORS, mushroomSVG } from "../find/art";
import { FLY_SVG } from "../flies/art";
import { wingsAt } from "../flies/look";
import { startScreen } from "../game/dom";
import { measure } from "../game/measure";
import { sfx } from "../game/sound";
import { CUP_SVG, ICONS } from "../game/svg";
import { $ } from "../game/utils";
import { pieceSVG } from "../puzzle/art";
import { addIcon, antLook, butterflyLook, flierLook } from "./icons";

export function fillIcons() {
  $("heroFly").innerHTML = FLY_SVG;
  document.querySelectorAll<HTMLElement>("[data-ico]").forEach(e => { if (ICONS[e.dataset.ico!]) e.innerHTML = ICONS[e.dataset.ico!]; });
}

// Play, Think and Challenge. Phones show three doors, each opening its section; bigger screens show every section as a shelf
const cats = $("cats"), menuCard = startScreen.querySelector<HTMLElement>(".card")!;
const PEEKS: Record<string, () => string> = { fly: () => wingsAt("fly", .5), bee: () => wingsAt("bee", .5), butterfly: () => butterflySVG(BF_COLORS[1]), ant: () => ANT_SVG, mushroom: () => mushroomSVG(MUSHROOM_COLORS[0]),
  flower: () => gardenFlowerSVG(BF_COLORS[0], 0), food: () => FOODS[2], cup: () => CUP_SVG, ladybug: () => LADYBUG_SVG, puzzle: () => pieceSVG("door") };
export function openSection(k: string, keys = false) {
  const was = cats.dataset.open;
  if (k) cats.dataset.open = k; else delete cats.dataset.open;
  cats.querySelectorAll<HTMLElement>(".cat").forEach(c => c.classList.toggle("open", c.dataset.cat === k));
  menuCard.classList.toggle("in-room", !!k);
  measure();
  if (!keys) return;
  const to = k ? cats.querySelector<HTMLElement>(`.cat.open .tile`) : cats.querySelector<HTMLElement>(`.door[data-cat="${was}"]`);
  to?.focus({ preventScroll: true });
}
// Shelves need room to show everything without scrolling; without it, or on a phone, the doors
export function menuKind(shelves: boolean) {
  menuCard.classList.toggle("shelves", shelves);
  menuCard.classList.toggle("doors", !shelves);
  menuCard.classList.toggle("side", shelves && innerWidth > innerHeight * 1.15);   // shelves beside the title on wide screens
}

export function initMenu() {
  // The menu's moving pictures: drawn on canvases (src/menu/icons.ts)
  const heroShadow = { dy: 12, blur: 10, color: "rgba(0,0,0,.16)" }, icoShadow = { dy: 3, blur: 2, color: "rgba(0,0,0,.2)" };
  const ico = (id: string) => $(id).querySelector<HTMLElement>(".ico")!;
  addIcon($("heroFly"), flierLook("fly"), heroShadow);
  addIcon(ico("startBtn"), flierLook("fly"), icoShadow);
  addIcon(ico("beesBtn"), flierLook("bee"), icoShadow);
  addIcon(ico("bfBtn"), butterflyLook(BF_COLORS[1]), icoShadow);
  addIcon(ico("antBtn"), antLook, icoShadow);

  cats.querySelectorAll<HTMLElement>("[data-peek]").forEach(e => { e.innerHTML = PEEKS[e.dataset.peek!](); });
  cats.style.setProperty("--most", String(Math.max(...[...cats.querySelectorAll(".tiles")].map(t => t.children.length))));
  cats.addEventListener("click", e => {
    const t = e.target as Element, door = t.closest<HTMLElement>(".door"), back = t.closest(".room-back");
    if (!door && !back) return;
    sfx.init(); sfx.uiOn();
    openSection(door ? door.dataset.cat! : "", e.detail === 0);
  });
  addEventListener("keydown", e => {
    if (e.key !== "Escape" || !startScreen.classList.contains("show") || !cats.dataset.open || !menuCard.classList.contains("doors")) return;
    e.stopImmediatePropagation();
    openSection("", true);
  }, true);
}
