// Seventh Gear: darksynth in seven for the album "Xeno-Racer Vol. 2", side B. 126 BPM (252 eighths a minute), C# minor, 117 bars, 3:20.
// A seven-speed gearbox and a straight long enough to use all of it: the shift light, the click of the paddle, the revs falling and
// climbing again, and at last seventh, flat, with nothing left to change. At its centre a piano played by a machine: a figure in eighths
// that does not stop until the last chord. A cimbalom doubles it, a taiko has the shifts, and round them is the darksynth band.
//
// SEVEN. The bar is seven eighths, 2+2+3 (3.5 of the engine's quarter notes, 1.67 s). The machine's figure is seven notes of the chord,
// root fifth, octave fifth, tenth octave fifth, with the left hand under the first note of each group; the kick marks the three groups
// and the snare the long one.
//
// SEVEN GEARS, EACH LONGER THAN THE LAST. Gear n lasts 4n bars: 4, 8, 12, 16, 20, 24, 28. In every gear the bass climbs the seven notes
// of the scale once, C# D# E F# G# A B, and everything stands on it: the triads of the natural minor on a rising bass (C#m, D# diminished
// with its seventh, E, F#m, G#m, A, B). Those are the revs. A step lasts 4n eighths: four eighths in first, four whole bars
// in seventh, so the same climb is slower in every gear, as in a car. Every gear also starts dark and brightens to its red line (the
// piano's hammers harden, the filters of the bass, the lead, the pad and the saws open) and falls back at the shift.
//
// FOUR OVER SEVEN. A step of 4n eighths is n half notes: the harmony and the tune are in four, and the machine and the drums in seven.
// A chord changes wherever its half notes put it, in the middle of a group if need be, and the figure goes on with the new chord; the
// two meet at the first beat of a gear and nowhere else. Only in seventh is a step 28 eighths, four bars exactly: for the first time
// every change of chord falls on a bar line, and the two machines run as one. That is what top gear is here.
//
// THE TUNE is in quarter notes, long, short short, three times and a long note to close: seven cells of two quarters. Over C# minor,
//   G#4 -  E4 G#4  C#5 -  B4 G#4  E5 -  C#5 B4  G#4 -          (5 - 3 5 | 8 - 7 5 | 10 - 8 7 | 5 -: the notes of the chord's seventh
// chord, counted from its root), three waves, each starting higher: the fifth, the octave, the tenth. It is played on every step of the
// bass, moved up the scale with it, so a gear is one rising sequence of seven statements, and the shift takes it down a seventh again.
// Gear n has room for 2n quarters to a chord, which is the first n cells: first gear has one note to a chord (a scale in half notes),
// second "long, short short", and so on. The peak, the tenth, is first heard in fifth; the tune is whole only in seventh, where it is
// four bars long, fourteen quarters across four bars of seven eighths, meeting the bar line again every two bars. The quarter notes are
// in the echoes too (the delay is a quarter) and, in sixth, on a small drum that counts them out loud across the bar lines.
//
// THE SHIFT is the same gesture every time, in the last bar of a gear. On the two short groups the shift light: three beeps and a
// higher one, a C# on each eighth, while an engine's note holds the seventh step, B, the red line. On the long group the clutch: the
// whole band is cut, the paddle clicks (the taiko's two sticks and its rim, and a rim click), and the engine's note falls a minor
// seventh, B to C#, in three eighths: from the seventh step back to the first. Then the great drum, a boom and a crash on the first
// beat of the gear. The clutch also cuts the tune's last statement short, in every gear but seventh.
//
// Form (bars):
//     0-4    first     the machine, the kick, the bass in eighths; the electric grand has the scale in half notes
//     4-12   second    hats, the snare from the gear's fifth bar, a pad; the bass goes into sixteenths halfway
//    12-24   third     the lead takes the tune, the cimbalom doubles the machine an octave up; sixteenths in the hats from the seventh bar
//    24-40   fourth    the whole band: the sub, the wall of saws on the three groups, a clap; the bass's octaves from the ninth bar
//    40-60   fifth     the straight opens out: eight bars without the kick, the taiko has the 2+2+3 (the great drum, two strokes of the
//                      small one, three of the middle one), the bass holds, the electric grand has the tune alone in octaves. Then
//                      the band and the lead again
//    60-84   sixth     the tune in two voices (from the third step), the small drum on the quarter notes, the electric grand with
//                      the lead from the fifth step
//    84-112  seventh   the tune whole, lead, second voice and electric grand, a crash and the great drum at every change of chord;
//                      the taiko's three strokes on the long group from the third step, the saws held from the fifth, a second
//                      snare stroke from the sixth. In its last bar the light asks again, and no clutch comes
//   112-117  flat      the eighth step, where every other gear changed up: C# minor an octave higher, and no eighth gear. The light
//                      goes on asking in every bar, the engine is against its limiter (its note cut seventeen times a second),
//                      the tune's first half twice, up to the high C#; then one chord, C# and G# from the bottom of the keyboard
//                      with the minor third once in the middle, left to ring
//
// The sub does not climb all the way: after three steps it goes on an octave lower (C#2 D#2 E2, F#1 G#1 A1 B1), so the low end
// fills in as the bass thins on its way up. It comes in with fourth gear.
//
// Harmony check: CLASH=1 and CLASH=2 are clean. The tune has nothing but notes of its chord's seventh chord, so the only rub there
// could be is the major seventh of E and of A (D#, G#) under a root a semitone over it: the machine, the cimbalom and the chords read
// the tune and give way (rubs). CLASH=3 prints only its false lines for the impact (a boom read as a C-1 against the C# of the bass,
// the piano and the sub, on the first beat of every gear).
//
// Probe:  ALBUM=1 ONLY=seventh-gear AUTOTRIM=1 SPEC=1 CLASH=1 npx vitest run tests/probes/album-render.test.ts
import { defineTrack, fx, type ChannelHandle, type Pattern, type PianoOpts, type PluckOpts, type SynthOpts } from '../song';

