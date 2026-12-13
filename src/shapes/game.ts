import { flora, stage } from "../game/dom";
import { type DragItem, type DragPose, type DragTarget, dragBoard } from "../game/drag";
import { finish } from "../game/flow";
import { burst, levelUp, renderStars } from "../game/hud";
import { sfx } from "../game/sound";
import { G } from "../game/state";
import { type Box, ZIGZAG, looseAt, looseSize, looseTilt, makeTray, placeTray, readingFirst, strip, toward, trayBox, traySide } from "../game/tray";
import { clamp, shuffle } from "../game/utils";
import { ROUND, sceneSVG } from "../puzzle/art";
import { flat, night } from "../puzzle/look";
import { ease, easeInOut, keyframes } from "../render/ease";
import { calm } from "../render/motion";
import { type Pic, svgImage, toPic } from "../render/sprites";
import { ANT_OUT, FLOWERS, LOOKALIKES, SHAPES_ICO, SHAPE_ART, type ShapeArt, canvasSVG, featureSVG } from "./art";
import { drawOutline, drawPiece, drawRing } from "./draw";
import { type Piece, makePiece } from "./look";
import { SH, SHAPE_SCENES, type ShapeScene, WIDE, centreOn, sceneAt, seat, spotsOf } from "./scenes";

// goal: the level's rounds; a round's star comes once every picture is in its outline. alike: pairs of look-alikes
// shown together; sized: one kind twice, big and small and in two colours. Every flower kind (FLOWERS) counts as one
// kind here: a round has one flower, or two only as the sized pair, never two of one size (so no look-alike pair of two
// flowers); emerge: in some games a round or two have the ant climbing out of its hole as the last picture
export interface ShapeLevel { goal: number; pairs: number; alike: number; sized: boolean; emerge: boolean }
export const SHAPE_LEVELS: ShapeLevel[] = [
  { goal: 3, pairs: 2, alike: 0, sized: false, emerge: false },
  { goal: 3, pairs: 3, alike: 0, sized: false, emerge: false },
  { goal: 4, pairs: 3, alike: 1, sized: false, emerge: false },
  { goal: 4, pairs: 4, alike: 1, sized: false, emerge: false },
  { goal: 5, pairs: 5, alike: 1, sized: true, emerge: true },
];
export const shapeLV = () => SHAPE_LEVELS[G.level];

// ================= Put it in its place =================
// A little painted landscape on a board in a wooden frame (src/shapes/scenes.ts) with white outlines where things belong
// in it; the pictures wait loosely in the wooden tray (src/game/tray.ts) and the child carries each into the outline of
// its own shape (the drag system in src/game/drag.ts). A Play mode: a wrong outline just sends the picture home, never a
// mistake. Once all are in, the scene shows itself clear and the things in it move a little
const HINT = 10, HINT_AGAIN = 4, HINT_DUR = 1.6, BIG = 1.3, SMALL = .72, NEAR_T = .12;
// U: a picture's size in the scene (KIND: grown or shrunk by its kind), in scene units; in the tray a picture is Z, at
// least TRAY_MIN pixels where there is room, never much bigger than its outline (TRAY_K); a big one is TRAY_BIG times Z.
// Lifted, it takes its outline's size. VEIL: how much the scene is softened under the outlines while they wait, by day and night
const U = 150, KIND: Record<string, number> = { flower: 1.1, daisy: 1.1 }, TRAY_MIN = 104, TRAY_K = 1, TRAY_BIG = 1.15, VEIL = [.2, .1];
// The ant climbing out, a round's last picture in a level with emerge set: in most games one such round, in a few two, in
// some none; outRounds: which of the level's rounds, chosen as the game starts
const OUT_K = .8, OUT_A = aspectOf(ANT_OUT.svg(0)), CLIMB = .5;
let outRounds = new Set<number>(), forceLevel = -1;
function outPlan() {
  const r = Math.random(), n = r < .7 ? 1 : r < .75 ? 2 : 0, L = SHAPE_LEVELS.find(l => l.emerge);
  return new Set(L ? shuffle(Array.from({ length: L.goal }, (_, k) => k)).slice(0, n) : []);
}
const kindK = (id: string) => KIND[id] ?? (id.startsWith("food") ? .9 : 1);
// out: the ant climbing out of its hole (its outline and its place are that; in the tray and held it is the whole ant,
// hw across). w, h: its outline; tw, th: in the tray
interface Pair { art: ShapeArt; look: number; sc: number; a: number; w: number; h: number; tw: number; th: number; hw: number; out: boolean; piece: Piece | null; outPiece: Piece | null; want: string }
interface Item extends DragItem { pair: Pair; born: number; landAt: number; jx: number; jy: number; tilt: number }
interface Slot extends DragTarget { pair: Pair; spot: string; doneAt: number; near: number }   // near: how lit it is under the picture held over it

