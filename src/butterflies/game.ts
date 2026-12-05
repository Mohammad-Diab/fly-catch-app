import { flora, fx } from "../game/dom";
import { beeAlert, burst, combo, levelUp, renderStars } from "../game/hud";
import { prepareArt } from "../game/measure";
import { miss } from "../game/miss";
import { NET_ART, placeNet, sizeNet } from "../game/net";
import { sfx, type Voice } from "../game/sound";
import { G } from "../game/state";
import { angDiff, clamp, pick, rand } from "../game/utils";
import { BF_COLORS, addPageDefs, butterflySVG, gardenFlowerSVG, type BfColor } from "./art";
import { bugSize, flap, type BugLook, type GardenLook } from "./look";

// pool: how many of BF_COLORS the level may use; colors: butterfly colours in each part of the level;
// flowers: flowers on screen at once, each wanting one of those colours
// (the rest have no flower); flies: most butterflies in the air at once, counting ones still flying away; speed px/s; per: butterflies per flower;
// goal: flowers per level, a multiple of flowers
export interface BfLevel { pool: number; colors: number; flowers: number; flies: number; speed: number; per: number; goal: number }
export const BF_EASY: BfLevel[] = [
  { pool: 3, colors: 1, flowers: 1, flies: 2, speed: 44, per: 2, goal: 3 },
  { pool: 3, colors: 1, flowers: 1, flies: 3, speed: 48, per: 3, goal: 4 },   // one flower that takes three
  { pool: 3, colors: 2, flowers: 2, flies: 3, speed: 54, per: 2, goal: 6 },   // then two flowers
  { pool: 4, colors: 2, flowers: 2, flies: 3, speed: 58, per: 3, goal: 6 },
  { pool: 4, colors: 2, flowers: 2, flies: 4, speed: 64, per: 3, goal: 6 },
];
export const BF_LEVELS: BfLevel[] = [
  { pool: 3, colors: 1, flowers: 1, flies: 2, speed: 48, per: 2, goal: 3 },   // warm-up: every butterfly is right
  { pool: 3, colors: 2, flowers: 2, flies: 3, speed: 52, per: 2, goal: 6 },   // still every butterfly is right, each to its own flower
  { pool: 3, colors: 2, flowers: 1, flies: 3, speed: 56, per: 2, goal: 3 },   // first real choice: only one colour fits
  { pool: 4, colors: 3, flowers: 2, flies: 4, speed: 62, per: 2, goal: 6 },   // one colour has no flower
  { pool: 4, colors: 4, flowers: 2, flies: 4, speed: 68, per: 2, goal: 6 },   // two colours have no flower
];
export const bfLV = () => (G.bfPick ? BF_LEVELS : BF_EASY)[G.level];

// ================= Butterfly garden =================
interface Point { x: number; y: number }
export interface Bug extends BugLook {
  heading: number; target: number; turn: number; wob: number;
  state: "fly" | "flee" | "toFlower" | "rest";
  entered: boolean; fleeT: number; tw: Carry | null; spdK: number; bump: number;
  voice: Voice | null; vl: number; vp: number; vr: number;
  leaving?: boolean; gone?: boolean;
}
export interface GardenFlower extends GardenLook {
  i: number; count: HTMLDivElement; bugs: Bug[]; per: number;
  slotOn: boolean; slotAt: Point | null; done?: boolean;
}
interface CarryMember { b: Bug; j: number; x0: number; y0: number; off: number[] }
interface Carry {
  fl: GardenFlower; net: HTMLDivElement; bag: Point; t: number; out: boolean;
  members: CarryMember[]; start: Point; end: Point;
}
export interface BfSet { flowers: BfColor[]; all: BfColor[]; fresh: boolean }

