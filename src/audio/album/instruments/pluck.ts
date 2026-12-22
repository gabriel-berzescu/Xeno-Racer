/**
 * The plucked and hammered strings: sitar, koto, shamisen, oud, bouzouki, mandolin, banjo, harp, nylon and steel-string acoustic guitars,
 * a pizzicato string section, santoor and cimbalom. Every string that is plucked or struck and is not the electric guitar.
 *
 * Model: each note is a course of one to three strings (dsp/pluck-string.ts: the engine's waveguide string with a hammer excitation, a glide
 * along the string and a nonlinear bridge for the sitar's buzz), plucked (triangle excitation: hardness, position, velocity) or struck by a
 * hammer (a short pulse: contact time, strike position). Higher notes die sooner (the ring time goes as the square root of the pitch ratio).
 * The strings of a chord are strummed; each note can have its own place in the stereo field (`spread`, the harp). The strings drive a
 * bridge that feeds a set of unplayed sympathetic strings (tuned to the song's scale, wide in the stereo field) and a body: a few
 * resonances (peaking filters at the body's air and plate modes) plus a short diffuse tail (a four-line feedback delay network). A thump
 * (the plectrum or the hand on the skin or the table) goes into the body at every pluck.
 *
 * Articulations: `{pm}` damped with the palm, `{ring}` rings on after the note ends, `?` ghost, `!` a hard pluck, `{up}` an up-strum,
 * `~` a slide: in mono mode a glide along the string without a new pluck (it ties to the note before it), in poly mode a scoop up from a
 * semitone below.
 */
import { Noise, Rng, dbToLin, mtof } from '../dsp/core';
import { Biquad } from '../dsp/filters';
import { PluckParams } from '../dsp/string';
import { PluckString } from '../dsp/pluck-string';
import { BLOCK, Ctx, FLAG, Instrument, ParamBase, ParamSpecs, PresetDef, pickWord, resolveOpts } from '../instrument';
import { Key, toMidi } from '../theory';

export const PLUCK_SPECS = {
  level: { default: 0, min: -30, max: 12, unit: 'dB', doc: 'Trim in dB on top of the preset\'s calibrated loudness (0 = as calibrated; the fader is the channel\'s `gain` in the mix).' },
  decay: { default: 2.5, min: 0.1, max: 20, unit: 's', doc: 'Ring time at middle C (C4): seconds for a held note to fall 60 dB. Higher notes die sooner (an octave up rings 0.71 times as long), lower ones longer.' },
  brightness: { default: 0.5, min: 0, max: 1, doc: 'How well the string keeps its high harmonics as it rings (the loop\'s damping of the highs): 0 dull gut, 1 bright steel.' },
  hardness: { default: 0.5, min: 0, max: 1, doc: 'How hard the pluck is, at full velocity: a soft fingertip (0.2-0.4), a harpist\'s or a guitarist\'s finger (0.4-0.75), a nail or a plectrum (0.75-1); for a hammer, felt (low) to bare wood (high). With the velocity it sets how far up the harmonics the pluck reaches, and how sharp its start is.' },
  position: { default: 0.2, min: 0.05, max: 0.5, doc: 'Where the string is plucked or struck, as a fraction of its length from the bridge: near the bridge (0.05-0.12) thin and bright, 0.5 round and hollow.' },
  thump: { default: 0, min: 0, max: 1, doc: 'The sound of the plectrum or the hand on the instrument\'s skin or table at every pluck (through the body).' },
  buzz: { default: 0, min: 0, max: 1, doc: 'The flat bridge of a sitar (jawari): a sustained bright buzz with a formant that sweeps down as the note dies. 0.3-0.5 for a shamisen\'s sawari, 0.8-1 for a sitar.' },
  sympathetic: { default: 0, min: 0, max: 1, doc: 'How strongly the played strings set the unplayed sympathetic strings ringing (tuned by the option `tuning`; wide in the stereo field).' },
  sympDecay: { default: 3, min: 0.3, max: 12, unit: 's', doc: 'Ring time of the sympathetic strings.' },
  bodyLevel: { default: 0.6, min: 0, max: 1, doc: 'How much of the body (its resonances and its short tail) is heard: 0 the bare strings.' },
  courseDetune: { default: 4, min: 0, max: 30, unit: 'cents', doc: 'Distance in cents between the strings of a double or triple course, centred on the note (the shimmer of an oud or a mandolin).' },
  courseTime: { default: 0, min: 0, max: 40, unit: 'ms', doc: 'Time between the strings of a course (the players of a pizzicato section; 0 = together).' },
  strum: { default: 10, min: 0, max: 80, unit: 'ms', doc: 'Time between the notes of a chord, low to high (high to low with `{up}`).' },
  glide: { default: 0.12, min: 0.01, max: 2, unit: 's', doc: 'Time of a `~` slide: in mono mode the glide along the string, in poly mode the scoop from a semitone below.' },
  bend: { default: 0, min: -12, max: 12, unit: 'semitones', doc: 'Bend of every sounding string (the koto\'s pressed string): automate it, `koto.auto(\'bend\', ...)`.' },
  vibDepth: { default: 0, min: 0, max: 100, unit: 'cents', doc: 'Finger vibrato on held notes: how far the pitch swings up and back (0 = none).' },
  vibRate: { default: 5, min: 1, max: 10, unit: 'Hz', doc: 'Speed of the vibrato.' },
  vibDelay: { default: 0.25, min: 0, max: 2, unit: 's', doc: 'How long a note sounds before the vibrato starts (then it fades in over 0.25 s).' },
  releaseDamp: { default: 0.08, min: 0.01, max: 1, unit: 's', doc: 'How quickly a string is silenced at the end of its note (unless `ring` or `{ring}`).' },
  muteDecay: { default: 0.12, min: 0.03, max: 0.6, unit: 's', doc: 'Ring time of a note damped with the palm (`{pm}`).' },
  velocity: { default: 0.7, min: 0, max: 1, doc: 'How much velocity changes the pluck: louder and brighter.' },
  spread: { default: 0, min: 0, max: 1, doc: 'Each note at its own place in the stereo field, low notes left and high notes right (the harp): 0 = all in the centre.' },
  pickVar: { default: 0.08, min: 0, max: 0.4, doc: 'Random variation of the pluck position and hardness from note to note (a hand never plucks twice the same).' },
} satisfies ParamSpecs;

