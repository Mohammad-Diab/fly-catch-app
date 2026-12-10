import { flora, stage } from "../game/dom";
import { type DragItem, type DragPose, type DragTarget, dragBoard } from "../game/drag";
import { finish } from "../game/flow";
import { burst, levelUp, renderStars } from "../game/hud";
import { sfx } from "../game/sound";
import { G } from "../game/state";
import { type Tray, makeTray, placeTray, readingFirst, toward, trayAt, trayBox, traySide } from "../game/tray";
import { clamp, rand, shuffle } from "../game/utils";
import { ease, easeInOut, keyframes } from "../render/ease";
import { calm } from "../render/motion";
import { LOOKALIKES, SHAPES_ICO, SHAPE_ART, type ShapeArt, canvasSVG, featureSVG } from "./art";
import { drawOutline, drawPiece, drawRing } from "./draw";
import { type Piece, makePiece } from "./look";

// Each level is three rounds; a round's star comes once every picture is in its outline. alike: pairs of look-alikes
// shown together; sized: one kind twice, big and small and in two colours. size: the pictures' size, a share of the play area's short side
export interface ShapeLevel { goal: number; pairs: number; alike: number; sized: boolean; size: number }
export const SHAPE_LEVELS: ShapeLevel[] = [
  { goal: 3, pairs: 2, alike: 0, sized: false, size: .26 },
  { goal: 3, pairs: 3, alike: 0, sized: false, size: .24 },
  { goal: 3, pairs: 3, alike: 1, sized: false, size: .23 },
  { goal: 3, pairs: 4, alike: 1, sized: false, size: .21 },
  { goal: 3, pairs: 4, alike: 1, sized: true, size: .2 },
];
export const shapeLV = () => SHAPE_LEVELS[G.level];

// ================= Put it in its place =================
// The pictures wait in a wooden tray along one edge; the child carries each into the outline of its own shape
// (the drag system in src/game/drag.ts). A Play mode: a wrong outline just sends the picture home, never a mistake
const HINT = 10, HINT_AGAIN = 4, HINT_DUR = 1.6, BIG = 1.3, SMALL = .72;
interface Pair { art: ShapeArt; look: number; sc: number; w: number; h: number; piece: Piece | null; want: string }
interface Item extends DragItem { pair: Pair; born: number; landAt: number }
interface Slot extends DragTarget { pair: Pair; jx: number; jy: number; doneAt: number }
interface Fit { Z: number; t: Tray; spots: { x: number; y: number }[]; spare: number }

let pairs: Pair[] = [], items: Item[] = [], slots: Slot[] = [];
let trayEl: HTMLDivElement | null = null, groundEl: HTMLDivElement | null = null;
let clock = 0, later: { at: number; fn: () => void }[] = [], gen = 0, ready = false, waited = false;
let phase: "off" | "wait" | "play" | "done" = "off", shownAt = 0, cheerAt = -1, outAt = -1;
let idle = 0, nextHint = HINT, hint: Pair | null = null, hintAt = -1;
let kb = false, picking = false, selI: Item | null = null, selT: Slot | null = null;
const asked = new Map<string, number>();
let last = new Set<string>(), lastSet = "";
const after = (sec: number, fn: () => void) => later.push({ at: clock + sec, fn });   // game time, so it waits while paused

const board = dragBoard<Item, Slot>({
  draw: drawItem,
  grab() {
    if (!picking) kb = false;
    idle = 0; nextHint = HINT;
  },
  place(i, t) {
    i.landAt = t.doneAt = clock;
    idle = 0; nextHint = HINT;
    if (hint === i.pair) hint = null;
    burst(t.x, t.y, Math.max(i.r, 34));
    const left = board.items.filter(o => !board.placed(o));
    if (selI === i) selI = kb ? readingFirst(left) : null;
    if (!left.length) roundDone();
  },
  miss() { idle = 0; nextHint = HINT; },
});

export function initShapes() {
  document.querySelectorAll('[data-ico="shapes"]').forEach(e => { e.innerHTML = SHAPES_ICO; });
}

