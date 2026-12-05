import { flora, glass, layer } from "../game/dom";
import { beeAlert, burst, levelUp, renderStars } from "../game/hud";
import { miss } from "../game/miss";
import { sfx } from "../game/sound";
import { G } from "../game/state";
import { clamp, rand, shuffle } from "../game/utils";
import { ANT_SVG, FOODS, HILL_SVG, PEEK_SVG } from "./art";
import type { AntLook, FoodLook, Pose } from "./look";

export interface AntLevel { speed: number; goal: number; foods: number; ants?: number; flies: number }
export const ANT_LEVELS: AntLevel[] = [
  { speed: 140, goal: 3, foods: 1, flies: 2 },
  { speed: 150, goal: 4, foods: 2, flies: 2 },
  { speed: 160, goal: 5, foods: 3, flies: 2 },
  { speed: 170, goal: 6, foods: 4, flies: 2 },
  { speed: 180, goal: 6, foods: 5, flies: 2 },
];
// What does the ant want: ants wait with a wish, the child taps that food in the bar. A star for each group fed (goal = groups)
export const ANT_PICK_LEVELS: AntLevel[] = [
  { speed: 140, goal: 3, foods: 1, ants: 1, flies: 2 },
  { speed: 150, goal: 3, foods: 2, ants: 2, flies: 2 },
  { speed: 160, goal: 3, foods: 3, ants: 2, flies: 2 },
  { speed: 170, goal: 3, foods: 4, ants: 3, flies: 2 },
  { speed: 180, goal: 4, foods: 5, ants: 3, flies: 2 },
];
export const antLevels = () => G.antPick ? ANT_PICK_LEVELS : ANT_LEVELS;
export const antLV = () => antLevels()[G.level];

// ================= Feed the ants =================
interface Point { x: number; y: number }
type AntState = "out" | "walk" | "home" | "wait" | "sniff" | "bite" | "chew" | "in" | "ask";
export interface Food extends FoodLook {
  ant: Ant | null; carried: boolean; forAnt?: Ant;
  s?: number;   // shrinks into the hill with its ant
}
export interface Ant extends AntLook {
  food: Food | null; state: AntState; t: number;
  exit: Point | null; bubble: HTMLDivElement | null; promised: boolean; askedAt: number; fed: boolean;
  want?: number; spot?: Point;   // What does the ant want: its wish and where it stands
  ghost: number; goal: AntState | null; best: number; stuck: number;   // walks through the others for a moment when stuck
}
interface Asker { spot: Point; want: number; from: Point }
interface Hill extends Point { w: number; h: number }

const ANT_MAX_FOOD = 2, ANT_PEEK_AFTER = 6, ANT_HUNGRY_AFTER = 12;
// Odds of this level's food, then each earlier one; with fewer foods the same weights are shared among those there are
const ANT_ODDS = [50, 25, 15, 10, 5];

export interface AntsDeps {
  finish(): void;
}
let deps: AntsDeps;
export function initAnts(d: AntsDeps) {
  deps = d;
  document.querySelectorAll('[data-ico="ant"]').forEach(e => { e.innerHTML = ANT_SVG; });
  document.querySelectorAll('[data-ico="food"]').forEach(e => { e.innerHTML = FOODS[2]; });
}

// Up to n points in a box, each at least `gap` from the others and from `avoid`
function spread(n: number, box: { x0: number; x1: number; y0: number; y1: number }, gap: number, avoid: Point[] = []) {
  const out: Point[] = [];
  for (let tries = 0; out.length < n && tries < n * 80; tries++) {
    const p = { x: rand(box.x0, box.x1), y: rand(box.y0, box.y1) };
    if ([...out, ...avoid].every(q => Math.hypot(q.x - p.x, (q.y - p.y) * 1.3) >= gap)) out.push(p);
  }
  return out;
}

