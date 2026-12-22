/**
 * The string of the plucked and hammered strings (instruments/pluck.ts): the engine's waveguide (KsString, dsp/string.ts) plus
 *   - a hammer excitation: a struck string (a dulcimer) gets a short smooth pulse instead of a triangle, as wide as the hammer's contact
 *     time (a soft hammer is a long contact: darker), combed by the strike position;
 *   - a glide to a new pitch without a new pluck (the finger sliding along the string: the sitar's meend, the oud's slide);
 *   - a nonlinear bridge (the sitar's jawari): the part of the string's swing that lands on the flat bridge changes, for that moment, where
 *     the string meets it. The sound is read at the bridge through a delay that moves with the string's own displacement: a phase
 *     modulation of the waveform by itself, which turns the energy of the low harmonics into high ones for as long as the string swings
 *     (a sustained bright buzz, not a pluck that goes dull), and whose depth follows the amplitude, so that the formant sweeps down as the
 *     note dies. The read is outside the loop: a periodic wave warped in time by a function of itself keeps its period, so the string's
 *     tuning and ring time are exactly those it has without the buzz. (Inside the loop, as in the classic sitar models, the same
 *     modulation pulled the pitch flat by up to 16 cents at C3, by an amount no fixed correction held within 5 cents over the register.)
 * The loop is KsString's; this class runs its own copy of it because KsString ends a string after one 64-sample block quieter than 1e-5,
 * and a struck low string is a pulse with silence between its passes: here a string ends when its level follower falls below that.
 */
import { KsString, PluckParams } from './string';

/** Largest delay modulation of the bridge, as a fraction of the period, at `buzz` 1. */
const BUZZ_DEPTH = 0.8;
/**
 * Bridge displacement at which the modulation is half way to its maximum (a full pluck swings the string to about 1). The contact follows
 * x^2 / (x^2 + knee^2): it starts flat where the string reaches the bridge (a curve x / (x + knee) has a kink there), and saturates while
 * the string swings wide, so that the modulation, and with it the formant, falls as the note dies. The read warps the force on the bridge
 * (see fbuf). Measured at buzz 1 on the sitar (C3 to C5): the centroid from 0.35 s on 2.5 to 3.2 times that without, the energy between the
 * harmonics (more than a tenth of the fundamental from every one) -46 to -51 dB of the note, the pitch within 1.3 cents.
 */
const BUZZ_KNEE = 0.08;

export class PluckString extends KsString {
  /** The segment in which the instrument last rendered this string (a string started inside a segment renders the rest of it at once). */
  mark = 0;
  /** Output gain of this string (the strings of a course are not all equally loud). */
  gain = 1;
  /** Largest delay modulation of the bridge read in samples (0 = no bridge: the string is read straight). */
  private bD = 0;
  /**
   * The force on the bridge, sample by sample, for the bridge's read: it warps the force, not the displacement (warping the displacement
   * and then taking its difference turned every jump of the read into a spike, up to five times the note's peak on a hard pluck; a warp of
   * the force only reads values the force has had).
   */
  private readonly fbuf: Float64Array;
  /** State of the DC blocker on the bridge's read. */
  private dcX = 0;
  private dcY = 0;

  constructor(sr: number, lowestHz = 30, seed = 1) {
    super(sr, lowestHz, seed);
    this.fbuf = new Float64Array(this.buf.length);
  }

  /** The previous bridge sample (the force is its difference) and the gain that makes the force's fundamental as loud as the displacement's. */
  private fPrev = 0;
  private fGain = 1;
  /** The release ramp: samples left and the step of the output's envelope (the plectrum or the finger letting go of the string). */
  private onLeft = 0;
  private onEnv = 1;
  private onStep = 0;
  /** The loop gain in use: it glides to KsString's rho (or to the damping's relRho) instead of jumping (see process). */
  private gCur = 0.999;