const TRIM = 1.2; // master trim in dB (AUTOTRIM=1)

/** An eighth in the engine's quarter-note beats: a bar is seven of them (3.5 beats). */
const E = 0.5;
/** C# natural minor, in semitones over the tonic. */
const SCALE = [0, 2, 3, 5, 7, 8, 10];
/** Note `i` of the scale counted from the C# `base` (a MIDI number): 0 is that C#, 7 the one above it. */
const deg = (i: number, base: number): number => base + 12 * Math.floor(i / 7) + SCALE[((i % 7) + 7) % 7];
const CS1 = 25;
const CS2 = 37;
const CS3 = 49;
const CS4 = 61;
const CS5 = 73;

/**
 * The tune, in quarter notes: seven cells of two quarters, long, short short, long, short short, long, short short, long. The numbers are
 * notes of the chord the tune stands on, counted from its root (5 the fifth, 8 the octave, 10 the third above it). Gear n has the first
 * n cells.
 */
const CELLS: [rel: number, quarters: number][][] = [[[5, 2]], [[3, 1], [5, 1]], [[8, 2]], [[7, 1], [5, 1]], [[10, 2]], [[8, 1], [7, 1]], [[5, 2]]];
/** The voice under the tune: the next note of the chord below each of its notes. */
const BELOW: Record<number, number> = { 3: 1, 5: 3, 7: 5, 8: 5, 10: 8 };
/** The machine's figure, by the eighth of the bar (2+2+3): root fifth, octave fifth, tenth octave fifth. */
const FIGURE = [1, 5, 8, 5, 10, 8, 5];

interface Gear {
  n: number;
  /** First bar, and length in bars (4n). */
  bar: number;
  bars: number;
  /** Eighths to a chord (4n), eighths in all (28n), and the eighth where the clutch cuts the drive (the last three are the shift). */
  step: number;
  len: number;
  stop: number;
  /** The scale note of the chord's root at eighth `j` of the gear: 0 to 6, a step every `step` eighths. */
  root: (j: number) => number;
}
/** A note of the tune: its eighth in the gear, its length in eighths, its note of the scale, what it is in its chord. */
interface Tone {
  j: number;
  len: number;
  idx: number;
  rel: number;
}
interface Heard {
  t: number;
  d: number;
  n: number;
}

// ── patches ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** The machine: a concert grand (its hardness is automated: the hammers harden as the revs climb). */
const GRAND: PianoOpts = { preset: 'grand', hardness: 0.6, brightness: 0.7, knock: 0.3 };
const EGRAND: PianoOpts = { preset: 'electric-grand', hardness: 0.75 };
const CIMBALOM: PluckOpts = { preset: 'cimbalom', hardness: 0.8, brightness: 0.7, decay: 1.6 };
/** The pad: the supersaw pad with five saws to a note for its nine. */
const PADS: SynthOpts = { preset: 'supersaw-pad', layers: [{ wave: 'saw', unison: 4, detune: 1 }, { wave: 'saw', octave: -1, level: 0.5 }] };
/** The wall: five saws spread wide and a quiet octave over them (under 0.3: the harmony check does not count it). */
const WALL: SynthOpts = {
  layers: [{ wave: 'saw', unison: 5, detune: 1 }, { wave: 'saw', octave: 1, level: 0.2 }],
  filter: 'lp', cutoff: 3200, res: 0.1, envAmt: 1.4, fAttack: 0.003, fDecay: 0.3, fSustain: 0.4, keytrack: 0.5,
  attack: 0.005, decay: 0.4, sustain: 0.8, release: 0.12, unisonDetune: 20, spread: 1, voices: 8, drive: 3,
};
/** The shift light: a dashboard beep. */
const LIGHT: SynthOpts = {
  layers: [{ wave: 'tri', level: 1, phase: 'reset' }, { wave: 'pulse', level: 0.35, phase: 'reset' }],
  mono: true, pw: 0.3, filter: 'off', attack: 0.001, decay: 0.12, sustain: 0.3, release: 0.03, velAmp: 0.4,
};
/** The revs: an engine's note, two saws and a square an octave under them. It is heard at the red line, and falling. */
const REVS: SynthOpts = {
  layers: [{ wave: 'saw', unison: 2, detune: 1 }, { wave: 'square', octave: -1, level: 0.6 }],
  mode: 'mono', voices: 1, mono: true, unisonDetune: 9, filter: 'ladder', cutoff: 2600, res: 0.3, keytrack: 0.4, drive: 8,
  attack: 0.01, decay: 0.3, sustain: 0.9, release: 0.05,
};

