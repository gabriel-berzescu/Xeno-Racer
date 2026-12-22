/**
 * The brass's measurements: tuning over each preset's register, brightness that follows loudness (and the blat), the mutes, the fall and
 * the doit, a slur without a new attack, a section's beating and mono safety, octave layers, the cost.
 *   node sandbox/album/run.mjs sandbox/album/lab/brass-lab.ts [section]
 * Sections: tuning bright mutes fall slur section octaves cpu (default: all). The helpers are exported for tests/album-brass.test.ts.
 */
import { FLAG, Transport } from '../../../src/audio/album/instrument';
import type { Ctx } from '../../../src/audio/album/instrument';
import { BRASS_PRESETS, Brass } from '../../../src/audio/album/instruments/brass';
import type { BrassOpts } from '../../../src/audio/album/instruments/brass';
import { powerSpectrum, spectralCentroid, welch } from '../../../src/audio/analysis';
import { bandDb, cents, measurePitch, mtof, rmsDb, width } from './voice-lab';

export const SR = 48000;

export function brassCtx(sr = SR, bpm = 120, seed = 12345): Ctx {
  return { sr, bpm, barBeats: 4, transport: new Transport(), seed };
}

export interface BEvent {
  /** seconds */
  t: number;
  kind: 'on' | 'off';
  note: number;
  vel?: number;
  flags?: number;
  /** the planned length in seconds the engine would pass to noteOn (default: none) */
  dur?: number;
}

/**
 * Plays events into the brass in blocks of at most `block` frames (cut at events) and returns both channels. `auto(t)` is called before
 * each block with its start time and may set parameters (automation).
 */
export function play(v: Brass, ctx: Ctx, events: BEvent[], seconds: number, block = 64, auto?: (t: number, v: Brass) => void): { l: Float64Array; r: Float64Array } {
  const sr = ctx.sr;
  const fpb = (sr * 60) / ctx.bpm;
  const total = Math.round(seconds * sr);
  const l = new Float64Array(total);
  const r = new Float64Array(total);
  const evs = events.map((e, i) => ({ e, f: Math.round(e.t * sr), i })).sort((a, b) => a.f - b.f || (a.e.kind === 'off' ? 0 : 1) - (b.e.kind === 'off' ? 0 : 1) || a.i - b.i);
  let k = 0;
  for (let pos = 0; pos < total; ) {
    while (k < evs.length && evs[k].f <= pos) {
      const { e } = evs[k++];
      if (e.kind === 'on') v.noteOn(e.note, e.vel ?? 0.8, e.dur !== undefined ? Math.round(e.dur * sr) : 0, e.flags ?? 0);
      else v.noteOff(e.note);
    }
    let end = Math.min(pos + block, total);
    if (k < evs.length && evs[k].f < end) end = evs[k].f;
    ctx.transport.beat = pos / fpb;
    ctx.transport.frame = pos;
    if (auto) auto(pos / sr, v);
    v.process(l.subarray(pos, end), r.subarray(pos, end), end - pos);
    pos = end;
  }
  return { l, r };
}

/** A held note from 0 to `dur` seconds. */
export const held = (note: number, dur: number, flags = 0, vel = 0.8): BEvent[] => [
  { t: 0, kind: 'on', note, flags, vel, dur },
  { t: dur, kind: 'off', note },
];

/** Options that take every random and moving part out (for tuning and spectra). */
export const STILL: BrassOpts = { human: 0, vibDepth: 0, scoop: 0, ensemble: 0 };

export const mono = (l: Float64Array, r: Float64Array): Float64Array => Float64Array.from(l, (x, i) => (x + r[i]) * 0.5);

/** The register each preset is written for (its doc), as MIDI notes. */
export const REGISTER: Record<string, [number, number]> = {
  trumpet: [55, 84], // G3 - C6
  'trumpet-section': [55, 84],
  'muted-trumpet': [57, 81], // A3 - A5
  trombone: [40, 72], // E2 - C5
  'trombone-section': [40, 67], // E2 - G4
  'horn-section': [55, 79], // G3 - G5
  'french-horn': [48, 77], // C3 - F5
  'horns-epic': [48, 77],
  tuba: [29, 53], // F1 - F3
  'plunger-trumpet': [55, 84],
};

