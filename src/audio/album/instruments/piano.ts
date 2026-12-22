/**
 * The piano: a grand, an upright, a felted one, a saloon piano and an electric grand.
 *
 * Model: every key is a course of one to three stiff strings coupled at the bridge (dsp/piano-string.ts: the engine's waveguide loop with
 * the dispersion of a stiff string, the coupling that gives a piano note its two decays and its slow beating, and a felt hammer fed into the
 * loop: a force pulse that gets shorter and more peaked the harder the key is struck, combed by the strike position). Two strings a key in
 * the bass, three from C3 up, a few tenths of a cent to two cents apart (`detune` scales it; every key has its own spread, the same every
 * time). Lower keys ring longer. When a key is let go its damper stops the strings in about `damp` seconds, unless the pedal is down or the
 * key is in the top octave (C7 and up: no dampers). With the pedal down twenty-four undamped strings (C3 to B4) answer whatever is played,
 * faintly (`resonance`). The strings drive a soundboard: a few broad resonances on each side of the stereo picture and a short diffuse tail
 * (the plucked strings' body tail, instruments/pluck.ts), or the pickups of an electric grand; a little hammer knock goes in with every strike.
 * Low keys sound to the left and high ones to the right, as the player hears them (`width`).
 *
 * Articulations: velocity is the expression (louder and brighter); `!` a hard strike (and a harder felt), `?` a ghost, `{stac}` short (the
 * key comes up after at most 0.12 s), `{ring}` rings on after the note ends as if the pedal were down for that key alone. `~` means nothing.
 * A key struck again while its strings sound is struck again: the hammer's new pulse goes on top of their motion.
 */
import { Noise, dbToLin, mtof } from '../dsp/core';
import { Biquad } from '../dsp/filters';
import { PianoCourse, pianoB } from '../dsp/piano-string';
import { BLOCK, Ctx, FLAG, Instrument, ParamBase, ParamSpecs, PresetDef, pickWord, resolveOpts } from '../instrument';
import { Body } from './pluck';

export const PIANO_SPECS = {
  level: { default: 0, min: -30, max: 12, unit: 'dB', doc: 'Trim in dB on top of the preset\'s calibrated loudness (0 = as calibrated; the fader is the channel\'s `gain` in the mix).' },
  decay: { default: 9, min: 0.5, max: 30, unit: 's', doc: 'Ring time of the aftersound at middle C (C4), the slow second decay of a held note. A note falls faster at first (the prompt sound), so it is 60 dB down in about half of this. Lower keys ring longer (an octave down 1.5 times), higher ones shorter.' },
  damp: { default: 0.1, min: 0.02, max: 2, unit: 's', doc: 'How quickly a damper stops the strings when a key is let go with the pedal up (s to -60 dB). The top octave (C7 and up) has no dampers.' },
  pedal: { default: 0, min: 0, max: 1, doc: 'The sustain pedal: 0 up, 1 down (from 0.5 it counts as down). Down, notes ring on after they end and the undamped strings answer (`resonance`). Automate it: a step down at each chord, up just before the next.' },
  resonance: { default: 0.5, min: 0, max: 1, doc: 'With the pedal down, how strongly the other strings answer what is played (a faint wash at the notes\' octaves and fifths).' },
  hardness: { default: 0.5, min: 0, max: 1, doc: 'The hammers\' felt: 0 soft and dull (a long contact), 1 hard and bright. With the velocity it sets how bright a strike is.' },
  position: { default: 0.125, min: 0.05, max: 0.5, doc: 'Where the hammer strikes, as a fraction of the string\'s length: at an eighth (the default) the partials near the eighth are missing, as on a real piano.' },
  knock: { default: 0.2, min: 0, max: 1, doc: 'The hammer\'s knock at every strike (the felt on the string and the key on its bed).' },
  stiffness: { default: 0.5, min: 0, max: 1, doc: 'How stiff the strings are: their upper partials run sharp (0.5 a concert grand, 1 twice that: short strings; 0 harmonic). The fundamental stays in tune.' },
  detune: { default: 1.2, min: 0, max: 30, unit: 'cents', doc: 'How far apart the strings of a key are tuned (the outer two; every key has its own spread, 0.7 to 1.3 times this): a few tenths of a cent to two cents give the slow beating of a tuned piano, 8 to 14 a saloon piano.' },
  brightness: { default: 0.6, min: 0, max: 1, doc: 'How well the strings keep their high partials as they ring: 0 dull, 1 bright.' },
  body: { default: 0.7, min: 0, max: 1, doc: 'How much of the soundboard (its resonances and its short tail), or of the pickups\' colour on the electric grand, is heard: 0 the bare strings.' },
  width: { default: 0.6, min: 0, max: 1, doc: 'Stereo picture as the player hears it: low keys to the left, high to the right (0 = all in the centre).' },
  velocity: { default: 0.85, min: 0, max: 1, doc: 'How much velocity changes the strike: louder and brighter.' },
} satisfies ParamSpecs;