export type PluckCourse = 'single' | 'double' | 'octave' | 'triple';
export type PluckBody = 'none' | 'gourd' | 'box' | 'skin' | 'bowl' | 'guitar' | 'harp';

export interface PluckOpts {
  preset?: string;
  name?: string;
  /** Strings per note: 'single', 'double' (two in unison, `courseDetune` apart), 'octave' (a pair an octave apart), 'triple' (three in unison). */
  course?: PluckCourse;
  /** 'pluck' (default) or 'hammer' (the dulcimers). */
  strike?: 'pluck' | 'hammer';
  /** The body: 'none', 'gourd', 'box', 'skin', 'bowl', 'guitar', 'harp'. */
  body?: PluckBody;
  /** 'poly' (chords, default) or 'mono' (one string re-fretted: a `~` glides along it without a new pluck). */
  mode?: 'poly' | 'mono';
  /** true: the end of a note does not damp the string (a harp rings on); `{ring}` does it for one note. */
  ring?: boolean;
  /** The sympathetic strings' notes (MIDI numbers or names, 1 to 16 of them). Default: 8 notes of the song's scale over two octaves from C3. */
  tuning?: (number | string)[];
  /** Courses that can sound at once (poly mode; default 12, the harp 16). */
  voices?: number;
  [param: string]: unknown;
}

const STRUCT = ['course', 'strike', 'body', 'mode', 'ring', 'tuning', 'voices'] as const;

/** Internal output gain (dB) that puts the default patch near the plucks' convention before the presets' own trims. */
const CAL = -20;
/** Middle C: the `decay` parameter is the ring time here. */
const C4 = 261.6255653005986;

// ── the body ─────────────────────────────────────────────────────────────────────────────────────────────

/** A body: its resonances as [Hz, Q, dB] and its diffuse tail (send level and ring time in s). The guide lists the frequencies. */
export const PLUCK_BODIES: Record<PluckBody, { res: [number, number, number][]; tail: number; tailTime: number; doc: string }> = {
  none: { res: [], tail: 0, tailTime: 0.1, doc: 'no body: the bare strings' },
  gourd: { res: [[140, 4, 8], [330, 5, 6], [760, 4, 4], [1900, 3, 3]], tail: 0.35, tailTime: 0.22, doc: 'the sitar\'s gourd (tumba)' },
  box: { res: [[125, 5, 7], [270, 6, 6], [520, 5, 5], [980, 4, 3]], tail: 0.3, tailTime: 0.18, doc: 'a long hollow table (koto)' },
  skin: { res: [[300, 3, 10], [700, 4, 5], [1500, 3, 4], [3200, 2, 3]], tail: 0.15, tailTime: 0.07, doc: 'a membrane (banjo, shamisen): a strong low-mid resonance, a quick dry twang' },
  bowl: { res: [[115, 6, 7], [260, 6, 6], [480, 5, 4], [1150, 4, 3]], tail: 0.28, tailTime: 0.14, doc: 'a round-backed bowl (oud, bouzouki, mandolin)' },
  guitar: { res: [[100, 8, 9], [200, 8, 7], [400, 5, 3], [2400, 2, 2]], tail: 0.3, tailTime: 0.16, doc: 'a guitar: the air resonance near 100 Hz and the top plate near 200' },
  harp: { res: [[170, 4, 5], [480, 5, 4], [1200, 4, 3.5]], tail: 0.4, tailTime: 0.3, doc: 'a harp\'s soundboard, open' },
};

