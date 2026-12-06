import { finish } from "../game/flow";
import { burst, levelUp, renderStars } from "../game/hud";
import { BEE, CH, FLY_LIFE, LEVELS, SIZES, flyLV, isCh } from "../game/levels";
import { bounds } from "../game/measure";
import { sfx, type Voice } from "../game/sound";
import { G } from "../game/state";
import { angDiff, clamp, lerpDeg, rand } from "../game/utils";
import { PETALS } from "./art";
import type { BeeFlower, FlierLook, Kind } from "./look";

// Kids, bees and challenge: the flies and bees, the bees' flowers, catching and refilling

export interface Fly extends FlierLook {
  heading: number; target: number; top: boolean;
  spdK: number; speed: number; turn: number;
  state: "fly" | "rest" | "slide" | "exit" | "caught";
  rest: number; tw: number; rotTarget: number; entered: boolean;
  vy: number; slideT: number; dead: boolean; born: number | null; sc: number; z: number;
  life: number; exitK: number; bump: number;
  phase: "go" | "sip" | "done" | null; sip: boolean; flower: BeeFlower | null;
  voice: Voice | null; vl: number; vp: number; restsLeft: number;
  leftNat?: boolean; landed?: boolean; dodged?: boolean;
}

export const isAlive = (f: Fly) => f.state === "fly" || f.state === "rest";
export const isBee = (f: Fly) => f.kind === "bee";
export const leaving = (f: Fly) => f.state === "exit" && G.running;   // flying off screen while the game is still running
const aliveCount = () => G.flies.filter(f => isBee(f) ? !f.dead : (isAlive(f) || (f.leftNat && f.state === "exit"))).length + G.pending;
function chooseKind(): Kind | null {
  if (G.MODE !== "bees") return "fly";
  const fliesNow = G.flies.filter(f => !isBee(f) && isAlive(f)).length;
  const last = G.level === LEVELS.length - 1;
  // Last level: never spawn more flies than needed to win
  if (last && fliesNow >= flyLV().goal - G.caughtInLevel) return Math.random() < BEE.chance[G.level] ? "bee" : null;
  // No two bees in a row while no flies are on screen
  if (G.lastKind === "bee" && fliesNow === 0) return "fly";
  return Math.random() < BEE.chance[G.level] ? "bee" : "fly";
}
const baseSpeed = () => flyLV().speed * clamp(G.MIN / 700, .62, 1.15) * (isCh() ? CH.speed : 1);
const restChance = () => flyLV().rest * (isCh() ? CH.rest : 1);

function spawnFly(kind: Kind = "fly") {
  const pool = SIZES[G.MODE]!;
  const sc = pool[Math.floor(Math.random() * pool.length)];
  const Z = G.S * sc;

  const flower = kind === "bee" ? plantFlower() : null;
  let edge = Math.floor(Math.random() * 4);
  if (flower) edge = flower.x < G.W / 2 ? 1 : 0;   // enter from the far side for a longer trip to the flower
  let x, y;
  if (edge === 0)      { x = -Z;    y = rand(G.TOP_PAD, G.H - Z); }
  else if (edge === 1) { x = G.W + Z; y = rand(G.TOP_PAD, G.H - Z); }
  else if (edge === 2) { x = rand(Z, G.W - Z); y = -Z; }
  else                 { x = rand(Z, G.W - Z); y = G.H + Z; }
  let tx = rand(G.W * .25, G.W * .75), ty = rand(Math.max(G.TOP_PAD + Z, G.H * .3), G.H * .72);
  if (flower) {   // start above the flower and head down to it
    y = clamp(flower.y - rand(40, 150), G.TOP_PAD + Z * .5, G.H - Z);
    tx = flower.x; ty = flower.y;
  }
  const heading = Math.atan2(ty - y, tx - x);
  const k = rand(.85, 1.15);

  G.flies.push({
    x, y, heading, target: heading, flying: true, top: false, caughtAt: -1, dodgeAt: -1, dizzyAt: -1,
    spdK: k, speed: baseSpeed() * k, turn: rand(.6, 1.2),
    state: "fly", rest: 0, tw: 0, rotTarget: 0, entered: false,
    rot: heading * 180 / Math.PI + 90, t: 0, wob: rand(0, 6.28),
    vy: 0, slideT: 0, xOff: 0, dead: false, born: null, sc, z: Z,
    kind, life: kind === "bee" ? BEE.life : rand(FLY_LIFE[0], FLY_LIFE[1]), exitK: 2, bump: 0,
    phase: kind === "bee" ? "go" : null, sip: false, flower,
    voice: sfx.voice(kind), vl: -1, vp: 9,
    restsLeft: Math.random() < .5 ? 3 : 4,
  });
}

