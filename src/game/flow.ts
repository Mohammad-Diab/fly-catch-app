import { antClear, antStart } from "../ants/game";
import { bfClear, bfFlyAway, bfNewPart } from "../butterflies/game";
import { findClear, findStart } from "../find/game";
import { fill, isAlive, wiltFlower, type Fly } from "../flies/game";
import { openSection } from "../menu/sections";
import { puzzleClear, puzzleStart } from "../puzzle/game";
import { shapesClear, shapesStart } from "../shapes/game";
import { fitCards } from "../ui/cards";
import { holdLink } from "../ui/hold";
import { endScreen, flora, glass, hud, lvNum, startScreen } from "./dom";
import { dragCancel } from "./drag";
import { confetti, floatPoints, renderStars, renderStats } from "./hud";
import { T } from "./lang";
import { ALLOT, MULTI, TIME_PTS, isCh, sizePts } from "./levels";
import { measure } from "./measure";
import { miss } from "./miss";
import { netToMouse, syncCursor, syncNetArt } from "./net";
import { sfx } from "./sound";
import { G, type Mode } from "./state";
import { $, ar, clamp, num, rand } from "./utils";

// Starting a game, its end screens, pause, and back to the menu

export function finish(done = true) {
  if (G.gameOver) return;
  G.gameOver = true; G.running = false;
  document.body.classList.remove("playing");
  G.flies.forEach(f => { f.sip = false; wiltFlower(f.flower); f.flower = null; });
  bfFlyAway();
  syncCursor();
  for (const f of G.flies) {
    if (!isAlive(f)) continue;
    const dl = f.x, dr = G.W - f.x, dt = f.y, db = G.H - f.y, m = Math.min(dl, dr, dt, db);
    f.heading = m === dl ? Math.PI : m === dr ? 0 : m === dt ? -Math.PI / 2 : Math.PI / 2;
    f.heading += rand(-.3, .3);
    f.state = "exit"; f.flying = true;
  }
  if (isCh()) {
    const bonus = done ? Math.round(G.timeLeft) * TIME_PTS : 0;
    G.score += bonus;
    renderStats();
    done ? sfx.win() : sfx.timeUp();
    setTimeout(() => showChEnd(done, bonus), 1000);
  } else {
    sfx.win();
    setTimeout(showEnd, 1000);
  }
}

function showChEnd(done: boolean, bonus: number) {
  let best = 0;
  try { best = +(localStorage.getItem("flyCatch.best") ?? 0) || 0; } catch (e) {}
  const isNew = G.score > best;
  if (isNew) { try { localStorage.setItem("flyCatch.best", String(G.score)); } catch (e) {} }
  $("chTitle").textContent = done ? T("chDone") : T("timeUp");
  $("chScore").textContent = num(G.score);
  const bestEl = $("chBest");
  bestEl.textContent = isNew ? (best ? T("newRecord") : T("firstRecord")) : T("best", { n: num(best) });
  bestEl.classList.toggle("new", isNew);
  bestEl.hidden = !isNew && !best;   // no record yet and nothing scored: no "Best: 0"
  $("chAcc").textContent = T("pct", { n: num(G.swings ? G.goodSwings / G.swings * 100 : 0) });
  $("chStreak").textContent = num(G.bestStreak);
  $("chLevel").textContent = num(G.level + 1);
  $("chBonus").textContent = num(bonus);
  fitCards(); $("chEnd").classList.add("show");
  if (isNew) { sfx.newBest(); confetti($("chEnd")); }
}

function showEnd() {
  const msg = endScreen.querySelector<HTMLElement>("[data-i18n='allCaught'], [data-i18n='allBf'], [data-i18n='allAnts'], [data-i18n='allFound'], [data-i18n='allPlaced'], [data-i18n='allBuilt']")!;
  msg.dataset.i18n = G.MODE === "butterflies" ? "allBf" : G.MODE === "ants" ? "allAnts" : G.MODE === "find" ? "allFound" : G.MODE === "shapes" ? "allPlaced" : G.MODE === "puzzle" ? "allBuilt" : "allCaught"; msg.textContent = T(msg.dataset.i18n);
  fitCards(); endScreen.classList.add("show");
  confetti(endScreen);
  const ab = $("againBtn");
  ab.classList.remove("auto"); void ab.offsetWidth; ab.classList.add("auto");
  clearTimeout(G.endTimer);
  G.endTimer = setTimeout(() => startGame(G.MODE), 10000);
}

