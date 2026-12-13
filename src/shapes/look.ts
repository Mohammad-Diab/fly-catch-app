import { type DragPic, makeDragPic } from "../game/drag";
import { type Pic, ctx2d, makeCanvas, padded, svgImage, toPic } from "../render/sprites";

// The pictures of one piece, made once per size: the piece itself (with its baked shadows), its outline, and the
// frames of its little movement when it lands. px: the picture's width in device pixels
// near: drawn over the outline while a picture held over it would drop there
export interface Piece { pic: DragPic; outline: Pic; near: Pic; opad: number; life: Pic[]; px: number; py: number }

// The shape grown by r pixels all round: copies shifted in a ring, and a smaller ring for small dots
function grow(src: HTMLCanvasElement, r: number): HTMLCanvasElement {
  const c = makeCanvas(src.width, src.height), x = ctx2d(c), n = Math.max(12, Math.ceil(r * 2));
  for (const d of [r, r / 2]) for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2;
    x.drawImage(src, Math.cos(a) * d, Math.sin(a) * d);
  }
  x.drawImage(src, 0, 0);
  return c;
}
function paint(src: HTMLCanvasElement, color: string) {
  const x = ctx2d(src);
  x.globalCompositeOperation = "source-in";
  x.fillStyle = color;
  x.fillRect(0, 0, src.width, src.height);
  return src;
}
function minus(a: HTMLCanvasElement, b: HTMLCanvasElement) {
  const x = ctx2d(a);
  x.globalCompositeOperation = "destination-out";
  x.drawImage(b, 0, 0);
  return a;
}
// The edge as a clear white line with a faint white tint inside and a thin soft rim outside, so it reads on light
// and dark ground alike. The shape is grown a little first, so thin legs and feelers join the body
function outlineOf(img: HTMLCanvasElement, feat: HTMLCanvasElement, w: number, dpr: number) {
  const fat = grow(img, Math.max(dpr, w * .015)), line = Math.max(3 * dpr, w * .045);
  const edge = grow(fat, line), rim = paint(minus(grow(edge, 1.5 * dpr), edge), "rgba(20,50,20,.25)");
  paint(minus(edge, fat), "#fff");
  const out = makeCanvas(img.width, img.height), x = ctx2d(out);
  x.drawImage(rim, 0, 0);
  x.globalAlpha = .3;
  x.drawImage(paint(fat, "#fff"), 0, 0);
  x.globalAlpha = 1;
  x.drawImage(edge, 0, 0);
  x.globalAlpha = .55;   // the inner features: hints, lighter than the edge
  x.drawImage(feat, 0, 0);
  return out;
}

// The same outline a little thicker and brighter, warm white, with a faint warm tint inside
function nearOf(img: HTMLCanvasElement, w: number, dpr: number) {
  const fat = grow(img, Math.max(dpr, w * .015)), line = Math.max(3 * dpr, w * .045);
  const edge = paint(minus(grow(fat, line * 1.4), fat), "#FFF8E4");
  const out = makeCanvas(img.width, img.height), x = ctx2d(out);
  x.globalAlpha = .22;
  x.drawImage(paint(fat, "#FFE7A8"), 0, 0);
  x.globalAlpha = 1;
  x.drawImage(edge, 0, 0);
  return out;
}

export async function makePiece(svg: string, feat: string, life: string[], px: number, py: number, dpr: number): Promise<Piece> {
  const [img, fi] = await Promise.all([svgImage(svg, px, py), svgImage(feat, px, py)]), opad = Math.ceil(Math.max(px, py) * .08 + 4 * dpr);
  const [pic, outline, near, frames] = await Promise.all([
    makeDragPic(img, px, py, dpr),
    toPic(outlineOf(padded(img, px, py, opad), padded(fi, px, py, opad), px, dpr)),
    toPic(nearOf(padded(img, px, py, opad), px, dpr)),
    Promise.all(life.map(async s => toPic(padded(await svgImage(s, px, py), px, py, Math.ceil(14 * dpr))))),   // the same padding as the piece
  ]);
  return { pic, outline, near, opad, life: frames, px, py };
}
