/**
 * The flute (s.flute): the engine's rules (determinism, any block size, presets that render and end, parameter extremes, typos), its levels
 * and tuning, and the acoustic facts of its design: the harmonics of the preset's table and `hollow`, breath that follows the pitch, the
 * chiff of a tongued note against a slur, the scoop, brightness with breath pressure, the tongue's dip, accents, ghosts and staccato, slurs
 * long and short, chords on several pipes, the cost. The measurements come from sandbox/album/lab/flute-lab.ts.
 */
import { describe, expect, it } from 'vitest';
import { defineTrack } from '../src/audio/album/song';
import type { Song } from '../src/audio/album/song';
import { FLAG } from '../src/audio/album/instrument';
import { measure } from '../src/audio/album/measure';
import { FLUTE_PRESETS, FLUTE_SPECS, Flute } from '../src/audio/album/instruments/flute';
import { Synth } from '../src/audio/album/instruments/synth';
import { hasNonFinite } from '../src/audio/analysis';
import {
  FLUTE_PHRASE,
  REGISTER,
  SR,
  STILL,
  amplitudeAt,
  breathReport,
  brightReport,
  centroid,
  chiffReport,
  fluteCtx,
  harmonicReport,
  held,
  hollowReport,
  play,
  scoopReport,
} from '../sandbox/album/lab/flute-lab';
import { yinPitch } from '../sandbox/album/lab/brass-lab';
import { cents, measurePitch, mtof, rmsDb } from '../sandbox/album/lab/voice-lab';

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

/** A short song that uses every part of the flute: slurs and tongued notes, an accent, a ghost, staccato, a cut, automation, a chord. */
const busy = (): ReturnType<typeof defineTrack> =>
  defineTrack({ id: 't-flute', title: 'flute', genre: 'Test', bpm: 140, bars: 4, tail: 1 }, (s) => {
    s.key('A', 'minor');
    s.flute('shakuhachi', { name: 'shaku', reverb: 0.3 }).play(s.notes('D5! - - - - - F5 - - - E5~ - D5? - . .'), 0, 2);
    s.flute('bansuri', { name: 'bans', delay: 0.2 }).play(s.notes('A4 - - - C5~ - - - E5 - D5~ - C5 - . .'), 0, 2);
    const tw = s.flute('tin-whistle', { name: 'whistle' });
    tw.play(s.notes("D6 - E6 - F#6 - D6 - A6' . A6' . G6 F#6~ - - E6 - D6 - B5 - A5 - . . . . . . . .", { res: 8 }), 2, 2);
    tw.auto('bend', [[2, 0], [3, 0.5], [4, 0]]);
    s.flute({ preset: 'concert-flute', voices: 3 }, { name: 'trio' }).play(s.notes('[A4,C5,E5] - - - [G4,B4,D5] - - - [A4,C5,E5] - - - . . . .'), 2, 2);
    s.flute('ocarina', { name: 'oca' }).play(s.notes('C6 - D6 - E6 - C6 - G6 - - - E6 - . .'), 0, 4);
  });