  /**
   * Starts the string. `hammer` strikes it (the excitation is rebuilt as a struck one); `buzz` 0..1 is the bridge; a pluck is rounded off
   * above `round` harmonics of the note (a soft fingertip about 2, a hard plectrum 40). `slideFrom` (semitones) starts the note that far
   * away and slides it in over `slideTime` seconds. `release` (s) is how long the plectrum or the finger takes to let go: the string's
   * output rises over it (a string released from rest starts with a step in the force on the bridge: a click that only a hard plectrum makes).
   */
  start(freq: number, vel: number, p: PluckParams, hammer: boolean, buzz: number, round: number, release: number, slideFrom = 0, slideTime = 0.05): void {
    this.pluck(freq, vel, p, slideFrom, slideTime);
    // the string's shape is one period of the loop's delay line, loaded as its past (see preload)
    const len = Math.max(4, Math.min(this.excLen, this.N));
    if (hammer) this.hammerExcitation(vel, p, len);
    else {
      this.excLen = len;
      this.roundPluck(freq, round);
    }
    this.preload(len);
    this.fGain = 1 / (2 * Math.sin((Math.PI * Math.min(freq, this.sr * 0.2)) / this.sr));
    this.onLeft = Math.max(0, Math.round(release * this.sr));
    this.onEnv = this.onLeft > 0 ? 0 : 1;
    this.onStep = this.onLeft > 0 ? 1 / this.onLeft : 0;
    this.gCur = this.rho;
    this.setBuzz(buzz);
    this.dcX = 0;
    this.dcY = 0;
  }

  /** Changes the bridge depth of a sounding string (automation of `buzz`). */
  setBuzz(buzz: number): void {
    this.bD = buzz > 0 ? buzz * BUZZ_DEPTH * (this.sr / Math.max(this.freq, 1)) : 0;
  }

  /**
   * Loads the excitation into the delay line as the string's past: the string is held in its shape, then let go. KsString instead feeds the
   * shape in over the first period while the loop already runs; at the start of the second pass its all-pass and damping filters leave
   * their zero state and the shape's two ends meet a fraction of a sample apart, which leaves a spike that goes round with the string (with
   * the bridge-force output, a click in every period of the first tens of ms, 6 to 15 dB above the note's highs). Here the filters' states
   * start where a string in that shape would have them, and the only start is the release (the output's ramp, PluckString.start).
   */
  private preload(len: number): void {
    const buf = this.buf;
    const mask = this.mask;
    const ex = this.exc;
    const wp = this.wp;
    // the delay line holds the last N samples (and two more, for the filters and the bridge's read) of a string swinging in this shape
    for (let i = -2; i < len; i++) buf[(wp - len + i) & mask] = ex[(i + len) % len];
    // and the force on the bridge that went with it (for the bridge's read)
    const fbuf = this.fbuf;
    fbuf.fill(0);
    for (let i = -1; i < len; i++) fbuf[(wp - len + i) & mask] = ex[(i + len) % len] - ex[(i - 1 + 2 * len) % len];
    this.lpPrev = ex[(len - this.N - 1 + 2 * len) % len];
    this.apX = ex[len - 1];
    this.apY = ex[len - 1];
    this.fPrev = ex[len - 1];
    this.excLen = 0;
    this.excPos = 0;
  }

  /**
   * A finger or a plectrum is not a point: the softer the pluck, the rounder the string's shape when it is let go. KsString smooths the
   * triangle at a fixed frequency (which leaves the low harmonics, where the energy is, alone); here it is smoothed again, forward and
   * back, at `round` harmonics of the note. The excitation is one period of the string, so the smoothing is circular: each pass runs once
   * round the buffer to settle (a filter that started from zero would leave a step where the loop wraps: broadband highs).
   */
  private roundPluck(freq: number, round: number): void {
    const fc = freq * Math.max(1, round);
    if (fc >= this.sr * 0.45) return;
    const k = 1 - Math.exp((-2 * Math.PI * fc) / this.sr);
    const ex = this.exc;
    const len = this.excLen;
    let lp = 0;
    for (let i = 0; i < len; i++) lp += k * (ex[i] - lp);
    for (let i = 0; i < len; i++) {
      lp += k * (ex[i] - lp);
      ex[i] = lp;
    }
    lp = 0;
    for (let i = len - 1; i >= 0; i--) lp += k * (ex[i] - lp);
    for (let i = len - 1; i >= 0; i--) {
      lp += k * (ex[i] - lp);
      ex[i] = lp;
    }
  }

