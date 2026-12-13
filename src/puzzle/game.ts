import { flora, stage } from "../game/dom";
import { type DragItem, type DragPose, type DragTarget, dragBoard } from "../game/drag";
import { finish } from "../game/flow";
import { burst, levelUp, renderStars } from "../game/hud";
import { sfx } from "../game/sound";
import { G } from "../game/state";
import { type Box, makeTray, placeTray, readingFirst, rtl, toward, trayBox, traySide } from "../game/tray";
import { clamp, shuffle } from "../game/utils";
import { ease, easeInOut, keyframes } from "../render/ease";
import { calm } from "../render/motion";
import { drawRing } from "../shapes/draw";
import { type Cut, PUZZLE_ICO, ROUND, SH, SW, type Scene, actorBox, boxOf, cutFor, pieceSVG } from "./art";
import { drawBox, drawPiece } from "./draw";
import { type Board, makeBoard, pieceGeo } from "./look";
import { SCENES } from "./scenes";

// Each level is three rounds, one picture each; its star comes once every piece is in its place.
// rows: how the picture is cut, the number of pieces in each row from the top (rows of equal height, pieces in a row of
// equal width), every piece with jigsaw knobs; guide: how strongly the picture shows on the board under the pieces (0 only
// the lines of the cut). Any picture can be cut any way; the pieces in the tray are one size in every level, the size
// that fits the level with the most pieces
export interface PuzzleLevel { goal: number; rows: number[]; guide: number }
export const PUZZLE_LEVELS: PuzzleLevel[] = [
  { goal: 3, rows: [2], guide: .32 },
  { goal: 3, rows: [3], guide: .32 },
  { goal: 3, rows: [2, 2], guide: .32 },
  { goal: 3, rows: [2, 3], guide: .32 },
  { goal: 3, rows: [3, 3], guide: .26 },
];
const count = (L: PuzzleLevel) => L.rows.reduce((a, b) => a + b, 0);
export const puzzleLV = () => PUZZLE_LEVELS[G.level];

