import type { DragPose } from "../game/drag";
import { G } from "../game/state";
import type { Pic } from "../render/sprites";
import type { Piece } from "./look";

// Drawing on the stage canvas. size: the piece's width in CSS pixels

// The standard lifted look of the drag system (drawDragPic), with an opacity and a life frame in place of the picture
export function drawPiece(x: CanvasRenderingContext2D, p: Piece, pose: DragPose, size: number, a: number, frame?: Pic) {
  const pic = p.pic, q = size * pose.k / pic.w, D = pic.img.width * q, E = pic.img.height * q, l = pose.lift;
  const sx = pose.x - D / 2, sy = pose.y - E / 2;
  if (l < 1) { x.globalAlpha = G.sha * (1 - l) * a; x.drawImage(pic.sh, sx, sy + 4, D, E); }
  if (l > 0) { x.globalAlpha = G.sha * .85 * l * a; x.drawImage(pic.up, sx + 3 * l, sy + 4 + 12 * l, D, E); }
  x.globalAlpha = a;
  x.drawImage(frame ?? pic.img, sx, sy, D, E);
  x.globalAlpha = 1;
}

export function drawOutline(x: CanvasRenderingContext2D, p: Piece, cx: number, cy: number, size: number, a: number, k: number) {
  const q = size * k / p.px, D = p.outline.width * q, E = p.outline.height * q;
  x.globalAlpha = a;
  x.drawImage(p.outline, cx - D / 2, cy - E / 2, D, E);
  x.globalAlpha = 1;
}

// The keyboard's choice: a dashed ring in the net's colour, as in Search
export function drawRing(x: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  x.save();
  x.setLineDash([r * .28, r * .2]);
  x.beginPath();
  x.arc(cx, cy, r, 0, Math.PI * 2);
  x.lineWidth = 7; x.strokeStyle = "#fff"; x.stroke();
  x.lineWidth = 4; x.strokeStyle = "#FF7A3D"; x.stroke();
  x.restore();
}