// What was asked least comes first, never what the last round had; a look-alike pair only where the level asks for one
function pickPairs(): Pair[] {
  const L = shapeLV(), byId = (id: string) => SHAPE_ART.find(a => a.id === id)!, last5 = G.level === SHAPE_LEVELS.length - 1, twin = (id: string) => LOOKALIKES.find(g => g.ids.includes(id))?.ids;
  let picked: [ShapeArt, number, number][] = [], ids = new Set<string>();
  for (let tries = 0; tries < 8; tries++) {
    const due = new Map(SHAPE_ART.map(a => [a.id, (asked.get(a.id) ?? 0) + Math.random() * .9 + (last.has(a.id) ? 2 : 0)]));
    const d = (id: string) => due.get(id)!;
    picked = []; ids = new Set();
    const add = (id: string, sc = 1, look = Math.floor(Math.random() * byId(id).looks)) => { ids.add(id); picked.push([byId(id), sc, look]); };
    LOOKALIKES.filter(g => !g.last || last5).map(g => g.ids).sort((a, b) => d(a[0]) + d(a[1]) - d(b[0]) - d(b[1])).slice(0, L.alike).forEach(g => g.forEach(id => add(id)));
    if (L.sized) {   // never the same picture in two sizes: big and small differ in colour too
      const a = SHAPE_ART.filter(o => o.pair && !ids.has(o.id)).sort((p, q) => d(p.id) - d(q.id))[0], [lb, ls] = shuffle([...a.pair!]);
      add(a.id, BIG, lb); add(a.id, SMALL, ls);
    }
    for (const a of [...SHAPE_ART].sort((a, b) => d(a.id) - d(b.id))) {
      if (picked.length >= L.pairs) break;
      if (!ids.has(a.id) && !twin(a.id)?.some(o => ids.has(o))) add(a.id);
    }
    if ([...ids].sort().join() !== lastSet) break;
  }
  lastSet = [...ids].sort().join(); last = ids;
  ids.forEach(id => asked.set(id, (asked.get(id) ?? 0) + 1));
  return picked.map(([art, sc, look]) => ({ art, look, sc, w: 0, h: 0, piece: null, want: "" }));
}

const aspect = (svg: string) => { const m = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/); return m ? +m[1] / +m[2] : 1; };
// The tray in one or two lines, and the outlines in a grid in the rest: the biggest pictures that fit
function fitAt(side: boolean, lines: number, Z: number): Fit | null {
  const n = pairs.length, big = Z * Math.max(...pairs.map(p => p.sc)), t = trayAt(n, big * 1.24, lines, side);
  if (!t) return null;
  const need = big * 1.3, { x: x0, y: top, w: W, h: H } = t.room;
  let best: { cols: number; rows: number; room: number } | null = null;
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols), room = Math.min(W / cols, H / rows);
    if (room >= need && (!best || room > best.room)) best = { cols, rows, room };
  }
  if (!best) return null;
  const cw = Math.min(W / best.cols, need * 1.9), ch = Math.min(H / best.rows, need * 1.9);
  const gx = x0 + (W - cw * best.cols) / 2, gy = top + (H - ch * best.rows) / 2, spots: { x: number; y: number }[] = [];
  for (let k = 0; k < n; k++) {
    const row = Math.floor(k / best.cols), inRow = Math.min(best.cols, n - row * best.cols);
    spots.push({ x: gx + (best.cols - inRow) * cw / 2 + (k % best.cols + .5) * cw, y: gy + (row + .5) * ch });
  }
  return { Z, t, spots, spare: Math.max(0, Math.min(cw, ch) - need) / 2 };
}
function layout() {
  if (!pairs.length) return;
  const Z0 = clamp(G.MIN * shapeLV().size, 56, 170), fits: Fit[] = [];
  const side = traySide();
  for (const lines of pairs.length > 2 ? [1, 2] : [1]) {
    for (let Z = Z0; Z >= Z0 * .4; Z *= .96) { const f = fitAt(side, lines, Z); if (f) { fits.push(f); break; } }
  }
  const top = Math.max(...fits.map(f => f.Z)), fit = fits.find(f => f.Z >= top * .85);   // one line unless that makes the pictures much smaller
  if (!fit) return;
  for (const p of pairs) {
    const a = aspect(p.art.svg(p.look)), box = fit.Z * p.sc;
    p.w = a >= 1 ? box : box * a; p.h = a >= 1 ? box / a : box;
  }
  items.forEach((i, k) => { Object.assign(i, fit.t.cells[k]); i.r = Math.max(i.pair.w, i.pair.h) / 2; });
  slots.forEach((t, k) => { const s = fit.spots[k]; t.x = s.x + t.jx * fit.spare * .8; t.y = s.y + t.jy * fit.spare * .8; t.r = Math.max(t.pair.w, t.pair.h) / 2; });
  if (groundEl) groundEl.style.top = G.TOP_PAD * .55 + "px";
  if (trayEl) placeTray(trayEl, fit.t);
}
// Pictures at the size they are drawn, made again after a resize; the old ones are drawn scaled meanwhile
function makePieces() {
  const d = stage.dpr;
  return Promise.all(pairs.map(p => {
    const px = Math.max(8, Math.round(p.w * d)), py = Math.max(8, Math.round(p.h * d)), want = `${px}x${py}@${d}`;
    if (p.want === want) return;
    p.want = want;
    const life = (p.art.life?.(p.look) ?? []).map(s => canvasSVG(p.art, p.look, s));
    return makePiece(canvasSVG(p.art, p.look), featureSVG(p.art), life, px, py, d).then(pc => { if (p.want === want) p.piece = pc; }, () => {});
  }));
}

