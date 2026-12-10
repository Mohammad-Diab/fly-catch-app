import { antKey, antTap } from "../ants/game";
import { bfTap } from "../butterflies/game";
import { findKey, findTap } from "../find/game";
import { catchFly, dodge, isAlive, isBee, leaving, registerCatch, type Fly } from "../flies/game";
import { puzzleKey } from "../puzzle/game";
import { shapesKey } from "../shapes/game";
import { glass } from "./dom";
import { dragCancel, dragDown, dragLost, dragPointer, dragUp } from "./drag";
import { scoreSwing } from "./flow";
import { beeAlert, combo } from "./hud";
import { CH, isCh } from "./levels";
import { miss } from "./miss";
import { handDrop, netToMouse, swat, swoop, syncCursor } from "./net";
import { sfx } from "./sound";
import { G } from "./state";
import { clamp } from "./utils";

// One finger at a time: a second finger, or a whole hand, while the first is still down does nothing
export function initPointer() {
  glass.addEventListener("pointerdown", e => {
    if (!e.isPrimary) return;
    G.usingMouse = e.pointerType === "mouse";
    sfx.init();
    if (!G.running) return;
    if ((e.target as Element).closest("button, .overlay.show")) return;
    const r = glass.getBoundingClientRect();
    if (dragDown(e, e.clientX - r.left, e.clientY - r.top)) { e.preventDefault(); return; }
    playTap(e.clientX - r.left, e.clientY - r.top, e.pointerType === "mouse");
  });
  glass.addEventListener("pointermove", e => {
    const r = glass.getBoundingClientRect();
    dragPointer(e, e.clientX - r.left, e.clientY - r.top);
    G.usingMouse = e.pointerType === "mouse";
    if (!G.usingMouse) { syncCursor(); return; }
    G.lastMouse = { x: e.clientX, y: e.clientY };
    G.mouseIn = true;
    G.overUI = !!(e.target as Element).closest("button, .overlay.show");
    netToMouse();
    syncCursor();
  });
  glass.addEventListener("pointerleave", () => { G.mouseIn = false; syncCursor(); });
  glass.addEventListener("pointerup", dragUp);
  glass.addEventListener("pointercancel", dragLost);
  glass.addEventListener("lostpointercapture", e => { if (e.target === glass) dragLost(e); });   // not a picture under the finger handing it to the glass
  addEventListener("blur", () => dragCancel());
  glass.addEventListener("contextmenu", e => e.preventDefault());
}

// A tap or click on the play area, or Space with the keyboard net (mouse: the net is on screen and swoops from it)
function playTap(px: number, py: number, mouse: boolean) {
  if (G.MODE === "find") { findTap(px, py); return; }
  if (G.MODE === "shapes" || G.MODE === "puzzle") return;   // a tap beside every picture: nothing to catch
  if (G.MODE === "ants") {
    if (G.antPick) return;
    const at = antTap(px, py);
    if (at) {
      handDrop(at, mouse);
      if (mouse) {
        G.swooping = true; syncCursor();
        setTimeout(() => { G.swooping = false; netToMouse(); syncCursor(); }, 620);
      }
    }
    return;
  }
  if (G.MODE === "butterflies") {
    const hit = bfTap(px, py);
    if (!hit) swoop(px, py, false, false);
    if (mouse) {
      G.swooping = true; syncCursor();
      setTimeout(() => { G.swooping = false; netToMouse(); syncCursor(); }, hit ? 1300 : 420);
    }
    sfx.swoosh();
    return;
  }
  const k = isCh() ? CH.reach : .35;
  const inReach = (f: Fly) => Math.hypot(f.x - px, f.y - py) <= G.NET_R + G.S * f.sc * k;
  const hits = G.flies.filter(f => !isBee(f) && (isAlive(f) || leaving(f)) && inReach(f));
  const beeHits = G.flies.filter(f => isBee(f) && (isAlive(f) || (leaving(f) && !f.dodged)) && inReach(f));

  if (isCh() && mouse) {
    swat();   // instant, as fast as touch
  } else {
    swoop(px, py, hits.length > 0, isCh());   // quick in challenge, lingers otherwise
    if (mouse) {
      G.swooping = true; syncCursor();
      setTimeout(() => { G.swooping = false; netToMouse(); syncCursor(); }, hits.length ? 900 : 420);
    }
  }
  sfx.swoosh();
  if (isCh()) scoreSwing(hits, px, py);
  if (hits.length) {
    sfx.caught();
    if (hits.length >= 2) combo(px, py, hits.length);
    hits.forEach(f => { catchFly(f); registerCatch(); });
  }
  // The alert is for a swing that hits only bees; a fly caught with a bee is still a good catch
  if (beeHits.length && !hits.length) {
    beeAlert(beeHits[0].x, beeHits[0].y);
    beeHits.forEach(f => dodge(f, px, py));
    miss.sayNow();
  }
}