export function startGame(mode?: Mode) {
  if (typeof mode === "string") G.MODE = mode;
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();   // Space and Enter now play, not press the menu button again
  document.body.classList.toggle("challenge", isCh());
  document.body.dataset.mode = G.MODE;
  syncNetArt();
  sfx.init();
  clearTimeout(G.endTimer);
  G.gen++;
  G.flies.forEach(f => { if (f.voice) f.voice.stop(); });
  G.flies = []; G.pending = 0; G.beeFlowers = [];
  flora.innerHTML = ""; bfClear(); antClear(); findClear(); shapesClear(); puzzleClear();
  G.level = 0; G.caughtInLevel = 0;
  G.gameOver = false; G.running = true; G.paused = false; G.resumeQueue = [];
  glass.classList.remove("paused"); $("pauseScreen").classList.remove("show");
  document.body.classList.add("playing");
  lvNum.textContent = ar(1);
  miss.reset();
  renderStars(false);
  startScreen.classList.remove("show");
  endScreen.classList.remove("show");
  $("chEnd").classList.remove("show");
  $("againBtn").classList.remove("auto");
  G.clock = 0; G.timeLeft = ALLOT[0]; G.lowTick = -1; G.lastKind = "fly";
  G.score = 0; G.streak = 0; G.bestStreak = 0; G.swings = 0; G.goodSwings = 0;
  renderStats();
  measure();
  G.overUI = false; netToMouse(); syncCursor();   // show the net at the mouse right away
  if (G.MODE === "butterflies") bfNewPart(); else if (G.MODE === "ants") antStart(); else if (G.MODE === "find") findStart(); else if (G.MODE === "shapes") shapesStart(); else if (G.MODE === "puzzle") puzzleStart(); else fill();
}

// Challenge: points for a swing, with its catches (none is a miss)
export function scoreSwing(hits: Fly[], px: number, py: number) {
  G.swings++;
  if (hits.length) {
    // Speed bonus: ×2 within 1s of appearing, down to ×1 at 4s
    const base = hits.reduce((a, f) =>
      a + 100 * sizePts(f.sc) * (1 + clamp((4 - (G.clock - (f.born ?? G.clock))) / 3, 0, 1)), 0);
    const pts = Math.round(base * MULTI[Math.min(5, hits.length)] * Math.min(3, 1 + .1 * G.streak) / 10) * 10;
    G.score += pts; G.streak++; G.goodSwings++;
    G.bestStreak = Math.max(G.bestStreak, G.streak);
    floatPoints(px, py, pts, hits.length >= 2);
  } else {
    G.streak = 0;
  }
  renderStats();
}

// Back to start from any end screen; cancels auto-restart
function goStart() {
  clearTimeout(G.endTimer);
  endScreen.classList.remove("show");
  $("chEnd").classList.remove("show");
  $("againBtn").classList.remove("auto");
  if (G.MODE === "find") findClear();   // the picture would stay behind the menu
  if (G.MODE === "shapes") shapesClear();
  if (G.MODE === "puzzle") puzzleClear();
  G.MODE = "kids"; document.body.classList.remove("challenge"); document.body.dataset.mode = G.MODE; syncNetArt();
  G.level = 0; G.caughtInLevel = 0; lvNum.textContent = ar(1); renderStars(false);
  startScreen.classList.add("show");
  openSection("");   // the home page itself, not the section the game was in
}