describe('the flute: the engine\'s rules', () => {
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

  it('gives the same samples at the instrument for any block size (its control steps sit on a grid of absolute time)', () => {
    const run = (block: number): Float64Array => {
      const ctx = fluteCtx();
      const v = new Flute(ctx, 'shakuhachi');
      const evs = [
        ...held(74, 0.4, FLAG.STACCATO),
        { t: 0.5, kind: 'on' as const, note: 72 },
        { t: 0.8, kind: 'on' as const, note: 76, flags: FLAG.SLIDE },
        { t: 1.0, kind: 'on' as const, note: 74, flags: FLAG.ACCENT },
        { t: 1.3, kind: 'off' as const, note: 74 },
      ];
      return play(v, ctx, evs, 1.8, block);
    };
    const a = run(64);
    expect(run(37)).toEqual(a);
    expect(run(16)).toEqual(a);
    expect(run(5)).toEqual(a);
  });

  it('constructs every preset, renders it finite, and ends: active() turns false after the release', () => {
    for (const name of Object.keys(FLUTE_PRESETS)) {
      const ctx = fluteCtx();
      const v = new Flute(ctx, name);
      const [lo, hi] = REGISTER[name];
      const x = play(v, ctx, [...held(lo + 5, 0.6), ...held(Math.min(hi, lo + 12), 0.6).map((e) => ({ ...e, t: e.t + 0.7 }))], 3);
      expect(hasNonFinite(x), name).toBe(false);
      expect(rmsDb(x, 0, Math.round(0.6 * SR)), name).toBeGreaterThan(-60);
      expect(v.active(), name).toBe(false);
      expect(rmsDb(x, x.length - 4800, x.length), name).toBeLessThan(-200);
    }
  });

  it('stays finite and bounded at every parameter\'s extremes, one pipe and four', () => {
    for (const extra of [{}, { voices: 4 }] as object[]) {
      for (const [k, sp] of Object.entries(FLUTE_SPECS)) {
        for (const val of [sp.min, sp.max]) {
          const ctx = fluteCtx();
          const v = new Flute(ctx, { preset: 'concert-flute', ...extra, [k]: val } as never);
          const evs = [...held(36, 0.3, FLAG.ACCENT), ...held(108, 0.3, FLAG.GHOST), { t: 0.2, kind: 'on' as const, note: 96, flags: FLAG.SLIDE }, { t: 0.5, kind: 'off' as const, note: 96 }];
          const x = play(v, ctx, evs, 0.9);
          expect(hasNonFinite(x), `${k}=${val}`).toBe(false);
          let pk = 0;
          for (let i = 0; i < x.length; i++) pk = Math.max(pk, Math.abs(x[i]));
          expect(pk, `${k}=${val}`).toBeLessThan(20); // level 24 dB over a calibrated preset is loud
        }
      }
    }
  });

  it('names typos in options and presets, with a suggestion', () => {
    const song = (f: (s: Song) => void) => () => defineTrack({ id: 't-typo', title: 't', genre: 'Test', bpm: 120, bars: 1 }, f).build(SR);
    expect(song((s) => void s.flute({ preset: 'ney', breth: 0.5 } as never))).toThrow(/unknown option "breth".*Did you mean "breath"/);
    expect(song((s) => void s.flute('shakuhatchi'))).toThrow(/unknown preset "shakuhatchi".*Did you mean "shakuhachi"/);
    expect(song((s) => void s.flute({ voices: 5 }))).toThrow(/voices/);
    expect(song((s) => void s.flute({ chiff: 2 }))).toThrow(/parameter "chiff" is 2, outside its range 0 \.\. 1/);
  });

  it('is mono, plays one line that ties its slurs by default, and chords on several pipes', () => {
    const one = new Flute(fluteCtx(), 'bansuri');
    expect(one.stereo).toBe(false);
    expect(one.slides).toBe('tie');
    expect(one.monophonic).toBe(true);
    const four = new Flute(fluteCtx(), { preset: 'concert-flute', voices: 4, breath: 0 });
    expect(four.slides).toBe('none');
    expect(four.monophonic).toBe(false);
    // a chord sounds every note, each at its own pitch
    const ctx = fluteCtx();
    const x = play(four, ctx, [...held(60, 1), ...held(64, 1), ...held(67, 1)], 1.1);
    const a = Math.round(0.4 * SR);
    const b = Math.round(0.9 * SR);
    const levels = [60, 64, 67].map((n) => amplitudeAt(x, mtof(n), a, b));
    for (const l of levels) expect(l).toBeGreaterThan(0.5 * levels[0]);
    expect(amplitudeAt(x, mtof(62), a, b)).toBeLessThan(0.01 * levels[0]);
  });
});

describe('the flute: levels and tuning', () => {
  it('measures its role\'s loudness, alone at gain 0, within 1 LU (-20 LUFS, the lead convention)', () => {
    const off: string[] = [];
    for (const name of Object.keys(FLUTE_PRESETS)) {
      const [phrase, target] = FLUTE_PHRASE[name];
      const def = defineTrack({ id: 'lv', title: 'LV', genre: 'Test', bpm: 120, bars: 4, tail: 1 }, (s) => {
        s.key('A', 'minor');
        s.flute(name).play(s.notes(phrase, { free: true }), 0, 4);
        s.master.raw = true;
      });
      const [l, r] = renderTrack(def, 4096);
      const lufs = measure(l, r, SR).lufs;
      if (Math.abs(lufs - target) > 1) off.push(`${name} ${lufs.toFixed(1)} (target ${target})`);
    }
    expect(off).toEqual([]);
  }, 60000);

  it('plays every preset in tune, within 5 cents, over its register (human 0, no vibrato or scoop)', () => {
    const off: string[] = [];
    for (const [name, [lo, hi]] of Object.entries(REGISTER)) {
      for (const note of [lo, Math.round((lo + hi) / 2), hi]) {
        const ctx = fluteCtx();
        const v = new Flute(ctx, { preset: name, ...STILL });
        const x = play(v, ctx, held(note, 1.2), 1.25);
        const c = cents(measurePitch(x, mtof(note), Math.round(0.4 * SR), Math.round(0.6 * SR)), mtof(note));
        if (!(Math.abs(c) <= 5)) off.push(`${name} ${note}: ${c.toFixed(2)} cents`);
      }
    }
    expect(off).toEqual([]);
  });
});

