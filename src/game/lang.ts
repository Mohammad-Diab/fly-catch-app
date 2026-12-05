import { G } from "./state";

type Text = string | string[] | Record<string, string>;
type Vars = Record<string, string | number>;

// To add a language: create lang/<code>.json, then list the code here and in sw.js
export const LANGUAGES = ["ar", "en"];
export const DEFAULT_LANG = LANGUAGES[0];
export const STR: Record<string, Record<string, Text>> = {};
// Saved choice, then first supported browser language, then the default
export function firstLang() {
  try { const saved = localStorage.getItem("flyCatch.lang"); if (saved && LANGUAGES.includes(saved)) return saved; } catch (e) {}
  for (const l of (navigator.languages || [navigator.language || ""])) {
    const c = String(l).toLowerCase().slice(0, 2);
    if (LANGUAGES.includes(c)) return c;
  }
  return DEFAULT_LANG;
}
// Every language file; if the chosen one failed to load, the first that did
export const loadLangs = () => Promise.all(LANGUAGES.map(c =>
  fetch(`lang/${c}.json`).then(r => r.json()).then((s: Record<string, Text>) => { STR[c] = s; }).catch(() => {})))
  .then(() => { if (!STR[G.lang]) G.lang = loadedLangs()[0] || DEFAULT_LANG; });
// Missing keys fall back to the default language; {name} placeholders are filled from vars
export function T(k: "cheers"): string[];
export function T(k: "combo"): Record<string, string>;
export function T(k: string, vars?: Vars): string;
export function T(k: string, vars?: Vars): Text {
  const s = (STR[G.lang] || {})[k] ?? (STR[DEFAULT_LANG] || {})[k] ?? "";
  return typeof s === "string" && vars ? s.replace(/\{(\w+)\}/g, (m, v: string) => String(vars[v] ?? m)) : s;
}
export const loadedLangs = () => LANGUAGES.filter(c => STR[c]);
export const nextLang = () => { const l = loadedLangs(); return l[(l.indexOf(G.lang) + 1) % l.length]; };
export function chooseLang(code: string) {
  G.lang = code;
  try { localStorage.setItem("flyCatch.lang", code); } catch (e) {}
}
