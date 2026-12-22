/**
 * The flute: flutes of several countries, a shakuhachi, a bansuri, a pan flute, a ney, a tin whistle, a concert flute, an ocarina. The lead
 * of a raga, the cry over a neon city, a jig. One line at a time by default; `voices` 2..4 for a few flutes playing chords.
 *
 *   per note (a pipe): a tone (eight band-limited harmonics whose levels follow the preset's `tone` and `hollow` and the breath pressure:
 *   more pressure, more upper harmonics)  +  breath (noise band-passed round the fundamental and its next two harmonics, so that it follows
 *   the pitch, and a little open air above 4 kHz)  +  the chiff of a tongued note (a burst of that noise, a brief overshoot of pitch and
 *   brightness, and on an accent a moment of the octave)  ->  out (mono: the channel strip pans it).
 *
 * The pressure envelope (attack, sustain, release) drives level and brightness together; the breath vibrato moves the pitch with a matching
 * small tremolo (and so the brightness too), seeded and a little irregular. A tongued note (every note but a slurred one) has its chiff, a
 * scoop from below (`scoop`) and, when it follows a sounding note, a short dip of the air where the tongue stops it; a slur (`~`) glides
 * to its pitch with none of these.
 *
 * Everything that moves is computed every CH samples on a grid of absolute sample time (so any block size gives the same samples) and ramped
 * sample by sample between grid points: the harmonic levels, the pitch, the noise gains (no zipper). The tone is sin(t) times a polynomial
 * in cos(t) (sum of w_k sin(k t) = sin(t) sum of w_k U_k-1(cos t)), so eight harmonics cost two table reads and a Horner chain.
 * Parameters are listed in FLUTE_SPECS, presets in FLUTE_PRESETS.
 */
import { clamp as clampI, dbToLin, smoothstep as smoothstepI } from '../dsp/core';
import { Ctx, FLAG, Instrument, ParamBase, ParamSpecs, PresetDef, resolveOpts } from '../instrument';

// Module-local copies of the helpers the control steps use: under a module transform that turns every use of an import into a property read
// (vitest's), a per-sample import costs as much as the loop around it.
const clamp = clampI;
const smoothstep = smoothstepI;

export const FLUTE_SPECS = {
  level: { default: 0, min: -40, max: 24, unit: 'dB', doc: 'Trim in dB on top of the preset\'s calibrated loudness (0 = as calibrated; the fader is the channel\'s `gain` in the mix).' },
  tone: { default: 0.6, min: 0, max: 1, doc: 'The tone from pure (0: nearly a sine, the ocarina) to reedy (1: the ney): how fast the harmonics fall, 28 dB a harmonic at 0, 4 at 1, at velocity 0.8. Breath pressure (velocity, the envelope, the vibrato) moves it.' },
  hollow: { default: 0, min: 0, max: 1, doc: 'Weakens the even harmonics: a stopped pipe (the pan flute). At 1 every even harmonic is 20 dB under the odd one above it.' },
  breath: { default: 0.2, min: 0, max: 1, doc: 'Breath noise: band-passed round the fundamental and its next two harmonics (it follows the pitch), and a little open air above 4 kHz. Strongest at the start of a tongued note. 1 is about 4 dB under the tone.' },
  chiff: { default: 0.4, min: 0, max: 1, doc: 'The chiff of a tongued note: a burst of breath noise in its first 20 to 60 ms, a brief overshoot of pitch (up to 25 cents) and brightness, and on an accent a moment of the octave (overblowing). The burst grows with `breath`; from silence the tone speaks up to 20 ms after it. A slurred note has none.' },
  attack: { default: 0.04, min: 0.002, max: 2, unit: 's', doc: 'The breath\'s attack: level and brightness rise together (a smooth curve, from a pure tone to the full one).' },
  release: { default: 0.12, min: 0.01, max: 4, unit: 's', doc: 'The breath\'s release after the note ends (the tone darkens as it fades).' },
  vibDepth: { default: 15, min: 0, max: 100, unit: 'cents', doc: 'Breath vibrato depth, with a matching small tremolo (20 cents moves the level 6 %, and the brightness with it). It fades in over 0.4 s after `vibDelay`.' },
  vibRate: { default: 5, min: 0.5, max: 10, unit: 'Hz', doc: 'Vibrato speed (a little irregular, by `human`).' },
  vibDelay: { default: 0.3, min: 0, max: 3, unit: 's', doc: 'Time from a tongued note\'s start before the vibrato fades in (a slur does not restart it).' },
  scoop: { default: 0, min: 0, max: 5, unit: 'semitones', doc: 'Every tongued note begins this far below its pitch and rises into it over 80 to 200 ms (the shakuhachi\'s scoop; a slurred note glides instead).' },
  glide: { default: 0.06, min: 0.005, max: 1.5, unit: 's', doc: 'How long a slur (`~`) takes to glide to its pitch (to within about 5 % of the interval): long for the bansuri\'s and the ney\'s slides, short for a finger change.' },
  bend: { default: 0, min: -24, max: 24, unit: 'semitones', doc: 'Pitch bend of the whole instrument (automatable).' },
  human: { default: 0.5, min: 0, max: 1, doc: 'Scales everything random: the vibrato\'s irregular rate and depth, a slow drift of pitch (up to 4 cents), the spread of the scoops. 0 is a machine.' },
} satisfies ParamSpecs;

