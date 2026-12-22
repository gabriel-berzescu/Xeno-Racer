/**
 * Pluck lab: the plucked and hammered strings measured, preset by preset.
 *   node sandbox/album/run.mjs sandbox/album/lab/pluck-lab.ts [section ...]
 * Sections: tuning, decay, buzz, body, slide, symp, velocity, attack, cpu (default: all). Prints the numbers the guide quotes; the tests
 * (tests/album-pluck.test.ts) hold the important ones with the same functions.
 */
import { Pluck, PLUCK_BODIES, PLUCK_PRESETS, PluckBody, PluckOpts } from '../../../src/audio/album/instruments/pluck';
import { Transport } from '../../../src/audio/album/instrument';
import { Key } from '../../../src/audio/album/theory';
import { mtof } from '../../../src/audio/album/dsp/core';
import { autocorrPitch, powerSpectrum, welch } from '../../../src/audio/analysis';
import { centroid, envelopeDb, pitchOf } from './tools';

export const SR = 48000;

export interface PluckEvent {
  /** Seconds. */
  t: number;
  kind: 'on' | 'off' | 'param';
  note?: number;
  vel?: number;
  flags?: number;
  name?: string;
  value?: number;
}

/** Plays events (in seconds) through a new Pluck; returns left, right and their sum. Segments of 64 frames, split at the events. */
export function play(opts: PluckOpts | string, events: PluckEvent[], seconds: number, o: { sr?: number; key?: Key | null; seed?: number; block?: number } = {}): { l: Float64Array; r: Float64Array; m: Float64Array; inst: Pluck } {
  const sr = o.sr ?? SR;
  const ctx = { sr, bpm: 120, barBeats: 4, transport: new Transport(), seed: o.seed ?? 4242 };
  const inst = new Pluck(ctx, opts, () => o.key ?? null);
  inst.prepare();
  const total = Math.round(seconds * sr);
  const l = new Float64Array(total);
  const r = new Float64Array(total);
  const evs = events.map((e, i) => ({ e, f: Math.round(e.t * sr), i })).sort((a, b) => a.f - b.f || (a.e.kind === 'off' ? 0 : 1) - (b.e.kind === 'off' ? 0 : 1) || a.i - b.i);
  const block = o.block ?? 64;
  let k = 0;
  for (let pos = 0; pos < total; ) {
    while (k < evs.length && evs[k].f <= pos) {
      const { e } = evs[k++];
      if (e.kind === 'on') inst.noteOn(e.note ?? 60, e.vel ?? 0.8, sr, e.flags ?? 0);
      else if (e.kind === 'off') inst.noteOff(e.note ?? 60);
      else inst.setParam(e.name ?? '', e.value ?? 0);
    }
    let end = Math.min(pos + block, total);
    if (k < evs.length && evs[k].f < end) end = evs[k].f;
    inst.process(l.subarray(pos, end), r.subarray(pos, end), end - pos);
    pos = end;
  }
  const m = new Float64Array(total);
  for (let i = 0; i < total; i++) m[i] = l[i] + r[i];
  return { l, r, m, inst };
}

/** One note: on at 0.05 s, off after `dur` seconds (with `flags`), rendered for `seconds`. */
export function note(opts: PluckOpts | string, midi: number, dur: number, seconds: number, vel = 0.8, flags = 0, key: Key | null = null): Float64Array {
  return play(opts, [{ t: 0.05, kind: 'on', note: midi, vel, flags }, { t: 0.05 + dur, kind: 'off', note: midi }], seconds, { key }).m;
}

/** The register of each preset (lowest, highest MIDI note), as its doc says. */
export const REGISTER: Record<string, [number, number]> = {
  sitar: [48, 72],
  koto: [48, 84],
  shamisen: [48, 72],
  oud: [36, 60],
  bouzouki: [48, 84],
  mandolin: [55, 88],
  banjo: [48, 84],
  harp: [36, 96],
  nylon: [40, 76],
  'steel-acoustic': [40, 76],
  pizzicato: [36, 84],
  santoor: [48, 84],
  cimbalom: [43, 84],
};

