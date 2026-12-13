import { flora, stage } from "../game/dom";
import { type DragItem, type DragPose, type DragTarget, dragBoard } from "../game/drag";
import { finish } from "../game/flow";
import { beeAlert, burst, levelUp, renderStars } from "../game/hud";
import { miss } from "../game/miss";
import { sfx } from "../game/sound";
import { G } from "../game/state";
import { type Box, looseAt, looseSize, looseTilt, makeTray, placeTray, readingFirst, strip, toward, trayBox, traySide } from "../game/tray";
import { clamp, shuffle } from "../game/utils";
import { ease, easeInOut, keyframes } from "../render/ease";
import { calm } from "../render/motion";
import { drawRing } from "../shapes/draw";
import { type Cut, PUZZLE_ICO, ROUND, SH, SW, type Scene, actorBox, boxOf, cutFor, pieceSVG } from "./art";
import { drawBox, drawPiece } from "./draw";
import { type Board, makeBoard, night, pieceGeo } from "./look";
import { SCENES } from "./scenes";

// Each level is three rounds, one picture each; its star comes once every piece is in its place.
// rows: how the picture is cut, the number of pieces in each row from the top (rows of equal height, pieces in a row of
// equal width), every piece with jigsaw knobs; guide: how strongly the picture shows on the board under the pieces (0 only
// the lines of the cut); wrong: a piece dropped on another piece's empty place is a mistake.
// Any picture can be cut any way; the pieces in the tray are one size in every level, the size
// that fits the level with the most pieces
export interface PuzzleLevel { goal: number; rows: number[]; guide: number; wrong: boolean }
export const PUZZLE_LEVELS: PuzzleLevel[] = [
  { goal: 3, rows: [2], guide: .32, wrong: true },
  { goal: 3, rows: [3], guide: .32, wrong: true },
  { goal: 3, rows: [2, 2], guide: .32, wrong: true },
  { goal: 3, rows: [2, 3], guide: .32, wrong: true },
  { goal: 3, rows: [3, 3], guide: .26, wrong: true },
];
const count = (L: PuzzleLevel) => L.rows.reduce((a, b) => a + b, 0);
export const puzzleLV = () => PUZZLE_LEVELS[G.level];

// ================= Build the picture =================
// A picture cut into pieces: they wait in the wooden tray, and the child carries each onto the faint picture on the board
// (the drag system in src/game/drag.ts). A Think mode: where the level sets wrong, a piece dropped on another piece's
// empty place is the usual mistake (badge and "nuh-uh") and goes home; anywhere else (a filled place too) it just goes home.
// Pieces wait smaller in the tray, grow partway when lifted and to their full size as they snap into place
const HINT = 10, HINT_AGAIN = 4, HINT_DUR = 1.6, LINES = .45, ALIVE = 1.5, NEAR_T = .12;
interface Item extends DragItem { k: number; born: number; jx: number; jy: number; tilt: number }   // jx, jy, tilt: its own small nudge and turn in the tray
interface Slot extends DragTarget { k: number; near: number }   // near: how lit it is under the piece held over it
// A piece on the board: its size with the knobs, where its middle (without them) is, and how far its picture's centre is from that
interface Geo { w: number; h: number; cx: number; cy: number; ox: number; oy: number }

let scene: Scene | null = null, mirror = false, trayC = 0, cut: Cut | null = null, items: Item[] = [], slots: Slot[] = [], geo: Geo[] = [];
let rect = { x: 0, y: 0, w: 0, h: 0 }, ts = 1, hs = 1, pics: Board | null = null, want = "";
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
  miss(_i, t) {
    idle = 0; nextHint = HINT;
    if (!t || !puzzleLV().wrong || board.items.some(o => board.bound(o) === t)) return false;
    beeAlert(t.x, t.y - t.r * .5, "puzzleNo");
    miss.sayNow();
    return true;
  },
});

export function initPuzzle() {
  document.querySelectorAll('[data-ico="puzzle"]').forEach(e => { e.innerHTML = PUZZLE_ICO; });
}

// Not yet in this game, then used least, never the one just built
function pickScene(): Scene {
  const all = SCENES.filter(s => s.id !== lastScene), fresh = all.filter(s => !played.has(s.id)), pool = fresh.length ? fresh : all;
  const s = pool.map(s => ({ s, due: (used.get(s.id) ?? 0) + Math.random() * .9 })).sort((a, b) => a.due - b.due)[0].s;
  used.set(s.id, (used.get(s.id) ?? 0) + 1); played.add(s.id); lastScene = s.id;
  return s;
}

