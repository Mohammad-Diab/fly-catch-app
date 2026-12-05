import { G } from "../game/state";

// pool: how many of BF_COLORS the level may use; colors: butterfly colours in each part of the level;
// flowers: flowers on screen at once, each wanting one of those colours
// (the rest have no flower); flies: most butterflies in the air at once, counting ones still flying away; speed px/s; per: butterflies per flower;
// goal: flowers per level, a multiple of flowers
export interface BfLevel { pool: number; colors: number; flowers: number; flies: number; speed: number; per: number; goal: number }
export const BF_EASY: BfLevel[] = [
  { pool: 3, colors: 1, flowers: 1, flies: 2, speed: 44, per: 2, goal: 3 },
  { pool: 3, colors: 1, flowers: 1, flies: 3, speed: 48, per: 3, goal: 4 },   // one flower that takes three
  { pool: 3, colors: 2, flowers: 2, flies: 3, speed: 54, per: 2, goal: 6 },   // then two flowers
  { pool: 4, colors: 2, flowers: 2, flies: 3, speed: 58, per: 3, goal: 6 },
  { pool: 4, colors: 2, flowers: 2, flies: 4, speed: 64, per: 3, goal: 6 },
];
export const BF_LEVELS: BfLevel[] = [
  { pool: 3, colors: 1, flowers: 1, flies: 2, speed: 48, per: 2, goal: 3 },   // warm-up: every butterfly is right
  { pool: 3, colors: 2, flowers: 2, flies: 3, speed: 52, per: 2, goal: 6 },   // still every butterfly is right, each to its own flower
  { pool: 3, colors: 2, flowers: 1, flies: 3, speed: 56, per: 2, goal: 3 },   // first real choice: only one colour fits
  { pool: 4, colors: 3, flowers: 2, flies: 4, speed: 62, per: 2, goal: 6 },   // one colour has no flower
  { pool: 4, colors: 4, flowers: 2, flies: 4, speed: 68, per: 2, goal: 6 },   // two colours have no flower
];
export const bfLV = () => (G.bfPick ? BF_LEVELS : BF_EASY)[G.level];
