import { antLV, type AntLevel } from "../ants/game";
import { bfLV, type BfLevel } from "../butterflies/game";
import { findLV, type FindLevel } from "../find/game";
import { puzzleLV, type PuzzleLevel } from "../puzzle/game";
import { shapeLV, type ShapeLevel } from "../shapes/game";
import { G, type Mode } from "./state";
import { clamp } from "./utils";

// Kids and bees modes, each level one even step harder; speed in px/s, rest = rests per second, restDur = rest length range (s)
export interface FlyLevel { flies: number; goal: number; speed: number; rest: number; restDur: [number, number] }
export const LEVELS: FlyLevel[] = [
  { flies: 1, goal:  5, speed:  90, rest: .55, restDur: [1.2, 2.2] },
  { flies: 2, goal:  8, speed: 110, rest: .49, restDur: [1.15, 2.05] },
  { flies: 3, goal: 11, speed: 130, rest: .43, restDur: [1.1, 1.9] },
  { flies: 4, goal: 14, speed: 150, rest: .37, restDur: [1.05, 1.75] },
  { flies: 5, goal: 17, speed: 170, rest: .31, restDur: [1, 1.6] },
];
// Challenge keeps its own tuned curve, scaled further by CH below
export const CH_LEVELS: FlyLevel[] = [
  { flies: 1, goal:  5, speed:  90, rest: .55, restDur: [1.2, 2.2] },
  { flies: 2, goal:  8, speed: 125, rest: .45, restDur: [1.05, 2.05] },
  { flies: 3, goal: 12, speed: 160, rest: .38, restDur: [.9, 1.9] },
  { flies: 4, goal: 16, speed: 195, rest: .30, restDur: [.75, 1.75] },
  { flies: 5, goal: 20, speed: 230, rest: .24, restDur: [.6, 1.6] },
];

// Tuned by simulating pro, average and beginner players on laptop and phone
export const CH = { speed: 1.5, rest: .4, restDur: .6, net: .72, reach: .15 };
export const ALLOT = [20, 10, 10, 11, 13];   // seconds added per level; leftover carries over
export const TIME_PTS = 200;   // points per remaining second at finish
export const MULTI: Record<number, number> = { 1: 1, 2: 1.5, 3: 2, 4: 3, 5: 4 };
// Fly size multipliers per mode
export const SIZES: Partial<Record<Mode, number[]>> = { kids: [1, 1.2, 1.4], bees: [1, 1.2, 1.4], challenge: [.7, .85, 1, 1.2] };
export const BEE = {
  chance: [.45, .45, .3, .3, .3],   // more frequent in levels 1 and 2
  life: 30,   // safety cap if it never reaches the flower
  speed: .85,
  sip: [5.5, 6.5],   // about 6 seconds on the flower
};
export const FLY_LIFE = [25, 25];   // safety cap; flies normally leave after 3-4 rests
export const sizePts = (sc: number) => clamp(1 / sc, .85, 1.45);   // smaller fly is harder, so more points
export const isCh = () => G.MODE === "challenge";
export type Level = FlyLevel | BfLevel | AntLevel | FindLevel | ShapeLevel | PuzzleLevel;
export const flyLV = (): FlyLevel => isCh() ? CH_LEVELS[G.level] : LEVELS[G.level];
export const LV = (): Level => isCh() ? CH_LEVELS[G.level] : G.MODE === "butterflies" ? bfLV() : G.MODE === "ants" ? antLV() : G.MODE === "find" ? findLV() : G.MODE === "shapes" ? shapeLV() : G.MODE === "puzzle" ? puzzleLV() : LEVELS[G.level];