/** The phrase each preset is calibrated on (levels.ts, at 120 BPM, four bars) and the loudness its role asks for (LUFS). */
export const BRASS_PHRASE: Record<string, [string, number]> = {
  trumpet: ['G4 - - - C5 - - - E5 - - - D5 - - -', -20],
  'trumpet-section': ['G4 - - - C5 - - - E5 - - - D5 - - -', -20],
  'muted-trumpet': ['A4 - - - C5 - - - E5 - - - D5 - - -', -20],
  trombone: ['C3 - - - F3 - - - G3 - - - E3 - - -', -20],
  'trombone-section': ['[C3,G3,C4] - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . . ', -20],
  'horn-section': ['C4 - - - F4 - - - G4 - - - E4 - - -', -20],
  'french-horn': ['C4 - - - F4 - - - G4 - - - E4 - - -', -20],
  'horns-epic': ['C4 - - - F4 - - - G4 - - - E4 - - -', -20],
  tuba: ['F1 - - - C2 - - - F2 - - - C2 - - -', -20],
  'plunger-trumpet': ['G4 - - - C5 - - - E5 - - - D5 - - -', -20],
};

/** The spectral centroid (Hz) of x[start, end) (Welch, 50 Hz to 12 kHz). */
export function centroid(x: ArrayLike<number>, start: number, end: number, nfft = 4096, sr = SR): number {
  return spectralCentroid(end - start >= nfft ? welch(x as Float64Array, nfft, start, end) : powerSpectrum(x as Float64Array, start, nfft), sr, 50, 12000);
}

/** The centroid every `hop` seconds over 20 ms windows from `from` to `to` (s). */
export function centroidTrace(x: ArrayLike<number>, from: number, to: number, hop = 0.005, sr = SR): { t: number; c: number; db: number }[] {
  const out: { t: number; c: number; db: number }[] = [];
  const n = 1024;
  for (let t = from; t + n / sr <= to + 1e-9; t += hop) {
    const s = Math.round(t * sr);
    const ps = powerSpectrum(x as Float64Array, s, n);
    out.push({ t: t + n / sr / 2, c: spectralCentroid(ps, sr, 50, 12000), db: rmsDb(x, s, s + n) });
  }
  return out;
}

/** The pitch (Hz) of x[start, start + n) by the YIN difference function (for gliding tones: falls and slurs). */
export function yinPitch(x: ArrayLike<number>, start: number, n = 1024, fMin = 60, fMax = 1500, sr = SR): number {
  const tMax = Math.min(Math.floor(sr / fMin), n - 1);
  const tMin = Math.max(2, Math.floor(sr / fMax));
  const W = n - tMax;
  const d = new Float64Array(tMax + 1);
  for (let tau = 1; tau <= tMax; tau++) {
    let s = 0;
    for (let i = 0; i < W; i++) {
      const e = x[start + i] - x[start + i + tau];
      s += e * e;
    }
    d[tau] = s;
  }
  // the cumulative mean normalised difference, the first dip under 0.15 (or the lowest)
  let run = 0;
  const cm = new Float64Array(tMax + 1);
  cm[0] = 1;
  for (let tau = 1; tau <= tMax; tau++) {
    run += d[tau];
    cm[tau] = run > 0 ? (d[tau] * tau) / run : 1;
  }
  let best = -1;
  for (let tau = tMin; tau < tMax; tau++) {
    if (cm[tau] < 0.15) {
      while (tau + 1 < tMax && cm[tau + 1] < cm[tau]) tau++;
      best = tau;
      break;
    }
  }
  if (best < 0) {
    let m = Infinity;
    for (let tau = tMin; tau < tMax; tau++)
      if (cm[tau] < m) {
        m = cm[tau];
        best = tau;
      }
  }
  const a = cm[best - 1];
  const b = cm[best];
  const c = cm[best + 1];
  const den = a - 2 * b + c;
  const off = den !== 0 ? (0.5 * (a - c)) / den : 0;
  return sr / (best + off);
}