// The buttons that start a game or go back to the menu
export function initPlayButtons() {
  startScreen.querySelectorAll<HTMLAnchorElement>(".plink").forEach(holdLink);

  $("startBtn").addEventListener("click", () => startGame("kids"));
  $("challengeBtn").addEventListener("click", () => startGame("challenge"));
  // Tapping the menu fly catches it and starts the kids game, the most natural thing a toddler will try
  $("heroFly").addEventListener("click", () => {
    const hero = $("heroFly");
    if (hero.classList.contains("tapped")) return;
    sfx.init(); sfx.caught();
    hero.classList.add("tapped");
    setTimeout(() => { hero.classList.remove("tapped"); startGame("kids"); }, 420);
  });
  $("againBtn").addEventListener("click", () => startGame(G.MODE));
  $("beesBtn").addEventListener("click", () => startGame("bees"));
  $("bfBtn").addEventListener("click", () => { G.bfPick = false; startGame("butterflies"); });
  $("bfPickBtn").addEventListener("click", () => { G.bfPick = true; startGame("butterflies"); });
  $("antBtn").addEventListener("click", () => { G.antPick = false; startGame("ants"); });
  $("antPickBtn").addEventListener("click", () => { G.antPick = true; startGame("ants"); });
  $("findBtn").addEventListener("click", () => startGame("find"));
  $("shapeBtn").addEventListener("click", () => startGame("shapes"));
  $("puzzleBtn").addEventListener("click", () => startGame("puzzle"));
  $("chAgain").addEventListener("click", () => startGame("challenge"));
  $("chMenu").addEventListener("click", goStart);
  $("kidsMenu").addEventListener("click", goStart);
}

// ================= Pause =================
export function pauseGame() {
  if (!G.running || G.paused) return;
  G.paused = true;
  dragCancel(true);
  glass.classList.add("paused");
  fitCards(); $("pauseScreen").classList.add("show");
  syncCursor();
  setTimeout(() => $("resumeBtn").focus({ preventScroll: true }), 50);
}
function resumeGame() {
  if (!G.paused) return;
  G.paused = false;
  glass.classList.remove("paused");
  $("pauseScreen").classList.remove("show");
  G.flies.forEach(f => { f.vl = -1; });   // restore buzzing
  G.resumeQueue.splice(0).forEach((fn, i) => setTimeout(fn, 300 + i * 350));
  syncCursor();
}
function quitGame() {   // back to start mid-game
  G.paused = false; G.resumeQueue = [];
  glass.classList.remove("paused");
  $("pauseScreen").classList.remove("show");
  G.gen++; G.pending = 0;
  G.flies.forEach(f => { if (f.voice) f.voice.stop(); });
  G.flies = []; G.beeFlowers = []; flora.innerHTML = ""; bfClear(); antClear(); findClear(); shapesClear(); puzzleClear();
  G.running = false; G.gameOver = true;
  document.body.classList.remove("playing");
  syncCursor(); goStart();
}
export function initPause() {
  // While a card is open only its own buttons can be reached: the HUD behind it and the closed cards are inert (no Tab, no Space)
  const overlays = [...document.querySelectorAll<HTMLElement>(".overlay")];
  const syncInert = () => {
    hud.inert = overlays.some(o => o.classList.contains("show"));
    overlays.forEach(o => { o.inert = !o.classList.contains("show"); });
  };
  const inertWatch = new MutationObserver(syncInert);
  overlays.forEach(o => inertWatch.observe(o, { attributes: true, attributeFilter: ["class"] }));
  syncInert();
  $("pauseBtn").addEventListener("click", () => {
    $("pauseBtn").classList.remove("pop"); void $("pauseBtn").offsetWidth; $("pauseBtn").classList.add("pop");
    pauseGame();
  });
  $("resumeBtn").addEventListener("click", resumeGame);
  $("quitBtn").addEventListener("click", quitGame);
  addEventListener("keydown", e => {
    if (e.key !== "Escape" && e.key !== "p" && e.key !== "P") return;
    if (G.paused) resumeGame(); else pauseGame();
  });
}
export function watchHidden() {
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { dragCancel(true); pauseGame(); sfx.suspend(); } else sfx.resume();
  });
}
