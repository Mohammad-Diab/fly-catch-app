import { flora, stage } from "../game/dom";
import { type DragItem, type DragPose, type DragTarget, dragBoard } from "../game/drag";
import { finish } from "../game/flow";
import { burst, levelUp, renderStars } from "../game/hud";
import { sfx } from "../game/sound";
import { G } from "../game/state";
import { type Tray, makeTray, placeTray, readingFirst, toward, trayAt, trayBox, traySide } from "../game/tray";
import { clamp, shuffle } from "../game/utils";
import { ease, easeInOut, keyframes } from "../render/ease";
import { calm } from "../render/motion";
import { drawRing } from "../shapes/draw";
import { PUZZLE_ICO, SCENES, SH, SW, type Scene, actorBox, boxOf, pieceSVG } from "./art";
import { drawBox, drawPiece } from "./draw";
import { type Board, type Cut, cutFor, makeBoard, pieceGeo } from "./look";

// Each level is three rounds, one picture each; its star comes once every piece is in its place.
// cols × rows: how the picture is cut; tabs: real jigsaw knobs. board: the board's width, a share of the play area's short
// side (down to BOARD_MIN of that when the tray needs the room); tray: the pieces' size in the tray, the same way (never
// more than their size on the board)
export interface PuzzleLevel { goal: number; cols: number; rows: number; tabs: boolean; board: number; tray: number }
export const PUZZLE_LEVELS: PuzzleLevel[] = [
  { goal: 3, cols: 2, rows: 1, tabs: false, board: .9, tray: .44 },
  { goal: 3, cols: 3, rows: 1, tabs: false, board: .9, tray: .42 },
  { goal: 3, cols: 2, rows: 2, tabs: false, board: .9, tray: .32 },
  { goal: 3, cols: 3, rows: 2, tabs: false, board: .9, tray: .28 },
  { goal: 3, cols: 3, rows: 2, tabs: true, board: .9, tray: .33 },
];
const BOARD_MIN = .78;
export const puzzleLV = () => PUZZLE_LEVELS[G.level];

// ================= Build the picture =================
// A picture cut into pieces: they wait in the wooden tray, and the child carries each onto the faint picture on the board
// (the drag system in src/game/drag.ts). A Play mode: a wrong place just sends the piece home, never a mistake.
// Pieces wait smaller in the tray and grow to their size when lifted
const HINT = 10, HINT_AGAIN = 4, HINT_DUR = 1.6, LINES = .45, ALIVE = 1.5;
interface Item extends DragItem { k: number; born: number }
interface Slot extends DragTarget { k: number }
interface Geo { w: number; h: number; ax: number; ay: number }   // a piece's size and its centre on the board
interface Fit { Z: number; t: Tray; B: number; lines: number }

let scene: Scene | null = null, cut: Cut | null = null, items: Item[] = [], slots: Slot[] = [], geo: Geo[] = [];
let rect = { x: 0, y: 0, w: 0, h: 0 }, ts = 1, pics: Board | null = null, want = "";
let trayEl: HTMLDivElement | null = null, groundEl: HTMLDivElement | null = null, frameEl: HTMLDivElement | null = null;
let clock = 0, later: { at: number; fn: () => void }[] = [], gen = 0, waited = false;
let phase: "off" | "wait" | "play" | "done" = "off", shownAt = 0, doneAt = -1, outAt = -1;
let idle = 0, nextHint = HINT, hint: Item | null = null, hintAt = -1;
let kb = false, picking = false, selI: Item | null = null, selT: Slot | null = null;
const used = new Map<string, number>(), played = new Set<string>();   // played: in this game, never again while others are left
let lastScene = "";
const after = (sec: number, fn: () => void) => later.push({ at: clock + sec, fn });   // game time, so it waits while paused

const board = dragBoard<Item, Slot>({
  draw: drawItem,
  grab() {
    if (!picking) kb = false;
    idle = 0; nextHint = HINT;
  },
  place(i, t) {
    idle = 0; nextHint = HINT;
    if (hint === i) hint = null;
    burst(t.x, t.y, clamp(t.r * .45, 26, 60));
    const left = board.items.filter(o => !board.placed(o));
    if (selI === i) selI = kb ? readingFirst(left) : null;
    if (!left.length) roundDone();
  },
  miss() { idle = 0; nextHint = HINT; },
});

export function initPuzzle() {
  document.querySelectorAll('[data-ico="puzzle"]').forEach(e => { e.innerHTML = PUZZLE_ICO; });
}

