/**
 * The brass (s.brass): the engine's rules (determinism, any block size, presets that render and end, parameter extremes, typos), its
 * notation ({fall} and {doit}), its levels and tuning, and the acoustic facts of its design: brightness that follows loudness and the blat,
 * the mutes, falls and doits, a slur without a new attack, a section that beats like players and is safe in mono, octave layers, accents,
 * ghosts and staccato, the cost. The measurements come from sandbox/album/lab/brass-lab.ts.
 */
import { describe, expect, it } from 'vitest';
import { defineTrack } from '../src/audio/album/song';
import type { Song } from '../src/audio/album/song';
import { FLAG } from '../src/audio/album/instrument';
import { articulation } from '../src/audio/album/pattern';
import { measure } from '../src/audio/album/measure';
import { BRASS_PRESETS, BRASS_SPECS, Brass } from '../src/audio/album/instruments/brass';
import type { BrassOpts } from '../src/audio/album/instruments/brass';
import { Synth } from '../src/audio/album/instruments/synth';
import { hasNonFinite } from '../src/audio/analysis';
import {
  BRASS_PHRASE,
  REGISTER,
  SR,
  STILL,
  blatReport,
  brassCtx,
  brightReport,
  centroid,
  fallReport,
  held,
  mono,
  muteReport,
  octaveReport,
  play,
  sectionReport,
  slurReport,
} from '../sandbox/album/lab/brass-lab';
import { cents, maxStep, measurePitch, mtof, rmsDb } from '../sandbox/album/lab/voice-lab';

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

/** A short song that uses every part of the brass: a section with falls and doits, slurs, a muted soloist, a plunger, octave layers, a tuba. */
const busy = (): ReturnType<typeof defineTrack> =>
  defineTrack({ id: 't-brass', title: 'brass', genre: 'Test', bpm: 140, bars: 4, tail: 1 }, (s) => {
    s.key('A', 'minor');
    s.brass('horn-section', { name: 'horns', reverb: 0.2 }).play(s.notes(". . A4! . . . A4 . C5{fall} - . . [A4,C5,E5]{doit} - E5' ."), 0, 2);
    s.brass('muted-trumpet', { name: 'mute', delay: 0.2 }).play(s.notes('A4 - - - C5~ - - - E5 - D5~ - C5 - - -'), 0, 2);
    s.brass('trombone', { name: 'bone' }).play(s.notes('E3 - - - A3~ - - - G3? - A3 - - - . .'), 2, 2);
    const plunger = s.brass({ preset: 'plunger-trumpet', wahLfo: 0 }, { name: 'plunger' });
    plunger.play(s.notes('G4 - - - A4 - - - C5 - - - A4 - - -'), 2, 2);
    plunger.auto('wah', [[2, 0], [3, 1], [4, 0]]);
    s.brass('tuba', { name: 'tuba' }).play(s.notes("A1' . . . E2' . . . A1 . . . E2{stac} . . ."), 0, 4);
  });