/** Body: series peaking filters (its resonances) on the bridge signal, and a short diffuse tail (four delay lines, Hadamard feedback). */
class Body {
  private readonly eq: Biquad[] = [];
  private readonly lines: Float64Array[] = [];
  private readonly len: number[] = [];
  private readonly g: number[] = [];
  private readonly pos = [0, 0, 0, 0];
  private readonly lp = [0, 0, 0, 0];
  private readonly tailSend: number;
  private readonly wet = new Float64Array(BLOCK);
  level = 0;
  constructor(sr: number, kind: PluckBody) {
    const b = PLUCK_BODIES[kind];
    for (const [f, q, gdb] of b.res) this.eq.push(new Biquad().peaking(f, q, gdb, sr));
    this.tailSend = b.tail;
    const ms = [5.3, 7.9, 10.7, 13.9];
    for (let i = 0; i < 4; i++) {
      const L = Math.max(8, Math.round((ms[i] / 1000) * sr));
      this.lines.push(new Float64Array(L));
      this.len.push(L);
      this.g.push(Math.pow(10, (-3 * L) / (sr * b.tailTime)));
    }
  }
  /** Adds the body's part (its resonances minus the dry bridge signal, plus the tail) of `x` into l and r, scaled by `amount`. */
  process(x: Float64Array, l: Float64Array, r: Float64Array, n: number, amount: number): void {
    const w = this.wet;
    for (let i = 0; i < n; i++) w[i] = x[i];
    for (const f of this.eq) f.block(w, n);
    const send = this.tailSend;
    let peak = 0;
    const [L0, L1, L2, L3] = this.lines;
    const [n0, n1, n2, n3] = this.len;
    const [g0, g1, g2, g3] = this.g;
    let [p0, p1, p2, p3] = this.pos;
    let [s0, s1, s2, s3] = this.lp;
    for (let i = 0; i < n; i++) {
      const y = w[i];
      // tail: the four line outputs, low-passed (a wooden body swallows the highs), mixed by a Hadamard matrix and fed back
      s0 += 0.35 * (L0[p0] - s0);
      s1 += 0.35 * (L1[p1] - s1);
      s2 += 0.35 * (L2[p2] - s2);
      s3 += 0.35 * (L3[p3] - s3);
      const a = s0 + s1;
      const b = s0 - s1;
      const c = s2 + s3;
      const d = s2 - s3;
      const inp = y * send;
      L0[p0] = g0 * 0.5 * (a + c) + inp;
      L1[p1] = g1 * 0.5 * (b + d) + inp;
      L2[p2] = g2 * 0.5 * (a - c) - inp;
      L3[p3] = g3 * 0.5 * (b - d) - inp;
      if (++p0 >= n0) p0 = 0;
      if (++p1 >= n1) p1 = 0;
      if (++p2 >= n2) p2 = 0;
      if (++p3 >= n3) p3 = 0;
      const res = (y - x[i]) * amount;
      // each side hears all four lines, with different signs: as loud as each other on average, and not alike
      const tl = 0.5 * (s0 + s1 + s2 - s3) * amount;
      const tr = 0.5 * (s0 - s1 + s2 + s3) * amount;
      l[i] += res + tl;
      r[i] += res + tr;
      const m = Math.abs(res) + Math.abs(tl) + Math.abs(tr);
      if (m > peak) peak = m;
    }
    this.pos[0] = p0;
    this.pos[1] = p1;
    this.pos[2] = p2;
    this.pos[3] = p3;
    this.lp[0] = s0 + 1e-24;
    this.lp[1] = s1 + 1e-24;
    this.lp[2] = s2 + 1e-24;
    this.lp[3] = s3 + 1e-24;
    this.level = Math.max(peak, this.level * 0.7);
  }
  /** The body's frequency response at f (Hz) with `amount` 1 (resonances only, no tail): for the measurements. */
  magnitude(f: number, sr: number): number {
    let m = 1;
    for (const q of this.eq) m *= q.magnitude(f, sr);
    return m;
  }
}

// ── the sympathetic strings ────────────────────────────────────────────────────────────────────────────────

/** Unplayed strings driven by the bridge: each a delay-line loop with one-zero damping and an all-pass for the tuning. */
class Sympathetic {
  private readonly bufs: Float64Array[] = [];
  private readonly mask: number;
  private wp = 0;
  private readonly N: Int32Array;
  private readonly apC: Float64Array;
  private readonly apX: Float64Array;
  private readonly apY: Float64Array;
  private readonly lpPrev: Float64Array;
  private readonly rho: Float64Array;
  /** The strings ring in two groups, alternately: one to the left, one to the right. */
  private readonly sideA = new Float64Array(BLOCK);
  private readonly sideB = new Float64Array(BLOCK);
  private readonly sr: number;
  private count = 0;
  private decay = 3;
  notes: number[] = [];
  level = 0;
  private static readonly S = 0.3;
  constructor(sr: number) {
    this.sr = sr;
    let n = 64;
    while (n < Math.ceil(sr / 40) + 8) n <<= 1;
    this.mask = n - 1;
    for (let i = 0; i < 16; i++) this.bufs.push(new Float64Array(n));
    this.N = new Int32Array(16);
    this.apC = new Float64Array(16);
    this.apX = new Float64Array(16);
    this.apY = new Float64Array(16);
    this.lpPrev = new Float64Array(16);
    this.rho = new Float64Array(16);
  }
  /** Tunes the strings (MIDI notes): they ring alternately to the left and to the right (process). */
  tune(notes: number[], decay: number): void {
    this.notes = notes.slice(0, 16);
    this.count = this.notes.length;
    this.decay = decay;
    for (let k = 0; k < this.count; k++) {
      const f = mtof(this.notes[k]);
      const T = this.sr / f - Sympathetic.S;
      const N = Math.max(2, Math.floor(T - 0.5));
      const d = T - N;
      this.N[k] = N;
      this.apC[k] = (1 - d) / (1 + d);
      this.rho[k] = Math.pow(10, -3 / (decay * f));
    }
  }
  setDecay(decay: number): void {
    if (decay === this.decay) return;
    this.decay = decay;
    for (let k = 0; k < this.count; k++) this.rho[k] = Math.pow(10, -3 / (decay * mtof(this.notes[k])));
  }
  /** Adds the strings' sound into l and r; `x` is the bridge (the played strings), `couple` how much of it reaches them. */
  process(x: Float64Array, l: Float64Array, r: Float64Array, n: number, couple: number, gain: number): void {
    const S = Sympathetic.S;
    const mask = this.mask;
    const A = this.sideA;
    const B = this.sideB;
    A.fill(0, 0, n);
    B.fill(0, 0, n);
    for (let k = 0; k < this.count; k++) {
      const acc = k % 2 === 0 ? A : B;
      const buf = this.bufs[k];
      const N = this.N[k];
      const c = this.apC[k];
      const rho = this.rho[k];
      let apX = this.apX[k];
      let apY = this.apY[k];
      let lpPrev = this.lpPrev[k];
      let wp = this.wp;
      for (let i = 0; i < n; i++) {
        const y = buf[(wp - N) & mask];
        const v = rho * ((1 - S) * y + S * lpPrev);
        lpPrev = y;
        const a = c * v + apX - c * apY;
        apX = v;
        apY = a;
        const s = a + couple * x[i];
        buf[wp & mask] = s + 1e-24;
        wp = (wp + 1) & mask;
        acc[i] += s;
      }
      this.apX[k] = apX;
      this.apY[k] = apY;
      this.lpPrev[k] = lpPrev;
    }
    this.wp = (this.wp + n) & mask;
    // the two groups: one at 0.8 to the left, the other at 0.8 to the right (equal power)
    const near = 0.988 * gain;
    const far = 0.156 * gain;
    let peak = 0;
    for (let i = 0; i < n; i++) {
      const a = A[i];
      const b = B[i];
      l[i] += a * near + b * far;
      r[i] += b * near + a * far;
      const m = (a < 0 ? -a : a) + (b < 0 ? -b : b);
      if (m > peak) peak = m;
    }
    this.level = Math.max(peak * gain, this.level * 0.7);
  }
}