export function step(dt: number) {
  for (const f of G.flies) {
    const Z = G.S * f.sc, b = bounds(Z * .5);
    f.t += dt;
    if (f.bump > 0) f.bump -= dt;
    if (f.entered && isAlive(f)) {
      f.life -= dt;
      if (isBee(f)) { if (f.life <= 0) beeDone(f); }   // safety cap
      else if (G.MODE === "bees" && f.life <= 0) { f.leftNat = true; leave(f, 1.3); }
    }

    if (f.state === "fly") {
      // Ease existing flies toward the new level's speed
      f.speed += (baseSpeed() * f.spdK * (isBee(f) ? BEE.speed : 1) - f.speed) * Math.min(1, dt * 1.2);
      // Bee heads to its flower
      let near = 1;
      if (isBee(f) && f.phase === "go" && f.flower) {
        const fd = Math.hypot(f.flower.x - f.x, f.flower.y - f.y);
        f.target = Math.atan2(f.flower.y - f.y, f.flower.x - f.x);
        f.turn = 1;
        near = 2.2 * clamp(fd / (Z * 2.2), .25, 1);   // fast toward the flower, slowing when close
        if (f.entered && fd < Z * .35) {
          f.phase = "sip"; f.sip = true; f.landed = false; f.state = "rest";
          f.rest = rand(BEE.sip[0], BEE.sip[1]); f.tw = 0; f.rotTarget = f.rot;
        }
      }
      f.turn -= dt;
      if (f.turn <= 0) {
        const tx = rand(b.minX + 30, b.maxX - 30), ty = rand(b.minY + 20, b.maxY - 20);
        f.target = Math.atan2(ty - f.y, tx - f.x) + rand(-.5, .5);
        f.turn = rand(.45, 1.3);
      }
      f.heading += clamp(angDiff(f.target, f.heading), -3.2 * dt, 3.2 * dt);
      const hd = f.heading + Math.sin(f.t * 9 + f.wob) * (isBee(f) ? .16 : .32);
      const sp = f.speed * near * (1 + Math.sin(f.t * 3.1 + f.wob) * .18);
      f.x += Math.cos(hd) * sp * dt;
      f.y += Math.sin(hd) * sp * dt;

      if (!f.entered) {
        if (f.x > b.minX && f.x < b.maxX && f.y > b.minY && f.y < b.maxY) { f.entered = true; f.born = G.clock; }
      } else {
        if (f.x < b.minX) { f.x = b.minX; f.heading = Math.PI - f.heading; f.target = f.heading; }
        if (f.x > b.maxX) { f.x = b.maxX; f.heading = Math.PI - f.heading; f.target = f.heading; }
        if (f.y < b.minY) { f.y = b.minY; f.heading = -f.heading; f.target = f.heading; }
        if (f.y > b.maxY) { f.y = b.maxY; f.heading = -f.heading; f.target = f.heading; }
        if (!isBee(f) && Math.random() < dt * restChance()) {   // bees only rest on flowers
          f.state = "rest"; f.rest = rand(...flyLV().restDur) * (isCh() ? CH.restDur : 1); f.tw = 0; f.rotTarget = f.rot;
          f.flying = false;
        }
      }
      f.rot = lerpDeg(f.rot, hd * 180 / Math.PI + 90, clamp(dt * 10, 0, 1));

    } else if (f.state === "rest") {
      f.rest -= dt; f.tw -= dt;
      if (f.sip && f.flower) {   // sipping on the flower
        const tx = f.flower.x + Math.sin(f.t * 2.2) * 2;
        const ty = f.flower.y - Z * .08 + Math.sin(f.t * 5) * 1.8;
        const k = Math.min(1, dt * 4.5);   // smooth landing, no jump
        f.x += (tx - f.x) * k;
        f.y += (ty - f.y) * k;
        if (!f.landed && Math.hypot(tx - f.x, ty - f.y) < 4) {
          f.landed = true; f.flying = false;   // landed: fold wings
        }
      }
      if (f.tw <= 0) { f.tw = rand(.35, .8); f.rotTarget = f.rot + rand(-14, 14); }
      f.rot = lerpDeg(f.rot, f.rotTarget, clamp(dt * 12, 0, 1));
      if (f.rest <= 0) {
        if (f.sip) beeDone(f);
        else if (G.MODE === "bees" && !isBee(f) && --f.restsLeft <= 0) {
          f.leftNat = true; leave(f, 1.3);   // rested 3-4 times: leave
        } else {
          f.state = "fly"; f.flying = true;
          f.heading = f.target = rand(0, Math.PI * 2); f.turn = rand(.3, .8);
        }
      }

    } else if (f.state === "slide") {
      // Slide down the glass: slow at first, then accelerating
      f.slideT += dt;
      f.vy += 540 * dt;
      f.y += f.vy * dt;
      f.xOff = Math.sin(f.slideT * 8) * 5 * Math.max(0, 1 - f.slideT * .7);
      f.rot = lerpDeg(f.rot, 180, clamp(dt * 2.4, 0, 1));
      if (f.y > G.H + Z) f.dead = true;

    } else if (f.state === "exit") {
      f.x += Math.cos(f.heading) * f.speed * f.exitK * dt;
      f.y += Math.sin(f.heading) * f.speed * f.exitK * dt;
      f.rot = lerpDeg(f.rot, f.heading * 180 / Math.PI + 90, clamp(dt * 10, 0, 1));
      if (f.x < -Z * 2 || f.x > G.W + Z * 2 || f.y < -Z * 2 || f.y > G.H + Z * 2) f.dead = true;
    }

  }
  collide();
  if (G.flies.some(f => f.dead)) {
    const refill = G.flies.some(f => f.dead && (isBee(f) || f.leftNat));
    G.flies = G.flies.filter(f => { if (f.dead && f.voice) f.voice.stop(); return !f.dead; });
    if (refill && G.running) fill();   // freed slot for a new fly or bee
  }
}

