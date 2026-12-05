import { G } from "../game/state";

// Later levels hide more, smaller things, and from level 4 one kind comes in several colours, so the colour matters
// Each level is three rounds in its picture; a round's star comes once everything asked for is found
export interface FindLevel { goal: number; find: number; things: number; many: number; colors: boolean; size: number; flies: number }
export const FIND_LEVELS: FindLevel[] = [
  { goal: 3, find: 3, things: 4, many: 1, colors: false, size: 1.7, flies: 3 },
  { goal: 3, find: 3, things: 5, many: 2, colors: false, size: 1.5, flies: 3 },
  { goal: 3, find: 4, things: 7, many: 2, colors: false, size: 1.35, flies: 3 },
  { goal: 3, find: 4, things: 8, many: 3, colors: true, size: 1.25, flies: 3 },
  { goal: 3, find: 5, things: 9, many: 3, colors: true, size: 1.15, flies: 3 },
];
export const findLV = () => FIND_LEVELS[G.level];