let pairs: Pair[] = [], items: Item[] = [], slots: Slot[] = [], scene: ShapeScene | null = null, mirror = false;
let trayEl: HTMLDivElement | null = null, groundEl: HTMLDivElement | null = null, frameEl: HTMLDivElement | null = null;
let rect = { x: 0, y: 0, w: 0, h: 0 }, wide = SH, trayZ = 0, land: Pic | null = null, landWant = "";
let clock = 0, later: { at: number; fn: () => void }[] = [], gen = 0, ready = false, waited = false;
let phase: "off" | "wait" | "play" | "done" = "off", shownAt = 0, cheerAt = -1, outAt = -1, doneAt = -1;
let idle = 0, nextHint = HINT, hint: Pair | null = null, hintAt = -1;
let kb = false, picking = false, selI: Item | null = null, selT: Slot | null = null;
const asked = new Map<string, number>(), used = new Map<string, number>(), played = new Set<string>();
let last = new Set<string>(), lastSet = "", lastScene = "";
const mirrored = new Map<string, boolean>();   // how each scene was shown last: shown again, it comes the other way round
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
    burst(t.x, t.y, Math.max(t.r, 34));
    const left = board.items.filter(o => !board.placed(o));
    if (selI === i) selI = kb ? readingFirst(left) : null;
    if (!left.length) roundDone();
  },
  miss() { idle = 0; nextHint = HINT; },
});

export function initShapes() {
  document.querySelectorAll('[data-ico="shapes"]').forEach(e => { e.innerHTML = SHAPES_ICO; });
}