/** Options that hold a preset still for a tuning or decay measurement: no vibrato, no random pluck variation. */
export const STILL = { vibDepth: 0, pickVar: 0 };

/** Pitch error in cents of `midi` in x, measured from `t0` over `len` seconds (strongest peak within a semitone of the note). */
export function centsOff(x: Float64Array, midi: number, t0: number, len: number, sr = SR): number {
  const f = mtof(midi);
  const got = pitchOf(x, sr, Math.round(t0 * sr), Math.round(len * sr), f * 0.97, f * 1.03);
  return 1200 * Math.log2(got / f);
}

/**
 * Pitch of a course in cents from the note: the power-weighted mean frequency of the spectrum within 60 cents of the note (a 65536-point
 * window from `t0`). Two or three strings a few cents apart are one peak or a few close ones: this is their centre.
 */
export function centreCents(x: Float64Array, midi: number, t0: number, sr = SR): number {
  const nfft = 65536;
  const p = powerSpectrum(x, Math.round(t0 * sr), nfft);
  const df = sr / nfft;
  const f = mtof(midi);
  const lo = Math.floor((f * Math.pow(2, -60 / 1200)) / df);
  const hi = Math.ceil((f * Math.pow(2, 60 / 1200)) / df);
  let num = 0;
  let den = 0;
  for (let i = lo; i <= hi; i++) {
    num += i * df * p[i];
    den += p[i];
  }
  return 1200 * Math.log2(num / den / f);
}

/** The course a preset or an option object plays. */
export function courseOf(opts: PluckOpts): string {
  return (opts.course ?? (opts.preset ? PLUCK_PRESETS[opts.preset].opts.course : undefined) ?? 'single') as string;
}

/**
 * The tuning of a preset at `midi`: cents off, measured early in the note (from 80 ms on). A single string by its strongest spectral peak
 * (over 0.4 s or 60 % of the ring time); a course (double, triple) by the autocorrelation of 0.25 s, whose period is the strings' average
 * (two or three strings a few cents apart do not resolve into separate peaks in so short a time, and a pizzicato section's players start
 * apart, which throws a spectral centre off); an octave course by its lower string.
 */
export function tuningOf(opts: PluckOpts, midi: number): number {
  const p = new Pluck({ sr: SR, bpm: 120, barBeats: 4, transport: new Transport(), seed: 1 }, opts);
  const dec = p.params.decay * Math.sqrt(261.63 / mtof(midi));
  const len = Math.max(0.12, Math.min(0.5, 0.6 * dec));
  const c = courseOf(opts);
  if (c === 'double' || c === 'triple') {
    const f = mtof(midi);
    const ac = autocorrPitch(note({ ...opts, sympathetic: 0 }, midi, 2, 0.5, 0.8, 0), SR, Math.round(0.08 * SR), Math.round(0.25 * SR), f * 0.9, f * 1.1);
    return 1200 * Math.log2(ac.freq / f);
  }
  const x = note({ ...opts, sympathetic: 0 }, midi, 2, len + 0.2, 0.8, 0);
  return centsOff(x, midi, 0.08, len);
}

/**
 * Ring time (s to -60 dB) of a held note, from the slope of its envelope (20 ms windows) between 5 and 35 dB below the peak, as a
 * reverberation time is measured (T30 x 2): the first few ms, where the high harmonics die, do not count.
 */
export function t60(x: Float64Array, sr = SR): number {
  const e = envelopeDb(x, sr, 20, 5);
  let pk = -300;
  let pi = 0;
  e.db.forEach((v, i) => {
    if (v > pk) {
      pk = v;
      pi = i;
    }
  });
  let a = -1;
  let b = -1;
  for (let i = pi; i < e.db.length; i++) {
    if (a < 0 && e.db[i] < pk - 5) a = i;
    if (e.db[i] < pk - 35) {
      b = i;
      break;
    }
  }
  if (a < 0 || b < 0 || b - a < 2) return NaN;
  // least-squares slope of dB over time
  let st = 0;
  let sy = 0;
  let stt = 0;
  let sty = 0;
  const n = b - a + 1;
  for (let i = a; i <= b; i++) {
    st += e.t[i];
    sy += e.db[i];
    stt += e.t[i] * e.t[i];
    sty += e.t[i] * e.db[i];
  }
  const slope = (n * sty - st * sy) / (n * stt - st * st);
  return -60 / slope;
}