// Not yet in this game, then used least, never the one just built
function pickScene(): Scene {
  const L = puzzleLV(), all = SCENES.filter(s => s.cut === `${L.cols}x${L.rows}` && s.id !== lastScene), fresh = all.filter(s => !played.has(s.id)), pool = fresh.length ? fresh : all;
  const s = pool.map(s => ({ s, due: (used.get(s.id) ?? 0) + Math.random() * .9 })).sort((a, b) => a.due - b.due)[0].s;
  used.set(s.id, (used.get(s.id) ?? 0) + 1); played.add(s.id); lastScene = s.id;
  return s;
}

const frameW = (B: number) => clamp(B * .028, 6, 16);
// The tray in as few lines as keep the pieces about as big (a side tray takes up to three), and the board in the rest
function layout() {
  if (!cut || !items.length) return;
  const L = puzzleLV(), n = items.length, side = traySide(), B0 = G.MIN * L.board, Z0 = G.MIN * L.tray, F = frameW(B0), fits: Fit[] = [];
  const boardIn = (t: Tray) => Math.min(B0, t.room.w - 2 * F, (t.room.h - 2 * F) * SW / SH);
  for (const lines of n > 4 && side ? [1, 2, 3] : n > 2 ? [1, 2] : [1]) {
    for (let Z = Z0; Z >= Z0 * .4; Z *= .96) {
      const t = trayAt(n, Z * 1.24, lines, side), B = t ? boardIn(t) : 0;
      if (t && B >= B0 * BOARD_MIN) { fits.push({ Z, t, B, lines }); break; }
    }
  }
  if (!fits.length) {   // a cramped screen: the smallest tray, and the board in what is left
    const lines = n > 2 ? 2 : 1;
    for (let Z = Z0; Z >= Z0 * .25 && !fits.length; Z *= .94) { const t = trayAt(n, Z * 1.24, lines, side); if (t && boardIn(t) > 0) fits.push({ Z, t, B: boardIn(t), lines }); }
  }
  const top = Math.max(...fits.map(f => f.Z)), fit = fits.find(f => f.Z >= top * .92);
  if (!fit) return;
  const d = stage.dpr, BW = Math.round(fit.B * d), BH = Math.round(BW * SH / SW);
  geo = cut.outs.map((_, k) => { const g = pieceGeo(cut!, k, BW, BH); return { w: (g.X1 - g.X0) / d, h: (g.Y1 - g.Y0) / d, ax: (g.X0 + g.X1) / 2 / d, ay: (g.Y0 + g.Y1) / 2 / d }; });
  const pm = Math.max(...geo.map(g => Math.max(g.w, g.h)));
  let { Z, t } = fit;
  if (Z > pm) { Z = pm; t = trayAt(n, Z * 1.24, fit.lines, side) ?? t; }
  ts = Z / pm;
  const w = BW / d, h = BH / d;
  rect = { x: Math.round((t.room.x + (t.room.w - w) / 2) * d) / d, y: Math.round((t.room.y + (t.room.h - h) / 2) * d) / d, w, h };
  items.forEach((i, k) => { Object.assign(i, t.cells[k]); const g = geo[i.k]; i.r = Math.max(g.w, g.h) * ts / 2; });
  slots.forEach(s => { const g = geo[s.k]; s.x = rect.x + g.ax; s.y = rect.y + g.ay; s.r = Math.max(w / cut!.cols, h / cut!.rows) / 2; });
  if (groundEl) groundEl.style.top = G.TOP_PAD * .55 + "px";
  if (frameEl) {
    const f = frameW(w), s = frameEl.style;
    s.left = rect.x - f + "px"; s.top = rect.y - f + "px"; s.width = w + "px"; s.height = h + "px"; s.borderWidth = f + "px"; s.borderRadius = f * 1.6 + "px";
  }
  if (trayEl) placeTray(trayEl, t);
}
// The round's pictures at the board's size, made again after a resize; the old ones are drawn scaled meanwhile
function makePics() {
  if (!scene || !cut) return;
  const d = stage.dpr, BW = Math.round(rect.w * d), BH = Math.round(rect.h * d), w = `${BW}x${BH}@${d}`, g = gen;
  if (w === want || BW < 8) return;
  want = w;
  makeBoard(scene, cut, BW, BH, d).then(b => { if (want === w && g === gen) pics = b; }, () => {});
}

