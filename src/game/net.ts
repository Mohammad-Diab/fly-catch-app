import { fx, glass } from "./dom";
import { G } from "./state";
import { BFNET_SVG, HAND_SVG, NET_SVG } from "./svg";

// hx, hy: hoop centre in the 200-unit art; r: hoop radius, so the visible hoop matches NET_R
type NetArt = { svg: string; hx: number; hy: number } & ({ r: number; k?: undefined } | { k: () => number; r?: undefined });
export const NET_ART = {
  fly: { svg: NET_SVG, hx: 80, hy: 80, r: 64 },
  butterfly: { svg: BFNET_SVG, hx: 70, hy: 60, r: 48 },
  hand: { svg: HAND_SVG, hx: 100, hy: 100, k: () => G.A * .5 / 46 },   // hotspot at the fingertips, where the food starts
} satisfies Record<string, NetArt>;
export const netArt = (): NetArt => NET_ART[G.MODE === "butterflies" ? "butterfly" : G.MODE === "ants" ? "hand" : "fly"];
const netK = (a: NetArt) => a.k ? a.k() : G.NET_R / a.r;
export function sizeNet(el: HTMLElement) {
  const k = netK(netArt());
  el.style.width = el.style.height = (200 * k) + "px";
}
// Moved with the translate property, which the compositor applies without a layout; their swing animations use transform
export function placeNet(el: HTMLElement, x: number, y: number) {
  const a = netArt(), k = netK(a);
  el.style.translate = `${x - a.hx * k}px ${y - a.hy * k}px`;
}
export const cursorNet = document.createElement("div");
export function initNet() {
  cursorNet.className = "net cursor-net away";
  fx.appendChild(cursorNet);
}
export function syncNetArt() {
  const a = netArt();
  cursorNet.innerHTML = a.svg;
  cursorNet.classList.toggle("hand", G.MODE === "ants");
  cursorNet.style.transformOrigin = `${a.hx / 2}% ${a.hy / 2}%`;
  sizeNet(cursorNet); netToMouse();
}

// Net follows the mouse; the system cursor hides only while it's shown
export function syncCursor() {
  const aim = G.running && !G.paused && G.usingMouse && G.mouseIn && !G.overUI && !(G.MODE === "ants" && G.antPick) && G.MODE !== "find" && G.MODE !== "shapes" && G.MODE !== "puzzle";
  glass.classList.toggle("aiming", aim);
  cursorNet.classList.toggle("away", !aim || G.swooping);
}
export function netToMouse() {
  if (!G.lastMouse) return;
  const r = glass.getBoundingClientRect();
  placeNet(cursorNet, G.lastMouse.x - r.left, G.lastMouse.y - r.top);
}

export function swoop(x: number, y: number, hit: boolean, quick: boolean) {
  const el = document.createElement("div"), a = netArt();
  el.className = "net";
  el.innerHTML = a.svg;
  el.style.transformOrigin = `${a.hx / 2}% ${a.hy / 2}%`;
  sizeNet(el); placeNet(el, x, y);
  fx.appendChild(el);
  el.animate([
    { transform: "translate(35%,-45%) rotate(-38deg) scale(1.2)", opacity: 0 },
    { transform: "translate(0,0) rotate(4deg) scale(1)", opacity: 1, offset: .7 },
    { transform: "translate(0,0) rotate(0) scale(.95)", opacity: 1 },
  ], { duration: quick ? 110 : 190, easing: "cubic-bezier(.2,.9,.3,1)", fill: "forwards" });
  setTimeout(() => {
    const out = el.animate([
      { transform: "translate(0,0) rotate(0) scale(.95)", opacity: 1 },
      { transform: "translate(-12%,-35%) rotate(14deg) scale(1.12)", opacity: 0 },
    ], { duration: 260, easing: "cubic-bezier(.5,0,.8,.6)", fill: "forwards" });
    out.onfinish = () => el.remove();
  }, quick ? 150 : 190 + (hit ? 470 : 120));
}

export function handDrop({ x, y }: { x: number; y: number }, fromCursor: boolean) {
  const el = document.createElement("div"), a = NET_ART.hand, k = a.k();
  el.className = "net hand"; el.innerHTML = HAND_SVG;
  el.style.width = el.style.height = 200 * k + "px";
  el.style.left = x - a.hx * k + "px"; el.style.top = y - a.hy * k + "px";
  fx.appendChild(el);
  setTimeout(() => el.classList.add("open"), 200);
  el.animate([
    fromCursor ? { transform: "none", opacity: 1 } : { transform: "translateY(-25%)", opacity: 0, easing: "ease-out" },
    { transform: "none", opacity: 1, offset: .2 },
    { transform: "none", opacity: 1, offset: .3, easing: "ease-in-out" },
    { transform: "translateY(3%)", opacity: 1, offset: .4, easing: "ease-in-out" },
    { transform: "none", opacity: 1, offset: .55, easing: "ease-in" },
    { transform: "translateY(-30%)", opacity: 1, offset: .85 },
    { transform: "translateY(-38%)", opacity: 0 },
  ], { duration: 650, fill: "forwards" }).onfinish = () => el.remove();
}

// Challenge with a mouse: the cursor net swats in place with no delay
export function swat() {
  cursorNet.animate([
    { transform: "rotate(-18deg) scale(1.1)" },
    { transform: "rotate(5deg) scale(.9)", offset: .45 },
    { transform: "rotate(0) scale(1)" },
  ], { duration: 150, easing: "cubic-bezier(.2,.9,.3,1)" });
}