export interface FluteOpts {
  preset?: string;
  /** 1 (the default): one line, a new note stops the one before, `~` slurs. 2..4: that many pipes, for chords (every note tongued). */
  voices?: number;
  name?: string;
  [param: string]: unknown;
}

const STRUCT = ['voices'] as const;

// ── constants ───────────────────────────────────────────────────────────────

/** Harmonics in the tone. */
const NH = 8;
/** Control rate: every CH samples, on a grid of absolute sample time. */
const CH = 16;
/** Output gain (a preset's `level` is its calibration on top). */
const OUT_K = 0.2;
/** The tone's fall in dB per harmonic at `tone` 0 and 1 (velocity 0.8, full breath), and the least it can be. */
const A_PURE = 28;
const A_REEDY = 4;
const A_MIN = 4;
/** `hollow` 1 puts an even harmonic this far under the odd one above it. */
const HOLLOW_DB = 20;
/** Brightness, in dB a harmonic: per unit of velocity away from 0.8, at an envelope of 0 against 1, per unit of tremolo, at the chiff's peak. */
const PB = 40;
const PE = 12;
const PT = 40;
const CB = 8;
/**
 * The chiff's pitch overshoot (semitones at `chiff` 1), and the rise of its burst (s). Its decay follows the attack: a quick pipe has a crisp
 * chiff, a slow one a longer puff (a time constant of 8 ms plus 0.4 times the attack, 10 to 30 ms: the burst is over in 20 to 60 ms).
 */
const CHIFF_PITCH = 0.25;
const CHIFF_RISE = 0.0025;
/**
 * The overblown octave at the top of a hard attack (an accent): how much the second harmonic grows, x(1 + OB) at its peak at `chiff` 1. It
 * rises with the tone's attack, peaks where the attack ends and is gone a few attack times later: u e^(1 - u), u the time since the tone
 * began over the attack.
 */
const OB = 3;
/** Breath noise into the band-passes at `breath` 1 (against the tone's amplitude), the open air above 4 kHz, and the chiff's bursts. */
const BREATH_K = 9;
const AIR_K = 0.3;
const CHIFF_K = 36;
const CHIFF_AIR_K = 1.2;
/** A breathier pipe has a bigger chiff (the turbulence before the jet locks on): the bursts grow by this much per unit of `breath`. */
const CHIFF_BREATH = 1;
/** A pipe speaks after its breath: from silence the tone's attack waits this long (s) at `chiff` 1 while the chiff sounds (at most 25 ms). */
const SPEAK_S = 0.02;
/** How much stronger the breath is at the start of a tongued note, and how fast that fades (s). */
const BOOST = 1.5;
const BOOST_TAU = 0.12;
/** The breath's band-passes: Q, and the level of the bands at the 2nd and 3rd harmonic against the one at the fundamental. */
const BAND_Q = 5;
const BAND2 = 0.45;
const BAND3 = 0.3;
const AIR_HZ = 4000;
/** The tongue's dip of the air when a tongued note follows a sounding one: how deep (a fraction of the level) and how long (s). */
const DIP = 0.65;
const DIP_S = 0.008;
/** The tremolo that goes with the vibrato: level fraction per semitone of vibrato. */
const TREM_K = 0.3;
/** The vibrato's fade-in (s) after `vibDelay`. */
const VIB_FADE = 0.4;
/** The longest a `{stac}` note sounds (s), and its release. */
const STAC_S = 0.1;
const STAC_REL = 0.04;
/** Control steps a pipe's noise filters ring on after their input has stopped (50 ms), before they are cleared. */
const RING_STEPS = 150;

// envelope stages
const IDLE = 0;
const DIP_ST = 1;
const ATTACK = 2;
const SUSTAIN = 3;
const RELEASE = 4;

// the sine table, as value and slope to the next point (interleaved: one cache line a lookup)
const SIN_N = 4096;
const SINS = new Float64Array(2 * (SIN_N + 1));
for (let i = 0; i <= SIN_N; i++) {
  const a = Math.sin((i / SIN_N) * 2 * Math.PI);
  const b = Math.sin(((i + 1) / SIN_N) * 2 * Math.PI);
  SINS[2 * i] = a;
  SINS[2 * i + 1] = b - a;
}

