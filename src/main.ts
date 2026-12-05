// @ts-nocheck   (legacy code, typed piece by piece as it moves into its own modules)
import { ANT_SVG, FOODS } from "./ants/art";
import { antClear, antKey, antScale, antStart, antStep, antTap, initAnts } from "./ants/game";
import { drawAnt, drawFood } from "./ants/look";
import { BF_COLORS, butterflySVG, gardenFlowerSVG } from "./butterflies/art";
import { bfClear, bfFlyAway, bfNewPart, bfStep, bfTap, initButterflies } from "./butterflies/game";
import { drawBug, drawGarden, drawSlot, gardenGone } from "./butterflies/look";
import { LADYBUG_SVG } from "./find/art";
import { findClear, findKey, findStart, findStep, findTap, initFind } from "./find/game";
import { FLY_SVG } from "./flies/art";
import { catchFly, dodge, fill, initFlies, isAlive, isBee, leaving, registerCatch, step, wiltFlower } from "./flies/game";
import { drawBeeFlower, drawFlier, flowerGone, wingsAt } from "./flies/look";
import { endScreen, flora, glass, hud, lvNum, muteBtn, stage, startScreen } from "./game/dom";
import { beeAlert, combo, confetti, floatPoints, renderStars, renderStats, renderTime } from "./game/hud";
import { STR, T, chooseLang, firstLang, loadLangs, nextLang } from "./game/lang";
import { ALLOT, CH, MULTI, TIME_PTS, isCh, sizePts } from "./game/levels";
import { bounds, measure } from "./game/measure";
import { miss } from "./game/miss";
import { handDrop, initNet, netToMouse, swat, swoop, syncCursor, syncNetArt } from "./game/net";
import { sfx } from "./game/sound";
import { G } from "./game/state";
import { CUP_SVG, ICONS, ICON_SPK, THEME_ICO } from "./game/svg";
import { $, ar, clamp, num, rand } from "./game/utils";
import { addIcon, antLook, butterflyLook, drawIcons, flierLook } from "./menu/icons";
import { moveMenu, resetMenu } from "./menu/motion";
import { calm } from "./render/motion";
import { bakeScenery, watchColours } from "./render/scenery";
import { lowerQuality } from "./render/sprites";
import { fitCards, initCards } from "./ui/cards";
import { holdButton, holdLink } from "./ui/hold";
import { initInstall } from "./ui/install";
import { initNews } from "./ui/news";
(() => {
  // Bump on every release and keep in sync with VERSION in sw.js, or installed apps stay on the old one
  const VERSION = "2.0.0-beta.12";
  window.GAME_VERSION = VERSION;
  console.info("Fly Catcher v" + VERSION);
  // Development only: bump BUILD here and --build in style.css on every change, so a stale file shows its old number
  const BUILD = 117;
  const css = getComputedStyle(document.documentElement).getPropertyValue("--build").trim();
  const dev = location.protocol === "file:" || /^(localhost|127\.\d+\.\d+\.\d+|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(location.hostname);   // this computer or the home network
  document.querySelectorAll(".ver").forEach(e => { e.textContent = "v" + VERSION + (dev ? ` · js ${BUILD} · css ${css || "?"}` : ""); });

  // ================= Languages =================
  G.lang = firstLang();
  const langReady = loadLangs();

  // ================= Elements =================
  $("heroFly").innerHTML = FLY_SVG;
  document.querySelectorAll("[data-ico]").forEach(e => { if (ICONS[e.dataset.ico]) e.innerHTML = ICONS[e.dataset.ico]; });
  // Day, night, or as the device is set (auto); kept on this device
  const THEMES = ["auto", "light", "dark"];
  let theme = "auto";
  try { const t = localStorage.getItem("flyCatch.theme"); if (THEMES.includes(t)) theme = t; } catch (e) {}
  const setTheme = () => { if (theme === "auto") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = theme; };
  setTheme();


  // ================= Flies =================
  initFlies({ finish });

  // ================= Butterfly garden =================
  initButterflies({ finish });

  // ================= Feed the ants =================
  initAnts({ finish });
  initFind({ finish });
  // The menu's moving pictures: drawn on canvases (src/menu/icons.ts)
  const heroShadow = { dy: 12, blur: 10, color: "rgba(0,0,0,.16)" }, icoShadow = { dy: 3, blur: 2, color: "rgba(0,0,0,.2)" };
  addIcon($("heroFly"), flierLook("fly"), heroShadow);
  addIcon($("startBtn").querySelector(".ico"), flierLook("fly"), icoShadow);
  addIcon($("beesBtn").querySelector(".ico"), flierLook("bee"), icoShadow);
  addIcon($("bfBtn").querySelector(".ico"), butterflyLook(BF_COLORS[1]), icoShadow);
  addIcon($("antBtn").querySelector(".ico"), antLook, icoShadow);

  // ================= Menu sections =================
  // Play, Think and Challenge. Phones show three doors, each opening its section; bigger screens show every section as a shelf
  const cats = $("cats"), menuCard = startScreen.querySelector(".card");
  const PEEKS = { fly: () => wingsAt("fly", .5), bee: () => wingsAt("bee", .5), butterfly: () => butterflySVG(BF_COLORS[1]), ant: () => ANT_SVG,
    flower: () => gardenFlowerSVG(BF_COLORS[0], 0), food: () => FOODS[2], cup: () => CUP_SVG, ladybug: () => LADYBUG_SVG };
  cats.querySelectorAll("[data-peek]").forEach(e => { e.innerHTML = PEEKS[e.dataset.peek](); });
  cats.style.setProperty("--most", Math.max(...[...cats.querySelectorAll(".tiles")].map(t => t.children.length)));
  function openSection(k, keys = false) {
    const was = cats.dataset.open;
    if (k) cats.dataset.open = k; else delete cats.dataset.open;
    cats.querySelectorAll(".cat").forEach(c => c.classList.toggle("open", c.dataset.cat === k));
    menuCard.classList.toggle("in-room", !!k);
    measure();
    if (!keys) return;
    const to = k ? cats.querySelector(`.cat.open .tile`) : cats.querySelector(`.door[data-cat="${was}"]`);
    to?.focus({ preventScroll: true });
  }
  cats.addEventListener("click", e => {
    const door = e.target.closest(".door"), back = e.target.closest(".room-back");
    if (!door && !back) return;
    sfx.init(); sfx.uiOn();
    openSection(door ? door.dataset.cat : "", e.detail === 0);
  });
  addEventListener("keydown", e => {
    if (e.key !== "Escape" || !startScreen.classList.contains("show") || !cats.dataset.open || !menuCard.classList.contains("doors")) return;
    e.stopImmediatePropagation();
    openSection("", true);
  }, true);
  // Shelves need room to show everything without scrolling; without it, or on a phone, the doors
  function menuKind(shelves) {
    menuCard.classList.toggle("shelves", shelves);
    menuCard.classList.toggle("doors", !shelves);
    menuCard.classList.toggle("side", shelves && innerWidth > innerHeight * 1.15);   // shelves beside the title on wide screens
  }

  // ================= Net =================
  initNet();

  // ================= UI =================
  function finish(done = true) {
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

  function showChEnd(done, bonus) {
    let best = 0;
    try { best = +localStorage.getItem("flyCatch.best") || 0; } catch (e) {}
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
    const msg = endScreen.querySelector("[data-i18n='allCaught'], [data-i18n='allBf'], [data-i18n='allAnts'], [data-i18n='allFound']");
    msg.dataset.i18n = G.MODE === "butterflies" ? "allBf" : G.MODE === "ants" ? "allAnts" : G.MODE === "find" ? "allFound" : "allCaught"; msg.textContent = T(msg.dataset.i18n);
    fitCards(); endScreen.classList.add("show");
    confetti(endScreen);
    const ab = $("againBtn");
    ab.classList.remove("auto"); void ab.offsetWidth; ab.classList.add("auto");
    clearTimeout(G.endTimer);
    G.endTimer = setTimeout(() => startGame(G.MODE), 10000);
  }

  function startGame(mode) {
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
    flora.innerHTML = ""; bfClear(); antClear(); findClear();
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
    if (G.MODE === "butterflies") bfNewPart(); else if (G.MODE === "ants") antStart(); else if (G.MODE === "find") findStart(); else fill();
  }

  // ================= Input =================
  // One finger at a time: a second finger, or a whole hand, while the first is still down does nothing
  glass.addEventListener("pointerdown", e => {
    if (!e.isPrimary) return;
    G.usingMouse = e.pointerType === "mouse";
    sfx.init();
    if (!G.running) return;
    if (e.target.closest("button, .overlay.show")) return;
    const r = glass.getBoundingClientRect();
    playTap(e.clientX - r.left, e.clientY - r.top, e.pointerType === "mouse");
  });
  // A tap or click on the play area, or Space with the keyboard net (mouse: the net is on screen and swoops from it)
  function playTap(px, py, mouse) {
    if (G.MODE === "find") { findTap(px, py); return; }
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
    const inReach = f => Math.hypot(f.x - px, f.y - py) <= G.NET_R + G.S * f.sc * k;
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
    if (isCh()) {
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

  glass.addEventListener("pointermove", e => {
    G.usingMouse = e.pointerType === "mouse";
    if (!G.usingMouse) { syncCursor(); return; }
    G.lastMouse = { x: e.clientX, y: e.clientY };
    G.mouseIn = true;
    G.overUI = !!e.target.closest("button, .overlay.show");
    netToMouse();
    syncCursor();
  });
  glass.addEventListener("pointerleave", () => { G.mouseIn = false; syncCursor(); });
  glass.addEventListener("contextmenu", e => e.preventDefault());

  startScreen.querySelectorAll(".plink, .credit a").forEach(holdLink);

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
  $("chAgain").addEventListener("click", () => startGame("challenge"));
  // ================= What's new =================
  initNews({ startGame });

  // ================= Install as app =================
  initInstall(VERSION);

  // ================= Pause =================
  function pauseGame() {
    if (!G.running || G.paused) return;
    G.paused = true;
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
    G.flies = []; G.beeFlowers = []; flora.innerHTML = ""; bfClear(); antClear(); findClear();
    G.running = false; G.gameOver = true;
    document.body.classList.remove("playing");
    syncCursor(); goStart();
  }
  // While a card is open only its own buttons can be reached: the HUD behind it and the closed cards are inert (no Tab, no Space)
  const overlays = [...document.querySelectorAll(".overlay")];
  function syncInert() {
    hud.inert = overlays.some(o => o.classList.contains("show"));
    overlays.forEach(o => { o.inert = !o.classList.contains("show"); });
  }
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

  // Keyboard play: the arrows (or WASD) move the net and Space or Enter catches; in "What does the ant want?"
  // left and right pick a food in the bar, Space or Enter gives it, and 1-5 give a food straight away
  const KEY_DIR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] };
  const keysDown = new Set();
  let keyLoop = 0;
  const keyName = e => e.key.length === 1 ? e.key.toLowerCase() : e.key;
  const playingNow = () => G.running && !G.paused && !G.gameOver && !document.querySelector(".overlay.show");
  function keyAim() {
    const r = glass.getBoundingClientRect();
    if (!G.lastMouse || !G.mouseIn) G.lastMouse = { x: r.left + r.width / 2, y: r.top + r.height * .62 };
    G.usingMouse = true; G.mouseIn = true; G.overUI = false;
    netToMouse(); syncCursor();
  }
  function keyMove() {
    let t0 = performance.now();
    keyLoop = requestAnimationFrame(function go(t) {
      const dt = Math.min(.05, (t - t0) / 1000); t0 = t;
      let dx = 0, dy = 0;
      keysDown.forEach(k => { const d = KEY_DIR[k]; if (d) { dx += d[0]; dy += d[1]; } });
      if ((!dx && !dy) || !playingNow()) { keyLoop = 0; return; }
      const r = glass.getBoundingClientRect(), v = G.MIN * .9 * dt / Math.hypot(dx, dy);
      G.lastMouse = { x: clamp(G.lastMouse.x + dx * v, r.left + 8, r.right - 8), y: clamp(G.lastMouse.y + dy * v, r.top + G.TOP_PAD, r.bottom - 8) };
      netToMouse();
      keyLoop = requestAnimationFrame(go);
    });
  }
  addEventListener("keydown", e => {
    if (e.ctrlKey || e.metaKey || e.altKey || !playingNow()) return;
    const k = keyName(e), act = k === " " || k === "Enter";
    if (act && document.activeElement?.closest?.("button, a")) return;   // a focused button keeps its own Space and Enter
    if (G.MODE === "find") {
      findKey(e, KEY_DIR[k], act);
      return;
    }
    if (G.MODE === "ants" && G.antPick) { antKey(e, k, act); return; }
    if (KEY_DIR[k]) {
      e.preventDefault();
      keyAim(); keysDown.add(k);
      if (!keyLoop) keyMove();
    } else if (act) {
      e.preventDefault();
      if (e.repeat) return;
      keyAim(); sfx.init();
      const r = glass.getBoundingClientRect();
      playTap(G.lastMouse.x - r.left, G.lastMouse.y - r.top, true);
    }
  });
  addEventListener("keyup", e => keysDown.delete(keyName(e)));
  addEventListener("blur", () => keysDown.clear());

  // Back to start from any end screen; cancels auto-restart
  function goStart() {
    clearTimeout(G.endTimer);
    endScreen.classList.remove("show");
    $("chEnd").classList.remove("show");
    $("againBtn").classList.remove("auto");
    if (G.MODE === "find") findClear();   // the picture would stay behind the menu
    G.MODE = "kids"; document.body.classList.remove("challenge"); document.body.dataset.mode = G.MODE; syncNetArt();
    G.level = 0; G.caughtInLevel = 0; lvNum.textContent = ar(1); renderStars(false);
    startScreen.classList.add("show");
    openSection("");   // the home page itself, not the section the game was in
  }
  $("chMenu").addEventListener("click", goStart);
  $("kidsMenu").addEventListener("click", goStart);

  function applyLang() {
    const html = document.documentElement;
    html.lang = G.lang; html.dir = T("dir") || "ltr";
    document.title = T("title");
    document.querySelector('meta[name="apple-mobile-web-app-title"]').content = T("title");
    document.querySelectorAll("[data-i18n]").forEach(e => { e.textContent = T(e.dataset.i18n); });
    document.querySelectorAll("[data-i18n-aria]").forEach(e => e.setAttribute("aria-label", T(e.dataset.i18nAria)));
    document.querySelectorAll("[data-i18n-title]").forEach(e => { e.title = T(e.dataset.i18nTitle); });
    const next = nextLang();
    $("langBtn").hidden = !next || next === G.lang;
    if (next) { $("langBtn").textContent = STR[next].langName; $("langBtn").setAttribute("lang", next); }
    lvNum.textContent = ar(G.level + 1);
    renderTheme(); renderMute(); renderStats(); measure();
  }
  function renderTheme() {
    $("themeBtn").innerHTML = `<i class="cico">${THEME_ICO[theme]}</i><span>${T({ auto: "themeAuto", light: "themeLight", dark: "themeDark" }[theme])}</span>`;
  }
  holdButton($("themeBtn"), () => {
    const sys = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light", other = sys === "dark" ? "light" : "dark";
    theme = theme === "auto" ? other : theme === other ? sys : "auto";   // the first press always changes what you see
    try { localStorage.setItem("flyCatch.theme", theme); } catch (e) {}
    setTheme(); renderTheme();
  });
  holdButton($("langBtn"), () => {
    chooseLang(nextLang());
    applyLang();
  });

  muteBtn.innerHTML = ICON_SPK;
  function renderMute() {
    muteBtn.classList.toggle("off", G.muted);
    muteBtn.setAttribute("aria-pressed", String(G.muted));
    muteBtn.setAttribute("aria-label", G.muted ? T("unmute") : T("mute"));
  }
  muteBtn.addEventListener("click", () => {
    sfx.init();
    G.muted = !G.muted;
    renderMute();
    muteBtn.classList.remove("pop"); void muteBtn.offsetWidth; muteBtn.classList.add("pop");
    if (G.muted) {
      sfx.uiOff();   // play the tone before muting so it's heard
      setTimeout(() => { if (G.muted) sfx.setMuted(true); }, 180);
    } else {
      sfx.setMuted(false);
      sfx.uiOn();
    }
  });
  renderMute();
  langReady.then(applyLang);

  // ================= Clouds and lighting =================
  const sunEl = document.querySelector(".sun"), cloudEls = [...document.querySelectorAll(".cloud")];
  const haloEl = $("halo"), shadeEl = $("shade"), streaksEl = document.querySelector(".streaks");
  const CLOUD_PX_S = [28, 20];   // fixed px/s; the first crosses the sun, the second is slower for depth
  const CLOUD_START = [20, 70];   // seconds already drifted when the page opens, so they start apart
  const DIM_MAX = .22;   // max scenery dimming (~20%)
  let cloudW = [], cloudX = [0, 0], cloudT = 0, sunBox = null, cloudBoxes = [];
  function tuneClouds() {
    cloudW = cloudEls.map(c => c.offsetWidth);
    sunBox = sunEl.getBoundingClientRect(); cloudBoxes = cloudEls.map(c => c.getBoundingClientRect());   // only change on resize
    const sr = sunEl.getBoundingClientRect(), gr = glass.getBoundingClientRect(), d = sr.width * 3.2;
    haloEl.style.width = haloEl.style.height = d + "px";
    haloEl.style.transform = `translate(${sr.left - gr.left + sr.width / 2 - d / 2}px,${sr.top - gr.top + sr.height / 2 - d / 2}px)`;
  }
  // Actual cloud shape: capsule plus two circles
  function cloudShapes(r) {
    const w = r.width, h = r.height, d1 = .48 * w, d2 = .36 * w;
    return [
      { t: 0, x: r.left, y: r.top, w, h },
      { t: 1, cx: r.left + .14 * w + d1 / 2, cy: r.top + h * .7 - d1 / 2, r: d1 / 2 },
      { t: 1, cx: r.left + w * .84 - d2 / 2, cy: r.top + h * .76 - d2 / 2, r: d2 / 2 },
    ];
  }
  function inShape(px, py, s) {
    if (s.t) return (px - s.cx) ** 2 + (py - s.cy) ** 2 <= s.r * s.r;
    const rr = s.h / 2, qx = clamp(px, s.x + rr, s.x + s.w - rr);
    return (px - qx) ** 2 + (py - (s.y + rr)) ** 2 <= rr * rr;
  }
  let dimNow = -1, sha = .28;
  function sunCover() {   // fraction of the sun disc covered (0 to 1)
    const sr = sunBox, R = sr.width / 2, cx = sr.left + R, cy = sr.top + R;
    const sh = cloudBoxes.flatMap((r, i) => cloudShapes({ left: r.left + cloudX[i], top: r.top, width: r.width, height: r.height }));
    let tot = 0, hit = 0; const N = 10;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const px = cx - R + (i + .5) * 2 * R / N, py = cy - R + (j + .5) * 2 * R / N;
      if ((px - cx) ** 2 + (py - cy) ** 2 > R * R) continue;
      tot++; if (sh.some(s => inShape(px, py, s))) hit++;
    }
    return tot ? hit / tot : 0;
  }
  // Moved from the main loop, not a CSS animation, which Chrome ran on the main thread with a style pass every frame.
  // Only each cloud's picture moves; its box stays put and keeps the size from the CSS.
  // Each crosses from just off the left edge to just off the right one (window width + 1.2x its width), then comes round
  function moveClouds(dt) {
    if (!calm.matches) cloudT += dt;
    cloudEls.forEach((c, i) => {
      const w = cloudW[i], pic = c.firstElementChild;
      cloudX[i] = -1.1 * w + ((cloudT + CLOUD_START[i]) * CLOUD_PX_S[i]) % (innerWidth + w * 1.2);
      if (pic) pic.style.transform = `translate3d(${cloudX[i].toFixed(2)}px,0,0)`;
    });
  }
  function updateLight() {
    const root = document.documentElement;
    const night = root.dataset.theme === "dark" ||
      (root.dataset.theme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
    const k = G.MODE === "butterflies" ? 0 : clamp(sunCover() / .75, 0, 1) * (night ? .6 : 1);   // 75% cover = max dimming; clear sky has no clouds
    if (Math.abs(k - dimNow) < .015) return;
    dimNow = k;
    shadeEl.style.opacity = (k * DIM_MAX).toFixed(3);
    haloEl.style.opacity = (1 - k * .8).toFixed(3);
    streaksEl.style.opacity = (1 - k * .5).toFixed(3);
    sha = .28 - k * .13;
    glass.style.setProperty("--sha", sha.toFixed(3));
  }
  tuneClouds();
  addEventListener("resize", tuneClouds);
  // A new mode or theme fades the hills' colours over 1.2s (the body transition), so the scenery is redrawn every frame while it does
  let bakeUntil = 0, baking = false;
  const bake = (ms = 0) => {
    bakeUntil = Math.max(bakeUntil, performance.now() + ms);
    if (baking) return;
    baking = true;
    requestAnimationFrame(function go() {
      bakeScenery(glass);
      if (performance.now() < bakeUntil) requestAnimationFrame(go); else baking = false;
    });
  };
  bake();
  addEventListener("resize", () => bake());
  watchColours(() => bake(1300));

  // ================= Main loop =================
  // Food on the ground lies under every ant; an ant and the food it carries are drawn nearer the front the lower they walk
  function drawAnts(x) {
    const z = G.A * .5;
    for (const f of G.foods) if (!f.carried) drawFood(x, f, z, antScale(f.y) * (f.s ?? 1));
    const near = [...G.ants.map(a => [Math.round(a.y), a]), ...G.foods.filter(f => f.carried).map(f => [Math.round(f.ant.y) + 2, f])];
    near.sort((p, q) => p[0] - q[0]);
    for (const [, o] of near) {
      if ("food" in o) drawAnt(x, o, G.A, antScale(o.y));
      else drawFood(x, o, z, antScale(o.ant.y) * .85 * (o.s ?? 1));
    }
  }
  function drawStage() {
    if (!stage.begin(G.flies.length > 0 || G.beeFlowers.length > 0 || G.bugs.length > 0 || G.garden.length > 0 || G.ants.length > 0 || G.foods.length > 0)) return;
    const x = stage.x, d = stage.dpr;
    for (const fl of G.beeFlowers) drawBeeFlower(x, fl);
    for (const fl of G.garden) if (!gardenGone(fl)) drawGarden(x, fl);
    for (const fl of G.garden) if (fl.slotAt) drawSlot(x, fl.k, fl.slotAt.x, fl.slotAt.y, G.B * .9, fl.t);
    for (const b of G.bugs) drawBug(x, b, sha);
    if (G.ants.length || G.foods.length) drawAnts(x);
    for (const f of G.flies) if (!f.top) drawFlier(x, f, G.S * f.sc, sha, d);
    for (const f of G.flies) if (f.top) drawFlier(x, f, G.S * f.sc, sha, d);   // a caught fly stays in front
  }
  if (dev) window.__fc = { flies: () => G.flies, bugs: () => G.bugs, ants: () => G.ants, foods: () => G.foods, find: () => G.findThings, decos: () => G.findDecos, glass, stage };
  let last = 0, lastLight = 0;
  const FLY_BUZZ = .024;   // single fly volume
  const BEE_BUZZ = .0113;   // tuned 25% clearer than one fly
  const BF_FLUTTER = .03;   // about a third of one fly on a laptop speaker
  const PAN_MAX  = .7;   // never fully in one ear, to protect kids' ears on headphones
  // A device that stays under 40 frames a second for 3 seconds of play draws its canvases at fewer pixels
  let slow = 0;
  function watchSpeed(gap) {
    if (!(gap > 0) || gap > .5) return;   // the first frame, or back from a pause
    slow = gap > 1 / 40 ? slow + gap : Math.max(0, slow - gap);
    if (slow > 3) { slow = 0; if (lowerQuality()) { measure(); bake(); } }
  }
  // The start menu runs at about 30 frames a second: its slow sways and flaps look the same, at half the work or less
  let menuAt = -1, menuLast = 0, cloudDt = 0;
  // At most 60 frames a second: a 90, 120 or 144 Hz screen skips frames, so the slow flies and butterflies cost half the work there
  const STEP = 1000 / 60;
  let due = 0;
  function frame(t) {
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
  requestAnimationFrame(frame);

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { pauseGame(); sfx.suspend(); } else sfx.resume();
  });
  // ================= Cards that fit =================
  initCards(menuKind);

  addEventListener("resize", () => {
    measure();
    G.flies.forEach(f => {
      const b = bounds(G.S * f.sc * .5);
      if (isAlive(f) && f.entered) { f.x = clamp(f.x, b.minX, b.maxX); f.y = clamp(f.y, b.minY, b.maxY); }
    });
  });

  document.body.dataset.mode = G.MODE;
  syncNetArt();
  measure();
  renderStars(false);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
})();
