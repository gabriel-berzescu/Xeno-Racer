/**
 * The piano (s.piano): the engine's rules (determinism, streaming, levels, clean ends), tuning, the articulations, the pedal, and the
 * acoustic facts of the design, measured with the functions of sandbox/album/lab/piano-lab.ts (run it to see every number).
 */
import { describe, expect, it } from 'vitest';
import { defineTrack } from '../src/audio/album/song';
import type { Song } from '../src/audio/album/song';
import { FLAG } from '../src/audio/album/instrument';
import { PIANO_PRESETS } from '../src/audio/album/instruments/piano';
import { measure } from '../src/audio/album/measure';
import { hasNonFinite, peakAbs } from '../src/audio/analysis';
import {
  CHORD4,
  SR,
  TEN_PEDAL,
  TUNED,
  clickAt,
  cpu,
  damperDrop,
  note,
  notchOf,
  pedalTail,
  play,
  strikeCentroid,
  stretchOf,
  timeTo,
  tuningOf,
  twoDecays,
} from '../sandbox/album/lab/piano-lab';

const NAMES = Object.keys(PIANO_PRESETS);

function renderBlocks(r: { frames: number; render(l: Float32Array, r: Float32Array, n: number): number }, block: number): [Float32Array, Float32Array] {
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

/** Energy (dB) of x between two times. */
function energyDb(x: Float64Array, t0: number, t1: number): number {
  let e = 0;
  for (let i = Math.round(t0 * SR); i < Math.min(x.length, Math.round(t1 * SR)); i++) e += x[i] * x[i];
  return 10 * Math.log10(e + 1e-30);
}

describe('the piano follows the engine\'s rules', () => {
  const song = () =>
    defineTrack({ id: 't-piano', title: 'piano', genre: 'Test', bpm: 120, bars: 2, tail: 1 }, (s: Song) => {
      const g = s.piano('grand');
      g.play(s.notes('[A2,E3,A3,C4] E5 D5 C5 [F2,C3,F3,A3] A4 A4 A4! A4? . [C3,G3,C4,E4]{stac} . [G2,D3,G3,B3]{ring} . . .'), 0, 2);
      g.auto('pedal', [[0, 1, 'step'], [0.45, 0, 'step'], [0.5, 1, 'step'], [0.95, 0, 'step'], [1.5, 1, 'step']]);
      s.piano('honky-tonk', { pan: 0.3 }).play(s.notes('A2 [C4,E4] E2 [C4,E4] A2 [C4,E4] E2 [B3,D4] C5 C5 C5 C5 A4 . . .'), 0, 2);
      s.piano('electric-grand').play(s.notes('[A3,C4,E4]:4 [G3,B3,D4]:4 [F3,A3,C4]:8'), 0, 2);
      s.master.raw = true;
    });

  it('renders the same samples every time and whatever the block size', () => {
    const [a, b] = renderBlocks(song().build(SR).toRenderer(), 4096);
    const [c, d] = renderBlocks(song().build(SR).toRenderer(), 333);
    expect(hasNonFinite(a)).toBe(false);
    expect(peakAbs(a)).toBeGreaterThan(1e-3);
    expect(Array.from(c)).toEqual(Array.from(a));
    expect(Array.from(d)).toEqual(Array.from(b));
  });

  it('calibrates every preset to the chord convention, -20 LUFS, within 1 LU', () => {
    // the pattern of sandbox/album/lab/levels.ts
    const CHORDS = '[A2,E3,A3,C4] - - - - - - - [F2,C3,F3,A3] - - - - - - - [C3,G3,C4,E4] - - - - - - - [G2,D3,G3,B3] - - - - - - -';
    const off: string[] = [];
    for (const name of NAMES) {
      const def = defineTrack({ id: 'lv', title: 'LV', genre: 'Test', bpm: 120, bars: 4, tail: 1 }, (s: Song) => {
        s.key('A', 'minor');
        s.piano(name).play(s.notes(CHORDS, { free: true }), 0, 4);
        s.master.raw = true;
      });
      const [L, R] = renderBlocks(def.build(SR).toRenderer(), 4096);
      const lufs = measure(L, R, SR).lufs;
      if (Math.abs(lufs + 20) > 1) off.push(`${name} ${lufs.toFixed(1)}`);
    }
    expect(off).toEqual([]);
  }, 60000);

  it('renders every preset finite and lets it end, the pedal down and up again', () => {
    const bad: string[] = [];
    for (const name of NAMES) {
      const r = play(
        { preset: name },
        [
          { t: 0, kind: 'param', name: 'pedal', value: 1 },
          { t: 0.05, kind: 'on', note: 33, vel: 1, dur: 0.2 },
          { t: 0.05, kind: 'on', note: 64, vel: 0.6, dur: 0.2 },
          { t: 0.1, kind: 'on', note: 100, vel: 0.9, flags: FLAG.ACCENT, dur: 0.2 },
          { t: 0.25, kind: 'off', note: 33 },
          { t: 0.25, kind: 'off', note: 64 },
          { t: 0.3, kind: 'off', note: 100 },
          { t: 1.5, kind: 'param', name: 'pedal', value: 0 },
        ],
        8,
      );
      if (hasNonFinite(r.l) || hasNonFinite(r.r) || peakAbs(r.m) > 4 || peakAbs(r.m) < 1e-3 || r.inst.active()) bad.push(name);
    }
    expect(bad).toEqual([]);
  }, 60000);

  it('says what is wrong with a misspelt preset, option or choice', () => {
    const mk = (o: unknown) => () => defineTrack({ id: 't-typo', title: 't', genre: 'Test', bpm: 120, bars: 1 }, (s: Song) => void s.piano(o as never)).build(SR);
    expect(mk('grnd')).toThrow(/Did you mean "grand"/);
    expect(mk({ preset: 'grand', pedl: 1 })).toThrow(/Did you mean "pedal"/);
    expect(mk({ preset: 'grand', board: 'uprigt' })).toThrow(/Did you mean "upright"/);
    expect(mk({ preset: 'grand', strings: 4 })).toThrow(/strings/);
    expect(mk({ preset: 'grand', pedal: 2 })).toThrow(/outside its range/);
  });
});

describe('the piano is in tune', () => {
  it('every preset within 5 cents from A1 to C7 (the honky-tonk\'s strings either side of the note)', () => {
    const off: string[] = [];
    for (const name of NAMES) {
      for (const m of [TUNED[0], 45, 57, 69, 81, TUNED[1]]) {
        const c = tuningOf({ preset: name }, m);
        if (!(Math.abs(c) < 5)) off.push(`${name} ${m}: ${c.toFixed(1)}`);
      }
    }
    expect(off).toEqual([]);
  }, 120000);

  it('the partials run sharp as the stiffness says: the 8th within 10 % of a stiff string\'s at A1, A3 and A5; harmonic at stiffness 0', () => {
    for (const m of [33, 57, 81]) {
      const s = stretchOf({ preset: 'grand' }, m);
      expect(Math.abs(s.got - s.want)).toBeLessThan(0.1 * s.want + 0.5);
      expect(Math.abs(stretchOf({ preset: 'grand', stiffness: 0 }, m).got)).toBeLessThan(3);
    }
    // the stretch grows up the keyboard: a few cents at A1, about a semitone at A5
    expect(stretchOf({ preset: 'grand' }, 33).got).toBeLessThan(10);
    expect(stretchOf({ preset: 'grand' }, 81).got).toBeGreaterThan(80);
  }, 60000);
});

describe('the articulations and the pedal', () => {
  it('a note that ends is damped; {ring} and the pedal let it ring on', () => {
    const damped = note({ preset: 'grand' }, 60, 0.3, 1.2);
    const rung = note({ preset: 'grand' }, 60, 0.3, 1.2, 0.8, FLAG.RING);
    const pedal = note({ preset: 'grand', pedal: 1 }, 60, 0.3, 1.2);
    expect(energyDb(rung, 0.6, 1.1) - energyDb(damped, 0.6, 1.1)).toBeGreaterThan(30);
    expect(energyDb(pedal, 0.6, 1.1) - energyDb(damped, 0.6, 1.1)).toBeGreaterThan(30);
  });

  it('{stac} is short: the key comes up after 0.12 s whatever the length written', () => {
    const held = note({ preset: 'grand' }, 60, 1, 1.2);
    const stac = note({ preset: 'grand' }, 60, 1, 1.2, 0.8, FLAG.STACCATO);
    expect(energyDb(held, 0.4, 0.9) - energyDb(stac, 0.4, 0.9)).toBeGreaterThan(30);
    expect(Math.abs(energyDb(held, 0.05, 0.15) - energyDb(stac, 0.05, 0.15))).toBeLessThan(0.5);
  });

  it('? is a ghost: quieter and darker; ! a hard strike: louder and brighter', () => {
    const plain = note({ preset: 'grand' }, 62, 0.5, 0.6, 0.7);
    const ghost = note({ preset: 'grand' }, 62, 0.5, 0.6, 0.7 * 0.45, FLAG.GHOST);
    const hard = note({ preset: 'grand' }, 62, 0.5, 0.6, 1, FLAG.ACCENT);
    expect(energyDb(plain, 0.05, 0.3) - energyDb(ghost, 0.05, 0.3)).toBeGreaterThan(6);
    expect(energyDb(hard, 0.05, 0.3)).toBeGreaterThan(energyDb(plain, 0.05, 0.3) + 2);
    expect(strikeCentroid({ preset: 'grand' }, 62, 1)).toBeGreaterThan(strikeCentroid({ preset: 'grand' }, 62, 0.7));
  });

  it('the top octave has no dampers; below it a damper takes a note 40 dB down within 0.25 s, every preset', () => {
    const off: string[] = [];
    for (const name of NAMES) {
      for (const m of [24, 36, 48, 60, 72, 84, 95]) {
        const d = damperDrop({ preset: name }, m);
        if (!(d > 40)) off.push(`${name} ${m}: ${d.toFixed(1)} dB`);
      }
      if (!(damperDrop({ preset: name }, 96) < 40)) off.push(`${name} C7 is damped`);
    }
    expect(off).toEqual([]);
  }, 60000);

  it('the pedal: a staccato chord leaves a tail of its notes and their octaves for more than two seconds, and the other strings answer', () => {
    const t = pedalTail({ preset: 'grand' });
    expect(t.share).toBeGreaterThan(0.85);
    expect(t.level).toBeGreaterThan(-45);
    // resonance 1 against 0: the undamped strings add to the tail at the octaves
    expect(t.octaveGain).toBeGreaterThan(1.5);
  }, 30000);

  it('the pedal lifted lets the dampers fall on the keys that are up', () => {
    const evs = [
      { t: 0, kind: 'param' as const, name: 'pedal', value: 1 },
      { t: 0.05, kind: 'on' as const, note: 60, vel: 0.8, dur: 0.1 },
      { t: 0.15, kind: 'off' as const, note: 60 },
      { t: 0.6, kind: 'param' as const, name: 'pedal', value: 0 },
    ];
    const x = play('grand', evs, 1.2).m;
    expect(energyDb(x, 0.4, 0.6) - energyDb(x, 0.9, 1.1)).toBeGreaterThan(40);
  });
});

describe('the acoustic facts of the design', () => {
  it('two decays at C4: faster in the first half second than afterwards; three strings beat slowly, one string does not', () => {
    const d = twoDecays({ preset: 'grand' }, 60);
    expect(d.early).toBeLessThan(1.8 * d.late);
    expect(d.beat).toBeGreaterThan(3);
    const one = twoDecays({ preset: 'grand', strings: 1 }, 60);
    expect(one.early).toBeGreaterThan(1.5 * one.late);
    expect(one.beat).toBeLessThan(2);
  }, 30000);

  it('rings with the pedal down: C2 at least 8 s to -60 dB, C4 4 to 8 s, C6 1 to 3 s', () => {
    expect(timeTo({ preset: 'grand' }, 36, 25)).toBeGreaterThanOrEqual(8);
    const c4 = timeTo({ preset: 'grand' }, 60, 14);
    expect(c4).toBeGreaterThanOrEqual(4);
    expect(c4).toBeLessThanOrEqual(8);
    const c6 = timeTo({ preset: 'grand' }, 84, 6);
    expect(c6).toBeGreaterThanOrEqual(1);
    expect(c6).toBeLessThanOrEqual(3);
  }, 60000);

  it('velocity brightens every preset: the centroid of the first 100 ms at velocity 1 at least 1.6 times that at 0.3 (C2, C4); hardness too', () => {
    const off: string[] = [];
    for (const name of NAMES) {
      for (const m of [36, 60]) {
        const r = strikeCentroid({ preset: name }, m, 1) / strikeCentroid({ preset: name }, m, 0.3);
        if (!(r >= 1.6)) off.push(`${name} ${m}: x${r.toFixed(2)}`);
      }
    }
    expect(off).toEqual([]);
    const h = [0, 0.5, 1].map((hardness) => strikeCentroid({ preset: 'grand', hardness }, 60, 0.8));
    expect(h[1]).toBeGreaterThan(1.3 * h[0]);
    expect(h[2]).toBeGreaterThan(1.3 * h[1]);
  }, 60000);

  it('the strike at an eighth leaves out the partials near the eighth: 10 dB or more under their neighbours, every preset, C2 to C5', () => {
    const off: string[] = [];
    for (const name of NAMES) for (const m of [36, 48, 60, 72]) if (!(notchOf({ preset: name }, m) < -10)) off.push(`${name} ${m}`);
    expect(off).toEqual([]);
  }, 60000);

  it('no clicks: a damper falling, a key struck again while it sounds (pedal up and down), a voice taken for a new key', () => {
    const off: string[] = [];
    for (const name of NAMES) {
      for (const w of ['damper', 'repeat', 'repeat-pedal', 'steal'] as const) {
        const c = clickAt({ preset: name }, w);
        if (!(c < 1.4)) off.push(`${name} ${w}: ${c.toFixed(2)}`);
      }
    }
    expect(off).toEqual([]);
  }, 60000);

  // A timing test, run on demand (BUDGET=1 npx vitest run <this file>): it holds on a quiet machine and says nothing on a busy one, and the whole
  // suite running beside it is what makes a machine busy (the lab's bench.ts is where CPU is measured).
  it.skipIf(!process.env.BUDGET)('stays within its CPU budget: a four-note chord held 8 ms per second of audio, ten notes with the pedal down 16', () => {
    expect(cpu('grand', CHORD4, 8)).toBeLessThan(8 * 1.6); // the budget, with room for a busy machine
    expect(cpu('grand', TEN_PEDAL, 8)).toBeLessThan(16 * 1.6);
  }, 60000);
});
