/**
 * The brass: trumpets, trombones, french horns and a tuba, alone and in sections. The horn section of ska punk and of a Balkan brass band,
 * the muted trumpet of a noir city, the great horns of a cinematic theme.
 *
 *   per player: FM brass in the classic way (a carrier and a modulator at the same frequency, the index following the amplitude envelope,
 *   so that the tone is brighter exactly when it is louder, with a short overshoot of the index at the attack: the "blat"; the modulator
 *   has a little feedback of its own, the DX way, so that the brightness rises steadily with the index), with a lip scoop, a late vibrato, a drift, a detune, a late start and a place in the stereo field  ->  summed over every
 *   player of every note, with the breath noise of each note  ->  the bell (a fixed resonance), the register's low-pass  ->  the mute
 *   (cup, harmon or plunger)  ->  out.
 *
 * Everything after the players is linear and fixed for the instrument (the plunger's `wah` moves, but for every note at once), so the
 * filters run once for the whole instrument: a player costs its oscillator and nothing else.
 * The index bends softly towards the brightest this FM gets (I_MAX) and shrinks above 1.1 kHz, so that the harmonics stay clear of the top.
 * Parameters are listed in BRASS_SPECS, presets in BRASS_PRESETS.
 */
import { TAU, clamp as clampI, dbToLin, smoothstep as smoothstepI } from '../dsp/core';
import { Adsr } from '../dsp/env';
import { BLOCK, Ctx, FLAG, Instrument, ParamBase, ParamSpecs, PresetDef, pickWord, resolveOpts } from '../instrument';

// Module-local copies of the helpers the hot loops use: under a module transform that turns every use of an import into a property read
// (vitest's), a per-sample import costs as much as the loop around it.
const clamp = clampI;
const smoothstep = smoothstepI;

export const BRASS_SPECS = {
  level: { default: 0, min: -40, max: 24, unit: 'dB', doc: 'Trim in dB on top of the preset\'s calibrated loudness (0 = as calibrated; the fader is the channel\'s `gain` in the mix).' },
  bright: { default: 1, min: 0, max: 2, doc: 'Brightness: scales the FM index (0 a pure sine, 1 the horn as built, 2 blaring). The index also follows the loudness of every note, so a note is always brighter at its loudest.' },
  blat: { default: 1, min: 0, max: 3, doc: 'The "blat": the overshoot of the index at the attack of every new note (not of a slurred one): 0 none, 1 the horn as built, 3 a rasping attack.' },
  breath: { default: 0.2, min: 0, max: 1, doc: 'Breath noise, strongest at the attack, through the bell (each horn has its own amount: the trumpet the most, the french horn the least).' },
  human: { default: 0.5, min: 0, max: 1, doc: 'Scales everything random: the players\' different vibrato rates and phases, the slow drift, their detune around the ensemble pattern, their brightness, the late starts (`scatter`), the spread of the scoops. 0 is a machine.' },
  ensemble: { default: 8, min: 0, max: 40, unit: 'cents', doc: 'Detune of the players of a note: the outermost are this many cents sharp and flat.' },
  spread: { default: 0.6, min: 0, max: 1, doc: 'Stereo spread of the players of a note (0 all in the centre, 1 the outermost hard left and right).' },
  scatter: { default: 12, min: 0, max: 60, unit: 'ms', doc: 'In a section every player but the first starts up to this much late (scaled by `human`).' },
  vibDepth: { default: 12, min: 0, max: 100, unit: 'cents', doc: 'Vibrato depth (it arrives late: it fades in over 0.3 s after `vibDelay`).' },
  vibRate: { default: 5.5, min: 0.5, max: 12, unit: 'Hz', doc: 'Vibrato speed (each player a little different, by `human`).' },
  vibDelay: { default: 0.4, min: 0, max: 3, unit: 's', doc: 'Time before the vibrato starts.' },
  scoop: { default: 0.4, min: 0, max: 5, unit: 'semitones', doc: 'Every new note scoops up into its pitch from this far below, in 40 to 80 ms: the lips finding the note (a slurred note glides instead).' },
  attack: { default: 0.03, min: 0.002, max: 4, unit: 's', doc: 'Amplitude attack (a swelling curve, not a straight line). Without it in the options, the horn\'s own: trumpet 0.03, trombone 0.05, french 0.08, tuba 0.04.' },
  decay: { default: 0.25, min: 0.01, max: 8, unit: 's', doc: 'Amplitude decay to the sustain level.' },
  sustain: { default: 0.8, min: 0, max: 1, doc: 'Amplitude sustain level (the index follows it: a note that decays also darkens).' },
  release: { default: 0.12, min: 0.01, max: 8, unit: 's', doc: 'Amplitude release after the note ends.' },
  glide: { default: 0, min: 0, max: 2, unit: 's', doc: 'Portamento time in mono / legato modes (a slurred note `~` always glides, at least 60 ms; a trombone\'s slide is long).' },
  fallDepth: { default: 7, min: 0, max: 24, unit: 'semitones', doc: 'How far a `{fall}` falls (and a `{doit}` rises) at the end of its note.' },
  fallTime: { default: 0.25, min: 0.03, max: 2, unit: 's', doc: 'How long a `{fall}` or `{doit}` takes: the note glides away and fades out over this time after its end.' },
  bend: { default: 0, min: -24, max: 24, unit: 'semitones', doc: 'Pitch bend of the whole instrument.' },
  wah: { default: 0.5, min: 0, max: 1, doc: 'The plunger (with `mute: \'plunger\'` only): 0 closed (dark, quiet), 1 open. Automate it for a trumpet that says "wah"; with `wahLfo` above 0 an LFO moves it too.' },
  wahLfo: { default: 0, min: 0, max: 1, doc: 'Depth of the plunger\'s LFO: it moves `wah` up and down by this much (0 = off: set it to 0 when you automate `wah` by hand).' },
  wahRate: { default: 0.5, min: 0.0625, max: 8, unit: 'cycles/beat', curve: 'exp', doc: 'Speed of the plunger\'s LFO, locked to the tempo (0.5 = one wah every two beats).' },
} satisfies ParamSpecs;

export type BrassHorn = 'trumpet' | 'trombone' | 'french' | 'tuba';
export type BrassMute = 'open' | 'cup' | 'harmon' | 'plunger';

export interface BrassOpts {
  preset?: string;
  /** Players per note, 1..6 (default 1). */
  players?: number;
  /** Semitone offsets every note is layered at (default [0]): [0, -12] is trumpets with trombones an octave under them. Up to four. */
  octaves?: number[];
  /** 'trumpet' (default), 'trombone', 'french' or 'tuba': the bell's resonance, the register's low-pass, the default attack, the breath. */
  horn?: BrassHorn;
  /** 'open' (default), 'cup', 'harmon' or 'plunger' (with `wah`). */
  mute?: BrassMute;
  /** 'poly' (default: sections play chords), 'mono' or 'legato' (a soloist: one note at a time, glide, slurs tie). */
  mode?: 'poly' | 'mono' | 'legato';
  /** Polyphony in poly mode (default 8). */
  voices?: number;
  name?: string;
  [param: string]: unknown;
}

const STRUCT = ['players', 'octaves', 'horn', 'mute', 'mode', 'voices'] as const;
export const BRASS_HORNS = ['trumpet', 'trombone', 'french', 'tuba'] as const;
export const BRASS_MUTES = ['open', 'cup', 'harmon', 'plunger'] as const;

