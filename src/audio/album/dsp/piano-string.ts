/**
 * The strings of one piano key (instruments/piano.ts): one to three waveguide strings, coupled at the bridge, stiff, struck by a felt hammer.
 *
 * Each string is the engine's loop (dsp/string.ts: a delay line, a one-zero loss filter for the highs, a loop gain for the decay and a
 * first-order all-pass for the fine tuning) with three changes:
 *   - Stiffness: four first-order all-passes with one coefficient in the loop. Their delay falls with frequency, so the upper partials run
 *     sharp, as a stiff string's do (f_k = k f0 sqrt(1 + B k^2) / sqrt(1 + B)); the coefficient is solved at the strike so that a reference
 *     partial (the 8th, or the highest below 0.4 of the sample rate) lands where the inharmonicity B of that key puts it, and the delay line
 *     and the tuning all-pass take what is left of the period, so that the fundamental stays in tune (the tuning all-pass is solved for its
 *     exact phase delay at the fundamental, not its delay at DC: that matters in the top octaves, where a period is a few tens of samples).
 *   - Coupling: the strings of a key feed one bridge. Every pass, each string gives up `cpl` times the sum of all of them: the mode in which
 *     they move together (the one the hammer excites) loses energy into the bridge fast, the modes in which they move against each other
 *     keep it. With the strings a few tenths of a cent to two cents apart (and not struck quite alike), energy passes from the first into the
 *     others: a piano note's two decays (the prompt sound, then the long aftersound) and its slow beating (Weinreich 1977). Strings further
 *     apart than the coupling can hold (a honky-tonk) beat freely and share the quick decay.
 *   - The hammer is an input, not a shape: a felt hammer's force pulse (a raised cosine to a power: narrower and more peaked when struck
 *     harder, which is how felt behaves) minus the same pulse a strike-position delay later (the comb that leaves out the partials whose node is
 *     at the strike point), added into the loop of each string over the time of the contact, from rest. A loop at rest fed a smooth pulse has
 *     no discontinuity to circulate (the reason PluckString loads its shape as the string's past instead of feeding it in), and a key struck
 *     again while its strings sound gets the new pulse on top of their motion, as a real string does: no restart, no click.
 * The output is the force on the bridge: the sum of the strings' waves, after the coupling (the pulse goes straight to the bridge as well, so
 * the note starts at once, not a period later). The gain glides into a damping over 2 ms, and the key ends when its level follower falls
 * below -100 dB, as PluckString does (both found by measuring the plucked strings).
 */

/** First-order all-passes per string for the stiffness. */
const DISP = 4;
/** Phase delay (samples) of the all-pass (a + z^-1) / (1 + a z^-1) at w (rad/sample). */
function apDelay(a: number, w: number): number {
  return 1 - (2 * Math.atan2(a * Math.sin(w), 1 + a * Math.cos(w))) / w;
}
/** Phase delay of the one-zero loss filter (1 - S) + S z^-1 at w. */
function lossDelay(S: number, w: number): number {
  return Math.atan2(S * Math.sin(w), 1 - S + S * Math.cos(w)) / w;
}
/** Gain of the one-zero loss filter at w. */
function lossGain(S: number, w: number): number {
  return Math.sqrt(1 - 2 * S * (1 - S) * (1 - Math.cos(w)));
}

/**
 * Inharmonicity B of a key (MIDI note) at stiffness 0.5, from published measurements of concert grands, smoothed: about 1e-4 in the low
 * tenor (C2), rising towards the wound bass strings below it and steeply in the treble (4e-4 at C4, 3e-3 at C6, 2.6e-2 at C8).
 */
export function pianoB(midi: number): number {
  if (midi >= 60) return 4e-4 * Math.pow(2, (midi - 60) / 8);
  if (midi >= 36) return 4e-4 * Math.pow(2, (midi - 60) / 12);
  return 1e-4 * Math.pow(2, (36 - midi) / 10);
}

/** Frequency ratio of partial k of a stiff string with inharmonicity B to its fundamental. */
export function stretchRatio(k: number, B: number): number {
  return (k * Math.sqrt(1 + B * k * k)) / Math.sqrt(1 + B);
}