// Soft collisions: no overlap, each bounces away
function collide() {
  const act = G.flies.filter(f => isAlive(f) || f.state === "exit");   // includes entering and fleeing ones
  for (let i = 0; i < act.length; i++) for (let j = i + 1; j < act.length; j++) {
    const a = act[i], c = act[j];
    const dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy) || .001;
    const min = (a.sc + c.sc) * G.S * .42;
    if (d >= min) continue;
    const aFix = a.sip, cFix = c.sip;   // a sipping bee is never pushed
    if (aFix && cFix) continue;
    const nx = dx / d, ny = dy / d, push = min - d;
    const wa = aFix ? 0 : cFix ? 1 : .5, wc = cFix ? 0 : aFix ? 1 : .5;
    a.x -= nx * push * wa; a.y -= ny * push * wa;
    c.x += nx * push * wc; c.y += ny * push * wc;
    if (!aFix && !(a.bump > 0)) bounce(a, Math.atan2(-ny, -nx));
    if (!cFix && !(c.bump > 0)) bounce(c, Math.atan2(ny, nx));
  }
}
function bounce(f: Fly, away: number) {
  f.heading = f.target = away + rand(-.45, .45);
  f.turn = rand(.5, .9); f.bump = .45;
  if (f.state === "rest") { f.state = "fly"; f.flying = true; }   // a resting one takes off
}