/**
 * Ring time of a preset's held note (rung with {ring}): the played strings, so the sympathetic strings are off unless `opts` sets them
 * (they ring on by themselves: the sitar's halo is measured apart). The strings of a course are tuned together for it (`courseDetune` 0):
 * detuned, they beat, and the envelope rises and falls with the beating instead of falling in a line.
 */
export function decayOf(opts: PluckOpts, midi = 60): number {
  const p = new Pluck({ sr: SR, bpm: 120, barBeats: 4, transport: new Transport(), seed: 1 }, opts);
  const dec = p.params.decay * Math.sqrt(261.63 / mtof(midi));
  const secs = Math.min(30, 1.3 * dec + 0.5);
  return t60(note({ courseDetune: 0, sympathetic: 0, ...opts, ...STILL }, midi, secs, secs, 0.8, 8));
}

/** Spectral centroid (Hz) of x from t0 to t1 seconds. */
export function centroidOf(x: Float64Array, t0: number, t1: number, sr = SR): number {
  return centroid(x, sr, Math.round(t0 * sr), Math.round(t1 * sr), 30, 16000);
}

/**
 * The body as heard: a run over the register (every note from C2 to C6, 60 ms apart, ringing) with the body at bodyLevel 1, divided
 * by the same run without a body, smoothed over a sixth of an octave. Returns, for each chosen resonance, the frequency of the highest
 * point of that ratio within 15 % of it.
 */
export function bodyPeaks(body: PluckBody): { want: number; got: number }[] {
  const evs: PluckEvent[] = [];
  for (let m = 36; m <= 84; m++) evs.push({ t: 0.05 + (m - 36) * 0.06, kind: 'on', note: m, vel: 0.8 });
  // a flat source: single strings struck by the hardest hammer (a pulse of 0.2 ms, flat to about 5 kHz). With a plucked one the spectrum falls
  // and the body's diffuse tail fills the gaps between the harmonics where the source has little energy: the broad peaks lean towards them.
  const base = { preset: 'santoor', course: 'single', hardness: 1, velocity: 0, brightness: 1, bodyLevel: 1, thump: 0, pickVar: 0, ring: true, voices: 24 } as PluckOpts;
  const secs = 0.05 + 49 * 0.06 + 1;
  const a = play({ ...base, body }, evs, secs).m;
  const b = play({ ...base, body: 'none' }, evs, secs).m;
  const nfft = 16384;
  const pa = welch(a, nfft);
  const pb = welch(b, nfft);
  const df = SR / nfft;
  const ratio = (f: number): number => {
    // mean power ratio over a sixth of an octave around f
    const lo = Math.max(1, Math.floor((f * Math.pow(2, -1 / 12)) / df));
    const hi = Math.ceil((f * Math.pow(2, 1 / 12)) / df);
    let sa = 0;
    let sb = 0;
    for (let i = lo; i <= hi; i++) {
      sa += pa[i];
      sb += pb[i];
    }
    return sa / (sb + 1e-30);
  };
  return PLUCK_BODIES[body].res.map(([f0]) => {
    let best = f0;
    let bv = -1;
    for (let f = f0 * 0.85; f <= f0 * 1.15; f *= 1.002) {
      const v = ratio(f);
      if (v > bv) {
        bv = v;
        best = f;
      }
    }
    return { want: f0, got: best };
  });
}

/**
 * Sympathetic strings: a staccato note (0.1 s) with `sympathetic` 0 and 1. Returns the level of the tail (0.4 to 1.4 s, after the note
 * has been damped) in both cases, and the share of the tail's energy within 25 cents of a harmonic (1 to 6) of a tuned string.
 */
