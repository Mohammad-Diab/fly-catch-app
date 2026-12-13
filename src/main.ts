import { initAnts } from "./ants/game";
import { initButterflies } from "./butterflies/game";
import { initFind } from "./find/game";
import { keepFliesIn } from "./flies/game";
import { glass, stage } from "./game/dom";
import { dragCancel } from "./game/drag";
import { initPause, initPlayButtons, watchHidden } from "./game/flow";
import { renderStars } from "./game/hud";
import { initKeys, initPointer } from "./game/input";
import { firstLang, loadLangs } from "./game/lang";
import { startLoop } from "./game/loop";
import { measure } from "./game/measure";
import { initNet, syncNetArt } from "./game/net";
import { G } from "./game/state";
import { fillIcons, initMenu } from "./menu/sections";
import { initSky } from "./render/sky";
import { initPuzzle, puzzleInfo } from "./puzzle/game";
import { initShapes, shapesForceOut, shapesInfo, shapesOutCheck, shapesSample } from "./shapes/game";
import { scenesInfo } from "./shapes/scenes";
import { initCards } from "./ui/cards";
import { initInstall } from "./ui/install";
import { initNews } from "./ui/news";
import { applyLang, initSettings, initTheme } from "./ui/settings";

declare global {
  interface Window {
    GAME_VERSION: string;
    __fc?: object;
  }
}

// Bump on every release and keep in sync with VERSION in sw.js, or installed apps stay on the old one
const VERSION = "2.0.0";
window.GAME_VERSION = VERSION;
console.info("Fly Catcher v" + VERSION);
// Development only: bump BUILD here and --build in style.css on every change, so a stale file shows its old number
const BUILD = 144;
const css = getComputedStyle(document.documentElement).getPropertyValue("--build").trim();
const dev = location.protocol === "file:" || /^(localhost|127\.\d+\.\d+\.\d+|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(location.hostname);   // this computer or the home network
document.querySelectorAll(".ver").forEach(e => { e.textContent = "v" + VERSION + (dev ? ` · js ${BUILD} · css ${css || "?"}` : ""); });

G.lang = firstLang();
const langReady = loadLangs();
fillIcons();
initTheme();
initButterflies();
initAnts();
initFind();
initShapes();
initPuzzle();
initMenu();
initNet();
initPointer();
initPlayButtons();
initNews();
initInstall(VERSION);
initPause();
initKeys();
initSettings();
langReady.then(applyLang);
initSky();
if (dev) window.__fc = { flies: () => G.flies, bugs: () => G.bugs, ants: () => G.ants, foods: () => G.foods, find: () => G.findThings, decos: () => G.findDecos, shapes: shapesInfo, shapeSample: shapesSample, shapeOutCheck: shapesOutCheck, shapeForceOut: shapesForceOut, shapeScenes: scenesInfo, puzzle: puzzleInfo, glass, stage };
startLoop();
watchHidden();
initCards();
addEventListener("resize", () => { dragCancel(true); measure(); keepFliesIn(); });

document.body.dataset.mode = G.MODE;
syncNetArt();
measure();
renderStars(false);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
