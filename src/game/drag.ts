import { cubicBezier } from "../render/ease";
import { calm } from "../render/motion";
import { type Pic, padded, silhouette, toPic } from "../render/sprites";
import { glass, stage } from "./dom";
import { sfx } from "./sound";
import { G } from "./state";
import { clamp } from "./utils";

// ================= Drag and drop =================
// Shared by the modes where a picture is carried to its place. The mode owns where its items and targets are and how an
// item looks; this owns the drag itself: grabbing, following, snapping into place, gliding home, and the drawing order

// x, y: centre in CSS pixels; r: half the drawn size. An item fits a target with the same key
export interface DragItem { key: string | number; x: number; y: number; r: number }
export interface DragTarget { key: string | number; x: number; y: number; r: number; snap?: number; many?: boolean }
// Where and how to draw an item now: k is its scale, lift 0 (resting) to 1 (held up)
export interface DragPose { x: number; y: number; k: number; lift: number }
export interface DragHooks<I extends DragItem, T extends DragTarget> {
  draw(x: CanvasRenderingContext2D, item: I, pose: DragPose): void;
  grab?(item: I): void;
  place?(item: I, target: T): void;   // when it has settled in its place
  // Dropped on a target it doesn't fit, or on none (null); it glides home. True: a mistake, the mode makes its own sound
  miss?(item: I, wrong: T | null): boolean | void;
}
export interface DragBoard<I extends DragItem, T extends DragTarget> {
  readonly items: I[];
  readonly targets: T[];
  on(): void;   // the board pointer input goes to (one at a time)
  off(): void;
  clear(): void;   // a new round: nothing held, moving or placed
  pick(item: I): boolean;   // from code, e.g. the keyboard
  move(x: number, y: number): void;
  drop(on?: T): void;   // where the held item is now, or straight onto a target
  cancel(now?: boolean): void;
  held(): I | null;
  over(): T | null;   // the target the held item would drop on
  placed(item: I): T | null;
  bound(item: I): T | null;   // its place once it is dropped there, while it still glides in too
  pose(item: I): DragPose;
  itemAt(x: number, y: number): I | null;
}

const HIT_MIN = 36, HIT_K = 1.2;   // grab radius: at least 72 CSS px across, a fingertip is the same size on any screen
// Snap radius: from the target's size, kept between shares of the play area so a phone and a tablet feel the same
const SNAP_K = 1.25, SNAP_MIN = .08, SNAP_MAX = .2;
const LIFT_K = .12, LIFT_T = .12;
const TOUCH_UP = 24;   // a finger would cover the item: on touch it rides this far above
const glide = cubicBezier(.22, 1, .36, 1);
const placeTime = (d: number) => calm.matches ? 0 : clamp(.12 + d / 1800, .16, .4);
const homeTime = (d: number) => calm.matches ? 0 : clamp(.2 + d / 2000, .25, .5);

interface Live {
  down(id: number, x: number, y: number, touch: boolean): boolean;
  to(id: number, x: number, y: number): void;
  up(id: number): void;
  lost(id: number): void;
  cancel(now: boolean): void;
  step(dt: number): void;
  paint(x: CanvasRenderingContext2D, top: boolean): void;
  busy(): boolean;
}
let live: Live | null = null;
const CODE = -1;