describe('the brass: the engine\'s rules', () => {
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

  it('gives the same samples for any block the control rate divides (a stac note ends inside a block, a fall starts there, the tail ends exactly)', () => {
    const run = (block: number): Float64Array => {
      const ctx = brassCtx();
      // (the plunger's LFO is locked to the transport's beat, which the engine moves once a segment: it is exact through the engine, above)
      const v = new Brass(ctx, { preset: 'trumpet-section', mute: 'plunger', wahLfo: 0, wah: 0.3 });
      const evs = [...held(67, 0.4, FLAG.STACCATO | FLAG.FALL), ...held(72, 0.3, FLAG.DOIT).map((x) => ({ ...x, t: x.t + 0.5 }))];
      const { l } = play(v, ctx, evs, 1.3, block);
      return l;
    };
    const a = run(64);
    expect(run(32)).toEqual(a);
    expect(run(16)).toEqual(a);
  });

  it('constructs every preset, renders it finite, and ends: active() turns false after the release', () => {
    for (const name of Object.keys(BRASS_PRESETS)) {
      const ctx = brassCtx();
      const v = new Brass(ctx, name);
      const [lo, hi] = REGISTER[name];
      const { l, r } = play(v, ctx, [...held(lo + 5, 0.6), ...held(Math.min(hi, lo + 12), 0.6)], 3);
      expect(hasNonFinite(l) || hasNonFinite(r), name).toBe(false);
      expect(rmsDb(l, 0, Math.round(0.6 * SR)), name).toBeGreaterThan(-60);
      expect(v.active(), name).toBe(false);
      expect(rmsDb(l, l.length - 4800, l.length), name).toBeLessThan(-200);
    }
  });

  it('stays finite and bounded at every parameter\'s extremes, with every option that changes the structure', () => {
    for (const extra of [{}, { players: 6, octaves: [0, -12, 12], mute: 'plunger', mode: 'legato' }, { horn: 'tuba', mute: 'harmon' }, { horn: 'french', mute: 'cup' }] as object[]) {
      for (const [k, sp] of Object.entries(BRASS_SPECS)) {
        for (const val of [sp.min, sp.max]) {
          const ctx = brassCtx();
          const v = new Brass(ctx, { preset: 'trumpet-section', ...extra, [k]: val } as never);
          const { l, r } = play(v, ctx, [...held(36, 0.3, FLAG.ACCENT | FLAG.FALL), ...held(96, 0.3, FLAG.DOIT)], 0.9);
          expect(hasNonFinite(l) || hasNonFinite(r), `${k}=${val}`).toBe(false);
          let pk = 0;
          for (let i = 0; i < l.length; i++) pk = Math.max(pk, Math.abs(l[i]), Math.abs(r[i]));
          expect(pk, `${k}=${val}`).toBeLessThan(20); // level 24 dB over a calibrated preset is loud
        }
      }
    }
  });

  it('names typos in options, presets and words, with a suggestion', () => {
    const song = (f: (s: Song) => void) => () => defineTrack({ id: 't-typo', title: 't', genre: 'Test', bpm: 120, bars: 1 }, f).build(SR);
    expect(song((s) => void s.brass({ preset: 'trumpet', brigt: 1 } as never))).toThrow(/unknown option "brigt".*Did you mean "bright"/);
    expect(song((s) => void s.brass('horns-epik'))).toThrow(/unknown preset "horns-epik".*Did you mean "horns-epic"/);
    expect(song((s) => void s.brass({ horn: 'trombon' } as never))).toThrow(/horn.*Did you mean "trombone"/);
    expect(song((s) => void s.brass({ mute: 'harmonic' } as never))).toThrow(/mute.*Did you mean "harmon"/);
    expect(song((s) => void s.brass({ players: 7 }))).toThrow(/players/);
    expect(song((s) => void s.brass({ octaves: [0, -12.5] }))).toThrow(/octaves/);
    expect(song((s) => void s.brass({ bright: 3 }))).toThrow(/parameter "bright" is 3, outside its range 0 \.\. 2/);
  });

  it('stands a lone player in the centre, and reports its octave layers to the harmony check', () => {
    const ctx = brassCtx();
    const v = new Brass(ctx, 'trumpet');
    const { l, r } = play(v, ctx, held(69, 0.5), 0.6);
    expect(v.stereo).toBe(true);
    expect(maxStep(Float64Array.from(l, (x, i) => x - r[i]), 0, l.length)).toBe(0);
    expect(v.pitches).toEqual([0]);
    expect(new Brass(brassCtx(), 'horn-section').pitches).toEqual([-12, 0]);
    expect(new Brass(brassCtx(), 'trumpet').slides).toBe('tie');
    expect(new Brass(brassCtx(), 'trumpet-section').slides).toBe('none');
  });
});

describe('the brass: notation', () => {
  it('reads {fall} and {doit} as flags of their own, clear of the voice\'s vowels, and lists them', () => {
    expect(articulation('fall')).toBe(FLAG.FALL);
    expect(articulation('doit')).toBe(FLAG.DOIT);
    expect(FLAG.FALL & FLAG.VOWEL).toBe(0);
    expect(FLAG.DOIT & FLAG.VOWEL).toBe(0);
    expect(articulation('ah,fall')).toBe((3 << 10) | FLAG.FALL);
    let s!: Song;
    defineTrack({ id: 't-n', title: 'n', genre: 'Test', bpm: 120, bars: 1 }, (x) => {
      s = x;
      x.brass('horn-section', { name: 'horns' }).play(x.notes('A4{fall} . C5! . E5{doit} . . . . . . . . . . .'), 0, 1);
    }).build(SR);
    const p = s.notes('A4{fall} C5{doit}', { free: true });
    expect(p.events.map((e) => e.f & (FLAG.FALL | FLAG.DOIT))).toEqual([FLAG.FALL, FLAG.DOIT]);
    expect(p.show()).toMatch(/A4 .* fall/);
    expect(s.describe()).toMatch(/horns\(3: 1 accent, 1 fall, 1 doit\)/);
  });
});