// ── drums: fourteen sixteenths a bar, 2+2+3 ──────────────────────────────────────────────────────────────────────────────
const K3 = 'X...x...x.....'; // the kick marks the three groups
const K3T = 'X...x...x...x.'; // and turns round on the last eighth, every fourth bar
const KL = 'X...x.........'; // the last bar of a gear: the clutch takes the long group
const SN = '........X.....'; // the snare on the long group
const SNT = '........X...x.';
const SN2 = '....5...X.....'; // and a lighter stroke on the second group
const SN2T = '....5...X...x.';
const HAT8 = 'x.x.x.x.x.x.x.';
const HAT8L = 'x.x.x.x.......';
const HAT16 = 'x3x5x3x5x3x5x4';
const HAT16L = 'x3x5x3x5......';
const OPEN = '............o.';
// the bass, by the sixteenth: A an accented root, L the root, H its octave
const EIGHTHS = 'A.L.A.L.A.L.L.';
const ROLL = 'ALLLALLLALLLLL';
const ROLL_HI = 'ALHLALHLALHLHL';

export default defineTrack({ id: 'seventh-gear', title: 'Seventh Gear', genre: 'Cyberpunk', bpm: 126, bars: 117, tail: 5, signature: [7, 8], album: 2, side: 'B', track: 1 }, (s) => {
  s.key('C#', 'minor');
  const S = s.sections({ first: 4, second: 8, third: 12, fourth: 16, fifth: 20, sixth: 24, seventh: 28, flat: 5 });
  const gear = (n: number, bar: number): Gear => ({ n, bar, bars: 4 * n, step: 4 * n, len: 28 * n, stop: n < 7 ? 28 * n - 3 : 28 * n, root: (j) => Math.min(6, Math.floor(j / (4 * n))) });
  const [G1, G2, G3, G4, G5, G6, G7] = [S.first, S.second, S.third, S.fourth, S.fifth, S.sixth, S.seventh].map((sec, i) => gear(i + 1, sec.bar));
  /** Flat out: four bars on the eighth step, the tonic an octave up. */
  const FLAT: Gear = { n: 0, bar: S.flat.bar, bars: 4, step: 28, len: 28, stop: 28, root: () => 7 };
  /** The same four bars for the parts that have nowhere higher to go (the bass, the sub, the pad): the low C# again. */
  const LOW: Gear = { ...FLAT, root: () => 0 };
  const END = S.flat.bar + 4; // the last chord

  // ── the mix ──
  s.setReverb({ time: 2.2, damp: 0.45, return: -10, lowCut: 180 });
  s.setDelay({ time: 1, feedback: 0.3, return: -12, tone: 3800 }); // a quarter note: the echoes are in four, like the tune
  s.setSidechain({ release: 0.18, curve: 1.4 });
  s.setMaster({ trim: TRIM });

  const kick = s.kick({ preset: 'darksynth-kick', decay: 0.3, drive: 8 }, { gain: -2, eqMid: -5, eqMidFreq: 260, eqMidQ: 0.9 });
  const snare = s.snare('darksynth-snare', { gain: -5, reverb: 0.08, fx: [fx.reverb({ gated: true, mix: 0.4, time: 1.6 })] });
  const clap = s.clap('big-clap', { gain: -12, reverb: 0.15, pan: 0.05 });
  const hat = s.hat('closed-hat', { gain: -8, pan: 0.18 });
  const ohat = s.hat({ preset: 'dark-hat', openDecay: 0.18 }, { name: 'ohat', gain: -11, pan: -0.15 });
  const crash = s.cymbal('crash', { gain: -12, reverb: 0.1, pan: -0.1 });
  const swell = s.cymbal('reverse-crash', { name: 'swell', gain: -8 });
  // two players; the sticks struck together are the paddle, so they are lifted well over their place in the kit
  const taiko = s.worldKit({ preset: 'taiko', players: 2, 'chu.gain': -2, 'clack.gain': 8 }, { name: 'taiko', gain: -8, reverb: 0.25, key: true });
  taiko.groove({ humanize: { time: 3, vel: 0.06 } }); // hands, beside the machine
  const click = s.perc('rim', { name: 'click', gain: -5, reverb: 0.1, pan: 0.1 });
  const boom = s.impact('impact-short', { name: 'boom', gain: -8, reverb: 0.2 });

  const bass = s.darkBass({ preset: 'darksynth-bass', drive: 10, clip: 5 }, { gain: -7, duck: 0.8 });
  const sub = s.sub('sub-sine', { gain: -10, duck: 0.9 });
  const piano = s.piano(GRAND, {
    name: 'piano', gain: -1.5, reverb: 0.16, hp: 40,
    comp: { threshold: -20, ratio: 3, attack: 0.012, release: 0.14, makeup: 1.5 },
  });
  const egrand = s.piano(EGRAND, { name: 'egrand', gain: -2, reverb: 0.12, delay: 0.22, hp: 120, fx: [fx.chorus({ mix: 0.35 })] });
  const cimb = s.pluck(CIMBALOM, { name: 'cimbalom', gain: 2, pan: 0.3, reverb: 0.2, delay: 0.1, hp: 200 });
  const pad = s.synth(PADS, { name: 'pad', gain: -13, width: 1.4, reverb: 0.3, duck: 0.6, hp: 160, fx: [fx.chorus({ mix: 0.4 })] });
  const saws = s.synth(WALL, { name: 'saws', gain: -6.5, width: 1.3, reverb: 0.2, duck: 0.6, hp: 180 });
  const lead = s.synth('supersaw-lead', { name: 'lead', gain: -3.5, reverb: 0.22, delay: 0.25 });
  const harm = s.synth('saw-lead', { name: 'harm', gain: -10, reverb: 0.22, delay: 0.2, pan: 0.15 });
  const light = s.synth(LIGHT, { name: 'light', gain: 2, reverb: 0.15, pan: 0.2 });
  const revs = s.synth(REVS, { name: 'revs', gain: 1, reverb: 0.15 });
  // the same engine against its limiter: cut in and out on every thirty-second note, 16.8 times a second
  const limiter = s.synth({ ...REVS, cutoff: 3000 }, { name: 'limiter', gain: -4, reverb: 0.15, pan: -0.2, fx: [fx.gate({ pattern: 'x.', res: 16, release: 6 })] });

  // ── what is heard of the tune, gear by gear: the parts round it read it and give way ──
  const heard = new Map<Gear, Heard[]>();
  const heardIn = (g: Gear): Heard[] => {
    let h = heard.get(g);
    if (!h) heard.set(g, (h = []));
    return h;
  };
  /** True where note `n` (from beat `t` of the gear, for `d` beats) would sound a minor second or a minor ninth, or that and an octave, from the tune. */
  const rubs = (g: Gear, n: number, t: number, d: number): boolean =>
    heardIn(g).some((o) => o.t < t + d - 1e-9 && t < o.t + o.d - 1e-9 && [1, 13, 25].includes(Math.abs(o.n - n)));

  /** The tune of a gear over its chords `from` to `to`: the first `cells` cells on each (the gear's own number). The clutch cuts the last statement short. */
  const tune = (g: Gear, from = 0, to = 7, cells = g.n): Tone[] => {
    const out: Tone[] = [];
    for (let k = from; k < to; k++) {
      let j = k * g.step;
      for (const cell of CELLS.slice(0, cells)) {
        for (const [rel, q] of cell) {
          const end = Math.min(j + 2 * q, g.stop);
          if (end > j) out.push({ j, len: end - j, idx: g.root(j) + rel - 1, rel });
          j += 2 * q;
        }
      }
    }
    return out;
  };
  /** The second voice: under every note of the tune, the next note of its chord. */
  const under = (ts: Tone[]): Tone[] => ts.map((t) => ({ ...t, idx: t.idx - t.rel + BELOW[t.rel], rel: BELOW[t.rel] }));
  /** A voice with the tune, from the C# `base`: the long notes sung out, the peak a little more, the whole growing through the gear. */
  const line = (g: Gear, ts: Tone[], base: number, vel = 0.85, gate = 0.94): Pattern => {
    const b = s.pattern(g.bars);
    for (const t of ts) {
      const n = deg(t.idx, base);
      const v = Math.min(1, vel * (t.rel === 10 ? 1.08 : t.len >= 4 ? 1 : 0.9) * (0.92 + (0.1 * t.j) / g.len));
      b.note(t.j * E, n, t.len * E * gate, v);
      heardIn(g).push({ t: t.j * E, d: t.len * E, n });
    }
    return b.done();
  };

  /**
   * The machine: the figure in eighths over whatever chord the bar has reached, from eighth `from` to `to`. The chords change in four
   * (every 4n eighths) and the figure runs in seven, so a chord may change anywhere in the bar: the figure goes on with the new one.
   * `left` adds the left hand: the low root on the first and the long group, its fifth on the second, each held for its group or
   * until the chord changes.
   */
  const machine = (g: Gear, o: { base: number; vel: number; left?: boolean; from?: number; to?: number }): Pattern => {
    const b = s.pattern(g.bars);
    const to = Math.min(o.to ?? g.len, g.stop);
    for (let j = o.from ?? 0; j < to; j++) {
      const p = j % 7;
      const root = g.root(j);
      const t = j * E;
      const acc = p === 0 ? 1 : p === 2 || p === 4 ? 0.9 : 0.72;
      // a note that would rub the tune gives way to the fifth, the octave or the third
      const pick = [deg(root + FIGURE[p] - 1, o.base), deg(root + 4, o.base), deg(root + 7, o.base), deg(root + 2, o.base)].find((n) => !rubs(g, n, t, E));
      if (pick !== undefined) b.note(t, pick, 0.46, o.vel * acc);
      if (o.left && (p === 0 || p === 2 || p === 4)) {
        let until = j + 1;
        while (until < to && until % 7 !== 0 && until % 7 !== 2 && until % 7 !== 4 && g.root(until) === root) until++;
        // the left hand stays between C#2 and F#3, also on the eighth step
        b.note(t, deg(p === 2 ? root + 4 : root, root >= 7 ? CS1 : CS2), (until - j) * E * 0.92, o.vel * (p === 0 ? 1 : 0.85));
      }
    }
    return b.done();
  };

  /** The chords of a gear, held, one to a step; `voicing` gives the notes over a root. */
  const held = (g: Gear, voicing: (root: number) => number[], vel = 0.8, from = 0, to = 7): Pattern => {
    const b = s.pattern(g.bars);
    for (let k = from; k < to; k++) {
      const j = k * g.step;
      const end = Math.min(j + g.step, g.stop);
      for (const n of voicing(g.root(j))) if (!rubs(g, n, j * E, (end - j) * E)) b.note(j * E, n, (end - j) * E * 0.98, vel);
    }
    return b.done();
  };
  /** The chords struck on the three groups of every bar, from eighth `from` to `to`: short, or (`long`) held for the group. */
  const stabs = (g: Gear, voicing: (root: number) => number[], vel = 0.8, from = 0, to = g.len, long = false): Pattern => {
    const b = s.pattern(g.bars);
    const end = Math.min(to, g.stop);
    for (let j = from; j < end; j++) {
      const p = j % 7;
      if (p !== 0 && p !== 2 && p !== 4) continue;
      const root = g.root(j);
      let until = j + 1;
      while (until < end && until % 7 !== 0 && until % 7 !== 2 && until % 7 !== 4 && g.root(until) === root) until++;
      const d = long ? (until - j) * E * 0.9 : 0.4;
      for (const n of voicing(root)) if (!rubs(g, n, j * E, d)) b.note(j * E, n, d, vel * (p === 0 ? 1 : 0.85));
    }
    return b.done();
  };
  /** The pad: the triad in close position from C#3 up (the diminished one on D# with its seventh, C#). */
  const PAD = (root: number): number[] => [deg(root, CS3), deg(root + 2, CS3), deg(root + 4, CS3), ...(root % 7 === 1 ? [deg(root + 6, CS3)] : [])];
  /** The wall: root, fifth, octave and tenth. */
  const SAWS = (root: number): number[] => [deg(root, CS3), deg(root + 4, CS3), deg(root + 7, CS3), deg(root + 9, CS3)];

  /**
   * The bass: the root of the chord on a figure of fourteen sixteenths (EIGHTHS, ROLL, ROLL_HI), from eighth `from` to `to`. Its roots
   * are the revs: C#2 D#2 E2 F#2 G#2 A2 B2, a step every 4n eighths.
   */
  const bassLine = (g: Gear, figure: string, vel = 0.8, from = 0, to = g.len): Pattern => {
    const b = s.pattern(g.bars);
    for (let q = 2 * from; q < 2 * Math.min(to, g.stop); q++) {
      const c = figure[q % 14];
      if (c === '.') continue;
      const root = deg(g.root(Math.floor(q / 2)), CS2);
      b.note(q * 0.25, c === 'H' ? root + 12 : root, 0.22, c === 'A' ? 1 : vel);
    }
    return b.done();
  };
  /** The bass in long notes: struck at every bar line and at every change of chord, held until the next. */
  const bassLong = (g: Gear, vel = 0.85, from = 0, to = g.len): Pattern => {
    const b = s.pattern(g.bars);
    const end = Math.min(to, g.stop);
    let start = from;
    for (let j = from + 1; j <= end; j++) {
      if (j === end || j % 7 === 0 || g.root(j) !== g.root(j - 1)) {
        b.note(start * E, deg(g.root(start), CS2), (j - start) * E * 0.95, vel);
        start = j;
      }
    }
    return b.done();
  };
  /**
   * The sub under the bass, a note to a chord. It climbs with the bass for three steps and then goes on an octave lower (C#2 D#2 E2,
   * F#1 G#1 A1 B1): the bass thins as it climbs, and the sub fills in under it.
   */
  const subLine = (g: Gear, vel = 0.85, from = 0, to = 7): Pattern => {
    const b = s.pattern(g.bars);
    for (let k = from; k < to; k++) {
      const j = k * g.step;
      const end = Math.min(j + g.step, g.stop);
      const root = g.root(j);
      b.note(j * E, deg(root, root % 7 >= 3 ? CS1 : CS2), (end - j) * E * 0.97, vel);
    }
    return b.done();
  };

  // ── drums, a bar at a time: `pick` gives the pattern of a bar of the gear (and is told when it is the last one: the shift) ──
  const cache = new Map<string, Pattern>();
  const H = (text: string): Pattern => {
    let p = cache.get(text);
    if (!p) cache.set(text, (p = s.hits(text)));
    return p;
  };
  const drum = (ch: ChannelHandle, g: Gear, pick: (b: number, last: boolean) => string | null, vel = 1): void => {
    for (let b = 0; b < g.bars; b++) {
      const p = pick(b, g.n > 0 && g.n < 7 && b === g.bars - 1);
      if (p) ch.play(H(p), g.bar + b, 1, { vel });
    }
  };
  const taikoBar = (bar: number, lanes: Record<string, string>, vel = 1): void => {
    taiko.play(s.drums(lanes), bar, 1, { vel });
  };

  // ── the shift: the same gesture every time ──
  /** The driver is told: three beeps and a higher one, on the four eighths of the two short groups. */
  const lights = (bar: number, vel = 0.8): void => {
    for (let i = 0; i < 4; i++) light.note(bar + i / 7, i < 3 ? 'C#6' : 'C#7', 0.3, vel * (0.7 + 0.1 * i));
  };
  /** Into the gear that starts at `bar`: the lights, the clutch (the drive is cut on the long group), the click, the revs falling a seventh. */
  const shift = (bar: number): void => {
    const b = bar - 1;
    const clutch = b + 4 / 7;
    lights(b);
    // the red line: the seventh step, held through the lights; then it falls a minor seventh to the first step, in three eighths
    revs.note(b, 'B4', 3.4, 0.85);
    revs.auto('bend', [[clutch, 0, 'step'], [bar - 0.02, -10, 'smooth'], [bar, 0, 'step']]);
    revs.auto('cutoff', [[b, 1200, 'step'], [clutch, 3600, 'exp'], [bar, 1100, 'exp']]);
    taiko.hit(clutch, 'clack', 1);
    taiko.hit(clutch, 'ka', 0.9);
    click.hit(clutch, '', 1);
    click.hit(clutch + 0.5 / 7, '', 0.6);
    swell.note(clutch, 'C#4', 1.5, 0.9);
  };
  /** The drive comes back: the great drum, a boom and a crash on the first beat of the gear. */
  const engage = (bar: number, vel = 1): void => {
    taiko.hit(bar, 'odaiko', vel);
    boom.hit(bar, '', vel);
    crash.hit(bar, '', vel);
  };

  /** The revs, as brightness: in each of `gears` the parameter starts at `lo` and climbs to `hi` at the red line. */
  const climb = (ch: ChannelHandle, param: string, lo: number, hi: number, gears: Gear[], curve: 'lin' | 'exp' = 'lin'): void => {
    const pts: [number, number, ('lin' | 'exp' | 'step')?][] = [];
    for (const g of gears) pts.push([g.bar, lo, 'step'], [g.bar + g.bars, hi, curve]);
    ch.auto(param, pts);
  };

  // ══ first (0-4): the machine, the kick and the bass; the tune is one note to a chord, a scale in half notes ══
  engage(G1.bar);
  egrand.play(line(G1, tune(G1), CS4, 0.85), S.first);
  egrand.play(line(G1, tune(G1), CS5, 0.7), S.first);
  piano.play(machine(G1, { base: CS3, vel: 0.9, left: true }), S.first);
  bass.play(bassLine(G1, EIGHTHS), S.first);
  drum(kick, G1, (_b, last) => (last ? KL : K3));
  drum(hat, G1, (b, last) => (b < 2 ? null : last ? HAT8L : HAT8), 0.8);

  // ══ second (4-12): the tune's second cell; hats, the snare from the gear's fifth bar, the pad ══
  shift(G2.bar);
  engage(G2.bar);
  egrand.play(line(G2, tune(G2), CS4, 0.85), S.second);
  egrand.play(line(G2, tune(G2), CS5, 0.7), S.second);
  piano.play(machine(G2, { base: CS3, vel: 0.9, left: true }), S.second);
  bass.play(bassLine(G2, EIGHTHS, 0.8, 0, 28), S.second);
  bass.play(bassLine(G2, ROLL, 0.8, 28), S.second);
  pad.play(held(G2, PAD, 0.7), S.second);
  drum(kick, G2, (b, last) => (last ? KL : b % 4 === 3 ? K3T : K3));
  drum(snare, G2, (b, last) => (b < 4 || last ? null : SN));
  drum(hat, G2, (_b, last) => (last ? HAT8L : HAT8));
  drum(ohat, G2, (_b, last) => (last ? null : OPEN));

  // ══ third (12-24): the lead takes the tune, the cimbalom doubles the machine; sixteenths in the bass and, from the seventh bar, in the hats ══
  shift(G3.bar);
  engage(G3.bar);
  lead.play(line(G3, tune(G3), CS4, 0.85), S.third);
  egrand.play(line(G3, tune(G3), CS5, 0.6), S.third);
  piano.play(machine(G3, { base: CS3, vel: 0.9, left: true }), S.third);
  cimb.play(machine(G3, { base: CS4, vel: 0.75 }), S.third);
  bass.play(bassLine(G3, ROLL), S.third);
  pad.play(held(G3, PAD, 0.75), S.third);
  drum(kick, G3, (b, last) => (last ? KL : b % 4 === 3 ? K3T : K3));
  drum(snare, G3, (_b, last) => (last ? null : SN));
  drum(hat, G3, (b, last) => (b < 6 ? (last ? HAT8L : HAT8) : last ? HAT16L : HAT16));
  drum(ohat, G3, (_b, last) => (last ? null : OPEN));

  // ══ fourth (24-40): the whole band; the sub, the wall of saws on the three groups ══
  shift(G4.bar);
  engage(G4.bar);
  lead.play(line(G4, tune(G4), CS4, 0.9), S.fourth);
  piano.play(machine(G4, { base: CS3, vel: 0.95, left: true }), S.fourth);
  cimb.play(machine(G4, { base: CS4, vel: 0.75 }), S.fourth);
  bass.play(bassLine(G4, ROLL, 0.8, 0, 56), S.fourth);
  bass.play(bassLine(G4, ROLL_HI, 0.8, 56), S.fourth);
  sub.play(subLine(G4), S.fourth);
  pad.play(held(G4, PAD, 0.75), S.fourth);
  saws.play(stabs(G4, SAWS, 0.8), S.fourth);
  drum(kick, G4, (b, last) => (last ? KL : b % 4 === 3 ? K3T : K3));
  drum(snare, G4, (b, last) => (last ? null : b % 4 === 3 ? SNT : SN));
  drum(clap, G4, (_b, last) => (last ? null : SN));
  drum(hat, G4, (_b, last) => (last ? HAT16L : HAT16));
  drum(ohat, G4, (_b, last) => (last ? null : OPEN));
  crash.hit(G4.bar + 8, '', 0.8);

  // ══ fifth (40-60): the straight opens out. Eight bars without the kick: the taiko has the 2+2+3, the bass holds, the electric grand
  // has the tune alone (it reaches its peak for the first time); then the band again, and the lead from the fourth step ══
  shift(G5.bar);
  engage(G5.bar);
  egrand.play(line(G5, tune(G5), CS4, 0.9), S.fifth);
  egrand.play(line(G5, tune(G5, 0, 3), CS5, 0.75), S.fifth);
  lead.play(line(G5, tune(G5, 3, 7), CS4, 0.9), S.fifth);
  piano.play(machine(G5, { base: CS3, vel: 0.78, left: true, to: 56 }), S.fifth);
  piano.play(machine(G5, { base: CS3, vel: 0.92, left: true, from: 56 }), S.fifth);
  cimb.play(machine(G5, { base: CS4, vel: 0.7, from: 60 }), S.fifth);
  bass.play(bassLong(G5, 0.7, 0, 56), S.fifth);
  bass.play(bassLine(G5, ROLL, 0.8, 56, 100), S.fifth);
  bass.play(bassLine(G5, ROLL_HI, 0.8, 100), S.fifth);
  sub.play(subLine(G5), S.fifth);
  pad.play(held(G5, PAD, 0.8), S.fifth);
  saws.play(stabs(G5, SAWS, 0.75, 100), S.fifth);
  // don (2), te-ke (2), don do-ko (3); the great drum of the first bar is the gear's own
  for (let b = 0; b < 8; b++) taikoBar(G5.bar + b, { odaiko: b === 0 ? '..............' : 'X.............', shime: '....x.x.......', chu: '........X.x.x.' }, 0.9);
  drum(kick, G5, (b, last) => (b < 8 ? null : last ? KL : b % 4 === 3 ? K3T : K3));
  drum(snare, G5, (b, last) => (b < 8 || last ? null : SN));
  drum(clap, G5, (b, last) => (b < 12 || last ? null : SN));
  drum(hat, G5, (b, last) => (b < 4 ? null : b < 12 ? (last ? HAT8L : HAT8) : last ? HAT16L : HAT16), 0.9);
  drum(ohat, G5, (b, last) => (b < 8 || last ? null : OPEN));
  crash.hit(G5.bar + 8, '', 0.9);
  boom.hit(G5.bar + 8, '', 0.7);

  // ══ sixth (60-84): the tune in two voices; a small drum counts the four out loud against the seven ══
  shift(G6.bar);
  engage(G6.bar);
  lead.play(line(G6, tune(G6), CS4, 0.92), S.sixth);
  harm.play(line(G6, under(tune(G6, 2, 7)), CS4, 0.8), S.sixth);
  egrand.play(line(G6, tune(G6, 4, 7), CS4, 0.8), S.sixth);
  piano.play(machine(G6, { base: CS3, vel: 0.95, left: true }), S.sixth);
  cimb.play(machine(G6, { base: CS4, vel: 0.75 }), S.sixth);
  bass.play(bassLine(G6, ROLL, 0.8, 0, 72), S.sixth);
  bass.play(bassLine(G6, ROLL_HI, 0.8, 72), S.sixth);
  sub.play(subLine(G6), S.sixth);
  pad.play(held(G6, PAD, 0.8), S.sixth);
  saws.play(stabs(G6, SAWS, 0.8, 48), S.sixth);
  {
    // the four: a stroke of the shime on every quarter note of the gear, across the bar lines
    const b = s.pattern(G6.bars);
    for (let j = 0; j < G6.stop; j += 2) b.hit(j * E, 'shime', j % 4 === 0 ? 0.75 : 0.55);
    taiko.play(b.done(), S.sixth);
  }
  drum(kick, G6, (b, last) => (last ? KL : b % 4 === 3 ? K3T : K3));
  drum(snare, G6, (b, last) => (last ? null : b % 4 === 3 ? SNT : SN));
  drum(clap, G6, (_b, last) => (last ? null : SN));
  drum(hat, G6, (_b, last) => (last ? HAT16L : HAT16));
  drum(ohat, G6, (_b, last) => (last ? null : OPEN));
  crash.hit(G6.bar + 12, '', 0.8);

  // ══ seventh (84-112): the tune whole at last, four bars to a chord: for the first time every change falls on a bar line ══
  shift(G7.bar);
  engage(G7.bar);
  lead.play(line(G7, tune(G7), CS4, 0.95), S.seventh);
  harm.play(line(G7, under(tune(G7)), CS4, 0.8), S.seventh);
  egrand.play(line(G7, tune(G7), CS4, 0.8), S.seventh);
  piano.play(machine(G7, { base: CS3, vel: 1, left: true }), S.seventh);
  cimb.play(machine(G7, { base: CS4, vel: 0.8 }), S.seventh);
  bass.play(bassLine(G7, ROLL_HI), S.seventh);
  sub.play(subLine(G7), S.seventh);
  pad.play(held(G7, PAD, 0.85), S.seventh);
  saws.play(stabs(G7, SAWS, 0.85, 0, 112), S.seventh);
  saws.play(stabs(G7, SAWS, 0.8, 112, G7.len, true), S.seventh);
  for (let b = 0; b < G7.bars; b++) {
    const change = b % 4 === 0;
    if (b >= 8) taikoBar(G7.bar + b, { chu: '........x.5.5.', ...(b >= 16 ? { shime: '..x...x.......' } : {}), ...(change ? { odaiko: 'X.............' } : {}) }, 0.85);
    if (change && b > 0) crash.hit(G7.bar + b, '', 0.85);
  }
  drum(kick, G7, (b) => (b % 4 === 3 ? K3T : K3));
  drum(snare, G7, (b) => (b === 27 ? '....5...X.x.xx' : b >= 20 ? (b % 4 === 3 ? SN2T : SN2) : b % 4 === 3 ? SNT : SN));
  drum(clap, G7, () => SN);
  drum(hat, G7, () => HAT16);
  drum(ohat, G7, () => OPEN);
  lights(G7.bar + 27); // asked as before every shift: and no clutch comes

  // ══ flat (112-117): the eighth step, and no eighth gear. The light goes on asking; the tune's first half twice, and the last chord ══
  engage(FLAT.bar);
  for (let b = 0; b < 4; b++) lights(FLAT.bar + b, 0.9);
  limiter.note(FLAT.bar, 'C#5', 14, 0.8);
  {
    const half = tune(FLAT, 0, 1, 4).slice(0, 5); // 5 - 3 5 8 - 7: seven quarters, two bars
    const twice = [...half, ...half.slice(0, 3).map((t) => ({ ...t, j: t.j + 14 })), { ...half[3], j: half[3].j + 14, len: 6 }]; // the octave held to the end
    lead.play(line(FLAT, twice, CS4, 1), FLAT.bar, 4);
    harm.play(line(FLAT, under(twice), CS4, 0.8), FLAT.bar, 4);
    egrand.play(line(FLAT, twice, CS4, 0.85), FLAT.bar, 4);
  }
  piano.play(machine(FLAT, { base: CS3, vel: 1, left: true }), FLAT.bar, 4);
  cimb.play(machine(FLAT, { base: CS4, vel: 0.8 }), FLAT.bar, 4);
  bass.play(bassLine(LOW, ROLL_HI), FLAT.bar, 4);
  sub.play(subLine(LOW, 0.9, 0, 1), FLAT.bar, 4);
  pad.play(held(LOW, PAD, 0.85, 0, 1), FLAT.bar, 4);
  saws.play(stabs(FLAT, (r) => [deg(0, CS3), deg(4, CS3), ...SAWS(r)], 0.9), FLAT.bar, 4); // the wall goes up and keeps its low fifth
  drum(kick, FLAT, (b) => (b === 3 ? K3T : K3));
  drum(snare, FLAT, (b) => (b === 3 ? '....5...X.x.xx' : SN2));
  drum(clap, FLAT, () => SN);
  drum(hat, FLAT, () => HAT16);
  drum(ohat, FLAT, () => OPEN);
  for (let b = 0; b < 4; b++) taikoBar(FLAT.bar + b, { shime: '..x...x.......', chu: b === 3 ? '........x.x.xx' : '........x.5.5.' }, 0.9);
  // the last chord: C# and G# from the bottom of the keyboard, the minor third once, in the middle; the pedal lets it ring
  engage(END);
  kick.hit(END, '', 1);
  piano.play(s.pattern(1).chord(0, ['C#2', 'G#2', 'C#3', 'G#3', 'C#4', 'E4', 'G#4', 'C#5'], 3.4, 1).done(), END, 1);
  piano.auto('pedal', [[END, 1, 'step']]);
  egrand.play(s.pattern(1).chord(0, ['C#5', 'G#5', 'C#6'], 3.4, 0.9).done(), END, 1);
  saws.play(s.pattern(1).chord(0, SAWS(0), 3.4, 0.9).done(), END, 1);
  pad.play(s.pattern(1).chord(0, PAD(0), 3.4, 0.85).done(), END, 1);
  lead.note(END, 'C#6', 3, 0.9);
  bass.note(END, 'C#2', 3.4, 0.9);
  sub.note(END, 'C#2', 3.4, 0.9);
  light.note(END, 'C#7', 0.3, 0.7);

  // ── the revs: every gear starts dark and brightens to its red line ──
  const ALL = [G1, G2, G3, G4, G5, G6, G7];
  climb(piano, 'hardness', 0.5, 0.82, ALL);
  piano.set('hardness', 0.82, FLAT.bar);
  climb(bass, 'cutoff', 420, 1000, ALL, 'exp');
  bass.auto('cutoff', [[FLAT.bar, 1000, 'step'], [END, 1000], [END + 1, 220, 'exp']]);
  climb(lead, 'cutoff', 2400, 7000, [G3, G4, G5, G6, G7], 'exp');
  climb(pad, 'cutoff', 900, 2600, [G2, G3, G4, G5, G6, G7], 'exp');
  climb(saws, 'cutoff', 2000, 5200, [G4, G5, G6, G7], 'exp');
});
