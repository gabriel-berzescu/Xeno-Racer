/**
 * The voice: a formant singing synthesiser, wordless singers. Choirs, a solo singer, the vocal chops of melodic dubstep, the gang shouts
 * of punk and a robot. Vowels, not words.
 *
 *   per singer: a band-limited glottal pulse train (with vibrato, drift, jitter, shimmer, a scoop, a late start) and aspiration noise
 *   that is strongest while the glottis is open  ->  summed per note into a left and a right source  ->  spectral tilt (`tension`)
 *   ->  amplitude envelope  ->  five parallel formant resonators (the vocal tract, from the standard tables for the voice type and
 *   vowel)  ->  drive  ->  out.
 *
 * The singers of a note are summed before the filters, so the filters cost per note, not per singer; in 'poly' mode the notes that use
 * the instrument's own vowel (no vowel of their own, no `vowelEnv`) also share one vocal tract, so a choir chord costs one tract.
 *
 * The source: each singer is a band-limited pulse train with a flat spectrum, one pulse per glottal closure (the cubic B-spline over four
 * samples, the derivative of the four-sample BLEP step, placed at the exact fractional time; between closures a singer costs nothing, so
 * the loop jumps from one to the next). Two one-pole low-passes give the summed pulses the spectral tilt of a glottal pulse: -6 dB per
 * octave from a corner at the fundamental (lax: a wide pulse) to three times it (pressed: a narrow one), and another -6 dB per octave above
 * a second corner from 900 Hz (lax) to 6 kHz (pressed). The vocal tract: a resonant low-pass for the first formant (flat below it, as a
 * real tract is, so that the fundamental of a low voice keeps its weight) and band-passes for the other four, all in parallel, each with a
 * peak gain of its level in the table.
 * Parameters are listed in VOICE_SPECS, presets in VOICE_PRESETS.
 */
import { ANTI_DENORMAL, TAU, clamp as clampI, dbToLin, sinCyc as sinCycI, smoothstep as smoothstepI, tanh3 as tanh3I } from '../dsp/core';
import { Adsr } from '../dsp/env';
import { BLOCK, Ctx, FLAG, Instrument, ParamBase, ParamSpecs, PresetDef, pickWord, resolveOpts } from '../instrument';

// Module-local copies of the helpers the hot loops use: under a module transform that turns every use of an import into a property read
// (vitest's), a per-sample import costs as much as the loop around it.
const clamp = clampI;
const sinCyc = sinCycI;
const smoothstep = smoothstepI;
const tanh3 = tanh3I;
const DENORMAL = ANTI_DENORMAL;

export const VOICE_SPECS = {
  level: { default: 0, min: -40, max: 24, unit: 'dB', doc: 'Trim in dB on top of the preset\'s calibrated loudness (0 = as calibrated; the fader is the channel\'s `gain` in the mix).' },
  vowel: { default: 2, min: 0, max: 4, doc: 'The vowel: 0 oo, 1 oh, 2 ah, 3 eh, 4 ee (back to front, so that a sweep is one movement of the mouth); values in between interpolate between neighbours. Automatable without clicks. A vowel articulation on a note (`{ee}`) overrides it for that note.' },
  formantShift: { default: 0, min: -12, max: 12, unit: 'semitones', doc: 'Moves all formants together: the size of the head (+ smaller and brighter, the pitched-up vocal of a chop; - bigger and darker).' },
  tension: { default: 0.5, min: 0, max: 1, doc: 'The voice from lax and breathy (0: a wide glottal pulse, a steep spectral tilt, more aspiration) to pressed and bright (1: a narrow pulse, a flat tilt).' },
  breath: { default: 0.15, min: 0, max: 1, doc: 'Aspiration: noise, strongest while the glottis is open, high-passed, through the formants.' },
  human: { default: 0.6, min: 0, max: 1, doc: 'Scales everything random: the singers\' different vibrato rates and phases, the slow pitch drift, the cycle-to-cycle jitter and shimmer, the late starts (`scatter`), the spread of the scoops. 0 is a machine.' },
  ensemble: { default: 12, min: 0, max: 60, unit: 'cents', doc: 'Detune of the singers of a note: the outermost are this many cents sharp and flat.' },
  spread: { default: 0.7, min: 0, max: 1, doc: 'Stereo spread of the singers of a note (0 all in the centre, 1 the outermost hard left and right).' },
  scatter: { default: 15, min: 0, max: 80, unit: 'ms', doc: 'In an ensemble every singer but the first starts up to this much late (scaled by `human`).' },
  vibDepth: { default: 20, min: 0, max: 100, unit: 'cents', doc: 'Vibrato depth (fades in after `vibDelay`).' },
  vibRate: { default: 5.5, min: 0.5, max: 12, unit: 'Hz', doc: 'Vibrato speed (each singer a little different, by `human`).' },
  vibDelay: { default: 0.3, min: 0, max: 3, unit: 's', doc: 'Time before the vibrato starts; it then fades in over 0.3 s.' },
  scoop: { default: 0.4, min: 0, max: 5, unit: 'semitones', doc: 'Every new note scoops up into its pitch from this far below, in 60 to 120 ms (a tied note glides instead).' },
  vowelEnv: { default: 0, min: -4, max: 4, doc: 'Vowel movement at the start of every note: how many vowel steps away from its vowel the note starts (+ towards ee, - towards oo); it glides to its vowel in `vowelTime`. The "wah" of a chop.' },
  vowelTime: { default: 0.08, min: 0.005, max: 2, unit: 's', curve: 'exp', doc: 'How long the vowel movement of `vowelEnv` takes (and the glide between the vowels of tied notes).' },
  vowelLfo: { default: 0, min: 0, max: 2, doc: 'Depth of a vowel LFO in vowel steps: a pad that talks.' },
  vowelRate: { default: 0.25, min: 0.0625, max: 8, unit: 'cycles/beat', curve: 'exp', doc: 'Speed of the vowel LFO, locked to the tempo (0.25 = one cycle per 4/4 bar).' },
  onsetLevel: { default: 1, min: 0, max: 2, doc: 'Level of the onset (the breath of an `h` onset, the burst of a `hard` one).' },
  attack: { default: 0.05, min: 0.001, max: 8, unit: 's', doc: 'Amplitude attack.' },
  decay: { default: 0.3, min: 0.01, max: 8, unit: 's', doc: 'Amplitude decay to the sustain level.' },
  sustain: { default: 0.9, min: 0, max: 1, doc: 'Amplitude sustain level (0 = a short note that dies away on its own: a chop).' },
  release: { default: 0.3, min: 0.01, max: 10, unit: 's', doc: 'Amplitude release after the note ends.' },
  glide: { default: 0, min: 0, max: 2, unit: 's', doc: 'Portamento time in mono / legato modes (a slid note always glides, at least 60 ms).' },
  drive: { default: 0, min: 0, max: 30, unit: 'dB', doc: 'Saturation after the formants (shouts).' },
  bend: { default: 0, min: -24, max: 24, unit: 'semitones', doc: 'Pitch bend of the whole instrument.' },
  overtone: { default: 8, min: 4, max: 16, doc: 'Overtone singing: the harmonic number the whistle resonance sits on (automate it with steps to play the whistle tune; between whole numbers it sits between two harmonics and fades).' },
  whistle: { default: 0, min: 0, max: 1, doc: 'Overtone singing: the level of one very narrow, strong resonance at harmonic `overtone` (0 = off; the `throat` preset sets 1).' },
  velAmp: { default: 0.5, min: 0, max: 1, doc: 'How much velocity changes the loudness.' },
} satisfies ParamSpecs;

export type VoiceType = 'soprano' | 'alto' | 'tenor' | 'bass';
export type VoiceOnset = 'soft' | 'h' | 'hard';

export interface VoiceOpts {
  preset?: string;
  /** Singers per note, 1..8 (default 1). */
  singers?: number;
  /** The formant table: 'soprano', 'alto' (default), 'tenor' or 'bass'. */
  voiceType?: VoiceType;
  /** 'poly' (default: choirs), 'mono' or 'legato' (a soloist: one note at a time, glide, slides tie). */
  mode?: 'poly' | 'mono' | 'legato';
  /** How a new note starts: 'soft' (the voicing fades in), 'h' (breath before the voice) or 'hard' (a short burst: a "t" or "d"). */
  onset?: VoiceOnset;
  /** Polyphony in poly mode (default 8). */
  voices?: number;
  name?: string;
  [param: string]: unknown;
}

const STRUCT = ['singers', 'voiceType', 'mode', 'onset', 'voices'] as const;
export const VOICE_TYPES = ['soprano', 'alto', 'tenor', 'bass'] as const;
/** The vowels of the `vowel` axis, in order, and the hum. A vowel articulation `{oo}` .. `{ee}` is index 0..4, `{mm}` is 5. */
export const VOWELS = ['oo', 'oh', 'ah', 'eh', 'ee', 'mm'] as const;