export interface ButterfliesDeps {
  finish(): void;
}
let deps: ButterfliesDeps;
// Colours and pictures: src/butterflies/art.ts
export function initButterflies(d: ButterfliesDeps) {
  deps = d;
  addPageDefs();
  document.querySelectorAll('[data-ico="butterfly"]').forEach(e => { e.innerHTML = butterflySVG(BF_COLORS[1]); });
  document.querySelectorAll('[data-ico="flower"]').forEach(e => { e.innerHTML = gardenFlowerSVG(BF_COLORS[0]); });
}
// Colours a young child still mixes up: never a flower of one with butterflies of the other on screen
const BF_CLOSE = [["blue", "purple"]];
const bfClose = (a: BfColor, b: BfColor) => BF_CLOSE.some(([x, y]) => (a.id === x && b.id === y) || (a.id === y && b.id === x));
const BF_HINT_AFTER = 4;   // seconds without a match before the right butterflies glow
const BF_AFTER_CATCH = 2;   // seconds after a catch before the next butterfly flies in

// G.garden holds every garden flower on screen, wilting ones too (G.bfFlowers holds only the ones still in play)
let bfCarries: Carry[] = [], bfOnClear: (() => void) | null = null, bfSpawnT = 0, bfPartN = 1, bfSeen: BfColor[] = [], bfHintT = 0;
// Every part of a stage picks random colours from its level's pool: the flowers' colours, then the ones with no flower.
// Close colours never meet as "right" and "wrong"; among the choices left, flower colours not shown yet come first
// and the last part's are avoided, so every colour gets its turn
const bfSubsets = <T>(a: T[], k: number): T[][] => k === 0 ? [[]] : a.flatMap((x, i) => bfSubsets(a.slice(i + 1), k - 1).map(r => [x, ...r]));
function bfPickSet(): BfSet {
  const L = bfLV(), prev = G.bfSet ? G.bfSet.flowers : [], pool = BF_COLORS.slice(0, L.pool);
  if (pool.every(k => bfSeen.includes(k))) bfSeen = [];
  const rank = (k: BfColor) => prev.includes(k) ? 2 : bfSeen.includes(k) ? 1 : 0;
  let best: { flowers: BfColor[]; rest: BfColor[] }[] = [], low = Infinity;
  for (const all of bfSubsets(pool, Math.max(L.colors, L.flowers))) for (const flowers of bfSubsets(all, L.flowers)) {
    const rest = all.filter(k => !flowers.includes(k));
    const clash = flowers.some((a, i) => flowers.slice(i + 1).concat(rest).some(b => bfClose(a, b)));
    const score = (clash ? 100 : 0) + flowers.reduce((t, k) => t + rank(k), 0);
    if (score < low) { low = score; best = []; }
    if (score === low) best.push({ flowers, rest });
  }
  const c = pick(best), flowers = c.flowers.slice();
  if (Math.random() < .5) flowers.reverse();
  bfSeen.push(...flowers.filter(k => !bfSeen.includes(k)));
  return { flowers, all: flowers.concat(c.rest), fresh: true };
}
export function bfMeasure() {
  G.B = G.S * 1.15;
  G.F = clamp(G.MIN * .26, 96, Math.max(190, G.MIN * .16));
  if (G.MODE === "butterflies" && bfLV().flowers > 1) G.F = Math.min(G.F, (G.W / 2 - G.B * .42 - 24) / 1.24);   // two flowers and their counters fit side by side
}
const bfBand = () => ({ minX: G.B * .6, maxX: G.W - G.B * .6, minY: G.TOP_PAD + G.B * .5, maxY: Math.max(G.TOP_PAD + G.B * 1.5, G.H - G.F * 1.25 - G.B * .2) });
// One or two flowers, always in the same spots in the middle of the ground, so the child's eyes stay in one place
const bfHead = (fl: GardenFlower): Point => ({ x: bfPartN > 1 ? G.W / 2 + (fl.i ? 1 : -1) * G.F * .68 : G.W / 2, y: G.H - G.F * (140 / 120) * .98 + G.F * (50 / 120) });
function bfSlot(fl: GardenFlower, j: number): Point {
  const h = bfHead(fl), spots = [[0, -.3], [-.3, -.12], [.3, -.12]];
  return { x: h.x + spots[j][0] * G.F, y: h.y + spots[j][1] * G.F };
}
const bfNeed = (fl: GardenFlower) => fl.per - fl.bugs.length;
const bfOpen = () => G.bfFlowers.filter(fl => bfNeed(fl) > 0);
export function bfLayout() {
  const fh = G.F * 140 / 120, rtl = document.documentElement.dir === "rtl", two = bfPartN > 1;
  for (const fl of G.bfFlowers) {
    const h = bfHead(fl);
    fl.at = { x: h.x, base: G.H - fh * .98 + fh, F: G.F };
    fl.bugs.forEach((b, j) => { if (b.state === "rest") { const p = bfSlot(fl, j); b.x = p.x; b.y = p.y; } });
    fl.slotAt = fl.slotOn ? bfSlot(fl, fl.bugs.length) : null;
    // The counter sits beside its flower: on the reading-end side for one flower, on the outer side for two
    const side = two ? (fl.i ? 1 : -1) : (rtl ? -1 : 1), x = h.x + side * G.F * .56;
    fl.count.style.setProperty("--m", G.B * .42 + "px");
    fl.count.style.transform = `translate(${x}px,${h.y}px) translate(${side < 0 ? "-100%" : "0"},-50%)`;
  }
}