/** UP[k * NH + j]: the coefficient of c^j in the Chebyshev polynomial of the second kind U_k(c) (sin((k + 1) t) = sin(t) U_k(cos t)). */
const UP = new Float64Array(NH * NH);
{
  UP[0] = 1;
  UP[NH + 1] = 2;
  for (let k = 2; k < NH; k++) {
    for (let j = 0; j < NH; j++) UP[k * NH + j] = (j > 0 ? 2 * UP[(k - 1) * NH + j - 1] : 0) - UP[(k - 2) * NH + j];
  }
}

function hashRand(i: number): number {
  let x = Math.imul(i | 0, 0x9e3779b1);
  x ^= x >>> 15;
  x = Math.imul(x, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return ((x >>> 0) / 4294967296) * 2 - 1;
}

/**
 * The levels in dB (against the fundamental) of harmonics 1..8 of a held note for `tone` and `hollow`, `bright` dB a harmonic brighter than
 * at velocity 0.8 and full breath: the table the tone is made from (and that the tests hold it to).
 */
export function harmonicTable(tone: number, hollow: number, bright = 0): number[] {
  const a = Math.max(A_MIN, A_PURE - (A_PURE - A_REEDY) * tone - bright);
  const out: number[] = [];
  for (let k = 1; k <= NH; k++) out.push(-a * (k - 1) - (k % 2 === 0 ? hollow * (a + HOLLOW_DB) : 0));
  return out;
}

/** One sounding note: a pipe. */
class Pipe {
  active = false;
  gate = false;
  note = 60;
  vel = 0.8;
  id = 0;
  /** Samples since the note was tongued (counted at the grid points; a slur does not reset it). */
  age = 0;
  vibAge = 0;
  slideNote = 60;
  /** The glide's step per grid point: the fraction of the way to the note covered in CH samples (1: no glide). */
  glideF = 1;
  // the pressure envelope
  stage = IDLE;
  E = 0;
  e0 = 0;
  ap = 0;
  apInc = 1;
  dipFrom = 0;
  dipN = 0;
  relK = 0;
  /** The age at which a `{stac}` note ends itself (-1: none). */
  stopAt = -1;
  // the articulation of the current note
  velL = 1;
  velB = 0.8;
  breathF = 1;
  chiffF = 0;
  chiffTau = 0.015;
  obF = 0;
  /** When the tone of the current tongued note begins (s, in its age) and its attack time (s): the overblown octave follows them. */
  toneAt = 0;
  obT = 0.02;
  boostF = 0;
  scoopD = 0;
  scoopT = 0.1;
  // randomness: the vibrato's phase and its wobble, the drift (two smooth random walks)
  vibPh = 0;
  wA = 0;
  wB = 0;
  wPh = 0;
  wRate = 0.6;
  dA = 0;
  dB = 0;
  dPh = 0;
  dRate = 0.4;
  rs = 1;
  // the oscillator and the noise
  ph = 0;
  nz = 1;
  /** Ramped values: [0] the phase step, [1..8] the coefficients of the tone's polynomial, [9] the noise into the bands, [10] the air. */
  readonly cur = new Float64Array(11);
  readonly inc = new Float64Array(11);
  readonly tgt = new Float64Array(11);
  /** The band-passes' coefficients for this step (a1, a2, a3 for each of the three) and their states (two each) and the air's low-pass. */
  readonly bco = new Float64Array(9);
  readonly fs = new Float64Array(7);
  noiseOn = false;
  ring = 0;
  toneOn = false;
}

export class Flute extends ParamBase<typeof FLUTE_SPECS> implements Instrument {
  readonly stereo = false;
  readonly pitches = [0] as const;
  get slides(): 'tie' | 'none' {
    return this.poly ? 'none' : 'tie';
  }
  get monophonic(): boolean {
    return !this.poly;
  }
  private readonly sr: number;
  private readonly poly: boolean;
  private readonly pipes: Pipe[] = [];
  private readonly held: number[] = [];
  private readonly pendingOff: { at: number; note: number }[] = [];
  private tick = 0;
  private noteCount = 0;
  private readonly seed: number;
  /** Samples since the last grid point (0 .. CH - 1). */
  private pos = 0;
  private readonly kAir: number;
  private readonly w = new Float64Array(NH);

  constructor(ctx: Ctx, input: FluteOpts | string | undefined) {
    const o = resolveOpts('flute', FLUTE_PRESETS, input ?? 'concert-flute', FLUTE_SPECS, STRUCT);
    super('Flute', FLUTE_SPECS, o);
    this.sr = ctx.sr;
    this.seed = ctx.seed | 0;
    const nv = o.voices ?? 1;
    if (typeof nv !== 'number' || !Number.isInteger(nv) || nv < 1 || nv > 4) throw new Error(`flute: option "voices" is ${String(nv)}: a whole number from 1 to 4, please (1 plays one line; 2 to 4 play chords)`);
    this.poly = nv > 1;
    for (let i = 0; i < nv; i++) this.pipes.push(new Pipe());
    this.kAir = 1 - Math.exp((-2 * Math.PI * AIR_HZ) / this.sr);
  }

  // ── events ───────────────────────────────────────────────────────────────

  /** Starts a note on a pipe: tongued (its chiff, its scoop, a dip of the air if the pipe sounds) or slurred (a glide, nothing else). */
  private startNote(v: Pipe, note: number, vel: number, dur: number, flags: number, slur: boolean): void {
    const p = this.params;
    const sr = this.sr;
    const acc = (flags & FLAG.ACCENT) !== 0;
    const ghost = (flags & FLAG.GHOST) !== 0;
    const stac = (flags & FLAG.STACCATO) !== 0;
    const sounding = v.active && v.stage !== IDLE && v.E > 0;
    v.note = note;
    v.vel = vel;
    v.gate = true;
    // velocity is breath pressure: the level and the brightness; an accent a hard, breathy attack, a ghost half breath
    v.velL = (0.25 + 0.75 * vel) * (acc ? 1.15 : ghost ? 0.6 : 1);
    v.velB = vel + (acc ? 0.05 : ghost ? -0.1 : 0);
    v.breathF = ghost ? 2.5 : 1;
    v.relK = Math.exp(-6.907755 * CH / (Math.max(0.005, stac ? Math.min(p.release, STAC_REL) : p.release) * sr));
    if (slur && sounding) {
      // a slur: the pitch glides, the air goes on (back up to full if it was fading)
      v.glideF = 1 - Math.exp(-CH / (p.glide * sr * 0.35));
      if (v.stage === RELEASE || v.stage === DIP_ST) {
        v.stage = ATTACK;
        v.e0 = v.E;
        v.ap = 0;
        v.apInc = CH / (Math.max(p.attack, 0.005) * sr);
      }
    } else {
      // tongued
      this.noteCount++;
      v.id = (Math.imul(this.noteCount, 0x2545f491) ^ this.seed) | 0;
      const h = p.human;
      const b = v.id;
      v.age = 0;
      v.vibAge = 0;
      v.slideNote = note;
      v.glideF = 1;
      v.chiffF = p.chiff * (acc ? 2 : ghost ? 0.4 : 1);
      v.obF = acc ? 1 : 0;
      v.boostF = BOOST * (acc ? 2.5 : 1);
      v.scoopD = p.scoop * (1 + 0.2 * h * hashRand(b + 1));
      v.scoopT = clamp((0.1 + 0.03 * p.scoop) * (1 + 0.15 * h * hashRand(b + 2)), 0.08, 0.2);
      const atk = p.attack * (acc ? 0.6 : ghost ? 1.5 : 1);
      v.apInc = CH / (Math.max(atk, 0.002) * sr);
      v.chiffTau = clamp(0.008 + 0.4 * atk, 0.01, 0.03);
      if (sounding && v.E > 0.05) {
        // the tongue stops the air for a moment: a dip, then the attack from where the dip left it
        v.stage = DIP_ST;
        v.dipFrom = v.E;
        v.dipN = 0;
        v.toneAt = DIP_S;
      } else {
        // from silence (or nearly): the tone speaks a little after the chiff starts
        v.stage = ATTACK;
        v.e0 = v.E;
        v.ap = -Math.min(0.025, SPEAK_S * v.chiffF) * sr * v.apInc / CH;
        v.toneAt = Math.min(0.025, SPEAK_S * v.chiffF);
      }
      v.obT = Math.max(atk, 0.01);
      if (!v.active) {
        // a fresh pipe: its own randomness, the oscillator from phase 0 (the same tone for every seed at human 0), silence to ramp from
        v.vibPh = (hashRand(b + 3) + 1) * 0.5 * h;
        v.wA = hashRand(b + 4);
        v.wB = hashRand(b + 5);
        v.wPh = 0;
        v.wRate = 0.5 + 0.3 * (hashRand(b + 6) + 1) * 0.5;
        v.dA = hashRand(b + 7);
        v.dB = hashRand(b + 8);
        v.dPh = 0;
        v.dRate = 0.3 + 0.2 * (hashRand(b + 9) + 1) * 0.5;
        v.rs = (Math.imul(b, 0x9e3779b1) ^ 0x5bd1e995) | 0 || 0x2545f491;
        v.nz = (Math.imul(b, 0x85ebca6b) ^ 0x1b873593) | 0 || 1;
        v.ph = 0;
        v.cur.fill(0);
        v.inc.fill(0);
        v.tgt.fill(0);
        v.fs.fill(0);
        v.E = 0;
        v.e0 = 0;
        v.ring = 0;
        v.noiseOn = false;
        v.toneOn = false;
        const dt0 = (440 * Math.exp(((note + p.bend - 69) * Math.LN2) / 12)) / sr;
        v.cur[0] = v.tgt[0] = Math.min(0.45, dt0);
      }
    }
    v.stopAt = stac ? v.age + Math.max(1, Math.round(Math.min(dur > 0 ? dur : Infinity, STAC_S * sr))) : -1;
    v.active = true;
  }

  noteOn(note: number, vel: number, dur: number, flags: number): void {
    if (this.poly) {
      let v = this.pipes.find((x) => !x.active);
      if (!v) {
        let best: Pipe | null = null;
        let bestScore = Infinity;
        for (const x of this.pipes) {
          const score = (x.gate ? 1000 : 0) + x.E * 100 - x.age * 1e-7;
          if (score < bestScore) {
            bestScore = score;
            best = x;
          }
        }
        v = best as Pipe; // a stolen pipe is tongued from its level (the dip, no jump)
      }
      this.startNote(v, note, vel, dur, flags, false);
      return;
    }
    const v = this.pipes[0];
    const slide = (flags & FLAG.SLIDE) !== 0;
    if (slide) this.held.length = 0;
    this.held.push(note);
    if (this.held.length > 16) this.held.shift();
    this.startNote(v, note, vel, dur, flags, slide);
  }

  noteOff(note: number): void {
    if (this.poly) {
      let pick: Pipe | null = null;
      for (const v of this.pipes) if (v.active && v.gate && v.note === note && (!pick || v.age > pick.age)) pick = v;
      if (pick) this.endNote(pick);
      return;
    }
    const v = this.pipes[0];
    const i = this.held.lastIndexOf(note);
    if (i >= 0) this.held.splice(i, 1);
    if (!v.active || !v.gate || v.note !== note) return;
    if (this.held.length > 0) {
      // a note still held under this one (overlapping notes): the pipe goes back to it, slurred
      v.note = this.held[this.held.length - 1];
      v.glideF = 1 - Math.exp(-CH / (this.params.glide * this.sr * 0.35));
    } else this.endNote(v);
  }

  private endNote(v: Pipe): void {
    v.gate = false;
    v.stopAt = -1;
    if (v.stage !== IDLE) v.stage = RELEASE;
  }

  hit(_part: string, vel: number, dur: number, flags: number): void {
    this.noteOn(60, vel, dur, flags);
    this.pendingOff.push({ at: this.tick + Math.max(1, dur), note: 60 });
  }

  active(): boolean {
    for (const v of this.pipes) if (v.active) return true;
    return false;
  }

  // ── rendering ────────────────────────────────────────────────────────────

  process(l: Float64Array, _r: Float64Array, n: number): void {
    this.tick += n;
    for (let i = this.pendingOff.length - 1; i >= 0; i--) {
      if (this.pendingOff[i].at <= this.tick) {
        this.noteOff(this.pendingOff[i].note);
        this.pendingOff.splice(i, 1);
      }
    }
    let any = false;
    for (const v of this.pipes) if (v.active) any = true;
    let i = 0;
    while (i < n) {
      if (this.pos === 0 && any) {
        for (const v of this.pipes) if (v.active) this.control(v);
      }
      const m = Math.min(n - i, CH - this.pos);
      if (any) for (const v of this.pipes) if (v.active) this.render(v, l, i, m);
      i += m;
      this.pos = (this.pos + m) % CH;
    }
  }

  /**
   * A grid point: the pipe's envelope, pitch, harmonic levels and noise gains for the end of the next CH samples, and the per-sample steps
   * that ramp to them.
   */
  private control(v: Pipe): void {
    const p = this.params;
    const sr = this.sr;
    const h = p.human;
    const dtS = CH / sr;
    // ── the pressure envelope ──
    if (v.stopAt >= 0 && v.gate && v.age >= v.stopAt) this.endNote(v);
    if (v.stage === DIP_ST) {
      v.dipN++;
      const x = Math.min(1, (v.dipN * CH) / (DIP_S * sr));
      v.E = v.dipFrom * (1 - DIP * smoothstep(x));
      if (x >= 1) {
        v.stage = v.gate ? ATTACK : RELEASE;
        v.e0 = v.E;
        v.ap = 0;
      }
    } else if (v.stage === ATTACK) {
      v.ap += v.apInc;
      if (v.ap >= 1) {
        v.stage = SUSTAIN;
        v.E = 1;
      } else v.E = v.e0 + (1 - v.e0) * smoothstep(Math.max(0, v.ap));
    } else if (v.stage === SUSTAIN) v.E = 1;
    else if (v.stage === RELEASE) {
      v.E *= v.relK;
      if (v.E < 1e-4) {
        v.E = 0;
        v.stage = IDLE;
        v.gate = false;
      }
    }
    const t = v.age / sr;
    // ── the chiff: a burst that rises in a few ms and is over in 20 to 60 ms ──
    const C = v.chiffF > 0 && t < 12 * v.chiffTau ? (1 - Math.exp(-t / CHIFF_RISE)) * Math.exp(-t / v.chiffTau) : 0;
    // ── pitch: the slur's glide, the scoop, the chiff's overshoot, the vibrato (with its tremolo) and the drift ──
    if (v.glideF < 1) {
      v.slideNote += (v.note - v.slideNote) * v.glideF;
      if (Math.abs(v.note - v.slideNote) < 1e-4) {
        v.slideNote = v.note;
        v.glideF = 1;
      }
    } else v.slideNote = v.note;
    let semis = v.slideNote + p.bend;
    if (v.scoopD > 0 && t < v.scoopT) semis -= v.scoopD * (1 - smoothstep(t / v.scoopT));
    semis += CHIFF_PITCH * v.chiffF * C;
    // two smooth random walks (smoothstep between random points): the vibrato's wobble and the drift
    v.wPh += v.wRate * dtS;
    if (v.wPh >= 1) {
      v.wPh -= 1;
      v.wA = v.wB;
      v.wB = this.rand(v);
    }
    v.dPh += v.dRate * dtS;
    if (v.dPh >= 1) {
      v.dPh -= 1;
      v.dA = v.dB;
      v.dB = this.rand(v);
    }
    const wob = v.wA + (v.wB - v.wA) * smoothstep(v.wPh);
    const drift = v.dA + (v.dB - v.dA) * smoothstep(v.dPh);
    semis += 0.04 * h * drift;
    let trem = 0;
    if (p.vibDepth > 0) {
      v.vibPh += p.vibRate * (1 + 0.12 * h * wob) * dtS;
      v.vibPh -= Math.floor(v.vibPh);
      const fade = clamp((v.vibAge / sr - p.vibDelay) / VIB_FADE, 0, 1);
      if (fade > 0) {
        const d = (p.vibDepth / 100) * fade * (1 + 0.3 * h * drift * wob);
        const s = SINS[2 * ((v.vibPh * SIN_N) | 0)];
        semis += d * s;
        trem = TREM_K * d * s;
      }
    }
    const f0 = 440 * Math.exp(((semis - 69) * Math.LN2) / 12);
    const tg = v.tgt;
    tg[0] = Math.min(0.45, f0 / sr);
    // ── the tone: eight harmonics falling `a` dB each, brighter with pressure, the even ones weakened by `hollow` ──
    const levelLin = dbToLin(p.level) * OUT_K;
    const amp0 = levelLin * v.velL;
    const amp = amp0 * v.E * (1 + trem);
    const w = this.w;
    if (amp > 0) {
      const bright = PB * (v.velB - 0.8) - PE * (1 - v.E) + PT * trem + CB * v.chiffF * C;
      const a = Math.max(A_MIN, A_PURE - (A_PURE - A_REEDY) * p.tone - bright);
      const r = Math.exp((-a * Math.LN10) / 20);
      const hv = Math.exp((-p.hollow * (a + HOLLOW_DB) * Math.LN10) / 20);
      const top = 0.38 * sr;
      let g = amp;
      for (let k = 0; k < NH; k++) {
        const fk = (k + 1) * f0;
        const bl = fk < top ? 1 : fk > 0.46 * sr ? 0 : 0.5 + 0.5 * Math.cos((Math.PI * (fk - top)) / (0.08 * sr));
        w[k] = g * bl * (k % 2 === 1 ? hv : 1);
        g *= r;
      }
      // the overblown octave at the top of a hard attack
      if (v.obF > 0) {
        const u = (t - v.toneAt) / v.obT;
        if (u > 0 && u < 10) w[1] *= 1 + OB * v.chiffF * v.obF * u * Math.exp(1 - u);
      }
      for (let j = 0; j < NH; j++) {
        let q = 0;
        for (let k = j; k < NH; k++) q += w[k] * UP[k * NH + j];
        tg[1 + j] = q;
      }
    } else for (let j = 0; j < NH; j++) tg[1 + j] = 0;
    // ── the breath and the chiff's bursts ──
    const norm = Math.sqrt(440 / Math.max(f0, 20)); // the same breath against the tone in every register (a band's width grows with its pitch)
    const boost = 1 + v.boostF * Math.exp(-t / BOOST_TAU);
    const br = p.breath * v.breathF * boost;
    const ch = v.chiffF * C * amp0 * (1 + CHIFF_BREATH * p.breath);
    tg[9] = (BREATH_K * br * amp + CHIFF_K * ch) * norm;
    tg[10] = AIR_K * br * amp + CHIFF_AIR_K * ch;
    // ── the ramps ──
    const cur = v.cur;
    const inc = v.inc;
    for (let j = 0; j < 11; j++) {
      inc[j] = (tg[j] - cur[j]) / CH;
    }
    let toneOn = false;
    for (let j = 1; j <= NH; j++) if (tg[j] !== 0 || cur[j] !== 0) toneOn = true;
    v.toneOn = toneOn;
    if (tg[9] !== 0 || cur[9] !== 0 || tg[10] !== 0 || cur[10] !== 0) {
      v.noiseOn = true;
      v.ring = RING_STEPS;
      // the band-passes at the fundamental and the next two harmonics (TPT state-variable filters)
      const k = 1 / BAND_Q;
      for (let b = 0; b < 3; b++) {
        const gg = Math.tan((Math.PI * Math.min((b + 1) * f0, 0.45 * sr)) / sr);
        const a1 = 1 / (1 + gg * (gg + k));
        v.bco[b * 3] = a1;
        v.bco[b * 3 + 1] = gg * a1;
        v.bco[b * 3 + 2] = gg * gg * a1;
      }
    } else if (v.ring > 0) {
      v.ring--;
      if (v.ring === 0) {
        v.noiseOn = false;
        v.fs.fill(0);
      }
    }
    v.age += CH;
    v.vibAge += CH;
    if (v.stage === IDLE && !toneOn && !v.noiseOn) {
      v.active = false;
      v.gate = false;
    }
  }

  private rand(v: Pipe): number {
    let x = v.rs;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    v.rs = x;
    return x * 4.656612875245797e-10;
  }

  /** Adds m samples of a pipe into out[o .. o + m): the tone (sin t times its polynomial in cos t) and the noise through its filters. */
  private render(v: Pipe, out: Float64Array, o: number, m: number): void {
    const cur = v.cur;
    const inc = v.inc;
    const e = o + m;
    if (v.toneOn) {
      const T = SINS;
      let ph = v.ph;
      let dt = cur[0];
      const ddt = inc[0];
      let q0 = cur[1], q1 = cur[2], q2 = cur[3], q3 = cur[4], q4 = cur[5], q5 = cur[6], q6 = cur[7], q7 = cur[8];
      const d0 = inc[1], d1 = inc[2], d2 = inc[3], d3 = inc[4], d4 = inc[5], d5 = inc[6], d6 = inc[7], d7 = inc[8];
      for (let i = o; i < e; i++) {
        dt += ddt;
        ph += dt;
        if (ph >= 1) ph -= 1;
        const x = ph * 4096;
        const ix = x | 0;
        const fr = x - ix;
        const j = ix << 1;
        const s = T[j] + fr * T[j + 1];
        const jc = ((ix + 1024) & 4095) << 1;
        const c = T[jc] + fr * T[jc + 1];
        q0 += d0;
        q1 += d1;
        q2 += d2;
        q3 += d3;
        q4 += d4;
        q5 += d5;
        q6 += d6;
        q7 += d7;
        out[i] += s * (q0 + c * (q1 + c * (q2 + c * (q3 + c * (q4 + c * (q5 + c * (q6 + c * q7)))))));
      }
      v.ph = ph;
      cur[0] = dt;
      cur[1] = q0;
      cur[2] = q1;
      cur[3] = q2;
      cur[4] = q3;
      cur[5] = q4;
      cur[6] = q5;
      cur[7] = q6;
      cur[8] = q7;
    } else {
      // silent: only the phase moves
      let ph = v.ph;
      let dt = cur[0];
      for (let i = o; i < e; i++) {
        dt += inc[0];
        ph += dt;
        if (ph >= 1) ph -= 1;
      }
      v.ph = ph;
      cur[0] = dt;
    }
    if (v.noiseOn) {
      const co = v.bco;
      const fs = v.fs;
      const a10 = co[0], a20 = co[1], a30 = co[2];
      const a11 = co[3], a21 = co[4], a31 = co[5];
      const a12 = co[6], a22 = co[7], a32 = co[8];
      let s10 = fs[0], s20 = fs[1], s11 = fs[2], s21 = fs[3], s12 = fs[4], s22 = fs[5], lp = fs[6];
      let gb = cur[9];
      let ga = cur[10];
      const dgb = inc[9];
      const dga = inc[10];
      const kAir = this.kAir;
      const k1 = 1 / BAND_Q;
      const k2 = BAND2 / BAND_Q;
      const k3 = BAND3 / BAND_Q;
      let nz = v.nz;
      for (let i = o; i < e; i++) {
        nz ^= nz << 13;
        nz ^= nz >>> 17;
        nz ^= nz << 5;
        const x = nz * 4.656612875245797e-10;
        gb += dgb;
        ga += dga;
        const xb = x * gb;
        // three band-passes (each with a peak gain of its band's level)
        let v3 = xb - s20;
        let v1 = a10 * s10 + a20 * v3;
        let v2 = s20 + a20 * s10 + a30 * v3;
        s10 = 2 * v1 - s10;
        s20 = 2 * v2 - s20;
        let y = k1 * v1;
        v3 = xb - s21;
        v1 = a11 * s11 + a21 * v3;
        v2 = s21 + a21 * s11 + a31 * v3;
        s11 = 2 * v1 - s11;
        s21 = 2 * v2 - s21;
        y += k2 * v1;
        v3 = xb - s22;
        v1 = a12 * s12 + a22 * v3;
        v2 = s22 + a22 * s12 + a32 * v3;
        s12 = 2 * v1 - s12;
        s22 = 2 * v2 - s22;
        y += k3 * v1;
        // the open air: a one-pole high-pass at 4 kHz
        lp += kAir * (x - lp);
        out[i] += y + (x - lp) * ga;
      }
      fs[0] = s10;
      fs[1] = s20;
      fs[2] = s11;
      fs[3] = s21;
      fs[4] = s12;
      fs[5] = s22;
      fs[6] = lp;
      v.nz = nz;
      cur[9] = gb;
      cur[10] = ga;
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// presets
// ─────────────────────────────────────────────────────────────────────────────

export const FLUTE_PRESETS: Record<string, PresetDef> = {
  shakuhachi: {
    doc: 'Much breath, a strong chiff, a scoop from a semitone below, a deep slow vibrato that arrives late: the lonely cry. Slow phrases with rests, D4 to D6; `!` for its burst.',
    opts: { level: -8, tone: 0.65, hollow: 0.15, breath: 0.7, chiff: 0.75, attack: 0.05, release: 0.2, vibDepth: 35, vibRate: 4.2, vibDelay: 0.6, scoop: 1, glide: 0.12, human: 0.6 },
  },
  bansuri: {
    doc: 'Warm and round, a little breath, long slides (`~`), a gentle vibrato: the lead of a raga. A3 to A5.',
    opts: { level: -4.5, tone: 0.6, hollow: 0.1, breath: 0.3, chiff: 0.35, attack: 0.06, release: 0.2, vibDepth: 18, vibRate: 5, vibDelay: 0.4, scoop: 0, glide: 0.25, human: 0.5 },
  },
  'pan-flute': {
    doc: 'Hollow (a stopped pipe: weak even harmonics), very breathy, a soft chiff, no slides: short, airy notes. G4 to G6.',
    opts: { level: -7, tone: 0.7, hollow: 0.85, breath: 0.65, chiff: 0.6, attack: 0.04, release: 0.15, vibDepth: 8, vibRate: 5.5, vibDelay: 0.3, scoop: 0, glide: 0.04, human: 0.5 },
  },
  ney: {
    doc: 'Reedy and very breathy, between a note and the air round it, long slides (`~`): the Middle East (`phrygian dominant`, `harmonic minor`). A3 to A5.',
    opts: { level: -8, tone: 0.9, hollow: 0, breath: 0.85, chiff: 0.5, attack: 0.08, release: 0.25, vibDepth: 22, vibRate: 5, vibDelay: 0.5, scoop: 0.3, glide: 0.3, human: 0.6 },
  },
  'tin-whistle': {
    doc: 'Pure and bright, quick, almost no breath, a crisp chiff: jigs and reels, ornaments as very short slurred grace notes. D5 to D7; carries over a dense mix.',
    opts: { level: -6, tone: 0.6, hollow: 0, breath: 0.08, chiff: 0.7, attack: 0.012, release: 0.06, vibDepth: 10, vibRate: 6, vibDelay: 0.35, scoop: 0, glide: 0.015, human: 0.4 },
  },
  'concert-flute': {
    doc: 'Balanced: a clear tone, light breath, an even vibrato. Melodies C4 to C7; the one that carries over a dense mix.',
    opts: { level: -4.5, tone: 0.7, hollow: 0, breath: 0.2, chiff: 0.4, attack: 0.04, release: 0.15, vibDepth: 16, vibRate: 5.2, vibDelay: 0.15, scoop: 0, glide: 0.06, human: 0.4 },
  },
  ocarina: {
    doc: 'Nearly a sine, round, no breath, a soft start: a toy, a child\'s tune. C5 to C7.',
    opts: { level: -5, tone: 0.05, hollow: 0.5, breath: 0, chiff: 0.1, attack: 0.06, release: 0.12, vibDepth: 6, vibRate: 5, vibDelay: 0.4, scoop: 0, glide: 0.05, human: 0.3 },
  },
};