// ── the measurements ─────────────────────────────────────────────────────────

const midiName = (m: number): string => ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][m % 12] + String(Math.floor(m / 12) - 1);

/** 1. Tuning, human 0, no vibrato, no scoop, no detune: cents off at the bottom, the middle and the top of each preset's register. */
export function tuningReport(): { rows: string[]; worst: number } {
  const rows: string[] = [];
  let worst = 0;
  for (const [name, [lo, hi]] of Object.entries(REGISTER)) {
    const cs: string[] = [];
    for (const note of [lo, Math.round((lo + hi) / 2), hi]) {
      const ctx = brassCtx();
      const v = new Brass(ctx, { preset: name, ...STILL, wahLfo: 0 });
      const { l, r } = play(v, ctx, held(note, 1.2), 1.25);
      const c = cents(measurePitch(mono(l, r), mtof(note), Math.round(0.4 * SR), Math.round(0.6 * SR)), mtof(note));
      worst = Math.max(worst, Math.abs(c));
      cs.push(`${midiName(note)} ${c >= 0 ? '+' : ''}${c.toFixed(2)}`);
    }
    rows.push(`${name.padEnd(17)} ${cs.join('   ')}`);
  }
  return { rows, worst };
}

/** 2a. Brightness follows loudness: the centroid of a held note's sustain (0.3 to 1.0 s) at velocity 1 against 0.3. */
export function brightReport(preset = 'trumpet', note = 67): { row: string; ratio: number; c1: number; c03: number } {
  const c = (vel: number): number => {
    const ctx = brassCtx();
    const v = new Brass(ctx, { preset, ...STILL });
    const { l, r } = play(v, ctx, held(note, 1.1, 0, vel), 1.2);
    return centroid(mono(l, r), Math.round(0.3 * SR), Math.round(1.0 * SR));
  };
  const c1 = c(1);
  const c03 = c(0.3);
  return { row: `${preset} ${midiName(note)}: centroid at velocity 1 ${c1.toFixed(0)} Hz, at 0.3 ${c03.toFixed(0)} Hz: x${(c1 / c03).toFixed(2)}`, ratio: c1 / c03, c1, c03 };
}

/** 2b. The blat: the centroid over the first 300 ms of a note (20 ms windows): where it peaks, how far over the settled value. */
export function blatReport(preset = 'trumpet', note = 67, flags = 0, opts: BrassOpts = STILL): { row: string; peakT: number; peakC: number; settled: number } {
  const ctx = brassCtx();
  const v = new Brass(ctx, { preset, ...opts, breath: 0 });
  const { l, r } = play(v, ctx, held(note, 0.8, flags), 0.9);
  const tr = centroidTrace(mono(l, r), 0.005, 0.6);
  // only windows where the note has some level (the very first ms are almost silent)
  const top = Math.max(...tr.map((p) => p.db));
  const loud = tr.filter((p) => p.db > top - 20);
  let pk = loud[0];
  for (const p of loud) if (p.c > pk.c) pk = p;
  const late = tr.filter((p) => p.t > 0.4);
  const settled = late.reduce((s, p) => s + p.c, 0) / late.length;
  return {
    row: `${preset} ${midiName(note)}${flags & FLAG.ACCENT ? ' accented' : ''}: the centroid peaks at ${(pk.t * 1000).toFixed(0)} ms at ${pk.c.toFixed(0)} Hz, settles at ${settled.toFixed(0)} Hz (x${(pk.c / settled).toFixed(2)}); trace every 20 ms: ${tr.filter((_, i) => i % 4 === 0 && i < 48).map((p) => p.c.toFixed(0)).join(' ')}`,
    peakT: pk.t,
    peakC: pk.c,
    settled,
  };
}