export interface StrikeShape {
  /** Contact time of the hammer in seconds. */
  contact: number;
  /** The pulse's peakedness: 1 a plain raised cosine, higher a narrower peak in the same contact (a hard felt struck hard). */
  peak: number;
  /** Strike position, a fraction of the string's length from the agraffe (the comb's delay is this fraction of the period). */
  position: number;
  /** Amplitude (the low partials scale with it; the pulse's width sets the highs). */
  amp: number;
}

export class PianoCourse {
  private readonly sr: number;
  private readonly mask: number;
  private readonly bufs: Float64Array[] = [];
  /** Strings in use (1 to 3). */
  n = 0;
  private wp = 0;
  private readonly N = new Int32Array(3);
  private readonly apC = new Float64Array(3);
  private readonly apX = new Float64Array(3);
  private readonly apY = new Float64Array(3);
  private readonly lp = new Float64Array(3);
  /** Dispersion all-pass states, DISP per string (inputs and outputs). */
  private readonly dX = new Float64Array(3 * DISP);
  private readonly dY = new Float64Array(3 * DISP);
  /** The dispersion coefficient (shared by the strings of the key). */
  private dispA = 0;
  /** Loop gain in use, its target, the undamped gain and the damped one, per string. */
  private readonly g = new Float64Array(3);
  private readonly gT = new Float64Array(3);
  private readonly rho = new Float64Array(3);
  private readonly relRho = new Float64Array(3);
  /** How much of the hammer's pulse each string takes (they sum to 1). */
  private readonly share = new Float64Array(3);
  private readonly freqs = new Float64Array(3);
  private S = 0.25;
  private cpl = 0;
  private gK: number;
  /** The hammer's pulse still to be fed in. */
  private readonly exc: Float64Array;
  private excLen = 0;
  private excPos = 0;
  private readonly A: Float64Array[] = [];
  /** Output gain of the key (the instrument's balance over the register). */
  gain = 1;
  freq = 0;
  /** Inharmonicity this key was tuned for. */
  B = 0;
  damped = false;
  active = false;
  age = 0;
  level = 0;

  constructor(sr: number, lowestHz = 26) {
    this.sr = sr;
    let n = 64;
    while (n < Math.ceil(sr / lowestHz) + 16) n <<= 1;
    this.mask = n - 1;
    for (let k = 0; k < 3; k++) {
      this.bufs.push(new Float64Array(n));
      this.A.push(new Float64Array(n));
    }
    this.exc = new Float64Array(Math.ceil(0.06 * sr) + 8);
    this.gK = 1 - Math.exp(-1 / (0.002 * sr));
  }

  /**
   * Tunes the key for a new note (its strings at rest). `cents` are the strings' offsets from the note (`count` of them); `B` the
   * inharmonicity; `slow` and `prompt` the ring times (s to -60 dB) of the aftersound and of the prompt sound at the fundamental; `S` the
   * loss filter (0.5 dull .. 0.08 bright); `share` the part of the hammer each string takes.
   */
  tune(f0: number, count: number, cents: ArrayLike<number>, B: number, slow: number, prompt: number, S: number, share: ArrayLike<number>): void {
    const sr = this.sr;
    this.n = Math.max(1, Math.min(3, count));
    this.freq = f0;
    this.B = B;
    this.S = S;
    for (const b of this.bufs) b.fill(0);
    this.apX.fill(0);
    this.apY.fill(0);
    this.lp.fill(0);
    this.dX.fill(0);
    this.dY.fill(0);
    this.wp = 0;
    this.excLen = 0;
    this.excPos = 0;
    this.dispA = this.solveDispersion(f0, B, S);
    let tot = 0;
    for (let k = 0; k < this.n; k++) tot += share[k];
    for (let k = 0; k < this.n; k++) {
      const f = f0 * Math.pow(2, cents[k] / 1200);
      this.freqs[k] = f;
      const w = (2 * Math.PI * f) / sr;
      const rem = sr / f - lossDelay(S, w) - DISP * apDelay(this.dispA, w);
      const N = Math.max(2, Math.floor(rem - 0.5));
      const d = rem - N;
      this.N[k] = N;
      // the all-pass with phase delay exactly d at w (Jaffe and Smith): at DC its delay is d, at w it differs in the top octaves
      this.apC[k] = Math.sin(((1 - d) * w) / 2) / Math.sin(((1 + d) * w) / 2);
      // the loop gain gives back what the loss filter takes from the fundamental, so that `slow` is the fundamental's ring time
      const lg = lossGain(S, w);
      this.rho[k] = Math.min(0.99995, Math.pow(10, -3 / (Math.max(0.05, slow) * f)) / lg);
      this.g[k] = this.rho[k];
      this.gT[k] = this.rho[k];
      this.share[k] = share[k] / (tot || 1);
    }
    // the symmetric mode loses (1 - n cpl) more per pass: the prompt sound
    if (this.n > 1) {
      const rs = Math.pow(10, -3 / (Math.max(0.05, slow) * f0));
      const rp = Math.pow(10, -3 / (Math.max(0.02, Math.min(prompt, slow)) * f0));
      this.cpl = (1 - rp / rs) / this.n;
    } else this.cpl = 0;
    this.damped = false;
    this.active = false;
    this.age = 0;
    this.level = 0;
  }

