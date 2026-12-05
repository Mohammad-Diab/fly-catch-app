import { ANT_SVG } from "../ants/art";
import { BF_COLORS, butterflySVG, type BfColor } from "../butterflies/art";
import { bfLV } from "../butterflies/game";
import { FLY_SVG } from "../flies/art";
import { banner, fx, glass, lvNum, starsEl } from "./dom";
import { T } from "./lang";
import { ALLOT, LV, isCh } from "./levels";
import { sfx } from "./sound";
import { G } from "./state";
import { STAR_SVG } from "./svg";
import { $, ar, clamp, num, rand } from "./utils";

export interface HudDeps {
  findThings(): { wanted: boolean; svg(): string }[];
  bfSet(): { all: BfColor[] } | null;
}
let deps: HudDeps;
export function initHud(d: HudDeps) { deps = d; }

const SPARK = ["#FFC93C", "#FF6B8A", "#FFFFFF", "#7CD4FF", "#9BE36D"];
export function burst(x: number, y: number, Z = G.S) {
  const ring = document.createElement("span");
  ring.className = "ring"; ring.style.left = x + "px"; ring.style.top = y + "px";
  ring.style.setProperty("--fly", Z + "px");
  fx.appendChild(ring); setTimeout(() => ring.remove(), 560);
  for (let i = 0; i < 8; i++) {
    const s = document.createElement("span");
    const a = (i / 8) * Math.PI * 2 + rand(-.2, .2), d = Z * rand(.75, 1.15);
    s.className = "spark";
    s.style.left = x + "px"; s.style.top = y + "px";
    s.style.setProperty("--fly", Z + "px");
    s.style.setProperty("--c", SPARK[i % SPARK.length]);
    s.style.setProperty("--dx", Math.cos(a) * d + "px");
    s.style.setProperty("--dy", Math.sin(a) * d + "px");
    fx.appendChild(s); setTimeout(() => s.remove(), 740);
  }
}

export function renderTime() {
  const s = Math.max(0, Math.ceil(G.timeLeft));
  if (s === G.shownTime) return;
  G.shownTime = s;
  $("cTimeV").textContent = num(s);
  $("cTime").classList.toggle("low", G.running && s <= 5);
}
export function renderStats() {
  $("cScoreV").textContent = num(G.score);
  const m = Math.min(3, 1 + .1 * G.streak);
  $("cStreakV").textContent = "×" + ar(m.toFixed(1));
  $("cStreak").classList.toggle("hot", G.streak >= 5);
  G.shownTime = -1; renderTime();
}
export function floatPoints(x: number, y: number, pts: number, below: boolean) {
  const el = document.createElement("div");
  el.className = "pts";
  el.textContent = "+" + num(pts);
  el.style.left = clamp(x, 60, G.W - 60) + "px";
  el.style.top  = clamp(below ? y + G.NET_R + 34 : y - G.NET_R - 14, G.TOP_PAD + 30, G.H - 40) + "px";
  fx.appendChild(el);
  setTimeout(() => el.remove(), 1000);
}

export function combo(x: number, y: number, n: number) {
  const el = document.createElement("div");
  el.className = "combo";
  el.innerHTML = `<b>${ar(n)}×</b><span>${T("combo")[Math.min(n, 5)]}</span>`;
  el.style.left = clamp(x, 130, G.W - 130) + "px";
  el.style.top  = clamp(y - G.S * 1.1, G.TOP_PAD + 50, G.H - 70) + "px";
  fx.appendChild(el);
  setTimeout(() => el.remove(), 1500);
  // Bigger star ring around the hit
  for (let i = 0; i < 14; i++) {
    const s = document.createElement("span");
    const a = (i / 14) * Math.PI * 2, d = G.S * rand(1.5, 2.1);
    s.className = "spark big";
    s.style.left = x + "px"; s.style.top = y + "px";
    s.style.setProperty("--c", SPARK[i % SPARK.length]);
    s.style.setProperty("--dx", Math.cos(a) * d + "px");
    s.style.setProperty("--dy", Math.sin(a) * d + "px");
    fx.appendChild(s); setTimeout(() => s.remove(), 900);
  }
  sfx.combo(n);
}