// ── voices ───────────────────────────────────────────────────────────────────────────────────────────────

class Voice {
  readonly strings: PluckString[] = [];
  /** Strings of this course that are in use. */
  n = 1;
  note = -1;
  flags = 0;
  /** Bumped at every start, so that a course string waiting to start (courseTime) can tell whether its voice was taken. */
  gen = 0;
  gl = Math.SQRT1_2;
  gr = Math.SQRT1_2;
  readonly buf = new Float64Array(BLOCK);
  /** Thump: samples left, amplitude, envelope decay per sample, low-pass coefficient and state. */
  thumpLeft = 0;
  /** Sample of the current segment at which the thump starts. */
  thumpAt = 0;
  thumpAmp = 0;
  thumpMul = 1;
  thumpK = 0.2;
  thumpLp = 0;
  thumpLp2 = 0;
  constructor(sr: number, seed: number) {
    for (let k = 0; k < 3; k++) this.strings.push(new PluckString(sr, 30, seed + k * 7919));
  }
  active(): boolean {
    if (this.thumpLeft > 0) return true;
    for (let k = 0; k < this.n; k++) if (this.strings[k].active) return true;
    return false;
  }
  level(): number {
    let m = 0;
    for (let k = 0; k < this.n; k++) if (this.strings[k].active) m = Math.max(m, this.strings[k].level);
    return m;
  }
  age(): number {
    return this.strings[0].age;
  }
  damp(time: number): void {
    for (let k = 0; k < this.n; k++) this.strings[k].damp(time);
  }
}

interface Pending {
  used: boolean;
  delay: number;
  note: number;
  vel: number;
  flags: number;
  released: boolean;
  /** -1: a new course; else the voice whose course string `str` starts now (courseTime). */
  voice: number;
  gen: number;
  str: number;
}

/** Bit set on a buffered chord note whose end came in the same instant as its start (guitar.ts uses the same). */
const ENDED = 1 << 20;

export class Pluck extends ParamBase<typeof PLUCK_SPECS> implements Instrument {
  readonly stereo = true;
  readonly slides: 'tie' | 'scoop';
  readonly monophonic: boolean;
  readonly pitches: readonly number[];
  private readonly sr: number;
  private readonly rng: Rng;
  private readonly noise: Noise;
  private readonly voices: Voice[] = [];
  private readonly pending: Pending[] = [];
  private readonly chordBuf: { note: number; vel: number; flags: number }[] = [];
  private chordLen = 0;
  private readonly order: number[] = [];
  private readonly bridge = new Float64Array(BLOCK);
  private readonly body: Body;
  private readonly symp: Sympathetic;
  private readonly course: PluckCourse;
  private readonly hammer: boolean;
  private readonly bodyKind: PluckBody;
  private readonly mode: 'poly' | 'mono';
  private readonly ring: boolean;
  private readonly tuningOpt: number[] | null;
  private readonly keyOf: () => Key | null;
  private monoCur = 0;
  /** Counts the segments: a string started inside one is marked with it and not rendered twice. */
  private tick = 0;
  private readonly outL = new Float64Array(BLOCK);
  private readonly outR = new Float64Array(BLOCK);
  private lastBuzz: number;

  /** `keyOf` gives the song's key (the default tuning of the sympathetic strings follows it). */
  constructor(ctx: Ctx, input?: PluckOpts | string, keyOf: () => Key | null = () => null) {
    const o = resolveOpts('pluck', PLUCK_PRESETS, input ?? 'harp', PLUCK_SPECS, STRUCT);
    super('Pluck', PLUCK_SPECS, o);
    this.sr = ctx.sr;
    this.rng = new Rng(ctx.seed);
    this.noise = new Noise(ctx.seed ^ 0x5bd1e995);
    this.course = pickWord('pluck', 'course', o.course, ['single', 'double', 'octave', 'triple'] as const, 'single');
    this.hammer = pickWord('pluck', 'strike', o.strike, ['pluck', 'hammer'] as const, 'pluck') === 'hammer';
    this.bodyKind = pickWord('pluck', 'body', o.body, ['none', 'gourd', 'box', 'skin', 'bowl', 'guitar', 'harp'] as const, 'none');
    this.mode = pickWord('pluck', 'mode', o.mode, ['poly', 'mono'] as const, 'poly');
    if (o.ring !== undefined && typeof o.ring !== 'boolean') throw new Error(`pluck: option "ring" is ${String(o.ring)}: use true or false`);
    this.ring = o.ring === true;
    if (o.tuning !== undefined) {
      if (!Array.isArray(o.tuning) || o.tuning.length < 1 || o.tuning.length > 16) throw new Error('pluck: option "tuning" must be a list of 1 to 16 notes, e.g. [\'C3\', \'D3\', \'E3\']');
      this.tuningOpt = (o.tuning as (number | string)[]).map((t) => {
        const m = toMidi(t);
        if (!Number.isFinite(m) || m < 24 || m > 96) throw new Error(`pluck: tuning note ${String(t)} is outside C1 .. C7`);
        return m;
      });
    } else this.tuningOpt = null;
    if (o.voices !== undefined && (typeof o.voices !== 'number' || !Number.isFinite(o.voices))) throw new Error('pluck: option "voices" must be a number (2 to 24)');
    const nv = this.mode === 'mono' ? 2 : Math.max(2, Math.min(24, Math.round((o.voices as number | undefined) ?? 12)));
    for (let i = 0; i < nv; i++) this.voices.push(new Voice(ctx.sr, ctx.seed + 1 + i * 104729));
    for (let i = 0; i < 96; i++) this.pending.push({ used: false, delay: 0, note: 0, vel: 0, flags: 0, released: false, voice: -1, gen: 0, str: 0 });
    for (let i = 0; i < 32; i++) this.chordBuf.push({ note: 0, vel: 0, flags: 0 });
    this.body = new Body(ctx.sr, this.bodyKind);
    this.symp = new Sympathetic(ctx.sr);
    this.keyOf = keyOf;
    this.symp.tune(this.sympNotes(), this.params.sympDecay);
    this.slides = this.mode === 'mono' ? 'tie' : 'scoop';
    this.monophonic = this.mode === 'mono';
    this.pitches = this.course === 'octave' ? [0, 12] : [0];
    this.lastBuzz = this.params.buzz;
  }

