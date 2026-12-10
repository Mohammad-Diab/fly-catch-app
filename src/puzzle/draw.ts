import type { DragPic, DragPose } from "../game/drag";
import { G } from "../game/state";

// Drawing on the stage canvas, in CSS pixels

// The drag system's lifted look (drawDragPic) with an opacity; size: the piece's width
export function drawPiece(x: CanvasRenderingContext2D, pic: DragPic, pose: DragPose, size: number, a: number) {
  const q = size * pose.k / pic.w, D = pic.img.width * q, E = pic.img.height * q, l = pose.lift;
  const sx = pose.x - D / 2, sy = pose.y - E / 2;
  if (l < 1) { x.globalAlpha = G.sha * (1 - l) * a; x.drawImage(pic.sh, sx, sy + 4, D, E); }
  if (l > 0) { x.globalAlpha = G.sha * .85 * l * a; x.drawImage(pic.up, sx + 3 * l, sy + 4 + 12 * l, D, E); }
  x.globalAlpha = a;
  x.drawImage(pic.img, sx, sy, D, E);
  x.globalAlpha = 1;
}

// The keyboard's choice of a place on the board: a dashed box in the net's colour, like the ring round a piece, just
// outside the piece held over it
export function drawBox(x: CanvasRenderingContext2D, bx: number, by: number, w: number, h: number) {
  const m = -(Math.max(w, h) * .07 + 8), r = Math.min(w, h) * .12, u = Math.min(w, h) * .14;
  x.save();
  x.setLineDash([u, u * .7]);
  x.beginPath();
  x.roundRect(bx + m, by + m, w - 2 * m, h - 2 * m, r);
  x.lineWidth = 7; x.strokeStyle = "#fff"; x.stroke();
  x.lineWidth = 4; x.strokeStyle = "#FF7A3D"; x.stroke();
  x.restore();
}