export type PianoBoard = 'grand' | 'upright' | 'pickups';

export interface PianoOpts {
  preset?: string;
  name?: string;
  /** Strings per key: 1, 2 or 3 for every key. Default: two below C3, three from C3 up. */
  strings?: number;
  /** What the strings drive: 'grand' (a concert grand's soundboard), 'upright' (a boxy upright's), 'pickups' (an electric grand: no soundboard). */
  board?: PianoBoard;
  [param: string]: unknown;
}

const STRUCT = ['strings', 'board'] as const;

/** Internal output gain (dB) that puts the default patch near the chords' convention before the presets' own trims. */
const CAL = -25;
const C4 = 261.6255653005986;
/** The lowest key with no damper (C7). */
const NO_DAMPER = 96;
/** Keys that can sound at once; four more voices let the keys over that fade out. */
const POLY = 16;
const VOICES = POLY + 4;
/**
 * The prompt sound's ring time as a fraction of the aftersound's: 0.4 up to C4, then nearer the aftersound up the keyboard (0.7 at C6, 0.9
 * from C7): the two decays are clearest in the middle of a piano (in the treble the prompt sound alone took a C6 60 dB down in 1 s).
 */
function promptRatio(f: number): number {
  return f <= C4 ? 0.4 : Math.min(0.9, 0.4 * Math.pow(f / C4, 0.4));
}

/** A soundboard: resonances as [Hz, Q, dB] on each side, and a diffuse tail (send, ring time in s). The guide lists them. */
export const PIANO_BOARDS: Record<PianoBoard, { res: [number, number, number][]; tail: number; tailTime: number; doc: string }> = {
  grand: { res: [[95, 1.4, 4], [210, 1.6, 3.5], [470, 1.4, 3], [1050, 1.2, 2.5], [2500, 1, 2]], tail: 0.4, tailTime: 0.3, doc: 'a concert grand\'s soundboard: broad, open' },
  upright: { res: [[140, 3, 6], [320, 3, 5], [700, 2.5, 4], [1600, 2, 2.5], [4200, 1, -3]], tail: 0.3, tailTime: 0.15, doc: 'an upright\'s: narrower peaks, boxy, the top rolled off' },
  pickups: { res: [[110, 0.9, 2], [1100, 1, 1], [3200, 1.2, 2.5]], tail: 0, tailTime: 0.1, doc: 'pickups under the strings: no soundboard, a firm low end and a bright presence, even over the keyboard' },
};

// ── the undamped strings (the pedal's wash) ─────────────────────────────────────────────────────────────

/** The lowest of the undamped strings and how many: G3 to F#4 (they answer the bass through their fundamentals and the treble through their partials). */
const WASH_LO = 55;
const WASH_N = 12;

