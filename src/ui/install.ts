import { $, newer } from "../game/utils";

interface InstallPrompt extends Event {
  prompt(): Promise<unknown>;
  userChoice: Promise<unknown>;
}

export interface InstallDeps {
  fitCards(): void;
  holdButton(btn: HTMLElement, action: () => void): void;
}

export function initInstall(version: string, { fitCards, holdButton }: InstallDeps) {
  const installBtn = $("installBtn"), iosHint = $("iosHint");
  const installed = () => matchMedia("(display-mode: standalone)").matches ||
    matchMedia("(display-mode: fullscreen)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  let installEvt: InstallPrompt | null = null;
  addEventListener("beforeinstallprompt", e => {   // Android and desktop Chrome/Edge
    e.preventDefault(); installEvt = e as InstallPrompt;
    if (!installed() && $("updateBtn").hidden) { installBtn.hidden = false; fitCards(); }   // an update waiting comes first
  });
  holdButton(installBtn, async () => {
    if (!installEvt) return;
    installEvt.prompt();
    try { await installEvt.userChoice; } catch (e) {}
    installEvt = null; installBtn.hidden = true; fitCards();
  });
  addEventListener("appinstalled", () => { installBtn.hidden = true; iosHint.hidden = true; fitCards(); });
  // iOS mutes web audio in silent mode and pages can't detect it, so show a hint
  const isAppleTouch = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (isAppleTouch) $("silentHint").hidden = false;
  // No offline cache while developing on this computer, so every reload shows the latest files
  const local = location.hostname === "localhost" || location.hostname === "127.0.0.1";
  if ("serviceWorker" in navigator && local) {
    navigator.serviceWorker.getRegistrations().then(regs => Promise.all(regs.map(r => r.unregister()))).catch(() => {});
    if (window.caches) caches.keys().then(keys => keys.forEach(k => caches.delete(k))).catch(() => {});
  }
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js").then(reg => {
      // iOS has no install prompt, so show instructions once the site is installable
      if (isAppleTouch && !installed()) { iosHint.hidden = false; fitCards(); }
      // An installed app can stay open for days, so it also checks for a new version each time it comes back on screen
      document.addEventListener("visibilitychange", () => { if (!document.hidden) reg.update().catch(() => {}); });
    }).catch(() => {});
    // Offer a grown-up "Update" pill only when the service worker holds a newer version than this page is running.
    // A worker taking over is not enough: the page has often already loaded the new files, or it's the very first install
    navigator.serviceWorker.addEventListener("message", e => {
      if (!e.data || typeof e.data.version !== "string" || !newer(e.data.version, version)) return;
      $("updateBtn").hidden = false; installBtn.hidden = true; fitCards();   // one grown-up pill at a time; Install returns after the reload
    });
    const askVersion = () => { const w = navigator.serviceWorker.controller; if (w) w.postMessage("version"); };
    navigator.serviceWorker.addEventListener("controllerchange", askVersion);
    askVersion();
  }
  holdButton($("updateBtn"), () => location.reload());
}