  /** The sympathetic strings' notes: the option `tuning`, else 8 notes of the song's scale (C major without a key) from C3 to C5. */
  sympNotes(): number[] {
    if (this.tuningOpt) return this.tuningOpt;
    const key = this.keyOf() ?? new Key('C', 'major');
    const scale: number[] = [];
    for (let m = 48; m <= 72; m++) if (key.has(m)) scale.push(m);
    const out: number[] = [];
    const count = 8;
    for (let i = 0; i < count; i++) out.push(scale[Math.round((i * (scale.length - 1)) / (count - 1))]);
    return out;
  }

  /** The song calls this before it renders: the key is known by then, whenever the composer set it. */
  prepare(): void {
    this.symp.tune(this.sympNotes(), this.params.sympDecay);
  }

  /** The tuning of the sympathetic strings (MIDI notes), for the guide and the tests. */
  get sympatheticTuning(): readonly number[] {
    return this.symp.notes;
  }

  /** The body's frequency response at f (resonances only), for the measurements. */
  bodyMagnitude(f: number): number {
    return this.body.magnitude(f, this.sr);
  }

  noteOn(note: number, vel: number, _dur: number, flags: number): void {
    if (this.mode === 'mono') {
      this.addPending(0, note, vel, flags, false, -1, 0, 0);
      return;
    }
    if (this.chordLen < this.chordBuf.length) {
      const c = this.chordBuf[this.chordLen++];
      c.note = note;
      c.vel = vel;
      c.flags = flags;
    }
  }

  noteOff(note: number): void {
    // the end of a note belongs to the oldest course of its pitch: a repeated note that started a few ms early (humanize) is younger than
    // 12 ms, or still waiting in the strum, and is left alone
    const minAge = Math.round(0.012 * this.sr);
    let mine = false;
    for (const v of this.voices) {
      if (v.note !== note || !v.active() || v.age() < minAge) continue;
      mine = true;
      if (!this.ring && !(v.flags & FLAG.RING)) v.damp(this.params.releaseDamp);
      v.note = -1 - note; // ended: a later note-off of this pitch is not for it (its strings ring on with {ring})
    }
    if (mine) return;
    let pend = false;
    for (const p of this.pending) {
      if (p.used && p.voice < 0 && p.note === note && !p.released) {
        p.released = true;
        pend = true;
      }
    }
    if (!pend) for (let i = this.chordLen - 1; i >= 0; i--) if (this.chordBuf[i].note === note) this.chordBuf[i].flags |= ENDED;
  }

  hit(_part: string, vel: number, dur: number, flags: number): void {
    this.noteOn(60, vel, dur, flags);
  }

  private addPending(delay: number, note: number, vel: number, flags: number, released: boolean, voice: number, gen: number, str: number): void {
    for (const p of this.pending) {
      if (p.used) continue;
      p.used = true;
      p.delay = delay;
      p.note = note;
      p.vel = vel;
      p.flags = flags;
      p.released = released;
      p.voice = voice;
      p.gen = gen;
      p.str = str;
      return;
    }
  }

  /** Turns the chord buffer into strum-timed pending notes: low to high, high to low with {up}. */
  private flushChord(): void {
    const n = this.chordLen;
    if (!n) return;
    const ord = this.order;
    ord.length = 0;
    for (let i = 0; i < n; i++) ord.push(i);
    const cb = this.chordBuf;
    ord.sort((a, b) => cb[a].note - cb[b].note);
    let up = false;
    for (let i = 0; i < n; i++) if (cb[i].flags & FLAG.UP) up = true;
    if (up) ord.reverse();
    const strumS = (this.params.strum / 1000) * this.sr;
    for (let i = 0; i < n; i++) {
      const c = cb[ord[i]];
      const jitter = n > 1 ? this.rng.bi() * 0.18 * strumS : 0;
      this.addPending(Math.max(0, Math.round(i * strumS + jitter)), c.note, c.vel, c.flags & ~ENDED, (c.flags & ENDED) !== 0, -1, 0, 0);
    }
    this.chordLen = 0;
  }

  /**
   * Cents of each string of the course from the note. A double course sits `courseDetune` / 2 either side of the note; a triple one has
   * its second string half the detune above and its third 0.35 of it below (an uneven spread, so that the three never cancel at once).
   */
  private courseCents(k: number): number {
    const d = this.params.courseDetune;
    switch (this.course) {
      case 'double':
        return k === 0 ? d / 2 : -d / 2;
      case 'octave':
        return k === 0 ? 0 : 1200 + d / 2;
      case 'triple':
        return k === 0 ? 0 : k === 1 ? d / 2 : -0.35 * d;
      default:
        return 0;
    }
  }