export function sympTail(preset: string, midi: number, key: Key): { off: number; on: number; share: number; note: number } {
  const evs: PluckEvent[] = [{ t: 0.05, kind: 'on', note: midi, vel: 0.9 }, { t: 0.15, kind: 'off', note: midi }];
  const run = (s: number) => play({ preset, sympathetic: s, ...STILL }, evs, 1.5, { key });
  const off = run(0).m;
  const onR = run(1);
  const on = onR.m;
  const lvl = (x: Float64Array): number => {
    let e = 0;
    for (let i = Math.round(0.4 * SR); i < Math.round(1.4 * SR); i++) e += x[i] * x[i];
    return 10 * Math.log10(e / SR + 1e-30);
  };
  const nfft = 32768;
  const p = powerSpectrum(on, Math.round(0.4 * SR), nfft);
  const df = SR / nfft;
  const tuned = onR.inst.sympatheticTuning;
  let inside = 0;
  let total = 0;
  for (let i = Math.round(60 / df); i < Math.round(6000 / df); i++) {
    total += p[i];
    const f = i * df;
    let near = false;
    for (const t of tuned) {
      for (let h = 1; h <= 6 && !near; h++) if (Math.abs(1200 * Math.log2(f / (h * mtof(t)))) < 25) near = true;
      if (near) break;
    }
    if (near) inside += p[i];
  }
  let e = 0;
  for (let i = Math.round(0.05 * SR); i < Math.round(0.15 * SR); i++) e += off[i] * off[i];
  return { off: lvl(off), on: lvl(on), share: inside / (total + 1e-30), note: 10 * Math.log10(e / (0.1 * SR) + 1e-30) };
}

/**
 * Energy between the harmonics of `midi` (more than a tenth of the fundamental from every harmonic, 40 Hz to 20 kHz) against the energy on
 * them (within 1 % or three bins), in dB, from `t0`: inharmonic content such as aliasing. (The lines of a buzzing note are smeared by its
 * sweeping formant: the energy near them is not counted.)
 */
export function offHarmonicDb(x: Float64Array, midi: number, t0: number): number {
  const nfft = 32768;
  const p = powerSpectrum(x, Math.round(t0 * SR), nfft);
  const df = SR / nfft;
  const f0 = mtof(midi);
  let on = 0;
  let off = 0;
  for (let i = Math.round(40 / df); i < Math.round(20000 / df); i++) {
    const f = i * df;
    const h = Math.round(f / f0);
    const dev = Math.abs(f - h * f0);
    if (h >= 1 && dev < Math.max(3 * df, 0.01 * f0)) on += p[i];
    else if (dev > 0.1 * f0) off += p[i];
  }
  return 10 * Math.log10(off / on);
}

/** A slide in mono mode: `from` then `to` with `~` at 0.6 s. Returns the largest rise of the 5 ms envelope around the slide (dB) and the pitch error of the new note. */
export function slideCheck(preset: string, from: number, to: number, flags: number): { riseDb: number; cents: number } {
  const evs: PluckEvent[] = [
    { t: 0.05, kind: 'on', note: from, vel: 0.85 },
    { t: 0.6, kind: 'on', note: to, vel: 0.85, flags },
    { t: 1.6, kind: 'off', note: to },
  ];
  // the song drops the end of a note that a slide ties to: here the first note simply never ends
  if (!flags) evs.push({ t: 0.6, kind: 'off', note: from });
  const x = play({ preset, ...STILL }, evs, 1.7).m;
  const e = envelopeDb(x, SR, 5, 1);
  let rise = -100;
  for (let i = 1; i < e.t.length; i++) {
    if (e.t[i] < 0.58 || e.t[i] > 0.7) continue;
    const back = Math.max(0, i - 10);
    rise = Math.max(rise, e.db[i] - e.db[back]);
  }
  const course = courseOf({ preset });
  return { riseDb: rise, cents: course === 'double' || course === 'triple' ? centreCents(x, to, 0.8) : centsOff(x, to, 0.9, 0.5) };
}

