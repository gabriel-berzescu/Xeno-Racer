/**
 * The voice (s.voice): the engine's rules (determinism, any block size, presets that render and end, typos), its notation (the vowel
 * articulations), its levels and tuning, and the acoustic facts of its design: formants on the table, per-note vowels and the hum, a vowel
 * that moves without clicks, a vowel envelope that arrives in time, a choir that is wide and safe in mono, chops that are separate notes,
 * legato slides without a new onset, the throat whistle, the cost. The measurements come from sandbox/album/lab/voice-lab.ts.
 */
import { describe, expect, it } from 'vitest';
import { defineTrack } from '../src/audio/album/song';
import type { Song } from '../src/audio/album/song';
import { FLAG } from '../src/audio/album/instrument';
import { articulation } from '../src/audio/album/pattern';
import { measure } from '../src/audio/album/measure';
import { FORMANT_TABLE, VOICE_PRESETS, VOICE_SPECS, VOICE_TYPES, Voice } from '../src/audio/album/instruments/voice';
import { Synth } from '../src/audio/album/instruments/synth';
import { hasNonFinite } from '../src/audio/analysis';
import {
  SR,
  VOICE_PHRASE,
  bandDb,
  cents,
  chopReport,
  choirReport,
  envelopePeaks,
  harmonicEnvelope,
  held,
  maxStep,
  measureFormants,
  measurePitch,
  mtof,
  play,
  rmsDb,
  slideReport,
  STILL,
  throatReport,
  voiceCtx,
  vowelEnvTrace,
} from '../sandbox/album/lab/voice-lab';
import type { VEvent } from '../sandbox/album/lab/voice-lab';

function renderTrack(def: ReturnType<typeof defineTrack>, block: number): [Float32Array, Float32Array] {
  const r = def.build(SR).toRenderer();
  const L = new Float32Array(r.frames);
  const R = new Float32Array(r.frames);
  const bl = new Float32Array(block);
  const br = new Float32Array(block);
  let pos = 0;
  while (pos < r.frames) {
    const m = r.render(bl, br, Math.min(block, r.frames - pos));
    if (m === 0) break;
    L.set(bl.subarray(0, m), pos);
    R.set(br.subarray(0, m), pos);
    pos += m;
  }
  return [L, R];
}

/** A short song that uses every part of the voice: a choir, a chop with vowels, a soloist with slides, a talking pad, the throat whistle. */
const busy = (): ReturnType<typeof defineTrack> =>
  defineTrack({ id: 't-voice', title: 'voice', genre: 'Test', bpm: 140, bars: 4, tail: 1 }, (s) => {
    s.key('A', 'minor');
    s.voice('choir-aah', { name: 'choir', gain: -6, reverb: 0.3 }).play(s.chords('Am | F', { octave: 3, lead: true }), 0, 2);
    s.voice('vocal-chop', { name: 'chop', delay: 0.2 }).play(s.notes('C5{ah} . E5{oh} G5{ee} . . C5{mm} . A4{eh} . . . E5! . G5? .'), 0, 2);
    s.voice('vox-lead', { name: 'lead' }).play(s.notes('A4 - - - C5~ - - - E5 - D5~ - C5 - - -'), 2, 2);
    const pad = s.voice({ preset: 'chop-pad', vowelLfo: 1, vowelRate: 0.5 }, { name: 'talk' });
    pad.play(s.chords('Am', { octave: 3 }), 2, 2);
    pad.auto('vowel', [[2, 0], [4, 4]]);
    const th = s.voice('throat', { name: 'throat' });
    th.play(s.notes('A2:16'), 2, 2);
    th.auto('overtone', [[2, 8, 'step'], [2.5, 10, 'step'], [3, 12, 'step'], [3.5, 9, 'step']]);
  });

