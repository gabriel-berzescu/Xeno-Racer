/**
 * The plucked and hammered strings (s.pluck): the engine's rules (determinism, streaming, levels, clean ends), tuning, the articulations,
 * and the acoustic facts of the design, measured with the functions of sandbox/album/lab/pluck-lab.ts (run it to see every number).
 */
import { describe, expect, it } from 'vitest';
import { defineTrack } from '../src/audio/album/song';
import type { ChannelHandle, Song } from '../src/audio/album/song';
import { FLAG } from '../src/audio/album/instrument';
import { PLUCK_BODIES, PLUCK_PRESETS, Pluck, PluckBody } from '../src/audio/album/instruments/pluck';
import { Key } from '../src/audio/album/theory';
import { measure } from '../src/audio/album/measure';
import { mtof } from '../src/audio/album/dsp/core';
import { bandPower, hasNonFinite, peakAbs, powerSpectrum } from '../src/audio/analysis';
import {
  HARP_ARP,
  REGISTER,
  SITAR_LINE,
  SR,
  STILL,
  bendCheck,
  bodyPeaks,
  centroidOf,
  cpu,
  decayOf,
  note,
  play,
  slideCheck,
  sympTail,
  tuningOf,
  velocityCentroid,
} from '../sandbox/album/lab/pluck-lab';

const NAMES = Object.keys(PLUCK_PRESETS);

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