/**
 * What a horn is: the bell's resonance (a peak of `bellDb` at `bellHz`, Q 1), the register's low-pass (`lpHz`, 12 dB per octave), the
 * attack it has when the options give none, its breath (a factor on `breath`, and the centre of the band the noise sounds in) and its FM
 * index at `bright` 1 and full velocity.
 */
interface HornDef {
  bellHz: number;
  bellDb: number;
  lpHz: number;
  attack: number;
  breath: number;
  breathHz: number;
  index: number;
}
export const HORNS: Record<BrassHorn, HornDef> = {
  trumpet: { bellHz: 1300, bellDb: 6, lpHz: 7000, attack: 0.03, breath: 1, breathHz: 2500, index: 2.2 },
  trombone: { bellHz: 650, bellDb: 8, lpHz: 4500, attack: 0.05, breath: 0.8, breathHz: 1600, index: 2.1 },
  french: { bellHz: 420, bellDb: 5, lpHz: 2200, attack: 0.08, breath: 0.5, breathHz: 1100, index: 1.8 },
  tuba: { bellHz: 260, bellDb: 6, lpHz: 1300, attack: 0.04, breath: 0.6, breathHz: 700, index: 2.1 },
};

// ── constants ───────────────────────────────────────────────────────────────

const MAXP = 6;
const MAXL = 4;
const MAXV = MAXP * MAXL;
/** Control rate: pitches and the plunger's coefficients are updated every CH samples. */
const CH = 16;
/** Samples the filters ring on after the last note has ended. */
const TAIL = 2400;
/** Time constant of the smoothing of a note's index and level (a velocity change on a slur, an automated `bright`) and of `wah`. */
const SMOOTH_S = 0.005;
const WAH_SMOOTH_S = 0.015;
/** Output gain (a preset's `level` is its calibration on top). */
const OUT_K = 0.25;
/** Breath noise gain at `breath` 1. */
const BREATH_K = 0.5;
/** The overshoot of the index at `blat` 1, and the rise time of the overshoot. */
const BLAT_K = 0.8;
const BLAT_RISE = 0.004;
/**
 * The modulator's feedback. Plain 1:1 FM is not monotonic (the fundamental cancels near an index of 2: the centroid goes 1.4, 2.2, 1.9, 2.3
 * harmonics at an index of 1, 2, 3, 4); a modulator with feedback of its own, the DX way, has a smooth spectrum whose centroid rises
 * steadily, 1.1 to 4 harmonics from an index of 0.5 to 2.3. A DX feedback loop makes every sample wait for the one before (15 ns a sample);
 * at a fixed amount the modulator is a fixed periodic shape, the solution of m = sin(t + FB m) (Kepler's equation, unique for FB < 1), so it
 * is read from a table by phase like the sine, and its spectrum is the DX one (within 0.3 harmonics of centroid at FB 0.8; 0.75 here keeps
 * its top as low as the DX loop's averaging did).
 */
const FB = 0.75;
/** The index runs straight up to I_KNEE and then bends softly towards I_MAX, where this FM is at its brightest (it darkens again above). */
const I_KNEE = 1.6;
const I_MAX = 2.4;
/** Above this pitch the index shrinks in proportion (high notes less bright; the harmonics stay clear of the top of the spectrum). */
const HIGH_HZ = 1100;
/** The longest a `{stac}` note sounds (s). */
const STAC_S = 0.1;

// the sine table of the oscillators (the hot loop reads it directly)
const SIN_N = 4096;
const SIN = new Float64Array(SIN_N + 2);
for (let i = 0; i < SIN_N + 2; i++) SIN[i] = Math.sin((i / SIN_N) * TAU);
const INV_TAU = 1 / TAU;
/** The modulator: m(t) = sin(t + FB m(t)) over one cycle (Newton's method from sin t). */
const MOD = new Float64Array(SIN_N + 2);
for (let i = 0; i < SIN_N + 2; i++) {
  const t = (i / SIN_N) * TAU;
  let m = Math.sin(t);
  for (let k = 0; k < 30; k++) m -= (m - Math.sin(t + FB * m)) / (1 - FB * Math.cos(t + FB * m));
  MOD[i] = m;
}
/** The tables the oscillators read: value and slope to the next point, interleaved (one cache line, one subtraction less a lookup). */
const SINS = new Float64Array(2 * (SIN_N + 1));
const MODS = new Float64Array(2 * (SIN_N + 1));
for (let i = 0; i <= SIN_N; i++) {
  SINS[2 * i] = SIN[i];
  SINS[2 * i + 1] = SIN[i + 1] - SIN[i];
  MODS[2 * i] = MOD[i];
  MODS[2 * i + 1] = MOD[i + 1] - MOD[i];
}