describe('the voice: the engine\'s rules', () => {
  it('renders bit-identically every time and with any block size', () => {
    const [a, b] = renderTrack(busy(), 4096);
    const [c, d] = renderTrack(busy(), 4096);
    const [e, f] = renderTrack(busy(), 97);
    expect(hasNonFinite(a) || hasNonFinite(b)).toBe(false);
    expect(c).toEqual(a);
    expect(d).toEqual(b);
    expect(e).toEqual(a);
    expect(f).toEqual(b);
    expect(measure(a, b, SR).lufs).toBeGreaterThan(-40);
  }, 60000);

  it('constructs every preset, renders it finite, and ends: active() turns false after the release', () => {
    for (const name of Object.keys(VOICE_PRESETS)) {
      const ctx = voiceCtx();
      const v = new Voice(ctx, name);
      const { l, r } = play(v, ctx, [...held(57, 0.6), ...held(64, 0.6)], 5);
      expect(hasNonFinite(l) || hasNonFinite(r), name).toBe(false);
      expect(rmsDb(l, 0, Math.round(0.6 * SR)), name).toBeGreaterThan(-60);
      expect(v.active(), name).toBe(false);
      expect(rmsDb(l, l.length - 4800, l.length), name).toBeLessThan(-200);
    }
  });

  it('stays finite at every parameter\'s extremes', () => {
    for (const [k, sp] of Object.entries(VOICE_SPECS)) {
      for (const val of [sp.min, sp.max]) {
        const ctx = voiceCtx();
        const v = new Voice(ctx, { preset: 'choir-aah', [k]: val } as never);
        const { l, r } = play(v, ctx, [...held(36, 0.4, FLAG.ACCENT), ...held(84, 0.4, 6 << 10)], 1);
        expect(hasNonFinite(l) || hasNonFinite(r), `${k}=${val}`).toBe(false);
        let pk = 0;
        for (let i = 0; i < l.length; i++) pk = Math.max(pk, Math.abs(l[i]), Math.abs(r[i]));
        expect(pk, `${k}=${val}`).toBeLessThan(8);
      }
    }
  });

  it('names typos in options, presets and words, with a suggestion', () => {
    const song = (f: (s: Song) => void) => () => defineTrack({ id: 't-typo', title: 't', genre: 'Test', bpm: 120, bars: 1 }, f).build(SR);
    expect(song((s) => void s.voice({ preset: 'choir-aah', vowl: 3 } as never))).toThrow(/unknown option "vowl".*Did you mean "vowel"/);
    expect(song((s) => void s.voice('choir-ahh'))).toThrow(/unknown preset "choir-ahh".*Did you mean "choir-aah"/);
    expect(song((s) => void s.voice({ voiceType: 'sopran' } as never))).toThrow(/voiceType.*Did you mean "soprano"/);
    expect(song((s) => void s.voice({ onset: 'hrd' } as never))).toThrow(/onset.*Did you mean "hard"/);
    expect(song((s) => void s.voice({ singers: 9 }))).toThrow(/singers/);
    expect(song((s) => void s.voice({ vowel: 5 }))).toThrow(/parameter "vowel" is 5, outside its range 0 \.\. 4/);
  });

  it('is a stereo instrument whose lone singer stands in the centre', () => {
    const ctx = voiceCtx();
    const v = new Voice(ctx, 'vox-lead');
    const { l, r } = play(v, ctx, held(69, 0.5), 0.6);
    expect(v.stereo).toBe(true);
    expect(maxStep(Float64Array.from(l, (x, i) => x - r[i]), 0, l.length)).toBe(0);
  });
});

