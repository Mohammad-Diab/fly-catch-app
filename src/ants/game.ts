import { G } from "../game/state";

export interface AntLevel { speed: number; goal: number; foods: number; ants?: number; flies: number }
export const ANT_LEVELS: AntLevel[] = [
  { speed: 140, goal: 3, foods: 1, flies: 2 },
  { speed: 150, goal: 4, foods: 2, flies: 2 },
  { speed: 160, goal: 5, foods: 3, flies: 2 },
  { speed: 170, goal: 6, foods: 4, flies: 2 },
  { speed: 180, goal: 6, foods: 5, flies: 2 },
];
// What does the ant want: ants wait with a wish, the child taps that food in the bar. A star for each group fed (goal = groups)
export const ANT_PICK_LEVELS: AntLevel[] = [
  { speed: 140, goal: 3, foods: 1, ants: 1, flies: 2 },
  { speed: 150, goal: 3, foods: 2, ants: 2, flies: 2 },
  { speed: 160, goal: 3, foods: 3, ants: 2, flies: 2 },
  { speed: 170, goal: 3, foods: 4, ants: 3, flies: 2 },
  { speed: 180, goal: 4, foods: 5, ants: 3, flies: 2 },
];
export const antLevels = () => G.antPick ? ANT_PICK_LEVELS : ANT_LEVELS;
export const antLV = () => antLevels()[G.level];
