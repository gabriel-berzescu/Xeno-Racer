/**
 * The world percussion (s.worldKit): the engine's rules (determinism, streaming, levels, clean ends, parameter extremes), the recipes of
 * every part, the tuned parts, the tabla's bent ge, the crowd, the tam-tam, velocity and mutes, measured with the functions of
 * sandbox/album/lab/worldkit-lab.ts (run it to see every number).
 */
import { describe, expect, it } from 'vitest';
import { defineTrack } from '../src/audio/album/song';
import type { Song } from '../src/audio/album/song';
import { FLAG, Transport } from '../src/audio/album/instrument';
import { WORLD_KITS, WORLD_PART_SPECS, WORLD_PRESETS, WORLD_SPECS, WorldKit } from '../src/audio/album/instruments/world-kit';
import { Key } from '../src/audio/album/theory';
import { measure } from '../src/audio/album/measure';
import { hasNonFinite, peakAbs } from '../src/audio/analysis';
import { SR, TYPICAL, cpu, geRise, muteCheck, onsets, partReport, play, tamtam, tuningOf, velocityCheck } from '../sandbox/album/lab/worldkit-lab';

const KITS = Object.keys(WORLD_PRESETS);
const ALL: [string, string][] = KITS.flatMap((k) => Object.keys(WORLD_KITS[k].parts).map((p) => [k, p] as [string, string]));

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

const lanesOf = (kit: string): Record<string, string> => Object.fromEntries(Object.entries(TYPICAL[kit]).filter(([, l]) => l !== ''));