describe('the brass: levels and tuning', () => {
  it('measures its role\'s loudness, alone at gain 0, within 1 LU (-20 LUFS, the lead and chord convention)', () => {
    const off: string[] = [];
    for (const name of Object.keys(BRASS_PRESETS)) {
      const [phrase, target] = BRASS_PHRASE[name];
      const def = defineTrack({ id: 'lv', title: 'LV', genre: 'Test', bpm: 120, bars: 4, tail: 1 }, (s) => {
        s.key('A', 'minor');
        s.brass(name).play(s.notes(phrase, { free: true }), 0, 4);
        s.master.raw = true;
      });
      const [l, r] = renderTrack(def, 4096);
      const lufs = measure(l, r, SR).lufs;
      if (Math.abs(lufs - target) > 1) off.push(`${name} ${lufs.toFixed(1)} (target ${target})`);
    }
    expect(off).toEqual([]);
  }, 60000);

  it('plays every preset in tune, within 5 cents, over its register (human 0, no vibrato, scoop or detune)', () => {
    const off: string[] = [];
    for (const [name, [lo, hi]] of Object.entries(REGISTER)) {
      for (const note of [lo, Math.round((lo + hi) / 2), hi]) {
        const ctx = brassCtx();
        const v = new Brass(ctx, { preset: name, ...STILL, wahLfo: 0 });
        const { l, r } = play(v, ctx, held(note, 1.2), 1.25);
        const c = cents(measurePitch(mono(l, r), mtof(note), Math.round(0.4 * SR), Math.round(0.6 * SR)), mtof(note));
        if (!(Math.abs(c) <= 5)) off.push(`${name} ${note}: ${c.toFixed(2)} cents`);
      }
    }
    expect(off).toEqual([]);
  });

  it('centres a detuned section on the note within 5 cents', () => {
    const ctx = brassCtx();
    const v = new Brass(ctx, { preset: 'trumpet-section', human: 0, vibDepth: 0, scoop: 0 });
    const { l, r } = play(v, ctx, held(67, 2.2), 2.25);
    // the fundamental, its three lines split by the detune: their power-weighted centre (a direct DFT on a grid of +-40 cents, 1.37 s)
    const x = mono(l, r);
    const n = 65536;
    const a = Math.round(0.6 * SR);
    let num = 0;
    let den = 0;
    for (let c = -40; c <= 40; c += 0.5) {
      const w = (2 * Math.PI * mtof(67) * Math.pow(2, c / 1200)) / SR;
      let re = 0;
      let im = 0;
      for (let i = 0; i < n; i += 2) {
        const hw = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n);
        re += x[a + i] * hw * Math.cos(w * i);
        im -= x[a + i] * hw * Math.sin(w * i);
      }
      num += (re * re + im * im) * c;
      den += re * re + im * im;
    }
    expect(Math.abs(num / den)).toBeLessThan(5);
  });
});