  /**
   * A struck string: the delay line is loaded with a raised-cosine pulse (the hammer's contact) minus the same pulse at the strike point
   * (the comb that a strike position puts in the spectrum). `pickHard` (which carries the velocity) sets the contact time: a harder stroke is
   * a shorter contact, brighter.
   */
  private hammerExcitation(vel: number, p: PluckParams, len: number): void {
    const sr = this.sr;
    const ex = this.exc;
    const soft = 1 - Math.min(1, Math.max(0, p.pickHard));
    // contact time 0.2 ms (a bare wooden hammer struck hard) to 2.5 ms (a soft felt one, or a light stroke)
    const W = Math.max(2, Math.min(Math.floor(len / 2), Math.round(sr * (0.0002 + 0.0023 * soft * soft))));
    const off = Math.max(1, Math.round(Math.min(0.5, Math.max(0.04, p.pickPos)) * len));
    for (let i = 0; i < len; i++) ex[i] = 0;
    for (let k = 0; k < W; k++) {
      const h = 0.5 - 0.5 * Math.cos((2 * Math.PI * (k + 0.5)) / W);
      ex[k] += h;
      ex[(k + off) % len] -= h;
    }
    let peak = 1e-9;
    for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(ex[i]));
    const amp = (0.25 + 0.75 * vel) / peak;
    for (let i = 0; i < len; i++) ex[i] *= amp;
    this.excLen = len;
    this.excPos = 0;
  }

  /**
   * Glides the sounding string to a new pitch without plucking it again (a finger sliding along the string). The loop gain is re-set so
   * that the string keeps its decay time in seconds at the new pitch; a string that was being damped rings on.
   */
  glideTo(freq: number, time: number): void {
    if (!this.active) return;
    const fromSemis = 12 * Math.log2((this.freq * Math.pow(2, this.slideSemis / 12)) / freq);
    this.rho = Math.pow(this.rho, this.freq / freq);
    this.freq = freq;
    this.baseT = this.sr / freq;
    this.releasing = false;
    this.slideSemis = fromSemis;
    this.slideLeft = Math.max(32, Math.round(time * this.sr));
    this.slideStep = fromSemis / this.slideLeft;
  }

  /**
   * The common case, a string ringing at its pitch with nothing changing (no slide, bend, vibrato, buzz, damping on its way or release ramp):
   * the same arithmetic as process, without its branches (a harp's eight ringing strings are most of its cost).
   */
  private still(out: Float64Array, n: number, start: number, g: number, gain: number): void {
    const buf = this.buf;
    const mask = this.mask;
    const N = this.N;
    const c = this.apC;
    const S = this.S;
    let wp = this.wp;
    let apX = this.apX;
    let apY = this.apY;
    let lpPrev = this.lpPrev;
    let fPrev = this.fPrev;
    const fbuf = this.fbuf;
    let peak = 0;
    for (let i = start; i < n; i++) {
      const yN = buf[(wp - N) & mask];
      const v = g * ((1 - S) * yN + S * lpPrev);
      lpPrev = yN;
      const a = c * v + apX - c * apY;
      apX = v;
      apY = a;
      buf[wp & mask] = a + 1e-24;
      const f = a - fPrev;
      fbuf[wp & mask] = f;
      wp = (wp + 1) & mask;
      out[i] += f * gain;
      fPrev = a;
      const ao = a < 0 ? -a : a;
      if (ao > peak) peak = ao;
    }
    this.wp = wp;
    this.apX = apX;
    this.apY = apY;
    this.lpPrev = lpPrev;
    this.fPrev = fPrev;
    this.age += n - start;
    this.level = Math.max(peak, this.level * 0.9);
    if (this.age > this.sr * 0.05 && this.level < 1e-5) this.active = false;
  }

  process(out: Float64Array, n: number, start = 0, extBend = 0): void {
    if (!this.active) return;
    const buf = this.buf;
    const mask = this.mask;
    let wp = this.wp;
    let apX = this.apX;
    let apY = this.apY;
    let lpPrev = this.lpPrev;
    let lp1 = this.lp1;
    const a1 = this.a1;
    const b1 = 1 - a1;
    const S = this.S;
    // KsString damps a string by switching its loop gain from one sample to the next (to 0.46 a pass for a damping of 80 ms at 110 Hz): a
    // step in the displacement, which the bridge-force read turns into a click. Here the gain glides to its target with a 2 ms time constant.
    const gT = this.releasing ? this.relRho : this.rho;
    let g = this.gCur;
    const gK = g === gT ? 0 : 1 - Math.exp(-1 / (0.002 * this.sr));
    const ex = this.exc;
    let excPos = this.excPos;
    const excLen = this.excLen;
    let N = this.N;
    let c = this.apC;
    const pOff = this.pickupOff;
    const D = this.bD;
    const fbuf = this.fbuf;
    let dcX = this.dcX;
    let dcY = this.dcY;
    const dcR = 1 - (2 * Math.PI * 15) / this.sr;
    const gain = this.gain * this.fGain;
    let fPrev = this.fPrev;
    let onLeft = this.onLeft;
    let onEnv = this.onEnv;
    const onStep = this.onStep;
    const moving = this.vibDepth > 0 || extBend !== 0 || this.tunedSemis !== 0;
    if (!moving && this.slideLeft <= 0 && this.bendSemis === 0 && D <= 0 && gK === 0 && onLeft <= 0 && a1 === 0 && pOff === 0 && excPos >= excLen) {
      this.still(out, n, start, g, gain);
      return;
    }
    let peak = 0;
    for (let i = start; i < n; i++) {
      if (((i - start) & 31) === 0 && (moving || this.slideLeft > 0 || this.bendSemis !== 0)) {
        if (this.slideLeft > 0) {
          this.slideSemis -= this.slideStep * 32;
          this.slideLeft -= 32;
          if (this.slideLeft <= 0) {
            this.slideSemis = 0;
            this.slideLeft = 0;
          }
        }
        this.bendT += 32;
        const bend = this.bendSemis * Math.exp(-this.bendT / (0.04 * this.sr));
        if (Math.abs(bend) < 0.004) this.bendSemis = 0;
        let semis = this.slideSemis + bend + extBend;
        const age = this.age + (i - start);
        if (this.vibDepth > 0 && age > this.vibStart) {
          const t = age - this.vibStart;
          const fade = Math.min(1, t / (0.25 * this.sr));
          semis += this.vibDepth * fade * 0.5 * (1 - Math.cos(this.vibW * t));
        }
        if (semis !== this.tunedSemis || this.slideLeft > 0) {
          this.tunedSemis = Math.abs(semis) < 1e-6 ? 0 : semis;
          this.retune(this.freq * Math.pow(2, semis / 12));
          N = this.N;
          c = this.apC;
        }
      }
      const yN = buf[(wp - N) & mask];
      if (gK > 0) g += gK * (gT - g);
      let v = g * ((1 - S) * yN + S * lpPrev);
      if (a1 > 0) {
        lp1 = b1 * v + a1 * lp1;
        v = lp1;
      }
      lpPrev = yN;
      const a = c * v + apX - c * apY;
      apX = v;
      apY = a;
      let x = a;
      if (excPos < excLen) x += ex[excPos++];
      buf[wp & mask] = x + 1e-24;
      let o = x;
      if (pOff > 0) o -= buf[(wp - pOff) & mask];
      // what drives the body is the force of the string on the bridge: the slope of the string there, its displacement's difference
      let f = o - fPrev;
      fPrev = o;
      fbuf[wp & mask] = f;
      if (D > 0) {
        // the bridge: the swing towards it (one side) moves the read of the force back by up to D samples (and at least one, so that the
        // four points of the Hermite interpolation are all in the past)
        const e = 1 + (x > 0 ? (D * x * x) / (x * x + BUZZ_KNEE * BUZZ_KNEE) : 0);
        const ip = Math.floor(e);
        const fr = e - ip;
        const j = wp - ip;
        const y0 = fbuf[(j + 1) & mask];
        const y1 = fbuf[j & mask];
        const y2 = fbuf[(j - 1) & mask];
        const y3 = fbuf[(j - 2) & mask];
        const c1 = 0.5 * (y2 - y0);
        const c2 = y0 - 2.5 * y1 + 2 * y2 - 0.5 * y3;
        const c3 = 0.5 * (y3 - y0) + 1.5 * (y1 - y2);
        const w = ((c3 * fr + c2) * fr + c1) * fr + y1;
        // a warp lingers on some parts of the wave more than on others, so the warped force has a mean: a DC blocker (one pole at 15 Hz)
        f = w - dcX + dcR * dcY;
        dcX = w;
        dcY = f;
      }
      wp = (wp + 1) & mask;
      let fo = f * gain;
      if (onLeft > 0) {
        onEnv += onStep;
        onLeft--;
        fo *= onEnv * onEnv * (3 - 2 * onEnv);
      }
      out[i] += fo;
      const ao = o < 0 ? -o : o; // (the level follower ignores `gain`: it is the string's own)
      if (ao > peak) peak = ao;
    }
    this.wp = wp;
    this.apX = apX;
    this.apY = apY;
    this.lpPrev = lpPrev;
    this.lp1 = lp1;
    this.excPos = excPos;
    this.fPrev = fPrev;
    this.dcX = dcX;
    this.dcY = dcY;
    this.gCur = Math.abs(g - gT) < 1e-9 ? gT : g;
    this.onLeft = onLeft;
    this.onEnv = onLeft > 0 ? onEnv : 1;
    this.age += n - start;
    this.level = Math.max(peak, this.level * 0.9);
    // the end of the string: its level follower (a struck low string is a pulse with silence between: one quiet block is not the end)
    if (this.age > this.sr * 0.05 && this.level < 1e-5) this.active = false;
  }
}