describe('the voice: notation', () => {
  it('reads the vowel articulations as a number in FLAG.VOWEL, one vowel a note', () => {
    expect(articulation('oo')).toBe(1 << 10);
    expect(articulation('mm')).toBe(6 << 10);
    expect(articulation('ah') & FLAG.VOWEL).toBe(3 << 10);
    expect(articulation('pm,ee')).toBe(FLAG.MUTE | (5 << 10));
    expect(() => articulation('ah,oo')).toThrow(/one vowel/);
    let s!: Song;
    defineTrack({ id: 't-n', title: 'n', genre: 'Test', bpm: 120, bars: 1 }, (x) => {
      s = x;
    }).build(SR);
    const p = s.notes('C5{ah} E5{oh}! G5 A5{mm}', { free: true });
    expect(p.events.map((e) => (e.f & FLAG.VOWEL) >>> 10)).toEqual([3, 2, 0, 6]);
    expect(p.events[1].f & FLAG.ACCENT).toBe(FLAG.ACCENT);
    // a vowel added to a note replaces the one it had (two vowels would OR into a third)
    expect(p.art('ee').events.map((e) => (e.f & FLAG.VOWEL) >>> 10)).toEqual([5, 5, 5, 5]);
    expect(s.notes('C5{oo} E5', { free: true, art: 'eh' }).events.map((e) => (e.f & FLAG.VOWEL) >>> 10)).toEqual([1, 4]);
    expect(p.show()).toMatch(/C5 .* ah/);
  });

  it('counts the vowels in the arrangement listing', () => {
    let s!: Song;
    defineTrack({ id: 't-d', title: 'd', genre: 'Test', bpm: 120, bars: 1 }, (x) => {
      s = x;
      x.voice('vocal-chop', { name: 'chop' }).play(x.notes('C5{ah} . E5{oh} . G5 . . . . . . . . . . .'), 0, 1);
    }).build(SR);
    expect(s.describe()).toMatch(/chop\(3: 2 vowel\)/);
  });
});