function newRound(wait: number) {
  const g = ++gen;
  board.clear(); board.items.length = 0; board.targets.length = 0;
  phase = "wait"; ready = waited = false; hint = null; cheerAt = outAt = -1; selI = selT = null;
  pairs = pickPairs();
  items = shuffle(pairs.map((pair, k): Item => ({ key: k, x: 0, y: 0, r: 0, pair, born: 0, landAt: -1 })));
  slots = shuffle(pairs.map((pair, k): Slot => ({ key: k, x: 0, y: 0, r: 0, pair, jx: rand(-1, 1), jy: rand(-1, 1), doneAt: -1 })));
  layout();
  makePieces().then(() => { if (g === gen) ready = true; });
  after(wait, () => { if (g === gen) waited = true; });
}
function appear() {
  phase = "play"; shownAt = clock;
  items.forEach((i, k) => { i.born = clock + .15 + k * .08; });
  board.items.push(...items); board.targets.push(...slots);
  idle = 0; nextHint = HINT;
  if (kb) selI = readingFirst(items);
  sfx.antPeek();
}
function roundDone() {
  phase = "done"; hint = null; selT = null;
  after(.5, () => { sfx.antHome(); G.caughtInLevel++; renderStars(true); cheerAt = clock; });
  if (G.caughtInLevel + 1 < shapeLV().goal) { after(1.7, () => { outAt = clock; }); after(2.1, () => newRound(.1)); return; }
  if (G.level >= SHAPE_LEVELS.length - 1) { after(1.4, () => finish()); return; }
  after(1.6, () => { outAt = clock; });
  after(2, () => { G.level++; G.caughtInLevel = 0; newRound(1.8); levelUp(); });
}

export function shapesStart() {
  groundEl = document.createElement("div"); groundEl.className = "dragground";
  trayEl = makeTray();
  flora.append(groundEl, trayEl);
  clock = 0; later = [];
  board.on();
  newRound(.5);
}
export function shapesClear() {
  trayEl?.remove(); groundEl?.remove(); trayEl = groundEl = null;
  board.off(); board.clear(); board.items.length = 0; board.targets.length = 0;
  gen++; phase = "off"; pairs = []; items = []; slots = []; later = []; hint = null; kb = false; selI = selT = null;
}
export function shapesMeasure() {
  if (phase === "off") return;
  layout(); makePieces();
}
export const shapeMinis = () => pairs.map(p => `<span class="mini">${p.art.svg(p.look)}</span>`).join("");

export function shapesStep(dt: number) {
  clock += dt;
  const due = later.filter(l => l.at <= clock);
  if (due.length) { later = later.filter(l => l.at > clock); due.forEach(l => l.fn()); }
  if (phase === "wait" && ready && waited) appear();
  if (phase !== "play" || !G.running || G.gameOver) return;
  idle += dt;
  if (idle < nextHint) return;
  nextHint += HINT_AGAIN;   // the outline of a picture still to place breathes: the one held or chosen, else any
  const left = board.items.filter(i => !board.placed(i)), held = board.held();
  const i = held ?? (kb && selI && left.includes(selI) ? selI : left[Math.floor(Math.random() * left.length)]);
  if (i) { hint = i.pair; hintAt = clock; }
}