// ── the formant tables ──────────────────────────────────────────────────────
// Frequencies (Hz), bandwidths (Hz) and levels (dB) of five formants for each voice type and vowel: the standard singing-voice table
// (the one in the Csound manual's appendix, after Peterson and Barney and the singing measurements of Sundberg). Vowels in the order of
// the axis: oo (u), oh (o), ah (a), eh (e), ee (i). The sixth row, mm, is the hum (the nasal murmur, mouth closed): a low first formant
// 6 dB under an open vowel's and everything above it far down (and the source's upper tilt corner falls to 350 Hz: a closed mouth radiates
// little at the top).

interface FormantRow {
  f: number[];
  b: number[];
  a: number[];
}
const row = (f: number[], a: number[], b: number[]): FormantRow => ({ f, a, b });

export const FORMANT_TABLE: Record<VoiceType, FormantRow[]> = {
  soprano: [
    row([325, 700, 2700, 3800, 4950], [0, -16, -35, -40, -60], [50, 60, 170, 180, 200]),
    row([450, 800, 2830, 3800, 4950], [0, -11, -22, -22, -50], [70, 80, 100, 130, 135]),
    row([800, 1150, 2900, 3900, 4950], [0, -6, -32, -20, -50], [80, 90, 120, 130, 140]),
    row([350, 2000, 2800, 3600, 4950], [0, -20, -15, -40, -56], [60, 100, 120, 150, 200]),
    row([270, 2140, 2950, 3900, 4950], [0, -12, -26, -26, -44], [60, 90, 100, 120, 120]),
    row([300, 700, 2700, 3800, 4950], [-6, -45, -60, -65, -75], [60, 60, 170, 180, 200]),
  ],
  alto: [
    row([325, 700, 2530, 3500, 4950], [0, -12, -30, -40, -64], [50, 60, 170, 180, 200]),
    row([450, 800, 2830, 3500, 4950], [0, -9, -16, -28, -55], [70, 80, 100, 130, 135]),
    row([800, 1150, 2800, 3500, 4950], [0, -4, -20, -36, -60], [80, 90, 120, 130, 140]),
    row([400, 1600, 2700, 3300, 4950], [0, -24, -30, -35, -60], [60, 80, 120, 150, 200]),
    row([350, 1700, 2700, 3700, 4950], [0, -20, -30, -36, -60], [50, 100, 120, 150, 200]),
    row([280, 700, 2530, 3500, 4950], [-6, -45, -60, -65, -75], [60, 60, 170, 180, 200]),
  ],
  tenor: [
    row([350, 600, 2700, 2900, 3300], [0, -20, -17, -14, -26], [40, 60, 100, 120, 120]),
    row([400, 800, 2600, 2800, 3000], [0, -10, -12, -12, -26], [40, 80, 100, 120, 120]),
    row([650, 1080, 2650, 2900, 3250], [0, -6, -7, -8, -22], [80, 90, 120, 130, 140]),
    row([400, 1700, 2600, 3200, 3580], [0, -14, -12, -14, -20], [70, 80, 100, 120, 120]),
    row([290, 1870, 2800, 3250, 3540], [0, -15, -18, -20, -30], [40, 90, 100, 120, 120]),
    row([260, 600, 2700, 2900, 3300], [-6, -45, -55, -60, -70], [60, 60, 100, 120, 120]),
  ],
  bass: [
    row([350, 600, 2400, 2675, 2950], [0, -20, -32, -28, -36], [40, 80, 100, 120, 120]),
    row([400, 750, 2400, 2600, 2900], [0, -11, -21, -20, -40], [40, 80, 100, 120, 120]),
    row([600, 1040, 2250, 2450, 2750], [0, -7, -9, -9, -20], [60, 70, 110, 120, 130]),
    row([400, 1620, 2400, 2800, 3100], [0, -12, -9, -12, -18], [40, 80, 100, 120, 120]),
    row([250, 1750, 2600, 3050, 3340], [0, -30, -16, -22, -28], [60, 90, 100, 120, 120]),
    row([240, 600, 2400, 2675, 2950], [-6, -45, -55, -60, -70], [60, 80, 100, 120, 120]),
  ],
};

/** The table in the form the filters use: ln(frequency), bandwidth, level in nepers (dB * ln(10) / 20), six rows of five. */
function packTable(t: FormantRow[]): Float64Array {
  const o = new Float64Array(6 * 15);
  t.forEach((r, i) => {
    for (let k = 0; k < 5; k++) {
      o[i * 15 + k] = Math.log(r.f[k]);
      o[i * 15 + 5 + k] = r.b[k];
      o[i * 15 + 10 + k] = (r.a[k] * Math.LN10) / 20;
    }
  });
  return o;
}
const PACKED: Record<VoiceType, Float64Array> = {
  soprano: packTable(FORMANT_TABLE.soprano),
  alto: packTable(FORMANT_TABLE.alto),
  tenor: packTable(FORMANT_TABLE.tenor),
  bass: packTable(FORMANT_TABLE.bass),
};

/**
 * Signs of the five formant outputs: the band-passes all the same, as in the FOF / CHANT synthesis the table was made for (alternating signs,
 * Klatt's choice for his own parallel branch, made neighbouring resonances cancel outside each pair and put false peaks between the formants:
 * up to 355 % off the table's F2 for the tenor's and the bass's "oo", against 3.8 % at worst with one sign). The first formant is a low-pass,
 * whose phase runs on to -180 degrees above its peak: with a minus sign it is in phase with F2 at F2's peak instead of cancelling it.
 */
const SIGN = [-1, 1, 1, 1, 1];
/** Formant tuning: the first formant stays at least this far above the fundamental. */
const F1_TUNE = 1.1;
/** Bandwidths widen with the pitch: this fraction of f0, added in quadrature. */
const BW_F0 = 0.25;
/** The corner of the DC blocker in front of the tract (Hz). */
const DC_HZ = 12;

// ── constants ───────────────────────────────────────────────────────────────

const MAXS = 8;
/** Control rate: pitches, filter coefficients and vowels are updated every CH samples. */
const CH = 16;
/** Samples a note's own vocal tract rings on after its envelope has ended (the formants ring for 10-20 ms). */
const TAIL = 1536;
/** Time constant of the smoothing of `vowel`, `formantShift` and `overtone` (a step in an automation glides instead of clicking). */
const SMOOTH_S = 0.015;
/** Source gain: the band-limited pulse train scaled so that a preset lands near its target before its `level` trim. */
const SRC_K = 160;
/** Aspiration gain at `breath` 1. */
const ASP_K = 100;
/** The breath of an 'h' onset and the burst of a 'hard' one. */
const H_K = 15;
const BURST_K = 75;
/** Burst decay (s) of a hard onset. */
const BURST_TAU = 0.004;
/** Gain into the drive (the tract's output is about 1 at a preset's calibrated level, before OUT_K). */
const DRIVE_IN = 0.5;
/** Output gain. */
const OUT_K = 0.1;
/** The whistle resonance of overtone singing: its gain and how far down the other formants go at `whistle` 1. */
const WHISTLE_K = 5;
const WHISTLE_DUCK = 0.2;

