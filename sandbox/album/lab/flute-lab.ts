/**
 * The flute's measurements: tuning over each preset's register, the harmonics against the preset's table (and `hollow`), breath that follows
 * the pitch, the chiff of a tongued note against a slur, the scoop, brightness against breath pressure, the cost.
 *   node sandbox/album/run.mjs sandbox/album/lab/flute-lab.ts [section]
 * Sections: tuning harmonics breath chiff scoop bright articulation cpu (default: all). The helpers are exported for tests/album-flute.test.ts.
 *
 * The breath alone: at `human` 0 the tone is the same for every seed (its oscillator starts at phase 0 and nothing random moves it) while
 * the noise is seeded, so half the difference of two renders with different seeds is the noise of one render (in power: the two noises are
 * independent, so the difference has twice the power of one).
 */
import { FLAG, Transport } from '../../../src/audio/album/instrument';
import type { Ctx } from '../../../src/audio/album/instrument';
import { FLUTE_PRESETS, Flute, harmonicTable } from '../../../src/audio/album/instruments/flute';
import type { FluteOpts } from '../../../src/audio/album/instruments/flute';
import { powerSpectrum, spectralCentroid, welch } from '../../../src/audio/analysis';
import { cents, measurePitch, mtof, rmsDb } from './voice-lab';
import { yinPitch } from './brass-lab';

export const SR = 48000;

export function fluteCtx(sr = SR, bpm = 120, seed = 12345): Ctx {
  return { sr, bpm, barBeats: 4, transport: new Transport(), seed };
}

export interface FEvent {
  /** seconds */
  t: number;
  kind: 'on' | 'off';
  note: number;
  vel?: number;
  flags?: number;
  /** the planned length in seconds the engine would pass to noteOn (default: none) */
  dur?: number;
}

/** Plays events into the flute in blocks of at most `block` frames (cut at events) and returns its output (mono: the left buffer). */
export function play(v: Flute, ctx: Ctx, events: FEvent[], seconds: number, block = 64, auto?: (t: number, v: Flute) => void): Float64Array {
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
  return l;
}

/** A held note from 0 to `dur` seconds. */
export const held = (note: number, dur: number, flags = 0, vel = 0.8): FEvent[] => [
  { t: 0, kind: 'on', note, flags, vel, dur },
  { t: dur, kind: 'off', note },
];

/** Options that take every random and moving part of the pitch out (for tuning and spectra). */
export const STILL: FluteOpts = { human: 0, vibDepth: 0, scoop: 0 };

/** The register each preset is written for (its doc), as MIDI notes. */
export const REGISTER: Record<string, [number, number]> = {
  shakuhachi: [62, 86], // D4 - D6
  bansuri: [57, 81], // A3 - A5
  'pan-flute': [67, 91], // G4 - G6
  ney: [57, 81], // A3 - A5
  'tin-whistle': [74, 98], // D5 - D7
  'concert-flute': [60, 96], // C4 - C7
  ocarina: [72, 96], // C5 - C7
};

/** The phrase each preset is calibrated on (levels.ts, at 120 BPM, four bars) and the loudness its role asks for (LUFS): a lead, -20. */
export const FLUTE_PHRASE: Record<string, [string, number]> = {
  shakuhachi: ['D5 - - - F5 - - - A5 - - - G5 - - -', -20],
  bansuri: ['A4 - - - C5 - - - E5 - - - D5 - - -', -20],
  'pan-flute': ['D5 - - - F5 - - - A5 - - - G5 - - -', -20],
  ney: ['A4 - - - C5 - - - E5 - - - D5 - - -', -20],
  'tin-whistle': ['D6 - - - F6 - - - A6 - - - G6 - - -', -20],
  'concert-flute': ['A4 - - - C5 - - - E5 - - - D5 - - -', -20],
  ocarina: ['C6 - - - E6 - - - G6 - - - F6 - - -', -20],
};

const midiName = (m: number): string => ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][m % 12] + String(Math.floor(m / 12) - 1);

/** The spectral centroid (Hz) of x[start, end) (Welch, 50 Hz to 12 kHz). */
export function centroid(x: ArrayLike<number>, start: number, end: number, nfft = 4096, sr = SR): number {
  return spectralCentroid(end - start >= nfft ? welch(x as Float64Array, nfft, start, end) : powerSpectrum(x as Float64Array, start, nfft), sr, 50, 12000);
}

