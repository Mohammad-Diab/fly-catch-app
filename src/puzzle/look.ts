import { type DragPic, makeDragPic } from "../game/drag";
import { type Pic, ctx2d, makeCanvas, svgImage, toPic } from "../render/sprites";
import { KNOB_K, KNOB_OUT, LIFE, type Life, type Prop, ROUND, SH, SW, type Scene, actorSVG, frameCount, piecePath, propsOf, sceneSVG } from "./art";

// The pictures of one round, made once per board size: the whole scene, the scene without the things that come alive,
// the faint guide, the pieces cut from the scene, the glow of each piece's place, and the things that come alive

// outs: each piece's sides (top, right, bottom, left): 0 straight, 1 a knob out, -1 a knob in
export interface Cut { cols: number; rows: number; outs: number[][] }
// Where a piece is on a board of BW × BH device pixels: its path, the whole pixels round it (knobs too) and its middle
// without the knobs
export interface PieceGeo { d: string; X0: number; Y0: number; X1: number; Y1: number; CX: number; CY: number }
export interface Actor { p: Prop; life: Life; frames: Pic[] }
export interface Board { BW: number; BH: number; still: Pic; bg: Pic; guide: Pic; pieces: { pic: DragPic; glow: Pic }[]; actors: Actor[] }

export function cutFor(cols: number, rows: number): Cut {
  const r = () => Math.random() < .5 ? 1 : -1;
  const down = Array.from({ length: rows + 1 }, (_, y) => Array.from({ length: cols }, () => y > 0 && y < rows ? r() : 0));   // knob into the row below: 1
  const right = Array.from({ length: rows }, () => Array.from({ length: cols + 1 }, (_, x) => x > 0 && x < cols ? r() : 0));   // into the column to the right: 1
  const outs: number[][] = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) outs.push([-down[y][x], right[y][x + 1], down[y + 1][x], -right[y][x]]);
  return { cols, rows, outs };
}
export function pieceGeo(c: Cut, k: number, BW: number, BH: number): PieceGeo {
  const cw = SW / c.cols, ch = SH / c.rows, S = Math.min(cw, ch) * KNOB_K, sx = BW / SW, sy = BH / SH;
  const cx = k % c.cols, cy = Math.floor(k / c.cols), x0 = cx * cw, y0 = cy * ch, o = c.outs[k], e = (i: number) => o[i] > 0 ? S * KNOB_OUT : 0;
  const L = cx === 0, T = cy === 0, R = cx === c.cols - 1, B = cy === c.rows - 1, round = [L && T, R && T, R && B, L && B].map(b => b ? ROUND : 0);
  return {
    d: piecePath(x0, y0, cw, ch, o, S, sx, sy, round),
    X0: Math.floor((x0 - e(3)) * sx), Y0: Math.floor((y0 - e(0)) * sy), X1: Math.ceil((x0 + cw + e(1)) * sx), Y1: Math.ceil((y0 + ch + e(2)) * sy),
    CX: (x0 + cw / 2) * sx, CY: (y0 + ch / 2) * sy,
  };
}

const flat = (img: CanvasImageSource, w: number, h: number) => { const c = makeCanvas(w, h); ctx2d(c).drawImage(img, 0, 0, w, h); return c; };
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

export async function makeBoard(sc: Scene, mirror: boolean, c: Cut, BW: number, BH: number, dpr: number, faint: number): Promise<Board> {
  const k = BW / SW, live = propsOf(sc, mirror).filter(p => LIFE[p.k]);
  const [still, bg] = await Promise.all([svgImage(sceneSVG(sc, mirror), BW, BH), svgImage(sceneSVG(sc, mirror, false), BW, BH)]);
  const geos = c.outs.map((_, i) => pieceGeo(c, i, BW, BH));
  const [stillPic, bgPic, guide, pieces, actors] = await Promise.all([
    toPic(flat(still, BW, BH)), toPic(flat(bg, BW, BH)),
    guideOf(still, geos, BW, BH, dpr, faint),
    Promise.all(geos.map(async g => {
      const cv = cutOut(still, g, BW, BH, dpr);
      return { pic: await makeDragPic(cv, cv.width, cv.height, dpr), glow: await glowOf(g, dpr) };
    })),
    Promise.all(live.map(async (p): Promise<Actor> => {
      const box = actorSVG(p, 0).match(/viewBox="[\d.-]+ [\d.-]+ ([\d.]+) ([\d.]+)"/)!, w = Math.max(4, Math.round(+box[1] * k)), h = Math.max(4, Math.round(+box[2] * k));
      const frames = await Promise.all(Array.from({ length: frameCount(p) }, (_, f) => svgImage(actorSVG(p, f), w, h).then(i => toPic(flat(i, w, h)))));
      return { p, life: LIFE[p.k]!, frames };
    })),
  ]);
  return { BW, BH, still: stillPic, bg: bgPic, guide, pieces, actors };
}