  /** Level of each string of the course: no two strings of a course sound exactly alike (the octave string is thinner). */
  private courseGain(k: number): number {
    if (k === 0) return 1;
    return this.course === 'octave' ? 0.6 : this.course === 'triple' ? 0.8 : 0.85;
  }

  private findVoice(note: number): number {
    // a note that is still sounding is the same string plucked again: it stops (quickly, without a click) and a fresh course takes over
    for (let i = 0; i < this.voices.length; i++) {
      const v = this.voices[i];
      if (v.active() && (v.note === note || v.note === -1 - note)) v.damp(0.025);
    }
    let k = -1;
    for (let i = 0; i < this.voices.length; i++) if (!this.voices[i].active()) return i;
    let best = Infinity;
    for (let i = 0; i < this.voices.length; i++) {
      const v = this.voices[i];
      const sc = v.level() * 100 - v.age() * 1e-6;
      if (sc < best) {
        best = sc;
        k = i;
      }
    }
    return k;
  }

  /** Plucks string `k` of voice `v` for note `note`. */
  private startString(v: Voice, k: number, note: number, vel: number, flags: number, scoop: boolean): void {
    const p = this.params;
    const ghost = (flags & FLAG.GHOST) !== 0;
    const mute = (flags & FLAG.MUTE) !== 0 || ghost;
    const accent = (flags & FLAG.ACCENT) !== 0;
    let ve = vel;
    if (accent) ve = Math.min(1, ve * 1.15);
    const vv = 1 - p.velocity + p.velocity * ve;
    const pv = p.pickVar;
    const cents = this.courseCents(k);
    const f = mtof(note + cents / 100);
    // the buzz takes its energy from the low harmonics and dies with the amplitude, so the note as heard falls faster than the string: the
    // string rings 30 % longer at buzz 1, which keeps the heard ring time near `decay` (it measured 20-23 % short without)
    const decay = Math.max(0.05, p.decay * Math.sqrt(C4 / f) * (1 + 0.3 * p.buzz));
    // hardness with the velocity in it: the hammer's contact time, and (below) how far up the pluck's shape is rounded off
    const hv = Math.min(1, Math.max(0, (p.hardness + (accent ? 0.15 : 0)) * (this.hammer ? vv * Math.sqrt(vv) : 0.25 + 0.75 * vv) * (1 + 0.5 * pv * this.rng.bi())));
    const pp: PluckParams = {
      decay,
      bright: Math.min(1, p.brightness * (0.75 + 0.25 * vv) * (1 + 0.2 * pv * this.rng.bi())),
      pickPos: Math.min(0.5, Math.max(0.05, p.position * (1 + pv * this.rng.bi()))),
      // a pluck's brightness is set by its rounding (PluckString.start); KsString's own smoothing, at a fixed frequency, is kept mild
      pickHard: this.hammer ? hv : 0.55 + 0.45 * hv,
      pickup: 0,
      mute,
      attackBend: 0,
      muteDecay: ghost ? Math.min(p.muteDecay, 0.06) : p.muteDecay,
      muteDark: 0.8,
      vibDepth: p.vibDepth / 100,
      vibRate: p.vibRate,
      vibDelay: p.vibDelay,
    };
    const s = v.strings[k];
    const amp = ghost ? vv * 0.45 : vv;
    s.gain = this.courseGain(k);
    // the pluck is rounded off above a number of harmonics set by the hardness (at full velocity) and by the velocity
    const h = Math.min(1, p.hardness + (accent ? 0.15 : 0));
    const round = (4 + 40 * h * h) * (0.06 + 0.94 * vv * vv * vv);
    // the plectrum or the finger lets go of the string in 0.2 ms (hard) to 3 ms (a soft fingertip); a hammer leaves at once
    const release = this.hammer ? 0 : 0.0002 + 0.0028 * (1 - hv) * (1 - hv);
    s.start(f, amp, pp, this.hammer, p.buzz, round, release, scoop ? -1 : 0, p.glide);
  }

