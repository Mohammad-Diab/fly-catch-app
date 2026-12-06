import { lvNum, muteBtn } from "../game/dom";
import { renderStats } from "../game/hud";
import { STR, T, chooseLang, nextLang } from "../game/lang";
import { measure } from "../game/measure";
import { sfx } from "../game/sound";
import { G } from "../game/state";
import { ICON_SPK, THEME_ICO } from "../game/svg";
import { $, ar } from "../game/utils";
import { holdButton } from "./hold";

// Day, night, or as the device is set (auto); kept on this device
type Theme = "auto" | "light" | "dark";
const THEMES: readonly Theme[] = ["auto", "light", "dark"];
const isTheme = (t: string | null): t is Theme => THEMES.includes(t as Theme);
let theme: Theme = "auto";
const setTheme = () => { if (theme === "auto") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = theme; };
export function initTheme() {
  try { const t = localStorage.getItem("flyCatch.theme"); if (isTheme(t)) theme = t; } catch (e) {}
  setTheme();
}

export function applyLang() {
  const html = document.documentElement;
  html.lang = G.lang; html.dir = T("dir") || "ltr";
  document.title = T("title");
  document.querySelector<HTMLMetaElement>('meta[name="apple-mobile-web-app-title"]')!.content = T("title");
  document.querySelectorAll<HTMLElement>("[data-i18n]").forEach(e => { e.textContent = T(e.dataset.i18n!); });
  document.querySelectorAll<HTMLElement>("[data-i18n-aria]").forEach(e => e.setAttribute("aria-label", T(e.dataset.i18nAria!)));
  document.querySelectorAll<HTMLElement>("[data-i18n-title]").forEach(e => { e.title = T(e.dataset.i18nTitle!); });
  const next = nextLang();
  $("langBtn").hidden = !next || next === G.lang;
  if (next) { $("langBtn").textContent = STR[next].langName as string; $("langBtn").setAttribute("lang", next); }
  lvNum.textContent = ar(G.level + 1);
  renderTheme(); renderMute(); renderStats(); measure();
}
function renderTheme() {
  $("themeBtn").innerHTML = `<i class="cico">${THEME_ICO[theme]}</i><span>${T({ auto: "themeAuto", light: "themeLight", dark: "themeDark" }[theme])}</span>`;
}
function renderMute() {
  muteBtn.classList.toggle("off", G.muted);
  muteBtn.setAttribute("aria-pressed", String(G.muted));
  muteBtn.setAttribute("aria-label", G.muted ? T("unmute") : T("mute"));
}

// The theme and language buttons, and sound on or off
export function initSettings() {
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
}