let antHill: Hill = { x: 0, y: 0, w: 0, h: 0 }, antG = { top: 0, bot: 0 };
let antHillEl: HTMLDivElement | null = null, antGroundEl: HTMLDivElement | null = null, antWas: { W: number; H: number; top: number } | null = null;
let antIdle = 0, antPeeked = false, antPeekEls: { box: HTMLDivElement; bubble: HTMLDivElement | null } | null = null, antWish = -1;
let antBar: HTMLDivElement | null = null, antSel = -1, antQueue: (Food | Asker)[] = [], antClock = 0, antNextOut = 0;
export const antScale = (y: number) => .82 + .28 * clamp((y - antG.top) / Math.max(1, antG.bot - antG.top), 0, 1);
const antButtons = () => antBar!.children as HTMLCollectionOf<HTMLButtonElement>;
export function antMeasure() {
  G.A = G.S * 1.3;
  glass.style.setProperty("--a", G.A + "px");
  antG = { top: Math.max(G.TOP_PAD + G.A, G.H * .56), bot: G.H - G.A * .3 };
  const grow = 1 + (G.MODE === "ants" ? G.level : 0) * .08, hw = G.A * 2.1 * grow, hh = G.A * .95 * grow, base = antG.top + hh * .8;
  const rtl = document.documentElement.dir === "rtl", x = rtl ? G.W - hw / 2 - G.A * .2 : hw / 2 + G.A * .2;
  antHill = G.antPick ? { x: -1e5, y: -1e5, w: 0, h: 0 } : { x, y: base - hh * .62, w: hw, h: hh };
  if (antWas && (antWas.W !== G.W || antWas.H !== G.H)) antRefit(antWas);
  antWas = { W: G.W, H: G.H, top: antG.top };
  if (antHillEl) {
    antHillEl.style.width = hw + "px"; antHillEl.style.height = hh + "px";
    antHillEl.style.transform = `translate(${x - hw / 2}px,${base - hh}px)`;
  }
  if (antGroundEl) antGroundEl.style.top = antG.top - G.A * .55 + "px";
  if (antPeekEls) antPlacePeek();
  if (antBar) antBarSync();
  for (const a of G.ants) if (a.bubble) antPlaceWish(a);
}
// The screen turned or changed size: move everything on the ground to the same place on the new ground
function antRefit(was: { W: number; H: number; top: number }) {
  const k = (G.H - antG.top) / (was.H - was.top);
  const fit = (p: Point | null | undefined) => { if (p) { p.x *= G.W / was.W; p.y = antG.top + (p.y - was.top) * k; } };
  for (const a of G.ants) {
    fit(a); fit(a.spot); fit(a.exit);
    if (a.state === "out" || a.state === "in") { a.x = antHill.x; a.y = antHill.y; }
  }
  for (const q of antQueue) if ("from" in q) { fit(q.spot); fit(q.from); }
  G.foods.forEach(fit);
}
export function antStart() {
  antGroundEl = document.createElement("div"); antGroundEl.className = "antground";
  flora.append(antGroundEl);
  if (!G.antPick) {
    antHillEl = document.createElement("div"); antHillEl.className = "anthill"; antHillEl.innerHTML = `<div class="in">${HILL_SVG}</div>`;
    flora.append(antHillEl);
  }
  antIdle = 0; antPeeked = false;
  antMeasure();
  const gTop = antG.top - G.A * .55, gH = G.H * 1.04 - gTop, ground = antGroundEl;
  const hill = Array.from({ length: 5 }, (_, i) => ({ x: antHill.x + (i - 2) * antHill.w * .25, y: antHill.y + antHill.h * .3 }));   // keeps grass off the hill
  spread(12, { x0: G.W * .04, x1: G.W * .96, y0: antG.top - G.A * .15, y1: G.H - G.A * .15 }, Math.max(G.A * 1.1, Math.min(G.W, G.H) * .16), hill).forEach(({ x, y }, n) => {
    const t = document.createElement("i");
    t.className = n % 5 === 4 ? "tuft bloom" : "tuft";
    t.style.left = (x + G.W * .1) / (G.W * 1.2) * 100 + "%"; t.style.top = (y - gTop) / gH * 100 + "%";
    t.style.setProperty("--k", rand(.75, 1.3).toFixed(2));
    ground.appendChild(t);
  });
  if (G.antPick) { antNextOut = .4; antBarSync(); }
}
export function antClear() {
  antHidePeek();
  for (const a of G.ants) if (a.bubble) a.bubble.remove();
  if (antBar) { antBar.remove(); antBar = null; }
  antSel = -1;
  antWish = -1; antSet = null; antWants = []; antAsked = new Map(); G.ants = []; G.foods = []; antQueue = []; antClock = antNextOut = 0; antHillEl = antGroundEl = antWas = null; antIdle = 0; antPeeked = false;
}
// Feed the ants adds one food a level; What does the ant want takes a random few of them for each group of ants.
// Its ants wish for the foods asked longest ago, so a food rarely comes twice in a row
let antSet: number[] | null = null, antWants: number[] = [], antAsked = new Map<number, number>(), antAskN = 0;
function antKinds(fresh = false) {
  const n = antLV().foods;
  if (!G.antPick) return [...Array(n).keys()];
  if (fresh || !antSet || antSet.length !== n) {
    const m = Math.min(antLV().ants!, n);
    antWants = shuffle([...FOODS.keys()]).sort((a, b) => (antAsked.get(a) ?? -1) - (antAsked.get(b) ?? -1)).slice(0, Math.max(1, m));
    antWants.forEach(k => antAsked.set(k, antAskN++));
    antSet = shuffle([...antWants, ...shuffle([...FOODS.keys()].filter(k => !antWants.includes(k))).slice(0, n - antWants.length)]);
  }
  return antSet;
}
function antPickFood() {
  const n = antLV().foods, w = ANT_ODDS.slice(0, n);
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < n; i++) if ((r -= w[i]) < 0) return n - 1 - i;
  return n - 1;
}
export function antTap(px: number, py: number): Point | null {
  let max = ANT_MAX_FOOD;
  if (G.level === antLevels().length - 1) max = Math.min(max, antLV().goal - G.caughtInLevel);
  if (G.foods.length >= max) { burst(px, py, G.S * .35); return null; }
  antIdle = 0; antPeeked = false; antHidePeek();
  let x = clamp(px, G.A * .5, G.W - G.A * .5);
  const y = clamp(py + G.A * 1.2, antG.top, antG.bot), dx = x - antHill.x, dy = (y - antHill.y) / .55;
  if (Math.hypot(dx, dy) < antHill.w * .45) x = antHill.x + (dx < 0 ? -1 : 1) * antHill.w * .55;
  const k = antScale(y), fall = Math.max(0, (y - py) / k - G.A * .25);
  const f: Food = { x, y, kind: antWish >= 0 ? antWish : antPickFood(), t: 0, ant: null, carried: false,
    fall: { dx: (px - x) / k, dy: -fall, dur: (240 + fall * .5) / 1000 },   // from the hand, after a moment; lands in antStep
    landedAt: -1, bitten: false, bob: false, bobT: 0 };
  antWish = -1;
  G.foods.push(f);
  return { x: px, y: y - k * (fall + G.A * .25) };
}
// Just off the screen edge nearest to a point on the ground: left, right or bottom
function antEdge(x: number, y: number): Point {
  const off = G.A * 1.2, d = [x, G.W - x, (G.H - y) * 1.4], m = Math.min(...d);
  return m === d[0] ? { x: -off, y } : m === d[1] ? { x: G.W + off, y } : { x, y: G.H + off };
}
// A group walks in from the side where reading starts and stands in one column, one under another, each wishing
// for a different food; the next group comes only once this one has left
function antGroup() {
  const n = antLV().ants!;
  antKinds(true);
  const kinds = shuffle([...antWants]);
  antBarSync();
  const top = Math.min(antG.bot - G.A * .1, Math.max(antG.top + G.A * .25, G.TOP_PAD + G.A * 1.9)), bot = antG.bot - G.A * .1;
  const gap = n > 1 ? Math.min(G.A * 1.25, (bot - top) / (n - 1)) : 0, y0 = (top + bot) / 2 - gap * (n - 1) / 2;
  const rtl = document.documentElement.dir === "rtl", off = clamp(G.W * .28, G.A * 1.3, G.W / 2 - G.A * .4), x = rtl ? G.W - off : off;   // toward the side reading starts from
  for (let i = 0; i < n; i++) {
    const y = y0 + i * gap;
    antQueue.push({ spot: { x, y }, want: kinds[i % kinds.length], from: { x: rtl ? G.W + G.A * 1.2 : -G.A * 1.2, y } });
  }
}
const newAnt = (x: number, y: number, food: Food | null, state: AntState, s: number, face: number): Ant => ({
  x, y, food, state, t: 0, s, tilt: 0, pose: null, pt: 0, face,
  exit: null, bubble: null, promised: false, askedAt: 0, fed: false, ghost: 0, goal: null, best: 0, stuck: 0 });