/** A bend: a held note, `bend` set to `semis` at 0.4 s; the pitch from 0.7 s on against the note, in cents. */
export function bendCheck(preset: string, midi: number, semis: number): number {
  const evs: PluckEvent[] = [
    { t: 0.05, kind: 'on', note: midi, vel: 0.85 },
    { t: 0.4, kind: 'param', name: 'bend', value: semis },
    { t: 1.4, kind: 'off', note: midi },
  ];
  const x = play({ preset, ...STILL }, evs, 1.5).m;
  const f = mtof(midi + semis);
  const got = pitchOf(x, SR, Math.round(0.7 * SR), Math.round(0.6 * SR), f * 0.97, f * 1.03);
  return 1200 * Math.log2(got / mtof(midi));
}

/** Centroid (Hz) of the first 0.2 s of a note of a preset at velocity `vel` (sympathetic strings off: they answer late). */
export function velocityCentroid(preset: string, midi: number, vel: number): number {
  return centroidOf(note({ preset, ...STILL, sympathetic: 0 }, midi, 0.5, 0.5, vel), 0.05, 0.25);
}

/** Attack: the level of the first 12 ms of a note against 20-60 ms (dB), in all and above 2 kHz. */
export function attackOf(opts: PluckOpts, midi: number): { all: number; high: number } {
  const x = note({ ...opts, ...STILL, sympathetic: 0 }, midi, 1, 0.4);
  const s0 = Math.round(0.05 * SR);
  const seg = (a: number, b: number, hp: boolean): number => {
    let e = 0;
    let prev = 0;
    let y = 0;
    for (let i = s0 + Math.round(a * SR); i < s0 + Math.round(b * SR); i++) {
      // a first-order high-pass near 2 kHz for the "high" figure
      if (hp) {
        y = 0.77 * (y + x[i] - prev);
        prev = x[i];
        e += y * y;
      } else e += x[i] * x[i];
    }
    return 10 * Math.log10(e / ((b - a) * SR) + 1e-30);
  };
  return { all: seg(0, 0.012, false) - seg(0.02, 0.06, false), high: seg(0, 0.012, true) - seg(0.02, 0.06, true) };
}

/** CPU ms per second of audio of a script (best of three). */
export function cpu(opts: PluckOpts | string, events: PluckEvent[], seconds: number): number {
  let best = Infinity;
  for (let k = 0; k < 3; k++) {
    const t0 = performance.now();
    play(opts, events, seconds);
    best = Math.min(best, performance.now() - t0);
  }
  return best / seconds;
}

/** The harp arpeggio of the CPU budget: eight ringing notes, an eighth note apart at 120 BPM, then ringing on; 8 s. */
export const HARP_ARP: PluckEvent[] = [48, 55, 60, 64, 67, 72, 76, 79].map((m, i) => ({ t: 0.05 + i * 0.25, kind: 'on' as const, note: m, vel: 0.8 }));
/** A sitar phrase for the CPU budget: a note every quarter at 120 BPM with slides, 8 s. */
export const SITAR_LINE: PluckEvent[] = (() => {
  const ev: PluckEvent[] = [];
  const line = [60, 62, 64, 67, 65, 64, 62, 60];
  for (let i = 0; i < 16; i++) {
    const m = line[i % line.length];
    ev.push({ t: 0.05 + i * 0.5, kind: 'on', note: m, vel: 0.8, flags: i % 4 === 3 ? 2 : 0 });
    ev.push({ t: 0.05 + i * 0.5 + 0.48, kind: 'off', note: m });
  }
  return ev;
})();

// ── main ─────────────────────────────────────────────────────────────────────────────────────────────────