/** The amplitude of the component at `f` Hz in x[start, end) (a Hann-windowed direct DFT, scaled so that a sine of amplitude A reads A). */
export function amplitudeAt(x: ArrayLike<number>, f: number, start: number, end: number, sr = SR): number {
  const n = end - start;
  const w = (2 * Math.PI * f) / sr;
  let re = 0;
  let im = 0;
  let ws = 0;
  for (let i = 0; i < n; i++) {
    const h = 0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 0.5)) / n);
    re += x[start + i] * h * Math.cos(w * i);
    im -= x[start + i] * h * Math.sin(w * i);
    ws += h;
  }
  return (2 * Math.sqrt(re * re + im * im)) / ws;
}

/** The levels (dB against the fundamental) of the first `count` harmonics of x[start, end), each read at its exact frequency. */
export function harmonicLevels(x: ArrayLike<number>, f0: number, start: number, end: number, count = 6): number[] {
  const a1 = amplitudeAt(x, f0, start, end);
  const out: number[] = [];
  for (let k = 1; k <= count; k++) out.push(20 * Math.log10(amplitudeAt(x, k * f0, start, end) / a1 + 1e-30));
  return out;
}

/**
 * The breath alone (see the header): `noise` is the difference of the first render and one with another seed over the square root of two,
 * `power` its power per sample averaged over `pairs` such differences (a steadier estimate over short windows), `full` the first render,
 * `mean` the mean of all 2 `pairs` renders: the tone, with 1 / (2 `pairs`) of the noise's power left in it.
 */
export function breathAlone(opts: FluteOpts, events: FEvent[], seconds: number, pairs = 1): { noise: Float64Array; power: Float64Array; full: Float64Array; mean: Float64Array; renders: number } {
  const render = (seed: number): Float64Array => {
    const c = fluteCtx(SR, 120, seed);
    return play(new Flute(c, { ...opts, human: 0 }), c, events, seconds);
  };
  const full = render(12345);
  let noise = new Float64Array(0);
  const power = new Float64Array(full.length);
  const mean = new Float64Array(full.length);
  for (let k = 0; k < pairs; k++) {
    const a = k === 0 ? full : render(12345 + 1000 * k);
    const b = render(777 + 1000 * k);
    const d = Float64Array.from(a, (x, i) => (x - b[i]) / Math.SQRT2);
    for (let i = 0; i < d.length; i++) mean[i] += (a[i] + b[i]) / (2 * pairs);
    if (k === 0) noise = d;
    for (let i = 0; i < d.length; i++) power[i] += (d[i] * d[i]) / pairs;
  }
  return { noise, power, full, mean, renders: 2 * pairs };
}

// ── the measurements ─────────────────────────────────────────────────────────

/** 1. Tuning, human 0, no vibrato or scoop: cents off at the bottom, the middle and the top of each preset's register. */
export function tuningReport(): { rows: string[]; worst: number } {
  const rows: string[] = [];
  let worst = 0;
  for (const [name, [lo, hi]] of Object.entries(REGISTER)) {
    const cs: string[] = [];
    for (const note of [lo, Math.round((lo + hi) / 2), hi]) {
      const ctx = fluteCtx();
      const v = new Flute(ctx, { preset: name, ...STILL });
      const x = play(v, ctx, held(note, 1.2), 1.25);
      const c = cents(measurePitch(x, mtof(note), Math.round(0.4 * SR), Math.round(0.6 * SR)), mtof(note));
      worst = Math.max(worst, Math.abs(c));
      cs.push(`${midiName(note)} ${c >= 0 ? '+' : ''}${c.toFixed(2)}`);
    }
    rows.push(`${name.padEnd(14)} ${cs.join('   ')}`);
  }
  return { rows, worst };
}

/**
 * 2. Harmonics: the levels of the first six harmonics of a held note (the middle of the register, 0.4 to 1.0 s, no breath) against the
 * preset's table (harmonicTable at its `tone` and `hollow`); and with `hollow` 1 the even harmonics against their odd neighbours.
 */