const frameW = (B: number) => clamp(B * .028, 6, 16);
// The tray (src/game/tray.ts) holds the pieces at one size in every level: the biggest that lets the level with the most
// pieces still leave the board room (it may shrink to BOARD_MIN of the play area's short side)
const BOARD_MIN = .78, BOARD_MAX = 1.3;
// A piece held up is HELD of its own size in its place, so the child can match it with its place: never smaller than in
// the tray, never bigger than in its place; it grows the rest of the way as it snaps in
const HELD = .75;
const boardIn = (room: Box, B0: number, F: number) => Math.min(B0, room.w - 2 * F, (room.h - 2 * F) * SW / SH);
function traySize(side: boolean) {
  const N = Math.max(...PUZZLE_LEVELS.map(count)), F = frameW(G.MIN);
  return looseSize(N, side, room => boardIn(room, G.MIN, F) >= G.MIN * BOARD_MIN);
}
function layout() {
  if (!cut || !items.length) return;
  const n = items.length, side = traySide(), { Z, lane } = traySize(side), t = strip(n, Z, side, lane), F = frameW(G.MIN);
  const d = stage.dpr, BW = Math.max(8, Math.round(boardIn(t.room, G.MIN * BOARD_MAX, F) * d)), BH = Math.round(BW * SH / SW);
  geo = cut.parts.map((_, k) => {
    const g = pieceGeo(cut!, k, BW, BH), w = (g.X1 - g.X0) / d, h = (g.Y1 - g.Y0) / d, cx = g.CX / d, cy = g.CY / d;
    return { w, h, cx, cy, ox: (g.X0 + g.X1) / 2 / d - cx, oy: (g.Y0 + g.Y1) / 2 / d - cy };
  });
  const pm = Math.max(...geo.map(g => Math.max(g.w, g.h)));
  ts = Math.min(1, Z / pm); trayC = Z;
  hs = clamp(HELD, ts, 1);
  const w = BW / d, h = BH / d;
  rect = { x: Math.round((t.room.x + (t.room.w - w) / 2) * d) / d, y: Math.round((t.room.y + (t.room.h - h) / 2) * d) / d, w, h };
  items.forEach((i, k) => {
    const g = geo[i.k], c = looseAt(t, Z, lane, side, n, k, i.jx, i.jy);
    i.x = c.x - g.ox * ts; i.y = c.y - g.oy * ts; i.r = Math.max(g.w, g.h) * ts / 2;
  });
  slots.forEach(s => { const g = geo[s.k], q = cut!.parts[s.k]; s.x = rect.x + g.cx; s.y = rect.y + g.cy; s.r = Math.max(q.w, q.h) * w / SW / 2; });
  if (groundEl) groundEl.style.top = G.TOP_PAD * .55 + "px";
  if (frameEl) {
    const f = frameW(w), s = frameEl.style, r = ROUND * w / SW;
    s.left = rect.x - f + "px"; s.top = rect.y - f + "px"; s.width = w + 2 * f + "px"; s.height = h + 2 * f + "px";
    s.setProperty("--f", f + "px"); s.setProperty("--r", r + "px");
  }
  if (trayEl) placeTray(trayEl, t, Z);
}
// The round's pictures at the board's size, made again after a resize; the old ones are drawn scaled meanwhile
function makePics() {
  if (!scene || !cut) return;
  const d = stage.dpr, BW = Math.round(rect.w * d), BH = Math.round(rect.h * d), dark = night(), w = `${BW}x${BH}@${d}${dark ? "n" : "d"}`, g = gen;
  if (w === want || BW < 8) return;
  want = w;
  makeBoard(scene, mirror, cut, BW, BH, d, puzzleLV().guide, dark).then(b => { if (want === w && g === gen) pics = b; }, () => {});
}

function newRound(wait: number) {
  const g = ++gen, L = puzzleLV(), n = count(L);
  board.clear(); board.items.length = 0; board.targets.length = 0;
  phase = "wait"; waited = false; hint = null; doneAt = outAt = -1; selI = selT = null;
  scene = pickScene(); mirror = Math.random() < .5; cut = cutFor(L.rows); pics = null; want = "";
  items = shuffle(Array.from({ length: n }, (_, k): Item => ({ key: k, k, x: 0, y: 0, r: 0, born: 0, jx: Math.random() * 2 - 1, jy: Math.random() * 2 - 1, tilt: looseTilt() })));
  slots = Array.from({ length: n }, (_, k): Slot => ({ key: k, k, x: 0, y: 0, r: 0, near: 0 }));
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
  gen++; phase = "off"; scene = cut = pics = null; trayC = 0; want = ""; items = []; slots = []; geo = []; later = []; hint = null; kb = false; selI = selT = null;
}
export function puzzleMeasure() {
  if (phase === "off") return;
  layout(); makePics();
}
export const puzzleMinis = () => Array.from({ length: count(puzzleLV()) }, (_, i) => `<span class="mini">${pieceSVG("b" + i)}</span>`).join("");