  /** Starts a course (or one late string of a course) whose time has come at sample `at` of this segment. */
  private startPending(pd: Pending, at: number, n: number): void {
    const p = this.params;
    if (pd.voice >= 0) {
      const v = this.voices[pd.voice];
      if (v.gen !== pd.gen) return; // the voice was taken for another note in the meantime
      this.startString(v, pd.str, pd.note < 0 ? -1 - pd.note : pd.note, pd.vel, pd.flags, (pd.flags & FLAG.SLIDE) !== 0);
      if (v.note < 0 || pd.released) v.strings[pd.str].damp(p.releaseDamp);
      if (pd.flags & FLAG.GHOST) v.strings[pd.str].damp(0.05);
      if (at < n) v.strings[pd.str].process(v.buf, n, at, p.bend);
      v.strings[pd.str].mark = this.tick;
      return;
    }
    const slide = (pd.flags & FLAG.SLIDE) !== 0;
    if (this.mode === 'mono') {
      const cur = this.voices[this.monoCur];
      if (slide && cur.note >= 0 && cur.strings[0].active) {
        // a slide along the string: no new pluck, the course glides to the new note
        for (let k = 0; k < cur.n; k++) cur.strings[k].glideTo(mtof(pd.note + this.courseCents(k) / 100), p.glide);
        cur.note = pd.note;
        cur.flags = pd.flags;
        if (pd.released && !this.ring) cur.damp(p.releaseDamp);
        return;
      }
      if (cur.active()) cur.damp(0.03);
      this.monoCur ^= 1;
    }
    const vi = this.mode === 'mono' ? this.monoCur : this.findVoice(pd.note);
    const v = this.voices[vi];
    v.gen++;
    v.note = pd.note;
    v.flags = pd.flags;
    v.n = this.course === 'single' ? 1 : this.course === 'triple' ? 3 : 2;
    for (let k = 0; k < 3; k++) if (k >= v.n) v.strings[k].reset();
    // place in the stereo field: by pitch, C2 far left to C7 far right at spread 1
    const pan = p.spread * Math.max(-1, Math.min(1, (pd.note - 66) / 30));
    const a = ((pan + 1) * Math.PI) / 4;
    v.gl = Math.cos(a);
    v.gr = Math.sin(a);
    const poly = this.mode === 'poly';
    const ghost = (pd.flags & FLAG.GHOST) !== 0;
    const ended = pd.released && !this.ring && !(pd.flags & FLAG.RING);
    const courseS = (p.courseTime / 1000) * this.sr;
    for (let k = 0; k < v.n; k++) {
      const late = k > 0 && courseS > 0 ? Math.round(k * courseS * (0.7 + 0.6 * this.rng.next())) : 0;
      if (late > 0) {
        v.strings[k].reset();
        this.addPending(at + late, pd.note, pd.vel, pd.flags, ended, vi, v.gen, k);
        continue;
      }
      this.startString(v, k, pd.note, pd.vel, pd.flags, poly && slide);
      if (ended) v.strings[k].damp(p.releaseDamp);
      if (ghost) v.strings[k].damp(0.05);
    }
    if (ended) v.note = -1 - pd.note;
    // the thump: a short burst of low-passed noise into the body (the plectrum or the hand on the skin)
    if (p.thump > 0) {
      const vv = 1 - p.velocity + p.velocity * pd.vel;
      v.thumpLeft = Math.round(0.04 * this.sr);
      v.thumpMul = Math.exp(-1 / ((this.bodyKind === 'skin' ? 0.008 : 0.005) * this.sr));
      const fc = 500 + 3000 * p.hardness;
      const k = 1 - Math.exp((-2 * Math.PI * fc) / this.sr);
      v.thumpK = k;
      // the noise through the two one-poles has a standard deviation of about 0.58 sqrt(k / 2) x 0.75: the thump's peak is about thump x 2
      v.thumpAmp = (p.thump * vv * (ghost ? 0.4 : 1) * 0.8) / (0.58 * Math.sqrt(k / 2) * 0.75);
    } else v.thumpLeft = 0;
    v.thumpAt = at;
    for (let k = 0; k < v.n; k++) {
      const s = v.strings[k];
      if (s.active && at < n) s.process(v.buf, n, at, p.bend);
      s.mark = this.tick;
    }
  }

  process(l: Float64Array, r: Float64Array, n: number): void {
    const p = this.params;
    if (p.buzz !== this.lastBuzz) {
      this.lastBuzz = p.buzz;
      for (const v of this.voices) for (let k = 0; k < v.n; k++) v.strings[k].setBuzz(p.buzz);
    }
    this.flushChord();
    const tick = ++this.tick;
    for (const v of this.voices) v.buf.fill(0, 0, n);
    // strings that start inside this segment (sample accurate) render the rest of the segment themselves and are marked
    for (const pd of this.pending) {
      if (!pd.used) continue;
      if (pd.delay < n) {
        pd.used = false;
        this.startPending(pd, pd.delay, n);
      } else pd.delay -= n;
    }
    const br = this.bridge;
    br.fill(0, 0, n);
    const L = this.outL;
    const R = this.outR;
    L.fill(0, 0, n);
    R.fill(0, 0, n);
    for (let vi = 0; vi < this.voices.length; vi++) {
      const v = this.voices[vi];
      if (!v.active()) continue;
      const vb = v.buf;
      for (let k = 0; k < v.n; k++) {
        const s = v.strings[k];
        if (s.active && s.mark !== tick) s.process(vb, n, 0, p.bend);
      }
      const gl = v.gl;
      const gr = v.gr;
      for (let i = 0; i < n; i++) {
        const x = vb[i];
        br[i] += x;
        L[i] += x * gl;
        R[i] += x * gr;
      }
      if (v.thumpLeft > 0) {
        let amp = v.thumpAmp;
        const mul = v.thumpMul;
        const k1 = v.thumpK;
        let lp = v.thumpLp;
        let lp2 = v.thumpLp2;
        const at = v.thumpAt;
        const m = Math.min(n - at, v.thumpLeft);
        v.thumpAt = 0;
        for (let i = at; i < at + m; i++) {
          lp += k1 * (this.noise.next() - lp);
          lp2 += k1 * (lp - lp2);
          const t = lp2 * amp;
          amp *= mul;
          br[i] += t;
          L[i] += t * 0.7;
          R[i] += t * 0.7;
        }
        v.thumpAmp = amp;
        v.thumpLp = lp;
        v.thumpLp2 = lp2;
        v.thumpLeft -= m;
      }
    }
    // the body and the sympathetic strings listen to the bridge
    if (this.bodyKind !== 'none' && (p.bodyLevel > 0 || this.body.level > 1e-7)) this.body.process(br, L, R, n, p.bodyLevel);
    if (p.sympathetic > 0 || this.symp.level > 1e-7) {
      this.symp.setDecay(p.sympDecay);
      this.symp.process(br, L, R, n, 0.032 * p.sympathetic, 1);
    }
    const g = dbToLin(p.level + CAL);
    for (let i = 0; i < n; i++) {
      l[i] += L[i] * g;
      r[i] += R[i] * g;
    }
  }

  active(): boolean {
    if (this.chordLen) return true;
    for (const pd of this.pending) if (pd.used) return true;
    for (const v of this.voices) if (v.active()) return true;
    return this.body.level > 1e-7 || this.symp.level > 1e-7;
  }
}