describe('the plucked strings follow the engine\'s rules', () => {
  const song = () =>
    defineTrack({ id: 't-pluck', title: 'pluck', genre: 'Test', bpm: 120, bars: 2, tail: 1 }, (s: Song) => {
      s.key('D', 'phrygian dominant');
      s.pluck('sitar').play(s.notes('D4 . F#4 G4~ A4 - G4 . F#4 Eb4~ D4 - - - . .'), 0, 2);
      s.pluck('harp').play(s.notes('D3 A3 D4 F#4 A4 D5 . . [D3,A3,F#4]{up} . . . . . . .'), 0, 2);
      s.pluck('santoor', { pan: 0.3 }).play(s.notes('D5 D5 D5 D5 C5 Bb4 A4 G4 A4! . . . [D4,A4]{pm} . A4? .'), 0, 2);
      s.pluck('oud').play(s.notes('D3 Eb3 F#3~ G3 A3 . G3 F#3 Eb3 D3 . . . . . .'), 0, 2);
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

  it('calibrates every preset to its level (the plucks -22 LUFS, the strummed steel-acoustic -20) within 1 LU', () => {
    // the patterns of sandbox/album/lab/levels.ts
    const ARP = 'A3 C4 E4 A4 E4 C4 A3 E3 A3 C4 E4 A4 E4 C4 A3 E3';
    const shift = (d: number) => ARP.replace(/([A-G])(\d)/g, (_m, l: string, o: string) => `${l}${Number(o) + d}`);
    const off: string[] = [];
    for (const name of NAMES) {
      const chords = name === 'steel-acoustic';
      const pat = chords
        ? '[E2,B2,E3,G3,B3,E4] - - - [E2,B2,E3,G3,B3,E4]{up} - - - [A2,E3,A3,C4,E4] - - - [A2,E3,A3,C4,E4]{up} - - -'
        : name === 'oud'
          ? shift(-1)
          : ['bouzouki', 'mandolin', 'banjo', 'santoor'].includes(name)
            ? shift(1)
            : ARP;
      const def = defineTrack({ id: 'lv', title: 'LV', genre: 'Test', bpm: 120, bars: 4, tail: 1 }, (s: Song) => {
        s.key('A', 'minor');
        s.pluck(name).play(s.notes(pat, { free: true }), 0, 4);
        s.master.raw = true;
      });
      const [L, R] = renderBlocks(def.build(SR).toRenderer(), 4096);
      const lufs = measure(L, R, SR).lufs;
      if (Math.abs(lufs - (chords ? -20 : -22)) > 1) off.push(`${name} ${lufs.toFixed(1)}`);
    }
    expect(off).toEqual([]);
  }, 60000);

  it('renders every preset finite and lets it end', () => {
    const bad: string[] = [];
    for (const name of NAMES) {
      const [lo, hi] = REGISTER[name];
      const a = Math.max(lo, 48);
      const b = Math.min(hi, 79);
      const r = play(
        { preset: name },
        [
          { t: 0.05, kind: 'on', note: a, vel: 1 },
          { t: 0.3, kind: 'on', note: b, vel: 0.6, flags: FLAG.ACCENT },
          { t: 0.55, kind: 'off', note: a },
          { t: 0.6, kind: 'off', note: b },
        ],
        12,
      );
      if (hasNonFinite(r.l) || hasNonFinite(r.r) || peakAbs(r.m) > 4 || peakAbs(r.m) < 1e-3 || r.inst.active()) bad.push(name);
    }
    expect(bad).toEqual([]);
  }, 60000);

  it('says what is wrong with a misspelt preset, option or choice', () => {
    const mk = (o: unknown) => () => defineTrack({ id: 't-typo', title: 't', genre: 'Test', bpm: 120, bars: 1 }, (s: Song) => void s.pluck(o as never)).build(SR);
    expect(mk('sitr')).toThrow(/Did you mean "sitar"/);
    expect(mk({ preset: 'koto', bdy: 'box' })).toThrow(/Did you mean "body"/);
    expect(mk({ preset: 'koto', body: 'gord' })).toThrow(/Did you mean "gourd"/);
    expect(mk({ preset: 'oud', course: 'dubble' })).toThrow(/Did you mean "double"/);
    expect(mk({ preset: 'harp', tuning: [] })).toThrow(/tuning/);
  });
});

describe('the plucked strings are in tune', () => {
  it('within 5 cents over each preset\'s register (vibrato off)', () => {
    const off: string[] = [];
    for (const name of NAMES) {
      const [lo, hi] = REGISTER[name];
      for (const m of [lo, Math.round((lo + hi) / 2), hi]) {
        const c = tuningOf({ preset: name, ...STILL }, m);
        if (!(Math.abs(c) < 5)) off.push(`${name} ${m}: ${c.toFixed(1)}`);
      }
    }
    expect(off).toEqual([]);
  }, 60000);

  it('also with the buzz at 1 and with a double course 10 cents wide', () => {
    for (const m of [48, 60, 72]) {
      expect(Math.abs(tuningOf({ preset: 'sitar', buzz: 1, ...STILL }, m))).toBeLessThan(5);
      expect(Math.abs(tuningOf({ preset: 'koto', buzz: 1, ...STILL }, m))).toBeLessThan(5);
      expect(Math.abs(tuningOf({ preset: 'oud', courseDetune: 10, ...STILL }, m))).toBeLessThan(5);
    }
  }, 30000);
});

describe('the articulations', () => {
  it('{pm} damps the note: short and dull', () => {
    const open = note({ preset: 'nylon', ...STILL }, 55, 1, 1);
    const pm = note({ preset: 'nylon', ...STILL }, 55, 1, 1, 0.8, FLAG.MUTE);
    expect(energyDb(open, 0.3, 0.8) - energyDb(pm, 0.3, 0.8)).toBeGreaterThan(20);
    expect(centroidOf(pm, 0.06, 0.2)).toBeLessThan(centroidOf(open, 0.06, 0.2));
  });

  it('{ring} (or the option ring) lets the note ring on after its end; without it the end damps the string', () => {
    const damped = note({ preset: 'koto', ...STILL }, 60, 0.3, 1.2);
    const rung = note({ preset: 'koto', ...STILL }, 60, 0.3, 1.2, 0.8, FLAG.RING);
    const harp = note({ preset: 'harp', ...STILL }, 60, 0.3, 1.2);
    expect(energyDb(rung, 0.6, 1.1) - energyDb(damped, 0.6, 1.1)).toBeGreaterThan(20);
    expect(energyDb(harp, 0.6, 1.1) - energyDb(note({ preset: 'harp', ring: false, ...STILL }, 60, 0.3, 1.2), 0.6, 1.1)).toBeGreaterThan(20);
  });

  it('? is a ghost: quieter; ! a hard pluck: louder and brighter', () => {
    const plain = note({ preset: 'bouzouki', ...STILL }, 62, 0.5, 0.6, 0.7);
    const ghost = note({ preset: 'bouzouki', ...STILL }, 62, 0.5, 0.6, 0.7, FLAG.GHOST);
    const hard = note({ preset: 'bouzouki', ...STILL }, 62, 0.5, 0.6, 0.7, FLAG.ACCENT);
    expect(energyDb(plain, 0.05, 0.3) - energyDb(ghost, 0.05, 0.3)).toBeGreaterThan(6);
    expect(energyDb(hard, 0.05, 0.3)).toBeGreaterThan(energyDb(plain, 0.05, 0.3));
    expect(centroidOf(hard, 0.05, 0.25)).toBeGreaterThan(centroidOf(plain, 0.05, 0.25));
  });

  it('a chord is strummed low to high, and high to low with {up}', () => {
    const chord = (flags: number) =>
      play({ preset: 'nylon', strum: 60, ...STILL }, [48, 55, 64].map((m) => ({ t: 0.05, kind: 'on' as const, note: m, vel: 0.8, flags })), 0.4).m;
    // in the first 50 ms only the first string of the strum sounds
    const first = (x: Float64Array, m: number) => {
      const p = powerSpectrum(x, Math.round(0.05 * SR), 4096);
      return bandPower(p, SR, mtof(m) * 0.97, mtof(m) * 1.03);
    };
    const down = chord(0);
    const up = chord(FLAG.UP);
    expect(first(down, 48)).toBeGreaterThan(10 * first(down, 64));
    expect(first(up, 64)).toBeGreaterThan(10 * first(up, 48));
  });

  it('in mono mode ~ glides along the string with no new pluck and arrives in tune', () => {
    for (const [name, from, to] of [['sitar', 60, 62], ['oud', 50, 53]] as [string, number, number][]) {
      const slid = slideCheck(name, from, to, FLAG.SLIDE);
      expect(slid.riseDb).toBeLessThan(4);
      expect(Math.abs(slid.cents)).toBeLessThan(5);
    }
    // the same notes plucked again do start anew
    expect(slideCheck('oud', 50, 53, 0).riseDb).toBeGreaterThan(10);
  });

  it('in poly mode ~ scoops up from a semitone below', () => {
    const x = note({ preset: 'koto', glide: 0.15, ...STILL }, 64, 1, 0.8, 0.8, FLAG.SLIDE);
    const early = 1200 * Math.log2(mtofOf(x, 64, 0.06) / mtof(64));
    const late = 1200 * Math.log2(mtofOf(x, 64, 0.4) / mtof(64));
    expect(early).toBeLessThan(-30);
    expect(Math.abs(late)).toBeLessThan(5);
  });

  it('bend moves the pitch by the cents asked', () => {
    for (const semis of [1, 2, -1]) expect(Math.abs(bendCheck('koto', 62, semis) - 100 * semis)).toBeLessThan(5);
  });
});

/** Pitch (Hz) near the note `m` in a window of 80 ms from t0 (zero-padded spectrum, strongest bin within two semitones below to one above). */
function mtofOf(x: Float64Array, m: number, t0: number): number {
  const seg = new Float64Array(65536);
  const a = Math.round(t0 * SR);
  for (let i = 0; i < Math.round(0.08 * SR); i++) seg[i] = x[a + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / Math.round(0.08 * SR)));
  const p = powerSpectrum(seg, 0, 65536);
  const df = SR / 65536;
  let best = 0;
  let bi = 0;
  for (let i = Math.floor((mtof(m - 2) * 0.99) / df); i <= Math.ceil((mtof(m + 1) * 1.01) / df); i++) {
    if (p[i] > best) {
      best = p[i];
      bi = i;
    }
  }
  return bi * df;
}

describe('the acoustic facts of the design', () => {
  it('every preset rings for its decay at C4 within 20 %, higher notes shorter; the harp at least 3 s, the banjo at most 1.2, pizzicato about 0.35', () => {
    const off: string[] = [];
    for (const name of NAMES) {
      const set = PLUCK_PRESETS[name].opts.decay as number;
      const d4 = decayOf({ preset: name }, 60);
      if (!(Math.abs(d4 - set) / set < 0.2)) off.push(`${name}: ${d4.toFixed(2)} s against ${set}`);
      const d3 = decayOf({ preset: name }, 48);
      const d5 = decayOf({ preset: name }, 72);
      if (!(d5 < d4 && d4 < d3)) off.push(`${name}: C3 ${d3.toFixed(2)} C4 ${d4.toFixed(2)} C5 ${d5.toFixed(2)}`);
    }
    expect(off).toEqual([]);
    expect(decayOf({ preset: 'harp' }, 60)).toBeGreaterThanOrEqual(3);
    expect(decayOf({ preset: 'banjo' }, 60)).toBeLessThanOrEqual(1.2);
    expect(Math.abs(decayOf({ preset: 'pizzicato' }, 60) - 0.35)).toBeLessThan(0.07);
  }, 60000);

  it('the buzz at 1 at least doubles the centroid of the sustained note and shortens it by less than a third', () => {
    for (const m of [50, 60, 70]) {
      const x0 = note({ preset: 'sitar', buzz: 0, sympathetic: 0, ...STILL }, m, 3, 3, 0.8, FLAG.RING);
      const x1 = note({ preset: 'sitar', buzz: 1, sympathetic: 0, ...STILL }, m, 3, 3, 0.8, FLAG.RING);
      expect(centroidOf(x1, 0.3, 1.5)).toBeGreaterThan(2 * centroidOf(x0, 0.3, 1.5));
      expect(decayOf({ preset: 'sitar', buzz: 1 }, m)).toBeGreaterThan((2 / 3) * decayOf({ preset: 'sitar', buzz: 0 }, m));
    }
  }, 30000);

  it('each body\'s resonances show in the spectral envelope within 10 % of the frequencies chosen', () => {
    const off: string[] = [];
    for (const b of Object.keys(PLUCK_BODIES) as PluckBody[]) {
      if (b === 'none') continue;
      for (const p of bodyPeaks(b)) if (Math.abs(p.got - p.want) / p.want > 0.1) off.push(`${b} ${p.want} -> ${p.got.toFixed(0)}`);
    }
    expect(off).toEqual([]);
  }, 60000);

  it('the sympathetic strings ring at their tuned notes after a staccato note has been damped', () => {
    const key = new Key('D', 'minor');
    for (const m of [57, 62]) {
      const s = sympTail('sitar', m, key);
      expect(s.on - s.off).toBeGreaterThan(40);
      expect(s.share).toBeGreaterThan(0.9);
      // the halo is heard: within 30 dB of the note
      expect(s.note - s.on).toBeLessThan(30);
    }
  });

  it('tunes the sympathetic strings to the song\'s scale over two octaves from C3, or to the option tuning', () => {
    const r = play({ preset: 'sitar' }, [], 0.01, { key: new Key('D', 'minor') });
    const t = r.inst.sympatheticTuning;
    expect(t.length).toBe(8);
    const dMinor = new Key('D', 'minor');
    for (const m of t) {
      expect(dMinor.has(m)).toBe(true);
      expect(m).toBeGreaterThanOrEqual(48);
      expect(m).toBeLessThanOrEqual(72);
    }
    expect(new Set(t.map((m) => m % 12)).size).toBe(7);
    expect(play({ preset: 'sitar', tuning: ['D3', 'A3', 'D4'] }, [], 0.01).inst.sympatheticTuning).toEqual([50, 57, 62]);
    // a key set after the channel was made is the one the strings follow (the song calls prepare before it renders)
    let ch!: ChannelHandle<Pluck>;
    defineTrack({ id: 't-symp', title: 't', genre: 'Test', bpm: 120, bars: 1 }, (s: Song) => {
      ch = s.pluck('sitar');
      s.key('F#', 'minor');
      s.master.raw = true;
      ch.play(s.notes('F#4:16'), 0, 1);
    })
      .build(SR)
      .toRenderer();
    const fsMinor = new Key('F#', 'minor');
    expect(ch.inst.sympatheticTuning.every((m) => fsMinor.has(m))).toBe(true);
  });

  it('velocity brightens every preset: the centroid at velocity 1 is at least 1.4 times that at 0.3', () => {
    const off: string[] = [];
    for (const name of NAMES) {
      const m = Math.round((REGISTER[name][0] + REGISTER[name][1]) / 2);
      const ratio = velocityCentroid(name, m, 1) / velocityCentroid(name, m, 0.3);
      if (!(ratio >= 1.4)) off.push(`${name} x${ratio.toFixed(2)}`);
    }
    expect(off).toEqual([]);
  }, 60000);

  // A timing test, run on demand (BUDGET=1 npx vitest run <this file>): it holds on a quiet machine and says nothing on a busy one, and the whole
  // suite running beside it is what makes a machine busy (the lab's bench.ts is where CPU is measured).
  it.skipIf(!process.env.BUDGET)('stays within its CPU budget: a harp arpeggio of eight ringing notes 8 ms per second of audio, the sitar with its strings 6', () => {
    expect(cpu('harp', HARP_ARP, 8)).toBeLessThan(8 * 1.6); // the budget, with room for a busy machine
    expect(cpu('sitar', SITAR_LINE, 8)).toBeLessThan(6 * 1.6);
  }, 60000);
});
