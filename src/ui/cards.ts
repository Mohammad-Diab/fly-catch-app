import { startScreen } from "../game/dom";
import { measure } from "../game/measure";
import { calm } from "../render/motion";

// A card squeezes a step at a time until it fits the screen; only if it still can't does it scroll, with a big, friendly scrollbar
const FIT_STEPS = 4;
const contentBottom = (card: HTMLElement) => {   // from layout sizes, so entrance animations (transforms) don't count as overflow
  let b = 0;
  for (const el of card.children as HTMLCollectionOf<HTMLElement>) if (!el.classList.contains("hold-hint")) b = Math.max(b, el.offsetTop + el.offsetHeight);
  return b + parseFloat(getComputedStyle(card).paddingBottom);
};
export const overflows = (card: HTMLElement) => contentBottom(card) > card.clientHeight + 1;
interface Scrollbar { show(on: boolean): void }
function kidScrollbar(card: HTMLElement): Scrollbar {
  const bar = document.createElement("div");
  bar.className = "kscroll"; bar.setAttribute("aria-hidden", "true");   // touch, wheel and keys still scroll the card itself
  bar.innerHTML = '<i class="ks-btn ks-up"></i><div class="ks-track"><i class="ks-thumb"></i></div><i class="ks-btn ks-down"></i>';
  card.after(bar);
  const [up, track, down] = bar.children as HTMLCollectionOf<HTMLElement>, thumb = track.firstChild as HTMLElement;
  const geo = () => {
    const max = Math.max(1, card.scrollHeight - card.clientHeight), room = track.clientHeight;
    const h = Math.max(40, room * card.clientHeight / card.scrollHeight);
    return { max, h, free: Math.max(1, room - h) };
  };
  const sync = () => {
    if (!bar.classList.contains("on")) return;
    const g = geo(), t = card.scrollTop;
    thumb.style.height = g.h + "px";
    thumb.style.translate = `0 ${g.free * t / g.max}px`;
    up.classList.toggle("off", t <= 1);
    down.classList.toggle("off", t >= g.max - 1);
  };
  const place = () => {
    const rtl = getComputedStyle(card).direction === "rtl", edge = 10, inset = 14;
    bar.style.top = card.offsetTop + inset + "px";
    bar.style.height = card.offsetHeight - inset * 2 + "px";
    bar.style.left = card.offsetLeft + (rtl ? edge : card.offsetWidth - bar.offsetWidth - edge) + "px";
  };
  const nudge = (dir: number) => card.scrollBy({ top: dir * card.clientHeight * .45, behavior: calm.matches ? "auto" : "smooth" });
  up.addEventListener("click", () => nudge(-1));
  down.addEventListener("click", () => nudge(1));
  track.addEventListener("pointerdown", e => {   // tapping the track jumps a step toward the finger
    if (e.target === thumb) return;
    const r = thumb.getBoundingClientRect();
    nudge(e.clientY < r.top ? -1.6 : 1.6);
  });
  let drag: { y: number; top: number; k: number } | null = null;
  thumb.addEventListener("pointerdown", e => {
    thumb.setPointerCapture(e.pointerId);
    drag = { y: e.clientY, top: card.scrollTop, k: geo().max / geo().free };
    thumb.classList.add("grab");
  });
  thumb.addEventListener("pointermove", e => { if (drag) card.scrollTop = drag.top + (e.clientY - drag.y) * drag.k; });
  const drop = () => { drag = null; thumb.classList.remove("grab"); };
  thumb.addEventListener("pointerup", drop);
  thumb.addEventListener("pointercancel", drop);
  card.addEventListener("scroll", sync, { passive: true });
  return {
    show(on) { bar.classList.toggle("on", on); if (on) { place(); sync(); } },
  };
}
interface Fitter { card: HTMLElement; bar: Scrollbar | null }
let fitters: Fitter[];
let menuCard: HTMLElement;
let menuKind: (shelves: boolean) => void;
export function fitCards() {
  for (const f of fitters) {
    if (f.card !== menuCard) { fitCard(f); continue; }
    const roomy = Math.min(innerWidth, innerHeight) >= 600;
    menuKind(roomy); fitCard(f);
    const tile = menuCard.querySelector<HTMLElement>(".tile")?.offsetWidth ?? 0;   // shelves only while a tile's name still fits on it
    if (roomy && (tile < 112 || menuCard.classList.contains("fit3") || menuCard.classList.contains("scrolls"))) { menuKind(false); fitCard(f); }
  }
}
function fitCard(f: Fitter) {
  const card = f.card;
  card.classList.remove("scrolls", "fit1", "fit2", "fit3", "fit4");
  let n = 0;
  while (n < FIT_STEPS && overflows(card)) card.classList.add("fit" + ++n);
  const scroll = overflows(card);
  card.classList.toggle("scrolls", scroll);
  if (!scroll || !card.parentElement!.classList.contains("show")) card.scrollTop = 0;   // hidden cards open at the top
  if (scroll && !f.bar) f.bar = kidScrollbar(card);
  if (f.bar) f.bar.show(scroll);
}

// Layout modes are classes so each switch can run as a view transition that glides elements into place
const LAYOUTS = [
  ["split-cards", "(orientation:landscape) and (max-height:820px)"],
  ["hud-stack", "(max-aspect-ratio:6/5),(max-width:540px)"],
];
export function initCards(kind: (shelves: boolean) => void) {
  menuKind = kind;
  menuCard = startScreen.querySelector<HTMLElement>(".card")!;
  fitters = [...document.querySelectorAll<HTMLElement>(".overlay > .card")].map(card => ({ card, bar: null }));
  LAYOUTS.forEach(([cls, query]) => {
    const mq = matchMedia(query);
    const apply = () => { document.documentElement.classList.toggle(cls, mq.matches); measure(); };
    apply();
    mq.addEventListener("change", () => {
      if (document.startViewTransition && !calm.matches && !document.hidden) document.startViewTransition(apply).ready.catch(() => {});   // a quick second switch skips the first, harmlessly
      else apply();
    });
  });
}