export function harmonicReport(name: string, opts: FluteOpts = {}): { row: string; worst: number; measured: number[]; table: number[] } {
  const [lo, hi] = REGISTER[name];
  const note = Math.round((lo + hi) / 2);
  const ctx = fluteCtx();
  const o = { preset: name, ...STILL, breath: 0, ...opts };
  const v = new Flute(ctx, o);
  const x = play(v, ctx, held(note, 1.1), 1.15);
  const measured = harmonicLevels(x, mtof(note), Math.round(0.4 * SR), Math.round(1.0 * SR));
  const tone = v.params.tone;
  const hollow = v.params.hollow;
  const table = harmonicTable(tone, hollow).slice(0, 6);
  let worst = 0;
  for (let k = 0; k < 6; k++) worst = Math.max(worst, Math.abs(measured[k] - table[k]));
  const extra = Object.keys(opts).length ? ` ${JSON.stringify(opts)}` : '';
  return {
    row: `${name}${extra} ${midiName(note)} (tone ${tone}, hollow ${hollow}): measured ${measured.map((d) => d.toFixed(1)).join(' ')} dB; table ${table.map((d) => d.toFixed(1)).join(' ')}; worst ${worst.toFixed(2)} dB`,
    worst,
    measured,
    table,
  };
}

/** 2b. `hollow` 1: how far each even harmonic (2, 4, 6) is under the weaker of its odd neighbours (dB; positive is under). */
export function hollowReport(name = 'pan-flute'): { row: string; least: number } {
  const [lo, hi] = REGISTER[name];
  const note = Math.round((lo + hi) / 2);
  const ctx = fluteCtx();
  const x = play(new Flute(ctx, { preset: name, ...STILL, breath: 0, hollow: 1 }), ctx, held(note, 1.1), 1.15);
  const m = harmonicLevels(x, mtof(note), Math.round(0.4 * SR), Math.round(1.0 * SR), 7);
  const gaps = [1, 3, 5].map((k) => Math.min(m[k - 1], m[k + 1]) - m[k]);
  return { row: `${name} with hollow 1: the even harmonics 2, 4, 6 are ${gaps.map((g) => g.toFixed(1)).join(', ')} dB under the weaker odd neighbour`, least: Math.min(...gaps) };
}

/**
 * 3. Breath follows the pitch: the breath alone of a held note (0.4 to 1.4 s), its power in sixth-octave bands from 100 Hz to 16 kHz; the
 * centre of the strongest band against the fundamental (in octaves), for notes an octave apart.
 */
export function breathReport(name = 'concert-flute', notes = [69, 81]): { rows: string[]; offsets: number[] } {
  const rows: string[] = [];
  const offsets: number[] = [];
  for (const note of notes) {
    const { noise } = breathAlone({ preset: name, vibDepth: 0, scoop: 0 }, held(note, 1.5), 1.55);
    const nfft = 8192;
    const psd = welch(noise, nfft, Math.round(0.4 * SR), Math.round(1.4 * SR));
    const df = SR / nfft;
    let best = 0;
    let bestF = 0;
    const bands: string[] = [];
    for (let c = 100; c < 16000; c *= Math.pow(2, 1 / 6)) {
      const lo = c * Math.pow(2, -1 / 12);
      const hi = c * Math.pow(2, 1 / 12);
      let s = 0;
      for (let i = Math.ceil(lo / df); i <= Math.floor(hi / df); i++) s += psd[i];
      if (s > best) {
        best = s;
        bestF = c;
      }
      bands.push(`${c.toFixed(0)}:${(10 * Math.log10(s + 1e-30)).toFixed(0)}`);
    }
    const off = Math.log2(bestF / mtof(note));
    offsets.push(off);
    const toneDb = rmsDb(play(new Flute(fluteCtx(), { preset: name, ...STILL, breath: 0 }), fluteCtx(), held(note, 1.5), 1.55), Math.round(0.4 * SR), Math.round(1.4 * SR));
    rows.push(`${name} ${midiName(note)} (${mtof(note).toFixed(0)} Hz): the breath's strongest sixth-octave band at ${bestF.toFixed(0)} Hz (${off >= 0 ? '+' : ''}${off.toFixed(2)} octaves from the fundamental); breath ${(rmsDb(noise, Math.round(0.4 * SR), Math.round(1.4 * SR)) - toneDb).toFixed(1)} dB against the tone`);
  }
  return { rows, offsets };
}

