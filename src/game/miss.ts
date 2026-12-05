import { sfx } from "./sound";
import { G } from "./state";

// A short synthesized "nuh-uh" in every language; skips while the last one is still sounding, to avoid overlap
let last = -Infinity;
export const miss = {
  sayNow() {
    if (G.muted) return;
    const now = performance.now();
    if (now - last < 600) return;
    last = now;
    sfx.no();
  },
  reset() { last = -Infinity; },
};