  /**
   * The dispersion coefficient: the one that puts the reference partial (the 8th, or the highest below 0.4 sr) at its stiff-string frequency
   * with the fundamental in tune, within the delay the period leaves (a few samples for the delay line and the tuning all-pass).
   */
  private solveDispersion(f0: number, B: number, S: number): number {
    if (B <= 0) return 0;
    const sr = this.sr;
    const P = sr / f0;
    let k = 8;
    while (k > 1 && f0 * stretchRatio(k, B) > 0.4 * sr) k--;
    if (k < 2) return 0;
    const w0 = (2 * Math.PI * f0) / sr;
    const room = P - lossDelay(S, w0) - 2.6;
    // the most negative coefficient that still leaves room for the delay line
    let lo = -0.95;
    if (DISP * apDelay(lo, w0) > room) {
      let a = -0.95;
      let b = 0;
      if (DISP * apDelay(0, w0) > room) return 0;
      for (let i = 0; i < 40; i++) {
        const m = 0.5 * (a + b);
        if (DISP * apDelay(m, w0) > room) a = m;
        else b = m;
      }
      lo = b;
    }
    const target = f0 * stretchRatio(k, B);
    // the frequency of partial k of a loop tuned to f0 with coefficient a (a fixed point of w = 2 pi k / delay(w))
    const partial = (a: number): number => {
      const rem = P - lossDelay(S, w0) - DISP * apDelay(a, w0);
      const N = Math.max(2, Math.floor(rem - 0.5));
      const d = rem - N;
      const c = Math.sin(((1 - d) * w0) / 2) / Math.sin(((1 + d) * w0) / 2);
      let w = (2 * Math.PI * k) / P;
      for (let i = 0; i < 30; i++) {
        const D = N + apDelay(c, w) + lossDelay(S, w) + DISP * apDelay(a, w);
        const nw = (2 * Math.PI * k) / D;
        if (Math.abs(nw - w) < 1e-12) break;
        w = nw;
      }
      return (w * sr) / (2 * Math.PI);
    };
    if (partial(lo) <= target) return lo;
    let a = lo;
    let b = 0;
    for (let i = 0; i < 40; i++) {
      const m = 0.5 * (a + b);
      if (partial(m) > target) a = m;
      else b = m;
    }
    return 0.5 * (a + b);
  }

  /** The frequency ratio of partial k to the fundamental that the loop of string 0 really has (for the lab). */
  partialRatio(k: number): number {
    const sr = this.sr;
    const f0 = this.freqs[0];
    const w0 = (2 * Math.PI * f0) / sr;
    const N = this.N[0];
    const c = this.apC[0];
    const a = this.dispA;
    const S = this.S;
    let w = k * w0;
    for (let i = 0; i < 60; i++) {
      const D = N + apDelay(c, w) + lossDelay(S, w) + DISP * apDelay(a, w);
      w = (2 * Math.PI * k) / D;
    }
    return w / w0;
  }