function antAsk({ spot, want, from }: Asker) {
  const a = newAnt(from.x, from.y, null, "walk", 1, spot.x < from.x ? -1 : 1);
  a.want = want; a.spot = spot;
  G.ants.push(a); antSetPose(a, "walk");
}
function antShowWish(a: Ant) {
  const el = document.createElement("div");
  el.className = "antbubble wish";
  el.innerHTML = `<i class="d2"></i><i class="d1"></i><div class="thought">${FOODS[a.want!]}</div>`;
  layer.append(el);
  a.bubble = el; a.askedAt = antClock;
  antPlaceWish(a);
  sfx.antPeek();
}
function antPlaceWish(a: Ant) {
  const side = a.face > 0 ? (a.x < G.W - G.A * 1.6 ? 1 : -1) : (a.x > G.A * 1.6 ? -1 : 1);   // beside its head, the way it faces
  a.bubble!.style.transform = `translate(${a.x + side * G.A * .45 - (side < 0 ? G.A * .8 : 0)}px,${a.y - G.A * 1.45}px)`;
  a.bubble!.classList.toggle("left", side < 0);
}
function antBarSync() {
  const kinds = antKinds();
  if (!antBar) {
    antBar = document.createElement("div"); antBar.className = "antbar off";
    glass.append(antBar);
  }
  if (antBar.dataset.set !== kinds.join()) {
    antBar.dataset.set = kinds.join();
    antBar.innerHTML = kinds.map(k => `<button type="button" data-k="${k}">${FOODS[k]}</button>`).join("");
    for (const b of antButtons()) b.addEventListener("pointerdown", e => {
      if (!e.isPrimary) return;
      e.preventDefault(); sfx.init();
      antFeed(+b.dataset.k!, b);
    });
    for (const b of antButtons()) b.addEventListener("click", e => { if (e.detail === 0) antFeed(+b.dataset.k!, b); });   // Enter or Space on a focused food
    if (antSel >= 0) antSelect(antSel);
  }
  antBar.style.top = G.TOP_PAD + "px";
}
function antSelect(i: number) {
  const n = antButtons().length;
  antSel = (i + n) % n;
  [...antButtons()].forEach((b, k) => b.classList.toggle("sel", k === antSel));
}
function antFeed(kind: number, btn: HTMLButtonElement) {
  if (!G.running || G.paused || G.gameOver || antBar!.classList.contains("off")) return;
  const a = G.ants.filter(o => o.state === "ask" && !o.promised && o.want === kind).sort((p, q) => p.askedAt - q.askedAt)[0];
  btn.animate([{ scale: 1 }, { scale: .86 }, { scale: 1 }], { duration: 220, easing: "ease-out" });
  if (!a) {
    const r = btn.getBoundingClientRect(), g = glass.getBoundingClientRect();
    beeAlert(r.left - g.left + r.width / 2, r.bottom - g.top + G.A * 1.3, "antNo");
    for (const o of G.ants) if (o.state === "ask") o.bubble?.querySelector(".thought")!.animate(   // the wishes shake no; the ants keep still
      [{ translate: "0" }, { translate: "-10% 0" }, { translate: "9% 0" }, { translate: "-6% 0" }, { translate: "3% 0" }, { translate: "0" }], { duration: 450, easing: "ease-out" });
    miss.sayNow();
    return;
  }
  a.promised = true; a.bubble!.remove(); a.bubble = null;
  if (!G.ants.some(o => o.state === "ask" && !o.promised)) antBar!.classList.add("off");
  // Thrown from its button in a small arc to a free spot anywhere on the ground; the ant walks over once it lands
  let x = 0, y = 0;
  const top = Math.min(antG.bot - G.A * .1, Math.max(antG.top + G.A * .2, G.TOP_PAD + G.A * 2.2));
  for (let i = 0; i < 40; i++) {
    x = rand(G.A * .8, G.W - G.A * .8); y = rand(top, antG.bot - G.A * .1);
    if (Math.hypot(x - a.x, y - a.y) < G.A * 1.3) continue;
    const nearHill = Math.abs(x - antHill.x) < antHill.w * .7 && y < antHill.y + antHill.h * 1.1;
    if (!nearHill && !G.ants.some(o => Math.hypot(o.x - x, o.y - y) < G.A * 1.1) && !G.foods.some(o => Math.hypot(o.x - x, o.y - y) < G.A)) break;
  }
  const r = btn.getBoundingClientRect(), g = glass.getBoundingClientRect(), k = antScale(y);
  const dx = (r.left - g.left + r.width / 2 - x) / k, dy = (r.top - g.top + r.height / 2 + G.A * .25 - y) / k;
  G.foods.push({ x, y, kind, t: 0, ant: null, carried: false, forAnt: a,
    fall: { dx, dy, dur: .45 + Math.hypot(dx, dy) * k / Math.max(G.W, G.H) * .5, wait: 0, arc: G.A * .9 / k }, landedAt: -1, bitten: false, bob: false, bobT: 0 });
  sfx.swoosh();
}
// Keyboard in What does the ant want: 1 to 9 feed that food, left and right walk along the bar, Space or Enter feeds
export function antKey(e: KeyboardEvent, k: string, act: boolean) {
  if (!antBar) return;
  const n = antButtons().length;
  if (k >= "1" && k <= "9") {
    e.preventDefault();
    if (+k <= n) { const b = antButtons()[+k - 1]; antSelect(+k - 1); antFeed(+b.dataset.k!, b); }
  } else if (k === "ArrowLeft" || k === "ArrowRight" || k === "a" || k === "d") {
    e.preventDefault();
    const right = k === "ArrowRight" || k === "d", rtl = getComputedStyle(antBar).direction === "rtl";
    antSelect(antSel < 0 ? 0 : antSel + (right !== rtl ? 1 : -1));
  } else if (act) {
    e.preventDefault();
    if (e.repeat) return;
    if (antSel < 0) antSelect(0); else { const b = antButtons()[antSel]; antFeed(+b.dataset.k!, b); }
  }
}
function antTake(f: Food) {
  const a = f.forAnt!;
  if (!G.ants.includes(a)) return;
  a.food = f; f.ant = a; a.state = "walk"; a.tilt = 0; a.face = f.x < a.x ? -1 : 1; antSetPose(a, "walk");
}
function antSend(f: Food) {
  if (G.gameOver || !G.running) return;
  antQueue.push(f);
}
function antEmerge(f: Food) {
  const a = newAnt(antHill.x, antHill.y, f, "out", 0, f.x < antHill.x ? -1 : 1);
  f.ant = a; G.ants.push(a);
}
const ANT_SNIFF = .7, ANT_CHEW = .7, ANT_GAP = 2;
const antSetPose = (a: Ant, pose: Pose) => {
  if (a.pose !== pose) { a.pose = pose; a.pt = 0; }
  if (a.food) a.food.bob = !!a.food.carried && pose === "walk";
};
export function antStep(dt: number) {
  const sp = antLV().speed * clamp(G.MIN / 700, .7, 1.2);
  antClock += dt;
  const holeBusy = () => G.ants.some(a => a.state === "out" || a.state === "in");
  if (!G.antPick && antQueue.length && G.running && !holeBusy() && antClock >= antNextOut) {
    const q = antQueue.shift()!;
    if (!("from" in q)) antEmerge(q);
    antNextOut = antClock + ANT_GAP;
  }
  if (G.antPick && G.running && !G.gameOver && antClock >= antNextOut) {
    if (!G.ants.length && !antQueue.length) { antGroup(); antNextOut = antClock + .8; }
    else if (antQueue.length) {
      const q = antQueue.shift()!;
      if ("from" in q) antAsk(q);
      antNextOut = antClock + .55;
    }
  }
  if (antBar) {
    const asking = G.ants.some(a => a.state === "ask" && !a.promised);
    if (antBar.classList.contains("off") === asking) antBar.classList.toggle("off", !asking);
  }
  for (const f of G.foods) {
    f.t += dt; f.bobT += dt;
    if (f.fall && f.t >= (f.fall.wait ?? .2) + f.fall.dur) { f.fall = null; f.landedAt = f.t; sfx.antDrop(); if (f.forAnt) antTake(f); else antSend(f); }
  }
  for (const a of G.ants.slice()) {
    a.t += dt; a.pt += dt;
    if (a.ghost > 0) a.ghost -= dt;
    const f = a.food;
    if (a.state === "out") {
      a.s = Math.min(1, a.t / .35);
      if (a.s >= 1) { a.state = "walk"; antSetPose(a, "walk"); }
    } else if (a.state === "walk" || a.state === "home" || a.state === "wait") {
      if (a.state === "wait") {
        if (!holeBusy()) { a.state = "home"; antSetPose(a, "walk"); }
      } else {
        const to = a.state !== "walk" ? a.exit ?? antHill : f ? { x: f.x - a.face * G.A * .36, y: f.y } : a.spot!, tx = to.x, ty = to.y;
        const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy), step = sp * antScale(a.y) * dt * (G.antPick ? 1.6 : 1);
        if (a.goal !== a.state) { a.goal = a.state; a.best = d; a.stuck = 0; }
        if (d < a.best - 2) { a.best = d; a.stuck = 0; }
        else if ((a.stuck += dt) > 1.2) { a.ghost = 1.5; a.stuck = 0; a.best = d; }
        if (a.state === "home" && !a.exit && d < G.A * .9 && holeBusy()) { a.state = "wait"; a.tilt = 0; antSetPose(a, "sniff"); }
        else if (d <= step) {
          a.x = tx; a.y = ty; a.tilt = 0; a.t = 0;
          if (a.state === "walk" && !f) { a.state = "ask"; antSetPose(a, null); antShowWish(a); }
          else if (a.state === "walk") { a.state = "sniff"; antSetPose(a, "sniff"); }
          else { a.state = "in"; antSetPose(a, null); }
        } else {
          a.x += dx / d * step; a.y += dy / d * step;
          a.tilt += (clamp(dy / d, -.8, .8) * 18 * a.face - a.tilt) * Math.min(1, dt * 8);
        }
      }
    } else if (a.state === "sniff" && a.t >= ANT_SNIFF) {
      a.state = "bite"; a.t = 0; antSetPose(a, "bite"); sfx.antMunch();
    } else if (a.state === "bite" && a.t >= .3) {
      f!.bitten = true;
      a.state = "chew"; a.t = 0; antSetPose(a, null);
    } else if (a.state === "chew" && a.t >= ANT_CHEW) {
      f!.carried = true;
      a.state = "home"; a.t = 0; antSetPose(a, "walk");
      if (G.antPick) {
        a.exit = antEdge(a.x, a.y); a.fed = true;
        const last = !antQueue.length && G.ants.every(o => o.fed);   // the group's star comes with its last ant
        if (last && !G.gameOver) antScore(a.x, a.y - G.A * .35);
        else if (!G.gameOver) { sfx.antHome(); burst(a.x, a.y - G.A * .35, G.S * .5); }
      }
      const to = a.exit ?? antHill;
      a.face = to.x < a.x ? -1 : 1;
    } else if (a.state === "in") {
      a.s = Math.max(0, 1 - a.t / .3); if (f) f.s = a.s;
      if (a.s <= 0) { antDelivered(a); continue; }
    }
    if (f?.carried) { f.x = a.x - a.face * G.A * .1; f.y = a.y - G.A * .43; }
  }
  antCollide();
  if (!G.running || G.paused || G.antPick) return;
  if (G.foods.length || G.ants.length) { antIdle = 0; antPeeked = false; return; }
  if (antPeekEls) return;
  antIdle += dt;
  if (antIdle >= ANT_HUNGRY_AFTER) { antIdle = 2; antPeeked = false; antShowPeek(true); }
  else if (antIdle >= ANT_PEEK_AFTER && !antPeeked) { antPeeked = true; antShowPeek(false); }
}
const offStage = (o: Point) => o.x < G.A * .4 || o.x > G.W - G.A * .4 || o.y > antG.bot;
function antCollide() {
  const onGround = G.ants.filter(a => a.state !== "out" && a.state !== "in");
  const moves = (a: Ant) => a.state === "walk" || a.state === "home" || a.state === "wait";
  for (let i = 0; i < onGround.length; i++) for (let j = i + 1; j < onGround.length; j++) {
    const a = onGround[i], b = onGround[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .001, min = G.A * .7;
    if (d >= min || a.ghost > 0 || b.ghost > 0 || offStage(a) || offStage(b)) continue;
    const wa = moves(a) ? (moves(b) ? .5 : 1) : 0, wb = moves(b) ? (moves(a) ? .5 : 1) : 0, push = min - d;
    const nx = dx / d, ny = dy / d, side = a.y <= b.y ? 1 : -1, slip = push * .9;
    a.x -= nx * push * wa - ny * slip * wa * side; a.y -= ny * push * wa + nx * slip * wa * side;
    b.x += nx * push * wb - ny * slip * wb * side; b.y += ny * push * wb + nx * slip * wb * side;
    [a, b].forEach(c => { c.x = clamp(c.x, G.A * .4, G.W - G.A * .4); c.y = clamp(c.y, antG.top - G.A * .3, antG.bot); if (c.food?.carried) { c.food.x = c.x - c.face * G.A * .1; c.food.y = c.y - G.A * .43; } });
  }
}
// Feed the ants scores when the food reaches the hill; What does the ant want? scores as the ant picks it up
function antDelivered(a: Ant) {
  G.ants = G.ants.filter(x => x !== a); G.foods = G.foods.filter(x => x !== a.food);
  if (G.gameOver || a.exit) return;
  antScore(antHill.x, antHill.y);
}
function antScore(x: number, y: number) {
  sfx.antHome(); burst(x, y, G.S * .5);
  if (antHillEl) { const i = antHillEl.firstElementChild as HTMLElement; i.classList.remove("pop"); void i.offsetWidth; i.classList.add("pop"); }
  G.caughtInLevel++;
  renderStars(true);
  if (G.caughtInLevel < antLV().goal) return;
  if (G.level >= antLevels().length - 1) { deps.finish(); return; }
  G.level++; G.caughtInLevel = 0;
  levelUp(); antMeasure();
}
function antShowPeek(hungry: boolean) {
  const box = document.createElement("div");
  box.className = "antpeek" + (hungry ? " hungry" : "");
  box.innerHTML = `<div class="peekhead">${PEEK_SVG}</div>`;
  const bubble = hungry ? document.createElement("div") : null;
  if (bubble) { bubble.className = "antbubble"; bubble.innerHTML = `<i class="d2"></i><i class="d1"></i><div class="thought">${FOODS[antLV().foods - 1]}</div>`; }
  layer.append(box, ...(bubble ? [bubble] : []));
  antPeekEls = { box, bubble };
  antPlacePeek();
  if (hungry) { antWish = antLV().foods - 1; sfx.antRumble(); } else sfx.antPeek();
  const head = box.firstElementChild as HTMLElement;
  head.addEventListener("animationend", e => { if (e.target === head && e.animationName !== "antWiggle") antHidePeek(); });
}
function antPlacePeek() {
  const { box, bubble } = antPeekEls!, w = G.A * 1.1, h = G.A * .9;
  box.style.width = w + "px"; box.style.height = h + "px";
  box.style.transform = `translate(${antHill.x - w / 2}px,${antHill.y - h}px)`; box.style.zIndex = String(Math.round(antHill.y));
  const side = antHill.x < G.W / 2 ? 1 : -1;
  if (bubble) {
    bubble.style.transform = `translate(${antHill.x + side * G.A * .3 - (side < 0 ? G.A * .8 : 0)}px,${antHill.y - G.A * 1.5}px)`;
    bubble.classList.toggle("left", side < 0);
  }
}
function antHidePeek() {
  if (!antPeekEls) return;
  antPeekEls.box.remove(); if (antPeekEls.bubble) antPeekEls.bubble.remove();
  antPeekEls = null;
}