function aspectOf(svg: string) { const m = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/); return m ? +m[1] / +m[2] : 1; }
const aspect = aspectOf;
const boxOf = (a: number, L: number) => a >= 1 ? { w: L, h: L / a } : { w: L * a, h: L };
// The scenes that have a place for every picture: not yet in this game, then used least, never the one just shown
// spare: a scene to leave for the next round if any other will do
function hostFor(picked: [ShapeArt, number, number][], out = -1, spare = "") {
  const wants = picked.map(([art, sc, look], k) => k === out ? { kind: "antout", ...boxOf(OUT_A, U * OUT_K) } : { kind: art.id, ...boxOf(aspect(art.svg(look)), U * kindK(art.id) * sc) });
  const all = SHAPE_SCENES.filter(s => s.id !== lastScene), fresh = all.filter(s => !played.has(s.id));
  for (const pool of [fresh, all]) {
    for (const { s } of pool.map(s => ({ s, due: (used.get(s.id) ?? 0) + Math.random() * .9 + (s.id === spare ? 99 : 0) })).sort((a, b) => a.due - b.due)) {
      const ids = seat(s, wants);
      if (ids) return { s, ids };
    }
  }
  return null;
}
// What was asked least comes first, never what the last round had; a look-alike pair only where the level asks for one
function pickPairs() {
  const L = shapeLV(), byId = (id: string) => SHAPE_ART.find(a => a.id === id)!, last5 = G.level === SHAPE_LEVELS.length - 1, twin = (id: string) => LOOKALIKES.find(g => g.ids.includes(id))?.ids;
  let picked: [ShapeArt, number, number][] = [], ids = new Set<string>(), host: ReturnType<typeof hostFor> = null;
  const nextLv = G.caughtInLevel + 1 < L.goal ? G.level : G.level + 1, nextR = nextLv === G.level ? G.caughtInLevel + 1 : 0, NL = SHAPE_LEVELS[nextLv];
  const spare = NL && (forceLevel === nextLv || (NL.emerge && outRounds.has(nextR))) ? SHAPE_SCENES.find(sc => sc.hole?.[2])?.id ?? "" : "";   // the ant's own hill waits for the next round
  // In a round planned for it, the last picture is the ant climbing out (the round's only ant); if no scene can take it,
  // the round is picked again without it
  const wantOut = forceLevel === G.level || (L.emerge && outRounds.has(G.caughtInLevel));
  let out = -1;
  for (const withOut of wantOut ? [true, false] : [false]) {
    for (let tries = 0; tries < 12; tries++) {
      const due = new Map(SHAPE_ART.map(a => [a.id, (asked.get(a.id) ?? 0) + Math.random() * .9 + (last.has(a.id) ? 2 : 0)]));
      const d = (id: string) => due.get(id)!;
      picked = []; ids = new Set();
      const add = (id: string, sc = 1, look = Math.floor(Math.random() * byId(id).looks)) => { ids.add(id); picked.push([byId(id), sc, look]); };
      const fl = (id: string) => FLOWERS.includes(id), flowerIn = () => picked.some(p => fl(p[0].id));
      LOOKALIKES.filter(g => (!g.last || last5) && g.ids.filter(fl).length < 2).map(g => g.ids).sort((a, b) => d(a[0]) + d(a[1]) - d(b[0]) - d(b[1])).slice(0, L.alike).forEach(g => g.forEach(id => add(id)));
      if (L.sized) {   // never the same picture in two sizes: big and small differ in colour too
        const a = SHAPE_ART.filter(o => o.pair && !ids.has(o.id) && !(fl(o.id) && flowerIn())).sort((p, q) => d(p.id) - d(q.id))[0], [lb, ls] = shuffle([...a.pair!]);
        add(a.id, BIG, lb); add(a.id, SMALL, ls);
      }
      for (const a of [...SHAPE_ART].sort((a, b) => d(a.id) - d(b.id))) {
        if (picked.length >= L.pairs - (withOut ? 1 : 0)) break;
        if (!ids.has(a.id) && !(withOut && a.id === "ant") && !twin(a.id)?.some(o => ids.has(o)) && !(fl(a.id) && flowerIn())) add(a.id);
      }
      if (tries < 11 && [...ids].sort().join() === lastSet) continue;
      const all: typeof picked = withOut ? [...picked, [byId("ant"), 1, 0]] : picked;
      host = hostFor(all, withOut ? all.length - 1 : -1, spare);
      if (host) { picked = all; out = withOut ? all.length - 1 : -1; break; }
    }
    if (host) break;
  }
  lastSet = [...ids].sort().join(); last = ids;
  ids.forEach(id => asked.set(id, (asked.get(id) ?? 0) + 1));
  const h = host ?? { s: SHAPE_SCENES[0], ids: picked.map(() => "") };
  scene = h.s; mirror = mirrored.has(h.s.id) ? !mirrored.get(h.s.id) : Math.random() < .5; mirrored.set(h.s.id, mirror); lastScene = h.s.id; played.add(h.s.id); used.set(h.s.id, (used.get(h.s.id) ?? 0) + 1);
  return picked.map(([art, sc, look], k) => ({ pair: { art, look, sc, a: aspect(art.svg(look)), w: 0, h: 0, tw: 0, th: 0, hw: 0, out: k === out, piece: null, outPiece: null, want: "" } as Pair, spot: h.ids[k] }));
}

