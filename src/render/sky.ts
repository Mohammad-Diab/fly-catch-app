import { glass } from "../game/dom";
import { G } from "../game/state";
import { $, clamp } from "../game/utils";
import { calm } from "./motion";
import { bakeScenery, watchColours } from "./scenery";

// Clouds drifting across the sun, and the light dimming while they cover it
const sunEl = document.querySelector<HTMLElement>(".sun")!, cloudEls = [...document.querySelectorAll<HTMLElement>(".cloud")];
const haloEl = $("halo"), shadeEl = $("shade"), streaksEl = document.querySelector<HTMLElement>(".streaks")!;
const CLOUD_PX_S = [28, 20];   // fixed px/s; the first crosses the sun, the second is slower for depth
const CLOUD_START = [20, 70];   // seconds already drifted when the page opens, so they start apart
const DIM_MAX = .22;   // max scenery dimming (~20%)
let cloudW: number[] = [], cloudX = [0, 0], cloudT = 0, sunBox: DOMRect | null = null, cloudBoxes: DOMRect[] = [];
function tuneClouds() {
  cloudW = cloudEls.map(c => c.offsetWidth);
  sunBox = sunEl.getBoundingClientRect(); cloudBoxes = cloudEls.map(c => c.getBoundingClientRect());   // only change on resize
  const sr = sunEl.getBoundingClientRect(), gr = glass.getBoundingClientRect(), d = sr.width * 3.2;
  haloEl.style.width = haloEl.style.height = d + "px";
  haloEl.style.transform = `translate(${sr.left - gr.left + sr.width / 2 - d / 2}px,${sr.top - gr.top + sr.height / 2 - d / 2}px)`;
}
interface Box { left: number; top: number; width: number; height: number }
type Shape = { t: 0; x: number; y: number; w: number; h: number } | { t: 1; cx: number; cy: number; r: number };
// Actual cloud shape: capsule plus two circles
function cloudShapes(r: Box): Shape[] {
  const w = r.width, h = r.height, d1 = .48 * w, d2 = .36 * w;
  return [
    { t: 0, x: r.left, y: r.top, w, h },
    { t: 1, cx: r.left + .14 * w + d1 / 2, cy: r.top + h * .7 - d1 / 2, r: d1 / 2 },
    { t: 1, cx: r.left + w * .84 - d2 / 2, cy: r.top + h * .76 - d2 / 2, r: d2 / 2 },
  ];
}
function inShape(px: number, py: number, s: Shape) {
  if (s.t === 1) return (px - s.cx) ** 2 + (py - s.cy) ** 2 <= s.r * s.r;
  const rr = s.h / 2, qx = clamp(px, s.x + rr, s.x + s.w - rr);
  return (px - qx) ** 2 + (py - (s.y + rr)) ** 2 <= rr * rr;
}
let dimNow = -1;
function sunCover() {   // fraction of the sun disc covered (0 to 1)
  const sr = sunBox!, R = sr.width / 2, cx = sr.left + R, cy = sr.top + R;
  const sh = cloudBoxes.flatMap((r, i) => cloudShapes({ left: r.left + cloudX[i], top: r.top, width: r.width, height: r.height }));
  let tot = 0, hit = 0; const N = 10;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const px = cx - R + (i + .5) * 2 * R / N, py = cy - R + (j + .5) * 2 * R / N;
    if ((px - cx) ** 2 + (py - cy) ** 2 > R * R) continue;
    tot++; if (sh.some(s => inShape(px, py, s))) hit++;
  }
  return tot ? hit / tot : 0;
}
// Moved from the main loop, not a CSS animation, which Chrome ran on the main thread with a style pass every frame.
// Only each cloud's picture moves; its box stays put and keeps the size from the CSS.
// Each crosses from just off the left edge to just off the right one (window width + 1.2x its width), then comes round
export function moveClouds(dt: number) {
  if (!calm.matches) cloudT += dt;
  cloudEls.forEach((c, i) => {
    const w = cloudW[i], pic = c.firstElementChild as HTMLElement | null;
    cloudX[i] = -1.1 * w + ((cloudT + CLOUD_START[i]) * CLOUD_PX_S[i]) % (innerWidth + w * 1.2);
    if (pic) pic.style.transform = `translate3d(${cloudX[i].toFixed(2)}px,0,0)`;
  });
}
export function updateLight() {
  const root = document.documentElement;
  const night = root.dataset.theme === "dark" ||
    (root.dataset.theme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
  const k = G.MODE === "butterflies" ? 0 : clamp(sunCover() / .75, 0, 1) * (night ? .6 : 1);   // 75% cover = max dimming; clear sky has no clouds
  if (Math.abs(k - dimNow) < .015) return;
  dimNow = k;
  shadeEl.style.opacity = (k * DIM_MAX).toFixed(3);
  haloEl.style.opacity = (1 - k * .8).toFixed(3);
  streaksEl.style.opacity = (1 - k * .5).toFixed(3);
  G.sha = .28 - k * .13;
  glass.style.setProperty("--sha", G.sha.toFixed(3));
}
// A new mode or theme fades the hills' colours over 1.2s (the body transition), so the scenery is redrawn every frame while it does
let bakeUntil = 0, baking = false;
export const bake = (ms = 0) => {
  bakeUntil = Math.max(bakeUntil, performance.now() + ms);
  if (baking) return;
  baking = true;
  requestAnimationFrame(function go() {
    bakeScenery(glass);
    if (performance.now() < bakeUntil) requestAnimationFrame(go); else baking = false;
  });
};
export function initSky() {
  tuneClouds();
  addEventListener("resize", tuneClouds);
  bake();
  addEventListener("resize", () => bake());
  watchColours(() => bake(1300));
}