// ================= Build the picture =================
// A picture cut into pieces: they wait in the wooden tray, and the child carries each onto the faint picture on the board
// (the drag system in src/game/drag.ts). A Play mode: a wrong place just sends the piece home, never a mistake.
// Pieces wait smaller in the tray, grow partway when lifted and to their full size as they snap into place
const HINT = 10, HINT_AGAIN = 4, HINT_DUR = 1.6, LINES = .45, ALIVE = 1.5;
interface Item extends DragItem { k: number; born: number; jx: number; jy: number; tilt: number }   // jx, jy, tilt: its own small nudge and turn in the tray
interface Slot extends DragTarget { k: number }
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
  miss() { idle = 0; nextHint = HINT; },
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
// The tray: a strip along the side where reading starts on a wide screen, along the bottom on an upright one. The pieces
// lie loosely along it, each a little turned, every other one to the other side; when many, they overlap a little, each a
// share p of a piece further on than the one before and under it, so each shows most of itself and the last lies on top.
// A lane is LANE.k times as thick as a piece; where one lane would leave the pieces small (a phone), a wider strip lets
// them zigzag in two loose rows. Z: a piece's size, the same in every level, the biggest that lets the level with the
// most pieces still leave the board room (it may shrink to BOARD_MIN of the play area's short side)
interface Lane { k: number; p: number; j: number }   // thickness, step along, how far apart the two sides are kept (0 to 1)
const ONE: Lane = { k: 1.6, p: .55, j: .55 }, ZIGZAG: Lane = { k: 2.1, p: .38, j: .8 }, SMALL = 120;
const PAD = .08, TRAY_MAX = .4, BOARD_MIN = .78, BOARD_MAX = 1.3;
// A piece held up is about HELD of the board's width across, whatever the level: never smaller than in the tray, never
// bigger than in its place, so a big piece doesn't hide the picture; it grows the rest of the way as it snaps in
const HELD = .34;
interface Strip { tray: Box; room: Box; p: number }
const boardIn = (room: Box, B0: number, F: number) => Math.min(B0, room.w - 2 * F, (room.h - 2 * F) * SW / SH);
const margin = () => clamp(G.MIN * .03, 8, 18);
function strip(n: number, Z: number, side: boolean, lane: Lane): Strip {
  const M = margin(), top = G.TOP_PAD + 4, T = Z * lane.k, L = side ? G.H - top - M : G.W - 2 * M;
  const p = n > 1 ? Math.min(Z * 1.06, (L - Z * (1 + 2 * PAD)) / (n - 1)) : 0, len = Z * (1 + 2 * PAD) + (n - 1) * p;
  if (!side) return { tray: { x: (G.W - len) / 2, y: G.H - M - T, w: len, h: T }, room: { x: M, y: top, w: G.W - 2 * M, h: G.H - M - T - M - top }, p };
  const x = rtl() ? G.W - M - T : M;
  return { tray: { x, y: top + (L - len) / 2, w: T, h: len }, room: { x: rtl() ? M : x + T + M, y: top, w: G.W - T - 3 * M, h: L }, p };
}
function traySize(side: boolean) {
  const N = Math.max(...PUZZLE_LEVELS.map(count)), F = frameW(G.MIN), M = margin(), L = side ? G.H - G.TOP_PAD - 4 - M : G.W - 2 * M;
  const size = (lane: Lane) => {
    let Z = Math.min(G.MIN * TRAY_MAX, L / (1 + 2 * PAD + (N - 1) * lane.p));
    while (Z > 24 && boardIn(strip(N, Z, side, lane).room, G.MIN, F) < G.MIN * BOARD_MIN) Z *= .96;
    return Z;
  };
  const one = size(ONE), two = one < SMALL ? size(ZIGZAG) : 0;
  return two > one * 1.15 ? { Z: two, lane: ZIGZAG } : { Z: one, lane: ONE };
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
  hs = clamp(HELD * BW / d / pm, ts, 1);
  const w = BW / d, h = BH / d;
  rect = { x: Math.round((t.room.x + (t.room.w - w) / 2) * d) / d, y: Math.round((t.room.y + (t.room.h - h) / 2) * d) / d, w, h };
  const { tray: b, p } = t, free = p - Z * .9;   // a little room to wander along when they don't overlap
  items.forEach((i, k) => {
    const g = geo[i.k], along = Z * (PAD + .5) + k * p + (free > 0 ? i.jy * Math.min(free, Z * .3) / 2 : 0);
    const a = (lane.k - 1) / 2 - .04, across = b[side ? "w" : "h"] / 2 + (n > 1 ? (k % 2 ? 1 : -1) * a * (lane.j + (1 - lane.j) * (i.jx + 1) / 2) * Z : i.jx * .05 * Z);
    const cx = side ? b.x + (rtl() ? b.w - across : across) : b.x + (rtl() ? b.w - along : along), cy = side ? b.y + along : b.y + across;
    i.x = cx - g.ox * ts; i.y = cy - g.oy * ts; i.r = Math.max(g.w, g.h) * ts / 2;
  });
  slots.forEach(s => { const g = geo[s.k], q = cut!.parts[s.k]; s.x = rect.x + g.cx; s.y = rect.y + g.cy; s.r = Math.max(q.w, q.h) * w / SW / 2; });
  if (groundEl) groundEl.style.top = G.TOP_PAD * .55 + "px";
  if (frameEl) {
    const f = frameW(w), s = frameEl.style, r = ROUND * w / SW;
    s.left = rect.x - f + "px"; s.top = rect.y - f + "px"; s.width = w + 2 * f + "px"; s.height = h + 2 * f + "px";
    s.setProperty("--f", f + "px"); s.setProperty("--r", r + "px");
  }
  if (trayEl) placeTray(trayEl, { tray: t.tray, cells: [], C: Z * .8, room: t.room }, false);
}
// The round's pictures at the board's size, made again after a resize; the old ones are drawn scaled meanwhile
const darkOS = matchMedia("(prefers-color-scheme: dark)");
const night = () => { const t = document.documentElement.dataset.theme; return t === "dark" || (t !== "light" && darkOS.matches); };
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
  items = shuffle(Array.from({ length: n }, (_, k): Item => ({ key: k, k, x: 0, y: 0, r: 0, born: 0, jx: Math.random() * 2 - 1, jy: Math.random() * 2 - 1, tilt: (Math.random() < .5 ? 1 : -1) * (2 + Math.random() * 3) * Math.PI / 180 })));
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