const frameW = (B: number) => clamp(B * .028, 6, 16);
// The board: as wide as the room lets it, from square to WIDE times as wide as high; its height sets every size in it
function boardIn(room: Box, F: number) {
  const w = room.w - 2 * F, h = room.h - 2 * F, A = clamp(w / h, 1, WIDE), H = Math.max(8, Math.min(h, w / A));
  return { w: H * A, h: H };
}
// The tray is sized for N pictures; level 5's fifth lies in two loose rows where that costs the board nothing
const N = 4;
function layout() {
  if (!pairs.length || !scene) return;
  const side = traySide(), F = frameW(G.MIN), d = stage.dpr;
  const { Z, lane: L0 } = looseSize(N, side, (room, Z) => Z <= Math.max(TRAY_MIN, boardIn(room, F).h * U / SH * TRAY_K));
  const was = boardIn(strip(items.length, Z, side, L0).room, F), two = boardIn(strip(items.length, Z, side, ZIGZAG).room, F);
  const zig = items.length > N && L0 !== ZIGZAG && two.h >= was.h - .5 && two.w >= was.w - .5;
  const lane = zig ? ZIGZAG : L0, t = strip(items.length, Z, side, lane), b = boardIn(t.room, F), H = Math.round(b.h * d) / d, A = b.w / b.h;
  wide = Math.round(SH * A);
  const q = H / SH, w = wide * q;
  rect = { x: Math.round((t.room.x + (t.room.w - w) / 2) * d) / d, y: Math.round((t.room.y + (t.room.h - H) / 2) * d) / d, w, h: H };
  trayZ = Z;
  for (const p of pairs) {
    const whole = boxOf(p.a, U * kindK(p.art.id) * p.sc * q), o = p.out ? boxOf(OUT_A, U * OUT_K * q) : whole, tb = boxOf(p.a, Z * (p.sc > 1 ? TRAY_BIG : p.sc));
    p.w = o.w; p.h = o.h; p.tw = tb.w; p.th = tb.h; p.hw = whole.w;
  }
  items.forEach((i, k) => { Object.assign(i, looseAt(t, Z, lane, side, items.length, k, i.jx, i.jy)); i.r = Math.max(i.pair.tw, i.pair.th) / 2; });
  const spots = spotsOf(scene, wide);
  for (const s of slots) {
    const sp = spots.find(o => o.id === s.spot) ?? spots[0], c = centreOn(sp, s.pair.out ? "antout" : s.pair.art.id, s.pair.h / q);
    s.x = rect.x + (mirror ? wide - c.x : c.x) * q; s.y = rect.y + c.y * q; s.r = Math.max(s.pair.w, s.pair.h) / 2;
  }
  if (groundEl) groundEl.style.top = G.TOP_PAD * .55 + "px";
  if (frameEl) {
    const f = frameW(H), s = frameEl.style;
    s.left = rect.x - f + "px"; s.top = rect.y - f + "px"; s.width = w + 2 * f + "px"; s.height = H + 2 * f + "px";
    s.setProperty("--f", f + "px"); s.setProperty("--r", ROUND * q + "px");
  }
  if (trayEl) placeTray(trayEl, t, Z);
}
// Pictures at the bigger of their two sizes, made again after a resize; the old ones are drawn scaled meanwhile
function makePieces() {
  const d = stage.dpr;
  return Promise.all(pairs.map(p => {
    const k = Math.max(p.hw / p.tw, 1), px = Math.max(8, Math.round(p.tw * k * d)), py = Math.max(8, Math.round(p.th * k * d)), want = `${px}x${py}@${d}`;
    if (p.want === want) return;
    p.want = want;
    const life = (p.art.life?.(p.look) ?? []).map(s => canvasSVG(p.art, p.look, s));
    return Promise.all([
      makePiece(canvasSVG(p.art, p.look), featureSVG(p.art), life, px, py, d).then(pc => { if (p.want === want) p.piece = pc; }, () => {}),
      p.out ? makePiece(ANT_OUT.svg(0), featureSVG(ANT_OUT), [], Math.max(8, Math.round(p.w * d)), Math.max(8, Math.round(p.h * d)), d).then(pc => { if (p.want === want) p.outPiece = pc; }, () => {}) : null,
    ]);
  }));
}
// The scene at the board's size, dimmed at night
function makeLand() {
  if (!scene) return Promise.resolve();
  const d = stage.dpr, BW = Math.round(rect.w * d), BH = Math.round(rect.h * d), dark = night(), hole = pairs.some(p => p.out), w = `${scene.id}${mirror}${hole}${wide}:${BW}x${BH}${dark ? "n" : "d"}`, g = gen;
  if (w === landWant || BW < 8) return Promise.resolve();
  landWant = w;
  return svgImage(sceneSVG(sceneAt(scene, wide, hole), mirror, true, dark, wide, SH), BW, BH).then(i => toPic(flat(i, BW, BH))).then(pic => { if (landWant === w && g === gen) land = pic; }, () => {});
}

function newRound(wait: number) {
  const g = ++gen;
  board.clear(); board.items.length = 0; board.targets.length = 0;
  phase = "wait"; ready = waited = false; hint = null; cheerAt = outAt = doneAt = -1; selI = selT = null; land = null; landWant = "";
  const got = pickPairs();
  pairs = got.map(o => o.pair);
  items = shuffle(pairs.map((pair, k): Item => ({ key: k, x: 0, y: 0, r: 0, pair, born: 0, landAt: -1, jx: Math.random() * 2 - 1, jy: Math.random() * 2 - 1, tilt: looseTilt() })));
  slots = got.map(({ pair, spot }, k): Slot => ({ key: k, x: 0, y: 0, r: 0, pair, spot, doneAt: -1, near: 0 }));
  layout();
  Promise.all([makePieces(), makeLand()]).then(() => { if (g === gen) ready = true; });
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
  phase = "done"; hint = null; selT = null; doneAt = clock;
  after(.5, () => { sfx.antHome(); G.caughtInLevel++; renderStars(true); cheerAt = clock; });
  if (G.caughtInLevel + 1 < shapeLV().goal) { after(1.9, () => { outAt = clock; }); after(2.3, () => newRound(.1)); return; }
  if (G.level >= SHAPE_LEVELS.length - 1) { after(1.6, () => finish()); return; }
  after(1.8, () => { outAt = clock; });
  after(2.2, () => { G.level++; G.caughtInLevel = 0; newRound(1.8); levelUp(); });
}

