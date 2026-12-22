import { ANT_SVG, FOODS, HILL_SVG } from "../ants/art";
import { BF_COLORS, butterflySVG, gardenFlowerSVG } from "../butterflies/art";
import { LADYBUG_SVG, MUSHROOM_COLORS, mushroomSVG } from "../find/art";
import { BEE_SVG, FLY_SVG, PETALS, flowerSVG } from "../flies/art";
import { startGame } from "../game/flow";
import { T } from "../game/lang";
import { measure } from "../game/measure";
import { sfx } from "../game/sound";
import { G, type Mode } from "../game/state";
import { BULB_ICO, HAND_ICO, NET_SVG, STAR_SVG, TIMER_ICO, TROPHY_SVG } from "../game/svg";
import { $, newer } from "../game/utils";
import { PUZZLE_ICO, pieceSVG } from "../puzzle/art";
import { SHAPES_ICO } from "../shapes/art";
import { calm } from "../render/motion";
import { overflows } from "./cards";
import { holdButton } from "./hold";

// One picture per version that changed something a child can see, newest first, so a 3-year-old can follow it.
// Each art item is [markup, centre x %, centre y %, width % of the stage, animation]; play starts that mode.
type Art = [string, number, number, number, string?];
interface NewsItem { v: string; k: string; bg: string; play?: string; snd: () => void; art: Art[] }
const art = {
  ant: `<div class="ant walk"><div class="flip">${ANT_SVG}</div></div>`,
  fly: `<div class="flying">${FLY_SVG}</div>`,
  bee: `<div class="flying">${BEE_SVG}</div>`,
  bf: (i: number) => butterflySVG(BF_COLORS[i]),
  gflower: (i: number) => gardenFlowerSVG(BF_COLORS[i]),
  sun: `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="#FFE27A" opacity=".55"/><circle cx="50" cy="50" r="34" fill="#FFD54A"/></svg>`,
  moon: `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="#F3F0D8" opacity=".25"/><path d="M62 16A36 36 0 1 0 84 66 28 28 0 0 1 62 16z" fill="#F3F0D8"/></svg>`,
  wish: `<span class="nbub nwish">${FOODS[2]}</span>`,
  cloud: `<svg viewBox="0 0 120 60" aria-hidden="true"><path d="M22 54C8 54 4 38 16 33C14 18 34 12 42 22C48 6 76 6 80 24C96 18 112 30 104 44C114 52 104 56 98 54Z" fill="#fff"/></svg>`,
  pause: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#fff"/><rect x="7.6" y="6.5" width="3" height="11" rx="1.2" fill="#5A4636"/><rect x="13.4" y="6.5" width="3" height="11" rx="1.2" fill="#5A4636"/></svg>`,
  yes: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#4CBB5E"/><path d="M6.5 12.5l3.6 3.6 7.4-8" stroke="#fff" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  no: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#F0525E"/><path d="M8 8l8 8M16 8l-8 8" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/></svg>`,
  trophy: `<div class="ntrophy">${TROPHY_SVG}</div>`,
  star: `<div class="nspark">${STAR_SVG}</div>`,
  bubble: (t: string) => `<span class="nbub">${t}</span>`,
  btn: (ico: string, cls: string) => `<span class="nbtn ${cls}">${ico}</span>`,
};
const NEWS = [
  { v: "2.1.0", k: "puzzleBtn", bg: "meadow", play: "puzzle", snd: () => sfx.snap(),
    art: [[PUZZLE_ICO.replace(/pzi-/g, "pzn-"), 44, 52, 36], [pieceSVG("news"), 76, 34, 18, "bob"]] },
  { v: "2.1.0", k: "shapeBtn", bg: "meadow", play: "shapes", snd: () => sfx.snap(),
    art: [[SHAPES_ICO, 50, 52, 36, "pulse"]] },
  { v: "2.0.0", k: "news2000a", bg: "meadow", play: "find", snd: () => sfx.caught(),
    art: [[mushroomSVG(MUSHROOM_COLORS[0]), 26, 64, 18], [LADYBUG_SVG, 54, 56, 18, "pulse"], [gardenFlowerSVG(BF_COLORS[2], 0), 80, 60, 16]] },
  { v: "2.0.0", k: "news2000b", bg: "soil", play: "antPick", snd: () => sfx.antPeek(),
    art: [[art.ant, 40, 62, 24], [art.wish, 66, 30, 20, "bob"]] },
  { v: "2.0.0", k: "news2000c", bg: "meadow", snd: () => sfx.uiOn(),
    art: [[art.btn(HAND_ICO, "menu"), 56, 17, 40, "press"], [art.btn(BULB_ICO, "menu purple"), 56, 35, 40, "press2"], [art.btn(TIMER_ICO, "menu orange"), 56, 53, 40, "press"]] },
  { v: "2.0.0", k: "news2000d", bg: "daynight", snd: () => sfx.uiOff(),
    art: [[art.sun, 27, 46, 30, "pulse"], [art.moon, 73, 46, 28, "bob"]] },
  { v: "1.18.0", k: "news1180", bg: "soil", play: "ants", snd: () => { sfx.antMunch(); setTimeout(sfx.antHome, 380); },
    art: [[HILL_SVG, 20, 60, 36], [art.ant, 46, 54, 22, "walk"], [FOODS[0], 68, 60, 11, "bob"]] },
  { v: "1.17.0", k: "news1170", bg: "garden", play: "bfPick", snd: () => sfx.bfCatch(),
    art: [[art.gflower(0), 36, 62, 22], [art.bf(0), 36, 24, 17, "hover"], [art.bf(1), 78, 34, 14, "away"]] },
  { v: "1.16.0", k: "news1160", bg: "garden", snd: () => sfx.bfLand(),
    art: [[art.gflower(2), 30, 62, 20], [art.gflower(3), 70, 62, 20], [art.bf(2), 30, 22, 14, "hover"], [art.bf(3), 70, 24, 14, "hover2"]] },
  { v: "1.15.0", k: "news1150", bg: "garden", play: "butterflies", snd: () => sfx.bfBloom(),
    art: [[art.gflower(1), 50, 62, 24], [art.bf(1), 50, 26, 17, "land"]] },
  { v: "1.14.5", k: "news1145", bg: "meadow", snd: () => sfx.uiOn(),
    art: [[art.btn(FLY_SVG, "green"), 40, 46, 50, "press"], [art.btn(BEE_SVG, "yellow round"), 82, 46, 18, "press2"]] },
  { v: "1.13.0", k: "news1130", bg: "meadow", snd: () => sfx.uiOff(),
    art: [[art.pause, 40, 46, 22, "pulse"], [FLY_SVG, 72, 54, 14]] },
  { v: "1.12.0", k: "news1120", bg: "sky", snd: () => sfx.aww(),
    art: [[art.sun, 50, 44, 26], [art.cloud, 50, 46, 34, "cloud"], ["", 50, 50, 100, "shade"]] },
  { v: "1.11.0", k: "news1110", bg: "meadow", snd: () => sfx.uiOn(),
    art: [[art.bubble("ع"), 34, 42, 20, "bob"], [art.bubble("A"), 66, 42, 20, "bob2"]] },
  { v: "1.9.0", k: "news1090", bg: "meadow", snd: () => sfx.bloom(),
    art: [[flowerSVG(PETALS[0]), 40, 66, 14], [flowerSVG(PETALS[1]), 70, 70, 11], [art.bee, 40, 30, 13, "visit"]] },
  { v: "1.6.0", k: "news1060", bg: "meadow", play: "bees", snd: () => sfx.squeak(),
    art: [[art.fly, 32, 32, 15, "buzz"], [art.yes, 32, 62, 9], [art.bee, 66, 32, 15, "buzz2"], [art.no, 66, 62, 9]] },
  { v: "1.4.0", k: "news1040", bg: "meadow", snd: () => sfx.newBest(),
    art: [[art.trophy, 50, 46, 22, "pulse"], [art.star, 26, 34, 9, "twinkle"], [art.star, 74, 30, 7, "twinkle2"]] },
  { v: "1.3.0", k: "news1030", bg: "meadow", snd: () => sfx.combo(3),
    art: [[NET_SVG, 50, 52, 34], [FLY_SVG, 43, 40, 9, "buzz"], [FLY_SVG, 54, 44, 9, "buzz2"], [art.star, 76, 30, 7, "twinkle"]] },
  { v: "1.0.0", k: "news1000", bg: "meadow", play: "kids", snd: () => sfx.caught(),
    art: [[art.fly, 38, 44, 15, "buzz"], [NET_SVG, 66, 50, 30, "swoop"]] },
] satisfies NewsItem[] as NewsItem[];
// true: the first picture not seen yet (or of the newest version) big on top, the rest of those small under it, older ones
// folded under one button; false: every version in one grid
const NEWS_HERO = true;
const STACK = [[FLY_SVG, "#BFE6FA", "-8deg"], [butterflySVG(BF_COLORS[1]), "#E9D4FA", "4deg"], [ANT_SVG, "#E8C9A0", "-3deg"]];