const POP = [[0, 0], [.6, 1.12], [1, 1]], BOUNCE = [[0, 1], [.25, 1.2], [.55, .92], [.8, 1.04], [1, 1]];
const bump = () => hintAt >= 0 && clock - hintAt < HINT_DUR ? Math.sin(Math.PI * ((clock - hintAt) / HINT_DUR * 2 % 1)) : 0;
const fade = () => outAt >= 0 ? clamp(1 - (clock - outAt) / .35, 0, 1) : 1;
function drawItem(x: CanvasRenderingContext2D, i: Item, p: DragPose) {
  const pc = i.pair.piece, age = clock - i.born, a = fade();
  if (!pc || age < 0 || a <= 0) return;
  let k = 1, y = p.y, frame;
  if (!calm.matches) {
    if (age < .45) k = keyframes(POP, age / .45, ease)[0];
    const placed = !!board.placed(i), land = Math.max(i.landAt, placed ? cheerAt : -1);
    if (land >= 0 && clock - land < .6) {
      const u = (clock - land) / .6, n = pc.life.length, m = Math.abs(Math.sin(Math.PI * u * (i.pair.art.beats ?? 1)));
      k *= keyframes(BOUNCE, u, easeInOut)[0];
      frame = pc.life[Math.round((1 - m) * n)];   // past the last frame: the picture itself
    }
    if (hint === i.pair && !placed && board.held() !== i) y -= bump() * i.r * .3;
  }
  drawPiece(x, pc, { x: p.x, y, k: p.k * k, lift: p.lift }, i.pair.w, a, frame);
}
// The outlines, under every picture; a filled one fades to half
export function drawShapes(x: CanvasRenderingContext2D) {
  const a0 = clamp((clock - shownAt) / .4, 0, 1) * fade();
  for (const t of board.targets) {
    const pc = t.pair.piece;
    if (!pc || a0 <= 0) continue;
    let k = 1, a = a0;
    if (t.doneAt >= 0) a *= 1 - .5 * clamp((clock - t.doneAt) / .4, 0, 1);
    if (!calm.matches) {
      if (hint === t.pair && t.doneAt < 0) k = 1 + .14 * bump();
    }
    drawOutline(x, pc, t.x, t.y, t.pair.w, a, k);
    if (calm.matches && hint === t.pair && t.doneAt < 0 && bump() > .5) drawOutline(x, pc, t.x, t.y, t.pair.w, a, 1);
  }
  if (!kb || phase !== "play") return;
  const held = board.held(), on = held ? selT : selI;
  if (on) drawRing(x, on.x, on.y, on.r * 1.1 + 8);
}

// Keyboard: the arrows choose a picture in the tray, Space or Enter picks it up; then the arrows carry it over an
// outline and Space or Enter puts it there (with none chosen it goes back)
export function shapesKey(e: KeyboardEvent, dir: readonly number[] | undefined, act: boolean) {
  if (!dir && !act) return;
  e.preventDefault();
  if ((act && e.repeat) || phase !== "play") return;
  kb = true; idle = 0; nextHint = HINT;
  const held = board.held();
  if (held) {
    const open = board.targets.filter(t => !board.items.some(i => board.placed(i) === t));
    if (dir) {
      selT = toward(selT ?? board.pose(held), open, dir[0], dir[1]) ?? selT;
      if (selT) board.move(selT.x, selT.y);
    } else if (selT) { const t = selT; selT = null; board.drop(t); }
    else board.cancel();
    return;
  }
  const left = board.items.filter(i => !board.placed(i));
  if (!left.length) return;
  if (!selI || !left.includes(selI)) selI = readingFirst(left);
  else if (dir) selI = toward(selI, left, dir[0], dir[1]) ?? selI;
  else { picking = true; if (board.pick(selI)) selT = null; picking = false; }
}

// For the development tools (window.__fc.shapes)
export const shapesInfo = () => ({
  level: G.level, round: G.caughtInLevel, phase, kb, idle, hint: hint ? pairs.indexOf(hint) : -1,
  held: board.held()?.key ?? null, selI: selI?.key ?? null, selT: selT?.key ?? null,
  tray: trayBox(trayEl),
  cell: trayEl?.firstElementChild ? parseFloat((trayEl.firstElementChild as HTMLElement).style.width) : 0,
  items: board.items.map(i => ({ key: i.key, kind: i.pair.art.id, look: i.pair.look, sc: i.pair.sc, x: i.x, y: i.y, r: i.r, w: i.pair.w, h: i.pair.h, placed: board.placed(i)?.key ?? null, pose: board.pose(i) })),
  targets: board.targets.map(t => ({ key: t.key, kind: t.pair.art.id, x: t.x, y: t.y, r: t.r })),
});