// Bee flowers
function plantFlower() {
  const F = G.S * 1.45;
  let x: number, base: number, tries = 0;
  do {
    x = rand(G.W * .12, G.W * .88);
    base = rand(G.H * .86, G.H * .98);   // root in the green ground strip
  } while (++tries < 12 && G.flies.some(f => f.flower && Math.abs(f.flower.x - x) < F * 1.1));
  const fl = { x, y: base - F * .75, base, F, c: PETALS[Math.floor(Math.random() * PETALS.length)], t: 0, wiltAt: -1 };
  G.beeFlowers.push(fl);
  sfx.bloom();
  return fl;
}
export function wiltFlower(fl: BeeFlower | null) {
  if (fl && fl.wiltAt < 0) fl.wiltAt = fl.t;
}
function beeDone(f: Fly) {
  f.sip = false; f.phase = "done";
  wiltFlower(f.flower); f.flower = null;
  leave(f, 1.3);
}

// Fly off toward the nearest edge
function leave(f: Fly, k: number) {
  const dl = f.x, dr = G.W - f.x, dtp = f.y, db = G.H - f.y, m = Math.min(dl, dr, dtp, db);
  f.heading = (m === dl ? Math.PI : m === dr ? 0 : m === dtp ? -Math.PI / 2 : Math.PI / 2) + rand(-.3, .3);
  f.state = "exit"; f.exitK = k; f.flying = true;
}

// A hit bee panics and flees away from the net
export function dodge(f: Fly, px: number, py: number) {
  f.dodged = true;
  f.sip = false; f.phase = "done";
  wiltFlower(f.flower); f.flower = null;
  f.heading = Math.atan2(f.y - py, f.x - px) + rand(-.25, .25);
  f.state = "exit"; f.exitK = 3.2; f.flying = true; f.dodgeAt = f.t;
}

export function catchFly(f: Fly) {
  f.state = "caught";
  f.flying = false; f.caughtAt = f.t; f.top = true;
  burst(f.x, f.y, G.S * f.sc);
  const g = G.gen;
  setTimeout(() => {
    if (g !== G.gen) return;
    f.state = "slide"; f.vy = 18; f.slideT = 0;
    f.dizzyAt = f.t;
    sfx.squeak();
  }, 480);
}

export function registerCatch() {
  if (G.gameOver) return;
  G.caughtInLevel++;
  renderStars(true);
  if (G.caughtInLevel >= flyLV().goal) {
    if (G.level < LEVELS.length - 1) {
      G.level++; G.caughtInLevel = 0;
      levelUp();
    } else {
      finish(); return;
    }
  }
  fill();
}

export function fill() {
  if (G.gameOver || G.MODE === "butterflies" || G.MODE === "ants" || G.MODE === "find") return;
  let want = flyLV().flies;
  if (G.MODE !== "bees" && G.level === LEVELS.length - 1) want = Math.min(want, flyLV().goal - G.caughtInLevel);
  const need = want - aliveCount();
  for (let i = 0; i < need; i++) {
    G.pending++;
    const g = G.gen;
    setTimeout(function go() {
      if (g !== G.gen) return;
      if (G.paused) { G.resumeQueue.push(go); return; }   // wait for resume
      G.pending--;
      if (G.gameOver) return;
      const kind = chooseKind();
      if (kind) { G.lastKind = kind; spawnFly(kind); }
    }, 550 + i * 450 + Math.random() * 300);
  }
}
// After a resize, flies already in the play area stay inside it
export function keepFliesIn() {
  G.flies.forEach(f => {
    const b = bounds(G.S * f.sc * .5);
    if (isAlive(f) && f.entered) { f.x = clamp(f.x, b.minX, b.maxX); f.y = clamp(f.y, b.minY, b.maxY); }
  });
}
