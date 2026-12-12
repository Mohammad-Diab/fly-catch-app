import { DECO, basket, bed, bench, bloom, bush, cart, cloth, fence, fern, ground, jetty, lawn, log, pond, rock, rows, steps, stump, sunflowers, toadstool, tree } from "../find/draw";
import { type Kind, type Prop, type Scene, SH, SW } from "./art";

// "Build the picture": the pictures, each one whole garden painted from the Search parts, with the game's bugs, flowers
// and food in it. u, v: shares of the picture's width and height; a thing's size is a share of its height, grown by its
// kind (GROW) so the small bugs read as well as the big flowers

const GROW: Partial<Record<Kind, number>> = { bee: 1.8, fly: 1.8, ladybug: 1.8, ant: 1.6, food: 1.6, butterfly: 1.5, mushroom: 1.4, flower: 1.3, daisy: 1.3, hill: 1.3 };
const P = (k: Kind, u: number, v: number, s: number, more: Partial<Prop> = {}): Prop => ({ k, x: u * SW, y: v * SH, s: s * SH * (GROW[k] ?? 1.1), ...more });
const DARK = ["#3F9B53", "#378C49", "#4AA75C"], SOFT = ["#7FC46A", "#6DB85C", "#8FD079"];
const BLUE = ["#F2F7FF", "#2F6FB0", "#5B9BE0"], YELLOW = ["#FFFBEA", "#C9971C", "#F2C440"];