/** 3. The mutes on a trumpet at A4: harmon's share between 1.2 and 3 kHz, cup's highs against open, the plunger's centroid closed and open. */
export function muteReport(note = 69): { rows: string[]; harmonShare: number; cupHighDb: number; plungerOct: number } {
  const render = (opts: BrassOpts): Float64Array => {
    const ctx = brassCtx();
    const v = new Brass(ctx, { preset: 'trumpet', ...STILL, breath: 0, ...opts });
    const { l, r } = play(v, ctx, held(note, 1.1), 1.2);
    return mono(l, r);
  };
  const a = Math.round(0.3 * SR);
  const b = Math.round(1.0 * SR);
  const share = (x: Float64Array, lo: number, hi: number): number => Math.pow(10, (bandDb(x, lo, hi, a, b) - bandDb(x, 20, 20000, a, b)) / 10);
  const open = render({ mute: 'open' });
  const harmon = render({ mute: 'harmon' });
  const cup = render({ mute: 'cup' });
  const p0 = render({ mute: 'plunger', wah: 0, wahLfo: 0 });
  const p1 = render({ mute: 'plunger', wah: 1, wahLfo: 0 });
  const hs = share(harmon, 1200, 3000);
  const hi = (x: Float64Array): number => bandDb(x, 3000, 20000, a, b) - bandDb(x, 20, 20000, a, b);
  const cupHighDb = hi(cup) - hi(open);
  const c0 = centroid(p0, a, b);
  const c1 = centroid(p1, a, b);
  const lv = (x: Float64Array): string => rmsDb(x, a, b).toFixed(1);
  return {
    rows: [
      `harmon: ${(hs * 100).toFixed(0)} % of the energy between 1.2 and 3 kHz (open: ${(share(open, 1200, 3000) * 100).toFixed(0)} %); between 1.5 and 2.5 kHz ${(share(harmon, 1500, 2500) * 100).toFixed(0)} %`,
      `cup: the share above 3 kHz ${cupHighDb.toFixed(1)} dB against open (open ${hi(open).toFixed(1)} dB of the total, cup ${hi(cup).toFixed(1)})`,
      `plunger: centroid closed (wah 0) ${c0.toFixed(0)} Hz, open (wah 1) ${c1.toFixed(0)} Hz: ${Math.log2(c1 / c0).toFixed(2)} octaves`,
      `levels before calibration (rms dB): open ${lv(open)}, cup ${lv(cup)}, harmon ${lv(harmon)}, plunger closed ${lv(p0)}, open ${lv(p1)}`,
    ],
    harmonShare: hs,
    cupHighDb,
    plungerOct: Math.log2(c1 / c0),
  };
}

/**
 * 4. A `{fall}` (or `{doit}`, dir +1) on a trumpet-section note at C5, held 0.5 s: the pitch and level over the fall, every 25 ms; `drop` is
 * the pitch change over the last 0.2 s of the sounding note (from the window centred 0.05 s after the note's end to the one centred 0.23 s
 * after it), `fadeDb` the level change over the same span.
 */
export function fallReport(dir: -1 | 1 = -1, preset = 'trumpet-section', note = 72): { row: string; drop: number; fadeDb: number; endS: number } {
  const ctx = brassCtx();
  const v = new Brass(ctx, { preset, human: 0, vibDepth: 0, ensemble: 0, breath: 0 });
  const { l, r } = play(v, ctx, held(note, 0.5, dir < 0 ? FLAG.FALL : FLAG.DOIT), 1.0);
  const x = mono(l, r);
  const e = Math.round(0.5 * SR);
  const n = 960; // 20 ms
  const pitchAt = (t: number): number => 12 * Math.log2(yinPitch(x, e + Math.round(t * SR) - n / 2, n, 150, 2500) / mtof(note));
  const lvAt = (t: number): number => rmsDb(x, e + Math.round(t * SR) - n / 2, e + Math.round(t * SR) + n / 2);
  const pts: string[] = [];
  for (let t = 0.0; t <= 0.24; t += 0.025) pts.push(`${(t * 1000).toFixed(0)} ms ${pitchAt(Math.max(t, 0.011)).toFixed(1)} st ${lvAt(Math.max(t, 0.011)).toFixed(0)} dB`);
  // where the sound has ended: the last 10 ms over -120 dB
  let endS = 0;
  for (let i = e; i < x.length; i += 480) if (rmsDb(x, i, i + 480) > -120) endS = (i - e) / SR;
  const drop = pitchAt(0.23) - pitchAt(0.05);
  const fadeDb = lvAt(0.23) - lvAt(0.05);
  return {
    row: `${dir < 0 ? 'fall' : 'doit'} on ${preset} ${midiName(note)} (fallDepth 7, fallTime 0.25 s), from the note's end: ${pts.join(', ')}; over the last 0.2 s ${drop >= 0 ? '+' : ''}${drop.toFixed(1)} semitones, ${fadeDb.toFixed(1)} dB; silent after ${(endS * 1000).toFixed(0)} ms`,
    drop,
    fadeDb,
    endS,
  };
}