/** The noise-to-tone ratio (dB) over [a, b) of a breathAlone result: the breath's power against the tone's (at most 40 dB). */
function ntr(x: { power: Float64Array; mean: Float64Array; renders: number }, a: number, b: number): number {
  let n = 0;
  let m = 0;
  for (let i = a; i < b; i++) {
    n += x.power[i] / (b - a);
    m += (x.mean[i] * x.mean[i]) / (b - a);
  }
  const tone = m - n / x.renders;
  return 10 * Math.log10(n / Math.max(tone, n * 1e-4));
}

/**
 * 4. Chiff and slur: two notes, the second tongued (after a short rest) or slurred (`~`, tied as the engine ties it): the noise-to-tone ratio
 * of the first 60 ms of the second note against that of its sustain, and the level through a slur (its lowest 10 ms against the 50 ms before).
 */
export function chiffReport(name = 'concert-flute', from = 69, to = 74): { rows: string[]; tonguedDb: number; slurDb: number; dipDb: number; firstDb: number } {
  const T = 0.6;
  const tongued: FEvent[] = [{ t: 0, kind: 'on', note: from }, { t: T - 0.08, kind: 'off', note: from }, { t: T, kind: 'on', note: to }, { t: T + 0.8, kind: 'off', note: to }];
  const slurred: FEvent[] = [{ t: 0, kind: 'on', note: from }, { t: T, kind: 'on', note: to, flags: FLAG.SLIDE }, { t: T + 0.8, kind: 'off', note: to }];
  const opts: FluteOpts = { preset: name, vibDepth: 0, scoop: 0 };
  const j = Math.round(T * SR);
  const w60 = Math.round(0.06 * SR);
  const sus = [Math.round((T + 0.4) * SR), Math.round((T + 0.75) * SR)] as const;
  const a = breathAlone(opts, tongued, T + 1, 4);
  const b = breathAlone(opts, slurred, T + 1, 4);
  const tonguedDb = ntr(a, j, j + w60) - ntr(a, sus[0], sus[1]);
  const slurDb = ntr(b, j, j + w60) - ntr(b, sus[0], sus[1]);
  // the first note, tongued from silence
  const firstDb = ntr(a, 0, w60) - ntr(a, Math.round(0.3 * SR), Math.round(0.5 * SR));
  // the level through the slur, on the tone alone (no breath), in 10 ms windows over the glide
  const c = fluteCtx();
  const x = play(new Flute(c, { ...opts, human: 0, breath: 0 }), c, slurred, T + 1);
  const before = rmsDb(x, j - 2400, j);
  let lowest = Infinity;
  for (let k = j; k < j + 0.4 * SR; k += 240) lowest = Math.min(lowest, rmsDb(x, k, k + 480));
  return {
    rows: [
      `${name}: a tongued note's noise-to-tone ratio in its first 60 ms is ${tonguedDb.toFixed(1)} dB over its sustain's (the first note, from silence: ${firstDb.toFixed(1)} dB); a slurred note's ${slurDb.toFixed(1)} dB`,
      `${name}: the level through a slur ${midiName(from)} to ${midiName(to)}: lowest 10 ms ${(before - lowest).toFixed(2)} dB under the 50 ms before it`,
    ],
    tonguedDb,
    slurDb,
    dipDb: before - lowest,
    firstDb,
  };
}

/** 5. The scoop: the pitch of a tongued note every 25 ms from 10 ms (semitones from the note), and how far off it is after 0.25 s (cents). */
export function scoopReport(name = 'shakuhachi', note = 74): { row: string; start: number; at250: number } {
  const ctx = fluteCtx();
  const v = new Flute(ctx, { preset: name, human: 0, vibDepth: 0, breath: 0, chiff: 0 });
  const x = play(v, ctx, held(note, 0.6), 0.65);
  const n = 960;
  const pitchAt = (t: number): number => 12 * Math.log2(yinPitch(x, Math.round(t * SR) - n / 2, n, 150, 2500) / mtof(note));
  const pts: string[] = [];
  for (let t = 0.012; t <= 0.3; t += 0.025) pts.push(`${(t * 1000).toFixed(0)} ms ${pitchAt(t).toFixed(2)}`);
  const at250 = cents(measurePitch(x, mtof(note), Math.round(0.25 * SR), 2400), mtof(note));
  const start = pitchAt(0.012);
  return { row: `${name} ${midiName(note)}, scoop ${v.params.scoop}: pitch in semitones from the note, ${pts.join(', ')}; at 0.25 s ${at250.toFixed(1)} cents`, start, at250 };
}