describe('the world percussion follows the engine\'s rules', () => {
  const song = () =>
    defineTrack({ id: 't-world', title: 'world', genre: 'Test', bpm: 120, bars: 2, tail: 2 }, (s: Song) => {
      s.key('D', 'minor');
      s.worldKit({ preset: 'taiko', players: 3 }).play(s.drums({ odaiko: 'X...f...x...m...', chu: '..x.r.x...g.x.x.', shime: 'xxxxxxxxxxxxxxxx', ka: '...x...x...x...x', clack: '..............xx' }), 0, 2);
      s.worldKit('tabla').play(s.drums({ ge: 'x.r.......x.....', ka: '....x...........', na: 'x...x...x.....x.', tin: '......x.....x...', tun: '..x.............', te: '.x.x...x.x.x...x' }), 0, 2);
      s.worldKit({ preset: 'crowd', people: 16 }).play(s.drums({ stomp: 'x.x.....x.x.....', clap: '....x.......m...', snap: '..x...x...x...x.' }), 0, 2);
      s.worldKit('orchestral').play(s.drums({ timpLo: '123456789999r...', timpHi: '..............X.', tamtam: 'x...............', piatti: '........m.......', snare: 'x.x.r.x.x.x.x.xx', granCassa: 'x...............' }), 0, 2);
      s.worldKit({ preset: 'metal', 'pipe.tune': -2 }).play(s.drums({ chain: 'x...............', sheet: '....x...........', anvil: 'x.....x.....x...' }), 0, 2);
      s.master.raw = true;
    });

  it('renders the same samples every time and whatever the block size', () => {
    const [a, b] = renderBlocks(song().build(SR).toRenderer(), 4096);
    const [c, d] = renderBlocks(song().build(SR).toRenderer(), 333);
    expect(hasNonFinite(a)).toBe(false);
    expect(peakAbs(a)).toBeGreaterThan(1e-3);
    expect(Array.from(c)).toEqual(Array.from(a));
    expect(Array.from(d)).toEqual(Array.from(b));
  }, 60000);

  it('renders the same samples when the instrument is driven in blocks of any length', () => {
    const hits = [
      { t: 0, part: 'odaiko', vel: 1 },
      { t: 0.11, part: 'chu', vel: 0.7, flags: FLAG.FLAM },
      { t: 0.2, part: 'odaiko', vel: 0.5, flags: FLAG.MUTE },
      { t: 0.31, part: 'shime', vel: 0.9, flags: FLAG.RIM },
    ];
    const a = play({ preset: 'taiko', players: 4 }, hits, 1.2, { block: 64 });
    const b = play({ preset: 'taiko', players: 4 }, hits, 1.2, { block: 7 });
    expect(Array.from(b.l)).toEqual(Array.from(a.l));
    expect(Array.from(b.r)).toEqual(Array.from(a.r));
  });

  it('calibrates every kit\'s typical bar to the kit convention (-16 LUFS) within 1 LU', () => {
    const off: string[] = [];
    for (const kit of KITS) {
      const def = defineTrack({ id: 'lv', title: 'LV', genre: 'Test', bpm: 120, bars: 4, tail: 1 }, (s: Song) => {
        s.key('A', 'minor');
        s.worldKit(kit).play(s.drums(lanesOf(kit), { free: true }), 0, 4);
        s.master.raw = true;
      });
      const [L, R] = renderBlocks(def.build(SR).toRenderer(), 4096);
      const lufs = measure(L, R, SR).lufs;
      if (Math.abs(lufs + 16) > 1) off.push(`${kit} ${lufs.toFixed(1)}`);
    }
    expect(off).toEqual([]);
  }, 60000);

  it('renders every part of every kit finite, and goes quiet and inactive when it has rung out', () => {
    const bad: string[] = [];
    for (const kit of KITS) {
      const parts = Object.keys(WORLD_KITS[kit].parts);
      const p = play(kit, parts.map((part, i) => ({ t: i * 0.05, part, vel: 1, flags: FLAG.ACCENT })), 18);
      if (hasNonFinite(p.l) || hasNonFinite(p.r) || peakAbs(p.l) > 8 || peakAbs(p.l) < 1e-3) bad.push(`${kit}: peak ${peakAbs(p.l)}`);
      if (p.inst.active()) bad.push(`${kit}: still active after 18 s`);
      if (peakAbs(p.l, p.l.length - 4800) > 1e-4) bad.push(`${kit}: still sounding at the end`);
    }
    expect(bad).toEqual([]);
  }, 60000);

  it('stays finite and bounded with every parameter of every kit at its extremes', () => {
    const bad: string[] = [];
    for (const kit of KITS) {
      const parts = Object.keys(WORLD_KITS[kit].parts);
      const names = [...Object.keys(WORLD_SPECS), ...parts.flatMap((p) => Object.keys(WORLD_PART_SPECS).map((k) => `${p}.${k}`))];
      for (const end of ['min', 'max'] as const) {
        const opts: Record<string, unknown> = { preset: kit };
        for (const n of names) {
          const sp = n.includes('.') ? WORLD_PART_SPECS[n.split('.')[1] as keyof typeof WORLD_PART_SPECS] : WORLD_SPECS[n as keyof typeof WORLD_SPECS];
          // the gains at their maximum, the rest at the extreme: the loudest and most extreme the kit can be
          opts[n] = n.endsWith('.gain') || n === 'level' ? sp.max : sp[end];
        }
        const p = play(opts, parts.flatMap((part, i) => [{ t: i * 0.03, part, vel: 1 }, { t: 0.5 + i * 0.03, part, vel: 0.2, flags: FLAG.MUTE | FLAG.FLAM }]), 2);
        if (hasNonFinite(p.l) || hasNonFinite(p.r) || peakAbs(p.l) > 200) bad.push(`${kit} ${end}: peak ${peakAbs(p.l).toFixed(1)}`);
      }
    }
    expect(bad).toEqual([]);
  }, 60000);

  it('builds the long ringing buffers only for the parts a track uses', () => {
    let kit!: WorldKit;
    const def = defineTrack({ id: 'prep', title: 'prep', genre: 'Test', bpm: 120, bars: 1, tail: 0.1 }, (s: Song) => {
      kit = s.worldKit('orchestral').play(s.drums({ timpLo: 'x...', tamtam: '..x.' }), 0, 1).inst;
    });
    def.build(SR).toRenderer();
    expect(kit.buffered).toEqual(['tamtam']);
  });

  it('checks its options: typos, an option of another kit, notes out of range, the ensemble sizes, unknown parts', () => {
    const ctx = { sr: SR, bpm: 120, barBeats: 4, transport: new Transport(), seed: 1 };
    expect(() => new WorldKit(ctx, 'tabal')).toThrow(/unknown preset "tabal". Did you mean "tabla"/);
    expect(() => new WorldKit(ctx, { preset: 'taiko', 'odaiko.tun': 2 })).toThrow(/Did you mean "odaiko.tune"/);
    expect(() => new WorldKit(ctx, { preset: 'taiko', 'na.gain': 2 })).toThrow(/unknown option "na.gain"/);
    expect(() => new WorldKit(ctx, { preset: 'tabla', players: 2 })).toThrow(/option "players" belongs to the taiko kit; this is the tabla kit/);
    expect(() => new WorldKit(ctx, { preset: 'tabla', tune: 'C7' })).toThrow(/outside C3 .. C5/);
    expect(() => new WorldKit(ctx, { preset: 'tabla', tune: 'H4' })).toThrow(/bad note name/);
    expect(() => new WorldKit(ctx, { preset: 'taiko', players: 5 })).toThrow(/whole number from 1 to 4/);
    expect(() => new WorldKit(ctx, { preset: 'crowd', people: 2 })).toThrow(/whole number from 4 to 24/);
    expect(() => new WorldKit(ctx, { preset: 'taiko', 'odaiko.tune': 20 })).toThrow(/outside its range -12 .. 12/);
    expect(() =>
      defineTrack({ id: 'bad', title: 'bad', genre: 'Test', bpm: 120, bars: 1 }, (s: Song) => {
        s.worldKit('taiko').play(s.drums({ doum: 'x...' }), 0, 1);
      }).build(SR),
    ).toThrow(/this instrument has no part "doum".*Parts: odaiko, chu, shime, ka, clack/);
  });

  it('keys the sidechain only with its low parts, on a keyed channel', () => {
    const k = new WorldKit({ sr: SR, bpm: 120, barBeats: 4, transport: new Transport(), seed: 1 }, 'taiko');
    expect(k.keysByDefault).toBe(false);
    expect(k.keyed('odaiko')).toBe(true);
    expect(k.keyed('shime')).toBe(false);
  });
});