export const PLUCK_PRESETS: Record<string, PresetDef> = {
  sitar: {
    doc: 'The lead of a raga, C3 to C5: one buzzing string (the jawari bridge), a gourd and eight sympathetic strings tuned to the song\'s scale. Mono: single lines, `~` glides along the string (meend).',
    opts: { level: -9.5, mode: 'mono', body: 'gourd', buzz: 0.9, sympathetic: 0.8, sympDecay: 3, decay: 3.5, brightness: 0.75, hardness: 0.85, position: 0.12, thump: 0.15, bodyLevel: 0.6, glide: 0.18 },
  },
  koto: {
    doc: 'Koto, C3 to C6: a bright plectrum near the bridge, a long hollow box; bend a held note with `bend` (the pressed string). Single lines, arpeggios, slow chords.',
    opts: { level: 0, body: 'box', decay: 2.2, brightness: 0.6, hardness: 0.8, position: 0.08, thump: 0.2, bodyLevel: 0.6, strum: 25, glide: 0.15 },
  },
  shamisen: {
    doc: 'Shamisen, C3 to C5: dry and percussive, a skin body, a little buzz (sawari) and a strong thump of the plectrum on the skin at every note.',
    opts: { level: -3, body: 'skin', buzz: 0.35, thump: 0.8, decay: 0.9, brightness: 0.55, hardness: 0.9, position: 0.1, bodyLevel: 0.75 },
  },
  oud: {
    doc: 'Oud, C2 to C4: double courses, a bowl, warm and short. Mono: a low, dark tune; `~` slides along the string.',
    opts: { level: -2, velocity: 0.85, mode: 'mono', course: 'double', courseDetune: 5, body: 'bowl', decay: 1.2, brightness: 0.4, hardness: 0.65, position: 0.18, thump: 0.25, bodyLevel: 0.65, glide: 0.15 },
  },
  bouzouki: {
    doc: 'Bouzouki, C3 to C6: double steel courses, bright, a bowl. Fast tunes, and tremolo written as repeated sixteenths or thirty-seconds.',
    opts: { level: -1, course: 'double', courseDetune: 5, body: 'bowl', decay: 1.6, brightness: 0.8, hardness: 0.85, position: 0.12, thump: 0.15, bodyLevel: 0.5, strum: 8 },
  },
  mandolin: {
    doc: 'Mandolin, G3 to E6: double courses, a small bright body, short. Tremolo (repeated notes) and chop chords ({pm}).',
    opts: { level: 1, velocity: 1, course: 'double', courseDetune: 4, body: 'bowl', decay: 0.9, brightness: 0.85, hardness: 0.9, position: 0.15, thump: 0.2, bodyLevel: 0.45, strum: 6 },
  },
  banjo: {
    doc: 'Banjo, C3 to C6: a skin, very bright, very short. Rolls in sixteenths (three-finger patterns over a chord).',
    opts: { level: 1.5, body: 'skin', decay: 0.7, brightness: 0.85, hardness: 0.85, position: 0.08, thump: 0.35, bodyLevel: 0.8, strum: 6 },
  },
  harp: {
    doc: 'Concert harp, C2 to C7: a fingertip at a third of the string, long ring (the notes ring on after they end), each note at its own place in the stereo field. Arpeggios and glissandi.',
    opts: { level: 0, velocity: 1, ring: true, voices: 16, body: 'harp', decay: 4, brightness: 0.55, hardness: 0.75, position: 0.33, spread: 0.8, bodyLevel: 0.5, strum: 30 },
  },
  nylon: {
    doc: 'Classical (nylon-string) guitar, E2 to E5: a fingertip, a guitar body, warm. Fingerpicked arpeggios, melodies, soft chords.',
    opts: { level: 4.5, body: 'guitar', decay: 2.5, brightness: 0.4, hardness: 0.4, position: 0.2, bodyLevel: 0.6, strum: 15 },
  },
  'steel-acoustic': {
    doc: 'Strummed steel-string acoustic guitar, E2 to E5: a plectrum, a guitar body, strum 12 ms. Open chords (guitarChord(\'G\'), {up} on the up-strokes).',
    opts: { level: 0, velocity: 0.85, body: 'guitar', decay: 2.8, brightness: 0.75, hardness: 0.8, position: 0.15, strum: 12, bodyLevel: 0.55, thump: 0.1 },
  },
  pizzicato: {
    doc: 'A string section plucked (pizzicato), C2 to C6: three players a few ms apart, short (0.35 s at C4), woody. Staccato lines and chords.',
    opts: { level: 6.5, velocity: 0.95, course: 'triple', courseDetune: 6, courseTime: 10, body: 'box', decay: 0.35, brightness: 0.35, hardness: 0.6, position: 0.3, bodyLevel: 0.6, pickVar: 0.2, strum: 4 },
  },
  santoor: {
    doc: 'Santoor, C3 to C6: hammered, three strings a note, bright and shimmering, a medium ring (no dampers: notes ring on). Fast runs and tremolo.',
    opts: { level: -7, strike: 'hammer', course: 'triple', courseDetune: 6, ring: true, body: 'box', decay: 1.5, brightness: 0.8, hardness: 0.75, position: 0.12, bodyLevel: 0.45 },
  },
  cimbalom: {
    doc: 'Cimbalom, the big hammered dulcimer of the Balkans, G2 to C6: darker and longer than the santoor, a strong low end; the damper stops a note at its end.',
    opts: { level: -11, strike: 'hammer', course: 'triple', courseDetune: 4, body: 'box', decay: 3.5, brightness: 0.55, hardness: 0.55, position: 0.15, bodyLevel: 0.6, releaseDamp: 0.15 },
  },
};