describe('the voice: levels and tuning', () => {
  it('measures its role\'s loudness, alone at gain 0, within 1 LU (pads and leads -20 LUFS, the chop -22)', () => {
    const off: string[] = [];
    for (const name of Object.keys(VOICE_PRESETS)) {
      const [phrase, target] = VOICE_PHRASE[name];
      const def = defineTrack({ id: 'lv', title: 'LV', genre: 'Test', bpm: 120, bars: 4, tail: 1 }, (s) => {
        s.key('A', 'minor');
        s.voice(name).play(s.notes(phrase, { free: true }), 0, 4);
        s.master.raw = true;
      });
      const [l, r] = renderTrack(def, 4096);
      const lufs = measure(l, r, SR).lufs;
      if (Math.abs(lufs - target) > 1) off.push(`${name} ${lufs.toFixed(1)} (target ${target})`);
    }
    expect(off).toEqual([]);
  }, 60000);

  it('sings every preset in tune, within 5 cents, over its register (vibrato, scoop, drift and detune off)', () => {
    const REG: Record<string, [string, string]> = {
      'choir-aah': ['C3', 'C5'],
      'choir-ooh': ['C3', 'C5'],
      'choir-high': ['C4', 'C6'],
      monks: ['E2', 'E3'],
      'vox-lead': ['A3', 'E5'],
      'vox-breathy': ['A3', 'E5'],
      'vocal-chop': ['C4', 'C6'],
      'chop-pad': ['C4', 'C5'],
      'gang-shout': ['A3', 'E4'],
      whoa: ['A3', 'E4'],
      robot: ['C3', 'C5'],
      throat: ['C2', 'A2'],
    };
    const midi = (n: string): number => {
      const m = /^([A-G])(#?)(\d)$/.exec(n)!;
      return 12 * (Number(m[3]) + 1) + { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1] as 'C'] + (m[2] ? 1 : 0);
    };
    const off: string[] = [];
    for (const [name, [lo, hi]] of Object.entries(REG)) {
      const a = midi(lo);
      const b = midi(hi);
      for (const note of [a, Math.round((a + b) / 2), b]) {
        const ctx = voiceCtx();
        const v = new Voice(ctx, { preset: name, human: 0, vibDepth: 0, scoop: 0, ensemble: 0, sustain: 1, vowelLfo: 0 });
        const { l, r } = play(v, ctx, held(note, 1.2), 1.25);
        const mono = Float64Array.from(l, (x, i) => x + r[i]);
        const c = cents(measurePitch(mono, mtof(note), Math.round(0.4 * SR), Math.round(0.75 * SR)), mtof(note));
        if (!(Math.abs(c) <= 5)) off.push(`${name} ${note}: ${c.toFixed(2)} cents`);
      }
    }
    expect(off).toEqual([]);
  });

  it('is in tune within 5 cents from C2 to C6 for every voice type, human 0 and no vibrato', () => {
    for (const vt of VOICE_TYPES) {
      for (let m = 36; m <= 84; m += 6) {
        const ctx = voiceCtx();
        const v = new Voice(ctx, { ...STILL, voiceType: vt });
        const { l } = play(v, ctx, held(m, 1.0), 1.05);
        const c = cents(measurePitch(l, mtof(m), Math.round(0.3 * SR), Math.round(0.6 * SR)), mtof(m));
        expect(Math.abs(c), `${vt} ${m}`).toBeLessThan(5);
      }
    }
  });

  it('centres an ensemble on the note: the detuned singers of a choir average to the pitch within 5 cents', () => {
    const ctx = voiceCtx();
    const v = new Voice(ctx, { preset: 'choir-aah', human: 0, vibDepth: 0, scoop: 0 });
    const note = 57;
    const { l, r } = play(v, ctx, held(note, 3), 3.05);
    // the strongest harmonic, its lines split by the detune: their power-weighted centre in both channels
    const k = 3;
    const n = 65536; // 1.37 s from the first second on, Hann-windowed
    const env = (x: Float64Array): Float64Array => {
      const buf = new Float64Array(n);
      const a = Math.round(1 * SR);
      for (let i = 0; i < n; i++) buf[i] = x[a + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
      return buf;
    };
    const f = k * mtof(note);
    let num = 0;
    let den = 0;
    for (const x of [l, r]) {
      const buf = env(x);
      // a direct DFT on a fine grid around the harmonic (+-40 cents)
      for (let c = -40; c <= 40; c += 0.5) {
        const fr = f * Math.pow(2, c / 1200);
        let re = 0;
        let im = 0;
        const w = (2 * Math.PI * fr) / SR;
        for (let i = 0; i < n; i += 2) {
          re += buf[i] * Math.cos(w * i);
          im -= buf[i] * Math.sin(w * i);
        }
        const p = re * re + im * im;
        num += p * c;
        den += p;
      }
    }
    expect(Math.abs(num / den)).toBeLessThan(5);
  }, 30000);
});

describe('the voice: the acoustic facts of the design', () => {
  it('puts the first three peaks of every voice type\'s and vowel\'s envelope within 8 % of the table\'s F1, F2, F3', () => {
    const off: string[] = [];
    for (const vt of VOICE_TYPES) {
      for (let vi = 0; vi < 5; vi++) {
        const { peaks } = measureFormants(vt, vi);
        FORMANT_TABLE[vt][vi].f.slice(0, 3).forEach((want, k) => {
          const got = peaks[k] ?? 0;
          if (!(Math.abs(got - want) <= 0.08 * want)) off.push(`${vt} vowel ${vi} F${k + 1}: ${got.toFixed(0)} against ${want}`);
        });
      }
    }
    expect(off).toEqual([]);
  });

  it('moves F1 and F2 to a per-note vowel\'s, whatever the instrument\'s vowel', () => {
    for (let vi = 0; vi < 5; vi++) {
      const ctx = voiceCtx();
      const v = new Voice(ctx, { ...STILL, voiceType: 'tenor', vowel: vi < 2 ? 4 : 0 });
      const { l } = play(v, ctx, held(28, 1.6, (vi + 1) << 10), 1.7);
      const peaks = envelopePeaks(harmonicEnvelope(l, mtof(28), Math.round(0.4 * SR), Math.round(1.55 * SR)));
      FORMANT_TABLE.tenor[vi].f.slice(0, 2).forEach((want, k) => expect(Math.abs(peaks[k] - want) / want, `vowel ${vi} F${k + 1}`).toBeLessThan(0.08));
    }
  });

  it('hums with {mm}: at least 20 dB less above 1 kHz than {ah}', () => {
    const hi = (flag: number): number => {
      const ctx = voiceCtx();
      const v = new Voice(ctx, { ...STILL, breath: 0.15 });
      const { l } = play(v, ctx, held(57, 1.2, flag << 10), 1.3);
      return bandDb(l, 1000, 8000, Math.round(0.3 * SR), Math.round(1.1 * SR));
    };
    expect(hi(3) - hi(6)).toBeGreaterThan(20);
  });

  it('moves the vowel from oo to ee inside a note without a click (the sample steps stay those of the vowels it passes)', () => {
    const run = (auto?: (t: number, v: Voice) => void, vowel = 0): Float64Array => {
      const ctx = voiceCtx();
      const v = new Voice(ctx, { ...STILL, voiceType: 'alto', vowel });
      return play(v, ctx, held(57, 1.5), 1.6, 64, auto).l;
    };
    const a = Math.round(0.4 * SR);
    const b = Math.round(1.3 * SR);
    let steady = 0;
    let steadyHf = -Infinity;
    for (let vw = 0; vw <= 4; vw += 0.25) {
      const x = run(undefined, vw);
      steady = Math.max(steady, maxStep(x, a, b));
      steadyHf = Math.max(steadyHf, bandDb(x, 8000, 20000, Math.round(0.7 * SR), Math.round(0.71 * SR)));
    }
    const ramp = run((t, v) => v.setParam('vowel', Math.min(4, Math.max(0, ((t - 0.5) / 0.4) * 4))));
    const step = run((t, v) => v.setParam('vowel', t < 0.7 ? 0 : 4)); // an automation step glides (15 ms) instead of jumping
    expect(maxStep(ramp, a, b)).toBeLessThan(1.25 * steady);
    expect(maxStep(step, a, b)).toBeLessThan(1.25 * steady);
    // and no burst of highs (a zipper): in every 10 ms around the step the energy above 8 kHz stays within 3 dB of the brightest held vowel
    for (let t = 0.65; t < 0.85; t += 0.01) expect(bandDb(step, 8000, 20000, Math.round(t * SR), Math.round((t + 0.01) * SR)), `at ${t.toFixed(2)} s`).toBeLessThan(steadyHf + 3);
  });

  it('brings vowelEnv to its target within vowelTime', () => {
    for (const [time, envSteps] of [[0.04, 2], [0.15, -2], [0.3, 1.5]] as [number, number][]) {
      const tr = vowelEnvTrace(time, envSteps);
      const start = tr.find((p) => p.t > 0 && p.t < 0.003)!;
      expect(Math.abs(start.pos - 2)).toBeGreaterThan(0.8 * Math.abs(envSteps)); // it starts away from "ah"
      for (const p of tr) if (p.t >= time + 0.0014) expect(p.pos, `vowelTime ${time} at ${p.t}`).toBeCloseTo(2, 6);
    }
  });

  it('spreads a choir chord wide and keeps it safe in mono (the mono sum within 3 dB of the stereo level)', () => {
    for (const [p, n] of [['choir-aah', [48, 55, 60, 64]], ['choir-ooh', [48, 55, 60, 64]], ['choir-high', [72, 76, 79]], ['monks', [40, 47, 52]], ['gang-shout', [57, 64]]] as [string, number[]][]) {
      const w = choirReport(p, n);
      expect(w.sideToMidDb, p).toBeGreaterThan(-9);
      expect(w.sideToMidDb, p).toBeLessThan(-2);
      expect(w.monoLossDb, p).toBeLessThan(3);
    }
  });

  it('keeps vocal-chop sixteenths at 150 BPM separate: at least 15 dB down before the next starts', () => {
    expect(chopReport().minDrop).toBeGreaterThan(15);
  });

  it('glides a legato slide without a new onset: no dip, no breath, the pitch on its way', () => {
    const s = slideReport();
    expect(s.dipDb).toBeLessThan(3);
    expect(s.hfRiseDb).toBeLessThan(6); // an h onset would add about 19 dB above 3 kHz
    expect(s.glideMs).toBeGreaterThanOrEqual(30);
    expect(s.glideMs).toBeLessThanOrEqual(120);
    // a retriggered note, for contrast, breathes: its first 30 ms are far brighter
    const ctx = voiceCtx();
    const v = new Voice(ctx, { preset: 'vox-lead', human: 0, vibDepth: 0, scoop: 0 });
    const evs: VEvent[] = [...held(69, 0.6), ...held(72, 0.6).map((e) => ({ ...e, t: e.t + 0.7 }))];
    const { l } = play(v, ctx, evs, 1.4);
    const j = Math.round(0.7 * SR);
    expect(bandDb(l, 3000, 12000, j, j + 1440) - bandDb(l, 3000, 12000, j + 9600, j + 11040)).toBeGreaterThan(10);
  });

  it('accents louder and more pressed, ghosts quieter and breathier', () => {
    const one = (flags: number, vel: number): { all: number; tilt: number } => {
      const ctx = voiceCtx();
      const v = new Voice(ctx, { ...STILL, breath: 0.2 });
      const { l } = play(v, ctx, held(57, 0.8, flags, vel), 0.9);
      const a = Math.round(0.2 * SR);
      const b = Math.round(0.7 * SR);
      return { all: rmsDb(l, a, b), tilt: bandDb(l, 2000, 8000, a, b) - bandDb(l, 50, 2000, a, b) };
    };
    const plain = one(0, 0.8);
    const acc = one(FLAG.ACCENT, 1);
    const ghost = one(FLAG.GHOST, 0.36);
    expect(acc.all).toBeGreaterThan(plain.all + 1);
    expect(acc.tilt).toBeGreaterThan(plain.tilt + 2);
    expect(ghost.all).toBeLessThan(plain.all - 3);
    expect(ghost.tilt).toBeGreaterThan(plain.tilt); // the breath is bright
  });

  it('whistles with throat: the overtone 10 dB over its neighbours and the strongest thing above 300 Hz', () => {
    const t = throatReport([6, 8, 10, 12, 16]);
    expect(t.worstNeighbour).toBeGreaterThan(10);
    expect(t.worstOther).toBeGreaterThan(5);
  });

  // A timing test, run on demand (BUDGET=1 npx vitest run <this file>): it holds on a quiet machine and says nothing on a busy one, and the whole
  // suite running beside it is what makes a machine busy (the lab's bench.ts is where CPU is measured).
  it.skipIf(!process.env.BUDGET)('costs at most 10 ms per second of audio for choir-aah with four notes held, and 3 for vox-lead (or stays in proportion to the synth on a slow machine)', () => {
    const bench = (make: () => { noteOn(n: number, v: number, d: number, f: number): void; process(l: Float64Array, r: Float64Array, n: number): void }, notes: number[]): number => {
      let best = Infinity;
      for (let k = 0; k < 3; k++) {
        const inst = make();
        const l = new Float64Array(64);
        const r = new Float64Array(64);
        for (const n of notes) inst.noteOn(n, 0.8, 0, 0);
        for (let i = 0; i < 300; i++) inst.process(l, r, 64);
        const blocks = Math.round((3 * SR) / 64);
        const t0 = performance.now();
        for (let i = 0; i < blocks; i++) inst.process(l, r, 64);
        best = Math.min(best, (performance.now() - t0) / 3);
      }
      return best;
    };
    const choir = bench(() => new Voice(voiceCtx(), 'choir-aah'), [48, 55, 60, 64]);
    const lead = bench(() => new Voice(voiceCtx(), 'vox-lead'), [69]);
    const pad = bench(() => new Synth(voiceCtx(), 'supersaw-pad'), [57, 60, 64, 67]); // 7.5-8.5 ms on the development machine
    expect(choir).toBeLessThan(Math.max(10, 1.3 * pad));
    expect(lead).toBeLessThan(Math.max(3, 0.4 * pad));
  }, 60000);
});
