import { G } from "./state";

export interface Voice {
  set(level: number, p: number, rate?: number): void;
  stop(): void;
}

let ctx: AudioContext | null = null, master: GainNode | null = null, noiseBuf: AudioBuffer | null = null;

function init() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  const AC = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = G.muted ? 0 : 1;
  master.connect(ctx.destination);

  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

function tone(f: number, dur: number, type: OscillatorType, vol: number, when?: number, to?: number) {
  if (!ctx) return;
  const t = ctx.currentTime + (when || 0);
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + .012);
  g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g); g.connect(master!); o.start(t); o.stop(t + dur + .03);
}
function noise(dur: number, f1: number, f2: number, vol: number, when?: number) {
  if (!ctx) return;
  const t = ctx.currentTime + (when || 0);
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 1.4;
  bp.frequency.setValueAtTime(f1, t); bp.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + dur * .25);
  g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(bp); bp.connect(g); g.connect(master!); s.start(t); s.stop(t + dur + .03);
}
function boing() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator(), g = ctx.createGain();
  const l = ctx.createOscillator(), lg = ctx.createGain();
  o.type = "sine";
  o.frequency.setValueAtTime(330, t); o.frequency.exponentialRampToValueAtTime(160, t + .34);
  l.frequency.value = 22;
  lg.gain.setValueAtTime(42, t); lg.gain.exponentialRampToValueAtTime(1, t + .34);
  l.connect(lg); lg.connect(o.frequency);
  g.gain.setValueAtTime(.0001, t);
  g.gain.exponentialRampToValueAtTime(.2, t + .01);
  g.gain.exponentialRampToValueAtTime(.0001, t + .36);
  o.connect(g); g.connect(master!);
  o.start(t); l.start(t); o.stop(t + .38); l.stop(t + .38);
}

// Stereo sound per insect: thin rasp for flies, deeper softer hum for bees, a soft airy wing flutter for butterflies
function voice(kind: string): Voice | null {
  if (!ctx) return null;
  const c = ctx, nodes: AudioScheduledSourceNode[] = [], out = c.createGain(); out.gain.value = 0;
  const pan = c.createStereoPanner ? c.createStereoPanner() : null;
  const osc = (type: OscillatorType, f: number) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; nodes.push(o); return o; };
  const trem = c.createGain(); trem.gain.value = 1;
  let beat: OscillatorNode | null = null;
  if (kind === "butterfly") {   // a soft puff of air with each wing beat, mostly in the range laptop and phone speakers can play
    const n = c.createBufferSource(); n.buffer = noiseBuf; n.loop = true; n.loopStart = Math.random() * .5; nodes.push(n);
    const filter = (type: BiquadFilterType, f: number, q: number) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
    const layer = (g: number, ...chain: BiquadFilterNode[]) => { const v = c.createGain(); v.gain.value = g; chain.reduce<AudioNode>((a, b) => (a.connect(b), b), n).connect(v); v.connect(trem); };
    layer(1, filter("bandpass", 1000 + Math.random() * 120, .9));   // the main puff
    layer(.35, filter("bandpass", 2400, 1.4));   // a little air on top
    layer(.3, filter("bandpass", 300 + Math.random() * 80, 1.3), filter("lowpass", 520, .5));   // body, for headphones
    trem.gain.value = .5;
    beat = osc("sine", 2.9); const bg = c.createGain(); bg.gain.value = .5;   // wings flap about 3 times a second
    beat.connect(bg); bg.connect(trem.gain);
  } else if (kind === "bee") {
    const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 850; lp.Q.value = .8;
    const pk = c.createBiquadFilter(); pk.type = "peaking"; pk.frequency.value = 300; pk.gain.value = 6;
    const d = 1 + (Math.random() - .5) * .06;   // slight pitch variation per bee
    const o1 = osc("square", 142 * d), o2 = osc("triangle", 284.5 * d);
    const o2g = c.createGain(); o2g.gain.value = .5;
    o1.connect(lp); o2.connect(o2g); o2g.connect(lp);
    const w = osc("sine", 1.3), wg = c.createGain(); wg.gain.value = 7;
    w.connect(wg); wg.connect(o1.frequency); wg.connect(o2.frequency);
    const l = osc("sine", 5.5), lg = c.createGain(); lg.gain.value = .18;
    l.connect(lg); lg.connect(trem.gain);
    lp.connect(pk); pk.connect(trem);
  } else {
    const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 520; bp.Q.value = 1.1;
    const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1500;
    const d = 1 + (Math.random() - .5) * .14;   // slight pitch variation per fly
    const a = osc("sawtooth", 187 * d), b = osc("sawtooth", 193.5 * d);
    a.connect(bp); b.connect(bp);
    const l = osc("sine", 11 * d), lg = c.createGain(); lg.gain.value = .35;
    l.connect(lg); lg.connect(trem.gain);
    const w = osc("sine", 2.3), wg = c.createGain(); wg.gain.value = 9;
    w.connect(wg); wg.connect(a.frequency); wg.connect(b.frequency);
    bp.connect(lp); lp.connect(trem);
  }
  trem.connect(out);
  if (pan) { out.connect(pan); pan.connect(master!); } else out.connect(master!);
  nodes.forEach(o => o.start());
  return {
    set(level, p, rate) {
      const t = c.currentTime;
      out.gain.setTargetAtTime(level, t, .08);
      if (pan) pan.pan.setTargetAtTime(p, t, .05);
      if (beat && rate) beat.frequency.setTargetAtTime(rate, t, .1);
    },
    stop() {
      const t = c.currentTime;
      out.gain.setTargetAtTime(0, t, .04);
      nodes.forEach(o => { try { o.stop(t + .3); } catch (e) {} });
      setTimeout(() => { try { out.disconnect(); if (pan) pan.disconnect(); } catch (e) {} }, 600);
    },
  };
}