export function dragBoard<I extends DragItem, T extends DragTarget>(hooks: DragHooks<I, T>): DragBoard<I, T> {
  const items: I[] = [], targets: T[] = [];
  interface Glide { t: number; dur: number; x: number; y: number; lift: number; to: T | null }
  const glides = new Map<I, Glide>(), done = new Map<I, T>();
  let hold: I | null = null, pid = CODE, ox = 0, oy = 0, px = 0, py = 0, up = 0, liftT = 0;

  const snapR = (t: T) => t.snap ?? clamp(t.r * SNAP_K, G.MIN * SNAP_MIN, G.MIN * SNAP_MAX);
  const free = (t: T) => t.many || (![...done].some(([i, d]) => d === t && items.includes(i)) && ![...glides.values()].some(g => g.to === t));
  const lifted = () => calm.matches ? 1 : glide(Math.min(1, liftT / LIFT_T));
  function heldPose(): DragPose {
    const l = lifted();
    return { x: clamp(px + ox, 8, G.W - 8), y: clamp(py + oy - up * l, 8, G.H - 8), k: 1 + LIFT_K * l, lift: l };
  }
  function pose(i: I): DragPose {
    if (i === hold) return heldPose();
    const g = glides.get(i), end = done.get(i) ?? g?.to ?? i;
    if (!g) return { x: end.x, y: end.y, k: 1, lift: 0 };
    const e = g.dur ? glide(Math.min(1, g.t / g.dur)) : 1, lift = g.lift * (1 - e);
    return { x: g.x + (end.x - g.x) * e, y: g.y + (end.y - g.y) * e, k: 1 + LIFT_K * lift, lift };
  }
  // The target under the held item: its own place if it reaches one, else the nearest other it reaches (a wrong drop)
  function overAt(i: I, p: DragPose): T | null {
    let fit: T | null = null, other: T | null = null, fd = Infinity, od = Infinity;
    for (const t of targets) {
      const d = Math.hypot(t.x - p.x, t.y - p.y);
      if (d > snapR(t)) continue;
      if (t.key === i.key && free(t)) { if (d < fd) { fd = d; fit = t; } } else if (d < od) { od = d; other = t; }
    }
    return fit ?? other;
  }
  function itemAt(x: number, y: number): I | null {
    let best: I | null = null, bd = Infinity;
    for (const i of items) {
      if (done.has(i) || glides.get(i)?.to) continue;
      const p = pose(i), d = Math.hypot(p.x - x, p.y - y);
      if (d <= Math.max(HIT_MIN, i.r * HIT_K) && d <= bd) { bd = d; best = i; }
    }
    return best;
  }
  function take(i: I, id: number, x: number, y: number, touch: boolean) {
    const p = pose(i);
    hold = i; pid = id; px = x; py = y; ox = p.x - x; oy = p.y - y; up = touch ? TOUCH_UP : 0;
    liftT = LIFT_T * p.lift;   // grabbed again on its way home: it is still partly up
    glides.delete(i);
    if (id !== CODE) try { glass.setPointerCapture(id); } catch (e) {}
    sfx.lift();
    hooks.grab?.(i);
  }
  function release() {
    const i = hold!, p = heldPose();
    if (pid !== CODE) try { if (glass.hasPointerCapture(pid)) glass.releasePointerCapture(pid); } catch (e) {}
    hold = null; pid = CODE;
    return { i, p };
  }
  function goHome(i: I, p: DragPose, now: boolean) {
    const d = Math.hypot(i.x - p.x, i.y - p.y);
    if (now) glides.delete(i); else glides.set(i, { t: 0, dur: homeTime(d), x: p.x, y: p.y, lift: p.lift, to: null });
    stage.dirty = true;
  }
  function drop(on?: T) {
    if (!hold) return;
    const { i, p } = release();
    const t = on ?? overAt(i, p);
    if (t && t.key === i.key && free(t)) {
      glides.set(i, { t: 0, dur: placeTime(Math.hypot(t.x - p.x, t.y - p.y)), x: p.x, y: p.y, lift: p.lift, to: t });
      return;
    }
    goHome(i, p, false);
    if (!hooks.miss?.(i, t)) sfx.slideHome();
  }
  function cancel(now = false) {
    if (!hold) return;
    const { i, p } = release();
    goHome(i, p, now);
  }

  const me: Live = {
    down(id, x, y, touch) {
      if (hold) return true;   // one item at a time; another finger does nothing
      const i = itemAt(x, y);
      if (!i) return false;
      take(i, id, x, y, touch);
      return true;
    },
    to(id, x, y) { if (hold && id === pid) { px = x; py = y; } },
    up(id) { if (hold && id === pid) drop(); },
    lost(id) { if (hold && id === pid) cancel(); },
    cancel,
    step(dt) {
      if (hold) {
        liftT += dt;
        if (!items.includes(hold)) release();
      }
      const landed: [I, T][] = [];
      for (const [i, g] of glides) {
        g.t += dt;
        if (g.t < g.dur) continue;
        glides.delete(i);
        if (g.to) { done.set(i, g.to); landed.push([i, g.to]); }
      }
      for (const [i, t] of landed) if (items.includes(i)) { sfx.snap(); hooks.place?.(i, t); }
    },
    paint(x, top) {
      if (!top) {
        for (const i of items) if (done.has(i)) hooks.draw(x, i, pose(i));
        for (const i of items) if (!done.has(i) && !glides.has(i) && i !== hold) hooks.draw(x, i, pose(i));
        return;
      }
      for (const i of items) if (glides.has(i) && i !== hold) hooks.draw(x, i, pose(i));
      if (hold) hooks.draw(x, hold, heldPose());
    },
    busy: () => items.length > 0,
  };

  return {
    items, targets,
    on() { if (live && live !== me) live.cancel(true); live = me; stage.dirty = true; },
    off() { if (hold) release(); if (live === me) live = null; stage.dirty = true; },
    clear() { if (hold) release(); glides.clear(); done.clear(); stage.dirty = true; },
    pick(i) {
      if (hold || done.has(i) || glides.get(i)?.to || !items.includes(i)) return false;
      const p = pose(i);
      take(i, CODE, p.x, p.y, false);
      return true;
    },
    move(x, y) { if (hold) { px = x - ox; py = y - oy + up * lifted(); } },
    drop,
    cancel,
    held: () => hold,
    over: () => hold ? overAt(hold, heldPose()) : null,
    placed: i => done.get(i) ?? null,
    bound: i => done.get(i) ?? glides.get(i)?.to ?? null,
    pose,
    itemAt,
  };
}