describe('the flute: the acoustic facts of the design', () => {
  it('sounds the first six harmonics of each preset\'s table within 2 dB (velocity 0.8, a held note, no breath)', () => {
    for (const name of Object.keys(FLUTE_PRESETS)) expect(harmonicReport(name).worst, name).toBeLessThan(2);
    // and the table moves with the options
    expect(harmonicReport('concert-flute', { tone: 0.2 }).worst).toBeLessThan(2);
    expect(harmonicReport('ney', { tone: 1, hollow: 0.5 }).worst).toBeLessThan(2);
  });

  it('puts the even harmonics at least 15 dB under their odd neighbours at hollow 1', () => {
    for (const name of ['pan-flute', 'concert-flute', 'ney']) expect(hollowReport(name).least, name).toBeGreaterThan(15);
  });

  it('breathes round the pitch: the breath\'s strongest sixth-octave band sits at the fundamental, for notes an octave apart', () => {
    for (const [name, notes] of [['concert-flute', [65, 77]], ['shakuhachi', [67, 79]], ['ney', [62, 74]], ['pan-flute', [72, 84]]] as [string, number[]][]) {
      for (const off of breathReport(name, notes).offsets) expect(Math.abs(off), name).toBeLessThan(1 / 6);
    }
  }, 60000);

  it('tongues with a chiff: a burst of noise in a note\'s first 60 ms at least 10 dB over the sustain\'s noise-to-tone ratio; a slur has none and holds its level', () => {
    for (const name of Object.keys(FLUTE_PRESETS)) {
      const [lo] = REGISTER[name];
      const c = chiffReport(name, lo + 7, lo + 12);
      if (name !== 'ocarina') {
        // (the ocarina has no breath in its sustain: any burst is infinitely over it)
        expect(c.tonguedDb, name).toBeGreaterThan(10);
        expect(c.firstDb, name).toBeGreaterThan(10);
        expect(Math.abs(c.slurDb), name).toBeLessThan(3);
      }
      expect(c.dipDb, name).toBeLessThan(3);
    }
  }, 120000);

  it('scoops: a shakuhachi note starts a semitone low and is within 10 cents of its pitch after 0.25 s', () => {
    const s = scoopReport('shakuhachi', 74);
    expect(s.start).toBeLessThan(-0.85);
    expect(s.start).toBeGreaterThan(-1.1);
    expect(Math.abs(s.at250)).toBeLessThan(10);
    const big = scoopReport('ney', 69);
    expect(Math.abs(big.at250)).toBeLessThan(10);
  });

  it('brightens with breath pressure: velocity 1 against 0.3 raises the centroid at least a third of an octave (every preset but the ocarina, which stays a sine)', () => {
    for (const name of Object.keys(FLUTE_PRESETS)) {
      if (name === 'ocarina') continue;
      const [lo, hi] = REGISTER[name];
      expect(brightReport(name, Math.round((lo + hi) / 2)).octaves, name).toBeGreaterThan(1 / 3);
    }
  });

  it('dips the air for a tongued note that follows a sounding one (repeated notes are heard as two), but not for a slur', () => {
    const run = (flags: number): Float64Array => {
      const ctx = fluteCtx();
      const v = new Flute(ctx, { preset: 'concert-flute', ...STILL, breath: 0, chiff: 0 });
      return play(v, ctx, [{ t: 0, kind: 'on', note: 72 }, { t: 0.5, kind: 'on', note: 72, flags }, { t: 1, kind: 'off', note: 72 }], 1.1);
    };
    const lowest = (x: Float64Array): number => {
      let m = Infinity;
      for (let k = Math.round(0.5 * SR); k < 0.56 * SR; k += 96) m = Math.min(m, rmsDb(x, k, k + 192));
      return rmsDb(x, Math.round(0.4 * SR), Math.round(0.5 * SR)) - m;
    };
    expect(lowest(run(0))).toBeGreaterThan(6);
    expect(lowest(run(FLAG.SLIDE))).toBeLessThan(0.5);
  });

  it('glides a slur in `glide`: the bansuri\'s long slide, the tin whistle\'s quick finger change', () => {
    const reach = (name: string, from: number, to: number): number => {
      const ctx = fluteCtx();
      const x = play(new Flute(ctx, { preset: name, ...STILL, breath: 0 }), ctx, [{ t: 0, kind: 'on', note: from }, { t: 0.5, kind: 'on', note: to, flags: FLAG.SLIDE }, { t: 1.2, kind: 'off', note: to }], 1.3);
      for (let k = 0; k < 60; k++) {
        const f = yinPitch(x, Math.round((0.5 + k * 0.01) * SR), 1920, 150, 2500);
        if (Math.abs(cents(f, mtof(to))) < 20) return k * 10;
      }
      return Infinity;
    };
    const bansuri = reach('bansuri', 69, 72);
    const whistle = reach('tin-whistle', 81, 83);
    expect(bansuri).toBeGreaterThan(150);
    expect(bansuri).toBeLessThan(400);
    expect(whistle).toBeLessThan(50);
  });

  it('accents hard and bright with a moment of the octave; ghosts quieter, purer and relatively breathier; {stac} short', () => {
    const one = (flags: number, vel: number, opts: object = {}): Float64Array => {
      const ctx = fluteCtx();
      return play(new Flute(ctx, { preset: 'concert-flute', ...STILL, ...opts }), ctx, held(72, 0.8, flags, vel), 0.9);
    };
    const sus = (x: Float64Array): number => rmsDb(x, Math.round(0.3 * SR), Math.round(0.7 * SR));
    const plain = one(0, 0.8, { breath: 0 });
    const acc = one(FLAG.ACCENT, 1, { breath: 0 });
    const ghost = one(FLAG.GHOST, 0.36, { breath: 0 });
    expect(sus(acc)).toBeGreaterThan(sus(plain) + 1.5);
    expect(sus(ghost)).toBeLessThan(sus(plain) - 6);
    const c = (x: Float64Array): number => centroid(x, Math.round(0.3 * SR), Math.round(0.7 * SR));
    expect(c(acc)).toBeGreaterThan(1.2 * c(plain));
    expect(c(ghost)).toBeLessThan(c(plain));
    // the overblown octave: the second harmonic in the accent's first 40 ms against its sustain, relative to the fundamental
    const h2 = (x: Float64Array, a: number, b: number): number => 20 * Math.log10(amplitudeAt(x, 2 * mtof(72), a, b) / amplitudeAt(x, mtof(72), a, b));
    const accNoChiff = one(FLAG.ACCENT, 1, { breath: 0, chiff: 0 });
    expect(h2(acc, Math.round(0.01 * SR), Math.round(0.07 * SR)) - h2(accNoChiff, Math.round(0.01 * SR), Math.round(0.07 * SR))).toBeGreaterThan(4);
    // a ghost has as much breath as a full note, under a quieter tone
    const noise = (x: Float64Array, y: Float64Array): number => rmsDb(Float64Array.from(x, (v, i) => v - y[i]), Math.round(0.3 * SR), Math.round(0.7 * SR));
    const ghostB = one(FLAG.GHOST, 0.36);
    const plainB = one(0, 0.8);
    expect(noise(ghostB, ghost) - sus(ghost)).toBeGreaterThan(noise(plainB, plain) - sus(plain) + 6);
    // {stac}: 0.1 s, then a release of at most 0.04 s: 60 dB down well before the written end
    const st = one(FLAG.STACCATO, 0.8);
    expect(rmsDb(st, Math.round(0.35 * SR), Math.round(0.4 * SR)) - rmsDb(st, Math.round(0.04 * SR), Math.round(0.09 * SR))).toBeLessThan(-60);
  });

  // A timing test, run on demand (BUDGET=1 npx vitest run <this file>): it holds on a quiet machine and says nothing on a busy one, and the whole
  // suite running beside it is what makes a machine busy (the lab's bench.ts is where CPU is measured).
  it.skipIf(!process.env.BUDGET)('costs at most 2.5 ms per second of audio for one flute (or stays in proportion to the synth on a slow machine)', () => {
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
    const flute = bench(() => new Flute(fluteCtx(), 'shakuhachi'), [74]);
    const pad = bench(() => new Synth(fluteCtx(), 'supersaw-pad'), [57, 60, 64, 67]); // 7.5-8.5 ms on the development machine
    expect(flute).toBeLessThan(Math.max(2.5, 0.3 * pad));
  }, 60000);
});