/**
 * 5. A slur in legato mode (trumpet, G4 then C5~ tied, as the engine plays a tie: no note-off between): the centroid after the join against
 * the settled C5, and the same for a C5 tongued again (a new attack: the blat). Also the level across the join.
 */
export function slurReport(preset = 'trumpet', from = 67, to = 72): { rows: string[]; slurPeak: number; tonguedPeak: number; dipDb: number; glideMs: number } {
  const run = (tie: boolean): Float64Array => {
    const ctx = brassCtx();
    const v = new Brass(ctx, { preset, ...STILL, breath: 0 });
    const evs: BEvent[] = [
      { t: 0, kind: 'on', note: from },
      ...(tie ? [] : [{ t: 0.55, kind: 'off' as const, note: from }]),
      { t: 0.6, kind: 'on', note: to, flags: tie ? FLAG.SLIDE : 0 },
      { t: 1.4, kind: 'off', note: to },
    ];
    const { l, r } = play(v, ctx, evs, 1.5);
    return mono(l, r);
  };
  const peakOver = (x: Float64Array): number => {
    const tr = centroidTrace(x, 0.6, 0.7);
    const settled = centroidTrace(x, 1.0, 1.3).reduce((s, p, _, a) => s + p.c / a.length, 0);
    return Math.max(...tr.map((p) => p.c)) / settled;
  };
  const tied = run(true);
  const tongued = run(false);
  const j = Math.round(0.6 * SR);
  const before = rmsDb(tied, j - 4800, j);
  let lowest = Infinity;
  for (let k = j; k < j + 0.15 * SR; k += 240) lowest = Math.min(lowest, rmsDb(tied, k, k + 480));
  const slurPeak = peakOver(tied);
  const tonguedPeak = peakOver(tongued);
  // the pitch on the way: every 10 ms from the join
  const pts: string[] = [];
  let reached = -1;
  for (let k = 0; k < 30; k++) {
    const f = yinPitch(tied, j + Math.round(k * 0.01 * SR), 1920, 70, 2000);
    pts.push(f.toFixed(0));
    if (reached < 0 && Math.abs(cents(f, mtof(to))) < 20) reached = k * 10;
  }
  return {
    rows: [
      `${preset}, ${midiName(from)} slurred to ${midiName(to)}: the centroid in the 100 ms after the join at most x${slurPeak.toFixed(2)} the settled ${midiName(to)}'s; tongued again: x${tonguedPeak.toFixed(2)} (the blat)`,
      `the level across the slur: ${before.toFixed(1)} dB before, lowest 10 ms after ${lowest.toFixed(1)} dB (dip ${(before - lowest).toFixed(1)} dB); pitch every 10 ms (Hz): ${pts.slice(0, 16).join(' ')}; within 20 cents of ${midiName(to)} after ${reached} ms`,
    ],
    slurPeak,
    tonguedPeak,
    dipDb: before - lowest,
    glideMs: reached,
  };
}

/**
 * 6. A section on a held unison note, over `seeds` seeds (every song seeds its channels differently): the beating of the level in 40 ms
 * windows from 1 to 3 s on the mono sum, as its peak-to-trough and as its typical swing (the 10th to the 90th percentile), each the median
 * over the seeds with its range; the width and how far the mono sum is under the stereo level (the first seed).
 */