export const SCENES: Scene[] = [
  { id: "garden", horizon: .42, paint(p) {
    ground(p, .45);
    tree(p, "t", .14, .76, .24);
    fence(p, "f", .5, 1.02, .6);
    bed(p, "b", .52, .99, .74, .032, 0, false);
    bush(p, "bu", .42, .64, .1);
    pond(p, "p", .72, .88, .12, .065);
    rock(p, "r", .9, .7, .05);
    lawn(p, "l", [[.32, .62], [.56, .97]]);
  }, props: [
    P("sun", .88, .15, .17), P("cloud", .52, .13, .2), P("butterfly", .62, .3, .13, { look: 1 }), P("bee", .36, .36, .1),
    P("ladybug", .43, .6, .06, { rot: 20 }), P("mushroom", .27, .8, .11), P("flower", .46, .86, .17, { look: 3 }), P("ant", .12, .92, .11),
  ] },

  { id: "pond", horizon: .38, paint(p) {
    ground(p, .4, "#7CC96F", "#70BE64");
    tree(p, "t", .87, .62, .24, 4, SOFT);
    bush(p, "bu", .07, .54, .1);
    pond(p, "p", .47, .75, .33, .17, 4);
    jetty(p, "j", .1, .74, .24);
    rock(p, "r", .14, .92, .06, true);
    bed(p, "b", .28, .66, .5, .03, 0, false);
    lawn(p, "l", [[.9, .95], [.68, .52]]);
  }, props: [
    P("sun", .14, .14, .16), P("cloud", .62, .12, .22), P("fly", .52, .5, .09), P("butterfly", .3, .3, .12, { look: 2 }),
    P("ladybug", .62, .7, .06, { rot: -25 }), P("daisy", .93, .86, .17, { look: 1 }), P("mushroom", .76, .6, .1, { look: 1 }), P("ant", .2, .7, .09),
  ] },

  { id: "picnic", horizon: .4, paint(p) {
    ground(p, .43);
    tree(p, "t", .84, .68, .26, 4);
    bench(p, "be", .17, .6, .2);
    bush(p, "bu", .03, .74, .11);
    cloth(p, "c", .43, .8, .52, 3, BLUE);
    basket(p, "ba", p.X(.66), p.Y(.73), .1);
    bed(p, "b", .02, .4, .98, .036, 0, true);
    lawn(p, "l", [[.6, .55], [.95, .95]]);
  }, props: [
    P("sun", .5, .13, .16), P("cloud", .2, .13, .2), P("food", .335, .81, .075, { look: 2 }), P("food", .43, .755, .075, { look: 4 }),
    P("food", .525, .81, .075, { look: 3 }), P("ant", .2, .88, .09), P("ant", .27, .93, .08), P("bee", .62, .38, .1),
    P("butterfly", .32, .3, .12, { look: 3 }), P("food", .17, .54, .07, { look: 1 }),
  ] },

  { id: "forest", horizon: .43, paint(p) {
    ground(p, .46, "#5FAF5C", "#55A352");
    tree(p, "a", .1, .72, .22, 2, DARK);
    tree(p, "b", .5, .6, .18, 2, DARK);
    tree(p, "c", .88, .74, .23, 2, DARK);
    fern(p, "fa", .25, .64, .11);
    fern(p, "fb", .64, .72, .11);
    log(p, "l", .34, .87, .3);
    stump(p, "s", .72, .92, .06);
    rock(p, "r", .95, .96, .05, true);
  }, props: [
    P("cloud", .72, .1, .18), P("butterfly", .3, .36, .12), P("mushroom", .12, .9, .11, { look: 0 }), P("mushroom", .56, .92, .1, { look: 2 }),
    P("ladybug", .38, .79, .06, { rot: 80 }), P("ant", .72, .76, .08), P("mushroom", .86, .8, .09, { look: 4 }), P("bee", .68, .4, .09),
  ] },

  { id: "field", horizon: .38, paint(p) {
    ground(p, .4, "#8FCB6B", "#83C060");
    sunflowers(p, "su", .55, .99, .5, 5);
    fence(p, "f", .52, 1.01, .55);
    tree(p, "t", .1, .66, .22, 2);
    rows(p, "ra", .22, .7, .64, 7);
    rows(p, "rb", .18, .66, .78, 7);
    rows(p, "rc", .14, .62, .92, 7);
    cart(p, "c", .84, .88, .22);
  }, props: [
    P("sun", .3, .13, .16), P("bee", .72, .26, .09), P("butterfly", .4, .36, .12, { look: 2 }), P("food", .8, .705, .07, { look: 2 }),
    P("food", .875, .705, .07, { look: 3 }), P("ladybug", .31, .6, .055, { rot: 30 }), P("fly", .52, .7, .08), P("mushroom", .05, .9, .1, { look: 3 }),
  ] },

  { id: "anthill", horizon: .42, paint(p) {
    ground(p, .45);
    tree(p, "t", .9, .64, .2, 3);
    bush(p, "bu", .1, .58, .1);
    fence(p, "f", .3, .7, .52);
    rock(p, "r", .24, .66, .06);
    fern(p, "fe", .12, .8, .1);
    bed(p, "b", 0, .36, .97, .034, 0, true);
    lawn(p, "l", [[.72, .66], [.95, .95]]);
  }, props: [
    P("sun", .14, .14, .16), P("cloud", .62, .12, .2), P("hill", .54, .72, .36), P("ant", .33, .84, .1), P("ant", .44, .92, .09),
    P("ant", .76, .86, .1, { flip: true }), P("food", .22, .88, .07, { look: 0 }), P("food", .86, .9, .075, { look: 1 }),
    P("butterfly", .76, .32, .12, { look: 0 }), P("daisy", .63, .58, .14, { look: 2 }),
  ] },

  { id: "meadow", horizon: .44, paint(p) {
    ground(p, .47, "#7CC96F", "#70BE64");
    tree(p, "t", .86, .58, .14, 2, SOFT);
    bed(p, "a", 0, .7, .62, .028, 0, false);
    bed(p, "b", .05, 1, .78, .034, 0, true);
    bed(p, "c", 0, .96, .95, .04, 0, true);
  }, props: [
    P("sun", .12, .14, .17), P("cloud", .5, .14, .2), P("butterfly", .3, .34, .12, { look: 0 }), P("butterfly", .62, .4, .11, { look: 1 }),
    P("butterfly", .86, .2, .1, { look: 2 }), P("bee", .46, .58, .09), P("flower", .16, .8, .17, { look: 3 }), P("flower", .7, .84, .17, { look: 2 }),
    P("daisy", .44, .86, .15, { look: 0 }),
  ] },

  { id: "stream", horizon: .4, paint(p) {
    ground(p, .43, "#7CC96F", "#70BE64");
    tree(p, "t", .12, .62, .2, 3, SOFT);
    bush(p, "bu", .88, .56, .1);
    pond(p, "p", .52, .76, .46, .11, 2);
    steps(p, "s", [[.36, .75], [.5, .78], [.64, .74]], true);
    fern(p, "f", .9, .9, .11);
    rock(p, "r", .06, .88, .06, true);
    lawn(p, "l", [[.42, .55], [.3, .97]]);
  }, props: [
    P("sun", .82, .14, .16), P("cloud", .42, .12, .2), P("ladybug", .5, .74, .06, { rot: 10 }), P("fly", .66, .5, .08),
    P("butterfly", .34, .34, .12, { look: 1 }), P("mushroom", .22, .92, .1, { look: 1 }), P("ant", .76, .93, .09, { flip: true }), P("daisy", .66, .58, .14, { look: 3 }),
  ] },

  { id: "glade", horizon: .44, paint(p) {
    ground(p, .47, "#5FAF5C", "#55A352");
    tree(p, "a", .14, .66, .24, 3, DARK);
    tree(p, "b", .86, .62, .2, 3, DARK);
    stump(p, "s", .5, .84, .09);
    fern(p, "f", .32, .7, .1);
    fern(p, "g", .7, .72, .1);
    p.back += toadstool(p.X(.6), p.Y(.63), 22) + toadstool(p.X(.38), p.Y(.61), 18);
  }, props: [
    P("cloud", .5, .14, .2), P("ladybug", .5, .7, .06), P("mushroom", .3, .9, .12, { look: 0 }), P("mushroom", .68, .92, .11, { look: 1 }),
    P("mushroom", .1, .92, .09, { look: 3 }), P("mushroom", .9, .88, .09, { look: 2 }), P("butterfly", .5, .3, .12, { look: 3 }), P("ant", .4, .97, .08),
  ] },

  { id: "fence", horizon: .42, paint(p) {
    ground(p, .45);
    sunflowers(p, "su", 0, .4, .58, 4);
    fence(p, "f", -.02, 1.02, .6);
    bush(p, "bu", .58, .62, .1);
    bench(p, "be", .82, .82, .2);
    bed(p, "b", 0, .6, .96, .036, 0, true);
    lawn(p, "l", [[.5, .8], [.98, .97]]);
  }, props: [
    P("sun", .64, .14, .16), P("cloud", .9, .12, .18), P("bee", .22, .24, .09), P("ladybug", .44, .5, .06, { rot: 90 }),
    P("butterfly", .68, .34, .12, { look: 2 }), P("food", .78, .755, .07, { look: 3 }), P("ant", .88, .77, .08, { flip: true }), P("flower", .34, .82, .16, { look: 1 }),
  ] },

  { id: "jetty", horizon: .38, paint(p) {
    ground(p, .41);
    tree(p, "t", .1, .64, .22, 3);
    pond(p, "p", .72, .74, .3, .2, 3);
    jetty(p, "j", .48, .66, .24);
    cloth(p, "c", .26, .84, .36, 2, YELLOW);
    basket(p, "ba", p.X(.4), p.Y(.79), .09);
    lawn(p, "l", [[.5, .95], [.06, .95]]);
  }, props: [
    P("sun", .86, .13, .16), P("cloud", .4, .12, .2), P("food", .2, .84, .07, { look: 4 }), P("food", .3, .8, .07, { look: 2 }),
    P("ant", .12, .92, .08), P("fly", .62, .44, .08), P("butterfly", .34, .34, .12, { look: 0 }), P("ladybug", .85, .66, .055, { rot: -40 }),
  ] },

  { id: "hilltop", horizon: .5, paint(p) {
    ground(p, .52, "#7CC96F", "#70BE64");
    p.back += `<path d="M-20 ${p.Y(.66)}Q${p.X(.5)} ${p.Y(.38)} ${p.W + 20} ${p.Y(.66)}V${p.H}H-20Z" fill="#6CC26A" stroke="#2F7A3E" stroke-width="3"/>`;
    tree(p, "t", .5, .62, .26, 4);
    bench(p, "be", .74, .66, .16);
    bed(p, "b", 0, 1, .93, .036, 0, true);
    rock(p, "r", .2, .7, .05);
  }, props: [
    P("sun", .14, .15, .17), P("cloud", .86, .14, .2), P("butterfly", .2, .44, .12, { look: 1 }), P("butterfly", .84, .4, .11, { look: 3 }),
    P("food", .7, .61, .065, { look: 1 }), P("mushroom", .36, .66, .1, { look: 0 }), P("ant", .6, .8, .09), P("daisy", .1, .84, .16, { look: 0 }),
  ] },

  { id: "patch", horizon: .4, paint(p) {
    ground(p, .43, "#8FCB6B", "#83C060");
    bush(p, "bu", .1, .54, .11);
    tree(p, "t", .9, .62, .2, 2);
    rows(p, "ra", .3, .78, .6, 6);
    rows(p, "rb", .26, .74, .74, 6);
    log(p, "l", .2, .9, .26);
    basket(p, "ba", p.X(.86), p.Y(.92), .11);
    rock(p, "r", .62, .92, .05);
  }, props: [
    P("sun", .5, .13, .16), P("cloud", .16, .13, .18), P("bee", .62, .36, .09), P("ladybug", .44, .57, .055, { rot: -20 }),
    P("food", .86, .85, .08, { look: 2 }), P("ant", .3, .82, .08), P("butterfly", .3, .34, .12, { look: 2 }), P("mushroom", .74, .94, .09, { look: 4 }),
  ] },

  { id: "orchard", horizon: .42, paint(p) {
    ground(p, .45);
    tree(p, "a", .16, .7, .22, 3);
    tree(p, "b", .62, .62, .2, 3, SOFT);
    bench(p, "be", .4, .74, .18);
    bush(p, "bu", .9, .66, .1);
    bed(p, "b", .45, 1, .96, .036, 0, true);
    p.front += bloom(p.X(.08), p.Y(.9), 18, DECO[0], true) + bloom(p.X(.3), p.Y(.92), 16, DECO[2], true);
  }, props: [
    P("sun", .9, .15, .16), P("cloud", .4, .12, .2), P("food", .36, .68, .07, { look: 4 }), P("bee", .84, .44, .09),
    P("butterfly", .38, .38, .12, { look: 0 }), P("ladybug", .62, .5, .06, { rot: 15 }), P("mushroom", .22, .8, .1, { look: 2 }), P("ant", .52, .88, .09, { flip: true }),
  ] },

  { id: "bushes", horizon: .42, paint(p) {
    ground(p, .45, "#7CC96F", "#70BE64");
    bed(p, "bd", .2, .78, .5, .026, 0, false);
    bush(p, "a", .1, .6, .12);
    bush(p, "b", .5, .56, .1);
    bush(p, "c", .9, .62, .12);
    pond(p, "p", .62, .84, .16, .08, 2);
    fern(p, "f", .26, .86, .11);
    rock(p, "r", .86, .9, .06, true);
    lawn(p, "l", [[.36, .64], [.06, .95]]);
  }, props: [
    P("sun", .3, .14, .16), P("cloud", .74, .13, .2), P("butterfly", .3, .36, .12, { look: 2 }), P("fly", .64, .66, .08),
    P("mushroom", .4, .9, .11, { look: 0 }), P("ladybug", .9, .55, .06, { rot: 30 }), P("ant", .16, .76, .09), P("daisy", .74, .58, .14, { look: 3 }),
  ] },
];