  /**
   * The hammer strikes: its pulse is added to whatever the strings are doing. A key that was being damped is let go (the key is down again).
   */
  strike(sh: StrikeShape): void {
    const sr = this.sr;
    const ex = this.exc;
    // what is left of an earlier pulse moves to the front
    const left = this.excLen - this.excPos;
    if (left > 0 && this.excPos > 0) for (let j = 0; j < left; j++) ex[j] = ex[this.excPos + j];
    const keep = Math.max(0, left);
    this.excPos = 0;
    const W = Math.max(2, Math.min(0.012 * sr, sh.contact * sr));
    // the strike-position comb: the delay that puts its first notch on the partial whose node is at the strike point (the 1/position-th,
    // where the stiffness of this loop has moved it)
    const kk = 1 / Math.min(0.5, Math.max(0.02, sh.position));
    const ratio = kk * this.freq * 1.3 < 0.45 * sr ? this.partialRatio(kk) : stretchRatio(kk, this.B);
    const Dc = (sh.position * sr) / this.freq / (ratio / kk);
    const len = Math.min(ex.length - 1, Math.ceil(W + Dc) + 2);
    for (let j = keep; j < len; j++) ex[j] = 0;
    // the pulse's area is the amplitude (in units of a 2 ms contact), whatever its width and peak
    const q = Math.max(1, sh.peak);
    let area = 0;
    for (let j = 0; j < W; j++) area += Math.pow(0.5 - 0.5 * Math.cos((2 * Math.PI * j) / W), q);
    const scale = (sh.amp * 0.002 * sr) / Math.max(1e-9, area);
    for (let j = 0; j < len; j++) {
      let v = 0;
      if (j < W) v += Math.pow(0.5 - 0.5 * Math.cos((2 * Math.PI * j) / W), q);
      const t = j - Dc;
      if (t > 0 && t < W) v -= Math.pow(0.5 - 0.5 * Math.cos((2 * Math.PI * t) / W), q);
      ex[j] += v * scale;
    }
    this.excLen = Math.max(keep, len);
    if (!this.active) {
      this.active = true;
      this.age = 0;
      this.level = Math.max(this.level, sh.amp);
    }
    this.undamp();
  }

  /** The damper falls: the strings die within `time` seconds (the gain glides there over 2 ms). */
  damp(time: number): void {
    for (let k = 0; k < this.n; k++) this.relRho[k] = Math.pow(10, -3 / (Math.max(0.004, time) * this.freqs[k]));
    for (let k = 0; k < this.n; k++) this.gT[k] = this.relRho[k];
    this.damped = true;
  }

  /** The damper lifts (the key is struck again, or the pedal goes down). */
  undamp(): void {
    for (let k = 0; k < this.n; k++) this.gT[k] = this.rho[k];
    this.damped = false;
  }

  reset(): void {
    this.active = false;
    this.excLen = 0;
    this.excPos = 0;
    this.level = 0;
  }