/** 6. Pressure and brightness: the centroid of a held note's sustain (0.3 to 1.0 s, no breath) at velocity 1 against 0.3, in octaves. */
export function brightReport(name = 'concert-flute', note = 72, opts: FluteOpts = { breath: 0 }): { row: string; octaves: number } {
  const c = (vel: number): number => {
    const ctx = fluteCtx();
    const x = play(new Flute(ctx, { preset: name, ...STILL, ...opts }), ctx, held(note, 1.1, 0, vel), 1.2);
    return centroid(x, Math.round(0.3 * SR), Math.round(1.0 * SR));
  };
  const c1 = c(1);
  const c03 = c(0.3);
  const oct = Math.log2(c1 / c03);
  return { row: `${name} ${midiName(note)}${opts.breath === 0 ? '' : ' (with its breath)'}: centroid at velocity 1 ${c1.toFixed(0)} Hz, at 0.3 ${c03.toFixed(0)} Hz: ${oct.toFixed(2)} octaves`, octaves: oct };
}

/**
 * 6b. Articulations: the tongue's dip on a repeated note (its lowest 4 ms against the 100 ms before), the overblown octave of an accent
 * (the second harmonic against the fundamental in the first 70 ms, with the chiff against without it), and how long a slur takes to come
 * within 20 cents of its note for each preset (`glide`).
 */
export function articulationReport(): string[] {
  const rows: string[] = [];
  {
    const ctx = fluteCtx();
    const x = play(new Flute(ctx, { preset: 'concert-flute', ...STILL, breath: 0, chiff: 0 }), ctx, [{ t: 0, kind: 'on', note: 72 }, { t: 0.5, kind: 'on', note: 72 }, { t: 1, kind: 'off', note: 72 }], 1.1);
    let m = Infinity;
    let at = 0;
    for (let k = Math.round(0.5 * SR); k < 0.56 * SR; k += 96) {
      const d = rmsDb(x, k, k + 192);
      if (d < m) {
        m = d;
        at = k / SR - 0.5;
      }
    }
    rows.push(`the tongue on a repeated note (concert-flute C5): the level dips ${(rmsDb(x, Math.round(0.4 * SR), Math.round(0.5 * SR)) - m).toFixed(1)} dB, lowest ${(at * 1000).toFixed(0)} ms after the new note`);
  }
  {
    const h2 = (chiff: number): number => {
      const ctx = fluteCtx();
      const x = play(new Flute(ctx, { preset: 'concert-flute', ...STILL, breath: 0, chiff }), ctx, held(72, 0.8, FLAG.ACCENT, 1), 0.9);
      const a = Math.round(0.01 * SR);
      const b = Math.round(0.07 * SR);
      return 20 * Math.log10(amplitudeAt(x, 2 * mtof(72), a, b) / amplitudeAt(x, mtof(72), a, b));
    };
    const on = h2(0.4);
    const off = h2(0);
    rows.push(`an accent's overblown octave (concert-flute C5, 10 to 70 ms): the 2nd harmonic ${on.toFixed(1)} dB against the fundamental, ${off.toFixed(1)} without the chiff (+${(on - off).toFixed(1)} dB)`);
  }
  const slur: string[] = [];
  for (const name of Object.keys(FLUTE_PRESETS)) {
    const [lo] = REGISTER[name];
    const from = lo + 7;
    const to = lo + 10;
    const ctx = fluteCtx();
    const x = play(new Flute(ctx, { preset: name, ...STILL, breath: 0 }), ctx, [{ t: 0, kind: 'on', note: from }, { t: 0.5, kind: 'on', note: to, flags: FLAG.SLIDE }, { t: 1.2, kind: 'off', note: to }], 1.3);
    let reached = -1;
    for (let k = 0; k < 60 && reached < 0; k++) if (Math.abs(cents(yinPitch(x, Math.round((0.5 + k * 0.01) * SR), 1920, 150, 2500), mtof(to))) < 20) reached = k * 10;
    slur.push(`${name} ${reached} ms`);
  }
  rows.push(`a slur up a minor third comes within 20 cents of its note after (40 ms windows from the join): ${slur.join(', ')}`);
  return rows;
}

