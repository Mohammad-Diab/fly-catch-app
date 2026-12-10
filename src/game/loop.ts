import { antScale, antStep, type Ant, type Food } from "../ants/game";
import { drawAnt, drawFood } from "../ants/look";
import { bfStep } from "../butterflies/game";
import { drawBug, drawGarden, drawSlot, gardenGone } from "../butterflies/look";
import { findStep } from "../find/game";
import { isBee, step } from "../flies/game";
import { drawBeeFlower, drawFlier, flowerGone } from "../flies/look";
import { drawIcons } from "../menu/icons";
import { moveMenu, resetMenu } from "../menu/motion";
import { bake, moveClouds, updateLight } from "../render/sky";
import { lowerQuality } from "../render/sprites";
import { drawPuzzle, drawPuzzleTop, puzzleStep } from "../puzzle/game";
import { drawShapes, shapesStep } from "../shapes/game";
import { stage, startScreen } from "./dom";
import { drawDrag, dragBusy, dragStep } from "./drag";
import { finish } from "./flow";
import { renderTime } from "./hud";
import { isCh } from "./levels";
import { measure } from "./measure";
import { sfx } from "./sound";
import { G } from "./state";
import { clamp } from "./utils";

// Food on the ground lies under every ant; an ant and the food it carries are drawn nearer the front the lower they walk
function drawAnts(x: CanvasRenderingContext2D) {
  const z = G.A * .5;
  for (const f of G.foods) if (!f.carried) drawFood(x, f, z, antScale(f.y) * (f.s ?? 1));
  const near: [number, Ant | Food][] = [...G.ants.map((a): [number, Ant] => [Math.round(a.y), a]), ...G.foods.filter(f => f.carried).map((f): [number, Food] => [Math.round(f.ant!.y) + 2, f])];
  near.sort((p, q) => p[0] - q[0]);
  for (const [, o] of near) {
    if ("food" in o) drawAnt(x, o, G.A, antScale(o.y));
    else drawFood(x, o, z, antScale(o.ant!.y) * .85 * (o.s ?? 1));
  }
}
function drawStage() {
  if (!stage.begin(G.flies.length > 0 || G.beeFlowers.length > 0 || G.bugs.length > 0 || G.garden.length > 0 || G.ants.length > 0 || G.foods.length > 0 || dragBusy())) return;
  const x = stage.x, d = stage.dpr, sha = G.sha;
  for (const fl of G.beeFlowers) drawBeeFlower(x, fl);
  for (const fl of G.garden) if (!gardenGone(fl)) drawGarden(x, fl);
  for (const fl of G.garden) if (fl.slotAt) drawSlot(x, fl.k, fl.slotAt.x, fl.slotAt.y, G.B * .9, fl.t);
  for (const b of G.bugs) drawBug(x, b, sha);
  if (G.ants.length || G.foods.length) drawAnts(x);
  if (G.MODE === "shapes") drawShapes(x);
  if (G.MODE === "puzzle") drawPuzzle(x);
  drawDrag(x, false);
  for (const f of G.flies) if (!f.top) drawFlier(x, f, G.S * f.sc, sha, d);
  for (const f of G.flies) if (f.top) drawFlier(x, f, G.S * f.sc, sha, d);   // a caught fly stays in front
  drawDrag(x, true);
  if (G.MODE === "puzzle") drawPuzzleTop(x);
}
let last = 0, lastLight = 0;
const FLY_BUZZ = .024;   // single fly volume
const BEE_BUZZ = .0113;   // tuned 25% clearer than one fly
const BF_FLUTTER = .03;   // about a third of one fly on a laptop speaker
const PAN_MAX  = .7;   // never fully in one ear, to protect kids' ears on headphones
// A device that stays under 40 frames a second for 3 seconds of play draws its canvases at fewer pixels
let slow = 0;
function watchSpeed(gap: number) {
  if (!(gap > 0) || gap > .5) return;   // the first frame, or back from a pause
  slow = gap > 1 / 40 ? slow + gap : Math.max(0, slow - gap);
  if (slow > 3) { slow = 0; if (lowerQuality()) { measure(); bake(); } }
}
// The start menu runs at about 30 frames a second: its slow sways and flaps look the same, at half the work or less
let menuAt = -1, menuLast = 0, cloudDt = 0;
// At most 60 frames a second: a 90, 120 or 144 Hz screen skips frames, so the slow flies and butterflies cost half the work there
const STEP = 1000 / 60;
let due = 0;
function frame(t: number) {
  if (t < due - 2) { requestAnimationFrame(frame); return; }
  due = t - due > STEP ? t + STEP - 2 : due + STEP;
  const gap = (t - last) / 1000, dt = Math.min(.05, gap || 0);
  last = t;
  const menu = !document.hidden && startScreen.classList.contains("show");
  if (menu && menuAt < 0) menuAt = t;
  if (!menu && menuAt >= 0) { menuAt = -1; resetMenu(); }
  const menuTick = menu && t - menuLast >= 1000 / 30 - 4;   // a bit early, so a 60 Hz screen still gets every other frame
  if (G.running && !G.paused && !document.hidden) watchSpeed(gap);
  if (G.running && !G.paused && !document.hidden) {
    G.clock += dt;
    if (isCh()) {
      G.timeLeft -= dt;
      const sec = Math.ceil(G.timeLeft);
      if (sec <= 5 && sec > 0 && sec !== G.lowTick) { G.lowTick = sec; sfx.tick(); }
      renderTime();
      if (G.timeLeft <= 0) { G.timeLeft = 0; renderTime(); finish(false); }
    }
  }
  if (!G.paused && !document.hidden && G.flies.length) step(dt);
  if (!G.paused && !document.hidden && (G.bugs.length || G.bfFlowers.length)) bfStep(dt);
  if (!G.paused && !document.hidden && G.MODE === "ants" && (G.running || G.ants.length)) antStep(dt);
  if (!G.paused && !document.hidden && G.MODE === "find" && G.running) findStep(dt);
  if (!G.paused && !document.hidden && G.MODE === "shapes") shapesStep(dt);
  if (!G.paused && !document.hidden && G.MODE === "puzzle") puzzleStep(dt);
  if (!G.paused && !document.hidden) dragStep(dt);
  if (!G.paused && !document.hidden) {
    cloudDt += dt;
    if (!menu || menuTick) { moveClouds(cloudDt); cloudDt = 0; }
    for (const fl of G.beeFlowers) fl.t += dt;
    for (const fl of G.garden) fl.t += dt;
  }
  if (G.beeFlowers.some(flowerGone)) G.beeFlowers = G.beeFlowers.filter(fl => !flowerGone(fl));
  if (t - lastLight > 100) { lastLight = t; updateLight(); }   // 10 times a second is enough
  if (!document.hidden && (!G.paused || stage.dirty)) drawStage();
  if (menuTick) { menuLast = t; drawIcons(t / 1000); moveMenu((t - menuAt) / 1000); }
  // Per insect: pan follows position, bigger ones slightly louder
  for (const f of G.flies) {
    if (!f.voice) continue;
    const moving = f.state === "fly" || f.state === "exit";
    let lv = G.paused ? 0 : isBee(f) ? (moving ? BEE_BUZZ : f.sip ? BEE_BUZZ * .4 : 0) : (moving ? FLY_BUZZ : 0);
    lv *= Math.sqrt(f.sc);
    const p = clamp((f.x / G.W) * 2 - 1, -1, 1) * PAN_MAX;
    if (Math.abs(lv - f.vl) > .0005 || Math.abs(p - f.vp) > .02) { f.vl = lv; f.vp = p; f.voice.set(lv, p); }
  }
  // Butterflies flutter softly while flying, faster when scared or carried, and go quiet on their flower
  for (const b of G.bugs) {
    if (!b.voice) continue;
    const fast = b.flee, still = b.state === "rest";
    const lv = G.paused || still ? 0 : BF_FLUTTER * Math.sqrt(b.size / G.B) * (b.state === "toFlower" ? .7 : 1);
    const p = clamp((b.x / G.W) * 2 - 1, -1, 1) * PAN_MAX, r = fast ? 7 : 2.9;
    if (Math.abs(lv - b.vl) > .0005 || Math.abs(p - b.vp) > .02 || r !== b.vr) { b.vl = lv; b.vp = p; b.vr = r; b.voice.set(lv, p, r); }
  }
  requestAnimationFrame(frame);
}
export function startLoop() {
  requestAnimationFrame(frame);
}
