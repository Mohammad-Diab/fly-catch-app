import { type DragPic, makeDragPic } from "../game/drag";
import { type Pic, ctx2d, makeCanvas, svgImage, toPic } from "../render/sprites";
import { type Cut, KNOB_OUT, LIFE, type Life, type Prop, ROUND, SH, SW, type Scene, actorSVG, frameCount, piecePath, propsOf, sceneSVG } from "./art";

// The pictures of one round, made once per board size: the whole scene, the scene without the things that come alive,
// the faint guide, the pieces cut from the scene, the glow of each piece's place (the hint) and its soft light (under a
// piece held over it), and the things that come alive

// Where a piece is on a board of BW × BH device pixels: its path, the whole pixels round it (knobs too) and its middle
// without the knobs
export interface PieceGeo { d: string; X0: number; Y0: number; X1: number; Y1: number; CX: number; CY: number }
export interface Actor { p: Prop; life: Life; frames: Pic[] }
export interface Board { BW: number; BH: number; still: Pic; bg: Pic; guide: Pic; pieces: { pic: DragPic; glow: Pic; near: Pic }[]; actors: Actor[] }

export function pieceGeo(c: Cut, k: number, BW: number, BH: number): PieceGeo {
  const p = c.parts[k], sx = BW / SW, sy = BH / SH, e = (i: number) => p.sides[i].some(s => s[1] > 0) ? c.S * KNOB_OUT : 0;
  const L = p.x < 1, T = p.y < 1, R = p.x + p.w > SW - 1, B = p.y + p.h > SH - 1, round = [L && T, R && T, R && B, L && B].map(b => b ? ROUND : 0);
  return {
    d: piecePath(p.x, p.y, p.w, p.h, p.sides, c.S, sx, sy, round),
    X0: Math.floor((p.x - e(3)) * sx), Y0: Math.floor((p.y - e(0)) * sy), X1: Math.ceil((p.x + p.w + e(1)) * sx), Y1: Math.ceil((p.y + p.h + e(2)) * sy),
    CX: (p.x + p.w / 2) * sx, CY: (p.y + p.h / 2) * sy,
  };
}

export const flat = (img: CanvasImageSource, w: number, h: number) => { const c = makeCanvas(w, h); ctx2d(c).drawImage(img, 0, 0, w, h); return c; };
// The pictures dim a little at night, with the page
const darkOS = matchMedia("(prefers-color-scheme: dark)");
export const night = () => { const t = document.documentElement.dataset.theme; return t === "dark" || (t !== "light" && darkOS.matches); };
function cutOut(img: CanvasImageSource, g: PieceGeo, BW: number, BH: number, dpr: number) {
  const c = makeCanvas(g.X1 - g.X0, g.Y1 - g.Y0), x = ctx2d(c), path = new Path2D(g.d);
  x.translate(-g.X0, -g.Y0);
  x.save(); x.clip(path); x.drawImage(img, 0, 0, BW, BH); x.restore();
  x.lineJoin = "round";
  x.lineWidth = 2.6 * dpr; x.strokeStyle = "rgba(255,255,255,.9)"; x.stroke(path);
  return c;
}
function glowOf(g: PieceGeo, dpr: number) {
  const c = makeCanvas(g.X1 - g.X0, g.Y1 - g.Y0), x = ctx2d(c), path = new Path2D(g.d);
  x.translate(-g.X0, -g.Y0);
  x.fillStyle = "rgba(255,236,150,.75)"; x.fill(path);
  x.save(); x.clip(path);
  x.lineJoin = "round"; x.lineWidth = 9 * dpr; x.strokeStyle = "#FFC93C"; x.stroke(path);
  x.restore();
  return toPic(c);
}
// The place under a piece held over it: a soft light along its edge and the faintest warm tint, the same for every place
function nearOf(g: PieceGeo, dpr: number) {
  const c = makeCanvas(g.X1 - g.X0, g.Y1 - g.Y0), x = ctx2d(c), path = new Path2D(g.d);
  x.translate(-g.X0, -g.Y0);
  x.fillStyle = "rgba(255,244,214,.14)"; x.fill(path);
  x.save(); x.clip(path);
  x.lineJoin = "round";
  x.lineWidth = 7 * dpr; x.strokeStyle = "rgba(255,248,226,.45)"; x.stroke(path);
  x.lineWidth = 3 * dpr; x.strokeStyle = "rgba(255,252,240,.95)"; x.stroke(path);
  x.restore();
  return toPic(c);
}
// The scene, faint (a: how strongly), with the lines of the cut: where each piece goes
function guideOf(img: CanvasImageSource, geos: PieceGeo[], BW: number, BH: number, dpr: number, a: number) {
  const c = makeCanvas(BW, BH), x = ctx2d(c);
  x.globalAlpha = a; x.drawImage(img, 0, 0, BW, BH); x.globalAlpha = 1;
  x.lineJoin = "round"; x.lineWidth = 1.6 * dpr; x.strokeStyle = "rgba(255,255,255,.95)";
  for (const g of geos) x.stroke(new Path2D(g.d));
  x.lineWidth = .8 * dpr; x.strokeStyle = "rgba(90,70,50,.3)";
  for (const g of geos) x.stroke(new Path2D(g.d));
  return toPic(c);
}

export async function makeBoard(sc: Scene, mirror: boolean, c: Cut, BW: number, BH: number, dpr: number, faint: number, night: boolean): Promise<Board> {
  const k = BW / SW, live = propsOf(sc, mirror).filter(p => LIFE[p.k]);
  const [still, bg] = await Promise.all([svgImage(sceneSVG(sc, mirror, true, night), BW, BH), svgImage(sceneSVG(sc, mirror, false, night), BW, BH)]);
  const geos = c.parts.map((_, i) => pieceGeo(c, i, BW, BH));
  const [stillPic, bgPic, guide, pieces, actors] = await Promise.all([
    toPic(flat(still, BW, BH)), toPic(flat(bg, BW, BH)),
    guideOf(still, geos, BW, BH, dpr, faint),
    Promise.all(geos.map(async g => {
      const cv = cutOut(still, g, BW, BH, dpr);
      return { pic: await makeDragPic(cv, cv.width, cv.height, dpr), glow: await glowOf(g, dpr), near: await nearOf(g, dpr) };
    })),
    Promise.all(live.map(async (p): Promise<Actor> => {
      const box = actorSVG(p, 0, night).match(/viewBox="[\d.-]+ [\d.-]+ ([\d.]+) ([\d.]+)"/)!, w = Math.max(4, Math.round(+box[1] * k)), h = Math.max(4, Math.round(+box[2] * k));
      const frames = await Promise.all(Array.from({ length: frameCount(p) }, (_, f) => svgImage(actorSVG(p, f, night), w, h).then(i => toPic(flat(i, w, h)))));
      return { p, life: LIFE[p.k]!, frames };
    })),
  ]);
  return { BW, BH, still: stillPic, bg: bgPic, guide, pieces, actors };
}