/** With the pedal down, the strings of the keys not played: each a delay-line loop that rings where the played notes have partials. */
class Wash {
  private readonly bufs: Float64Array[] = [];
  private readonly mask: number;
  private wp = 0;
  private readonly sr: number;
  private readonly N = new Int32Array(WASH_N);
  private readonly apC = new Float64Array(WASH_N);
  private readonly apX = new Float64Array(WASH_N);
  private readonly apY = new Float64Array(WASH_N);
  private readonly lp = new Float64Array(WASH_N);
  private readonly rho = new Float64Array(WASH_N);
  private readonly rhoD = new Float64Array(WASH_N);
  /** The strings ring in two groups, the lower six and the upper six, each at its place in the stereo picture. */
  private readonly lo = new Float64Array(BLOCK);
  private readonly hi = new Float64Array(BLOCK);
  private readonly gl = [Math.SQRT1_2, Math.SQRT1_2];
  private readonly gr = [Math.SQRT1_2, Math.SQRT1_2];
  /** 0 the dampers lifted, 1 down; it glides (per sample, into qs) with a 2 ms time constant. */
  private q = 1;
  private readonly qK: number;
  private readonly qs = new Float64Array(BLOCK);
  private decay = -1;
  private width = -1;
  level = 0;
  private static readonly S = 0.3;
  constructor(sr: number) {
    this.sr = sr;
    let n = 64;
    while (n < Math.ceil(sr / mtof(WASH_LO)) + 8) n <<= 1;
    this.mask = n - 1;
    for (let k = 0; k < WASH_N; k++) {
      this.bufs.push(new Float64Array(n));
      const f = mtof(WASH_LO + k);
      const T = sr / f - Wash.S;
      const N = Math.max(2, Math.floor(T - 0.5));
      const d = T - N;
      this.N[k] = N;
      this.apC[k] = (1 - d) / (1 + d);
      this.rhoD[k] = Math.pow(10, -3 / (0.12 * f));
    }
    this.qK = 1 - Math.exp(-1 / (0.002 * sr));
  }
  /** Ring times: half the played strings' aftersound at each pitch (they are only touched by the bridge). */
  setDecay(decay: number): void {
    if (decay === this.decay) return;
    this.decay = decay;
    for (let k = 0; k < WASH_N; k++) {
      const f = mtof(WASH_LO + k);
      this.rho[k] = Math.pow(10, -3 / (0.5 * ringTime(decay, f) * f));
    }
  }
  setWidth(width: number): void {
    if (width === this.width) return;
    this.width = width;
    for (let g = 0; g < 2; g++) {
      const a = ((panOf(WASH_LO + 2.5 + 6 * g, width) + 1) * Math.PI) / 4;
      this.gl[g] = Math.cos(a);
      this.gr[g] = Math.sin(a);
    }
  }
  /** Adds the strings' sound into l and r; `x` is the bridge, `couple` how much of it reaches them; `lifted` the pedal is down. */
  process(x: Float64Array, l: Float64Array, r: Float64Array, n: number, couple: number, lifted: boolean): void {
    const qT = lifted ? 0 : 1;
    let q = this.q;
    const gliding = Math.abs(q - qT) > 1e-9;
    if (gliding) {
      for (let i = 0; i < n; i++) {
        q += this.qK * (qT - q);
        this.qs[i] = q;
      }
      this.q = Math.abs(q - qT) < 1e-9 ? qT : q;
    }
    const qs = this.qs;
    const S = Wash.S;
    const S1 = 1 - S;
    const mask = this.mask;
    const lo = this.lo;
    const hi = this.hi;
    lo.fill(0, 0, n);
    hi.fill(0, 0, n);
    for (let k = 0; k < WASH_N; k++) {
      const acc = k < WASH_N / 2 ? lo : hi;
      const buf = this.bufs[k];
      const N = this.N[k];
      const c = this.apC[k];
      const rho = this.rho[k];
      const dr = this.rhoD[k] - rho;
      const rq = rho + this.q * dr;
      let apX = this.apX[k];
      let apY = this.apY[k];
      let lp = this.lp[k];
      let wp = this.wp;
      for (let i = 0; i < n; i++) {
        const y = buf[(wp - N) & mask];
        const g = gliding ? rho + qs[i] * dr : rq;
        const v = g * (S1 * y + S * lp);
        lp = y;
        const a = c * v + apX - c * apY;
        apX = v;
        apY = a;
        const s = a + couple * x[i];
        buf[wp & mask] = s + 1e-24;
        wp++;
        acc[i] += s;
      }
      this.apX[k] = apX;
      this.apY[k] = apY;
      this.lp[k] = lp;
    }
    const l0 = this.gl[0];
    const l1 = this.gl[1];
    const r0 = this.gr[0];
    const r1 = this.gr[1];
    let peak = 0;
    for (let i = 0; i < n; i++) {
      const a = lo[i];
      const b = hi[i];
      l[i] += a * l0 + b * l1;
      r[i] += a * r0 + b * r1;
      const m = (a < 0 ? -a : a) + (b < 0 ? -b : b);
      if (m > peak) peak = m;
    }
    this.wp = (this.wp + n) & mask;
    this.level = Math.max(peak, this.level * 0.7);
  }
}