if (typeof process !== 'undefined' && process.argv[1] && /pluck-lab/.test(process.argv[1])) {
  const want = process.argv.slice(2);
  const on = (s: string): boolean => want.length === 0 || want.includes(s);
  const names = Object.keys(PLUCK_PRESETS);
  if (on('tuning')) {
    console.log('--- tuning: cents off over the register (vibrato off) ---');
    for (const name of names) {
      const [lo, hi] = REGISTER[name];
      const errs: string[] = [];
      let worst = 0;
      for (let m = lo; m <= hi; m += 5) {
        const c = tuningOf({ preset: name, ...STILL }, m);
        worst = Math.max(worst, Math.abs(c));
        errs.push(c.toFixed(1));
      }
      console.log(`${name.padEnd(15)} worst ${worst.toFixed(1).padStart(5)}  [${errs.join(' ')}]`);
    }
    for (const [label, o] of [['buzz 1 (koto)', { preset: 'koto', buzz: 1 }], ['buzz 1 (sitar)', { preset: 'sitar', buzz: 1 }], ['double, 10 cents (oud)', { preset: 'oud', courseDetune: 10 }], ['octave course (koto)', { preset: 'koto', course: 'octave' }], ['triple, hammered (santoor)', { preset: 'santoor' }]] as [string, PluckOpts][]) {
      const errs: number[] = [];
      for (let m = 48; m <= 72; m += 4) errs.push(tuningOf({ ...o, ...STILL }, m));
      console.log(`${label.padEnd(28)} worst ${Math.max(...errs.map(Math.abs)).toFixed(1)}  [${errs.map((e) => e.toFixed(1)).join(' ')}]`);
    }
  }
  if (on('decay')) {
    console.log('--- ring time (s to -60 dB, held with {ring}) at C4, C3 and C5 against the preset\'s decay ---');
    for (const name of names) {
      const p = PLUCK_PRESETS[name].opts.decay as number;
      const d4 = decayOf({ preset: name }, 60);
      const d3 = decayOf({ preset: name }, 48);
      const d5 = decayOf({ preset: name }, 72);
      console.log(`${name.padEnd(15)} set ${p.toFixed(2).padStart(5)}  C4 ${d4.toFixed(2).padStart(5)} (${((100 * (d4 - p)) / p).toFixed(0).padStart(3)} %)  C3 ${d3.toFixed(2)}  C5 ${d5.toFixed(2)}`);
    }
  }
  if (on('buzz')) {
    console.log('--- buzz: centroid from 0.3 s (Hz) and ring time, buzz 0 against 1 ---');
    for (const [name, m] of [['sitar', 60], ['sitar', 50], ['shamisen', 57], ['koto', 60]] as [string, number][]) {
      const x0 = note({ preset: name, buzz: 0, ...STILL, sympathetic: 0 }, m, 3, 3, 0.8, 8);
      const x1 = note({ preset: name, buzz: 1, ...STILL, sympathetic: 0 }, m, 3, 3, 0.8, 8);
      const c0 = centroidOf(x0, 0.35, 1.5);
      const c1 = centroidOf(x1, 0.35, 1.5);
      const d0 = decayOf({ preset: name, buzz: 0, sympathetic: 0 }, m);
      const d1 = decayOf({ preset: name, buzz: 1, sympathetic: 0 }, m);
      const sweep = [0.1, 0.3, 0.6, 1.0, 1.5, 2.0].map((t) => centroidOf(x1, t, t + 0.2).toFixed(0)).join(' ');
      const ih = `between the harmonics ${offHarmonicDb(x0, m, 0.5).toFixed(0)} -> ${offHarmonicDb(x1, m, 0.5).toFixed(0)} dB`;
      console.log(`${ih}; ${name.padEnd(9)} midi ${m}: centroid ${c0.toFixed(0)} -> ${c1.toFixed(0)} Hz (x${(c1 / c0).toFixed(2)}), ring ${d0.toFixed(2)} -> ${d1.toFixed(2)} s (${((100 * (d1 - d0)) / d0).toFixed(0)} %), centroid over time at buzz 1: ${sweep}`);
    }
  }
  if (on('body')) {
    console.log('--- body: resonances chosen and the peaks of the heard spectral envelope (body / no body) ---');
    for (const b of Object.keys(PLUCK_BODIES) as PluckBody[]) {
      if (b === 'none') continue;
      const pk = bodyPeaks(b);
      console.log(`${b.padEnd(7)} ${pk.map((p) => `${p.want} -> ${p.got.toFixed(0)} (${((100 * (p.got - p.want)) / p.want).toFixed(1)} %)`).join(', ')}`);
    }
  }
  if (on('slide')) {
    console.log('--- slide and bend ---');
    for (const name of ['sitar', 'oud']) {
      const s = slideCheck(name, name === 'oud' ? 50 : 60, name === 'oud' ? 53 : 62, 2);
      const r = slideCheck(name, name === 'oud' ? 50 : 60, name === 'oud' ? 53 : 62, 0);
      console.log(`${name}: slide rise ${s.riseDb.toFixed(1)} dB, cents ${s.cents.toFixed(1)}; re-plucked rise ${r.riseDb.toFixed(1)} dB`);
    }
    for (const semis of [1, 2, -1]) console.log(`koto bend ${semis}: ${bendCheck('koto', 62, semis).toFixed(1)} cents`);
  }
  if (on('symp')) {
    console.log('--- sympathetic strings: tail 0.4-1.4 s after a staccato note ---');
    const key = new Key('D', 'minor');
    for (const [name, m] of [['sitar', 62], ['sitar', 57], ['sitar', 60]] as [string, number][]) {
      const s = sympTail(name, m, key);
      console.log(`${name} midi ${m}: tail ${s.off.toFixed(1)} dB without, ${s.on.toFixed(1)} dB with (+${(s.on - s.off).toFixed(1)}), the note itself ${s.note.toFixed(1)} dB; share at the tuned notes ${(100 * s.share).toFixed(0)} %`);
    }
  }
  if (on('velocity')) {
    console.log('--- velocity: centroid of the first 0.2 s at velocity 1 / 0.3 ---');
    for (const name of names) {
      const m = Math.round((REGISTER[name][0] + REGISTER[name][1]) / 2);
      const hi = velocityCentroid(name, m, 1);
      const lo = velocityCentroid(name, m, 0.3);
      console.log(`${name.padEnd(15)} ${hi.toFixed(0).padStart(5)} / ${lo.toFixed(0).padStart(5)} = x${(hi / lo).toFixed(2)}`);
    }
  }
  if (on('attack')) {
    console.log('--- attack: first 12 ms against 20-60 ms (dB), all / above 2 kHz ---');
    for (const name of names) {
      const m = Math.round((REGISTER[name][0] + REGISTER[name][1]) / 2);
      const a = attackOf({ preset: name }, m);
      console.log(`${name.padEnd(15)} ${a.all.toFixed(1).padStart(5)} / ${a.high.toFixed(1).padStart(5)}`);
    }
    for (const [label, o] of [['nylon thump 0', { preset: 'nylon', thump: 0 }], ['nylon thump 1', { preset: 'nylon', thump: 1 }], ['nylon hardness 0', { preset: 'nylon', hardness: 0 }], ['nylon hardness 1', { preset: 'nylon', hardness: 1 }], ['koto thump 1, hardness 1', { preset: 'koto', thump: 1, hardness: 1 }]] as [string, PluckOpts][]) {
      const a = attackOf(o, 60);
      console.log(`${label.padEnd(26)} ${a.all.toFixed(1).padStart(5)} / ${a.high.toFixed(1).padStart(5)}`);
    }
  }
  if (on('cpu')) {
    console.log('--- CPU (ms per second of audio, best of three) ---');
    console.log(`harp, eight ringing notes: ${cpu('harp', HARP_ARP, 8).toFixed(2)}`);
    console.log(`sitar line with sympathetic strings: ${cpu('sitar', SITAR_LINE, 8).toFixed(2)}`);
    console.log(`sitar line, sympathetic 0: ${cpu({ preset: 'sitar', sympathetic: 0 }, SITAR_LINE, 8).toFixed(2)}`);
    console.log(`santoor, same eight notes: ${cpu('santoor', HARP_ARP, 8).toFixed(2)}`);
  }
}