function sinCyc(p: number): number {
  const x = p * SIN_N;
  const i = x | 0;
  return SIN[i] + (x - i) * (SIN[i + 1] - SIN[i]);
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

/** The phase step of a MIDI pitch: 2^((m - 69) / 12) * 440 / sr. */
function stepOf(semis: number, sr: number): number {
  return (440 * Math.exp(((semis - 69) * Math.LN2) / 12)) / sr;
}

/** The swelling attack: the linear ramp of the envelope bent to v^2 (2 - v) (slow from silence, the full slope at the top). */
function swell(v: number): number {
  return v * v * (2 - v);
}

/** Coefficients of a TPT state-variable filter (a1, a2, a3) at `fc` with damping k = 1 / Q, into `co` at `o`. */
function svf(fc: number, k: number, sr: number, co: Float64Array, o: number): void {
  const g = Math.tan((Math.PI * Math.min(fc, sr * 0.45)) / sr);
  const a1 = 1 / (1 + g * (g + k));
  co[o] = a1;
  co[o + 1] = g * a1;
  co[o + 2] = g * g * a1;
}

/** One sounding note: its players (one per player and layer) and its envelopes. */
class Note {
  active = false;
  gate = false;
  note = 60;
  vel = 0.8;
  flags = 0;
  age = 0; // samples since the note (not a slurred one) started
  vibAge = 0; // samples since the vibrato started counting (not reset by a slur)
  slideNote = 60;
  glideK = 1;
  id = 0;
  readonly env = new Adsr();
  attacking = false; // the envelope's attack is bent by swell() (a note from silence)
  /** The note's level and index (targets, and the smoothed values the samples use). */
  gT = 1;
  iT = 1;
  gS = 1;
  iS = 1;
  // the blat: 1 + B (e1 - e2), e1 decaying with the overshoot's time, e2 with its rise
  blatB = 0;
  e1 = 0;
  e2 = 0;
  k1 = 0;
  k2 = 0;
  scoopOn = false;
  /** The age at which a `{stac}` note ends itself (-1: none). */
  stopAt = -1;
  // the fall or doit: direction (-1, 0, +1), samples into it (its progress is fallN * fallStep, 0..1: counted, not summed, so that it is
  // the same however the song is cut into blocks), its step per sample, the sample of this block it starts on
  fallDir = 0;
  fallN = 0;
  fallStep = 0;
  fallFrom = 0;
  fallDepth = 7;
  nz = 1; // the breath noise
  // per player
  readonly ph = new Float64Array(MAXV);
  readonly pg = new Float64Array(MAXV); // the late player's own fade-in
  readonly pgInc = new Float64Array(MAXV);
  readonly delay = new Int32Array(MAXV);
  readonly start = new Int32Array(MAXV); // where the player started (for its scoop)
  readonly lvl = new Float64Array(MAXV);
  readonly idx = new Float64Array(MAXV);
  readonly mo = new Float64Array(MAXV); // the phase of the player's modulator against its carrier, in table points (0 .. 4096)
  readonly det = new Float64Array(MAXV); // detune in cents, without `ensemble`: pattern plus its random part
  readonly oct = new Float64Array(MAXV);
  readonly pan = new Float64Array(MAXV);
  readonly vibPh = new Float64Array(MAXV);
  readonly vibMul = new Float64Array(MAXV);
  readonly vibDep = new Float64Array(MAXV);
  readonly drA = new Float64Array(MAXV);
  readonly drB = new Float64Array(MAXV);
  readonly drPh = new Float64Array(MAXV);
  readonly drRate = new Float64Array(MAXV);
  readonly rs = new Int32Array(MAXV);
  readonly scD = new Float64Array(MAXV);
  readonly scT = new Float64Array(MAXV);
}

export class Brass extends ParamBase<typeof BRASS_SPECS> implements Instrument {
  readonly stereo = true;
  /** The pitches a note sounds at: the `octaves` layers. */
  readonly pitches: readonly number[];
  get slides(): 'tie' | 'none' {
    return this.mode === 'poly' ? 'none' : 'tie';
  }
  get monophonic(): boolean {
    return this.mode !== 'poly';
  }
  readonly horn: BrassHorn;
  readonly mute: BrassMute;
  private readonly hd: HornDef;
  private readonly sr: number;
  private readonly ctx: Ctx;
  private readonly mode: 'poly' | 'mono' | 'legato';
  private readonly nPlayers: number;
  private readonly octs: number[];
  private readonly notes: Note[] = [];
  private readonly held: number[] = [];
  private readonly pendingOff: { at: number; note: number }[] = [];
  private tick = 0;
  private noteCount = 0;
  private readonly seed: number;
  private tail = 0;
  /** The sample of the current block on which the last note to end ended. */
  private endAt = 0;
  // the ensemble pattern of `players` players: detune and pan position in [-1, 1]
  private readonly patDet = new Float64Array(MAXP);
  private readonly patPan = new Float64Array(MAXP);
  // scratch
  private readonly preL = new Float64Array(BLOCK);
  private readonly preR = new Float64Array(BLOCK);
  private readonly preB = new Float64Array(BLOCK);
  private readonly envBuf = new Float64Array(BLOCK);
  private readonly envTmp = new Float64Array(BLOCK);
  private readonly ib = new Float64Array(BLOCK); // a note's index per sample (before the player's own factor)
  private readonly am = new Float64Array(BLOCK); // a note's amplitude per sample
  private readonly stBase = new Float64Array(BLOCK / CH + 1); // a note's pitch per control step (glide, bend, fall)
  // filters: per side the bell, the register low-pass and two mute stages (8 states); the breath band-pass (2)
  private readonly fst = new Float64Array(18);
  private readonly co = new Float64Array(16);
  private readonly bellG: number;
  private wasMono = true;
  // the plunger: the smoothed `wah` and its low-pass coefficients per control step
  private wahSm: number;
  private readonly wahCo = new Float64Array((BLOCK / CH + 1) * 4);
  private readonly wahPrev = new Float64Array(4);
  private wahValid = false;
  private readonly kSm: number;
  private readonly kWah: number;
  private readonly highDt: number;

  constructor(ctx: Ctx, input: BrassOpts | string | undefined) {
    const o = resolveOpts('brass', BRASS_PRESETS, input ?? 'trumpet', BRASS_SPECS, STRUCT);
    super('Brass', BRASS_SPECS, o);
    this.ctx = ctx;
    this.sr = ctx.sr;
    this.seed = ctx.seed | 0;
    this.horn = pickWord('brass', 'horn', o.horn, BRASS_HORNS, 'trumpet');
    this.mute = pickWord('brass', 'mute', o.mute, BRASS_MUTES, 'open');
    this.mode = pickWord('brass', 'mode', o.mode, ['poly', 'mono', 'legato'] as const, 'poly');
    this.hd = HORNS[this.horn];
    if (o.attack === undefined) this.params.attack = this.hd.attack;
    const np = o.players ?? 1;
    if (typeof np !== 'number' || !Number.isInteger(np) || np < 1 || np > MAXP) throw new Error(`brass: option "players" is ${String(np)}: a whole number from 1 to ${MAXP}, please`);
    this.nPlayers = np;
    const oc = o.octaves ?? [0];
    if (!Array.isArray(oc) || oc.length < 1 || oc.length > MAXL || !oc.every((x) => typeof x === 'number' && Number.isInteger(x) && Math.abs(x) <= 36)) {
      throw new Error(`brass: option "octaves" is ${JSON.stringify(oc)}: a list of one to ${MAXL} whole semitone offsets from -36 to 36, please ([0, -12] is a layer an octave under)`);
    }
    this.octs = (oc as number[]).slice();
    this.pitches = [...new Set(this.octs)].sort((a, b) => a - b);
    const nv = this.mode === 'poly' ? (o.voices ?? 8) : 1;
    if (typeof nv !== 'number' || !Number.isInteger(nv) || nv < 1 || nv > 24) throw new Error(`brass: option "voices" is ${String(nv)}: a whole number from 1 to 24, please`);
    for (let i = 0; i < nv; i++) this.notes.push(new Note());
    // the ensemble: pan positions evenly from left to right, the detunes interleaved over them so that each side has flat and sharp players
    let step = Math.floor(np / 2) + 1;
    const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
    while (np > 2 && gcd(step, np) !== 1) step++;
    for (let i = 0; i < np; i++) {
      this.patPan[i] = np === 1 ? 0 : (2 * i) / (np - 1) - 1;
      const j = (i * step) % np;
      this.patDet[i] = np === 1 ? 0 : (2 * j) / (np - 1) - 1;
    }
    // the fixed filters: the bell (a peak, Q 1), the register's low-pass (Q 0.7), the breath's band-pass (Q 0.7), the cup and harmon mutes
    const sr = this.sr;
    const co = this.co;
    svf(this.hd.bellHz, 1, sr, co, 0);
    this.bellG = dbToLin(this.hd.bellDb) - 1; // times k (1) times the band-pass
    svf(this.hd.lpHz, 1.414, sr, co, 3);
    svf(this.hd.breathHz, 1.414, sr, co, 6);
    if (this.mute === 'cup') svf(CUP_HZ, 1.2, sr, co, 9);
    if (this.mute === 'harmon') {
      svf(HARMON_HP, 1.414, sr, co, 9);
      svf(HARMON_HZ, 1 / HARMON_Q, sr, co, 12);
    }
    this.kSm = 1 - Math.exp(-1 / (SMOOTH_S * sr));
    this.highDt = HIGH_HZ / sr;
    this.kWah = 1 - Math.exp(-CH / (WAH_SMOOTH_S * sr));
    this.wahSm = this.params.wah;
  }

  // ── events ───────────────────────────────────────────────────────────────

  private startNote(v: Note, note: number, vel: number, dur: number, flags: number, retrigger: boolean): void {
    const p = this.params;
    const sr = this.sr;
    const wasActive = v.active;
    const wasHeld = v.gate;
    if (wasActive) {
      // the envelope goes on from the level the note had (a bent attack, a fall that was fading it): no jump
      v.env.value = this.levelOf(v);
      v.attacking = false;
    }
    v.note = note;
    v.vel = vel;
    v.gate = true;
    v.flags = flags;
    v.fallDir = 0;
    const acc = (flags & FLAG.ACCENT) !== 0;
    const ghost = (flags & FLAG.GHOST) !== 0;
    const stac = (flags & FLAG.STACCATO) !== 0;
    // velocity raises both the level and the index; an accent more level, much more index and a harder attack; a ghost the opposite
    // (an accent's level is x1.7: its high index costs the FM about 1.6 dB of its own power, so it still sounds 3 dB louder at bright 1)
    v.gT = (0.2 + 0.8 * vel) * (acc ? 1.7 : ghost ? 0.5 : 1);
    v.iT = (0.3 + 0.7 * vel) * (acc ? 1.5 : ghost ? 0.55 : 1);
    const atk = p.attack * (acc ? 0.5 : ghost ? 1.5 : 1);
    v.env.set(atk, p.decay, p.sustain, stac ? Math.min(p.release, 0.05) : p.release, sr);
    if (retrigger || !wasActive) {
      this.noteCount++;
      v.id = (Math.imul(this.noteCount, 0x2545f491) ^ this.seed) | 0;
      v.age = 0;
      v.vibAge = 0;
      v.env.gateOn();
      if (!wasActive) {
        v.env.value = 0;
        v.attacking = true;
        v.gS = v.gT;
        v.iS = v.iT * this.hd.index * p.bright;
      }
      // the blat: an overshoot of the index that rises in 4 ms and decays a little slower than the attack
      v.blatB = BLAT_K * p.blat * (acc ? 1.8 : ghost ? 0.4 : 1);
      v.e1 = 1;
      v.e2 = 1;
      v.k1 = Math.exp(-1 / ((0.03 + 0.5 * atk) * sr));
      v.k2 = Math.exp(-1 / (BLAT_RISE * sr));
      v.scoopOn = p.scoop > 0;
      this.initPlayers(v, !wasActive, atk);
      v.nz = (Math.imul(v.id, 0x85ebca6b) ^ 0x1b873593) | 0 || 1;
    }
    v.stopAt = stac ? v.age + Math.max(1, Math.round(Math.min(dur > 0 ? dur : Infinity, STAC_S * sr))) : -1;
    // glide (mono and legato modes, as on the synth: into every note whose voice still sounds, a slurred note always)
    const glideOn = (this.mode !== 'poly' && p.glide > 0 && (wasHeld || wasActive)) || (flags & FLAG.SLIDE) !== 0;
    if (!wasActive || !glideOn) {
      v.slideNote = note;
      v.glideK = 1;
    } else {
      const t = (flags & FLAG.SLIDE) !== 0 ? Math.max(p.glide, 0.06) : p.glide;
      v.glideK = 1 - Math.exp(-1 / (Math.max(t, 0.002) * sr * 0.35));
    }
    v.active = true;
  }

  /** Draws the players of a new note (fresh phases and late starts only when the note was silent: a retriggered one keeps them). */
  private initPlayers(v: Note, fresh: boolean, atk: number): void {
    const p = this.params;
    const h = p.human;
    const P = this.nPlayers;
    const L = this.octs.length;
    const fade = 1 / (Math.max(atk, 0.005) * this.sr);
    const norm = 1 / Math.sqrt(P * L);
    for (let l = 0; l < L; l++) {
      for (let j = 0; j < P; j++) {
        const s = l * P + j;
        const b = v.id + s * 977;
        v.oct[s] = this.octs[l];
        v.pan[s] = this.patPan[j];
        v.det[s] = this.patDet[j] + 0.3 * h * hashRand(b + 1);
        v.lvl[s] = norm * (1 + 0.12 * h * hashRand(b + 2));
        // each player a little brighter or darker; a layer below the note a little darker (2^(offset / 24): an octave under, 0.71)
        // every player but the first has its modulator at a phase of its own against its carrier: the same spectrum (within about 1 dB a
        // harmonic) with other phases between the harmonics, so that the players' harmonics do not all line up at once as they drift (a
        // section beats about 3 to 6 dB instead of 5 to 10: brass-lab, section; phases spread evenly line up every third harmonic and beat
        // more); it is each player's instrument, not their playing, so it is not scaled by `human`
        v.mo[s] = s === 0 ? 0 : Math.floor(((hashRand(b + 15) + 1) * 0.5) * SIN_N);
        v.idx[s] = (1 + 0.1 * h * hashRand(b + 3)) * Math.pow(2, Math.min(0, this.octs[l]) / 24);
        v.vibMul[s] = hashRand(b + 4);
        v.vibDep[s] = hashRand(b + 5);
        v.drA[s] = hashRand(b + 6);
        v.drB[s] = hashRand(b + 7);
        v.drPh[s] = (hashRand(b + 8) + 1) * 0.5;
        v.drRate[s] = 0.3 + 0.2 * (hashRand(b + 9) + 1);
        v.rs[s] = (Math.imul(b, 0x9e3779b1) ^ 0x5bd1e995) | 0 || 0x2545f491;
        v.scD[s] = p.scoop * (1 + 0.3 * h * hashRand(b + 10));
        v.scT[s] = 0.06 + 0.02 * h * hashRand(b + 11); // 40 to 80 ms
        if (fresh) {
          v.ph[s] = (hashRand(b + 12) + 1) * 0.5;
          v.vibPh[s] = (hashRand(b + 13) + 1) * 0.5 * h; // at human 0 every player's vibrato starts together
          // the first player starts on time, the others up to `scatter` ms late, each fading in over the attack
          const d = s === 0 ? 0 : Math.round(((hashRand(b + 14) + 1) * 0.5 * p.scatter * h * this.sr) / 1000);
          v.delay[s] = d;
          v.start[s] = d;
          v.pg[s] = d > 0 ? 0 : 1;
          v.pgInc[s] = fade;
        } else {
          v.delay[s] = 0;
          v.start[s] = 0;
        }
      }
    }
  }

  noteOn(note: number, vel: number, dur: number, flags: number): void {
    if (this.mode === 'poly') {
      let v = this.notes.find((x) => !x.active);
      if (!v) {
        let best: Note | null = null;
        let bestScore = Infinity;
        for (const x of this.notes) {
          const score = (x.gate ? 1000 : 0) + x.env.value * 100 - x.age * 0.0001;
          if (score < bestScore) {
            bestScore = score;
            best = x;
          }
        }
        v = best as Note; // a stolen note goes on from its level (no click)
      }
      this.startNote(v, note, vel, dur, flags, true);
      return;
    }
    const v = this.notes[0];
    const slide = (flags & FLAG.SLIDE) !== 0;
    if (slide) this.held.length = 0;
    const legato = (slide && v.active) || (this.mode === 'legato' && this.held.length > 0 && v.gate && v.active);
    this.held.push(note);
    if (this.held.length > 16) this.held.shift();
    this.startNote(v, note, vel, dur, flags, !legato);
  }

  noteOff(note: number): void {
    if (this.mode === 'poly') {
      let pick: Note | null = null;
      for (const v of this.notes) if (v.active && v.gate && v.note === note && (!pick || v.age > pick.age)) pick = v;
      if (pick) this.endNote(pick, 0);
      return;
    }
    const v = this.notes[0];
    const i = this.held.lastIndexOf(note);
    if (i >= 0) this.held.splice(i, 1);
    if (!v.active || !v.gate) return;
    if (v.note === note) {
      if (this.held.length > 0) {
        v.note = this.held[this.held.length - 1];
        v.glideK = 1 - Math.exp(-1 / (Math.max(this.params.glide, 0.02) * this.sr * 0.35));
      } else this.endNote(v, 0);
    }
  }

  /** The level a note's envelope has reached, as it sounds (the bent attack, the fade of a fall). */
  private levelOf(v: Note): number {
    const e = v.attacking ? swell(v.env.value) : v.env.value;
    const x = Math.min(1, v.fallN * v.fallStep);
    return v.fallDir !== 0 ? e * (1 - x * x) : e;
  }

  /** The end of a note, `at` samples into the next block: a release, or a fall / doit that glides away and fades over `fallTime`. */
  private endNote(v: Note, at: number): void {
    v.gate = false;
    v.stopAt = -1;
    const dir = v.flags & FLAG.FALL ? -1 : v.flags & FLAG.DOIT ? 1 : 0;
    if (dir !== 0) {
      v.fallDir = dir;
      v.fallN = 0;
      v.fallFrom = at;
      v.fallStep = 1 / (this.params.fallTime * this.sr);
      v.fallDepth = this.params.fallDepth;
      return;
    }
    if (v.attacking) {
      v.env.value = swell(v.env.value); // the release goes on from the level the bent attack had reached
      v.attacking = false;
    }
    v.env.gateOff();
  }

  hit(_part: string, vel: number, dur: number, flags: number): void {
    this.noteOn(60, vel, dur, flags);
    this.pendingOff.push({ at: this.tick + Math.max(1, dur), note: 60 });
  }

  // ── rendering ────────────────────────────────────────────────────────────

  process(l: Float64Array, r: Float64Array, n: number): void {
    for (let off = 0; off < n; off += BLOCK) this.chunk(l, r, off, Math.min(BLOCK, n - off));
  }

  active(): boolean {
    if (this.tail > 0) return true;
    for (const v of this.notes) if (v.active) return true;
    return false;
  }

  private chunk(outL: Float64Array, outR: Float64Array, off: number, n: number): void {
    this.tick += n;
    for (let i = this.pendingOff.length - 1; i >= 0; i--) {
      if (this.pendingOff[i].at <= this.tick) {
        this.noteOff(this.pendingOff[i].note);
        this.pendingOff.splice(i, 1);
      }
    }
    const p = this.params;
    let any = false;
    for (const v of this.notes) if (v.active) any = true;
    if (!any && this.tail <= 0) return;
    const mono = this.nPlayers === 1 || p.spread === 0;
    if (!mono && this.wasMono) for (let k = 0; k < 8; k++) this.fst[8 + k] = this.fst[k]; // the right side starts from the left's state
    this.wasMono = mono;
    this.preL.fill(0, 0, n);
    if (!mono) this.preR.fill(0, 0, n);
    this.preB.fill(0, 0, n);
    if (this.mute === 'plunger') this.wahSteps(off, n);
    this.endAt = 0;
    for (const v of this.notes) if (v.active) this.renderNote(v, n, mono);
    // the tail is counted from the sample the last note ended on (so the filters are cleared on the same sample however the song is cut)
    let still = false;
    for (const v of this.notes) if (v.active) still = true;
    const m = any ? n : Math.min(n, this.tail);
    if (still) this.tail = TAIL;
    else if (any) this.tail = TAIL - (n - this.endAt);
    // the breath, band-passed once for every note, into both sides
    this.breathBand(m, mono);
    const outG = dbToLin(p.level) * OUT_K;
    this.chain(this.preL, m, 0);
    if (mono) {
      for (let i = 0; i < m; i++) {
        const y = this.preL[i] * outG;
        outL[off + i] += y;
        outR[off + i] += y;
      }
    } else {
      this.chain(this.preR, m, 8);
      for (let i = 0; i < m; i++) {
        outL[off + i] += this.preL[i] * outG;
        outR[off + i] += this.preR[i] * outG;
      }
    }
    if (!any) this.tail -= n;
    if (!still) {
      if (this.tail <= 0) {
        this.tail = 0;
        this.fst.fill(0);
        this.wahValid = false;
      }
    }
  }

  /** The plunger's low-pass per control step: `wah` smoothed, plus its LFO (locked to the tempo), as coefficients the chain ramps between. */
  private wahSteps(off: number, n: number): void {
    const p = this.params;
    const fpb = (this.sr * 60) / this.ctx.bpm;
    const beat0 = this.ctx.transport.beat + off / fpb;
    const co = this.wahCo;
    // point ci (1, 2 ...) is the filter at the end of control step ci; point 0, the start of the block, is where the last block ended
    const point = (ci: number, at: number): void => {
      let w = this.wahSm;
      if (p.wahLfo > 0) {
        const cyc = (beat0 + at / fpb) * p.wahRate;
        w += p.wahLfo * sinCyc(cyc - Math.floor(cyc));
      }
      w = clamp(w, 0, 1);
      // closed (0): a resonant low-pass at 350 Hz; open (1): at 3.5 kHz; its gain from 0.5 to 1
      svf(PLUNGER_LO * Math.pow(PLUNGER_SPAN, w), 1 / PLUNGER_Q, this.sr, co, ci * 4);
      co[ci * 4 + 3] = 0.5 + 0.5 * w;
    };
    if (!this.wahValid) {
      this.wahSm = p.wah;
      point(0, 0);
      for (let k = 0; k < 4; k++) this.wahPrev[k] = co[k];
      this.wahValid = true;
    }
    let ci = 1;
    for (let c0 = 0; c0 < n; c0 += CH, ci++) {
      this.wahSm += (p.wah - this.wahSm) * this.kWah;
      point(ci, Math.min(n, c0 + CH));
    }
  }

  private breathBand(m: number, mono: boolean): void {
    const co = this.co;
    const a1 = co[6], a2 = co[7], a3 = co[8];
    const st = this.fst;
    let s1 = st[16], s2 = st[17];
    const b = this.preB;
    const L = this.preL;
    const R = this.preR;
    for (let i = 0; i < m; i++) {
      const v3 = b[i] - s2;
      const v1 = a1 * s1 + a2 * v3;
      const v2 = s2 + a2 * s1 + a3 * v3;
      s1 = 2 * v1 - s1;
      s2 = 2 * v2 - s2;
      const y = 1.414 * v1; // the band-pass with a peak gain of 1
      L[i] += y;
      if (!mono) R[i] += y;
    }
    st[16] = s1;
    st[17] = s2;
  }

  /** The bell, the register's low-pass and the mute, in place over x[0 .. m), with the states of one side (`so` 0 or 8). */
  private chain(x: Float64Array, m: number, so: number): void {
    const co = this.co;
    const st = this.fst;
    {
      const ba1 = co[0], ba2 = co[1], ba3 = co[2];
      const la1 = co[3], la2 = co[4], la3 = co[5];
      const bg = this.bellG;
      let b1 = st[so], b2 = st[so + 1], l1 = st[so + 2], l2 = st[so + 3];
      for (let i = 0; i < m; i++) {
        const xin = x[i];
        let v3 = xin - b2;
        let v1 = ba1 * b1 + ba2 * v3;
        let v2 = b2 + ba2 * b1 + ba3 * v3;
        b1 = 2 * v1 - b1;
        b2 = 2 * v2 - b2;
        const y = xin + bg * v1;
        v3 = y - l2;
        v1 = la1 * l1 + la2 * v3;
        v2 = l2 + la2 * l1 + la3 * v3;
        l1 = 2 * v1 - l1;
        l2 = 2 * v2 - l2;
        x[i] = v2;
      }
      st[so] = b1;
      st[so + 1] = b2;
      st[so + 2] = l1;
      st[so + 3] = l2;
    }
    if (this.mute === 'open') return;
    let s1 = st[so + 4], s2 = st[so + 5];
    if (this.mute === 'cup') {
      // a low-pass (Q 0.83) and a little less level: soft and dull
      const a1 = co[9], a2 = co[10], a3 = co[11];
      for (let i = 0; i < m; i++) {
        const v3 = x[i] - s2;
        const v1 = a1 * s1 + a2 * v3;
        const v2 = s2 + a2 * s1 + a3 * v3;
        s1 = 2 * v1 - s1;
        s2 = 2 * v2 - s2;
        x[i] = v2 * CUP_GAIN;
      }
    } else if (this.mute === 'harmon') {
      // a high-pass that takes the body away, then a strong narrow resonance: the energy gathered between 1.5 and 2.5 kHz
      const a1 = co[9], a2 = co[10], a3 = co[11];
      const r1 = co[12], r2 = co[13], r3 = co[14];
      const rg = (HARMON_GAIN - 1) / HARMON_Q;
      let t1 = st[so + 6], t2 = st[so + 7];
      for (let i = 0; i < m; i++) {
        const xin = x[i];
        let v3 = xin - s2;
        let v1 = a1 * s1 + a2 * v3;
        let v2 = s2 + a2 * s1 + a3 * v3;
        s1 = 2 * v1 - s1;
        s2 = 2 * v2 - s2;
        const hp = xin - 1.414 * v1 - v2;
        v3 = hp - t2;
        v1 = r1 * t1 + r2 * v3;
        v2 = t2 + r2 * t1 + r3 * v3;
        t1 = 2 * v1 - t1;
        t2 = 2 * v2 - t2;
        x[i] = (hp + rg * v1) * HARMON_OUT;
      }
      st[so + 6] = t1;
      st[so + 7] = t2;
    } else {
      // the plunger: a resonant low-pass whose coefficients ramp sample by sample between the control steps (no zipper)
      const wc = this.wahCo;
      const wp = this.wahPrev;
      let a1 = wp[0], a2 = wp[1], a3 = wp[2], g = wp[3];
      let ci = 0;
      for (let c0 = 0; c0 < m; c0 += CH) {
        const e = Math.min(m, c0 + CH);
        ci++;
        const t = ci * 4;
        const inv = 1 / (e - c0);
        const d1 = (wc[t] - a1) * inv, d2 = (wc[t + 1] - a2) * inv, d3 = (wc[t + 2] - a3) * inv, dg = (wc[t + 3] - g) * inv;
        for (let i = c0; i < e; i++) {
          a1 += d1;
          a2 += d2;
          a3 += d3;
          g += dg;
          const v3 = x[i] - s2;
          const v1 = a1 * s1 + a2 * v3;
          const v2 = s2 + a2 * s1 + a3 * v3;
          s1 = 2 * v1 - s1;
          s2 = 2 * v2 - s2;
          x[i] = v2 * g;
        }
      }
      if (so === 8 || this.nPlayers === 1 || this.params.spread === 0) {
        wp[0] = a1;
        wp[1] = a2;
        wp[2] = a3;
        wp[3] = g;
      }
    }
    st[so + 4] = s1;
    st[so + 5] = s2;
  }

  /** Fills envBuf[o .. o + m) from the note's envelope (the attack bent by swell()); returns the index where it ended, or -1. */
  private fillEnv(v: Note, o: number, m: number): number {
    const tmp = this.envTmp;
    const env = this.envBuf;
    if (o === 0 && !v.attacking) return v.env.fill(env, m); // straight into the buffer
    const idle = v.env.fill(tmp, m);
    if (v.attacking) {
      for (let i = 0; i < m; i++) {
        const e = tmp[i];
        if (v.attacking) {
          env[o + i] = swell(e);
          if (e >= 1) v.attacking = false;
        } else env[o + i] = e;
      }
    } else for (let i = 0; i < m; i++) env[o + i] = tmp[i];
    return idle >= 0 ? o + idle : -1;
  }

  private renderNote(v: Note, n: number, mono: boolean): void {
    const p = this.params;
    const sr = this.sr;
    const env = this.envBuf;
    // ── the amplitude envelope, with a {stac} note's own end inside the block ──
    let idle: number;
    const sAt = v.stopAt >= 0 ? v.stopAt - v.age : -1;
    if (sAt >= 0 && sAt < n) {
      idle = sAt > 0 ? this.fillEnv(v, 0, sAt) : -1;
      this.endNote(v, sAt);
      if (idle < 0) idle = this.fillEnv(v, sAt, n - sAt);
      else env.fill(0, sAt, n);
    } else idle = this.fillEnv(v, 0, n);
    let end = idle >= 0 ? idle : n;
    // ── the fall / doit: the level fades as 1 - x^2 while the pitch moves (below, per control step) ──
    const fallN0 = v.fallN;
    const fallFrom = v.fallFrom;
    if (v.fallDir !== 0) {
      let k = v.fallN;
      const st = v.fallStep;
      let x = 0;
      for (let i = fallFrom; i < end; i++) {
        x = k * st;
        if (x >= 1) {
          end = i;
          break;
        }
        env[i] *= 1 - x * x;
        k++;
      }
      v.fallN = k;
      v.fallFrom = 0;
      if (k * st >= 1) {
        idle = end;
        v.env.kill();
      }
    }
    // ── per sample: the note's index (following the envelope, with the blat) and level, smoothed; the breath ──
    const hd = this.hd;
    const ib = this.ib;
    const am = this.am;
    const iT = v.iT * hd.index * p.bright;
    const gT = v.gT;
    const kS = this.kSm;
    let iS = v.iS;
    let gS = v.gS;
    // the blat's two exponentials are flushed to zero once they no longer matter (decaying on, they would reach the denormal range, which
    // is slow: a third of the instrument's time), and the level and index snap to their targets once within 1e-9: sample by sample, so
    // that it happens on the same sample however the song is cut into blocks
    let e1 = v.e1;
    let e2 = v.e2;
    const k1 = v.k1;
    const k2 = v.k2;
    const B = v.blatB;
    const bk = BREATH_K * p.breath * hd.breath;
    const pb = this.preB;
    let nz = v.nz;
    // the steady part of a note (no blat left, the level and index where they were going): a shorter loop
    if (e1 === 0 && e2 === 0 && iS === iT && gS === gT) {
      // (the same expressions as the loop below, which they equal exactly when the blat is over and nothing moves)
      for (let i = 0; i < end; i++) {
        const e = env[i];
        let x = iS * e;
        if (x > I_KNEE) {
          const u = (x - I_KNEE) * (1 / (I_MAX - I_KNEE));
          x = I_KNEE + (I_MAX - I_KNEE) * (u >= 3 ? 1 : (u * (27 + u * u)) / (27 + 9 * u * u));
        }
        ib[i] = x;
        am[i] = gS * e;
      }
      if (bk > 0) {
        for (let i = 0; i < end; i++) {
          nz ^= nz << 13;
          nz ^= nz >>> 17;
          nz ^= nz << 5;
          pb[i] += nz * 4.656612875245797e-10 * bk * am[i];
        }
      }
    } else for (let i = 0; i < end; i++) {
      const e = env[i];
      e1 *= k1;
      if (e1 < 1e-9) e1 = 0;
      e2 *= k2;
      if (e2 < 1e-9) e2 = 0;
      iS += (iT - iS) * kS;
      if (Math.abs(iT - iS) < 1e-9) iS = iT;
      gS += (gT - gS) * kS;
      if (Math.abs(gT - gS) < 1e-9) gS = gT;
      const bl = B * (e1 - e2);
      let x = iS * e * (1 + bl);
      if (x > I_KNEE) {
        const u = (x - I_KNEE) * (1 / (I_MAX - I_KNEE));
        x = I_KNEE + (I_MAX - I_KNEE) * (u >= 3 ? 1 : (u * (27 + u * u)) / (27 + 9 * u * u));
      }
      ib[i] = x;
      const a = gS * e;
      am[i] = a;
      if (bk > 0) {
        nz ^= nz << 13;
        nz ^= nz >>> 17;
        nz ^= nz << 5;
        pb[i] += nz * 4.656612875245797e-10 * bk * a * (1 + 2 * bl);
      }
    }
    v.nz = nz;
    v.e1 = e1;
    v.e2 = e2;
    v.iS = iS;
    v.gS = gS;
    // ── the note's pitch per control step: glide, bend, the fall ──
    const stBase = this.stBase;
    let ci = 0;
    for (let c0 = 0; c0 < end; c0 += CH, ci++) {
      const m = Math.min(CH, end - c0);
      if (v.glideK < 1) {
        v.slideNote += (v.note - v.slideNote) * (1 - Math.pow(1 - v.glideK, m));
        if (Math.abs(v.note - v.slideNote) < 1e-4) {
          v.slideNote = v.note;
          v.glideK = 1;
        }
      } else v.slideNote = v.note;
      let semis = v.slideNote + p.bend;
      if (v.fallDir !== 0 && c0 + m > fallFrom) {
        const x = Math.min(1, (fallN0 + Math.max(0, c0 + m * 0.5 - fallFrom)) * v.fallStep);
        semis += v.fallDir * v.fallDepth * x * Math.sqrt(x); // accelerating: x^1.5
      }
      stBase[ci] = semis;
    }
    // ── the players ──
    const vibK = p.vibDepth / 100;
    const h = p.human;
    const N = this.nPlayers * this.octs.length;
    const L = this.preL;
    const R = this.preR;
    const T = SINS;
    const M = MODS;
    const ens = p.ensemble / 100;
    const scoopOn = v.scoopOn;
    const HIGH_DT = this.highDt;
    for (let s = 0; s < N; s++) {
      let ph = v.ph[s];
      let pg = v.pg[s];
      const mo = v.mo[s];
      const pgInc = v.pgInc[s];
      const lvl = v.lvl[s];
      const ix = v.idx[s] * INV_TAU;
      let d = v.delay[s];
      let vp = v.vibPh[s];
      const vr = p.vibRate * (1 + 0.08 * h * v.vibMul[s]);
      const vd = vibK * (1 + 0.2 * h * v.vibDep[s]);
      const ang = (v.pan[s] * p.spread + 1) * 0.125;
      const gl = sinCyc(ang + 0.25) * lvl;
      const gr = sinCyc(ang) * lvl;
      const base = v.oct[s] + ens * v.det[s];
      const st0 = v.start[s];
      let cj = 0;
      for (let c0 = 0; c0 < end; c0 += CH, cj++) {
        const m = Math.min(CH, end - c0);
        const dtS = m / sr;
        // vibrato (fading in after vibDelay) and drift
        vp += vr * dtS;
        vp -= Math.floor(vp);
        const vibFade = vibK > 0 ? clamp(((v.vibAge + c0) / sr - p.vibDelay) / 0.3, 0, 1) : 0;
        let dp = v.drPh[s] + v.drRate[s] * dtS;
        if (dp >= 1) {
          dp -= 1;
          v.drA[s] = v.drB[s];
          let x = v.rs[s];
          x ^= x << 13;
          x ^= x >>> 17;
          x ^= x << 5;
          v.rs[s] = x;
          v.drB[s] = x * 4.656612875245797e-10;
        }
        v.drPh[s] = dp;
        if (d >= m) {
          d -= m;
          continue;
        }
        let i = c0 + d;
        d = 0;
        let semis = stBase[cj] + base + 0.05 * h * (v.drA[s] + (v.drB[s] - v.drA[s]) * dp * dp * (3 - 2 * dp));
        if (vibFade > 0) semis += vd * vibFade * sinCyc(vp);
        if (scoopOn) {
          const ageP = (v.age + c0 - st0) / sr;
          if (ageP < v.scT[s]) semis -= v.scD[s] * (1 - smoothstep(ageP / v.scT[s]));
        }
        const dt = Math.min(0.45, stepOf(semis, sr));
        // high notes are less bright: above HIGH_HZ the index shrinks with the pitch (the harmonics stay clear of the top)
        const hiK = dt > HIGH_DT ? HIGH_DT / dt : 1;
        const kp = ix * hiK;
        const e = c0 + m;
        if (pg < 1) {
          // a late player fading in (the first few ms of its note): the general loop
          for (; i < e; i++) {
            pg += pgInc;
            if (pg > 1) pg = 1;
            ph += dt;
            if (ph >= 1) ph -= 1;
            const xs = ph * 4096 + mo;
            const ii = xs | 0;
            const j = (ii & 4095) << 1;
            const md = M[j] + (xs - ii) * M[j + 1];
            const x = ph + 8 + ib[i] * kp * pg * md;
            const xs2 = (x - (x | 0)) * 4096;
            const i2 = xs2 | 0;
            const j2 = i2 << 1;
            const y = (T[j2] + (xs2 - i2) * T[j2 + 1]) * am[i] * pg;
            L[i] += y * gl;
            if (!mono) R[i] += y * gr;
          }
        } else if (mono) {
          for (; i < e; i++) {
            ph += dt;
            if (ph >= 1) ph -= 1;
            // the modulator, at the carrier's frequency, with its feedback (a table of values and slopes, read by phase)
            const xs = ph * 4096 + mo;
            const ii = xs | 0;
            const j = (ii & 4095) << 1;
            const md = M[j] + (xs - ii) * M[j + 1];
            // the carrier
            const x = ph + 8 + ib[i] * kp * md;
            const xs2 = (x - (x | 0)) * 4096;
            const i2 = xs2 | 0;
            const j2 = i2 << 1;
            L[i] += (T[j2] + (xs2 - i2) * T[j2 + 1]) * am[i] * gl;
          }
        } else {
          for (; i < e; i++) {
            ph += dt;
            if (ph >= 1) ph -= 1;
            const xs = ph * 4096 + mo;
            const ii = xs | 0;
            const j = (ii & 4095) << 1;
            const md = M[j] + (xs - ii) * M[j + 1];
            const x = ph + 8 + ib[i] * kp * md;
            const xs2 = (x - (x | 0)) * 4096;
            const i2 = xs2 | 0;
            const j2 = i2 << 1;
            const y = (T[j2] + (xs2 - i2) * T[j2 + 1]) * am[i];
            L[i] += y * gl;
            R[i] += y * gr;
          }
        }
      }
      v.ph[s] = ph;
      v.pg[s] = pg;
      v.delay[s] = d;
      v.vibPh[s] = vp;
    }
    v.age += n;
    v.vibAge += n;
    if (idle >= 0) {
      v.active = false;
      v.gate = false;
      v.fallDir = 0;
      if (idle > this.endAt) this.endAt = idle;
    }
  }
}

// the mutes
/** The cup: a low-pass at this frequency and a little less level. */
const CUP_HZ = 1300;
const CUP_GAIN = 0.7;
/** The harmon: a high-pass, then a resonance of HARMON_GAIN at HARMON_HZ with a Q of HARMON_Q, and an output gain. */
const HARMON_HP = 1100;
const HARMON_HZ = 1900;
const HARMON_Q = 2.5;
const HARMON_GAIN = 4;
const HARMON_OUT = 0.6;
/** The plunger: a resonant low-pass (Q 2) from PLUNGER_LO (closed) to PLUNGER_LO * PLUNGER_SPAN (open). */
const PLUNGER_LO = 350;
const PLUNGER_SPAN = 10;
const PLUNGER_Q = 2;

// ─────────────────────────────────────────────────────────────────────────────
// presets
// ─────────────────────────────────────────────────────────────────────────────

export const BRASS_PRESETS: Record<string, PresetDef> = {
  trumpet: {
    doc: 'A solo trumpet, bright and direct: tunes and fanfares, G3 to C6. Legato: `~` slurs a note into the next without a new attack.',
    opts: { level: -3, horn: 'trumpet', players: 1, mode: 'legato', bright: 1, blat: 1, attack: 0.025, decay: 0.25, sustain: 0.8, release: 0.1, vibDepth: 14, vibRate: 5.5, vibDelay: 0.35, scoop: 0.4, breath: 0.15, human: 0.5 },
  },
  'trumpet-section': {
    doc: 'Three trumpets in unison: stabs, riffs, falls (`{fall}`). Chords too. G3 to C6.',
    opts: { level: -2, horn: 'trumpet', players: 3, bright: 1.1, blat: 1.2, attack: 0.02, decay: 0.2, sustain: 0.75, release: 0.1, ensemble: 9, spread: 0.6, scatter: 12, vibDepth: 8, vibRate: 5.5, vibDelay: 0.5, scoop: 0.5, breath: 0.15, human: 0.6 },
  },
  'muted-trumpet': {
    doc: 'A harmon mute: soft, breathy, close, a slow late vibrato, mono legato: the noir soloist. A3 to A5.',
    opts: { level: -4.5, horn: 'trumpet', mute: 'harmon', players: 1, mode: 'legato', glide: 0.05, bright: 0.8, blat: 0.5, attack: 0.04, decay: 0.3, sustain: 0.85, release: 0.15, vibDepth: 18, vibRate: 4.8, vibDelay: 0.6, scoop: 0.6, breath: 0.5, human: 0.5 },
  },
  trombone: {
    doc: 'A solo trombone: darker, a slower attack, long slides (`~`). E2 to C5.',
    opts: { level: -2.5, horn: 'trombone', players: 1, mode: 'legato', glide: 0.18, bright: 0.9, blat: 0.9, attack: 0.05, decay: 0.3, sustain: 0.85, release: 0.15, vibDepth: 10, vibRate: 5, vibDelay: 0.5, scoop: 0.5, breath: 0.2, human: 0.5 },
  },
  'trombone-section': {
    doc: 'Three trombones: low stabs and held chords. E2 to G4.',
    opts: { level: -7, horn: 'trombone', players: 3, bright: 0.95, blat: 1, attack: 0.04, decay: 0.3, sustain: 0.8, release: 0.15, ensemble: 8, spread: 0.6, scatter: 15, vibDepth: 6, vibRate: 5, vibDelay: 0.6, scoop: 0.5, breath: 0.2, human: 0.6 },
  },
  'horn-section': {
    doc: 'The ska and soul section: three trumpets with trombones an octave under them (`octaves: [0, -12]`): riffs, stabs with falls. Write it G3 to G5.',
    opts: { level: 0, horn: 'trumpet', players: 3, octaves: [0, -12], bright: 1.1, blat: 1.2, attack: 0.02, decay: 0.2, sustain: 0.75, release: 0.1, ensemble: 9, spread: 0.7, scatter: 12, vibDepth: 6, vibRate: 5.5, vibDelay: 0.5, scoop: 0.5, breath: 0.15, human: 0.6 },
  },
  'french-horn': {
    doc: 'One french horn: mellow, a slow attack, far away: a calm theme. C3 to F5.',
    opts: { level: -2.5, horn: 'french', players: 1, mode: 'legato', glide: 0.06, bright: 1, blat: 0.5, attack: 0.09, decay: 0.4, sustain: 0.9, release: 0.35, vibDepth: 5, vibRate: 5, vibDelay: 0.8, scoop: 0.3, breath: 0.2, human: 0.5 },
  },
  'horns-epic': {
    doc: 'Four french horns in unison, wide: the theme over a storm. Lines and open fifths, C3 to F5.',
    opts: { level: -1.5, horn: 'french', players: 4, bright: 1.1, blat: 0.8, attack: 0.12, decay: 0.5, sustain: 0.9, release: 0.6, ensemble: 10, spread: 1, scatter: 20, vibDepth: 5, vibRate: 5, vibDelay: 0.8, scoop: 0.3, breath: 0.2, human: 0.6 },
  },
  tuba: {
    doc: 'A tuba: low, round and short: the oom of an oom-pah (short notes on the beat), and slow bass lines. F1 to F3, one note at a time.',
    opts: { level: 2, horn: 'tuba', players: 1, mode: 'mono', bright: 1, blat: 0.8, attack: 0.03, decay: 0.25, sustain: 0.6, release: 0.1, vibDepth: 0, scoop: 0.3, breath: 0.2, human: 0.5 },
  },
  'plunger-trumpet': {
    doc: 'A trumpet with a plunger: automate `wah` (0 closed, 1 open; set `wahLfo: 0` first), or leave its slow default LFO (a wah every two beats), for a talking, comic line. G3 to C6.',
    opts: { level: -2, horn: 'trumpet', mute: 'plunger', players: 1, mode: 'legato', wah: 0.5, wahLfo: 0.5, wahRate: 0.5, bright: 1, blat: 1, attack: 0.03, decay: 0.25, sustain: 0.8, release: 0.1, vibDepth: 10, vibRate: 5.5, vibDelay: 0.4, scoop: 0.6, breath: 0.15, human: 0.5 },
  },
};