// A new part of the stage: its flowers grow on an empty screen, then their butterflies fly in
export function bfNewPart() {
  if (G.gameOver) return;
  if (!G.bfSet || !G.bfSet.fresh) G.bfSet = bfPickSet();
  G.bfSet.fresh = false;
  const ks = G.bfSet.flowers.slice();
  if (Math.random() < .5) ks.reverse();   // the two flowers swap sides now and then
  bfPartN = ks.length;
  G.bfFlowers = ks.map((k, i): GardenFlower => {
    const count = document.createElement("div");
    count.className = "bcount";
    count.style.setProperty("--k", k.d);
    count.innerHTML = `<b class="n" dir="ltr">0/${bfLV().per}</b>` +
      Array.from({ length: bfLV().per }, () => `<i>${butterflySVG(k, true)}</i>`).join("");
    flora.append(count);
    return { k, i, count, bugs: [], per: bfLV().per, t: 0, at: null, current: true, nudgeAt: -1, doneAt: -1, wiltAt: -1,
      slotOn: true, slotAt: null };
  });
  G.garden.push(...G.bfFlowers);
  bfMeasure(); prepareArt(); bfLayout(); bfHintT = 0;
  bfSpawnT = .7;   // the first butterfly comes once the flower has grown
  sfx.bfBloom();
  bfRefill();
}
const BF_SIZES = [.9, 1, 1.12];
function bfSpawn(k: BfColor) {
  const size = G.B * pick(BF_SIZES);
  const band = bfBand(), left = Math.random() < .5;
  const heading = left ? rand(-.4, .4) : Math.PI + rand(-.4, .4);
  const b: Bug = { k, size, sz0: size, szAt: -99, szDur: .8, ph: Math.random(), flee: false, rest: false, carried: false,
    hint: false, hintAt: 0, x: left ? -G.B * .3 : G.W + G.B * .3, y: rand(band.minY, band.maxY),
    heading, target: heading, turn: 0, t: rand(0, 9), wob: rand(0, 6.3),
    state: "fly", entered: false, fleeT: 0, deg: 0, tw: null, spdK: rand(.85, 1.15), bump: 0,
    voice: sfx.voice("butterfly"), vl: -1, vp: 9, vr: 0 };
  G.bugs.push(b);
}
const bfFree = () => G.bugs.filter(b => (b.state === "fly" || b.state === "flee") && !b.leaving);
function bfLeave(b: Bug) {
  b.state = "flee"; b.fleeT = 99; b.leaving = true; b.entered = false;
  b.heading = b.target = b.x < G.W / 2 ? Math.PI : 0; b.rest = false; b.hint = false; b.flee = true;
}
// Every flower that still needs butterflies gets at least one of its colour in the air, never more than it still needs;
// the rest are colours with no flower (a full flower's colour stops coming, so it never turns "wrong").
// bfRefill only sends extras away; new ones fly in one at a time from bfStep
function bfRefill() {
  const set = G.bfSet;
  if (G.gameOver || !G.running || !G.bfFlowers.length || !set) return;
  const want = bfLV().flies, others = set.all.filter(c => !set.flowers.includes(c));
  for (const k of set.flowers) {   // no more of a colour in the air than its flower still needs (none once it has gone)
    const fl = G.bfFlowers.find(x => x.k === k);
    bfFree().filter(b => b.k === k).slice(fl ? bfNeed(fl) : 0).forEach(bfLeave);
  }
  for (const fl of bfOpen()) {   // make room for a missing colour
    const free = bfFree();
    if (!free.some(b => b.k === fl.k) && free.length >= want) { const x = free.find(b => others.includes(b.k)); if (x) bfLeave(x); }
  }
}
// Colour of the next butterfly to fly in, or null when none is needed
function bfNextKind(set: BfSet): BfColor | null {
  const free = bfFree(), open = bfOpen(), others = set.all.filter(c => !set.flowers.includes(c));
  const seen = (c: BfColor) => free.filter(b => b.k === c).length;
  const short = open.filter(fl => seen(fl.k) < bfNeed(fl)), missing = short.filter(fl => !seen(fl.k));
  const wrongInAir = free.some(b => others.includes(b.k));
  if (missing.length && others.length && !wrongInAir && Math.random() < .5) return pick(others);   // so there is a choice to make, even for a quick child
  if (missing.length) return pick(missing).k;
  if (others.length && (!short.length || Math.random() >= .35)) { const few = Math.min(...others.map(seen)); return pick(others.filter(c => seen(c) === few)); }
  return short.length ? pick(short).k : null;
}
// Butterflies arrive one by one, never all at once, and the sky never holds more than the level allows
function bfSpawnStep(dt: number) {
  if (G.gameOver || !G.running || !G.bfFlowers.length || !G.bfSet || (bfSpawnT -= dt) > 0) return;
  const inAir = G.bugs.filter(b => b.state === "fly" || b.state === "flee").length;
  const k = inAir < bfLV().flies ? bfNextKind(G.bfSet) : null;
  if (k) { bfSpawn(k); bfSpawnT = rand(1, 1.8); } else bfSpawnT = .25;
}
export function bfStep(dt: number) {
  const band = bfBand(), sk = clamp(G.MIN / 700, .7, 1.2), speed = bfLV().speed;
  bfSpawnStep(dt);
  bfCarries.slice().forEach(c => bfCarryStep(c, dt));
  for (const b of G.bugs) {
    b.t += dt; flap(b, dt);
    if (b.state === "fly" || b.state === "flee") {
      if (b.state === "flee" && (b.fleeT -= dt) <= 0) { b.state = "fly"; b.flee = false; }
      if (b.state === "fly" && (b.turn -= dt) <= 0) {
        b.target = Math.atan2(rand(band.minY, band.maxY) - b.y, rand(band.minX, band.maxX) - b.x);
        b.turn = rand(1.2, 2.6);
      }
      b.heading += clamp(angDiff(b.target, b.heading), -1.8 * dt, 1.8 * dt);
      const sp = b.leaving ? Math.max(speed * sk * 5, G.MIN * .6)   // leaving ones clear the screen quickly
        : speed * sk * b.spdK * (b.state === "flee" ? 3.4 : 1);
      b.x += Math.cos(b.heading) * sp * dt;
      b.y += Math.sin(b.heading) * sp * dt + Math.cos(b.t * 4.2 + b.wob) * G.B * .55 * dt;   // gentle up-and-down flutter
      if (!b.entered) { if (!b.leaving && b.x > band.minX && b.x < band.maxX) b.entered = true; }
      else {
        if (b.x < band.minX || b.x > band.maxX) { b.x = clamp(b.x, band.minX, band.maxX); b.heading = Math.PI - b.heading; b.target = b.heading; }
        if (b.y < band.minY || b.y > band.maxY) { b.y = clamp(b.y, band.minY, band.maxY); b.heading = -b.heading; b.target = b.heading; }
      }
      const lean = clamp(angDiff(b.heading, -Math.PI / 2), -.6, .6) * 180 / Math.PI;
      b.deg += (lean - b.deg) * Math.min(1, dt * 3);
      if (b.leaving && (b.x < -G.B || b.x > G.W + G.B || b.y < -G.B)) b.gone = true;
    } else if (b.state === "toFlower") {
      b.deg += -b.deg * Math.min(1, dt * 4);   // moved by its carry, below
    } else if (b.state === "rest") {
      b.deg = Math.sin(b.t * 1.3 + b.wob) * 4;
    }
  }
  bfCollide(dt);
  if (G.bugs.some(b => b.gone)) G.bugs = G.bugs.filter(b => { if (b.gone && b.voice) b.voice.stop(); return !b.gone; });
  if (bfOnClear && !G.bugs.length) { const fn = bfOnClear; bfOnClear = null; fn(); }
  if (G.bfFlowers.length && G.running) {
    bfHintT += dt;
    if (bfHintT > BF_HINT_AFTER) {
      const ks = bfOpen().map(fl => fl.k);
      bfFree().forEach(b => { const on = ks.includes(b.k); if (on && !b.hint) b.hintAt = b.t; b.hint = on; });
    }
  }
}
// Soft collisions between flying butterflies: no overlap, each turns away (carried and resting ones are left alone)
function bfCollide(dt: number) {
  const act = G.bugs.filter(b => b.state === "fly" || b.state === "flee");
  act.forEach(b => { if (b.bump > 0) b.bump -= dt; });
  for (let i = 0; i < act.length; i++) for (let j = i + 1; j < act.length; j++) {
    const a = act[i], c = act[j], dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy) || .001;
    const min = (a.size + c.size) * .5;   // wings fill nearly the whole box, so keep the boxes apart
    if (d >= min) continue;
    const nx = dx / d, ny = dy / d, push = (min - d) / 2;
    a.x -= nx * push; a.y -= ny * push; c.x += nx * push; c.y += ny * push;
    for (const [b, away] of [[a, Math.atan2(-ny, -nx)], [c, Math.atan2(ny, nx)]] as [Bug, number][]) {
      if (b.bump > 0 || b.leaving) continue;
      b.heading = b.target = away + rand(-.4, .4); b.turn = rand(.8, 1.4); b.bump = .5;
    }
  }
}
// One swing can scoop several butterflies: the net sweeps up through them in one quick move, carries them in its bag
// and tips them out onto the flower
const SWING = .16, CARRY = .6, RELEASE = .5;
const BAG_SPOTS = [[0, 0], [-.3, -.14], [.3, -.14], [0, -.32]];   // where each one sits in the bag, in hoop radii
function bfCatch(list: Bug[], fl: GardenFlower) {
  const art = NET_ART.butterfly, k = G.NET_R / art.r;
  const net = document.createElement("div");
  net.className = "net carry"; net.innerHTML = art.svg;
  net.style.transformOrigin = `${art.hx / 2}% ${art.hy / 2}%`;
  net.style.opacity = "0";
  sizeNet(net); fx.appendChild(net);
  const cx = list.reduce((a, b) => a + b.x, 0) / list.length, cy = list.reduce((a, b) => a + b.y, 0) / list.length;
  const bag = { x: -4 * k, y: 52 * k };   // middle of the cloth bag, below the hoop
  const end = { x: cx - bag.x, y: cy - bag.y };   // hoop where the bag holds them
  const c: Carry = { fl, net, bag, t: 0, out: false, members: [],
    start: { x: end.x + G.NET_R * .35, y: cy + G.NET_R * 1.25 }, end };   // comes up from below and sweeps through
  const small = G.B * (list.length > 1 ? .5 : .6);   // small enough to sit inside the bag
  list.forEach((b, i) => {
    const j = fl.bugs.length;
    fl.bugs.push(b);
    b.state = "toFlower"; b.hint = false; b.flee = true; b.carried = true;   // flutters hard while caught
    bugSize(b, small);
    b.tw = c;
    c.members.push({ b, j, x0: b.x, y0: b.y, off: BAG_SPOTS[i % BAG_SPOTS.length] });
  });
  bfCarries.push(c);
  bfCarryStep(c, 0);
  bfSpawnT = Math.max(bfSpawnT, BF_AFTER_CATCH);   // a calm moment: the next one only comes once this one is on its way
  sfx.bfCatch();
  G.bugs.forEach(x => { x.hint = false; }); bfHintT = 0;
  if (fl.bugs.length >= fl.per) { fl.slotOn = false; fl.slotAt = null; }
  else bfLayout();
  bfRefill();
}
function bfCarryStep(c: Carry, dt: number) {
  c.t += dt;
  const t = c.t, top = bfSlot(c.fl, 0), above = { x: top.x + G.B * .15, y: top.y - G.B * 1.1 };
  let h: Point, rot = 0;
  if (t < SWING) {   // quick upward scoop; the butterflies drop into the bag as the hoop passes
    const u = t / SWING;
    h = { x: c.start.x + (c.end.x - c.start.x) * u, y: c.start.y + (c.end.y - c.start.y) * u };
    rot = 30 - 36 * u;
    c.net.style.opacity = String(Math.min(1, u * 3));
  } else if (t < SWING + CARRY) {   // keeps its upward momentum, then arcs over to the flower and slows down
    const u = (t - SWING) / CARRY, e = Math.sin(u * Math.PI / 2), p = c.end;
    const q = { x: p.x + (above.x - p.x) * .35, y: Math.min(p.y, above.y) - G.NET_R * 1.2 };
    h = { x: (1 - e) ** 2 * p.x + 2 * (1 - e) * e * q.x + e * e * above.x,
          y: (1 - e) ** 2 * p.y + 2 * (1 - e) * e * q.y + e * e * above.y };
    rot = -6 * (1 - e);
    c.net.style.opacity = "1";
  } else {
    h = above;
    if (!c.out) {
      c.out = true;
      c.net.animate([{ rotate: "0deg", opacity: 1 }, { rotate: "30deg", opacity: 0 }], { duration: RELEASE * 1000, easing: "ease-in", fill: "forwards" });
      c.members.forEach(m => { m.b.flee = false; bugSize(m.b, G.B * .9); });
    }
  }
  if (!c.out) c.net.style.rotate = rot + "deg";
  placeNet(c.net, h.x, h.y);
  const u = c.out ? Math.min(1, (t - SWING - CARRY) / RELEASE) : 0, e = 1 - Math.pow(1 - u, 3);
  for (const m of c.members) {
    const b = m.b, g = { x: h.x + c.bag.x + m.off[0] * G.NET_R, y: h.y + c.bag.y + m.off[1] * G.NET_R };
    if (t < SWING) {
      const w = clamp((t / SWING - .25) / .75, 0, 1), s = w * w * (3 - 2 * w);
      b.x = m.x0 + (g.x - m.x0) * s; b.y = m.y0 + (g.y - m.y0) * s;
    } else if (!c.out) {
      b.x = g.x + Math.sin(t * 22 + m.j) * 2; b.y = g.y;
    } else {
      const slot = bfSlot(c.fl, m.j);
      b.x = g.x + (slot.x - g.x) * e; b.y = g.y + (slot.y - g.y) * e - Math.sin(Math.PI * u) * G.B * .35;
    }
  }
  if (u >= 1) {
    c.net.remove();
    bfCarries = bfCarries.filter(x => x !== c);
    c.members.forEach(m => bfLand(m.b, m.j, c.fl));
  }
}
function bfLand(b: Bug, j: number, fl: GardenFlower) {
  b.state = "rest"; b.carried = false; b.rest = true;
  const mini = fl.count.querySelectorAll("i")[j], n = fl.count.querySelector<HTMLElement>(".n")!;
  if (mini) { mini.innerHTML = butterflySVG(fl.k); mini.classList.add("on"); }
  n.textContent = `${fl.bugs.filter(x => x.state === "rest").length}/${fl.per}`;
  n.classList.remove("pop"); void n.offsetWidth; n.classList.add("pop");
  sfx.bfLand();
  if (G.bfFlowers.includes(fl) && !fl.done && !bfNeed(fl) && fl.bugs.every(x => x.state === "rest")) bfFlowerFull(fl);
}
// Runs once every butterfly has left the screen
function bfWhenClear(fn: () => void) { if (G.bugs.length) bfOnClear = fn; else fn(); }
// Waits, holding through a pause, and gives up if the game was left or restarted meanwhile
function bfLater(fn: () => void, ms: number) {
  const g = G.gen;
  setTimeout(function go() {
    if (g !== G.gen || G.gameOver) return;
    if (G.paused) { G.resumeQueue.push(go); return; }
    fn();
  }, ms);
}
// Wilts a flower away while its own butterflies fly off upward
function bfWilt(fl: GardenFlower, then?: (() => void) | null) {
  fl.wiltAt = fl.t; fl.count.classList.add("gone");
  fl.bugs.forEach(b => {
    b.state = "flee"; b.fleeT = 99; b.leaving = true; b.entered = false;
    b.heading = b.target = -Math.PI / 2 + rand(-.9, .9); b.rest = false; b.flee = true;
  });
  bfLater(() => { G.garden = G.garden.filter(x => x !== fl); fl.count.remove(); if (then) then(); }, 650);
}
// A full flower cheers and earns its HUD star. With two flowers, a full one wilts away on its own so the child's eyes
// move to the one still waiting; the part ends when every flower is full
function bfFlowerFull(fl: GardenFlower) {
  fl.done = true;
  fl.current = false; fl.doneAt = fl.t;
  const h = bfHead(fl); burst(h.x, h.y, G.F * .6);
  sfx.bfDone();
  G.caughtInLevel++;
  renderStars(true);
  if (G.bfFlowers.every(x => x.done)) { bfPartDone(); return; }
  G.bfFlowers = G.bfFlowers.filter(x => x !== fl);
  bfRefill();
  bfLater(() => bfWilt(fl), 900);
}
// The other butterflies leave, then the flowers wilt away with their own.
// The next flowers only grow once the screen is empty, so each part of a stage starts fresh
function bfPartDone() {
  const done = G.bfFlowers;
  G.bfFlowers = [];
  bfFlyAway();
  bfLater(() => {
    done.forEach((fl, i) => bfWilt(fl, i ? null : () => {
      const up = G.caughtInLevel >= bfLV().goal;
      if (up && G.level >= (G.bfPick ? BF_LEVELS : BF_EASY).length - 1) { deps.finish(); return; }
      const g = G.gen;
      bfWhenClear(() => {
        if (g !== G.gen || G.gameOver) return;
        if (!up) { bfLater(bfNewPart, 350); return; }
        G.level++; G.caughtInLevel = 0;
        G.bfSet = bfPickSet();   // before the banner, so its mini butterflies show the first part's colours
        levelUp();
        bfLater(bfNewPart, 2100);
      });
    }));
  }, 900);
}
// Scares a butterfly a little way off from the net
function bfShoo(b: Bug, px: number, py: number) {
  b.state = "flee"; b.fleeT = .7; b.flee = true;
  b.heading = b.target = Math.atan2(b.y - py, b.x - px) + rand(-.3, .3);
}
// A colour with no flower gets the same alert as a bee: badge, red edge glow and the "nuh-uh" sound
function bfWrong(b: Bug, px: number, py: number) {
  bfShoo(b, px, py);
  G.bfFlowers.forEach(fl => { fl.nudgeAt = fl.t; });
  beeAlert(b.x, b.y, "wrongBf");
  miss.sayNow();
}
export function bfTap(px: number, py: number) {
  const dist = (b: Bug) => Math.hypot(b.x - px, b.y - py);
  const near = bfFree().filter(b => dist(b) < G.NET_R + G.B * .35).sort((a, b) => dist(a) - dist(b));
  if (!near.length) return false;
  const home = (b: Bug) => G.bfFlowers.find(fl => fl.k === b.k && bfNeed(fl) > 0);
  const first = near.find(home);
  if (first) {   // every butterfly under the net that belongs to the nearest one's flower is caught; the others just flutter off
    const fl = home(first)!, good = near.filter(b => b.k === fl.k).slice(0, bfNeed(fl));
    near.filter(b => !good.includes(b)).forEach(b => bfShoo(b, px, py));
    bfCatch(good, fl);
    if (good.length > 1) combo(px, py, good.length);
    return true;
  }
  const set = G.bfSet!, wrong = near.find(b => !set.flowers.includes(b.k));
  if (wrong) bfWrong(wrong, px, py);
  near.filter(b => b !== wrong).forEach(b => bfShoo(b, px, py));   // a full flower's colour just flutters off, no alert
  return false;
}
export function bfFlyAway() { G.bugs.filter(b => b.state === "fly" || b.state === "flee").forEach(bfLeave); }
export function bfClear() {
  G.bugs.forEach(b => { if (b.voice) b.voice.stop(); if (b.tw && b.tw.net) b.tw.net.remove(); });
  G.bugs = []; bfCarries = []; bfOnClear = null; G.bfFlowers = []; G.garden = []; G.bfSet = null; bfSeen = [];
}
