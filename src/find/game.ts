import { ANT_SVG, FOODS } from "../ants/art";
import { BF_COLORS, butterflySVG, gardenFlowerSVG } from "../butterflies/art";
import { BEE_SVG, FLY_SVG } from "../flies/art";
import { flora, glass } from "../game/dom";
import { beeAlert, burst, combo, levelUp, renderStars } from "../game/hud";
import { miss } from "../game/miss";
import { sfx } from "../game/sound";
import { G } from "../game/state";
import { ar, shuffle } from "../game/utils";
import { calm } from "../render/motion";
import { LADYBUG_SVG, MUSHROOM_COLORS, mushroomSVG } from "./art";
import { buildScene, type Fit, type Spot } from "./scene";

// Later levels hide more, smaller things, and from level 4 one kind comes in several colours, so the colour matters
// Each level is three rounds in its picture; a round's star comes once everything asked for is found
export interface FindLevel { goal: number; find: number; things: number; many: number; colors: boolean; size: number; flies: number }
export const FIND_LEVELS: FindLevel[] = [
  { goal: 3, find: 3, things: 4, many: 1, colors: false, size: 1.7, flies: 3 },
  { goal: 3, find: 3, things: 5, many: 2, colors: false, size: 1.5, flies: 3 },
  { goal: 3, find: 4, things: 7, many: 2, colors: false, size: 1.35, flies: 3 },
  { goal: 3, find: 4, things: 8, many: 3, colors: true, size: 1.25, flies: 3 },
  { goal: 3, find: 5, things: 9, many: 3, colors: true, size: 1.15, flies: 3 },
];
export const findLV = () => FIND_LEVELS[G.level];