export function sectionReport(preset = 'trumpet-section', note = 67, seeds = 12): { row: string; swing: number; swingMax: number; peak: number; peakMax: number; sideSwing: number; monoLossDb: number; sideToMidDb: number } {
  const lev = (x: Float64Array): number[] => {
    const o: number[] = [];
    for (let t = 1.0; t < 3.0; t += 0.01) {
      const s = Math.round(t * SR);
      o.push(rmsDb(x, s, s + 1920));
    }
    return o.sort((p, q) => p - q);
  };
  const q = (e: number[], p: number): number => e[Math.round(p * (e.length - 1))];
  const med = (a: number[]): number => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
  const peaks: number[] = [];
  const swings: number[] = [];
  const sides: number[] = [];
  let w = { sideToMidDb: 0, monoLossDb: 0, corr: 0 };
  for (let k = 0; k < seeds; k++) {
    const ctx = brassCtx(SR, 120, (k + 1) * 7919);
    const v = new Brass(ctx, preset);
    const { l, r } = play(v, ctx, held(note, 3.2), 3.3);
    const e = lev(mono(l, r));
    peaks.push(e[e.length - 1] - e[0]);
    swings.push(q(e, 0.9) - q(e, 0.1));
    const el = lev(l);
    const er = lev(r);
    sides.push((q(el, 0.9) - q(el, 0.1) + q(er, 0.9) - q(er, 0.1)) / 2);
    if (k === 0) w = width(l, r, Math.round(1 * SR), Math.round(3 * SR));
  }
  const rng = (a: number[]): string => `${Math.min(...a).toFixed(1)}-${Math.max(...a).toFixed(1)}`;
  return {
    row: `${preset} ${midiName(note)} held, ${seeds} seeds: beating on the mono sum, typical swing ${med(swings).toFixed(1)} dB (${rng(swings)}), peak to trough ${med(peaks).toFixed(1)} dB (${rng(peaks)}); typical swing on each side ${med(sides).toFixed(1)} dB; side/mid ${w.sideToMidDb.toFixed(1)} dB, mono sum ${w.monoLossDb.toFixed(2)} dB under the stereo level`,
    swing: med(swings),
    swingMax: Math.max(...swings),
    peak: med(peaks),
    peakMax: Math.max(...peaks),
    sideSwing: med(sides),
    monoLossDb: w.monoLossDb,
    sideToMidDb: w.sideToMidDb,
  };
}

/**
 * 7. Octave layers: horn-section at A4 with `octaves: [0, -12]` against each layer alone (the same players, human 0): the level of the
 * whole, the lower layer's own harmonics (odd multiples of 220 Hz, which only it has) against that layer alone.
 */
export function octaveReport(note = 69): { rows: string[]; lowDb: number; totalDb: number; upperDb: number; pitches: readonly number[] } {
  const render = (octaves: number[]): { x: Float64Array; v: Brass } => {
    const ctx = brassCtx();
    const v = new Brass(ctx, { preset: 'horn-section', ...STILL, breath: 0, octaves });
    const { l, r } = play(v, ctx, held(note, 1.2), 1.3);
    return { x: mono(l, r), v };
  };
  const both = render([0, -12]);
  const up = render([0]).x;
  const low = render([-12]).x;
  const a = Math.round(0.3 * SR);
  const b = Math.round(1.1 * SR);
  const f = mtof(note) / 2;
  const odd = (x: Float64Array): number => {
    let s = 0;
    for (const k of [1, 3, 5, 7]) s += Math.pow(10, bandDb(x, k * f - 15, k * f + 15, a, b) / 10);
    return 10 * Math.log10(s);
  };
  const lowDb = odd(both.x) - odd(low);
  const totalDb = rmsDb(both.x, a, b) - rmsDb(up, a, b);
  const upperDb = rmsDb(up, a, b) - rmsDb(low, a, b);
  return {
    rows: [
      `horn-section A4 with octaves [0, -12]: the lower layer's own harmonics ${lowDb.toFixed(1)} dB against that layer alone; the whole ${totalDb.toFixed(1)} dB against the upper layer alone; upper layer alone ${upperDb.toFixed(1)} dB against the lower alone; pitches [${both.v.pitches.join(', ')}]`,
    ],
    lowDb,
    totalDb,
    upperDb,
    pitches: both.v.pitches,
  };
}