export function shapesStart() {
  groundEl = document.createElement("div"); groundEl.className = "dragground";
  frameEl = document.createElement("div"); frameEl.className = "puzframe";
  trayEl = makeTray();
  flora.append(groundEl, frameEl, trayEl);
  clock = 0; later = []; played.clear(); mirrored.clear(); outRounds = outPlan();
  board.on();
  newRound(.5);
}
export function shapesClear() {
  trayEl?.remove(); groundEl?.remove(); frameEl?.remove(); trayEl = groundEl = frameEl = null;
  board.off(); board.clear(); board.items.length = 0; board.targets.length = 0;
  gen++; phase = "off"; pairs = []; items = []; slots = []; later = []; hint = null; kb = false; selI = selT = null; scene = null; land = null; landWant = "";
}
export function shapesMeasure() {
  if (phase === "off") return;
  layout(); makePieces(); makeLand();
}
export const shapeMinis = () => pairs.map(p => `<span class="mini">${p.art.svg(p.look)}</span>`).join("");

export function shapesStep(dt: number) {
  clock += dt;
  const due = later.filter(l => l.at <= clock);
  if (due.length) { later = later.filter(l => l.at > clock); due.forEach(l => l.fn()); }
  if (phase !== "off" && landWant && landWant.endsWith("n") !== night()) makeLand();   // day or night changed
  if (phase === "wait" && ready && waited) appear();
  const over = board.held() ? board.over() : null;   // the outline the held picture would drop on lights up softly, right or wrong
  for (const t of slots) t.near = clamp(t.near + (t === over ? dt : -dt) / NEAR_T, 0, 1);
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
  const home = !board.bound(i), P = i.pair, size = home ? P.tw + (P.hw - P.tw) * p.lift : P.hw;
  let k = 1, y = p.y, frame;
  if (!calm.matches) {
    if (age < .45) k = keyframes(POP, age / .45, ease)[0];
    const placed = !!board.placed(i), land = Math.max(i.landAt, placed ? cheerAt : -1);
    if (land >= 0 && clock - land < .6) {
      const u = (clock - land) / .6, n = pc.life.length, m = Math.abs(Math.sin(Math.PI * u * (P.art.beats ?? 1)));
      k *= keyframes(BOUNCE, u, easeInOut)[0];
      frame = pc.life[Math.round((1 - m) * n)];   // past the last frame: the picture itself
    }
    if (hint === P && !placed && board.held() !== i) y -= bump() * i.r * .3;
  }
  const t = board.placed(i);
  if (P.out && t && P.outPiece) { drawOut(x, P.outPiece, i, t, p.k * k, a); return; }
  const turn = home ? i.tilt * (1 - p.lift) : 0;   // turned in the tray, straight once lifted
  if (turn) { x.save(); x.translate(p.x, y); x.rotate(turn); x.translate(-p.x, -y); }
  drawPiece(x, pc, { x: p.x, y, k: p.k * k, lift: p.lift }, size, a, frame);
  if (turn) x.restore();
}
// In its place the ant turns into the one in the hole and climbs out of it: what is below the rim stays hidden
function drawOut(x: CanvasRenderingContext2D, pc: Piece, i: Item, t: Slot, k: number, a: number) {
  const P = i.pair, e = calm.matches ? 1 : ease(clamp((clock - i.landAt) / CLIMB, 0, 1)), rim = t.y + P.h / 2;
  x.save();
  x.beginPath(); x.rect(t.x - P.w, rim - P.h * 2, P.w * 2, P.h * 2); x.clip();
  drawPiece(x, pc, { x: t.x, y: t.y + (1 - e) * P.h * .85, k, lift: 0 }, P.w, a);
  x.restore();
}
// The scene, a little veiled while outlines wait in it and clear once all are filled; the outlines on it, under every
// picture; a filled one fades to half, and away with the veil
export function drawShapes(x: CanvasRenderingContext2D) {
  const a0 = clamp((clock - shownAt) / .4, 0, 1) * fade();
  if (!land || a0 <= 0 || (phase !== "play" && phase !== "done")) return;
  const { x: bx, y: by, w, h } = rect, r = ROUND * h / SH, veil = VEIL[landWant.endsWith("n") ? 1 : 0] * (1 - (doneAt >= 0 ? clamp((clock - doneAt) / .5, 0, 1) : 0));
  x.globalAlpha = a0;
  x.drawImage(land, bx, by, w, h);
  if (veil > 0) {
    x.globalAlpha = a0 * veil; x.fillStyle = "#fff";
    x.beginPath(); x.roundRect(bx, by, w, h, r); x.fill();
  }
  x.globalAlpha = 1;
  for (const t of board.targets) {
    const pc = t.pair.out ? t.pair.outPiece : t.pair.piece;
    if (!pc) continue;
    let k = 1, a = a0;
    if (t.doneAt >= 0) a *= (1 - .5 * clamp((clock - t.doneAt) / .4, 0, 1)) * (doneAt >= 0 ? 1 - clamp((clock - doneAt) / .5, 0, 1) : 1);
    if (!calm.matches) {
      if (hint === t.pair && t.doneAt < 0) k = 1 + .14 * bump();
    }
    drawOutline(x, pc, t.x, t.y, t.pair.w, a, k);
    if (t.near > 0) drawOutline(x, pc, t.x, t.y, t.pair.w, a * t.near, k, pc.near);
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
  level: G.level, round: G.caughtInLevel, phase, kb, idle, hint: hint ? pairs.indexOf(hint) : -1, scene: scene?.id ?? null, mirror, wide, board: rect, ready: !!land,
  held: board.held()?.key ?? null, selI: selI?.key ?? null, selT: selT?.key ?? null,
  tray: trayBox(trayEl), cell: trayZ,
  items: board.items.map(i => ({ key: i.key, kind: i.pair.art.id, out: i.pair.out, look: i.pair.look, sc: i.pair.sc, x: i.x, y: i.y, r: i.r, w: i.pair.tw, h: i.pair.th, ow: i.pair.w, oh: i.pair.h, placed: board.placed(i)?.key ?? null, pose: board.pose(i) })),
  targets: board.targets.map(t => ({ key: t.key, kind: t.pair.art.id, out: t.pair.out, spot: t.spot, x: t.x, y: t.y, r: t.r, w: t.pair.w, h: t.pair.h })),
});
// For the development tools: what fn does to the picking, undone afterwards
function keeping<T>(fn: () => T): T {
  const keep = { level: G.level, round: G.caughtInLevel, asked: new Map(asked), used: new Map(used), played: new Set(played), mirrored: new Map(mirrored), last, lastSet, lastScene, scene, mirror, outRounds };
  try { return fn(); } finally {
    G.level = keep.level; G.caughtInLevel = keep.round; asked.clear(); keep.asked.forEach((v, k) => asked.set(k, v)); used.clear(); keep.used.forEach((v, k) => used.set(k, v));
    played.clear(); keep.played.forEach(v => played.add(v)); mirrored.clear(); keep.mirrored.forEach((v, k) => mirrored.set(k, v));
    ({ last, lastSet, lastScene, scene, mirror, outRounds } = keep);
  }
}
// n rounds picked one after another at a level, as a game would
export const shapesSample = (level: number, n: number) => keeping(() => {
  G.level = level; outRounds = new Set();
  return Array.from({ length: n }, () => { const r = pickPairs(); return { kinds: r.map(o => o.pair.art.id + (o.pair.sc === 1 ? "" : o.pair.sc > 1 ? "+" : "-")), scene: scene!.id, mirror, spots: r.map(o => o.spot) }; });
});
// games times the rounds of the emerge level as new games would have them: how many games show the ant climbing out
// 0, 1 or 2 times, as planned and as shown
export const shapesOutCheck = (games: number) => keeping(() => {
  const seen = [0, 0, 0], plans = [0, 0, 0], level = SHAPE_LEVELS.findIndex(l => l.emerge), L = SHAPE_LEVELS[level];
  for (let g = 0; g < games; g++) {
    outRounds = outPlan(); plans[outRounds.size]++; G.level = level; let n = 0;
    for (let r = 0; r < L.goal; r++) { G.caughtInLevel = r; if (pickPairs().some(o => o.pair.out)) n++; }
    seen[n]++;
  }
  return { plans, seen };
});
// Forces the ant climbing out in every round of a level (-1: as the game decides)
export function shapesForceOut(level: number) { forceLevel = level; }