function hashRand(i: number): number {
  let x = Math.imul(i | 0, 0x9e3779b1);
  x ^= x >>> 15;
  x = Math.imul(x, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return ((x >>> 0) / 4294967296) * 2 - 1;
}

/** Fast 2^(x / 12) * 440 / sr: the phase step of a MIDI pitch. */
function stepOf(semis: number, sr: number): number {
  return (440 * Math.exp(((semis - 69) * Math.LN2) / 12)) / sr;
}

/**
 * Writes the coefficients of the five formant resonators (TPT state-variable band-passes) for a vowel position into `co` (a1, a2, a3 and the
 * output gain of each, 20 numbers): `pos` on the axis 0..4, `closed` 0..1 towards the hum, `shift` the frequency factor of formantShift,
 * `g` an overall gain, `f0` the pitch the tract sings: as singers do, the first formant is tuned up to just above a fundamental that
 * rises past it (the soprano's vowel modification: otherwise a high "ee" would lose its first formant and 15 dB), and every bandwidth
 * widens with the pitch (by a quarter of f0, in quadrature), so that sparse high harmonics do not fall in and out of narrow peaks.
 */
function tractCoefs(tab: Float64Array, pos: number, closed: number, shift: number, g: number, sr: number, f0: number, co: Float64Array): void {
  const p = pos < 0 ? 0 : pos > 4 ? 4 : pos;
  const i0 = p >= 4 ? 3 : Math.floor(p);
  const f = p - i0;
  const o0 = i0 * 15;
  const o1 = o0 + 15;
  const om = 5 * 15;
  const nyq = sr * 0.45;
  for (let k = 0; k < 5; k++) {
    let lnF = tab[o0 + k] + (tab[o1 + k] - tab[o0 + k]) * f;
    let bw = tab[o0 + 5 + k] + (tab[o1 + 5 + k] - tab[o0 + 5 + k]) * f;
    let ln = tab[o0 + 10 + k] + (tab[o1 + 10 + k] - tab[o0 + 10 + k]) * f;
    if (closed > 0) {
      lnF += (tab[om + k] - lnF) * closed;
      bw += (tab[om + 5 + k] - bw) * closed;
      ln += (tab[om + 10 + k] - ln) * closed;
    }
    let F = Math.exp(lnF) * shift;
    bw *= shift;
    if (k === 0 && F < F1_TUNE * f0) F = F1_TUNE * f0;
    bw = Math.sqrt(bw * bw + BW_F0 * BW_F0 * f0 * f0);
    let gain = Math.exp(ln) * g;
    if (F > nyq) {
      gain *= nyq / F; // a formant pushed past the top fades instead of piling up there
      F = nyq;
    }
    if (F < 40) F = 40;
    const kq = Math.max(bw / F, 0.005);
    const gg = Math.tan((Math.PI * F) / sr);
    const a1 = 1 / (1 + gg * (gg + kq));
    co[k * 4] = a1;
    co[k * 4 + 1] = gg * a1;
    co[k * 4 + 2] = gg * gg * a1;
    co[k * 4 + 3] = SIGN[k] * gain * kq; // kq * bp (kq * lp for the first formant): a peak gain of 1
  }
}

/**
 * Runs the vocal tract over u[uo .. uo + m) with state st[so .. so + 12) and writes it into y[0 .. m): a DC blocker (the pulse train has a mean),
 * then the five resonators in parallel. The first is a resonant low-pass (flat below F1, as a real tract is, so that the fundamental of a
 * low voice keeps its weight; 12 dB per octave above), the others band-passes; each has a peak gain of its level.
 */
function runTract(u: Float64Array, uo: number, y: Float64Array, m: number, co: Float64Array, st: Float64Array, so: number, dcR: number): void {
  const a10 = co[0], a20 = co[1], a30 = co[2], g0 = co[3];
  const a11 = co[4], a21 = co[5], a31 = co[6], g1 = co[7];
  const a12 = co[8], a22 = co[9], a32 = co[10], g2 = co[11];
  const a13 = co[12], a23 = co[13], a33 = co[14], g3 = co[15];
  const a14 = co[16], a24 = co[17], a34 = co[18], g4 = co[19];
  let p0 = st[so], q0 = st[so + 1], p1 = st[so + 2], q1 = st[so + 3], p2 = st[so + 4], q2 = st[so + 5];
  let p3 = st[so + 6], q3 = st[so + 7], p4 = st[so + 8], q4 = st[so + 9];
  let dx = st[so + 10], dy = st[so + 11];
  for (let i = 0; i < m; i++) {
    const xin = u[uo + i];
    const x = xin - dx + dcR * dy;
    dx = xin;
    dy = x;
    let v3 = x - q0;
    let v1 = a10 * p0 + a20 * v3;
    let v2 = q0 + a20 * p0 + a30 * v3;
    p0 = 2 * v1 - p0;
    q0 = 2 * v2 - q0;
    let s = g0 * v2;
    v3 = x - q1;
    v1 = a11 * p1 + a21 * v3;
    v2 = q1 + a21 * p1 + a31 * v3;
    p1 = 2 * v1 - p1;
    q1 = 2 * v2 - q1;
    s += g1 * v1;
    v3 = x - q2;
    v1 = a12 * p2 + a22 * v3;
    v2 = q2 + a22 * p2 + a32 * v3;
    p2 = 2 * v1 - p2;
    q2 = 2 * v2 - q2;
    s += g2 * v1;
    v3 = x - q3;
    v1 = a13 * p3 + a23 * v3;
    v2 = q3 + a23 * p3 + a33 * v3;
    p3 = 2 * v1 - p3;
    q3 = 2 * v2 - q3;
    s += g3 * v1;
    v3 = x - q4;
    v1 = a14 * p4 + a24 * v3;
    v2 = q4 + a24 * p4 + a34 * v3;
    p4 = 2 * v1 - p4;
    q4 = 2 * v2 - q4;
    s += g4 * v1;
    y[i] = s;
  }
  st[so] = p0;
  st[so + 1] = q0;
  st[so + 2] = p1;
  st[so + 3] = q1;
  st[so + 4] = p2;
  st[so + 5] = q2;
  st[so + 6] = p3;
  st[so + 7] = q3;
  st[so + 8] = p4;
  st[so + 9] = q4;
  st[so + 10] = dx;
  st[so + 11] = dy;
}

/**
 * runTract while the vowel moves: every coefficient ramps from `from` to `co` over the m samples, so that a formant that moves fast does not
 * step every control period (stepping coefficients put a zipper of highs on a quick vowel change: 14 dB above 8 kHz over any held vowel).
 */
function runTractRamp(u: Float64Array, uo: number, y: Float64Array, m: number, co: Float64Array, from: Float64Array, st: Float64Array, so: number, dcR: number): void {
  let dx = st[so + 10];
  let dy = st[so + 11];
  for (let i = 0; i < m; i++) y[i] = 0;
  const inv = 1 / m;
  for (let k = 0; k < 5; k++) {
    const b = k * 4;
    const a1f = from[b], a2f = from[b + 1], a3f = from[b + 2], gf = from[b + 3];
    const da1 = (co[b] - a1f) * inv, da2 = (co[b + 1] - a2f) * inv, da3 = (co[b + 2] - a3f) * inv, dg = (co[b + 3] - gf) * inv;
    let p = st[so + k * 2];
    let q = st[so + k * 2 + 1];
    let x1 = dx;
    let y1 = dy;
    for (let i = 0; i < m; i++) {
      const t = i + 1;
      const a1 = a1f + da1 * t;
      const a2 = a2f + da2 * t;
      const a3 = a3f + da3 * t;
      const g = gf + dg * t;
      // the DC blocker, run once per formant pass from the same state (cheap, and the same samples every pass)
      const xin = u[uo + i];
      const x = xin - x1 + dcR * y1;
      x1 = xin;
      y1 = x;
      const v3 = x - q;
      const v1 = a1 * p + a2 * v3;
      const v2 = q + a2 * p + a3 * v3;
      p = 2 * v1 - p;
      q = 2 * v2 - q;
      y[i] += g * (k === 0 ? v2 : v1);
    }
    st[so + k * 2] = p;
    st[so + k * 2 + 1] = q;
    if (k === 4) {
      dx = x1;
      dy = y1;
    }
  }
  st[so + 10] = dx;
  st[so + 11] = dy;
}

const ONSET_NONE = 0;
const ONSET_SOFT = 1;
const ONSET_H = 2;
const ONSET_HARD = 3;

/** One sounding note: its singers, its source filters and (when it has a vowel of its own) its own vocal tract. */
class Note {
  active = false;
  gate = false;
  note = 60;
  vel = 0.8;
  age = 0; // samples since the note (not a tied one) started
  vibAge = 0; // seconds since the vibrato started counting (not reset by a tie)
  slideNote = 60;
  glideK = 1;
  id = 0; // which note of the instrument this is (seeds its randomness)
  singers = 1;
  /** true: filtered by its own vocal tract; false: summed into the instrument's shared one. */
  own = false;
  // vowel
  vowelIdx = -1; // -1: the instrument's `vowel`; 0..4 a vowel of its own; 5 the hum
  posOff = 0; // vowel steps the note's vowel starts away from its target, gliding to 0 in vTime
  closedFrom = 0;
  vT = 0; // seconds into the vowel movement
  vTime = 0.08;
  pos = 2; // the vowel position (with the LFO) and closure of the last control step
  posBase = 2; // the same without the LFO: where a tied note's vowel glides from
  closed = 0;
  // articulation
  tensOff = 0;
  breathOff = 0;
  onsetGain = 1;
  onset = ONSET_NONE;
  onsetLen = 0; // samples: the voicing fade-in of a soft or h onset, the breath of an h
  fadeIn = false; // the voicing fades in (a note from silence; a retriggered sounding note keeps its voice and only gets the onset noise)
  scoopDepth = 0;
  scoopTime = 0.09;
  tail = 0; // samples left to ring after the envelope ended (own tract only)
  ended = false;
  // per singer
  readonly ph = new Float64Array(MAXS);
  readonly rs = new Int32Array(MAXS); // xorshift states: the cycle-to-cycle jitter and shimmer
  readonly jit = new Float64Array(MAXS);
  readonly amp = new Float64Array(MAXS);
  readonly det = new Float64Array(MAXS); // detune: ensemble pattern in [-1, 1]
  readonly detR = new Float64Array(MAXS); // and its random part
  readonly lvlR = new Float64Array(MAXS);
  readonly vibMul = new Float64Array(MAXS);
  readonly vibPh = new Float64Array(MAXS);
  readonly vibDep = new Float64Array(MAXS);
  readonly drA = new Float64Array(MAXS);
  readonly drB = new Float64Array(MAXS);
  readonly drPh = new Float64Array(MAXS);
  readonly drRate = new Float64Array(MAXS);
  readonly delay = new Int32Array(MAXS);
  // source filters, per side (6 each): [unused, the two tilt low-passes, the aspiration's high-pass, the burst's two high-passes]
  readonly sf = new Float64Array(12);
  /** The pulses that run past a control step, per side: added to the next. */
  readonly carry = new Float64Array(8);
  nzL = 1;
  nzR = 2;
  nzB = 3;
  // own vocal tract (12 states per side) and the whistle resonance (2 per side)
  readonly tract = new Float64Array(24);
  readonly wst = new Float64Array(4);
  // caches: the tilt coefficients for the last tension and closure, the tract coefficients for the last vowel (recomputed only when they move)
  tKey = NaN;
  fKey = NaN;
  cKey = NaN;
  k1 = 0;
  k2 = 0;
  readonly co = new Float64Array(20);
  readonly coFrom = new Float64Array(20);
  coValid = false; // co holds the coefficients this note's tract used last: a change ramps from them
  readonly wFrom = new Float64Array(4);
  wValid = false;
  coPos = NaN;
  coClosed = NaN;
  coShift = NaN;
  coGain = NaN;
  coF0 = NaN;
  readonly env = new Adsr();
}

export class Voice extends ParamBase<typeof VOICE_SPECS> implements Instrument {
  readonly stereo = true;
  readonly pitches = [0] as const;
  get slides(): 'tie' | 'none' {
    return this.mode === 'poly' ? 'none' : 'tie';
  }
  get monophonic(): boolean {
    return this.mode !== 'poly';
  }
  private readonly sr: number;
  private readonly ctx: Ctx;
  private readonly mode: 'poly' | 'mono' | 'legato';
  private readonly onsetKind: number;
  private readonly nSingers: number;
  readonly voiceType: VoiceType;
  private readonly tab: Float64Array;
  private readonly notes: Note[] = [];
  private readonly held: number[] = [];
  private readonly pendingOff: { at: number; note: number }[] = [];
  private tick = 0;
  private noteCount = 0;
  private readonly seed: number;
  // the ensemble pattern of `singers` singers: detune in [-1, 1] and pan position in [-1, 1]
  private readonly patDet = new Float64Array(MAXS);
  private readonly patPan = new Float64Array(MAXS);
  // smoothed parameters and the vowel LFO, per control step of the current segment
  private vSm: number;
  private fsSm: number;
  private otSm: number;
  private readonly vArr = new Float64Array(BLOCK / CH + 1);
  private readonly fsArr = new Float64Array(BLOCK / CH + 1); // formantShift as a frequency factor
  private readonly otArr = new Float64Array(BLOCK / CH + 1);
  private readonly lfoArr = new Float64Array(BLOCK / CH + 1);
  // the shared vocal tract
  private readonly shTract = new Float64Array(24);
  private sharedTail = 0;
  private readonly shInL = new Float64Array(BLOCK);
  private readonly shInR = new Float64Array(BLOCK);
  private readonly shExL = new Float64Array(BLOCK);
  private readonly shExR = new Float64Array(BLOCK);
  private sharedUsed = false;
  // scratch
  private readonly envBuf = new Float64Array(BLOCK);
  private readonly sL = new Float64Array(CH + 4);
  private readonly sR = new Float64Array(CH + 4);
  private readonly op = new Float64Array(CH);
  private readonly vgE = new Float64Array(CH);
  private readonly aspE = new Float64Array(CH);
  private readonly onA = new Float64Array(CH);
  private readonly bA = new Float64Array(CH);
  private readonly u = new Float64Array(CH);
  private readonly y = new Float64Array(CH);
  private readonly co = new Float64Array(20);
  private readonly coFrom = new Float64Array(20); // the shared tract's coefficients of the step before (ramped from)
  private coValid = false;
  private coPos = NaN;
  private coShift = NaN;
  private coGain = NaN;
  private coF0 = NaN;
  /** The pitch the shared tract is tuned to: the lowest of its notes (Hz). */
  private shF0 = 220;
  private readonly kh: number;
  private readonly dcR: number;
  private readonly kS: number;
  private readonly kb: number;
  private readonly wco = new Float64Array(4);

  constructor(ctx: Ctx, input: VoiceOpts | string | undefined) {
    const o = resolveOpts('voice', VOICE_PRESETS, input ?? 'choir-aah', VOICE_SPECS, STRUCT);
    super('Voice', VOICE_SPECS, o);
    this.ctx = ctx;
    this.sr = ctx.sr;
    this.seed = ctx.seed | 0;
    this.mode = pickWord('voice', 'mode', o.mode, ['poly', 'mono', 'legato'] as const, 'poly');
    this.voiceType = pickWord('voice', 'voiceType', o.voiceType, VOICE_TYPES, 'alto');
    this.tab = PACKED[this.voiceType];
    const onset = pickWord('voice', 'onset', o.onset, ['soft', 'h', 'hard'] as const, 'soft');
    this.onsetKind = onset === 'soft' ? ONSET_SOFT : onset === 'h' ? ONSET_H : ONSET_HARD;
    const ns = o.singers ?? 1;
    if (typeof ns !== 'number' || !Number.isInteger(ns) || ns < 1 || ns > MAXS) throw new Error(`voice: option "singers" is ${String(ns)}: a whole number from 1 to ${MAXS}, please`);
    this.nSingers = ns;
    const nv = this.mode === 'poly' ? (o.voices ?? 8) : 1;
    if (typeof nv !== 'number' || !Number.isInteger(nv) || nv < 1 || nv > 24) throw new Error(`voice: option "voices" is ${String(nv)}: a whole number from 1 to 24, please`);
    for (let i = 0; i < nv; i++) this.notes.push(new Note());
    // the ensemble: pan positions evenly from left to right, the detunes interleaved over them so that each side has flat and sharp singers
    let step = Math.floor(ns / 2) + 1;
    const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
    while (ns > 2 && gcd(step, ns) !== 1) step++;
    for (let i = 0; i < ns; i++) {
      this.patPan[i] = ns === 1 ? 0 : (2 * i) / (ns - 1) - 1;
      const j = (i * step) % ns;
      this.patDet[i] = ns === 1 ? 0 : (2 * j) / (ns - 1) - 1;
    }
    this.kh = 1 - Math.exp((-TAU * 1200) / this.sr); // the aspiration's high-pass corner
    this.kb = 1 - Math.exp((-TAU * 3000) / this.sr); // the burst's: two poles at 3 kHz, so that it rings the upper formants (a "t", not a thump)
    this.dcR = 1 - (TAU * DC_HZ) / this.sr;
    this.kS = 1 - Math.exp(-CH / (SMOOTH_S * this.sr));
    this.vSm = this.params.vowel;
    this.fsSm = this.params.formantShift;
    this.otSm = this.params.overtone;
  }

  // ── events ───────────────────────────────────────────────────────────────

  /** The vowel position a note's vowel aims at (without its movement and the LFO); the hum (closure 1) keeps the instrument's position under it. */
  private targetPos(v: Note): number {
    return v.vowelIdx >= 0 && v.vowelIdx <= 4 ? v.vowelIdx : this.vSm;
  }

  private startNote(v: Note, note: number, vel: number, retrigger: boolean, flags: number): void {
    const p = this.params;
    const sr = this.sr;
    const wasActive = v.active && !v.ended; // a note ringing out its tract after its envelope counts as silent
    const wasHeld = v.gate;
    v.note = note;
    v.vel = vel;
    v.gate = true;
    const vn = (flags & FLAG.VOWEL) >>> 10;
    const prevPos = v.posBase;
    const prevClosed = v.closed;
    v.vowelIdx = vn >= 1 && vn <= 6 ? vn - 1 : -1;
    v.tensOff = flags & FLAG.ACCENT ? 0.35 : flags & FLAG.GHOST ? -0.25 : 0;
    v.breathOff = flags & FLAG.GHOST ? 0.3 : 0;
    v.onsetGain = flags & FLAG.ACCENT ? 1.5 : flags & FLAG.GHOST ? 0.5 : 1;
    v.vTime = p.vowelTime;
    v.vT = 0;
    v.env.set(p.attack, p.decay, p.sustain, p.release, sr);
    const tgtPos = this.targetPos(v);
    const tgtClosed = v.vowelIdx === 5 ? 1 : 0;
    if (retrigger || !wasActive) {
      this.noteCount++;
      v.id = (Math.imul(this.noteCount, 0x2545f491) ^ this.seed) | 0;
      v.age = 0;
      v.vibAge = 0;
      v.tail = TAIL;
      v.ended = false;
      v.env.gateOn();
      if (!wasActive) v.env.value = 0;
      v.own = this.mode !== 'poly' || v.vowelIdx >= 0 || p.vowelEnv !== 0;
      this.initSingers(v, !wasActive);
      // the vowel starts vowelEnv steps away from its target and glides there
      const start = clamp(tgtPos + p.vowelEnv, 0, 4);
      v.posOff = start - tgtPos;
      v.closedFrom = tgtClosed;
      v.onset = this.onsetKind;
      v.fadeIn = !wasActive;
      const h = p.human;
      v.onsetLen = Math.round((v.onset === ONSET_H ? 0.06 + 0.02 * h * hashRand(v.id + 101) : 0.025) * sr);
      v.scoopDepth = p.scoop * (1 + 0.3 * h * hashRand(v.id + 102));
      v.scoopTime = 0.09 + 0.03 * h * hashRand(v.id + 103);
      if (!wasActive) {
        v.sf.fill(0);
        v.carry.fill(0);
        v.tract.fill(0);
        v.wst.fill(0);
        v.coValid = false;
        v.wValid = false;
      }
    } else {
      // tied: no onset, no scoop; the vowel glides from where it is to the new note's
      v.posOff = prevPos - tgtPos;
      v.closedFrom = prevClosed;
    }
    // glide (mono and legato modes, as on the synth: into every note whose voice still sounds, a slid note always)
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

  /** Draws the singers of a new note (fresh phases and late starts only when the voice was silent: a retriggered mono note keeps them). */
  private initSingers(v: Note, fresh: boolean): void {
    const p = this.params;
    const N = this.nSingers;
    v.singers = N;
    const id = v.id;
    for (let s = 0; s < N; s++) {
      const b = id + s * 977;
      v.det[s] = this.patDet[s];
      v.detR[s] = hashRand(b + 1);
      v.lvlR[s] = hashRand(b + 2);
      v.vibMul[s] = hashRand(b + 3);
      if (fresh) v.vibPh[s] = (hashRand(b + 4) + 1) * 0.5 * p.human; // at human 0 every singer's vibrato starts together
      v.vibDep[s] = hashRand(b + 5);
      v.drA[s] = hashRand(b + 6);
      v.drB[s] = hashRand(b + 7);
      v.drPh[s] = (hashRand(b + 8) + 1) * 0.5;
      v.drRate[s] = 0.25 + 0.2 * (hashRand(b + 9) + 1);
      v.rs[s] = (Math.imul(b, 0x9e3779b1) ^ 0x5bd1e995) | 0 || 0x2545f491;
      if (fresh) {
        v.ph[s] = 0;
        v.jit[s] = 1;
        v.amp[s] = 1;
        // the first singer starts on time, the others up to `scatter` ms late
        v.delay[s] = s === 0 ? 0 : Math.round(((hashRand(b + 10) + 1) * 0.5 * p.scatter * p.human * this.sr) / 1000);
      } else v.delay[s] = 0;
    }
    v.nzL = (Math.imul(id, 0x85ebca6b) ^ 0x1b873593) | 0 || 1;
    v.nzR = (Math.imul(id, 0xc2b2ae35) ^ 0x27d4eb2f) | 0 || 2;
    v.nzB = (Math.imul(id, 0x165667b1) ^ 0x61c88647) | 0 || 3;
  }

  noteOn(note: number, vel: number, _dur: number, flags: number): void {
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
        v = best as Note;
        // a stolen note's tract is cut: start it clean
        v.active = false;
      }
      this.startNote(v, note, vel, true, flags);
      return;
    }
    const v = this.notes[0];
    const slide = (flags & FLAG.SLIDE) !== 0;
    if (slide) this.held.length = 0;
    const sounding = v.active && !v.ended;
    const legato = (slide && sounding) || (this.mode === 'legato' && this.held.length > 0 && v.gate && sounding);
    this.held.push(note);
    if (this.held.length > 16) this.held.shift();
    this.startNote(v, note, vel, !legato, flags);
  }

  noteOff(note: number): void {
    if (this.mode === 'poly') {
      let pick: Note | null = null;
      for (const v of this.notes) if (v.active && v.gate && v.note === note && (!pick || v.age > pick.age)) pick = v;
      if (pick) {
        pick.gate = false;
        pick.env.gateOff();
      }
      return;
    }
    const v = this.notes[0];
    const i = this.held.lastIndexOf(note);
    if (i >= 0) this.held.splice(i, 1);
    if (!v.active) return;
    if (v.note === note) {
      if (this.held.length > 0) {
        v.note = this.held[this.held.length - 1];
        v.glideK = 1 - Math.exp(-1 / (Math.max(this.params.glide, 0.02) * this.sr * 0.35));
      } else {
        v.gate = false;
        v.env.gateOff();
      }
    }
  }

  hit(_part: string, vel: number, dur: number, flags: number): void {
    this.noteOn(60, vel, dur, flags);
    this.pendingOff.push({ at: this.tick + Math.max(1, dur), note: 60 });
  }

  /** The vowel position (0..4) and closure (0..1, the hum) of every sounding note, lowest pitch first: for tests and the lab. */
  vowelState(): { note: number; pos: number; closed: number }[] {
    return this.notes
      .filter((v) => v.active)
      .map((v) => ({ note: v.note, pos: v.pos, closed: v.closed }))
      .sort((a, b) => a.note - b.note);
  }

  // ── rendering ────────────────────────────────────────────────────────────

  process(l: Float64Array, r: Float64Array, n: number): void {
    this.tick += n;
    for (let i = this.pendingOff.length - 1; i >= 0; i--) {
      if (this.pendingOff[i].at <= this.tick) {
        this.noteOff(this.pendingOff[i].note);
        this.pendingOff.splice(i, 1);
      }
    }
    const p = this.params;
    // smoothed parameters and the LFO, per control step
    const kS = this.kS;
    const fpb = (this.sr * 60) / this.ctx.bpm;
    const beat0 = this.ctx.transport.beat;
    let ci = 0;
    for (let c0 = 0; c0 < n; c0 += CH, ci++) {
      this.vSm += (p.vowel - this.vSm) * kS;
      this.fsSm += (p.formantShift - this.fsSm) * kS;
      this.otSm += (p.overtone - this.otSm) * kS;
      this.vArr[ci] = this.vSm;
      this.fsArr[ci] = Math.abs(this.fsSm - p.formantShift) < 1e-9 && ci > 0 ? this.fsArr[ci - 1] : Math.pow(2, this.fsSm / 12);
      this.otArr[ci] = this.otSm;
      if (p.vowelLfo > 0) {
        const cyc = (beat0 + c0 / fpb) * p.vowelRate;
        this.lfoArr[ci] = sinCyc(cyc - Math.floor(cyc)) * p.vowelLfo;
      } else this.lfoArr[ci] = 0;
    }
    this.sharedUsed = false;
    // the shared tract sings at the pitch of its lowest note
    let low = Infinity;
    for (const v of this.notes) if (v.active && !v.own && !v.ended && v.slideNote < low) low = v.slideNote;
    if (low < Infinity) this.shF0 = 440 * Math.exp(((low + p.bend - 69) * Math.LN2) / 12);
    for (const v of this.notes) {
      if (!v.active) continue;
      if (!v.own && !this.sharedUsed) {
        this.shInL.fill(0, 0, n);
        this.shInR.fill(0, 0, n);
        this.shExL.fill(0, 0, n);
        this.shExR.fill(0, 0, n);
        this.sharedUsed = true;
      }
      this.renderNote(v, l, r, n);
    }
    if (this.sharedUsed) this.sharedTail = TAIL;
    if (this.sharedTail > 0) {
      if (!this.sharedUsed) {
        this.shInL.fill(0, 0, n);
        this.shInR.fill(0, 0, n);
        this.shExL.fill(0, 0, n);
        this.shExR.fill(0, 0, n);
      }
      this.renderShared(l, r, n);
      if (!this.sharedUsed) {
        this.sharedTail -= n;
        if (this.sharedTail <= 0) this.shTract.fill(0);
      }
    }
  }

  active(): boolean {
    if (this.sharedTail > 0) return true;
    for (const v of this.notes) if (v.active) return true;
    return false;
  }

  /** The overall gain of the tract: the whistle of overtone singing pushes the other formants down. */
  private tractGain(): number {
    return 1 - WHISTLE_DUCK * this.params.whistle;
  }

  private renderShared(outL: Float64Array, outR: Float64Array, n: number): void {
    const p = this.params;
    const sr = this.sr;
    const co = this.co;
    const y = this.y;
    const tg = this.tractGain();
    const drv = p.drive;
    const dG = drv > 0 ? dbToLin(drv) * DRIVE_IN : 0;
    const dOut = drv > 0 ? 1 / (DRIVE_IN * Math.sqrt(dbToLin(drv) * 0.5 + 0.5)) : 1;
    const outG = dbToLin(p.level) * OUT_K;
    let ci = 0;
    for (let c0 = 0; c0 < n; c0 += CH, ci++) {
      const m = Math.min(CH, n - c0);
      const pos = this.vArr[ci] + this.lfoArr[ci];
      let ramp = false;
      if (pos !== this.coPos || this.fsArr[ci] !== this.coShift || tg !== this.coGain || this.shF0 !== this.coF0) {
        this.coFrom.set(co);
        ramp = this.coValid;
        this.coValid = true;
        tractCoefs(this.tab, pos, 0, this.fsArr[ci], tg, sr, this.shF0, co);
        this.coF0 = this.shF0;
        this.coPos = pos;
        this.coShift = this.fsArr[ci];
        this.coGain = tg;
      }
      for (let side = 0; side < 2; side++) {
        const src = side === 0 ? this.shInL : this.shInR;
        const ex = side === 0 ? this.shExL : this.shExR;
        const out = side === 0 ? outL : outR;
        if (ramp) runTractRamp(src, c0, y, m, co, this.coFrom, this.shTract, side * 12, this.dcR);
        else runTract(src, c0, y, m, co, this.shTract, side * 12, this.dcR);
        for (let i = 0; i < m; i++) {
          let s = y[i] + ex[c0 + i];
          if (dG > 0) s = tanh3(s * dG) * dOut;
          out[c0 + i] += s * outG;
        }
      }
    }
  }

  private renderNote(v: Note, outL: Float64Array, outR: Float64Array, n: number): void {
    const p = this.params;
    const sr = this.sr;
    const env = this.envBuf;
    const idle = v.env.fill(env, n);
    const N = v.singers;
    const h = p.human;
    const sL = this.sL;
    const sR = this.sR;
    const op = this.op;
    const vgE = this.vgE;
    const aspE = this.aspE;
    const onA = this.onA;
    const bA = this.bA;
    const u = this.u;
    const y = this.y;
    const wco = this.wco;
    const tg = this.tractGain();
    const drv = p.drive;
    const dG = drv > 0 ? dbToLin(drv) * DRIVE_IN : 0;
    const dOut = drv > 0 ? 1 / (DRIVE_IN * Math.sqrt(dbToLin(drv) * 0.5 + 0.5)) : 1;
    const outG = dbToLin(p.level) * OUT_K;
    const velG = 1 - p.velAmp + p.velAmp * Math.pow(v.vel, 1.3);
    const normN = 1 / Math.sqrt(N);
    const J = 0.004 * h; // jitter: +-0.4 % of the period at human 1
    const S = 0.08 * h; // shimmer: +-8 % of the amplitude
    const whistle = p.whistle;
    const end = idle >= 0 ? idle : n;
    let ci = 0;
    for (let c0 = 0; c0 < n; c0 += CH, ci++) {
      const m = Math.min(CH, n - c0);
      const dtS = m / sr;
      // ── pitch ──
      if (v.glideK < 1) {
        v.slideNote += (v.note - v.slideNote) * (1 - Math.pow(1 - v.glideK, m));
        if (Math.abs(v.note - v.slideNote) < 1e-4) {
          v.slideNote = v.note;
          v.glideK = 1;
        }
      } else v.slideNote = v.note;
      const ageS = v.age / sr;
      let semis = v.slideNote + p.bend;
      if (v.scoopDepth > 0 && ageS < v.scoopTime) semis -= v.scoopDepth * (1 - smoothstep(ageS / v.scoopTime));
      const vibFade = p.vibDepth > 0 ? clamp((v.vibAge - p.vibDelay) / 0.3, 0, 1) : 0;
      const vibSemi = (p.vibDepth / 100) * vibFade;
      const f0 = 440 * Math.exp(((semis - 69) * Math.LN2) / 12);
      // ── vowel ──
      let pos = this.targetPos(v);
      let closed = v.vowelIdx === 5 ? 1 : 0;
      if (v.vT < v.vTime) {
        const e = 1 - smoothstep(v.vT / v.vTime);
        pos += v.posOff * e;
        closed += (v.closedFrom - closed) * e;
      }
      v.vT += dtS;
      if (v.own) {
        v.posBase = pos;
        v.pos = clamp(pos + this.lfoArr[ci], 0, 4);
        v.closed = closed;
      } else {
        v.pos = clamp(this.vArr[ci] + this.lfoArr[ci], 0, 4);
        v.closed = 0;
      }
      // ── singers ──
      // every glottal closure adds a band-limited pulse of area 2 at its exact fractional time: the cubic B-spline over four samples (the
      // derivative of the four-sample BLEP step), two samples late. What runs past this step is carried into the next (v.carry).
      sL.fill(0, 0, m + 4);
      sR.fill(0, 0, m + 4);
      const carry = v.carry;
      for (let k = 0; k < 4; k++) {
        sL[k] = carry[k];
        sR[k] = carry[4 + k];
      }
      op.fill(0, 0, m);
      for (let s = 0; s < N; s++) {
        let i = 0;
        const d = v.delay[s];
        if (d > 0) {
          if (d >= m) {
            v.delay[s] = d - m;
            continue;
          }
          i = d;
          v.delay[s] = 0;
        }
        // vibrato, drift and detune of this singer for this control step
        const vr = p.vibRate * (1 + 0.1 * h * v.vibMul[s]);
        let vp = v.vibPh[s] + vr * dtS;
        vp -= Math.floor(vp);
        v.vibPh[s] = vp;
        const vib = vibSemi > 0 ? vibSemi * (1 + 0.25 * h * v.vibDep[s]) * sinCyc(vp) : 0;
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
        const drift = 0.07 * h * (v.drA[s] + (v.drB[s] - v.drA[s]) * dp * dp * (3 - 2 * dp));
        const cents = p.ensemble * (v.det[s] + 0.3 * h * v.detR[s]);
        const dt0 = Math.min(0.45, stepOf(semis + cents / 100 + vib + drift, sr));
        const lvl = normN * (1 + 0.15 * h * v.lvlR[s]);
        // constant-power pan of this singer: the angle (pan + 1) * pi / 4, in cycles of the sine table; 2 is the area of a pulse
        const ang = (this.patPan[s] * p.spread + 1) * 0.125;
        const pl = sinCyc(ang + 0.25) * lvl * 2;
        const pr = sinCyc(ang) * lvl * 2;
        let ph = v.ph[s];
        let jit = v.jit[s];
        let amp = v.amp[s];
        let dtc = dt0 * jit;
        let x = v.rs[s];
        const first = s === 0; // the first singer's glottal cycle opens the aspiration noise
        // from closure to closure: the number of samples to the next one is known, so the loop jumps there
        while (i < m) {
          const k = Math.floor((1 - ph) / dtc) + 1; // the sample (counted from i, 1 = this one) on which the phase passes 1
          if (i + k > m) {
            if (first) {
              let t = ph;
              for (let j = i; j < m; j++) {
                t += dtc;
                op[j] = t * t;
              }
            }
            ph += (m - i) * dtc;
            break;
          }
          if (first) {
            let t = ph;
            for (let j = i; j < i + k - 1; j++) {
              t += dtc;
              op[j] = t * t;
            }
          }
          i += k - 1; // the sample of the closure
          ph = Math.max(0, ph + k * dtc - 1);
          const dd = ph / dtc; // samples since the closure, 0..1
          const ee = 1 - dd;
          const dd2 = dd * dd;
          const w0 = (dd2 * dd) / 6;
          const w1 = (4 - 6 * ee * ee + 3 * ee * ee * ee) / 6;
          const w2 = (4 - 6 * dd2 + 3 * dd2 * dd) / 6;
          const w3 = (ee * ee * ee) / 6;
          const gl = pl * amp;
          const gr = pr * amp;
          sL[i] += w0 * gl;
          sL[i + 1] += w1 * gl;
          sL[i + 2] += w2 * gl;
          sL[i + 3] += w3 * gl;
          sR[i] += w0 * gr;
          sR[i + 1] += w1 * gr;
          sR[i + 2] += w2 * gr;
          sR[i + 3] += w3 * gr;
          if (first) op[i] = ph * ph;
          // the next glottal cycle: its own period (jitter) and amplitude (shimmer)
          x ^= x << 13;
          x ^= x >>> 17;
          x ^= x << 5;
          jit = 1 + J * x * 4.656612875245797e-10;
          x ^= x << 13;
          x ^= x >>> 17;
          x ^= x << 5;
          amp = 1 + S * x * 4.656612875245797e-10;
          dtc = dt0 * jit;
          i++;
        }
        v.ph[s] = ph;
        v.jit[s] = jit;
        v.amp[s] = amp;
        v.rs[s] = x;
      }
      for (let k = 0; k < 4; k++) {
        carry[k] = sL[m + k];
        carry[4 + k] = sR[m + k];
      }
      // ── per-sample gains of this step: envelope, voicing fade-in, aspiration, onset noise ──
      const tension = clamp(p.tension + v.tensOff + 0.15 * (v.vel - 0.8), 0, 1);
      const breath = clamp(p.breath + v.breathOff, 0, 1);
      // the source grows with the pitch (more pulses per second, a tilt that follows f0): taken back out down to about 1.5 dB per octave
      const srcG = (SRC_K * velG * 220) / f0;
      const aspG = ASP_K * breath * breath * (1 - 0.8 * v.closed) * velG * (1 - 0.5 * tension);
      const onG = p.onsetLevel * v.onsetGain * velG;
      const age0 = v.age;
      // while the onset sounds, the gains go sample by sample through arrays; after it, the side loop reads the envelope directly
      const onsetActive = ((v.onset === ONSET_SOFT || v.onset === ONSET_H) && age0 < v.onsetLen) || (v.onset === ONSET_HARD && age0 < 8 * BURST_TAU * sr);
      if (onsetActive) for (let i = 0; i < m; i++) {
        const a = age0 + i;
        const e = c0 + i < end ? env[c0 + i] : 0;
        let vg = 1;
        let on = 0;
        let burst = 0;
        if (v.onset === ONSET_SOFT || v.onset === ONSET_H) {
          if (a < v.onsetLen) {
            const ramp = smoothstep(a / v.onsetLen);
            if (v.fadeIn) vg = ramp;
            if (v.onset === ONSET_H) on = H_K * onG * (1 - ramp) * Math.min(1, a / (0.004 * sr));
          }
        } else if (v.onset === ONSET_HARD) {
          const t = a / sr;
          if (t < 8 * BURST_TAU) burst = BURST_K * onG * Math.exp(-t / BURST_TAU) * Math.min(1, a / (0.0005 * sr));
        }
        vgE[i] = vg * e * srcG;
        aspE[i] = aspG * e;
        onA[i] = on;
        bA[i] = burst;
      }
      // spectral tilt: -6 dB per octave from a corner at the fundamental (lax) to three times it (pressed), and another -6 above a second
      // corner from 900 Hz (lax) to 6 kHz (pressed)
      if (tension !== v.tKey || v.closed !== v.cKey || f0 !== v.fKey) {
        const c1 = f0 * Math.pow(3, tension);
        // the hum: a closed mouth also radiates less at the top (the upper corner falls to 350 Hz)
        const c2 = 900 * Math.pow(6.667, tension) * (1 - v.closed) + 350 * v.closed;
        v.k1 = 1 - Math.exp((-TAU * c1) / sr);
        v.k2 = 1 - Math.exp((-TAU * c2) / sr);
        v.tKey = tension;
        v.fKey = f0;
        v.cKey = v.closed;
      }
      const k1 = v.k1;
      const k2 = v.k2;
      const kh = this.kh;
      const kb = this.kb;
      const burstOn = v.onset === ONSET_HARD && v.age < 8 * BURST_TAU * sr;
      const fT = 440 * Math.exp(((v.slideNote + p.bend - 69) * Math.LN2) / 12); // the pitch the tract is tuned to (no scoop, no vibrato)
      let tractRamp = false;
      if (v.own && (v.pos !== v.coPos || v.closed !== v.coClosed || this.fsArr[ci] !== v.coShift || tg !== v.coGain || fT !== v.coF0)) {
        v.coFrom.set(v.co);
        tractRamp = v.coValid;
        v.coValid = true;
        tractCoefs(this.tab, v.pos, v.closed, this.fsArr[ci], tg, sr, fT, v.co);
        v.coF0 = fT;
        v.coPos = v.pos;
        v.coClosed = v.closed;
        v.coShift = this.fsArr[ci];
        v.coGain = tg;
      }
      let wOn = false;
      if (whistle > 0) {
        const F = Math.min(sr * 0.45, this.otArr[ci] * f0);
        const kq = 1 / (4 * this.otArr[ci]);
        const gg = Math.tan((Math.PI * F) / sr);
        const a1 = 1 / (1 + gg * (gg + kq));
        wco[0] = a1;
        wco[1] = gg * a1;
        wco[2] = gg * gg * a1;
        wco[3] = whistle * WHISTLE_K * kq;
        wOn = true;
      }
      // a note whose singers all stand in the centre (one singer, or no spread) is the same on both sides: rendered once
      const mono = N === 1 || p.spread === 0;
      if (!onsetActive && !v.own && !wOn && !mono) {
        // the steady part of a note of the shared tract: both sides in one loop, straight into the shared tract's input
        this.steadyShared(v, c0, m, end, k1, k2, srcG, aspG);
        v.age += m;
        v.vibAge += dtS;
        continue;
      }
      for (let side = 0; side < (mono ? 1 : 2); side++) {
        const src = side === 0 ? sL : sR;
        const so = side * 6;
        let lp1 = v.sf[so + 1];
        let lp2 = v.sf[so + 2];
        let hp = v.sf[so + 3];
        let nz = side === 0 ? v.nzL : v.nzR;
        // the note's tract input goes to u (its own tract, or a whistle) or straight into the shared tract's input
        const direct = !v.own && !wOn && !mono;
        const dst = direct ? (side === 0 ? this.shInL : this.shInR) : u;
        const d0 = direct ? c0 : 0;
        if (!direct) u.fill(0, 0, m);
        if (onsetActive) {
          for (let i = 0; i < m; i++) {
            lp1 += k1 * (src[i] - lp1);
            lp2 += k2 * (lp1 - lp2);
            nz ^= nz << 13;
            nz ^= nz >>> 17;
            nz ^= nz << 5;
            const a0 = nz * 4.656612875245797e-10 * (op[i] * aspE[i] + onA[i]);
            hp += kh * (a0 - hp) + DENORMAL; // with no breath the high-pass would decay into denormals
            dst[d0 + i] += lp2 * vgE[i] + (a0 - hp);
          }
        } else {
          for (let i = 0; i < m; i++) {
            lp1 += k1 * (src[i] - lp1);
            lp2 += k2 * (lp1 - lp2);
            nz ^= nz << 13;
            nz ^= nz >>> 17;
            nz ^= nz << 5;
            const e = c0 + i < end ? env[c0 + i] : 0;
            const a0 = nz * 4.656612875245797e-10 * op[i] * aspG * e;
            hp += kh * (a0 - hp) + DENORMAL;
            dst[d0 + i] += lp2 * e * srcG + (a0 - hp);
          }
        }
        if (burstOn) {
          let b1 = v.sf[so + 4];
          let b2 = v.sf[so + 5];
          let nb = v.nzB;
          for (let i = 0; i < m; i++) {
            nb ^= nb << 13;
            nb ^= nb >>> 17;
            nb ^= nb << 5;
            const x0 = nb * 4.656612875245797e-10 * bA[i];
            b1 += kb * (x0 - b1);
            const x1 = x0 - b1;
            b2 += kb * (x1 - b2);
            dst[d0 + i] += x1 - b2;
          }
          v.sf[so + 4] = b1;
          v.sf[so + 5] = b2;
          v.nzB = nb;
        }
        v.sf[so + 1] = lp1;
        v.sf[so + 2] = lp2;
        v.sf[so + 3] = hp;
        if (side === 0) v.nzL = nz;
        else v.nzR = nz;
        const out = side === 0 ? outL : outR;
        if (v.own) {
          if (tractRamp) runTractRamp(u, 0, y, m, v.co, v.coFrom, v.tract, side * 12, this.dcR);
          else runTract(u, 0, y, m, v.co, v.tract, side * 12, this.dcR);
          if (wOn) this.addWhistle(v, u, y, m, side);
          for (let i = 0; i < m; i++) {
            let s2 = y[i];
            if (dG > 0) s2 = tanh3(s2 * dG) * dOut;
            out[c0 + i] += s2 * outG;
            if (mono) outR[c0 + i] += s2 * outG;
          }
        } else if (!direct) {
          const sh = side === 0 ? this.shInL : this.shInR;
          for (let i = 0; i < m; i++) sh[c0 + i] += u[i];
          if (mono) for (let i = 0; i < m; i++) this.shInR[c0 + i] += u[i];
          if (wOn) {
            y.fill(0, 0, m);
            this.addWhistle(v, u, y, m, side);
            const ex = side === 0 ? this.shExL : this.shExR;
            for (let i = 0; i < m; i++) ex[c0 + i] += y[i];
            if (mono) for (let i = 0; i < m; i++) this.shExR[c0 + i] += y[i];
          }
        }
      }
      v.age += m;
      v.vibAge += dtS;
    }
    if (idle >= 0) v.ended = true;
    if (v.ended) {
      if (!v.own) v.active = false;
      else {
        v.tail -= n;
        if (v.tail <= 0) v.active = false;
      }
      if (!v.active) v.gate = false;
    }
  }

  /** The source filters of a note's steady part (no onset, no tract of its own), both sides in one loop, added into the shared tract's input. */
  private steadyShared(v: Note, c0: number, m: number, end: number, k1: number, k2: number, srcG: number, aspG: number): void {
    const op = this.op;
    const sL = this.sL;
    const sR = this.sR;
    const env = this.envBuf;
    const inL = this.shInL;
    const inR = this.shInR;
    const kh = this.kh;
    const sf = v.sf;
    let l1 = sf[1], l2 = sf[2], hL = sf[3];
    let r1 = sf[7], r2 = sf[8], hR = sf[9];
    let nz = v.nzL;
    for (let i = 0; i < m; i++) {
      const e = c0 + i < end ? env[c0 + i] : 0;
      l1 += k1 * (sL[i] - l1);
      r1 += k1 * (sR[i] - r1);
      l2 += k2 * (l1 - l2);
      r2 += k2 * (r1 - r2);
      nz ^= nz << 13;
      nz ^= nz >>> 17;
      nz ^= nz << 5;
      const g = aspG * e * 4.656612875245797e-10;
      const w = op[i] * g;
      const al = nz * w;
      const ar = Math.imul(nz, 0x9e3779b1) * w; // the right side's noise: a hash of the left's (uncorrelated with it)
      hL += kh * (al - hL) + DENORMAL;
      hR += kh * (ar - hR) + DENORMAL;
      const ge = e * srcG;
      inL[c0 + i] += l2 * ge + (al - hL);
      inR[c0 + i] += r2 * ge + (ar - hR);
    }
    sf[1] = l1;
    sf[2] = l2;
    sf[3] = hL;
    sf[7] = r1;
    sf[8] = r2;
    sf[9] = hR;
    v.nzL = nz;
  }

  /** The whistle resonance of overtone singing on a note's source, added into y. */
  private addWhistle(v: Note, u: Float64Array, y: Float64Array, m: number, side: number): void {
    const w = this.wco;
    // the coefficients ramp from the last step's (the whistle moves when `overtone` or the pitch does)
    const f = v.wValid ? v.wFrom : w;
    const inv = 1 / m;
    const da1 = (w[0] - f[0]) * inv;
    const da2 = (w[1] - f[1]) * inv;
    const da3 = (w[2] - f[2]) * inv;
    const dg = (w[3] - f[3]) * inv;
    let a1 = f[0];
    let a2 = f[1];
    let a3 = f[2];
    let g = f[3];
    const o = side * 2;
    let ic1 = v.wst[o];
    let ic2 = v.wst[o + 1];
    for (let i = 0; i < m; i++) {
      a1 += da1;
      a2 += da2;
      a3 += da3;
      g += dg;
      const v3 = u[i] - ic2;
      const v1 = a1 * ic1 + a2 * v3;
      const v2 = ic2 + a2 * ic1 + a3 * v3;
      ic1 = 2 * v1 - ic1;
      ic2 = 2 * v2 - ic2;
      y[i] += g * v1;
    }
    v.wst[o] = ic1;
    v.wst[o + 1] = ic2;
    // the next step ramps from these (once both sides have used them)
    if (side === 1 || v.singers === 1 || this.params.spread === 0) {
      v.wFrom.set(w);
      v.wValid = true;
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// presets
// ─────────────────────────────────────────────────────────────────────────────

export const VOICE_PRESETS: Record<string, PresetDef> = {
  'choir-aah': {
    doc: 'Mixed choir pad on "ah": four singers a note, slow attack, wide. Chords from C3 to C5; give it reverb.',
    opts: { level: -1, singers: 4, voiceType: 'alto', vowel: 2, attack: 0.6, decay: 1, sustain: 0.9, release: 1.2, ensemble: 14, spread: 0.9, scatter: 20, vibDepth: 18, vibRate: 5.2, vibDelay: 0.5, tension: 0.45, breath: 0.2, human: 0.7, scoop: 0.2 },
  },
  'choir-ooh': {
    doc: 'The soft, dark choir: "oo" leaning towards "oh", more breath, a slower attack. Chords from C3 to C5, under everything.',
    opts: { level: -1, singers: 4, voiceType: 'alto', vowel: 0.4, attack: 0.9, decay: 1, sustain: 0.9, release: 1.5, ensemble: 12, spread: 0.9, scatter: 25, vibDepth: 14, vibRate: 5, vibDelay: 0.6, tension: 0.3, breath: 0.35, human: 0.7, scoop: 0.15 },
  },
  'choir-high': {
    doc: 'Sopranos on "ah", pure, little vibrato: the angelic layer above a pad. Chords and lines from C4 to C6.',
    opts: { level: -4, singers: 4, voiceType: 'soprano', vowel: 2, attack: 0.5, decay: 1, sustain: 0.9, release: 1.2, ensemble: 8, spread: 0.8, scatter: 15, vibDepth: 7, vibRate: 5.5, vibDelay: 0.7, tension: 0.5, breath: 0.15, human: 0.5, scoop: 0.1 },
  },
  monks: {
    doc: 'Six basses on "oh" towards "oo", almost no vibrato, a long attack: drones and slow lines from E2 to E3.',
    opts: { level: 3, singers: 6, voiceType: 'bass', vowel: 0.7, attack: 1.2, decay: 1, sustain: 0.95, release: 1.5, ensemble: 8, spread: 0.7, scatter: 30, vibDepth: 3, vibRate: 4.5, vibDelay: 1, tension: 0.4, breath: 0.12, human: 0.6, scoop: 0.1 },
  },
  'vox-lead': {
    doc: 'A soloist: one singer, legato with a glide, a vibrato that arrives late, a scoop into every new note, "ah", a breath before the voice. The wordless singer of a hook, A3 to E5.',
    opts: { level: 0.5, singers: 1, mode: 'legato', onset: 'h', voiceType: 'alto', vowel: 2, glide: 0.07, attack: 0.03, decay: 0.4, sustain: 0.9, release: 0.25, vibDepth: 30, vibRate: 5.6, vibDelay: 0.35, scoop: 0.7, tension: 0.55, breath: 0.12, human: 0.6 },
  },
  'vox-breathy': {
    doc: 'The same singer close and quiet: "oo", much breath, a lax voice. Intimate lines, A3 to E5.',
    opts: { level: -0.5, singers: 1, mode: 'legato', onset: 'h', voiceType: 'alto', vowel: 0, glide: 0.08, attack: 0.05, decay: 0.4, sustain: 0.9, release: 0.3, vibDepth: 16, vibRate: 5.2, vibDelay: 0.4, scoop: 0.5, tension: 0.15, breath: 0.65, human: 0.6 },
  },
  'vocal-chop': {
    doc: 'The vocal chop of melodic dubstep and future bass: short, two singers, the vowel snapping from "ee" to "ah" in 40 ms, a hard onset, formants up 3 semitones. Sixteenths and eighths from C4 to C6, a vowel per note (`C5{ah} E5{oh}`).',
    opts: { level: 4.5, singers: 2, voiceType: 'soprano', vowel: 2, vowelEnv: 2, vowelTime: 0.04, onset: 'hard', formantShift: 3, attack: 0.003, decay: 0.22, sustain: 0, release: 0.06, ensemble: 6, spread: 0.4, scatter: 4, vibDepth: 0, scoop: 0, tension: 0.6, breath: 0.12, human: 0.3 },
  },
  'chop-pad': {
    doc: 'Chopped chords: three singers on "eh", a quick attack and a short release, formants up 5 semitones: airy and bright. Rhythmic chords (eighths, off-beats) from C4 to C5.',
    opts: { level: -0.5, singers: 3, voiceType: 'alto', vowel: 3, formantShift: 5, attack: 0.01, decay: 0.3, sustain: 0.8, release: 0.12, ensemble: 10, spread: 0.8, scatter: 6, vibDepth: 0, scoop: 0, tension: 0.55, breath: 0.25, human: 0.4 },
  },
  'gang-shout': {
    doc: 'Punk gang vocals, "hey!": six tenors, wide detune and late starts, pressed, driven, "eh", short. Single shouted notes from A3 to E4.',
    opts: { level: 3, singers: 6, voiceType: 'tenor', vowel: 3, onset: 'hard', attack: 0.005, decay: 0.18, sustain: 0.6, release: 0.1, ensemble: 25, spread: 1, scatter: 35, vibDepth: 0, scoop: 1, tension: 0.9, breath: 0.2, drive: 12, human: 1 },
  },
  whoa: {
    doc: 'The gang holding a note, "whoa-oh": five tenors on "oh", a quick attack, slides between notes. Lines from A3 to E4.',
    opts: { level: 0, singers: 5, mode: 'legato', voiceType: 'tenor', vowel: 1, attack: 0.04, decay: 0.3, sustain: 0.9, release: 0.3, glide: 0.08, ensemble: 18, spread: 1, scatter: 25, vibDepth: 12, vibRate: 5.5, vibDelay: 0.3, scoop: 0.8, tension: 0.75, breath: 0.15, drive: 6, human: 0.9 },
  },
  robot: {
    doc: 'A machine singing: no randomness, no vibrato, pressed and buzzy. Give it a vowel per note and it talks (`C4{oo} E4{ah} G4{ee}`). C3 to C5.',
    opts: { level: -1, singers: 1, voiceType: 'tenor', vowel: 2, onset: 'hard', human: 0, vibDepth: 0, scoop: 0, tension: 1, breath: 0, attack: 0.005, decay: 0.2, sustain: 0.9, release: 0.08 },
  },
  throat: {
    doc: 'Overtone singing: a bass drone (C2 to A2) with one very narrow, strong resonance at harmonic `overtone`; automate `overtone` in steps to play the whistle tune.',
    opts: { level: -7.5, singers: 1, voiceType: 'bass', vowel: 1, whistle: 1, overtone: 8, attack: 0.3, decay: 1, sustain: 0.95, release: 0.8, vibDepth: 0, scoop: 0, tension: 0.8, breath: 0.05, human: 0.3 },
  },
};
