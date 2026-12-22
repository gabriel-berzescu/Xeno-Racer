/**
 * Piano lab: the piano measured, preset by preset.
 *   node sandbox/album/run.mjs sandbox/album/lab/piano-lab.ts [section ...]
 * Sections: tuning, stretch, decays, ringtime, damper, velocity, position, pedal, clicks, attack, balance, cpu (default: all). Prints the
 * numbers the guide quotes; the tests (tests/album-piano.test.ts) hold the important ones with the same functions.
 */
import { Piano, PIANO_PRESETS, PianoOpts } from '../../../src/audio/album/instruments/piano';
import { Transport } from '../../../src/audio/album/instrument';
import { mtof } from '../../../src/audio/album/dsp/core';
import { pianoB, stretchRatio } from '../../../src/audio/album/dsp/piano-string';
import { powerSpectrum } from '../../../src/audio/analysis';
import { centroid, envelopeDb } from './tools';

export const SR = 48000;

export interface PianoEvent {
  /** Seconds. */
  t: number;
  kind: 'on' | 'off' | 'param';
  note?: number;
  vel?: number;
  flags?: number;
  /** Planned length in seconds (what the engine passes as `dur`). */
  dur?: number;
  name?: string;
  value?: number;
}

/** Plays events (in seconds) through a new Piano; returns left, right and their sum. Segments of `block` frames, split at the events. */
export function play(opts: PianoOpts | string, events: PianoEvent[], seconds: number, o: { sr?: number; seed?: number; block?: number } = {}): { l: Float64Array; r: Float64Array; m: Float64Array; inst: Piano } {
  const sr = o.sr ?? SR;
  const ctx = { sr, bpm: 120, barBeats: 4, transport: new Transport(), seed: o.seed ?? 4242 };
  const inst = new Piano(ctx, opts);
  const total = Math.round(seconds * sr);
  const l = new Float64Array(total);
  const r = new Float64Array(total);
  const evs = events.map((e, i) => ({ e, f: Math.round(e.t * sr), i })).sort((a, b) => a.f - b.f || (a.e.kind === 'off' ? 0 : 1) - (b.e.kind === 'off' ? 0 : 1) || a.i - b.i);
  const block = o.block ?? 64;
  let k = 0;
  for (let pos = 0; pos < total; ) {
    while (k < evs.length && evs[k].f <= pos) {
      const { e } = evs[k++];
      if (e.kind === 'on') inst.noteOn(e.note ?? 60, e.vel ?? 0.8, Math.round((e.dur ?? 1) * sr), e.flags ?? 0);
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

/** One note: on at 0.05 s, off after `dur` seconds, rendered for `seconds`. */
export function note(opts: PianoOpts | string, midi: number, dur: number, seconds: number, vel = 0.8, flags = 0): Float64Array {
  return play(opts, [{ t: 0.05, kind: 'on', note: midi, vel, flags, dur }, { t: 0.05 + dur, kind: 'off', note: midi }], seconds).m;
}

/** The register of each preset (lowest, highest MIDI note), as its doc says. */
export const REGISTER: Record<string, [number, number]> = {
  grand: [21, 108],
  upright: [36, 96],
  felt: [36, 96],
  'honky-tonk': [36, 96],
  'electric-grand': [36, 96],
};

/** The register over which every preset is held in tune: A1 to C7. */
export const TUNED: [number, number] = [33, 96];

/**
 * Pitch of a key in cents from the note: the power-weighted mean frequency of the spectrum within (detune / 2 + 20) cents of the note, from
 * 0.1 s, with a window long enough for bins of 2 cents or less (up to 2^19 samples). Two or three strings a few cents apart are a few close
 * lines: this is their centre.
 */
export function tuningOf(opts: PianoOpts, midi: number): number {
  const f = mtof(midi);
  let nfft = 4096;
  while (SR / nfft / f > 0.00115 && nfft < 1 << 19) nfft <<= 1;
  const secs = 0.15 + nfft / SR;
  const p0 = new Piano({ sr: SR, bpm: 120, barBeats: 4, transport: new Transport(), seed: 1 }, opts);
  const half = p0.params.detune * 0.65 + 20;
  const x = note({ pedal: 1, resonance: 0, ...opts }, midi, secs, secs, 0.8);
  const p = powerSpectrum(x, Math.round(0.1 * SR), nfft);
  const df = SR / nfft;
  const lo = Math.floor((f * Math.pow(2, -half / 1200)) / df);
  const hi = Math.ceil((f * Math.pow(2, half / 1200)) / df);
  let num = 0;
  let den = 0;
  for (let i = lo; i <= hi; i++) {
    num += i * df * p[i];
    den += p[i];
  }
  return 1200 * Math.log2(num / den / f);
}

/**
 * Stretch of partial k (cents against k times the measured fundamental), on a key with its strings tuned together (detune 0) and struck
 * off the eighth (position 0.17: at an eighth the 8th partial is what the strike leaves out). Also what the stiff-string formula asks.
 */
export function stretchOf(opts: PianoOpts, midi: number, k = 8): { got: number; want: number } {
  const f = mtof(midi);
  const nfft = 1 << 17;
  const secs = 0.1 + nfft / SR;
  const x = note({ pedal: 1, resonance: 0, ...opts, detune: 0, position: 0.17 }, midi, secs, secs, 0.9);
  const p = powerSpectrum(x, Math.round(0.05 * SR), nfft);
  const df = SR / nfft;
  const peak = (a: number, b: number): number => {
    let bi = Math.floor(a / df);
    for (let i = bi; i <= Math.ceil(b / df); i++) if (p[i] > p[bi]) bi = i;
    const ya = Math.log(p[bi - 1] + 1e-30);
    const yb = Math.log(p[bi] + 1e-30);
    const yc = Math.log(p[bi + 1] + 1e-30);
    return (bi + (0.5 * (ya - yc)) / (ya - 2 * yb + yc)) * df;
  };
  const f1 = peak(f * 0.98, f * 1.02);
  const pi = new Piano({ sr: SR, bpm: 120, barBeats: 4, transport: new Transport(), seed: 1 }, opts);
  const B = pianoB(midi) * 2 * pi.params.stiffness;
  const want = 1200 * Math.log2(stretchRatio(k, B) / k);
  const fk = peak(k * f1 * Math.pow(2, (want - 40) / 1200), k * f1 * Math.pow(2, (want + 40) / 1200));
  return { got: 1200 * Math.log2(fk / (k * f1)), want };
}

/** Level envelope (dB, 20 ms windows every 10 ms) of a held note with the pedal down. */
export function envelopeOf(opts: PianoOpts, midi: number, seconds: number, vel = 0.8): { t: number[]; db: number[] } {
  return envelopeDb(note({ pedal: 1, ...opts }, midi, seconds, seconds, vel), SR, 20, 10);
}

/** Time (s) from a note's peak to the last moment it is within 60 dB of it (`drop` dB), held with the pedal down. */
export function timeTo(opts: PianoOpts, midi: number, seconds: number, drop = 60): number {
  const e = envelopeOf(opts, midi, seconds);
  let pk = -300;
  let pi = 0;
  e.db.forEach((v, i) => {
    if (v > pk) {
      pk = v;
      pi = i;
    }
  });
  let last = pi;
  for (let i = pi; i < e.db.length; i++) if (e.db[i] > pk - drop) last = i;
  return e.t[last] - e.t[pi];
}

/** Least-squares slope (dB per second) of an envelope between t0 and t1. */
function slopeDb(e: { t: number[]; db: number[] }, t0: number, t1: number): number {
  let n = 0;
  let st = 0;
  let sy = 0;
  let stt = 0;
  let sty = 0;
  for (let i = 0; i < e.t.length; i++) {
    if (e.t[i] < t0 || e.t[i] > t1) continue;
    n++;
    st += e.t[i];
    sy += e.db[i];
    stt += e.t[i] * e.t[i];
    sty += e.t[i] * e.db[i];
  }
  return (n * sty - st * sy) / (n * stt - st * st);
}

/**
 * The two decays of a held note (pedal down): the slope (dB/s) of its envelope over the first half second (from the peak) and from 1.5 s to
 * 5 s; and the beating: the largest swing (dB) of the envelope around its straight-line fall between 1 and 5 s.
 */
export function twoDecays(opts: PianoOpts, midi = 60): { early: number; late: number; beat: number } {
  const e = envelopeOf({ resonance: 0, ...opts }, midi, 5.5);
  let pk = -300;
  let pt = 0;
  e.db.forEach((v, i) => {
    if (v > pk) {
      pk = v;
      pt = e.t[i];
    }
  });
  const early = slopeDb(e, pt, pt + 0.5);
  const late = slopeDb(e, 1.5, 5);
  // the swing around the fit from 1 to 5 s
  const s = slopeDb(e, 1, 5);
  let mt = 0;
  let my = 0;
  let c = 0;
  for (let i = 0; i < e.t.length; i++) {
    if (e.t[i] < 1 || e.t[i] > 5) continue;
    mt += e.t[i];
    my += e.db[i];
    c++;
  }
  mt /= c;
  my /= c;
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < e.t.length; i++) {
    if (e.t[i] < 1 || e.t[i] > 5) continue;
    const d = e.db[i] - (my + s * (e.t[i] - mt));
    lo = Math.min(lo, d);
    hi = Math.max(hi, d);
  }
  return { early, late, beat: hi - lo };
}

/** How far (dB) a note held for 0.5 s has fallen 0.25 s after its end (pedal up), against its level just before the end. */
export function damperDrop(opts: PianoOpts, midi: number): number {
  const x = note({ ...opts, pedal: 0 }, midi, 0.5, 1.0);
  const lvl = (t0: number, t1: number): number => {
    let e = 0;
    for (let i = Math.round(t0 * SR); i < Math.round(t1 * SR); i++) e += x[i] * x[i];
    return 10 * Math.log10(e / ((t1 - t0) * SR) + 1e-30);
  };
  return lvl(0.5, 0.55) - lvl(0.8, 0.85);
}

/** Centroid (Hz) of the first 100 ms of a note at velocity `vel`. */
export function strikeCentroid(opts: PianoOpts, midi: number, vel: number): number {
  const x = note(opts, midi, 0.5, 0.2, vel);
  return centroid(x, SR, Math.round(0.05 * SR), Math.round(0.15 * SR), 30, 16000);
}

/**
 * The strike position's notch: the level (dB) of partial 8 against the mean of partials 7 and 9 (power), from 0.02 s to 0.35 s, on a key
 * with its strings together (detune 0). Partials are found near where the stiffness puts them.
 */
export function notchOf(opts: PianoOpts, midi: number): number {
  const f = mtof(midi);
  const x = note({ pedal: 1, resonance: 0, ...opts, detune: 0 }, midi, 0.5, 0.45, 0.8);
  const nfft = 16384;
  const p = powerSpectrum(x, Math.round(0.07 * SR), nfft);
  const df = SR / nfft;
  const pi = new Piano({ sr: SR, bpm: 120, barBeats: 4, transport: new Transport(), seed: 1 }, opts);
  const B = pianoB(midi) * 2 * pi.params.stiffness;
  const part = (k: number): number => {
    const fk = f * stretchRatio(k, B);
    let m = 0;
    for (let i = Math.floor((fk * 0.985) / df); i <= Math.ceil((fk * 1.015) / df); i++) m = Math.max(m, p[i]);
    return m;
  };
  return 10 * Math.log10(part(8) / (0.5 * (part(7) + part(9))) + 1e-30);
}

/**
 * The pedal's tail: a staccato chord (A3 C4 E4, 0.1 s) with `pedal` 1 and `resonance` 1, then the pedal stays down. From 0.6 s to 2.6 s:
 * the share of the tail's energy within 30 cents of the chord's notes and their octaves (1, 2 and 4 times their frequencies), and how
 * much louder the tail is (dB) than with `resonance` 0, also within 30 cents of the octaves above the chord only (2 and 4 times).
 */
export function pedalTail(opts: PianoOpts): { share: number; gain: number; octaveGain: number; level: number } {
  const chord = [57, 60, 64];
  const evs: PianoEvent[] = [];
  for (const m of chord) {
    evs.push({ t: 0.05, kind: 'on', note: m, vel: 0.8, dur: 0.1 });
    evs.push({ t: 0.15, kind: 'off', note: m });
  }
  const run = (res: number) => play({ ...opts, pedal: 1, resonance: res }, evs, 2.8).m;
  const on = run(1);
  const off = run(0);
  const nfft = 65536;
  const t0 = Math.round(0.6 * SR);
  const pOn = powerSpectrum(on, t0, nfft);
  const pOff = powerSpectrum(off, t0, nfft);
  const df = SR / nfft;
  const near = (f: number, mults: number[]): boolean => chord.some((m) => mults.some((h) => Math.abs(1200 * Math.log2(f / (h * mtof(m)))) < 30));
  let inside = 0;
  let total = 0;
  let octOn = 0;
  let octOff = 0;
  let eOn = 0;
  let eOff = 0;
  for (let i = Math.round(60 / df); i < Math.round(6000 / df); i++) {
    const f = i * df;
    total += pOn[i];
    eOn += pOn[i];
    eOff += pOff[i];
    if (near(f, [1, 2, 4])) inside += pOn[i];
    if (near(f, [2, 4])) {
      octOn += pOn[i];
      octOff += pOff[i];
    }
  }
  // the tail's level against the chord's first 0.1 s
  let e0 = 0;
  for (let i = Math.round(0.05 * SR); i < Math.round(0.15 * SR); i++) e0 += on[i] * on[i];
  let e1 = 0;
  for (let i = Math.round(2.4 * SR); i < Math.round(2.6 * SR); i++) e1 += on[i] * on[i];
  return { share: inside / total, gain: 10 * Math.log10(eOn / eOff), octaveGain: 10 * Math.log10(octOn / octOff), level: 10 * Math.log10(e1 / 2 / e0) };
}

/** Largest |second difference| (the measure of a click: a step or a corner in the wave) of x between t0 and t1 seconds. */
function sharpest(x: Float64Array, t0: number, t1: number): number {
  let m = 0;
  for (let i = Math.max(1, Math.round(t0 * SR)); i < Math.min(x.length - 1, Math.round(t1 * SR)); i++) m = Math.max(m, Math.abs(x[i + 1] - 2 * x[i] + x[i - 1]));
  return m;
}

/** The sharpest corner of the first 15 ms of a key struck from silence at `vel` (knock off): what a strike itself has. */
export function freshStrike(opts: PianoOpts, midi: number, vel: number): number {
  return sharpest(note({ ...opts, knock: 0 }, midi, 0.5, 0.1, vel), 0.05, 0.065);
}

/**
 * Clicks, as the sharpest corner in the wave (its second difference) against what is there anyway (the knock is off: it is a burst of
 * noise by design). `damper`: the 40 ms after a damper falls against the 40 ms before (a C4 held 0.6 s, velocity 1); `repeat`: a key
 * struck again every 120 ms while it sounds (velocities 1 and 0.6, pedal up), each re-strike's first 15 ms against the larger of the same
 * strike on a silent key and the 15 ms before it, the worst; `repeat-pedal` the same with the pedal down; `steal`: sixteen keys held with the pedal down, then a seventeenth,
 * whose voice is taken from the quietest key (it fades in 30 ms): its first 40 ms against the larger of the same strike on a silent piano
 * and the 40 ms before. Below about 1.2
 * nothing is sharper than a strike or the note itself.
 */
export function clickAt(opts: PianoOpts, what: 'damper' | 'repeat' | 'repeat-pedal' | 'steal', midi = 60): number {
  const o = { ...opts, knock: 0 };
  if (what === 'damper') {
    const x = play({ ...o, pedal: 0 }, [{ t: 0.05, kind: 'on', note: midi, vel: 1, dur: 0.6 }, { t: 0.65, kind: 'off', note: midi }], 0.8).m;
    return sharpest(x, 0.65, 0.69) / sharpest(x, 0.61, 0.65);
  }
  if (what === 'repeat' || what === 'repeat-pedal') {
    const evs: PianoEvent[] = [{ t: 0, kind: 'param', name: 'pedal', value: what === 'repeat-pedal' ? 1 : 0 }];
    const vels: number[] = [];
    for (let i = 0; i < 8; i++) {
      vels.push(i % 2 ? 0.6 : 1);
      evs.push({ t: 0.05 + i * 0.12, kind: 'on', note: midi, vel: vels[i], dur: 0.1 });
      evs.push({ t: 0.15 + i * 0.12, kind: 'off', note: midi });
    }
    const x = play(o, evs, 1.1).m;
    let worst = 0;
    for (let i = 1; i < 8; i++) {
      const t = 0.05 + i * 0.12;
      worst = Math.max(worst, sharpest(x, t, t + 0.015) / Math.max(freshStrike(opts, midi, vels[i]), sharpest(x, t - 0.015, t)));
    }
    return worst;
  }
  const evs: PianoEvent[] = [{ t: 0, kind: 'param', name: 'pedal', value: 1 }];
  for (let i = 0; i < 16; i++) evs.push({ t: 0.05 + i * 0.03, kind: 'on', note: 36 + i * 3, vel: 0.9, dur: 2 });
  evs.push({ t: 1.0, kind: 'on', note: midi + 1, vel: 0.9, dur: 0.5 });
  const x = play(o, evs, 1.1).m;
  const ref = sharpest(play(o, [{ t: 1.0, kind: 'on', note: midi + 1, vel: 0.9, dur: 0.5 }], 1.1).m, 1.0, 1.04);
  return sharpest(x, 1.0, 1.04) / Math.max(ref, sharpest(x, 0.96, 1.0));
}

/** Attack, as measured on the guitar and the plucked strings: the level of the first 12 ms of a note against 20-60 ms (dB), in all and above 2 kHz. */
export function attackOf(opts: PianoOpts, midi: number, vel = 0.8): { all: number; high: number } {
  const x = note(opts, midi, 1, 0.4, vel);
  const s0 = Math.round(0.05 * SR);
  const seg = (a: number, b: number, hp: boolean): number => {
    let e = 0;
    let prev = 0;
    let y = 0;
    for (let i = s0 + Math.round(a * SR); i < s0 + Math.round(b * SR); i++) {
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

/** Loudness balance over the register: the level (dB) of the first 0.5 s of a single note, every 6 semitones. */
export function balance(opts: PianoOpts, lo = 24, hi = 102): { midi: number; db: number }[] {
  const out: { midi: number; db: number }[] = [];
  for (let m = lo; m <= hi; m += 6) {
    const x = note(opts, m, 0.6, 0.6, 0.8);
    let e = 0;
    for (let i = Math.round(0.05 * SR); i < Math.round(0.55 * SR); i++) e += x[i] * x[i];
    out.push({ midi: m, db: 10 * Math.log10(e / (0.5 * SR) + 1e-30) });
  }
  return out;
}

/** CPU ms per second of audio of a script (best of three). */
export function cpu(opts: PianoOpts | string, events: PianoEvent[], seconds: number): number {
  let best = Infinity;
  for (let k = 0; k < 3; k++) {
    const t0 = performance.now();
    play(opts, events, seconds);
    best = Math.min(best, performance.now() - t0);
  }
  return best / seconds;
}

/** A four-note chord held (C3 G3 E4 C5), struck again every two seconds, 8 s. */
export const CHORD4: PianoEvent[] = (() => {
  const ev: PianoEvent[] = [];
  for (let k = 0; k < 4; k++) {
    for (const m of [48, 55, 64, 72]) {
      ev.push({ t: 0.05 + 2 * k, kind: 'on', note: m, vel: 0.8, dur: 1.9 });
      ev.push({ t: 1.95 + 2 * k, kind: 'off', note: m });
    }
  }
  return ev;
})();
/** Ten notes with the pedal down: a broken chord over four octaves, a note every 0.2 s, then again; 8 s. */
export const TEN_PEDAL: PianoEvent[] = (() => {
  const ev: PianoEvent[] = [{ t: 0, kind: 'param', name: 'pedal', value: 1 }];
  const notes = [36, 43, 48, 52, 55, 60, 64, 67, 72, 76];
  for (let k = 0; k < 2; k++) {
    notes.forEach((m, i) => {
      ev.push({ t: 0.05 + 4 * k + i * 0.2, kind: 'on', note: m, vel: 0.8, dur: 0.15 });
      ev.push({ t: 0.2 + 4 * k + i * 0.2, kind: 'off', note: m });
    });
  }
  return ev;
})();

// ── main ─────────────────────────────────────────────────────────────────────────────────────────────────

if (typeof process !== 'undefined' && process.argv[1] && /piano-lab/.test(process.argv[1])) {
  const want = process.argv.slice(2);
  const on = (s: string): boolean => want.length === 0 || want.includes(s);
  const names = Object.keys(PIANO_PRESETS);
  const f1 = (x: number): string => x.toFixed(1);
  if (on('tuning')) {
    console.log('--- tuning: cents off, A1 to C7 (every 7 semitones and C7) ---');
    for (const name of names) {
      const errs: string[] = [];
      let worst = 0;
      const keys: number[] = [];
      for (let m = TUNED[0]; m < TUNED[1]; m += 7) keys.push(m);
      keys.push(TUNED[1]);
      for (const m of keys) {
        const c = tuningOf({ preset: name }, m);
        worst = Math.max(worst, Math.abs(c));
        errs.push(f1(c));
      }
      console.log(`${name.padEnd(15)} worst ${f1(worst).padStart(5)}  [${errs.join(' ')}]`);
    }
    for (const m of [21, 102, 108]) console.log(`grand outside A1..C7: midi ${m} ${f1(tuningOf({ preset: 'grand' }, m))} cents`);
  }
  if (on('stretch')) {
    console.log('--- stretch of the 8th partial (cents; the stiff-string formula in brackets) ---');
    for (const name of names) {
      const s = [33, 57, 81].map((m) => stretchOf({ preset: name }, m));
      console.log(`${name.padEnd(15)} A1 ${f1(s[0].got)} (${f1(s[0].want)})  A3 ${f1(s[1].got)} (${f1(s[1].want)})  A5 ${f1(s[2].got)} (${f1(s[2].want)})`);
    }
    for (const st of [0, 1]) {
      const s = [33, 57, 81].map((m) => stretchOf({ preset: 'grand', stiffness: st }, m));
      console.log(`grand stiffness ${st}: A1 ${f1(s[0].got)}  A3 ${f1(s[1].got)}  A5 ${f1(s[2].got)}`);
    }
  }
  if (on('decays')) {
    console.log('--- two decays at C4 (dB/s over the first 0.5 s and from 1.5 to 5 s) and the beating (dB swing, 1-5 s) ---');
    for (const name of names) {
      const d = twoDecays({ preset: name }, 60);
      console.log(`${name.padEnd(15)} early ${f1(d.early)}  late ${f1(d.late)}  beat ${f1(d.beat)}`);
    }
    const d1 = twoDecays({ preset: 'grand', strings: 1 }, 60);
    console.log(`grand, one string: early ${f1(d1.early)}  late ${f1(d1.late)}  beat ${f1(d1.beat)}`);
  }
  if (on('ringtime')) {
    console.log('--- time to -60 dB with the pedal down (s): C2, C4, C6 ---');
    for (const name of names) console.log(`${name.padEnd(15)} C2 ${f1(timeTo({ preset: name }, 36, 25))}  C4 ${f1(timeTo({ preset: name }, 60, 14))}  C6 ${f1(timeTo({ preset: name }, 84, 6))}`);
  }
  if (on('damper')) {
    console.log('--- damper: dB fallen 0.25 s after the end of a note (pedal up), C1 C2 C3 C4 C5 C6 B6 C7 ---');
    for (const name of names) console.log(`${name.padEnd(15)} ${[24, 36, 48, 60, 72, 84, 95, 96].map((m) => f1(damperDrop({ preset: name }, m))).join(' ')}`);
  }
  if (on('velocity')) {
    console.log('--- velocity: centroid of the first 100 ms at velocity 1 / 0.3, at C2 C4 C6 ---');
    for (const name of names) {
      const r = [36, 60, 84].map((m) => strikeCentroid({ preset: name }, m, 1) / strikeCentroid({ preset: name }, m, 0.3));
      console.log(`${name.padEnd(15)} ${r.map((x) => `x${x.toFixed(2)}`).join('  ')}  (C4 at 1: ${strikeCentroid({ preset: name }, 60, 1).toFixed(0)} Hz)`);
    }
    for (const h of [0, 0.5, 1]) console.log(`grand hardness ${h}: C4 centroid at velocity 0.8 ${strikeCentroid({ preset: 'grand', hardness: h }, 60, 0.8).toFixed(0)} Hz`);
  }
  if (on('position')) {
    console.log('--- strike position: partial 8 against 7 and 9 (dB), C2 C3 C4 C5 ---');
    for (const name of names) console.log(`${name.padEnd(15)} ${[36, 48, 60, 72].map((m) => f1(notchOf({ preset: name }, m))).join('  ')}`);
    console.log(`grand at position 0.2: ${[36, 48, 60, 72].map((m) => f1(notchOf({ preset: 'grand', position: 0.2 }, m))).join('  ')}`);
  }
  if (on('pedal')) {
    console.log('--- pedal: a staccato chord A3 C4 E4 with the pedal down, the tail 0.6-2.6 s ---');
    for (const name of names) {
      const t = pedalTail({ preset: name });
      console.log(`${name.padEnd(15)} share at the notes and octaves ${(100 * t.share).toFixed(0)} %, resonance 1 against 0: +${f1(t.gain)} dB (octaves above +${f1(t.octaveGain)}), tail at 2.5 s ${f1(t.level)} dB under the chord`);
    }
  }
  if (on('clicks')) {
    console.log('--- clicks: the sharpest corner after a damper, a re-strike, a stolen voice, against what is there anyway (1 = no sharper) ---');
    for (const name of names) {
      const r = (['damper', 'repeat', 'repeat-pedal', 'steal'] as const).map((w) => `${w} ${f1(clickAt({ preset: name }, w))}`);
      console.log(`${name.padEnd(15)} ${r.join('  ')}`);
    }
  }
  if (on('attack')) {
    console.log('--- attack: first 12 ms against 20-60 ms (dB), all / above 2 kHz, at C4 (velocity 0.8 and 1) ---');
    for (const name of names) {
      const a = attackOf({ preset: name }, 60);
      const b = attackOf({ preset: name }, 60, 1);
      console.log(`${name.padEnd(15)} ${f1(a.all)} / ${f1(a.high)}    at 1: ${f1(b.all)} / ${f1(b.high)}`);
    }
  }
  if (on('balance')) {
    console.log('--- balance: level of the first 0.5 s of a note (dB), C1 to F#7 every 6 semitones ---');
    for (const name of names) console.log(`${name.padEnd(15)} ${balance({ preset: name }).map((b) => f1(b.db)).join(' ')}`);
  }
  if (on('cpu')) {
    console.log('--- CPU (ms per second of audio, best of three) ---');
    console.log(`four-note chord held: ${cpu('grand', CHORD4, 8).toFixed(2)}`);
    console.log(`ten notes, pedal down: ${cpu('grand', TEN_PEDAL, 8).toFixed(2)}`);
    console.log(`ten notes, pedal down, resonance 0: ${cpu({ preset: 'grand', resonance: 0 }, TEN_PEDAL, 8).toFixed(2)}`);
    console.log(`electric grand, ten notes, pedal down: ${cpu('electric-grand', TEN_PEDAL, 8).toFixed(2)}`);
  }
}