function newRound(wait: number) {
  const g = ++gen, L = puzzleLV(), n = L.cols * L.rows;
  board.clear(); board.items.length = 0; board.targets.length = 0;
  phase = "wait"; waited = false; hint = null; doneAt = outAt = -1; selI = selT = null;
  scene = pickScene(); cut = cutFor(L.cols, L.rows, L.tabs); pics = null; want = "";
  items = shuffle(Array.from({ length: n }, (_, k): Item => ({ key: k, k, x: 0, y: 0, r: 0, born: 0 })));
  slots = Array.from({ length: n }, (_, k): Slot => ({ key: k, k, x: 0, y: 0, r: 0 }));
  layout(); makePics();
  after(wait, () => { if (g === gen) waited = true; });
}
function appear() {
  phase = "play"; shownAt = clock;
  items.forEach((i, k) => { i.born = clock + .15 + k * .07; });
  board.items.push(...items); board.targets.push(...slots);
  idle = 0; nextHint = HINT;
  if (kb) selI = readingFirst(items);
  sfx.antPeek();
}
// The lines between the pieces fade, the picture comes alive for a moment, then the star
function roundDone() {
  phase = "done"; doneAt = clock; hint = null; selT = null;
  const star = LINES + ALIVE;
  after(LINES, () => sfx.bfDone());
  after(star, () => { sfx.antHome(); G.caughtInLevel++; renderStars(true); });
  if (G.caughtInLevel + 1 < puzzleLV().goal) { after(star + .7, () => { outAt = clock; }); after(star + 1.1, () => newRound(.1)); return; }
  if (G.level >= PUZZLE_LEVELS.length - 1) { after(star + .6, () => finish()); return; }
  after(star + .6, () => { outAt = clock; });
  after(star + 1, () => { G.level++; G.caughtInLevel = 0; newRound(1.8); levelUp(); });
}

export function puzzleStart() {
  groundEl = document.createElement("div"); groundEl.className = "dragground";
  frameEl = document.createElement("div"); frameEl.className = "puzframe";
  trayEl = makeTray();
  flora.append(groundEl, frameEl, trayEl);
  clock = 0; later = []; played.clear();
  board.on();
  newRound(.5);
}
export function puzzleClear() {
  trayEl?.remove(); groundEl?.remove(); frameEl?.remove(); trayEl = groundEl = frameEl = null;
  board.off(); board.clear(); board.items.length = 0; board.targets.length = 0;
  gen++; phase = "off"; scene = cut = pics = null; want = ""; items = []; slots = []; geo = []; later = []; hint = null; kb = false; selI = selT = null;
}
export function puzzleMeasure() {
  if (phase === "off") return;
  layout(); makePics();
}
export const puzzleMinis = () => Array.from({ length: puzzleLV().cols * puzzleLV().rows }, (_, i) => `<span class="mini">${pieceSVG("b" + i)}</span>`).join("");

export function puzzleStep(dt: number) {
  clock += dt;
  const due = later.filter(l => l.at <= clock);
  if (due.length) { later = later.filter(l => l.at > clock); due.forEach(l => l.fn()); }
  if (phase === "wait" && pics && waited) appear();
  if (phase !== "play" || !G.running || G.gameOver) return;
  idle += dt;
  if (idle < nextHint) return;
  nextHint += HINT_AGAIN;   // the place of a piece still to put breathes, and the piece hops: the one held or chosen, else any
  const left = board.items.filter(i => !board.placed(i)), held = board.held();
  const i = held ?? (kb && selI && left.includes(selI) ? selI : left[Math.floor(Math.random() * left.length)]);
  if (i) { hint = i; hintAt = clock; }
}

const POP = [[0, 0], [.6, 1.12], [1, 1]];
const bump = () => hintAt >= 0 && clock - hintAt < HINT_DUR ? Math.sin(Math.PI * ((clock - hintAt) / HINT_DUR * 2 % 1)) : 0;
const fade = () => outAt >= 0 ? clamp(1 - (clock - outAt) / .35, 0, 1) : 1;
const linesGone = () => phase === "done" ? clamp((clock - doneAt) / LINES, 0, 1) : 0;
function drawItem(x: CanvasRenderingContext2D, i: Item, p: DragPose) {
  const pc = pics?.pieces[i.k], g = geo[i.k], age = clock - i.born, a = fade() * (1 - linesGone());
  if (!pc || !g || age < 0 || a <= 0) return;
  const home = !board.bound(i), sc = home ? ts + (1 - ts) * p.lift : 1;
  let k = 1, y = p.y;
  if (!calm.matches) {
    if (age < .45) k = keyframes(POP, age / .45, ease)[0];
    if (hint === i && home && board.held() !== i) y -= bump() * i.r * .3;
  }
  drawPiece(x, pc.pic, { x: p.x, y, k: p.k * k, lift: p.lift }, g.w * sc, a);
}