// Keyboard play: the arrows (or WASD) move the net and Space or Enter catches; in "What does the ant want?"
// left and right pick a food in the bar, Space or Enter gives it, and 1-5 give a food straight away
export const KEY_DIR: Record<string, readonly [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] };
const keysDown = new Set<string>();
let keyLoop = 0;
const keyName = (e: KeyboardEvent) => e.key.length === 1 ? e.key.toLowerCase() : e.key;
const playingNow = () => G.running && !G.paused && !G.gameOver && !document.querySelector(".overlay.show");
function keyAim() {
  const r = glass.getBoundingClientRect();
  if (!G.lastMouse || !G.mouseIn) G.lastMouse = { x: r.left + r.width / 2, y: r.top + r.height * .62 };
  G.usingMouse = true; G.mouseIn = true; G.overUI = false;
  netToMouse(); syncCursor();
  return G.lastMouse;
}
function keyMove() {
  let t0 = performance.now();
  keyLoop = requestAnimationFrame(function go(t) {
    const dt = Math.min(.05, (t - t0) / 1000); t0 = t;
    let dx = 0, dy = 0;
    keysDown.forEach(k => { const d = KEY_DIR[k]; if (d) { dx += d[0]; dy += d[1]; } });
    if ((!dx && !dy) || !playingNow() || !G.lastMouse) { keyLoop = 0; return; }
    const r = glass.getBoundingClientRect(), v = G.MIN * .9 * dt / Math.hypot(dx, dy);
    G.lastMouse = { x: clamp(G.lastMouse.x + dx * v, r.left + 8, r.right - 8), y: clamp(G.lastMouse.y + dy * v, r.top + G.TOP_PAD, r.bottom - 8) };
    netToMouse();
    keyLoop = requestAnimationFrame(go);
  });
}
export function initKeys() {
  addEventListener("keydown", e => {
    if (e.ctrlKey || e.metaKey || e.altKey || !playingNow()) return;
    const k = keyName(e), act = k === " " || k === "Enter";
    if (act && document.activeElement?.closest?.("button, a")) return;   // a focused button keeps its own Space and Enter
    if (G.MODE === "find") {
      findKey(e, KEY_DIR[k], act);
      return;
    }
    if (G.MODE === "shapes") { shapesKey(e, KEY_DIR[k], act); return; }
    if (G.MODE === "puzzle") { puzzleKey(e, KEY_DIR[k], act); return; }
    if (G.MODE === "ants" && G.antPick) { antKey(e, k, act); return; }
    if (KEY_DIR[k]) {
      e.preventDefault();
      keyAim(); keysDown.add(k);
      if (!keyLoop) keyMove();
    } else if (act) {
      e.preventDefault();
      if (e.repeat) return;
      const m = keyAim(); sfx.init();
      const r = glass.getBoundingClientRect();
      playTap(m.x - r.left, m.y - r.top, true);
    }
  });
  addEventListener("keyup", e => keysDown.delete(keyName(e)));
  addEventListener("blur", () => keysDown.clear());
}