// ================= Search =================
// A garden picture with things hidden in it (src/find/scene.ts); the strip at the top asks for one thing at a time,
// with a big number for how many of it still hide in the picture (one to `many`). Anything else shakes, even what is asked next.
const FIND_HINT = 10, FIND_HINT_AGAIN = 4;
interface FindPic { key: string; kind: string; svg: () => string }
export interface FindThing extends FindPic { spot: string | null; wanted: boolean; found: boolean; x: number; y: number; z: number; el: SVGGElement | null }
export interface FindDeco { x: number; y: number; r: number }
interface FindAsk { key: string; svg: () => string; n: number; got: number }
// Every picture there is to find, by kind; a kind with several pictures comes in colours
const FIND_KINDS: { kind: string; all: (() => string)[] }[] = [
  { kind: "fly", all: [() => FLY_SVG] },
  { kind: "bee", all: [() => BEE_SVG] },
  { kind: "ant", all: [() => ANT_SVG] },
  { kind: "ladybug", all: [() => LADYBUG_SVG] },
  { kind: "butterfly", all: BF_COLORS.map(c => () => butterflySVG(c).replace(/<path d="[^"]*" fill="none" stroke="#fff" stroke-width="7" stroke-linejoin="round"\/>/g, "")) },   // no white sticker edge
  { kind: "flower", all: BF_COLORS.map(c => () => gardenFlowerSVG(c, 0)) },   // without its glow disc
  { kind: "mushroom", all: MUSHROOM_COLORS.map(c => () => mushroomSVG(c)) },
  ...FOODS.map((f, i) => ({ kind: "food" + i, all: [() => f] })),
];
let findGround: HTMLDivElement | null = null, findList: HTMLDivElement | null = null, findSeed = 1, findWait = 0, findNextHint = FIND_HINT;
let findClock = 0, findLater: { at: number; fn: () => void }[] = [], findSel = -1, findBusy = false, findAsk: FindAsk[] = [], findAt = 0;
let findLast = new Set<string>();
const findAsked = new Map<string, number>();

export interface FindDeps {
  finish(): void;
}
let deps: FindDeps;
export function initFind(d: FindDeps) {
  deps = d;
  document.querySelectorAll('[data-ico="ladybug"]').forEach(e => { e.innerHTML = LADYBUG_SVG; });
}

// What was asked least comes first, never what the last round asked; the ladybug comes twice as often as the rest
const findDue = (kind: string) => (findAsked.get(kind) ?? 0) / (kind === "ladybug" ? 2 : 1) + Math.random() * .9 + (findLast.has(kind) ? 2 : 0);
const findAfter = (sec: number, fn: () => void) => findLater.push({ at: findClock + sec, fn });   // game time, so it waits while paused
const findUnit = () => Math.min(G.W, G.H);
const findStripH = () => findUnit() * .15;
// Pictures to hide: one random colour per kind in the first levels; later one kind in two or three colours as well
// Only as many of each sort as the picture has places for (a forest has few spots for food, a picnic many)
// Then what is asked for, in order, and how many of each: some twice or three times, from level 2
function findPick3(spots: Spot[]) {
  const room: Record<Fit, number> = { bug: 0, flower: 0, mushroom: 0, food: 0 }, used: Record<Fit, number> = { bug: 0, flower: 0, mushroom: 0, food: 0 };
  for (const s of spots) room[s.fits.length === 1 ? s.fits[0] : s.fits.find(f => f !== "bug") ?? "bug"]++;
  const fits = (o: FindPic) => { const f = findFit(o); if (used[f] >= room[f]) return false; used[f]++; return true; };
  const all: FindPic[] = [];
  for (const g of FIND_KINDS) g.all.forEach((svg, i) => all.push({ key: g.kind + i, kind: g.kind, svg }));
  const due = new Map(shuffle(all).map(o => [o.kind, findDue(o.kind)]));
  const dueOf = (o: FindPic) => due.get(o.kind)!;
  all.sort((a, b) => dueOf(a) - dueOf(b));
  const out: FindPic[] = [], kinds = new Set<string>();
  if (findLV().colors) {
    const g = shuffle(FIND_KINDS.filter(g => g.all.length > 1))[0];
    all.filter(o => o.kind === g.kind).slice(0, Math.random() < .5 ? 2 : 3).forEach(o => { if (fits(o)) out.push(o); });
    kinds.add(g.kind);
  }
  for (const o of all) if (out.length < findLV().things && !kinds.has(o.kind) && fits(o)) { out.push(o); kinds.add(o.kind); }
  const ask = [...out].sort((a, b) => dueOf(a) - dueOf(b)).slice(0, findLV().find);
  const twin = (o: FindPic) => out.some(x => x !== o && x.kind === o.kind);
  if (findLV().colors && !ask.some(twin) && twin(out[0])) ask[0] = out[0];   // one of the coloured ones
  const kept = out.length;
  findLast = new Set(ask.map(o => o.kind));
  ask.forEach(o => findAsked.set(o.kind, (findAsked.get(o.kind) ?? 0) + 1));
  ask.forEach(o => { for (let c = Math.floor(Math.random() * findLV().many); c > 0; c--) if (fits(o)) out.push({ ...o }); });
  if (findLV().many > 1 && out.length === kept) shuffle([...ask]).some(o => fits(o) && out.push({ ...o }));   // at least one twice
  return { things: out, ask: shuffle(ask) };
}
function findLayout(wait = .5) {   // the strip comes after the level banner has gone
  findSeed = (Math.random() * 1e9) | 0; findSel = -1; findBusy = true;
  const scene = buildScene(G.W, G.H, findSeed, G.TOP_PAD + findStripH(), G.level), pick = findPick3(scene.spots);
  G.findThings = pick.things.map(o => ({ ...o, spot: null, wanted: false, found: false, x: 0, y: 0, z: 0, el: null }));
  findSeat(scene.spots);
  G.findThings = G.findThings.filter(t => t.spot);
  findAsk = pick.ask.map(o => ({ key: o.key, svg: o.svg, n: G.findThings.filter(t => t.key === o.key).length, got: 0 })).filter(a => a.n);
  findAt = 0;
  findWanted();
  const old = findGround!.querySelector<SVGSVGElement>(".fscene");
  findDraw();
  if (old) findSlide(old);
  findList!.classList.remove("on");
  findAfter(wait, () => { findList!.classList.add("on"); findWait = 0; findNextHint = FIND_HINT; findBusy = false; sfx.antPeek(); });
}
const findWanted = () => G.findThings.forEach(t => { t.wanted = t.key === findAsk[findAt]?.key; });
function findStrip() {
  const a = findAsk[findAt];
  findList!.innerHTML = a ? `<span class="${a.got >= a.n ? "done" : ""}">${a.svg()}<b class="fnum">${ar(Math.max(1, a.n - a.got))}</b></span>` : "";   // how many are still hiding
}
// The new picture slides in and pushes the old one out: left to right in Arabic, right to left in English
function findSlide(old: SVGSVGElement) {
  const ground = findGround!, now = ground.querySelector(".fscene");
  if (calm.matches || !now) return;
  const bar = document.createElement("i"); bar.className = "fbar";
  ground.prepend(old); ground.append(bar);
  const g = Math.round(Math.min(26, Math.max(14, G.W * .022))), d = document.documentElement.dir === "rtl" ? 1 : -1;
  const o: KeyframeAnimationOptions = { duration: 750, easing: "cubic-bezier(.65,0,.35,1)" }, go = d * (G.W + g), x0 = d > 0 ? -g : G.W;   // a wooden bar between the two
  bar.style.width = g + "px";
  const done = () => { old.remove(); bar.remove(); };
  old.animate([{ transform: "translateX(0)" }, { transform: `translateX(${go}px)` }], o).finished.then(done, done);
  bar.animate([{ transform: `translateX(${x0}px)` }, { transform: `translateX(${x0 + go}px)` }], o);
  now.animate([{ transform: `translateX(${-go}px)` }, { transform: "translateX(0)" }], o);
}
// Each thing to a free place that suits it: bugs on leaves, bark and rails, flowers and mushrooms in the ground, food on the cloth
const findFit = (t: { kind: string }): Fit => t.kind === "flower" ? "flower" : t.kind === "mushroom" ? "mushroom" : t.kind.startsWith("food") ? "food" : "bug";
function findSeat(spots: Spot[]) {
  const taken = new Set(G.findThings.map(t => t.spot).filter(Boolean)), ids = new Set(spots.map(s => s.id));
  for (const t of shuffle([...G.findThings])) {
    if (t.spot && ids.has(t.spot)) continue;
    const s = shuffle(spots.filter(s => !taken.has(s.id) && s.fits.includes(findFit(t))))[0];
    t.spot = s ? s.id : null;
    if (s) taken.add(s.id);
  }
}
// Draws the picture for this screen, each thing in its hiding place
function findDraw() {
  const ground = findGround!, list = findList!;
  const k = findUnit(), scene = buildScene(G.W, G.H, findSeed, G.TOP_PAD + findStripH(), G.level), byId = new Map(scene.spots.map(s => [s.id, s]));
  findSeat(scene.spots);   // a place under the strip on this screen moves its thing to another
  G.findDecos = scene.decos;
  let mid = "";
  G.findThings.forEach((t, i) => {
    const s = t.spot ? byId.get(t.spot) : undefined;
    if (!s || t.found) return;   // found things are gone from the picture
    const z = k * s.size * findLV().size;
    t.x = s.x; t.y = s.y; t.z = z;
    const shadow = s.shadow ? `<ellipse cx="${s.x.toFixed(1)}" cy="${(s.y + z * .4).toFixed(1)}" rx="${(z * .36).toFixed(1)}" ry="${(z * .08).toFixed(1)}" fill="rgba(30,60,30,.22)"/>` : "";
    mid += `<g class="fthing${t.found ? " found" : ""}" data-i="${i}">${shadow}<g class="fbody"><g transform="rotate(${s.angle} ${s.x.toFixed(1)} ${s.y.toFixed(1)})">${t.svg().replace("<svg", `<svg x="${(s.x - z / 2).toFixed(1)}" y="${(s.y - z / 2).toFixed(1)}" width="${z.toFixed(1)}" height="${z.toFixed(1)}"`)}</g></g>` +
      `<circle class="fring" cx="${s.x.toFixed(1)}" cy="${s.y.toFixed(1)}" r="${(z * .66).toFixed(1)}"/></g>`;
  });
  ground.innerHTML = `<svg class="fscene" viewBox="0 0 ${G.W} ${G.H}" width="${G.W}" height="${G.H}" aria-hidden="true"><g>${scene.back}</g><g>${mid}</g><g class="ffront">${scene.front}</g></svg>`;
  G.findThings.forEach((t, i) => { t.el = t.found ? null : ground.querySelector<SVGGElement>(`.fthing[data-i="${i}"]`); });
  list.style.top = G.TOP_PAD + "px";
  list.style.setProperty("--z", findStripH() + "px");
  findStrip();
  G.findThings.forEach((t, i) => t.el?.classList.toggle("sel", i === findSel));
}
export function findStart() {
  findGround = document.createElement("div"); findGround.className = "findground";
  flora.append(findGround);
  findList = document.createElement("div"); findList.className = "findlist";
  glass.append(findList);
  findLayout();
}
export function findClear() {
  findList?.remove(); findGround?.remove();
  findGround = findList = null; G.findThings = []; findAsk = []; findAt = 0; findLater = []; findClock = 0; findSel = -1; findBusy = false;
}
export function findMeasure() {
  if (!findGround || !G.findThings.length) return;
  findGround.querySelector(".fscene")?.remove();
  findDraw();
}
export function findStep(dt: number) {
  findClock += dt;
  const due = findLater.filter(l => l.at <= findClock);
  if (due.length) { findLater = findLater.filter(l => l.at > findClock); due.forEach(l => l.fn()); }
  if (findBusy || G.gameOver) return;
  findWait += dt;
  if (findWait >= findNextHint) {   // one wanted thing wiggles where it hides, and its picture in the strip
    findNextHint += FIND_HINT_AGAIN;
    const t = G.findThings.find(t => t.wanted && !t.found);
    if (!t?.el) return;
    t.el.classList.remove("hint"); void t.el.getBBox(); t.el.classList.add("hint");
    const pic = findList!.querySelector<HTMLElement>("span:not(.done)");
    pic?.classList.remove("hint"); void pic?.offsetWidth; pic?.classList.add("hint");
  }
}
// A generous circle round each thing (a quarter bigger than the thing) so a near miss still counts; a tap on a
// flower, plate, stone or other decoration shows the usual mistake, a tap on grass, sky, a tree or water nothing.
// A wanted thing counts even under one that isn't, and two wanted ones in one tap are a double
export function findTap(px: number, py: number) {
  if (!G.running || G.paused || G.gameOver || findBusy) return;
  const near = G.findThings.filter(t => t.el && Math.hypot(t.x - px, t.y - py) < t.z * .75);
  const good = near.filter(t => t.wanted);
  if (good.length) {
    good.forEach(t => findPick(t));
    if (good.length > 1) combo(px, py, good.length);
    return;
  }
  if (near.length) { findPick(near.reduce((a, b) => Math.hypot(a.x - px, a.y - py) <= Math.hypot(b.x - px, b.y - py) ? a : b)); return; }
  if (G.findDecos.some(o => Math.hypot(o.x - px, o.y - py) < o.r)) {
    beeAlert(px, py - findUnit() * .08, "findNo");
    miss.sayNow();
  }
}
function findPick(t: FindThing) {
  if (!G.running || G.paused || G.gameOver || findBusy || t.found) return;
  findWait = 0; findNextHint = FIND_HINT;
  const el = t.el!, list = findList!;
  if (!t.wanted) {
    el.classList.remove("no", "hint"); void el.getBBox(); el.classList.add("no");
    beeAlert(t.x, t.y - t.z * .9, "findNo");
    miss.sayNow();
    return;
  }
  t.found = true;
  el.classList.remove("hint", "sel"); el.classList.add("found");
  setTimeout(() => el.remove(), 700);
  t.el = null;
  const a = findAsk[findAt], num = list.querySelector<HTMLElement>(".fnum");
  a.got++;
  if (a.got >= a.n) list.querySelector("span")?.classList.add("done");
  else if (num) { num.textContent = ar(a.n - a.got); num.classList.remove("pop"); void num.offsetWidth; num.classList.add("pop"); }
  sfx.caught(); burst(t.x, t.y, t.z * .5);
  if (G.findThings.some(o => o.wanted && !o.found)) return;
  findBusy = true;
  if (findAt < findAsk.length - 1) {   // the next thing to find pops into the strip
    findAfter(.8, () => {
      findAt++; findWanted(); findStrip();
      list.classList.remove("on"); void list.offsetWidth; list.classList.add("on");
      findWait = 0; findNextHint = FIND_HINT; findBusy = false; sfx.antPeek();
    });
    return;
  }
  // everything asked for is found: a star, then the next round or level
  findAfter(.5, () => { sfx.antHome(); G.caughtInLevel++; renderStars(true); });
  if (G.caughtInLevel + 1 < findLV().goal) { findAfter(1.3, () => findLayout(.9)); return; }
  if (G.level >= FIND_LEVELS.length - 1) { findAfter(1.2, () => deps.finish()); return; }
  findAfter(1.5, () => { G.level++; G.caughtInLevel = 0; findLayout(1.8); levelUp(); });
}
// Keyboard: left and right walk over the things in reading order, Space or Enter picks
function findSelect(step: number) {
  const order = G.findThings.filter(t => t.el && !t.found).sort((a, b) => a.x - b.x);
  if (!order.length) return;
  if (document.documentElement.dir === "rtl") order.reverse();
  const cur = order.indexOf(G.findThings[findSel]);
  const next = order[cur < 0 ? 0 : (cur + step + order.length) % order.length];
  findSel = G.findThings.indexOf(next);
  G.findThings.forEach(o => o.el?.classList.toggle("sel", o === next));
}
// dir is the arrow's [x, y] from main's key map, undefined for other keys
export function findKey(e: KeyboardEvent, dir: readonly number[] | undefined, act: boolean) {
  if (dir) { e.preventDefault(); findSelect(dir[0] + dir[1] < 0 ? -1 : 1); }
  else if (act) {
    e.preventDefault();
    if (e.repeat) return;
    if (G.findThings[findSel]) findPick(G.findThings[findSel]); else findSelect(1);
  }
}