// Visual alert for hitting a bee
const ALERT_SVG = `<svg viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="44" fill="#FF5A5A" stroke="#fff" stroke-width="7"/>
    <path d="M34 34 L66 66 M66 34 L34 66" stroke="#fff" stroke-width="11" stroke-linecap="round"/></svg>`;
let warnT: number | undefined;
export function beeAlert(x: number, y: number, key = "thatsBee") {
  fx.querySelectorAll(".bee-alert").forEach(n => n.remove());   // only one at a time
  const el = document.createElement("div");
  el.className = "bee-alert";
  el.innerHTML = ALERT_SVG + "<span>" + T(key) + "</span>";
  fx.appendChild(el);
  const half = Math.min(G.W / 2, el.offsetWidth / 2 + 8);   // keeps the whole badge on screen
  el.style.left = clamp(x, half, G.W - half) + "px";
  el.style.top  = clamp(y, G.TOP_PAD + 70, G.H - 70) + "px";
  setTimeout(() => el.remove(), 1400);
  glass.classList.add("warn");
  clearTimeout(warnT);
  warnT = setTimeout(() => glass.classList.remove("warn"), 260);
}

export function renderStars(pop: boolean) {
  const goal = LV().goal;
  starsEl.classList.toggle("many", goal > 10);
  if (!pop || starsEl.children.length !== goal) {
    starsEl.innerHTML = "";
    for (let i = 0; i < goal; i++) {
      const s = document.createElement("span");
      s.className = "star"; s.innerHTML = STAR_SVG;
      starsEl.appendChild(s);
    }
  }
  [...starsEl.children].forEach((s, i) => {
    if (i < G.caughtInLevel && !s.classList.contains("on")) {
      s.classList.add("on");
      if (pop) s.classList.add("pop");
    }
  });
}

export function levelUp() {
  lvNum.textContent = ar(G.level + 1);
  if (isCh()) { G.timeLeft += ALLOT[G.level]; G.shownTime = -1; renderTime(); }
  const bfSet = deps.bfSet();
  const minis = G.MODE === "find" ? deps.findThings().filter(t => t.wanted).map(t => `<span class="mini">${t.svg()}</span>`).join("") :   // what to find first
    Array.from({ length: LV().flies }, (_, i) =>
      `<span class="mini">${G.MODE === "butterflies" ? butterflySVG((bfSet ? bfSet.all : BF_COLORS)[i % bfLV().colors]) : G.MODE === "ants" ? ANT_SVG : FLY_SVG}</span>`).join("");
  banner.innerHTML = `<div class="inner">
        <div class="b-title">${T("cheers")[G.level] || T("cheers")[1]}</div>
        <div class="b-flies">${minis}</div>
        <div class="b-sub">${T("levelN", { n: ar(G.level + 1) })}</div>
        ${isCh() ? `<div class="b-time">${T(ALLOT[G.level] >= 3 && ALLOT[G.level] <= 10 ? "plusSecFew" : "plusSec", { n: ar(ALLOT[G.level]) })}</div>` : ""}
      </div>`;
  banner.classList.remove("show");
  void banner.offsetWidth;
  banner.classList.add("show");
  renderStars(false);
  sfx.levelUp();
}

export function confetti(box: HTMLElement) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const cols = ["#FFC93C", "#FF6B8A", "#45C46B", "#7CD4FF", "#B98CF0", "#FF7A3D"];
  for (let i = 0; i < 70; i++) {
    const c = document.createElement("span");
    c.className = "confetti";
    c.style.left = rand(0, 100) + "%";
    c.style.setProperty("--c", cols[i % cols.length]);
    c.style.setProperty("--x", rand(-80, 80) + "px");
    c.style.setProperty("--r", rand(-720, 720) + "deg");
    c.style.setProperty("--d", rand(2.2, 4.2) + "s");
    c.style.animationDelay = rand(0, .8) + "s";
    box.appendChild(c);
    setTimeout(() => c.remove(), 5200);
  }
}