describe('the brass: the acoustic facts of the design', () => {
  it('is brighter when it is louder: the centroid of a held note at velocity 1 at least 1.5 times that at 0.3', () => {
    for (const [p, n] of [['trumpet', 67], ['trombone', 48]] as [string, number][]) expect(brightReport(p, n).ratio, p).toBeGreaterThan(1.5);
  });

  it('blats: the centroid peaks in a note\'s first 80 ms, well over where it settles', () => {
    for (const [p, n, opts] of [['trumpet', 67, STILL], ['trombone', 48, STILL], ['trumpet-section', 67, { human: 0, vibDepth: 0, scoop: 0 }]] as [string, number, BrassOpts][]) {
      const b = blatReport(p, n, 0, opts);
      expect(b.peakT, p).toBeLessThan(0.08);
      expect(b.peakC / b.settled, p).toBeGreaterThan(1.3);
    }
  });

  it('mutes: harmon gathers half its energy between 1.2 and 3 kHz, cup is 6 dB down above 3 kHz, the plunger moves an octave', () => {
    const m = muteReport();
    expect(m.harmonShare).toBeGreaterThan(0.5);
    expect(m.cupHighDb).toBeLessThan(-6);
    expect(m.plungerOct).toBeGreaterThan(1);
  });

  it('moves the plunger without a zipper: wah automated from closed to open keeps the sample steps of the notes it passes', () => {
    const run = (auto?: (t: number, v: Brass) => void, wah = 0): Float64Array => {
      const ctx = brassCtx();
      const v = new Brass(ctx, { preset: 'plunger-trumpet', ...STILL, breath: 0, wahLfo: 0, wah });
      return play(v, ctx, held(67, 1.4), 1.5, 64, auto).l;
    };
    const a = Math.round(0.3 * SR);
    const b = Math.round(1.3 * SR);
    const steady = Math.max(...[0, 0.25, 0.5, 0.75, 1].map((w) => maxStep(run(undefined, w), a, b)));
    const step = run((t, v) => v.setParam('wah', t < 0.7 ? 0 : 1));
    expect(maxStep(step, a, b)).toBeLessThan(1.25 * steady);
  });

  it('falls with {fall}: over the last 0.2 s of the note the pitch drops at least 5 semitones while the level falls; {doit} rises', () => {
    const f = fallReport(-1);
    expect(f.drop).toBeLessThan(-5);
    expect(f.fadeDb).toBeLessThan(-6);
    expect(f.endS).toBeLessThan(0.27); // silent once fallTime (0.25 s) is over
    const d = fallReport(1);
    expect(d.drop).toBeGreaterThan(5);
    expect(d.fadeDb).toBeLessThan(-6);
  });

  it('slurs in legato mode without a new attack: no blat, no dip, the pitch on its way', () => {
    const s = slurReport();
    expect(s.slurPeak).toBeLessThan(1.1);
    expect(s.tonguedPeak).toBeGreaterThan(1.3);
    expect(s.dipDb).toBeLessThan(3);
    expect(s.glideMs).toBeGreaterThanOrEqual(30);
    expect(s.glideMs).toBeLessThanOrEqual(120);
    // the trombone's slide is long (glide 0.18 s), and also without a new attack
    const t = slurReport('trombone', 52, 57);
    expect(t.slurPeak).toBeLessThan(1.1);
    expect(t.dipDb).toBeLessThan(3);
    expect(t.glideMs).toBeGreaterThan(120);
  });

  it('beats like players, not like a chorus: a typical swing of 1 to 6 dB on a held unison (the median over 12 seeds), safe in mono', () => {
    for (const [p, n] of [['trumpet-section', 67], ['trombone-section', 48], ['horn-section', 67]] as [string, number][]) {
      const w = sectionReport(p, n);
      expect(w.swing, p).toBeGreaterThan(1);
      expect(w.swing, p).toBeLessThan(6);
      expect(w.monoLossDb, p).toBeLessThan(3);
      expect(w.sideToMidDb, p).toBeGreaterThan(-15); // it is wide
    }
  }, 60000);

  it('layers octaves at the levels documented: with [0, -12] each layer 3 to 4.5 dB under itself alone, and pitches reports both', () => {
    const o = octaveReport();
    expect(o.pitches).toEqual([-12, 0]);
    expect(o.lowDb).toBeGreaterThan(-5);
    expect(o.lowDb).toBeLessThan(-1.5);
    expect(Math.abs(o.totalDb)).toBeLessThan(1.5);
  });

  it('accents louder and much brighter, ghosts quieter and darker', () => {
    const one = (flags: number, vel: number): { all: number; c: number } => {
      const ctx = brassCtx();
      const v = new Brass(ctx, { preset: 'trumpet', ...STILL, breath: 0 });
      const { l } = play(v, ctx, held(67, 0.8, flags, vel), 0.9);
      return { all: rmsDb(l, Math.round(0.2 * SR), Math.round(0.7 * SR)), c: centroid(l, Math.round(0.2 * SR), Math.round(0.7 * SR)) };
    };
    const plain = one(0, 0.8);
    const acc = one(FLAG.ACCENT, 0.8);
    const ghost = one(FLAG.GHOST, 0.8);
    expect(acc.all).toBeGreaterThan(plain.all + 2);
    expect(acc.c).toBeGreaterThan(1.2 * plain.c);
    expect(ghost.all).toBeLessThan(plain.all - 4);
    expect(ghost.c).toBeLessThan(0.85 * plain.c);
  });

  it('cuts a {stac} note short: at most 0.1 s before its release, whatever its written length', () => {
    const ctx = brassCtx();
    const v = new Brass(ctx, { preset: 'trumpet-section', ...STILL });
    const { l } = play(v, ctx, held(67, 0.5, FLAG.STACCATO), 0.6);
    // 0.1 s, then a release of at most 0.05 s: silent (60 dB down) well before the written end
    expect(rmsDb(l, Math.round(0.3 * SR), Math.round(0.35 * SR)) - rmsDb(l, Math.round(0.03 * SR), Math.round(0.08 * SR))).toBeLessThan(-60);
  });

  // A timing test, run on demand (BUDGET=1 npx vitest run <this file>): it holds on a quiet machine and says nothing on a busy one, and the whole
  // suite running beside it is what makes a machine busy (the lab's bench.ts is where CPU is measured).
  it.skipIf(!process.env.BUDGET)('costs at most 6 ms per second of audio for a trumpet-section chord and 2 for muted-trumpet (or stays in proportion to the synth on a slow machine)', () => {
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
    const section = bench(() => new Brass(brassCtx(), 'trumpet-section'), [67, 71, 74]);
    const muted = bench(() => new Brass(brassCtx(), 'muted-trumpet'), [69]);
    const pad = bench(() => new Synth(brassCtx(), 'supersaw-pad'), [57, 60, 64, 67]); // 7.5-8.5 ms on the development machine
    expect(section).toBeLessThan(Math.max(6, 0.8 * pad));
    expect(muted).toBeLessThan(Math.max(2, 0.27 * pad));
  }, 60000);
});