export const sfx = {
  init,
  ctx() { return ctx; },
  play(b: AudioBuffer, vol: number) {
    if (!ctx) return null;
    const s = ctx.createBufferSource(); s.buffer = b;
    const g = ctx.createGain(); g.gain.value = vol;
    s.connect(g); g.connect(master!); s.start();
    return s;
  },
  setMuted(m: boolean) { if (master) master.gain.setTargetAtTime(m ? 0 : 1, ctx!.currentTime, .03); },
  voice,
  suspend() { if (ctx && ctx.state === "running") ctx.suspend(); },
  resume()  { if (ctx && ctx.state === "suspended") ctx.resume(); },
  swoosh()  { noise(.2, 2600, 480, .22); },
  caught()  {
    noise(.04, 3200, 1600, .22);
    boing();
    tone(880, .14, "triangle", .2, .03);
    tone(1318.5, .22, "triangle", .18, .11);
  },
  squeak()  { tone(1450, .5, "sine", .07, 0, 720); },
  combo(n: number)  {
    const notes = [659.25, 783.99, 987.77, 1174.66, 1318.5, 1567.98, 1975.5];
    const k = Math.min(3 + n, notes.length);
    for (let i = 0; i < k; i++) tone(notes[i], .17, "triangle", .17, .14 + i * .06);
    tone(2637, .35, "sine", .07, .14 + k * .06);
    tone(3136, .4, "sine", .05, .2 + k * .06);
  },
  bfCatch() { tone(784, .18, "triangle", .15); tone(1175, .26, "triangle", .13, .08); },
  bfLand()  { tone(1568, .35, "sine", .06); tone(2093, .4, "sine", .04, .08); },
  bfWrong() { tone(392, .3, "sine", .07, 0, 330); },
  no()      {   // a friendly "nuh-uh": a short high note, then a lower one that sags
    tone(523, .13, "triangle", .2, 0, 466); tone(523, .13, "square", .045, 0, 466);
    tone(392, .28, "triangle", .2, .17, 330); tone(392, .28, "square", .045, .17, 330);
  },
  // Drag and drop: picked up, settled in its place, and gliding back home after a drop that isn't a mistake
  lift()    { tone(520, .08, "sine", .08, 0, 780); noise(.03, 3200, 2200, .025); },
  snap()    { noise(.025, 4200, 2600, .1); tone(1046.5, .09, "triangle", .13, .01); tone(1568, .18, "triangle", .1, .06); },
  slideHome() { noise(.24, 700, 1500, .05); tone(659, .16, "sine", .07, .16); },
  bfBloom() { tone(523, .22, "sine", .08, 0, 784); tone(784, .26, "sine", .06, .1, 1046); },
  antDrop() { tone(620, .1, "sine", .07, 0, 360); noise(.06, 900, 500, .05); },
  antMunch() { noise(.09, 2400, 1300, .09); tone(330, .06, "triangle", .05, .02); },
  antHome() { tone(880, .12, "triangle", .12); tone(1175, .2, "triangle", .1, .09); },
  antPeek() { tone(990, .09, "sine", .05, 0, 1320); },
  antRumble() { tone(240, .45, "triangle", .08, 0, 160); tone(200, .4, "triangle", .07, .4, 140); },
  bfDone()  { [659, 784, 988, 1319].forEach((f, i) => tone(f, .22, "triangle", .15, i * .09)); },
  bloom()   { tone(660, .2, "sine", .07, 0, 990); tone(990, .24, "sine", .05, .09, 1320); },
  uiOn()    { tone(660, .08, "triangle", .12, .06); tone(990, .12, "triangle", .12, .13); },
  uiOff()   { tone(760, .08, "triangle", .11); tone(470, .12, "triangle", .11, .07); },
  tick()    { tone(1760, .06, "square", .05); },
  timeUp()  { tone(392, .3, "sawtooth", .1, 0, 262); tone(262, .65, "sawtooth", .1, .28, 170); },
  newBest() { [783.99, 987.77, 1174.66, 1567.98].forEach((f, i) => tone(f, .32, "triangle", .18, .35 + i * .11)); },
  aww()     { tone(392, .26, "triangle", .15, 0, 330); tone(330, .4, "triangle", .15, .24, 247); },
  levelUp() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, .24, "triangle", .2, i * .1)); },
  win()     {
    [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5].forEach((f, i) =>
      tone(f, i > 4 ? .5 : .22, "triangle", .2, i * .12));
    [261.63, 329.63, 392].forEach((f, i) => tone(f, .9, "sine", .1, .6 + i * .02));
  },
};