// The faint picture under the pieces; once it is whole, the picture itself, coming alive
export function drawPuzzle(x: CanvasRenderingContext2D) {
  if (!pics || (phase !== "play" && phase !== "done")) return;
  const a = clamp((clock - shownAt) / .4, 0, 1) * fade(), { x: bx, y: by, w, h } = rect;
  if (a <= 0) return;
  x.globalAlpha = a;
  if (phase === "done") drawAlive(x, pics);
  else x.drawImage(pics.guide, bx, by, w, h);
  x.globalAlpha = 1;
  if (hint && phase === "play" && !board.bound(hint)) {
    const g = geo[hint.k], b = bump(), ga = calm.matches ? (b > .5 ? .8 : 0) : b * .9;
    if (ga > 0) { x.globalAlpha = ga * a; x.drawImage(pics.pieces[hint.k].glow, bx + g.ax - g.w / 2, by + g.ay - g.h / 2, g.w, g.h); x.globalAlpha = 1; }
  }
}
// The keyboard's choice, over the pieces
export function drawPuzzleTop(x: CanvasRenderingContext2D) {
  if (!kb || phase !== "play" || !cut) return;
  const { x: bx, y: by, w, h } = rect;
  if (board.held()) {
    if (selT) { const cw = w / cut.cols, ch = h / cut.rows; drawBox(x, bx + (selT.k % cut.cols) * cw, by + Math.floor(selT.k / cut.cols) * ch, cw, ch); }
  } else if (selI) { const p = board.pose(selI); drawRing(x, p.x, p.y, selI.r * 1.1 + 8); }
}
const BUZZ = [1, 2, 3, 2];
function drawAlive(x: CanvasRenderingContext2D, b: Board) {
  const { x: bx, y: by, w, h } = rect, k = w / SW, u = calm.matches ? 0 : clamp((clock - doneAt - LINES) / ALIVE, 0, 1), on = u > 0 && u < 1;
  x.drawImage(b.bg, bx, by, w, h);
  x.save();
  x.beginPath(); x.rect(bx, by, w, h); x.clip();
  for (const act of b.actors) {
    const p = act.p, box = actorBox(p), art = boxOf(p), W = box.w * k, H = box.h * k;
    let X = bx + (box.x + box.w / 2) * k, Y = by + (box.y + box.h / 2) * k, f = 0, rot = 0, sy = 1;
    const foot = by + (art.y + art.h * .92) * k, calmDown = 1 - u;
    switch (act.life) {
      case "flap": f = Math.round(Math.abs(Math.sin(Math.PI * u * 4)) * (act.frames.length - 1)); Y -= Math.sin(Math.PI * u) * art.h * k * .08; break;
      case "buzz": if (on) f = BUZZ[Math.floor(clock * 32) % 4]; Y -= Math.sin(Math.PI * 2 * u * 2) * art.h * k * .06; X += Math.sin(Math.PI * 2 * u) * art.w * k * .04; break;
      case "walk": if (on) f = 1 + Math.floor(u * 8) % 2; X += (p.flip ? -1 : 1) * art.w * k * .12 * easeInOut(u); break;
      case "wiggle": rot = .22 * Math.sin(Math.PI * 2 * u * 2) * calmDown; break;
      case "bounce": sy = 1 + .1 * Math.sin(Math.PI * 2 * u * 2) * calmDown; break;
      case "sway": rot = .08 * Math.sin(Math.PI * 2 * u * 1.5) * calmDown; break;
    }
    const px = X, py = act.life === "wiggle" ? Y : foot;
    x.save();
    x.translate(px, py); x.rotate(rot); x.scale(2 - sy, sy);
    x.drawImage(act.frames[f] ?? act.frames[0], X - px - W / 2, Y - py - H / 2, W, H);
    x.restore();
  }
  x.restore();
}

// Keyboard: the arrows choose a piece in the tray, Space or Enter picks it up; then the arrows carry it over a place on
// the board and Space or Enter puts it there (with none chosen it goes back)
export function puzzleKey(e: KeyboardEvent, dir: readonly number[] | undefined, act: boolean) {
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

// For the development tools (window.__fc.puzzle)
export const puzzleInfo = () => ({
  level: G.level, round: G.caughtInLevel, phase, kb, idle, clock, hintAt, hint: hint?.key ?? -1, scene: scene?.id ?? null, ts, board: rect,
  held: board.held()?.key ?? null, selI: selI?.key ?? null, selT: selT?.key ?? null, ready: !!pics,
  tray: trayBox(trayEl), cell: trayEl?.firstElementChild ? parseFloat((trayEl.firstElementChild as HTMLElement).style.width) : 0,
  items: board.items.map(i => ({ key: i.key, x: i.x, y: i.y, r: i.r, w: geo[i.k].w * ts, h: geo[i.k].h * ts, placed: board.placed(i)?.key ?? null, pose: board.pose(i) })),
  targets: board.targets.map(t => ({ key: t.key, x: t.x, y: t.y, r: t.r, w: geo[t.k].w, h: geo[t.k].h })),
});