export function puzzleStep(dt: number) {
  clock += dt;
  const due = later.filter(l => l.at <= clock);
  if (due.length) { later = later.filter(l => l.at > clock); due.forEach(l => l.fn()); }
  if (phase !== "off" && want && want.endsWith("n") !== night()) makePics();   // day or night changed: the pictures dim or brighten
  if (phase === "wait" && pics && waited) appear();
  const over = board.held() ? board.over() : null;   // the place the held piece would drop on lights up softly, right or wrong
  for (const t of slots) t.near = clamp(t.near + (t === over ? dt : -dt) / NEAR_T, 0, 1);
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
  const home = !board.bound(i), sc = home ? ts + (hs - ts) * p.lift : 1 - (1 - hs) * p.lift;
  let k = 1, y = p.y;
  if (!calm.matches) {
    if (age < .45) k = keyframes(POP, age / .45, ease)[0];
    if (hint === i && home && board.held() !== i) y -= bump() * i.r * .3;
  }
  const z = sc * p.k * k, turn = home ? i.tilt * (1 - p.lift) : 0;   // turned in the tray, straight once lifted
  if (turn) { x.save(); x.translate(p.x, y); x.rotate(turn); x.translate(-p.x, -y); }
  drawPiece(x, pc.pic, { x: p.x + g.ox * z, y: y + g.oy * z, k: p.k * k, lift: p.lift }, g.w * sc, a);
  if (turn) x.restore();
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
  for (const t of slots) if (t.near > 0 && phase === "play") {
    const g = geo[t.k]; x.globalAlpha = t.near * a;
    x.drawImage(pics.pieces[t.k].near, bx + g.cx + g.ox - g.w / 2, by + g.cy + g.oy - g.h / 2, g.w, g.h);
    x.globalAlpha = 1;
  }
  if (hint && phase === "play" && !board.bound(hint)) {
    const g = geo[hint.k], b = bump(), ga = calm.matches ? (b > .5 ? .8 : 0) : b * .9;
    if (ga > 0) { x.globalAlpha = ga * a; x.drawImage(pics.pieces[hint.k].glow, bx + g.cx + g.ox - g.w / 2, by + g.cy + g.oy - g.h / 2, g.w, g.h); x.globalAlpha = 1; }
  }
}
// The keyboard's choice, over the pieces
export function drawPuzzleTop(x: CanvasRenderingContext2D) {
  if (!kb || phase !== "play" || !cut) return;
  const { x: bx, y: by, w } = rect;
  if (board.held()) {
    if (selT) { const q = cut.parts[selT.k], k = w / SW; drawBox(x, bx + q.x * k, by + q.y * k, q.w * k, q.h * k); }
  } else if (selI) { const p = board.pose(selI); drawRing(x, p.x, p.y, selI.r * 1.1 + 8); }
}
const BUZZ = [1, 2, 3, 2];
function drawAlive(x: CanvasRenderingContext2D, b: Board) {
  const { x: bx, y: by, w, h } = rect, k = w / SW, u = calm.matches ? 0 : clamp((clock - doneAt - LINES) / ALIVE, 0, 1), on = u > 0 && u < 1;
  x.drawImage(b.bg, bx, by, w, h);
  x.save();
  x.beginPath(); x.roundRect(bx, by, w, h, ROUND * k); x.clip();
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
  level: G.level, round: G.caughtInLevel, phase, kb, idle, clock, hintAt, hint: hint?.key ?? -1, scene: scene?.id ?? null, ts, hs, board: rect,
  held: board.held()?.key ?? null, selI: selI?.key ?? null, selT: selT?.key ?? null, ready: !!pics,
  tray: trayBox(trayEl), cell: trayC, mirror,
  items: board.items.map(i => ({ key: i.key, x: i.x, y: i.y, r: i.r, w: geo[i.k].w * ts, h: geo[i.k].h * ts, bx: i.x + geo[i.k].ox * ts, by: i.y + geo[i.k].oy * ts, placed: board.placed(i)?.key ?? null, pose: board.pose(i) })),
  targets: board.targets.map(t => ({ key: t.key, x: t.x, y: t.y, r: t.r, w: geo[t.k].w, h: geo[t.k].h })),
});