/** 7. CPU: ms per second of audio (best of three), one flute with these notes held. */
export function cpu(preset: string, notes: number[], seconds = 6, opts: FluteOpts = {}): number {
  let best = Infinity;
  for (let k = 0; k < 3; k++) {
    const ctx = fluteCtx();
    const v = new Flute(ctx, { preset, ...opts });
    const l = new Float64Array(64);
    const r = new Float64Array(64);
    for (const n of notes) v.noteOn(n, 0.8, 0, 0);
    for (let i = 0; i < 300; i++) v.process(l, r, 64);
    const blocks = Math.round((seconds * SR) / 64);
    const t0 = performance.now();
    for (let i = 0; i < blocks; i++) v.process(l, r, 64);
    best = Math.min(best, (performance.now() - t0) / seconds);
  }
  return best;
}

// ── main ─────────────────────────────────────────────────────────────────────

const isMain = typeof process !== 'undefined' && /flute-lab/.test(process.argv[1] ?? '');
if (isMain) {
  const only = process.argv[2] ?? '';
  const want = (s: string): boolean => !only || only === s;
  if (want('tuning')) {
    const t = tuningReport();
    console.log(`1. tuning, human 0, no vibrato or scoop (worst ${t.worst.toFixed(2)} cents)`);
    for (const r of t.rows) console.log('   ' + r);
  }
  if (want('harmonics')) {
    console.log('2. harmonics of a held note against the preset\'s table (no breath)');
    for (const p of Object.keys(FLUTE_PRESETS)) console.log('   ' + harmonicReport(p).row);
    console.log('   ' + hollowReport('pan-flute').row);
    console.log('   ' + hollowReport('concert-flute').row);
    console.log('   ' + hollowReport('ocarina').row);
  }
  if (want('breath')) {
    console.log('3. breath follows the pitch');
    for (const p of Object.keys(FLUTE_PRESETS)) {
      if (p === 'ocarina') continue;
      const [lo] = REGISTER[p];
      for (const r of breathReport(p, [lo + 5, lo + 17]).rows) console.log('   ' + r);
    }
  }
  if (want('chiff')) {
    console.log('4. chiff and slur');
    for (const p of Object.keys(FLUTE_PRESETS)) {
      const [lo] = REGISTER[p];
      for (const r of chiffReport(p, lo + 7, lo + 12).rows) console.log('   ' + r);
    }
  }
  if (want('scoop')) {
    console.log('5. scoop');
    console.log('   ' + scoopReport().row);
    console.log('   ' + scoopReport('ney', 69).row);
  }
  if (want('bright')) {
    console.log('6. breath pressure and brightness (velocity 1 against 0.3)');
    for (const p of Object.keys(FLUTE_PRESETS)) {
      const [lo, hi] = REGISTER[p];
      const n = Math.round((lo + hi) / 2);
      console.log('   ' + brightReport(p, n).row);
      console.log('   ' + brightReport(p, n, {}).row);
    }
  }
  if (want('articulation')) {
    console.log('6b. articulations');
    for (const r of articulationReport()) console.log('   ' + r);
  }
  if (want('cpu')) {
    console.log('7. CPU (ms per second of audio, best of three)');
    // warm the JIT up first (see bench.ts)
    cpu('concert-flute', [72], 2);
    for (const p of Object.keys(FLUTE_PRESETS)) console.log(`   ${p.padEnd(14)} one note: ${cpu(p, [REGISTER[p][0] + 12]).toFixed(2)}`);
    console.log(`   concert-flute, voices 4, a four-note chord: ${cpu('concert-flute', [60, 64, 67, 72], 6, { voices: 4 }).toFixed(2)}`);
  }
}