export function initNews() {
  const startScreen = $("startScreen"), newsScreen = $("newsScreen"), newsList = $("newsList"), newsBtn = $("newsBtn");
  let newsSeen: string | null = null;
  try { newsSeen = localStorage.getItem("flyCatch.seen"); } catch (e) {}
  const latest = (n: NewsItem) => n.v === NEWS[0].v;   // a version can have several pictures
  const freshNews = (n: NewsItem) => newsSeen ? newer(n.v, newsSeen) : latest(n);
  newsBtn.classList.toggle("fresh", !newsSeen || newer(NEWS[0].v, newsSeen));
  function renderNews() {
    const fresh = NEWS.filter(freshNews), top = NEWS_HERO ? (fresh.length ? fresh : NEWS.filter(latest)) : [], old = NEWS.filter(n => !top.includes(n));
    const hero = top.slice(0, 1), near = top.slice(1);
    newsList.innerHTML = (hero.length ? `<div class="nhero">${hero.map(newsTile).join("")}</div>
      ${near.length ? `<div class="nold">${near.map(newsTile).join("")}</div>` : ""}
      <button class="narch" type="button" aria-expanded="false" aria-controls="newsOld">
        <span class="nstack" aria-hidden="true">${STACK.map(([s, c, r]) => `<i style="--c:${c};--r:${r}">${s}</i>`).join("")}</span>
        <span>${T("newsOlder")} <small dir="ltr">${old.length}</small></span><span class="nchev" aria-hidden="true"></span>
      </button>` : "") + `<div class="nold" id="newsOld"${hero.length ? " hidden" : ""}>${old.map(newsTile).join("")}</div>`;
  }
  function newsTile(n: NewsItem) {
    const i = NEWS.indexOf(n);
    return `<article class="nitem${freshNews(n) ? " fresh" : ""}">
      <div class="nstage ${n.bg}" role="button" tabindex="0" data-i="${i}" aria-label="${n.v} ${T(n.k)}">
        ${n.art.map(([h, x, y, w, a]) => `<i class="ni${a ? " a-" + a : ""}" style="left:${x}%;top:${y}%;width:${w}%">${h}</i>`).join("")}
        <span class="nver">${freshNews(n) ? STAR_SVG : ""}<b dir="ltr">${n.v.replace(/\.0$/, "")}</b></span>
        <div class="nbar"><p class="ncap">${T(n.k)}</p>${n.play ? `<button class="nplay" type="button" data-play="${n.play}" aria-label="${T("play")}"></button>` : ""}</div>
      </div>
    </article>`;
  }
  function openNews() {
    renderNews();
    startScreen.classList.remove("show"); newsScreen.classList.add("show");
    newsSeen = NEWS[0].v; newsBtn.classList.remove("fresh");
    try { localStorage.setItem("flyCatch.seen", newsSeen); } catch (e) {}
    measure();
  }
  function closeNews() { newsScreen.classList.remove("show"); startScreen.classList.add("show"); measure(); }
  holdButton(newsBtn, openNews);
  $("newsBack").addEventListener("click", closeNews);
  function newsTap(stage: HTMLElement) {
    sfx.init(); NEWS[Number(stage.dataset.i)].snd();
    stage.classList.remove("go"); void stage.offsetWidth; stage.classList.add("go");
  }
  newsList.addEventListener("click", e => {
    const target = e.target as Element;
    const arch = target.closest(".narch");
    if (arch) {
      const open = arch.getAttribute("aria-expanded") !== "true", old = $("newsOld") as HTMLElement & { folding?: Animation[] | null }, card = arch.closest<HTMLElement>(".card")!;
      const glide = (top: number) => card.scrollTo({ top, behavior: calm.matches ? "auto" : "smooth" });   // only the card; scrollIntoView would also shift the clipped game screen
      const bar = card.nextElementSibling && card.nextElementSibling.classList.contains("kscroll") ? card.nextElementSibling : null;
      arch.setAttribute("aria-expanded", String(open));
      sfx.init(); if (open) sfx.uiOn(); else sfx.uiOff();
      (old.folding || []).forEach(a => a.cancel()); old.folding = null; card.style.alignContent = "";
      if (open) {
        old.hidden = false; measure();
        glide(card.scrollTop + arch.getBoundingClientRect().top - card.getBoundingClientRect().top - 12);
        return;
      }
      if (calm.matches) { old.hidden = true; card.scrollTop = 0; measure(); return; }
      // Closing: the pictures fade first (with the scrollbar, unless the smaller card still needs it), then the card shrinks to its new size
      old.hidden = true; const stillScrolls = overflows(card); old.hidden = false;
      if (stillScrolls) glide(0);   // a scrollbar that's fading away stays put
      const fade: KeyframeAnimationOptions = { duration: 260, easing: "ease-in", fill: "forwards" };
      const cards = old.animate([{ opacity: 1, translate: "0 0", scale: 1 }, { opacity: 0, translate: "0 26px", scale: .86 }], fade);
      const folding = [cards, ...(bar && !stillScrolls ? [bar.animate([{ opacity: 1 }, { opacity: 0 }], fade)] : [])];
      old.folding = folding;
      cards.onfinish = () => {
        const from = card.offsetHeight;
        old.hidden = true; card.scrollTop = 0; measure();
        const to = card.offsetHeight;
        cards.cancel();
        card.style.alignContent = "start";
        const shrink = card.animate([{ height: from + "px" }, { height: to + "px" }], { duration: 340, easing: "cubic-bezier(.3,0,.2,1)" });
        old.folding!.push(shrink);
        shrink.onfinish = () => { (old.folding || []).forEach(a => a.cancel()); old.folding = null; card.style.alignContent = ""; };
      };
      return;
    }
    const play = target.closest<HTMLElement>(".nplay");
    if (play) {
      newsScreen.classList.remove("show");
      const m = play.dataset.play!;
      if (m === "bfPick" || m === "butterflies") G.bfPick = m === "bfPick";
      if (m === "antPick" || m === "ants") G.antPick = m === "antPick";
      startGame(m === "bfPick" ? "butterflies" : m === "antPick" ? "ants" : m as Mode);
      return;
    }
    const stage = target.closest<HTMLElement>(".nstage");
    if (stage) newsTap(stage);
  });
  newsList.addEventListener("keydown", e => {
    const stage = (e.target as Element).closest<HTMLElement>(".nstage");
    if (stage && e.target === stage && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); newsTap(stage); }
  });
}