/** The aftersound's ring time (s) at frequency f for a `decay` at C4: 1.5 times as long an octave down, 0.6 times an octave up. */
function ringTime(decay: number, f: number): number {
  return Math.max(0.2, Math.min(60, decay * Math.pow(C4 / f, f > C4 ? 0.75 : 0.6)));
}

/**
 * The output gain of a key: a struck low string has a weak fundamental and a long hammer contact, a high one a short ring and a hammer in
 * contact for most of a period; this evens the register out (measured: the level of the first half second of a note, A1 to C7, within
 * 4.5 dB on the grand).
 */
function registerGain(midi: number): number {
  const db = midi < 60 ? (3.7 * (60 - midi)) / 12 : midi > 84 ? (3 * (midi - 84)) / 12 : 0;
  return Math.pow(10, db / 20);
}

/** Place of a key in the stereo picture, -1 (left) .. 1: A0 to C8 over 0.9 of each side at width 1. */
function panOf(midi: number, width: number): number {
  return width * 0.9 * Math.max(-1, Math.min(1, (midi - 64.5) / 43.5));
}

/** A number in [0, 1) fixed by the seed, the key and a salt: every key of a piano has its own tuning, the same at every strike. */
function keyHash(seed: number, key: number, salt: number): number {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(Math.round(key * 100) + 0x632be5ab, 0xc2b2ae35) ^ Math.imul(salt + 1, 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

// ── voices ───────────────────────────────────────────────────────────────────────────────────────────────

class Voice {
  readonly course: PianoCourse;
  /** The key (MIDI note) this voice plays, -1 none. */
  key = -1;
  /** Note-ons of this key not ended yet (the key is down while above 0). */
  down = 0;
  /** Note ends still to come for staccato strikes whose key already came up. */
  ignoreOffs = 0;
  /** {ring}: no damper for this key. */
  ring = false;
  /** Taken away for a newer key: fading out. */
  stolen = false;
  /** Samples until a staccato strike's key comes up (0 = none). */
  stacLeft = 0;
  gl = Math.SQRT1_2;
  gr = Math.SQRT1_2;
  readonly buf = new Float64Array(BLOCK);
  constructor(sr: number) {
    this.course = new PianoCourse(sr);
  }
}

export class Piano extends ParamBase<typeof PIANO_SPECS> implements Instrument {
  readonly stereo = true;
  readonly slides = 'none' as const;
  readonly pitches: readonly number[] = [0];
  private readonly sr: number;
  private readonly seed: number;
  private readonly voices: Voice[] = [];
  private readonly forced: number;
  private readonly board: PianoBoard;
  private readonly eqL: Biquad[] = [];
  private readonly eqR: Biquad[] = [];
  private readonly tail: Body | null;
  private readonly wash: Wash;
  private readonly noise: Noise;
  private readonly bridge = new Float64Array(BLOCK);
  private readonly outL = new Float64Array(BLOCK);
  private readonly outR = new Float64Array(BLOCK);
  private readonly wet = new Float64Array(BLOCK);
  private readonly cents = new Float64Array(3);
  private readonly share = new Float64Array(3);
  private pedalDown = false;
  /** The knock: amplitude, decay per sample, low-pass coefficient and states. */
  private knockAmp = 0;
  private readonly knockMul: number;
  private knockK = 0.1;
  private knockLp = 0;
  private knockLp2 = 0;

  constructor(ctx: Ctx, input?: PianoOpts | string) {
    const o = resolveOpts('piano', PIANO_PRESETS, input ?? 'grand', PIANO_SPECS, STRUCT);
    super('Piano', PIANO_SPECS, o);
    this.sr = ctx.sr;
    this.seed = ctx.seed | 0;
    this.noise = new Noise(ctx.seed ^ 0x2f6b1d3);
    if (o.strings !== undefined && (typeof o.strings !== 'number' || ![1, 2, 3].includes(o.strings))) throw new Error(`piano: option "strings" is ${String(o.strings)}: use 1, 2 or 3`);
    this.forced = (o.strings as number | undefined) ?? 0;
    this.board = pickWord('piano', 'board', o.board, ['grand', 'upright', 'pickups'] as const, 'grand');
    const b = PIANO_BOARDS[this.board];
    for (const [f, q, g] of b.res) {
      this.eqL.push(new Biquad().peaking(f, q, g, ctx.sr));
      this.eqR.push(new Biquad().peaking(f, q, g, ctx.sr));
    }
    this.tail = b.tail > 0 ? new Body(ctx.sr, { res: [], tail: b.tail, tailTime: b.tailTime }) : null;
    this.wash = new Wash(ctx.sr);
    for (let i = 0; i < VOICES; i++) this.voices.push(new Voice(ctx.sr));
    this.knockMul = Math.exp(-1 / (0.012 * ctx.sr));
  }

  /** The strings of a key, the strings' ring times and the output gain that balances the register. */
  private tuneKey(v: Voice, note: number): void {
    const p = this.params;
    const f = mtof(note);
    const n = this.forced || (note < 48 ? 2 : 3);
    const d = p.detune * (0.7 + 0.6 * keyHash(this.seed, note, 1));
    const c = this.cents;
    // three strings: the one the hammer meets hardest near the middle, the other two either side; two: which is the sharp one varies
    if (n === 3) {
      c[0] = (keyHash(this.seed, note, 2) - 0.5) * 0.3 * d;
      c[1] = d / 2;
      c[2] = -d / 2;
    } else if (n === 2) {
      const sign = keyHash(this.seed, note, 2) < 0.5 ? 1 : -1;
      c[0] = (sign * d) / 2;
      c[1] = (-sign * d) / 2;
    } else c[0] = 0;
    // the strings' mean is the note
    let mean = 0;
    for (let k = 0; k < n; k++) mean += c[k] / n;
    for (let k = 0; k < n; k++) c[k] -= mean;
    // the hammer never strikes the strings of a key quite alike
    const sh = this.share;
    sh[0] = 1;
    sh[1] = 0.75 + 0.25 * keyHash(this.seed, note, 3);
    sh[2] = sh[1];
    const slow = ringTime(p.decay, f);
    const S = 0.5 - 0.42 * p.brightness;
    v.course.tune(f, n, c, pianoB(note) * 2 * p.stiffness, slow, slow * promptRatio(f), S, sh);
    v.course.gain = registerGain(note);
    v.key = note;
    const a = ((panOf(note, p.width) + 1) * Math.PI) / 4;
    v.gl = Math.cos(a);
    v.gr = Math.sin(a);
  }

  /** A voice for a key: the one already sounding it, else a silent one; past POLY sounding keys the quietest fades out. */
  private voiceFor(note: number): Voice {
    let free: Voice | null = null;
    let sounding = 0;
    for (const v of this.voices) {
      if (v.course.active) {
        if (v.key === note) return v;
        if (!v.stolen) sounding++;
      } else if (!free) free = v;
    }
    if (sounding >= POLY) {
      const q = this.quietest(true);
      if (q) {
        q.stolen = true;
        q.course.damp(0.03);
      }
    }
    if (free) return free;
    // every voice busy: the quietest is cut (it was fading already)
    const q = this.quietest(false) ?? this.voices[0];
    q.course.reset();
    return q;
  }

  /** The quietest sounding voice (keys held down count four times their level); `fresh`: only voices not already fading. */
  private quietest(fresh: boolean): Voice | null {
    let best: Voice | null = null;
    let bs = Infinity;
    for (const v of this.voices) {
      if (!v.course.active || (fresh && v.stolen)) continue;
      const s = v.course.level * (v.down > 0 ? 4 : 1) - v.course.age * 1e-12;
      if (s < bs) {
        bs = s;
        best = v;
      }
    }
    return best;
  }

  noteOn(note: number, vel: number, dur: number, flags: number): void {
    const p = this.params;
    const v = this.voiceFor(note);
    if (!v.course.active || v.key !== note) {
      this.tuneKey(v, note);
      v.down = 0;
      v.ignoreOffs = 0;
    }
    v.stolen = false;
    v.down++;
    v.ring = (flags & FLAG.RING) !== 0;
    const accent = (flags & FLAG.ACCENT) !== 0;
    const ghost = (flags & FLAG.GHOST) !== 0;
    const vv = Math.max(0.02, 1 - p.velocity + p.velocity * Math.min(1, Math.max(0, vel)));
    const h = Math.min(1, Math.max(0, p.hardness + (accent ? 0.15 : 0) - (ghost ? 0.1 : 0)));
    const f = v.course.freq;
    // the contact: 0.9 ms (hard felt) to 4.4 ms (soft) at C4 at a middle velocity, shorter up the keyboard and the harder the key is struck,
    // and in the treble no longer than about a period (a harmonic sum: it still shortens with the velocity there); the felt stiffens as it
    // is pressed, so a hard strike is also a more peaked pulse (never shorter than 0.4 ms, nor more peaked than 4: a real hammer at
    // fortissimo in the treble is in contact for half a millisecond or more, and shorter pulses measured as clicks in the Sound Check)
    const c0 = (0.0009 + 0.0035 * Math.pow(1 - h, 1.5)) * Math.pow(C4 / f, 0.7) * (1.9 - 1.4 * vv);
    const contact = Math.max(0.0004, Math.min(0.01, 1 / (1 / c0 + 0.8 * f)));
    v.course.strike({ contact, peak: Math.min(4, 1 + (1 + 5 * h) * vv * vv * vv), position: p.position, amp: Math.pow(vv, 1.5) });
    if (p.knock > 0) {
      this.knockAmp += 0.35 * p.knock * Math.pow(vv, 1.5);
      this.knockK = 1 - Math.exp((-2 * Math.PI * (300 + 2500 * h * vv)) / this.sr);
    }
    // {stac}: the key comes up after at most 0.12 s (a shorter note ends by itself)
    const stac = Math.round(0.12 * this.sr);
    v.stacLeft = flags & FLAG.STACCATO && dur > stac ? stac : 0;
  }

  noteOff(note: number): void {
    for (const v of this.voices) {
      if (v.key !== note || !v.course.active) continue;
      if (v.ignoreOffs > 0) {
        v.ignoreOffs--;
        return;
      }
      this.release(v);
      return;
    }
  }

  /** A key comes up: its damper falls, unless the key is held by another note, rings, has no damper, or the pedal is down. */
  private release(v: Voice): void {
    v.down = Math.max(0, v.down - 1);
    if (v.down > 0 || v.ring || v.stolen || v.key >= NO_DAMPER || this.pedalDown) return;
    v.course.damp(this.params.damp);
  }

  hit(_part: string, vel: number, dur: number, flags: number): void {
    this.noteOn(60, vel, dur, flags);
  }

  process(l: Float64Array, r: Float64Array, n: number): void {
    const p = this.params;
    // the pedal: down lifts every damper, up lets them fall on the keys that are up
    const down = p.pedal >= 0.5;
    if (down !== this.pedalDown) {
      this.pedalDown = down;
      for (const v of this.voices) {
        if (!v.course.active || v.down > 0 || v.ring || v.stolen || v.key >= NO_DAMPER) continue;
        if (down) v.course.undamp();
        else v.course.damp(p.damp);
      }
    }
    for (const v of this.voices) {
      if (v.stacLeft > 0) {
        v.stacLeft -= n;
        if (v.stacLeft <= 0) {
          v.stacLeft = 0;
          v.ignoreOffs++;
          this.release(v);
        }
      }
    }
    const br = this.bridge;
    const L = this.outL;
    const R = this.outR;
    br.fill(0, 0, n);
    L.fill(0, 0, n);
    R.fill(0, 0, n);
    let any = false;
    for (const v of this.voices) {
      if (!v.course.active) continue;
      any = true;
      const vb = v.buf;
      vb.fill(0, 0, n);
      v.course.process(vb, 0, n);
      const gl = v.gl;
      const gr = v.gr;
      for (let i = 0; i < n; i++) {
        const x = vb[i];
        br[i] += x;
        L[i] += x * gl;
        R[i] += x * gr;
      }
    }
    // the knock: a short burst of low-passed noise, in the centre and into the bridge
    if (this.knockAmp > 1e-6) {
      let amp = this.knockAmp;
      const mul = this.knockMul;
      const k = this.knockK;
      let lp = this.knockLp;
      let lp2 = this.knockLp2;
      const norm = 1 / (0.58 * Math.sqrt(k / 2) * 0.75);
      for (let i = 0; i < n; i++) {
        lp += k * (this.noise.next() - lp);
        lp2 += k * (lp - lp2);
        const t = lp2 * amp * norm;
        amp *= mul;
        br[i] += t;
        L[i] += t * 0.7;
        R[i] += t * 0.7;
      }
      this.knockAmp = amp > 1e-6 ? amp : 0;
      this.knockLp = this.knockAmp > 0 ? lp : 0;
      this.knockLp2 = this.knockAmp > 0 ? lp2 : 0;
    }
    // the undamped strings, while the pedal is down (and while they die away after it comes up)
    if ((this.pedalDown && p.resonance > 0 && any) || this.wash.level > 1e-7) {
      this.wash.setDecay(p.decay);
      this.wash.setWidth(p.width);
      this.wash.process(br, L, R, n, this.pedalDown ? 0.0025 * p.resonance : 0, this.pedalDown);
    }
    // the soundboard's resonances (or the pickups' colour), on each side
    if (p.body > 0) {
      const amt = p.body;
      const w = this.wet;
      for (let side = 0; side < 2; side++) {
        const X = side === 0 ? L : R;
        for (let i = 0; i < n; i++) w[i] = X[i];
        for (const f of side === 0 ? this.eqL : this.eqR) f.block(w, n);
        for (let i = 0; i < n; i++) X[i] += amt * (w[i] - X[i]);
      }
    }
    // and its short diffuse tail
    if (this.tail && (p.body > 0 || this.tail.level > 1e-7)) this.tail.process(br, L, R, n, p.body);
    const g = dbToLin(p.level + CAL);
    for (let i = 0; i < n; i++) {
      l[i] += L[i] * g;
      r[i] += R[i] * g;
    }
  }

  active(): boolean {
    for (const v of this.voices) if (v.course.active) return true;
    return this.knockAmp > 0 || this.wash.level > 1e-7 || (this.tail !== null && this.tail.level > 1e-7);
  }
}

export const PIANO_PRESETS: Record<string, PresetDef> = {
  grand: {
    doc: 'A concert grand, A0 to C8: full, long and clear. Hooks and melodies above C4, chords, a left hand of octaves and fifths; the pedal changed at each chord.',
    opts: { level: -0.5, board: 'grand', decay: 9, hardness: 0.5, brightness: 0.6, stiffness: 0.5, detune: 1.2, knock: 0.2, body: 0.7, width: 0.6, resonance: 0.5 },
  },
  upright: {
    doc: 'An upright, C2 to C7: shorter strings, softer hammers, a boxy body, a touch out of tune: a room, not a hall. Ballads, chords in the middle of the keyboard.',
    opts: { level: 2, board: 'upright', decay: 6.5, hardness: 0.4, brightness: 0.5, stiffness: 0.8, detune: 3, knock: 0.3, body: 0.8, width: 0.4, resonance: 0.4 },
  },
  felt: {
    doc: 'A felt piano, C2 to C7: a strip of felt between hammers and strings, very soft and close, almost no attack, a quiet knock in every note. Intros, slow melodies, the place after the race.',
    opts: { level: 7, board: 'upright', decay: 7, hardness: 0, velocity: 0.75, brightness: 0.35, stiffness: 0.6, detune: 1.5, knock: 0.6, body: 0.6, width: 0.3, resonance: 0.6, damp: 0.25 },
  },
  'honky-tonk': {
    doc: 'A saloon piano, C2 to C7: three strings a key well apart (8 to 14 cents), hard hammers, a short ring. Fast, bright and funny: stride left hands, repeated chords.',
    opts: { level: 3.5, strings: 3, board: 'upright', decay: 5, hardness: 0.75, velocity: 1, brightness: 0.7, stiffness: 0.8, detune: 11, knock: 0.3, body: 0.5, width: 0.4, resonance: 0.3 },
  },
  'electric-grand': {
    doc: 'An electric grand, C2 to C7: the strings heard through pickups, no soundboard: bright, even and long; it cuts through synths. An 80s ballad (a chorus insert is the composer\'s choice).',
    opts: { level: -0.5, board: 'pickups', decay: 12, hardness: 0.7, brightness: 0.65, stiffness: 0.7, detune: 2, knock: 0.1, body: 1, width: 0.5, resonance: 0.2 },
  },
};