// Pointer input, from src/game/input.ts; x, y are in the play area
export function dragDown(e: PointerEvent, x: number, y: number) {
  return !!live && live.down(e.pointerId, x, y, e.pointerType !== "mouse" && e.pointerType !== "pen");
}
export function dragPointer(e: PointerEvent, x: number, y: number) {
  if (!live) return;
  if (e.clientX < 0 || e.clientY < 0 || e.clientX > innerWidth || e.clientY > innerHeight) live.lost(e.pointerId);   // off the window
  else live.to(e.pointerId, x, y);
}
export function dragUp(e: PointerEvent) { live?.up(e.pointerId); }
export function dragLost(e: PointerEvent) { live?.lost(e.pointerId); }
// Pause, a hidden app, a lost window or a resize: the held item goes home (now: at once, no glide)
export function dragCancel(now = false) { live?.cancel(now); }

export function dragStep(dt: number) { live?.step(dt); }
export const dragBusy = () => !!live && live.busy();
// top false: what lies still (placed items under the loose ones); true: what moves, over everything else
export function drawDrag(x: CanvasRenderingContext2D, top: boolean) { live?.paint(x, top); }

// A picture for a draggable item, with its shadow baked twice: close under it, and wider and softer for when it's lifted
export interface DragPic { img: Pic; sh: Pic; up: Pic; w: number }
export async function makeDragPic(src: CanvasImageSource, w: number, h: number, dpr: number): Promise<DragPic> {
  const img = padded(src, w, h, Math.ceil(14 * dpr));
  return { img: await toPic(img), sh: await toPic(silhouette(img, 3 * dpr)), up: await toPic(silhouette(img, 9 * dpr)), w };
}
// Draws it at the pose; size is the picture's width in CSS pixels. The shadow drifts down and out as it rises
export function drawDragPic(x: CanvasRenderingContext2D, pic: DragPic, p: DragPose, size: number) {
  const q = size * p.k / pic.w, D = pic.img.width * q, E = pic.img.height * q, l = p.lift;
  const sx = p.x - D / 2, sy = p.y - E / 2;
  if (l < 1) { x.globalAlpha = G.sha * (1 - l); x.drawImage(pic.sh, sx, sy + 4, D, E); }
  if (l > 0) { x.globalAlpha = G.sha * .85 * l; x.drawImage(pic.up, sx + 3 * l, sy + 4 + 12 * l, D, E); }
  x.globalAlpha = 1;
  x.drawImage(pic.img, sx, sy, D, E);
}