/** 8. CPU: ms per second of audio (best of three) with these notes held. */
export function cpu(preset: string, notes: number[], seconds = 6): number {
  let best = Infinity;
  for (let k = 0; k < 3; k++) {
    const ctx = brassCtx();
    const v = new Brass(ctx, preset);
    const l = new Float64Array(64);
    const r = new Float64Array(64);
    for (const n of notes) v.noteOn(n, 0.8, 0, 0);
    for (let i = 0; i < 300; i++) v.process(l, r, 64);
    const blocks = Math.round((seconds * SR) / 64);
    const t0 = performance.now();
    for (let i = 0; i < blocks; i++) {
      ctx.transport.beat += 64 / 24000;
      v.process(l, r, 64);
    }
    best = Math.min(best, (performance.now() - t0) / seconds);
  }
  return best;
}

// ── main ─────────────────────────────────────────────────────────────────────

const isMain = typeof process !== 'undefined' && /brass-lab/.test(process.argv[1] ?? '');
if (isMain) {
  const only = process.argv[2] ?? '';
  const want = (s: string): boolean => !only || only === s;
  if (want('tuning')) {
    const t = tuningReport();
    console.log(`1. tuning, human 0, no vibrato, scoop or detune (worst ${t.worst.toFixed(2)} cents)`);
    for (const r of t.rows) console.log('   ' + r);
  }
  if (want('bright')) {
    console.log('2. brightness follows loudness');
    for (const [p, n] of [['trumpet', 67], ['trumpet-section', 67], ['trombone', 48], ['french-horn', 60], ['tuba', 36], ['muted-trumpet', 69]] as [string, number][]) console.log('   ' + brightReport(p, n).row);
    for (const [p, n] of [['trumpet', 67], ['trombone', 48], ['french-horn', 60], ['tuba', 36]] as [string, number][]) console.log('   ' + blatReport(p, n).row);
    console.log('   ' + blatReport('trumpet-section', 67, 0, { human: 0, vibDepth: 0, scoop: 0 }).row + ' (its players detuned)');
    console.log('   ' + blatReport('trumpet', 67, FLAG.ACCENT).row);
  }
  if (want('mutes')) {
    console.log('3. mutes (trumpet, A4)');
    for (const r of muteReport().rows) console.log('   ' + r);
  }
  if (want('fall')) {
    console.log('4. falls and doits');
    console.log('   ' + fallReport(-1).row);
    console.log('   ' + fallReport(1).row);
  }
  if (want('slur')) {
    console.log('5. a slur in legato mode');
    for (const r of slurReport().rows) console.log('   ' + r);
    for (const r of slurReport('trombone', 52, 57).rows) console.log('   ' + r);
  }
  if (want('section')) {
    console.log('6. sections');
    for (const [p, n] of [['trumpet-section', 67], ['trumpet-section', 79], ['trombone-section', 48], ['horn-section', 67], ['horns-epic', 60]] as [string, number][]) console.log('   ' + sectionReport(p, n).row);
  }
  if (want('octaves')) {
    console.log('7. octave layers');
    for (const r of octaveReport().rows) console.log('   ' + r);
  }
  if (want('cpu')) {
    console.log('8. CPU (ms per second of audio, best of three)');
    console.log(`   trumpet-section, a three-note chord: ${cpu('trumpet-section', [67, 71, 74]).toFixed(2)}`);
    console.log(`   muted-trumpet, one note: ${cpu('muted-trumpet', [69]).toFixed(2)}`);
    for (const p of Object.keys(BRASS_PRESETS)) console.log(`   ${p.padEnd(17)} 3 notes held: ${cpu(p, [57, 60, 64]).toFixed(2)}`);
  }
}