describe('the recipes, measured', () => {
  it('every part: its lowest strong mode and its time to fall 40 dB within 10 % of its recipe', () => {
    const off: string[] = [];
    for (const [kit, part] of ALL) {
      const r = partReport(kit, part);
      const ef = r.f / r.wantF - 1;
      const et = r.t / r.wantT - 1;
      if (Math.abs(ef) > 0.1 || Math.abs(et) > 0.1) off.push(`${kit}.${part}: ${r.f.toFixed(1)} Hz of ${r.wantF.toFixed(1)}, ${r.t.toFixed(3)} s of ${r.wantT}`);
    }
    expect(off).toEqual([]);
  }, 120000);

  it('tunes the tuned parts to their notes within 10 cents, and the options move them', () => {
    const am = new Key('A', 'minor');
    const cases: [string, string, Record<string, unknown>, number][] = [
      ['tabla', 'na', {}, 57],
      ['tabla', 'tin', {}, 57],
      ['tabla', 'tun', {}, 57],
      ['tabla', 'tun', { tune: 'D4' }, 62],
      ['tabla', 'na', { tune: 64 }, 64],
      ['orchestral', 'timpLo', {}, 45],
      ['orchestral', 'timpHi', {}, 52],
      ['orchestral', 'timpLo', { timpLoNote: 'D2' }, 38],
      ['orchestral', 'timpHi', { timpLoNote: 'D2' }, 45],
      ['orchestral', 'timpHi', { timpHiNote: 'G2' }, 43],
      ['temple', 'bowl', {}, 57],
      ['temple', 'bowl', { bowlNote: 'E4' }, 64],
      ['metal', 'pipe', {}, 69],
      ['metal', 'pipe', { pipeNote: 'C5' }, 72],
    ];
    for (const [kit, part, opts, midi] of cases) {
      const t = tuningOf(kit, part, opts, am);
      expect(t.want, `${kit}.${part} ${JSON.stringify(opts)}`).toBeCloseTo(440 * Math.pow(2, (midi - 69) / 12), 6);
      expect(Math.abs(t.cents), `${kit}.${part} ${JSON.stringify(opts)}`).toBeLessThan(10);
    }
    // without a key: C (the tonic between G3 and F#4 is C4)
    expect(tuningOf('tabla', 'tun').want).toBeCloseTo(261.63, 1);
  }, 60000);

  it('bends the tabla\'s ge up by at least 3 semitones within 0.15 s (and not with r, the stroke without the heel)', () => {
    expect(geRise().semis).toBeGreaterThan(3);
    expect(Math.abs(geRise(FLAG.RIM).semis)).toBeLessThan(0.3);
  });

  it('claps with the whole crowd: at least 8 onsets within 40 ms, different from hit to hit, the same every render; people changes the count', () => {
    const hits = [0, 0.5, 1].map((t) => ({ t, part: 'clap' }));
    const a = play('crowd', hits, 1.5);
    const b = play('crowd', hits, 1.5);
    const on = [0, 0.5, 1].map((t) => onsets(a.m, t, t + 0.04));
    for (const o of on) expect(o.length).toBeGreaterThanOrEqual(8);
    const shape = (o: number[]): string => o.map((x) => (x - o[0]).toFixed(4)).join(' ');
    expect(shape(on[1])).not.toBe(shape(on[0]));
    expect(Array.from(b.m)).toEqual(Array.from(a.m));
    const few = play({ preset: 'crowd', people: 4 }, hits, 1.5);
    const many = play({ preset: 'crowd', people: 24 }, hits, 1.5);
    const count = (m: Float64Array): number => [0, 0.5, 1].reduce((s, t) => s + onsets(m, t, t + 0.045).length, 0);
    expect(count(few.m)).toBeLessThan(count(a.m));
    expect(count(many.m)).toBeGreaterThan(count(a.m));
  });

  it('swells the tam-tam: its loudest moment at least 0.3 s after the stroke, and it rings more than 8 s', () => {
    const t = tamtam();
    expect(t.loudestAt).toBeGreaterThan(0.3);
    expect(t.rings).toBeGreaterThan(8);
  });

  it('every part: louder (8 dB) and brighter (a fifth of an octave) at velocity 1 than at 0.3, and a muted stroke three times shorter', () => {
    const off: string[] = [];
    for (const [kit, part] of ALL) {
      const v = velocityCheck(kit, part);
      const m = muteCheck(kit, part);
      if (v.db < 8 || v.bright < Math.pow(2, 1 / 5) || m.ratio < 3) off.push(`${kit}.${part}: +${v.db.toFixed(1)} dB, x${v.bright.toFixed(2)}, muted ${m.ratio.toFixed(1)}x shorter`);
    }
    expect(off).toEqual([]);
  }, 120000);

  it('plays a flam as a soft grace stroke and the stroke about 20 ms later; r on a taiko drum is its rim', () => {
    const p = play('taiko', [{ t: 0, part: 'clack', vel: 1, flags: FLAG.FLAM }], 0.2);
    let first = 0;
    while (Math.abs(p.m[first]) < 1e-6) first++;
    let peak = 0;
    for (let i = 0; i < p.m.length; i++) if (Math.abs(p.m[i]) > Math.abs(p.m[peak])) peak = i;
    expect(first).toBeLessThan(5);
    expect((peak - first) / SR).toBeGreaterThan(0.015);
    expect((peak - first) / SR).toBeLessThan(0.025);
    // the grace stroke: audible, 6 to 30 dB under the stroke
    const en = (a: number, b: number): number => p.m.slice(a, b).reduce((s, v) => s + v * v, 0);
    const grace = 10 * Math.log10(en(0, Math.round(0.015 * SR)) / en(peak - 50, peak + Math.round(0.015 * SR)));
    expect(grace).toBeLessThan(-6);
    expect(grace).toBeGreaterThan(-30);
    // the rim of the great drum: a wooden click at 1150 Hz, the drum only a little
    const rim = play('taiko', [{ t: 0, part: 'odaiko', vel: 0.8, flags: FLAG.RIM }], 0.5);
    const head = play('taiko', [{ t: 0, part: 'odaiko', vel: 0.8 }], 0.5);
    const e = (x: Float64Array): number => x.reduce((s, v) => s + v * v, 0);
    expect(e(rim.m)).toBeLessThan(e(head.m) / 10);
  });

  it('stops the open strokes with the dead ones: the bayan\'s ka stops ge, te stops tun', () => {
    const open = play('tabla', [{ t: 0, part: 'ge' }], 1);
    const stopped = play('tabla', [{ t: 0, part: 'ge' }, { t: 0.2, part: 'ka' }], 1);
    const tail = (x: Float64Array): number => x.slice(Math.round(0.5 * SR)).reduce((s, v) => s + v * v, 0);
    expect(tail(stopped.m)).toBeLessThan(tail(open.m) / 100);
    const tun = play('tabla', [{ t: 0, part: 'tun' }], 1);
    const te = play('tabla', [{ t: 0, part: 'tun' }, { t: 0.2, part: 'te' }], 1);
    expect(tail(te.m)).toBeLessThan(tail(tun.m) / 100);
  });

  // A timing test, run on demand (BUDGET=1 npx vitest run <this file>): it holds on a quiet machine and says nothing on a busy one, and the whole
  // suite running beside it is what makes a machine busy (the lab's bench.ts is where CPU is measured).
  it.skipIf(!process.env.BUDGET)('stays within its CPU budget: a busy bar of every kit under 8 ms per second of audio here (5 on a quiet machine)', () => {
    for (const kit of KITS) expect(cpu(kit), kit).toBeLessThan(8);
  }, 60000);
});
