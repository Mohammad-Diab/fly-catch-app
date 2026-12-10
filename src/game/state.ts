import type { Ant, Food } from "../ants/game";
import type { BfSet, Bug, GardenFlower } from "../butterflies/game";
import type { FindDeco, FindThing } from "../find/game";
import type { Fly } from "../flies/game";
import type { BeeFlower } from "../flies/look";

export type Mode = "kids" | "bees" | "challenge" | "butterflies" | "ants" | "find" | "shapes" | "puzzle";

// The game's shared mutable state: every value more than one module reads or writes lives here, read and written as G.x
export const G = {
  muted: false,
  lang: "",
  // Measurements: play area, fly size, net radius, room under the HUD; B, F, A: butterfly, garden flower and ant sizes
  W: 0, H: 0, MIN: 0, S: 70, NET_R: 60, TOP_PAD: 80,
  B: 80, F: 140, A: 90,
  MODE: "kids" as Mode, bfPick: false, antPick: false,
  level: 0, caughtInLevel: 0, running: false, paused: false, gameOver: false,
  pending: 0, gen: 0, endTimer: undefined as number | undefined,
  resumeQueue: [] as (() => void)[],
  clock: 0, timeLeft: 0, shownTime: -1, lowTick: -1,
  score: 0, streak: 0, bestStreak: 0, swings: 0, goodSwings: 0,
  flies: [] as Fly[], beeFlowers: [] as BeeFlower[], lastKind: "fly" as Fly["kind"],
  // Butterfly garden: butterflies on screen, every garden flower on screen (wilting ones too), the flowers still in play, this part's colours
  bugs: [] as Bug[], garden: [] as GardenFlower[], bfFlowers: [] as GardenFlower[], bfSet: null as BfSet | null,
  // Feed the ants and What does the ant want: ants on the ground, food on the ground or carried
  ants: [] as Ant[], foods: [] as Food[],
  // Search: the things hidden in this picture, and the decorations a tap on shows the usual mistake
  findThings: [] as FindThing[], findDecos: [] as FindDeco[],
  // The mouse (or the keyboard net): the cursor net shows while aiming at the play area
  usingMouse: false, mouseIn: false, overUI: false, swooping: false, lastMouse: null as { x: number; y: number } | null,
  // Shadow strength, lighter while clouds cover the sun
  sha: .28,
};
