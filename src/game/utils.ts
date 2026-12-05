export const $ = (id: string) => document.getElementById(id)!;

export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const ar = (n: number | string) => String(n);   // legacy name; Western digits in both languages
export const num = (n: number) => Math.round(n).toLocaleString("en-US");   // same Western digits in both languages
export const angDiff = (a: number, b: number) => ((a - b + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
export const lerpDeg = (a: number, b: number, t: number) => a + (((b - a + 540) % 360) - 180) * t;
export const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
export const shuffle = <T>(a: T[]): T[] => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// "2.0.0-beta.10" comes before "2.0.0"
const parts = (v: string) => { const [core, pre] = v.split("-"), n = core.split(".").map(Number);
  return [n[0] || 0, n[1] || 0, n[2] || 0, pre ? Number(pre.split(".")[1]) || 0 : Infinity]; };
export const newer = (a: string, b: string) => { const x = parts(a), y = parts(b);
  for (let i = 0; i < 4; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false; };
