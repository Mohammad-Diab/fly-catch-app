import { sfx } from "../game/sound";
import { $, clamp } from "../game/utils";
import { calm } from "../render/motion";

// Grown-up controls need a press-and-hold so toddlers can't set them off; a quick tap nudges and shows a hint
const HOLD_MS = 700;
let hintT: number | undefined;
export function showHint(btn: HTMLElement) {
  const hint = $("holdHint"), card = btn.closest<HTMLElement>(".card")!;
  hint.classList.add("show");
  const w = hint.offsetWidth, h = hint.offsetHeight;
  const below = btn.offsetTop + btn.offsetHeight + 8 + h <= card.scrollHeight - 4;   // above only when there's no room below
  hint.style.left = clamp(btn.offsetLeft + btn.offsetWidth / 2 - w / 2, 8, card.clientWidth - w - 8) + "px";
  hint.style.top = (below ? btn.offsetTop + btn.offsetHeight + 8 : btn.offsetTop - h - 8) + "px";
  clearTimeout(hintT); hintT = setTimeout(() => hint.classList.remove("show"), 2200);
}
export function holdButton(btn: HTMLElement, action: () => void) {
  let timer: number | undefined, ready = false;
  btn.style.setProperty("--hold", HOLD_MS + "ms");
  const reset = () => { clearTimeout(timer); ready = false; btn.classList.remove("holding", "ready"); };
  const down = () => {
    reset(); btn.classList.add("holding");
    timer = setTimeout(() => { ready = true; btn.classList.add("ready"); }, HOLD_MS);
  };
  const up = () => {
    const go = ready;
    reset();
    if (go) { sfx.init(); sfx.uiOn(); action(); return; }
    // Not a CSS class: swapping the animation would replay the menu's pop-in, hiding the button for a moment
    if (!calm.matches) btn.animate([{ rotate: "0deg" }, { rotate: "-6deg" }, { rotate: "5deg" }, { rotate: "-3deg" }, { rotate: "2deg" }, { rotate: "0deg" }], { duration: 450, easing: "ease" });
    showHint(btn);
  };
  btn.addEventListener("pointerdown", e => { if (e.button <= 0) down(); });
  btn.addEventListener("pointerup", up);
  btn.addEventListener("keydown", e => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    if (!e.repeat) down();
  });
  btn.addEventListener("keyup", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); up(); } });
  btn.addEventListener("blur", reset);
  btn.addEventListener("pointerleave", reset);
  btn.addEventListener("pointercancel", reset);
  btn.addEventListener("click", e => { if (e.detail === 0) action(); });   // keyboard activates right away
}
// Links that leave the game: still real links, but a tap only nudges; holding opens them
export function holdLink(a: HTMLAnchorElement) {
  a.addEventListener("click", e => { if (e.detail > 0) e.preventDefault(); });
  a.addEventListener("contextmenu", e => e.preventDefault());
  holdButton(a, () => { if (a.target === "_blank") open(a.href, "_blank", "noopener"); else location.href = a.href; });
}