  /** One string's loop over m samples from the current write position: its outputs (before the coupling) into A[k]. */
  private run(k: number, m: number): void {
    const buf = this.bufs[k];
    const out = this.A[k];
    const mask = this.mask;
    const N = this.N[k];
    const c = this.apC[k];
    const a = this.dispA;
    const S = this.S;
    const S1 = 1 - S;
    const gT = this.gT[k];
    let g = this.g[k];
    const gK = g === gT ? 0 : this.gK;
    let lp = this.lp[k];
    let apX = this.apX[k];
    let apY = this.apY[k];
    const o = k * DISP;
    const dX = this.dX;
    const dY = this.dY;
    let x1 = dX[o];
    let y1 = dY[o];
    let x2 = dX[o + 1];
    let y2 = dY[o + 1];
    let x3 = dX[o + 2];
    let y3 = dY[o + 2];
    let x4 = dX[o + 3];
    let y4 = dY[o + 3];
    let wp = this.wp;
    for (let j = 0; j < m; j++) {
      const yN = buf[(wp - N) & mask];
      g += gK * (gT - g);
      const v = g * (S1 * yN + S * lp);
      lp = yN;
      // the stiffness: four first-order all-passes
      const t1 = a * (v - y1) + x1;
      x1 = v;
      y1 = t1;
      const t2 = a * (t1 - y2) + x2;
      x2 = t1;
      y2 = t2;
      const t3 = a * (t2 - y3) + x3;
      x3 = t2;
      y3 = t3;
      const t4 = a * (t3 - y4) + x4;
      x4 = t3;
      y4 = t4;
      // the fine tuning
      const u = c * (t4 - apY) + apX;
      apX = t4;
      apY = u;
      out[j] = u;
      wp++;
    }
    this.g[k] = Math.abs(g - gT) < 1e-12 ? gT : g;
    this.lp[k] = lp;
    this.apX[k] = apX;
    this.apY[k] = apY;
    dX[o] = x1;
    dY[o] = y1;
    dX[o + 1] = x2;
    dY[o + 1] = y2;
    dX[o + 2] = x3;
    dY[o + 2] = y3;
    dX[o + 3] = x4;
    dY[o + 3] = y4;
  }

  /** Adds samples start..end of the key's bridge force into out. */
  process(out: Float64Array, start: number, end: number): void {
    if (!this.active) return;
    const n = this.n;
    const mask = this.mask;
    let Nmin = this.N[0];
    for (let k = 1; k < n; k++) Nmin = Math.min(Nmin, this.N[k]);
    const cpl = this.cpl;
    const ex = this.exc;
    const gain = this.gain;
    const b0 = this.bufs[0];
    const b1 = this.bufs[1];
    const b2 = this.bufs[2];
    const A0 = this.A[0];
    const A1 = this.A[1];
    const A2 = this.A[2];
    const h0 = this.share[0];
    const h1 = this.share[1];
    const h2 = this.share[2];
    let peak = 0;
    let pos = start;
    while (pos < end) {
      // a sub-block no longer than the shortest loop: everything read in it was written before it
      const m = Math.min(end - pos, Nmin);
      for (let k = 0; k < n; k++) this.run(k, m);
      let wp = this.wp;
      let excPos = this.excPos;
      const excLen = this.excLen;
      for (let j = 0; j < m; j++) {
        const e = excPos < excLen ? ex[excPos++] : 0;
        let y: number;
        if (n === 3) {
          const u0 = A0[j];
          const u1 = A1[j];
          const u2 = A2[j];
          const s = cpl * (u0 + u1 + u2);
          const w0 = u0 - s + e * h0;
          const w1 = u1 - s + e * h1;
          const w2 = u2 - s + e * h2;
          b0[wp & mask] = w0 + 1e-24;
          b1[wp & mask] = w1 + 1e-24;
          b2[wp & mask] = w2 + 1e-24;
          y = w0 + w1 + w2;
        } else if (n === 2) {
          const u0 = A0[j];
          const u1 = A1[j];
          const s = cpl * (u0 + u1);
          const w0 = u0 - s + e * h0;
          const w1 = u1 - s + e * h1;
          b0[wp & mask] = w0 + 1e-24;
          b1[wp & mask] = w1 + 1e-24;
          y = w0 + w1;
        } else {
          y = A0[j] + e;
          b0[wp & mask] = y + 1e-24;
        }
        wp++;
        out[pos + j] += y * gain;
        const ay = y < 0 ? -y : y;
        if (ay > peak) peak = ay;
      }
      this.wp = wp & mask;
      this.excPos = excPos;
      pos += m;
    }
    if (this.excPos >= this.excLen) {
      this.excPos = 0;
      this.excLen = 0;
    }
    this.age += end - start;
    this.level = Math.max(peak, this.level * 0.9);
    // the end of the key: its level follower below -100 dB (a struck low string is a pulse with silence between its passes)
    if (this.age > this.sr * 0.05 && this.level < 1e-5 && this.excLen === 0) this.active = false;
  }
}
