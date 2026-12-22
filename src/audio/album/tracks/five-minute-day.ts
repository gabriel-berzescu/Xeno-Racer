// Five-Minute Day: Goa trance for Xeno-Racer Vol. 2, side B. 144 BPM, on F, 177 bars and a tail of 5 s: 5:00 exactly, the length
// of the day it is about (a bar is 5/3 s: 177 bars are 295 s).
// Hyperion Ring, a habitat on an orbital ring at Saturn, six hundred years from now. Its day lasts five minutes and turns while
// you race: dawn, morning, noon, golden hour, dusk and night go by in a few laps, and then it is dawn again. The song is one such
// day: six hours of 28 bars (46.7 s), each with an instrument of its own, over one Goa engine that never stops (the kick, the
// rolling bass, the 303 in the dark hours and an arp in the bright ones), and nine bars of the next dawn.
//
// The light is the mode. The tonic is F all day; the scale over it brightens one note at a time until noon and darkens one note
// at a time until night, through the six modes in their order of brightness:
//   phrygian  F Gb Ab Bb C Db Eb   night
//   aeolian   F G  Ab Bb C Db Eb   first light and last light      (2: Gb to G)
//   dorian    F G  Ab Bb C D  Eb   sunrise and dusk                (6: Db to D)
//   mixolydian F G A  Bb C D  Eb   morning and low sun             (3: Ab to A, the sun is up)
//   ionian    F G  A  Bb C D  E    forenoon and golden hour        (7: Eb to E)
//   lydian    F G  A  B  C D  E    noon                            (4: Bb to B)
// Ten changes in a day and one more for the next dawn. Each is heard as three notes a semitone apart. In the morning half a
// note rises and so becomes the leading note of the one above it, and goes there: Gb G Ab, Db D Eb, Ab A Bb, Eb E F, Bb B C
// (the lifts). In the evening half a note sinks and leans on the one below: B Bb A, E Eb D, A Ab G, D Db C, G Gb F (the sighs).
// The instrument of the coming hour plays the old note in the two bars before the change, the new one on the first beat after.
//
// One theme all day (the hook, 8 bars; in eighths, in ionian here; every hour plays it in its own mode on its own instrument):
//   F - C - - D C Bb | C - - A G - - -      the fifth opens, a turn round it (6 5 4), and down by the third to the second: open
//   F - C - - D C Bb | C - - D E - F -      the same, and the climb 6 7 8 to the upper tonic
//   A' - - G' F' - E' - | F' - - E' C' - - -   the peak, the tenth (the third of the mode: major by day, minor by night), saved for here
//   D' - C' - Bb - A G | F - - - - - - -    the whole mode down the scale, and home
// Every note that changes is in it: 2 held at the end of the first line, 3 at the peak, 4 and 6 in the turn, 7 in the climb, and
// all five in a row in the seventh bar. So the same road is heard in six lights.
//
// Harmony. The roll stays on F under six bars of the tune; the seventh bar is the cadence, and each mode has its own, on the
// chord that only it has: lydian II (G), ionian IV V (Bb, C), mixolydian bVII (Eb), dorian IV (Bb major under an F minor tune),
// aeolian bVI bVII (Db, Eb), phrygian bII (Gb). At night the roll also steps to Gb wherever the chant holds Gb, so the flat
// second is never a ninth over the bass. Nobody plays block chords: the sky (a choir at dawn, a gated pad later) holds, half bar
// by half bar, those notes of the mode's seventh chord that no tune rubs (sky()), and the arp and the 303 drop the notes that
// would rub a tune, the sky or the roll (clear()).
//
// The day (bars). Every hour is 12 bars in its first mode (the change, 4 bars; the theme) and 16 in its second (the change, the
// theme again with something new, 4 bars towards the next hour); noon and night keep one mode for the whole hour.
//     0 dawn        aeolian. Two bars of night are left (the harp's figure F C F Gb C over the bell), then Gb rises to G. The harp
//                   has the theme, a choir on "oo" under it, the kick and the roll from bar 4.
//    12 sunrise     dorian. The harp in octaves, the choir opening to "ah", the 303 waking.
//    28 morning     mixolydian. The third rises: the flute, the arp, the full engine.
//    40 forenoon    ionian. The flute with cuts (birds), the harp in broken chords under it.
//    56 noon        lydian. The piano: the chord of G over F, the theme in octaves.
//    68 zenith      lydian. Four bars without the kick (the sun stands still: the piano in broken chords, sopranos, a harp
//                   glissando), then everything: the theme on the piano, the flute, the harp, the horns, the oud and the monks,
//                   in four octaves, and the bell strikes noon.
//    84 golden      ionian. Four french horns.
//    96 lowSun      mixolydian. The horns with trumpets an octave over them.
//   112 dusk        dorian. The third sinks: the oud, and the 303 comes back with the dark.
//   124 lastLight   aeolian. The oud in a tremolo, one horn far away with it.
//   140 night       phrygian. The bell, the wooden fish on the off-beats, monks who chant the theme and the 303 that hammers the
//                   same notes in sixteenths.
//   152 midnight    phrygian. The 303 alone over a hum, then the chant in octaves with the 303 an octave higher; the last two bars
//                   hang on Gb.
//   168 dawnAgain   aeolian. Gb rises to G: the first bars of the song again (the harp's figure, the choir, the roll creeping in),
//                   the first half of the theme, its climb 6 7 8 over bVI bVII, and the harp's open chord F C G: the next day
//                   has begun. The song ends as it began, so it can go round.
//
// Harmony check: CLASH=1, 2 and 3 print no clashes. Every mode but dorian and mixolydian has a note a semitone from F or C, so
// three things keep it so: the sky and the lines step aside (above); the night's 303 has its Gb only on a beat, where the roll is
// silent, and the monks hum Eb and Ab, the two notes of phrygian with no neighbour a semitone away; and the harp's Gb at the
// two ends of the song is damped when it ends, while the F and the C round it ring on.
//
// Probe:  ALBUM=1 ONLY=five-minute-day AUTOTRIM=1 SPEC=1 CLASH=1 npx vitest run tests/probes/album-render.test.ts
import { FLAG, Pattern, defineTrack, fx, noteToMidi, type ChannelHandle, type FluteOpts, type PianoOpts, type PluckOpts, type SynthOpts, type VoiceOpts } from '../song';

const TRIM = 2.4; // master trim in dB (AUTOTRIM=1)

type Mode = 'phrygian' | 'aeolian' | 'dorian' | 'mixolydian' | 'ionian' | 'lydian';
type Evt = Pattern['events'][number];
/** The root of the roll for one beat, or its three sixteenths one by one. */
type Root = string | [string, string, string];

/** Bars of note text joined with bar lines. */
const bars = (...b: string[]): string => b.join(' | ');
const rep = <T>(x: T, n: number): T[] => Array.from({ length: n }, () => x);

/** The semitones of each mode over its tonic. */
const SCALE: Record<Mode, number[]> = {
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  ionian: [0, 2, 4, 5, 7, 9, 11],
  lydian: [0, 2, 4, 6, 7, 9, 11],
};
const TONIC = 5; // F

/** Two notes that rub: a minor second or a minor ninth apart, also an octave or two wider; below C3 a major second too (mud). */
const RUB = [1, 13, 25, 37];
const rubs = (a: Evt, b: Evt, up = 0): boolean => {
  if (!(b.t < a.t + a.d - 1e-9 && a.t < b.t + b.d - 1e-9)) return false;
  const d = Math.abs(a.n - b.n);
  return RUB.includes(d) || (up > 0 && RUB.includes(Math.abs(a.n + up - b.n))) || (d === 2 && Math.min(a.n, b.n) < 48);
};
const pitched = (ps: Pattern[]): Evt[] => ps.flatMap((q) => q.events.filter((e) => e.part === ''));
/**
 * A counter-line that yields: `p` without the notes that would rub a note of `against` (all patterns start at the same bar).
 * `up` is the line's own octave layer, if its instrument has one (the arp's pluck sounds every note an octave higher too).
 */
const clear = (p: Pattern, against: Pattern[], up = 0): Pattern => {
  const others = pitched(against);
  const kept = p.filter((e) => e.part !== '' || !others.some((o) => rubs(e, o, up)));
  // a slide whose first note was dropped is a plain note
  return kept.map((e) => (e.f & FLAG.SLIDE && !kept.events.some((q) => q.t < e.t - 1e-9 && q.t + q.d > e.t - 0.06) ? { ...e, f: e.f & ~FLAG.SLIDE } : e));
};
/**
 * The sky: of the notes wished for in each half bar (in order of preference), the first `max` that no note of `against` rubs
 * in that half bar; each is held for as long as it stays.
 */
const sky = (wish: string[][], against: Pattern[], max = 3, vel = 0.8): Pattern => {
  const others = pitched(against);
  const free = (n: number, h: number): boolean => !others.some((o) => o.t < h * 2 + 2 - 1e-9 && h * 2 < o.t + o.d - 1e-9 && RUB.includes(Math.abs(o.n - n)));
  const chosen = wish.map((w, h) => w.map((x) => noteToMidi(x)).filter((n) => free(n, h)).slice(0, max));
  const ev: Evt[] = [];
  for (const n of new Set(chosen.flat())) {
    for (let h = 0; h < chosen.length; ) {
      if (!chosen[h].includes(n)) {
        h++;
        continue;
      }
      let j = h;
      while (j < chosen.length && chosen[j].includes(n)) j++;
      ev.push({ t: h * 2, d: (j - h) * 2 - 0.1, n, v: vel, f: 0, part: '' });
      h = j;
    }
  }
  return new Pattern(ev, wish.length * 2);
};
/** A grace: each note of `p` that starts on a beat named in `at` is begun on another note and reaches its own a thirty-second later, in a slide or a slur. */
const kan = (p: Pattern, at: [beat: number, from: string | number][]): Pattern => {
  const out = p.events.flatMap((e) => {
    const from = at.find(([b]) => Math.abs(b - e.t) < 1e-9);
    if (!from || e.d <= 0.25) return [e];
    const n = typeof from[1] === 'string' ? noteToMidi(from[1]) : e.n + from[1];
    return [{ ...e, n, d: 0.125 }, { ...e, t: e.t + 0.125, d: e.d - 0.125, f: (e.f & ~FLAG.ACCENT) | FLAG.SLIDE }];
  });
  return new Pattern(out, p.beats);
};
/** The flute's cut: the notes on the beats named begin on the note of the mode above them. */
const cut = (p: Pattern, mode: Mode, at: number[]): Pattern => {
  const up = (n: number): number => {
    for (let d = 1; d < 4; d++) if (SCALE[mode].includes((((n + d - TONIC) % 12) + 12) % 12)) return d;
    return 2;
  };
  return kan(p, p.events.filter((e) => at.some((b) => Math.abs(b - e.t) < 1e-9)).map((e) => [e.t, up(e.n)]));
};
/** The plectrum's tremolo: a note of a beat and more is struck again on every eighth for as long as it lasts (a slide becomes a stroke). */
const trem = (p: Pattern): Pattern => {
  const out: Evt[] = [];
  for (const e of p.events) {
    const n = e.d < 0.95 ? 1 : Math.max(1, Math.round(e.d / 0.5));
    if (n === 1) out.push(e);
    else for (let k = 0; k < n; k++) out.push({ ...e, t: e.t + k * 0.5, d: k === n - 1 ? e.d - k * 0.5 : 0.44, v: Math.min(1, e.v * (k === 0 ? 1 : k % 2 ? 0.78 : 0.88)), f: k === 0 ? e.f & ~FLAG.SLIDE : 0 });
  }
  return new Pattern(out, p.beats);
};
/** The 303's way with a tune: every note struck again on the sixteenths of `mask` for as long as it lasts, an accent where it begins. */
const chop = (p: Pattern, mask: string): Pattern => {
  const out: Evt[] = [];
  for (const e of p.events) {
    const from = Math.round(e.t * 4);
    const n = Math.max(1, Math.round(e.d * 4));
    for (let k = 0; k < n; k++) {
      if (k > 0 && mask[(from + k) % mask.length] !== 'x') continue;
      out.push({ ...e, t: (from + k) / 4, d: 0.2, v: k === 0 ? 1 : 0.72, f: k === 0 ? FLAG.ACCENT : 0 });
    }
  }
  return new Pattern(out, p.beats);
};

// ── the theme, in degrees of the mode, as each instrument phrases it ────────────────────────────────────────────────────
const TH = {
  // plucked and struck: every note a stroke
  harp: [
    '1! - - - 5 - - - - - 6 - 5 - 4 -',
    '5 - - - - - 3 - 2 - - - - - . .',
    '1! - - - 5 - - - - - 6 - 5 - 4 -',
    '5 - - - - - 6 - 7 - - - 8 - - -',
    '3+! - - - - - 2+ - 8 - - - 7 - - -',
    '8 - - - - - 7 - 5 - - - - - . .',
    '6 - - - 5 - - - 4 - - - 3 - 2 -',
    '1! - - - - - - - - - - - . . . .',
  ],
  // blown: tongued where a phrase starts, slurred (~) inside it, a breath after every second bar
  flute: [
    '1 - - - 5 - - - - - 6~ - 5~ - 4~ -',
    '5~ - - - - - 3 - 2~ - - - . . . .',
    '1 - - - 5 - - - - - 6~ - 5~ - 4~ -',
    '5~ - - - - - 6 - 7~ - - - 8~ - - .',
    '3+! - - - - - 2+~ - 8~ - - - 7 - - -',
    '8~ - - - - - 7~ - 5~ - - - . . . .',
    '6 - - - 5~ - - - 4 - - - 3~ - 2~ -',
    '1~ - - - - - - - - - . . . . . .',
  ],
  // the horns: every note tongued, the ends of the phrases short so that the section breathes
  horns: [
    '1! - - - 5 - - - - - 6 - 5 - 4 -',
    '5 - - - - - 3 - 2 - - - . . . .',
    '1 - - - 5 - - - - - 6 - 5 - 4 -',
    '5 - - - - - 6 - 7 - - - 8 - - .',
    '3+! - - - - - 2+ - 8 - - - 7 - - -',
    '8 - - - - - 7 - 5 - - - . . . .',
    '6 - - - 5 - - - 4 - - - 3 - 2 -',
    '1! - - - - - - - - - . . . . . .',
  ],
  // the oud: one string, slides (~) along it
  oud: [
    '1! - - - 5 - - - - - 6 - 5~ - 4 -',
    '5 - - - - - 3 - 2~ - - - - - . .',
    '1! - - - 5 - - - - - 6 - 5~ - 4 -',
    '5 - - - - - 6 - 7 - - - 8~ - - -',
    '3+! - - - - - 2+ - 8~ - - - 7 - - -',
    '8 - - - - - 7~ - 5 - - - - - . .',
    '6! - - - 5~ - - - 4 - - - 3 - 2~ -',
    '1 - - - - - - - - - - - . . . .',
  ],
  // the chant: a vowel to a note
  monks: [
    '1{oh} - - - 5{ah} - - - - - 6{oh} - 5{ah} - 4{oo} -',
    '5{ah} - - - - - 3{oh} - 2{oo} - - - - - . .',
    '1{oh} - - - 5{ah} - - - - - 6{oh} - 5{ah} - 4{oo} -',
    '5{ah} - - - - - 6{oh} - 7{eh} - - - 8{ah} - - .',
    '3+{ah}! - - - - - 2+{oh} - 8{ah} - - - 7{oh} - - -',
    '8{ah} - - - - - 7{oh} - 5{oo} - - - . . . .',
    '6{oh} - - - 5{ah} - - - 4{oh} - - - 3{oo} - 2{oh} -',
    '1{oo} - - - - - - - - - - - . . . .',
  ],
};
/** The cadence, the theme's seventh bar: the roots of the roll, beat by beat. */
const CAD: Record<Mode, string[]> = {
  lydian: ['G1', 'G1', 'G1', 'G1'], //         II
  ionian: ['Bb1', 'Bb1', 'C2', 'C2'], //       IV V
  mixolydian: ['Eb2', 'Eb2', 'Eb2', 'Eb2'], // bVII
  dorian: ['Bb1', 'Bb1', 'Bb1', 'Bb1'], //     IV
  aeolian: ['Db2', 'Db2', 'Eb2', 'Eb2'], //    bVI bVII
  phrygian: ['Gb1', 'Gb1', 'Gb1', 'Gb1'], //   bII
};
/** What the sky wishes for: the mode's seventh chord, under the tune (`below`) or over it (`above`), and the chords of the cadence bar's two halves. */
const WISH: Record<Mode, { below: string[]; above: string[]; cadBelow: string[][]; cadAbove: string[][] }> = {
  lydian: { below: ['F3', 'C4', 'A4', 'E4'], above: ['C5', 'E5', 'A5'], cadBelow: [['G3', 'D4', 'B4'], ['G3', 'D4', 'B4']], cadAbove: [['D5', 'G5', 'B5'], ['D5', 'G5', 'B5']] },
  ionian: { below: ['F3', 'C4', 'A4', 'E4'], above: ['C5', 'E5', 'A5'], cadBelow: [['F3', 'Bb3', 'D4'], ['G3', 'C4', 'E4']], cadAbove: [['D5', 'F5', 'Bb5'], ['C5', 'E5', 'G5']] },
  mixolydian: { below: ['F3', 'C4', 'A4', 'Eb4'], above: ['C5', 'Eb5', 'A5'], cadBelow: [['G3', 'Bb3', 'Eb4'], ['G3', 'Bb3', 'Eb4']], cadAbove: [['Bb4', 'Eb5', 'G5'], ['Bb4', 'Eb5', 'G5']] },
  dorian: { below: ['F3', 'Ab3', 'C4', 'Eb4'], above: ['C5', 'Eb5', 'Ab5'], cadBelow: [['F3', 'Bb3', 'D4'], ['F3', 'Bb3', 'D4']], cadAbove: [['D5', 'F5', 'Bb5'], ['D5', 'F5', 'Bb5']] },
  aeolian: { below: ['F3', 'Ab3', 'C4', 'Eb4'], above: ['C5', 'Eb5', 'Ab5'], cadBelow: [['F3', 'Ab3', 'Db4'], ['Eb3', 'Bb3', 'Eb4']], cadAbove: [['Db5', 'F5', 'Ab5'], ['Eb5', 'G5', 'Bb5']] },
  phrygian: { below: ['F3', 'Ab3', 'C4', 'Eb4'], above: ['C5', 'Eb5', 'Ab5'], cadBelow: [['Gb3', 'Bb3', 'Db4'], ['Gb3', 'Bb3', 'Db4']], cadAbove: [['Db5', 'Gb5', 'Bb5'], ['Db5', 'Gb5', 'Bb5']] },
};

// ── the engine's lines, in degrees (the tonic in octave 4 for the arp, 2 for the 303) ───────────────────────────────────
// the arp: every other note is the tonic or the fifth, the two that never move; the notes between them are the mode
const ARP = ['8 5 3 5 8 5 2+ 8 3+ 8 5 8 7 5 6 5', '8 5 4 5 8 5 2+ 8 4+ 3+ 8 5 7 5 6 5'];
const ACID = {
  a: '1 . 8! 1 2 3~ 1 . 1 1 5! . 7- 1~ 2 1!',
  b: '1 8! 1 . 2 2+!~ 1 7- 1 . 3 5~ 6 5 . 1!',
  c: '8! 1 8 2+~ 8 . 5! 1 8 3+~ 2+ 8 . 7! 8~ 5',
  up: '1 . 8! 1 2 3~ 1 . 5 5 8! . 7 8~ 2+ 3+!',
  // the night's lines: the flat second only on a beat, with the kick, where the roll is silent (a sixteenth later it has fallen to F)
  n1: '1 . 8! 1 . 1 5~ . 2! 1 . 1 3! 1 7- 1',
  n2: '8! 1 8 . 2+! 8 5 1 8! . 7 8~ 2+! 8~ 5 1',
  n3: '2! 1 8 1 . 8! 6 5~ 1 . 1 8! 2+! 8 5 1',
  nup: '1 . 8! 1 2! 1 5 . 8 8 3+! . 2+! 8~ 3+ 8!',
  // on Gb, for the two bars that hang there: its major chord
  hang: '2 . 2+! 2 4 6~ 2 . 2 2 6! . 4 6~ 2+ 2+!',
};

// ── patches ─────────────────────────────────────────────────────────────────────────────────────────────────────────
/** The harp, with a harder finger; a note of the tune stops when it ends, the figures and the chords ring ({ring}). */
const HARP: PluckOpts = { preset: 'harp', ring: false, releaseDamp: 0.3, brightness: 0.7, hardness: 0.88 };
const FLUTE: FluteOpts = { preset: 'concert-flute', glide: 0.08 };
const GRAND: PianoOpts = { preset: 'grand', hardness: 0.65, brightness: 0.7 };
/** The oud, played near the bridge with a quick slide (an eighth of this song is 0.21 s). */
const OUD: PluckOpts = { preset: 'oud', glide: 0.09, brightness: 0.7, hardness: 0.92, position: 0.11, thump: 0.3 };
/** The monks, with an attack short enough for the chant's eighths. */
const MONKS: VoiceOpts = { preset: 'monks', attack: 0.1, release: 0.45, tension: 0.6 };
/** The sky: the supersaw pad without its sub-octave saws, quick enough to change every half bar. */
const SKY: SynthOpts = { preset: 'supersaw-pad', layers: [{ wave: 'saw', unison: 4 }], cutoff: 2200, attack: 0.15, release: 0.5 };

export default defineTrack({ id: 'five-minute-day', title: 'Five-Minute Day', genre: 'Goa trance', bpm: 144, bars: 177, tail: 5, album: 2, side: 'B', track: 5 }, (s) => {
  s.key('F', 'aeolian');
  const S = s.sections({ dawn: 12, sunrise: 16, morning: 12, forenoon: 16, noon: 12, zenith: 16, golden: 12, lowSun: 16, dusk: 12, lastLight: 16, night: 12, midnight: 16, dawnAgain: 9 });

  // ── instruments ───────────────────────────────────────────────────────────────────────────────────────────────────
  // the engine
  const kick = s.kick('psy-kick', { gain: -3 });
  const bass = s.synth('psy-bass', { name: 'bass', gain: -6, duck: 1 });
  const acid = s.acid('goa-acid', { name: 'acid', gain: -12, pan: 0.14, delay: 0.18, reverb: 0.05 });
  const arp = s.synth('trance-pluck', { name: 'arp', gain: -7, pan: 0.2, width: 1.5, delay: 0.25, reverb: 0.15, duck: 0.3, fx: [fx.filter({ mode: 'lp', cutoff: 2400, res: 1.1 })] });
  const pad = s.synth(SKY, { name: 'sky', gain: -10, duck: 0.6, reverb: 0.35, hp: 200, fx: [fx.gate({ pattern: 'x.xx.x.xx.xx.x.x' }), fx.chorus({ rate: 0.25, depth: 4 })] });
  const chat = s.hat('tight-hat', { name: 'chat', gain: -14, pan: 0.25 });
  const ohat = s.hat('closed-hat', { name: 'ohat', gain: -12, pan: -0.18 });
  const shaker = s.perc('shaker', { name: 'shaker', gain: -17, pan: -0.35 });
  const clap = s.clap('clap', { gain: -11, reverb: 0.15, pan: 0.05 });
  const crash = s.cymbal('crash', { gain: -10, reverb: 0.2 });
  const swell = s.cymbal('reverse-crash', { name: 'swell', gain: -12 });
  const riser = s.riser('riser', { gain: -17 });
  const boom = s.impact('impact', { name: 'boom', gain: -7, reverb: 0.25 });
  // the hours
  const harp = s.pluck(HARP, { name: 'harp', gain: 1.5, reverb: 0.28, delay: 0.12, hp: 90, eqMid: 2.5, eqMidFreq: 2400, eqMidQ: 0.8, comp: { threshold: -20, ratio: 2.5, attack: 0.01, release: 0.15, makeup: 2 } });
  const choir = s.voice({ preset: 'choir-ooh', singers: 3, attack: 0.3, release: 0.8 }, { name: 'choir', gain: -7, reverb: 0.4, duck: 0.3, hp: 140, eqMid: 4, eqMidFreq: 2800, eqMidQ: 0.8, eqHigh: 3 });
  const flute = s.flute(FLUTE, { name: 'flute', gain: -4, reverb: 0.3, delay: 0.15, hp: 250, pan: -0.1 });
  const piano = s.piano(GRAND, { name: 'piano', gain: -5, reverb: 0.22, hp: 45 });
  const high = s.voice({ preset: 'choir-high', attack: 0.3, release: 1.2, tension: 0.7 }, { name: 'sopranos', gain: -7, reverb: 0.45, hp: 200, eqMid: 4, eqMidFreq: 2800, eqMidQ: 0.8 });
  const horns = s.brass({ preset: 'horns-epic', bright: 1.6 }, { name: 'horns', gain: -1.5, reverb: 0.3, hp: 120 });
  const tpts = s.brass('trumpet-section', { name: 'trumpets', gain: -4, pan: 0.1, reverb: 0.25, hp: 200 });
  const far = s.brass({ preset: 'french-horn', bright: 1.3 }, { name: 'far', gain: -7, pan: -0.2, reverb: 0.5, delay: 0.18, hp: 120 });
  const oud = s.pluck(OUD, { name: 'oud', gain: 1.5, reverb: 0.2, delay: 0.1, hp: 90, eqMid: 3, eqMidFreq: 1600, eqMidQ: 0.9, comp: { threshold: -22, ratio: 2.5, attack: 0.012, release: 0.14, makeup: 2 } });
  const monks = s.voice(MONKS, { name: 'monks', gain: -5, reverb: 0.3, duck: 0.2, hp: 80, eqMid: 4, eqMidFreq: 2600, eqMidQ: 0.8 });
  // the temple: the great bell on F (its hum is G2 as built), the finger cymbals on F, the bowl on the tonic, the wooden fish
  const temple = s.worldKit({ preset: 'temple', 'bell.tune': -2, 'chime.tune': 1, 'mokugyo.pan': 0.2 }, { name: 'temple', gain: -8, reverb: 0.3 });
  // hands, not a sequencer
  harp.groove({ humanize: { time: 2, vel: 0.06 } });
  oud.groove({ humanize: { time: 2, vel: 0.05 } });
  piano.groove({ humanize: { time: 2, vel: 0.05 } });

  // ── tools that need the song ──────────────────────────────────────────────────────────────────────────────────────
  /** Degrees of F in a mode (a list is bars), the tonic in octave `oct`. */
  const D = (mode: Mode, text: string | string[], oct: number, opts: { vel?: number; gate?: number; art?: string } = {}): Pattern => {
    s.key('F', mode);
    return s.degrees(typeof text === 'string' ? text : bars(...text), { oct, ...opts });
  };
  /** The theme as `who` phrases it; `last` is another eighth bar (the way into a change of light). */
  const tune = (who: keyof typeof TH, mode: Mode, oct: number, last?: string, opts: { vel?: number; gate?: number } = {}): Pattern => D(mode, last ? [...TH[who].slice(0, 7), last] : TH[who], oct, opts);
  /** The roll: the three sixteenths after each kick, a root to a beat. */
  const roll = (roots: Root[]): Pattern => {
    const b = s.pattern(roots.length / 4);
    roots.forEach((r, i) => [0, 1, 2].forEach((k) => b.note(i + 0.25 * (k + 1), typeof r === 'string' ? r : r[k], 0.22, 0.8)));
    return b.done();
  };
  const TURN: Root[] = [['F1', 'F1', 'F2'], ['F1', 'F2', 'F2']]; // the last two beats of a phrase: the octave
  /** The roots under `n` bars of pedal, with the turn at the end. */
  const pedal = (n: number): Root[] => [...rep<Root>('F1', n * 4 - 2), ...TURN];
  /** The roots under the theme: the pedal, the mode's cadence in the seventh bar; at night Gb under the chant's Gb. */
  const themeRoots = (mode: Mode): Root[] => {
    const r = pedal(8);
    CAD[mode].forEach((x, i) => (r[24 + i] = x));
    if (mode === 'phrygian') r[6] = r[7] = r[17] = 'Gb1';
    return r;
  };
  /** The sky's wishes under (or over) the theme, half bar by half bar. */
  const themeWish = (mode: Mode, where: 'below' | 'above'): string[][] => {
    const w = rep(WISH[mode][where], 16);
    const cad = where === 'below' ? WISH[mode].cadBelow : WISH[mode].cadAbove;
    w[12] = cad[0];
    w[13] = cad[1];
    if (mode === 'phrygian') w[3] = cad[0];
    return w;
  };
  const arpOf = (mode: Mode, n: number): Pattern => D(mode, ARP, 4, { vel: 0.7 }).over(n * 4);
  const acidOf = (mode: Mode, which: (keyof typeof ACID)[]): Pattern => D(mode, which.map((k) => ACID[k]), 2);
  /**
   * What lies under the tunes of a block of `n` bars at `bar`: the roll on `roots`, the sky (on the pad, or on the channel given)
   * and the lines that step aside (the arp, the 303). Returns the sky, for whoever must mind it.
   */
  const under = (bar: number, n: number, tunes: Pattern[], o: { roots?: Root[] | null; wish?: string[][] | null; on?: ChannelHandle; max?: number; arp?: Pattern | null; acid?: Pattern | null }): Pattern[] => {
    const frame = [...tunes];
    if (o.roots) {
      const r = roll(o.roots);
      bass.play(r, bar, n);
      frame.push(r);
    }
    if (o.wish) {
      const sk = sky(o.wish, frame, o.max ?? 3);
      if (sk.events.length) (o.on ?? pad).play(sk, bar, n);
      frame.push(sk);
    }
    if (o.arp) {
      const a = clear(o.arp.over(n * 4), frame, 12);
      if (a.events.length) arp.play(a, bar, n);
    }
    if (o.acid) {
      const a = clear(o.acid.over(n * 4), frame);
      if (a.events.length) acid.play(a, bar, n);
    }
    return frame;
  };

  // ── drums of the engine ───────────────────────────────────────────────────────────────────────────────────────────
  const four = s.hits('X...X...X...X...');
  const fourEnd = s.hits('X...X...X.......'); // the last beat left out: a breath before the hour
  const tick = s.hits('.x.x.x.x.x.x.x.x');
  const tickG = s.hits('.x.g.x.g.x.g.x.g');
  const offHat = s.hits('..o...o...o...o.');
  const offHatAcc = s.hits('..O...o...O...o.');
  const shake = s.hits('xgxgxgxgxgxgxgxg');
  const backbeat = s.hits('....X.......X...');
  const fillHat = s.hits('........x.x.x.xx'); // with the ticks: sixteenths through the last two beats of a phrase
  const clapRoll = s.hits('....x.......x.x.|..x.x.x.x.xxxxxx');
  const fish = s.drums({ mokugyo: '..x...x...x...x.|..x...x...x..gx.' }); // the wooden fish where the open hat was
  /** `n` bars of the kit from `bar`: the kick (its last bar without its last beat when `breath`), and the layers asked for. */
  const kit = (bar: number, n: number, o: { kick?: boolean; breath?: boolean; tick?: 'x' | 'g'; hat?: 'o' | 'O'; shaker?: boolean; clap?: boolean; fish?: boolean }): void => {
    if (o.kick !== false) {
      if (o.breath) {
        if (n > 1) kick.play(four, bar, n - 1);
        kick.play(fourEnd, bar + n - 1, 1);
      } else kick.play(four, bar, n);
    }
    if (o.tick) chat.play(o.tick === 'x' ? tick : tickG, bar, n);
    if (o.tick === 'x' && n === 8) chat.play(fillHat, bar + 7, 1, { vel: 0.8 }); // the end of a theme
    if (o.hat) ohat.play(o.hat === 'O' ? offHatAcc : offHat, bar, n);
    if (o.shaker) shaker.play(shake, bar, n);
    if (o.clap) clap.play(backbeat, bar, n);
    if (o.fish) temple.play(fish, bar, n);
  };
  /** The hour strikes: a boom and a crash on the first beat, a reverse crash into it. */
  const strike = (bar: number, vel = 1): void => {
    boom.hit(bar, '', vel);
    crash.hit(bar, '', vel);
    if (bar > 0) swell.note(bar - 1, 'A3', 4, 0.8 * vel);
  };

  // ── dawn (0-12), aeolian ──────────────────────────────────────────────────────────────────────────────────────────
  // the figure: F C F and the second over them, up to the fifth and back. Two bars of it with the night's Gb, then Gb is G;
  // the lift ends on Ab, the third of the dawn
  // (F and C ring on; the Gb is damped when it ends, so it colours the chord and does not lie in it as a cluster)
  const FIG_NIGHT = 'F3{ring} - C4{ring} - F4{ring} - Gb4! - C5{ring} - Gb4 - F4{ring} - C4{ring} -';
  const FIG_DAWN = 'F3! - C4 - F4 - G4! - C5 - G4 - F4 - C4 -';
  const FIG_LIFT = 'F3 - C4 - F4 - G4 - Ab4! - - - G4 - C4 -';
  const figNight = s.notes(bars(FIG_NIGHT, 'F3{ring} - C4{ring} - F4{ring} - Gb4! - C5{ring} - Gb4 - F4{ring} - Gb4 -'), { vel: 0.75 });
  const figDawn = s.notes(bars(FIG_DAWN, FIG_LIFT), { art: 'ring', vel: 0.8 });
  temple.play(s.drums({ bell: 'X...............|................|................|................', bowl: '................|................|x...............|................', chime: '................|................|........x.......|................' }), 0, 4);
  harp.play(figNight, 0, 2);
  harp.play(figDawn, 2, 2);
  choir.play(s.notes('[F3,C4]:32', { gate: 1 }), 2, 2);
  shaker.play(shake, 2, 2);
  bass.play(roll(pedal(2)), 2, 2);
  swell.note(3, 'A3', 4, 0.8);
  // the theme, on the harp; its last bar turns to Db, the note that is about to rise
  {
    const t = tune('harp', 'aeolian', 4, '1! - - - - - - - 6 - - - 6 - 6 -');
    harp.play(t, 4, 8);
    under(4, 8, [t], { roots: themeRoots('aeolian'), wish: themeWish('aeolian', 'below'), on: choir });
    kit(4, 8, { tick: 'g', shaker: true });
    boom.hit(4, '', 0.7);
    temple.play(s.drums({ bowl: 'x...............|................|................|................', chime: '................|................|................|............x...' }), 4, 8);
  }

  // ── sunrise (12-28), dorian: Db D Eb ──────────────────────────────────────────────────────────────────────────────
  {
    // the change: D, three times, and on to Eb; the figure with the new sixth on top (F minor with D: the dorian chord)
    const y = s.notes(bars(
      'D5! - - - D5 - - - D5 - - - Eb5 - - -',
      'F3{ring} - C4{ring} - F4{ring} - Ab4{ring} - D5!{ring} - Ab4{ring} - F4{ring} - C4{ring} -',
      'F3{ring} - C4{ring} - F4{ring} - Ab4{ring} - D5!{ring} - Eb5 - F5 - - -',
      '. . . . . . . . C5 - - - D5 - Eb5 -',
    ));
    harp.play(y, 12, 4);
    under(12, 4, [y], { roots: pedal(4), wish: rep(WISH.dorian.below, 8), on: choir, acid: acidOf('dorian', ['a', 'b', 'a', 'up']) });
    kit(12, 4, { tick: 'g', hat: 'o', shaker: true });
    crash.hit(12, '', 0.8);
    // the theme in octaves, the upper one lighter
    const t = tune('harp', 'dorian', 4);
    const t8 = tune('harp', 'dorian', 5, undefined, { vel: 0.6 });
    harp.play(t, 16, 8);
    harp.play(t8, 16, 8);
    under(16, 8, [t, t8], { roots: themeRoots('dorian'), wish: themeWish('dorian', 'below'), on: choir, acid: acidOf('dorian', ['a', 'b', 'a', 'c', 'a', 'b', 'a', 'up']) });
    kit(16, 8, { tick: 'x', hat: 'o', shaker: true });
    clap.play(backbeat, 20, 4);
    crash.hit(16, '', 0.9);
    temple.play(s.drums({ chime: '................|................|................|............x...' }), 16, 8);
    // towards the morning: the figure dies away, the flute comes in on Ab, the third that is about to rise
    const z = s.notes(bars('F3 - C4 - F4 - Ab4 - D5 - Ab4 - F4 - C4 -', 'F3 - C4 - F4 - Ab4 - D5 - Ab4 - F4 - - -', '. . . . . . . . . . . . . . . .', '. . . . . . . . . . . . . . . .'), { art: 'ring', vel: 0.65 });
    const zf = s.notes(bars('. . . . . . . . . . . . . . . .', '. . . . . . . . . . . . . . . .', 'Ab5 - - - - - - - - - - - G5~ - Ab5~ -', '- - - - - - - - - - - - - - - -'));
    harp.play(z, 24, 2);
    flute.play(zf, 24, 4);
    under(24, 4, [z, zf], { roots: pedal(4), wish: rep(WISH.dorian.below, 8), on: choir, acid: acidOf('dorian', ['a', 'b', 'c', 'up']) });
    kit(24, 2, { tick: 'x', hat: 'o', shaker: true, clap: true });
    kit(26, 2, { breath: true, tick: 'x', shaker: true }); // lighter for two bars: the morning lands
    riser.hit(26, '', 0.8, 0, 8);
  }

  // ── morning (28-40), mixolydian: Ab A Bb ──────────────────────────────────────────────────────────────────────────
  {
    strike(28);
    // the third rises, and goes on to Bb and C; then the flute calls on the major chord and comes down through the seventh
    const x = s.notes(bars(
      'A5~ - - - - - - - - - - - Bb5~ - - -',
      'C6~ - - - - - - - - - . . . . . .',
      'F5 - A5~ - C6~ - A5 - C6~ - F6~ - - - - -',
      'Eb6 - - - D6~ - C6~ - A5 - G5~ - . . . .',
    ));
    flute.play(x, 28, 4);
    harp.play(s.notes('[F3,C4,F4,A4,C5]!{ring}:8 . . . . . . . .'), 28, 1); // the harp's last chord has the new third
    under(28, 4, [x], { roots: pedal(4), wish: rep(WISH.mixolydian.below, 8), arp: arpOf('mixolydian', 4) });
    kit(28, 4, { tick: 'x', hat: 'O', shaker: true });
    const t = tune('flute', 'mixolydian', 5, '1~ - - - - - - - . . . . 7 - - -'); // its last bar reaches up to Eb, the seventh that is about to rise
    flute.play(t, 32, 8);
    under(32, 8, [t], { roots: themeRoots('mixolydian'), wish: themeWish('mixolydian', 'below'), arp: arpOf('mixolydian', 8) });
    kit(32, 8, { tick: 'x', hat: 'O', shaker: true, clap: true });
    crash.hit(32, '', 0.9);
  }

  // ── forenoon (40-56), ionian: Eb E F ──────────────────────────────────────────────────────────────────────────────
  {
    // the leading note is found, and the flute says it again and again: E F
    const y = s.notes(bars(
      'E6~ - - - - - - - - - - - F6~ - - -',
      '- - - - - - - - . . . . . . . .',
      'C6 - E6~ - F6~ - - - C6 - E6~ - F6~ - - -',
      'A5 - C6~ - E6~ - F6~ - - - . . . . . .',
    ));
    flute.play(y, 40, 4);
    under(40, 4, [y], { roots: pedal(4), wish: rep(WISH.ionian.below, 8), arp: arpOf('ionian', 4) });
    kit(40, 4, { tick: 'x', hat: 'O', shaker: true });
    crash.hit(40, '', 0.8);
    // the theme with cuts (each begins on the note above), the harp in broken chords under it
    const t = cut(tune('flute', 'ionian', 5), 'ionian', [1, 9, 15, 20]);
    const broken = clear(
      s.notes(bars(...rep('F3 - C4 - F4 - A4 - C5 - A4 - F4 - C4 -', 6), 'Bb3 - F4 - Bb4 - D5 - C4 - G4 - C5 - E5 -', 'F3 - C4 - F4 - A4 - C5 - - - . . . .'), { vel: 0.6, art: 'ring' }),
      [t],
    );
    flute.play(t, 44, 8);
    harp.play(broken, 44, 8);
    under(44, 8, [t, broken], { roots: themeRoots('ionian'), wish: themeWish('ionian', 'below'), arp: arpOf('ionian', 8) });
    kit(44, 8, { tick: 'x', hat: 'O', shaker: true, clap: true });
    crash.hit(44, '', 0.9);
    // towards noon: the flute comes down, and the piano hammers Bb, the fourth that is about to rise
    const zf = s.notes(bars('F6 - E6~ - C6~ - A5 - C6 - A5~ - F5~ - - -', '. . . . . . . . . . . . . . . .', '. . . . . . . . . . . . . . . .', '. . . . . . . . . . . . . . . .'));
    const zp = s.pattern(4);
    for (let i = 0; i < 16; i++) zp.chord(8 + i * 0.5, ['Bb4', 'Bb5'], 0.4, 0.3 + 0.028 * i);
    const zpP = zp.done();
    flute.play(zf, 52, 1);
    piano.play(zpP, 52, 4);
    under(52, 4, [zf, zpP], { roots: pedal(4), wish: rep(WISH.ionian.below, 8), arp: arpOf('ionian', 4) });
    kit(52, 3, { tick: 'x', hat: 'O', shaker: true });
    kit(55, 1, { breath: true, tick: 'x', shaker: true });
    clap.play(clapRoll, 54, 2, { vel: 0.6 });
    riser.hit(54, '', 0.6, 0, 8);
  }

  // ── noon (56-68), lydian: Bb B C ──────────────────────────────────────────────────────────────────────────────────
  // the lydian chord: G major over F, in a rhythm of threes; the left hand has the fifth F C
  const STAB = '[G4,B4,D5] . . [G4,B4,D5] . . [G4,B4,D5] . . . [A4,C5,E5] . . [G4,B4,D5] . .';
  const LEFT = '[F2,C3]! . . . . . . . . . [F2,C3] . . . . .';
  {
    strike(56);
    const x = s.notes(bars('[B4,B5]! - - - - - - - - - - - [C5,C6] - - -', STAB, STAB, '[G4,B4,D5] . . [G4,B4,D5] . . [G4,B4,D5] . C5 - D5 - E5 - . .'));
    const xl = s.notes(bars(LEFT, LEFT, LEFT, LEFT), { vel: 0.7 });
    piano.play(x, 56, 4);
    piano.play(xl, 56, 4);
    under(56, 4, [x, xl], { roots: pedal(4), wish: rep(WISH.lydian.below, 8), arp: arpOf('lydian', 4) });
    kit(56, 4, { tick: 'x', hat: 'O', shaker: true });
    // the theme in octaves; the left hand on the first beat of each bar, on G in the cadence
    const t = tune('harp', 'lydian', 4);
    const t8 = tune('harp', 'lydian', 5);
    const tl = s.notes(bars(...rep('[F2,C3] . . . . . . . . . . . . . . .', 6), '[G2,D3] . . . . . . . . . . . . . . .', '[F2,C3] . . . . . . . . . . . . . . .'), { vel: 0.75 });
    for (const p of [t, t8, tl]) piano.play(p, 60, 8);
    under(60, 8, [t, t8, tl], { roots: themeRoots('lydian'), wish: themeWish('lydian', 'below'), arp: arpOf('lydian', 8) });
    kit(60, 8, { tick: 'x', hat: 'O', shaker: true, clap: true });
    crash.hit(60, '', 1);
  }

  // ── zenith (68-84), lydian ────────────────────────────────────────────────────────────────────────────────────────
  {
    // the sun stands still: no kick. The piano in broken chords with the pedal (F, G over F, A minor over F), sopranos on
    // E G B (the chord of the sharp fourth, over F), the flute floating down, a harp glissando into the noon bell
    const y = s.notes(bars(
      'F2 C3 F3 A3 C4 E4 G4 B4 C5 B4 G4 E4 C4 A3 F3 C3',
      'F2 C3 G3 B3 D4 G4 B4 D5 E5 D5 B4 G4 D4 B3 G3 C3',
      'F2 C3 F3 A3 C4 E4 A4 C5 E5 C5 A4 E4 C4 A3 F3 C3',
      'F2 C3 G3 B3 D4 G4 B4 D5 G5 B5 D6 . . . . .',
    ), { vel: 0.7 });
    const yf = s.notes(bars('E6 - - - - - - - - - - - - - - -', 'D6~ - - - - - - - B5~ - - - - - - -', 'A5~ - - - - - - - - - . . . . . .', '. . . . . . . . . . . . . . . .'));
    const yh = s.notes('[E5,G5,B5]:44 . . . . . . . . . . . . . . . . . . . .', { gate: 1 });
    const gliss = s.notes('. . . . F4 G4 A4 B4 C5 D5 E5 F5 G5 A5 B5 D6', { art: 'ring', vel: 0.75 });
    piano.play(y, 68, 4);
    flute.play(yf, 68, 4);
    high.play(yh, 68, 4);
    harp.play(gliss, 71, 1);
    bass.play(roll(pedal(4)), 68, 4);
    kit(68, 4, { kick: false, tick: 'g', shaker: true });
    riser.hit(68, '', 0.9, 0, 16);
    clap.play(clapRoll, 70, 2);
    // noon: everything has the theme. The piano in octaves, the flute and the harp on its upper octave, the horns and the oud
    // an octave under it, the monks an octave under them; the bell strikes
    strike(72);
    temple.play(s.drums({ bell: 'X...............|................|................|................' }), 72, 8);
    const t = tune('harp', 'lydian', 4);
    const t8 = tune('harp', 'lydian', 5);
    const tf = tune('flute', 'lydian', 5);
    const th = tune('horns', 'lydian', 3);
    const to = tune('oud', 'lydian', 3);
    const tm = tune('monks', 'lydian', 2);
    const tl = s.notes(bars(...rep('[F2,C3] . . . . . . . . . . . . . . .', 6), '[G2,D3] . . . . . . . . . . . . . . .', '[F2,C3] . . . . . . . . . . . . . . .'), { vel: 0.75 });
    for (const p of [t, t8, tl]) piano.play(p, 72, 8);
    flute.play(tf, 72, 8);
    harp.play(t8, 72, 8);
    horns.play(th, 72, 8);
    oud.play(to, 72, 8);
    monks.play(tm, 72, 8);
    under(72, 8, [t, t8, tl, tf, th, to, tm], { roots: themeRoots('lydian'), wish: themeWish('lydian', 'below'), arp: arpOf('lydian', 8) });
    kit(72, 8, { tick: 'x', hat: 'O', shaker: true, clap: true });
    crash.hit(76, '', 0.9);
    // towards the golden hour: the piano's chord again, and the horns come in on B, the fourth that is about to sink
    const zl = s.notes(bars(LEFT, LEFT, LEFT, LEFT), { vel: 0.65 });
    const zh = s.notes(bars('. . . . . . . . . . . . . . . .', '. . . . . . . . . . . . . . . .', 'B4 - - - - - - - - - - - - - - -', '- - - - - - - - - - - - - - - -'), { vel: 0.7 });
    const z = clear(s.notes(bars(STAB, STAB, STAB, STAB), { vel: 0.7 }), [zh]); // the chord of A minor gives up its C under the horns' B
    piano.play(z, 80, 4);
    piano.play(zl, 80, 4);
    horns.play(zh, 80, 4);
    under(80, 4, [z, zl, zh], { roots: pedal(4), wish: rep(WISH.lydian.below, 8), arp: arpOf('lydian', 4) });
    kit(80, 4, { breath: true, tick: 'x', hat: 'O', shaker: true });
  }

  // ── golden (84-96), ionian: B Bb A ────────────────────────────────────────────────────────────────────────────────
  {
    crash.hit(84, '', 0.9);
    swell.note(83, 'A3', 4, 0.7);
    // the fourth sinks and leans on the third; then a horn call on the chord. The piano goes on a little, softer, on F major
    const x = s.notes(bars(
      'Bb4! - - - - - - - - - - - A4 - - -',
      '- - - - - - - - . . . . . . . .',
      'C4 - - - F4 - - - A4 - - - G4 - F4 -',
      'C4 - - - - - - - . . . . . . . .',
    ));
    const SOFT = '[C4,F4,A4] . . [C4,F4,A4] . . [C4,F4,A4] . . . [D4,G4,Bb4] . . [C4,F4,A4] . .';
    const xp = clear(s.notes(bars(SOFT, SOFT, SOFT, '[C4,F4,A4] . . [C4,F4,A4] . . . . . . . . . . . .'), { vel: 0.5 }), [x]);
    horns.play(x, 84, 4);
    piano.play(xp, 84, 4);
    under(84, 4, [x, xp], { roots: pedal(4), wish: rep(WISH.ionian.above, 8), arp: arpOf('ionian', 4) });
    kit(84, 4, { tick: 'g', hat: 'o', shaker: true });
    const t = tune('horns', 'ionian', 3, '1! - - - - - - - 7 - - - - - - -'); // its last bar holds E, the seventh that is about to sink
    horns.play(t, 88, 8);
    under(88, 8, [t], { roots: themeRoots('ionian'), wish: themeWish('ionian', 'above'), arp: arpOf('ionian', 8) });
    kit(88, 8, { tick: 'x', hat: 'o', shaker: true });
    clap.play(backbeat, 92, 4);
  }

  // ── lowSun (96-112), mixolydian: E Eb D ───────────────────────────────────────────────────────────────────────────
  {
    // the seventh sinks and leans on the sixth; a call on F Eb C, the mixolydian horn
    const y = s.notes(bars(
      'Eb4! - - - - - - - - - - - D4 - - -',
      '- - - - - - - - . . . . . . . .',
      'F4 - - - Eb4 - - - C4 - - - Eb4 - F4 -',
      'G4 - - - - - - - . . . . C4 - - -',
    ));
    horns.play(y, 96, 4);
    under(96, 4, [y], { roots: pedal(4), wish: rep(WISH.mixolydian.above, 8), arp: arpOf('mixolydian', 4) });
    kit(96, 4, { tick: 'x', hat: 'o', shaker: true });
    crash.hit(96, '', 0.8);
    // the theme with trumpets an octave over the horns
    const t = tune('horns', 'mixolydian', 3);
    const tt = tune('horns', 'mixolydian', 4);
    horns.play(t, 100, 8);
    tpts.play(tt, 100, 8);
    under(100, 8, [t, tt], { roots: themeRoots('mixolydian'), wish: themeWish('mixolydian', 'above'), arp: arpOf('mixolydian', 8) });
    kit(100, 8, { tick: 'x', hat: 'O', shaker: true, clap: true });
    crash.hit(100, '', 1);
    // towards dusk: a last call, far away; the oud comes in on A, the third that is about to sink, struck faster and faster
    const zh = s.notes(bars('C4 - - - F4 - - - - - - - . . . .', 'C4 - - - Eb4 - - - - - - - . . . .', '. . . . . . . . . . . . . . . .', '. . . . . . . . . . . . . . . .'));
    const zo = s.notes(bars('. . . . . . . . . . . . . . . .', '. . . . . . . . . . . . . . . .', 'A3! - - - - - - - A3 - - - A3 - - -', 'A3 - - - A3 - A3 - A3 - A3 - A3 A3 A3 A3'));
    far.play(zh, 108, 2);
    oud.play(zo, 108, 4);
    under(108, 4, [zh, zo], { roots: pedal(4), wish: rep(WISH.mixolydian.above, 8), arp: arpOf('mixolydian', 4) });
    kit(108, 4, { breath: true, tick: 'x', hat: 'o', shaker: true });
    riser.hit(110, '', 0.6, 0, 8);
  }

  // ── dusk (112-124), dorian: A Ab G ────────────────────────────────────────────────────────────────────────────────
  {
    crash.hit(112, '', 0.9);
    boom.hit(112, '', 0.7);
    swell.note(111, 'A3', 4, 0.7);
    // the third sinks (struck on A, it slides to Ab) and leans on the second; the oud finds its mode, with the D still in it
    const x = kan(s.notes(bars(
      'Ab3! - - - - - - - - - - - G3 - - -',
      'F3 - - - - - - - . . . . C3 - Eb3 -',
      'F3 - - - Ab3 - - - C4 - - - D4~ - C4 -',
      'Bb3 - Ab3 - G3 - - - . . . . C3 - Eb3 -',
    )), [[0, 'A3']]);
    oud.play(x, 112, 4);
    under(112, 4, [x], { roots: pedal(4), wish: rep(WISH.dorian.above, 8), acid: acidOf('dorian', ['a', 'b', 'a', 'up']) });
    kit(112, 4, { tick: 'g', hat: 'o', shaker: true });
    const t = tune('oud', 'dorian', 3, '1 - - - - - - - 6 - - - 6 - 6 -'); // its last bar strikes D, the sixth that is about to sink
    oud.play(t, 116, 8);
    under(116, 8, [t], { roots: themeRoots('dorian'), wish: themeWish('dorian', 'above'), acid: acidOf('dorian', ['a', 'b', 'a', 'c', 'a', 'b', 'a', 'up']) });
    kit(116, 8, { tick: 'x', hat: 'o', shaker: true });
    clap.play(backbeat, 120, 4);
  }

  // ── lastLight (124-140), aeolian: D Db C ──────────────────────────────────────────────────────────────────────────
  {
    // the sixth sinks (struck on D, it slides to Db) and leans on the fifth; a run down the darker scale
    const y = kan(s.notes(bars(
      'Db4! - - - - - - - - - - - C4 - - -',
      '- - - - . . . . Ab3 - Bb3 - C4 - - -',
      'Db4 - C4~ - Bb3 - Ab3 - G3 - - - F3 - - -',
      '. . . . . . . . C3 - Eb3 - F3 - . .',
    )), [[0, 'D4']]);
    oud.play(y, 124, 4);
    under(124, 4, [y], { roots: pedal(4), wish: rep(WISH.aeolian.above, 8), acid: acidOf('aeolian', ['a', 'b', 'c', 'up']) });
    kit(124, 4, { tick: 'x', hat: 'o', shaker: true });
    crash.hit(124, '', 0.8);
    // the theme in a tremolo, and one horn far away with it: the last light
    const t = trem(tune('oud', 'aeolian', 3));
    const tf = tune('flute', 'aeolian', 3); // the flute's phrasing suits a single horn: slurs, and a breath after every second bar
    oud.play(t, 128, 8);
    far.play(tf, 128, 8);
    under(128, 8, [t, tf], { roots: themeRoots('aeolian'), wish: themeWish('aeolian', 'above'), acid: acidOf('aeolian', ['a', 'b', 'a', 'c', 'a', 'b', 'a', 'up']) });
    kit(128, 8, { tick: 'x', hat: 'O', shaker: true, clap: true });
    crash.hit(128, '', 0.9);
    // towards night: the oud goes down to its lowest F; no kick for two bars, and the monks come in on G, the second that is about to sink
    const zo = s.notes(bars('F3 - - - Eb3 - - - Db3~ - - - C3 - - -', 'F2! - - - - - - - - - - - . . . .', '. . . . . . . . . . . . . . . .', '. . . . . . . . . . . . . . . .'));
    const zm = s.notes(bars('. . . . . . . . . . . . . . . .', '. . . . . . . . . . . . . . . .', 'G3{oo} - - - - - - - - - - - - - - -', '- - - - - - - - - - - - - - - -'));
    oud.play(zo, 136, 2);
    monks.play(zm, 136, 4);
    under(136, 4, [zo, zm], { roots: pedal(4), wish: rep(WISH.aeolian.above, 8), acid: acidOf('aeolian', ['a', 'c', 'c', 'up']) });
    kit(136, 2, { tick: 'x', hat: 'O', shaker: true, clap: true });
    kit(138, 2, { kick: false, tick: 'x', shaker: true });
    temple.play(s.drums({ mokugyo: '2.3.4.5.6.7.8.9.|9.9.9.9.99999999' }), 138, 2);
    riser.hit(136, '', 1, 0, 16);
  }

  // ── night (140-152), phrygian: G Gb F ─────────────────────────────────────────────────────────────────────────────
  const bell8 = s.drums({ bell: 'X...............|................|................|................|................|................|................|................' });
  // the theme as the 303 has it: the chant's notes in sixteenths, an accent where each begins
  const hammer = (oct: number): Pattern => chop(tune('harp', 'phrygian', oct, undefined, { gate: 1 }), 'x.xxx.xxx.xxx.xx');
  {
    strike(140);
    temple.play(bell8, 140, 8);
    // the second sinks, and the roll sinks under it: three beats on Gb, the chord of the night, and home. Then the 303 alone
    // over a hum on Eb and Ab, the two notes of the night that no other can rub
    const x = s.notes(bars('Gb3{oh}! - - - - - - - - - - - F3{oo} - - -', '- - - - - - - - - - - - . . . .', '[Eb3,Ab3]{mm} - - - - - - - - - - - - - - -', '- - - - - - - - - - - - . . . .'));
    monks.play(x, 140, 4);
    under(140, 4, [x], { roots: ['Gb1', 'Gb1', 'Gb1', ...pedal(4).slice(3)], wish: [WISH.phrygian.cadAbove[0], ...rep(WISH.phrygian.above, 7)], acid: s.silence(1).then(acidOf('phrygian', ['n1', 'n2', 'nup'])) });
    kit(140, 4, { tick: 'x', shaker: true, fish: true });
    // the chant, and the 303 hammering the same notes an octave under it
    const t = tune('monks', 'phrygian', 3);
    const ta = hammer(2);
    monks.play(t, 144, 8);
    acid.play(ta, 144, 8);
    under(144, 8, [t, ta], { roots: themeRoots('phrygian'), wish: themeWish('phrygian', 'above') });
    kit(144, 8, { tick: 'x', shaker: true, clap: true, fish: true });
    crash.hit(144, '', 1);
  }

  // ── midnight (152-168), phrygian ──────────────────────────────────────────────────────────────────────────────────
  {
    // the 303 alone over the hum
    const y = s.notes(bars('[Eb3,Ab3]{mm} - - - - - - - - - - - - - - -', '- - - - - - - - - - - - - - - -', '- - - - - - - - - - - - - - - -', '- - - - - - - - - - - - . . . .'));
    monks.play(y, 152, 4);
    under(152, 4, [y], { roots: pedal(4), wish: rep(WISH.phrygian.above, 8), acid: acidOf('phrygian', ['n2', 'n1', 'n3', 'nup']) });
    kit(152, 3, { tick: 'x', hat: 'o', shaker: true, clap: true, fish: true });
    kit(155, 1, { breath: true, tick: 'x', shaker: true, fish: true });
    clap.play(clapRoll.slice(4, 8), 155, 1);
    crash.hit(152, '', 0.8);
    // the chant in octaves, and the 303 hammers it in the monks' own octave, an octave higher than before
    strike(156);
    temple.play(bell8, 156, 8);
    const t = tune('monks', 'phrygian', 3);
    const tlow = tune('monks', 'phrygian', 2);
    const ta = hammer(3);
    monks.play(t, 156, 8);
    monks.play(tlow, 156, 8);
    acid.play(ta, 156, 8);
    under(156, 8, [t, tlow, ta], { roots: themeRoots('phrygian'), wish: themeWish('phrygian', 'above') });
    kit(156, 8, { tick: 'x', hat: 'O', shaker: true, clap: true, fish: true });
    crash.hit(160, '', 0.9);
    // towards the dawn: two bars of the 303 over the hum, then everything hangs on Gb: the monks, the roll, the 303 (the
    // chord of Gb) and the harp's figure of the song's first two bars
    const zm = s.notes(bars('[Eb3,Ab3]{mm} - - - - - - - - - - - - - - -', '- - - - - - - - - - - - . . . .', 'Gb3{oh}! - - - - - - - - - - - - - - -', '- - - - - - - - - - - - - - . .'));
    monks.play(zm, 164, 4);
    const zf = clear(s.silence(2).then(figNight), [zm]); // without its low F under the monks' Gb
    harp.play(zf, 164, 4);
    under(164, 4, [zm, zf], { roots: [...rep<Root>('F1', 8), ...rep<Root>('Gb1', 8)], wish: [...rep(WISH.phrygian.above, 4), ...rep(WISH.phrygian.cadAbove[0], 4)], acid: acidOf('phrygian', ['n2', 'nup', 'hang', 'hang']) });
    kit(164, 4, { tick: 'x', hat: 'O', shaker: true, clap: true, fish: true });
    clap.play(clapRoll, 166, 2);
    riser.hit(164, '', 1, 0, 16);
  }

  // ── dawnAgain (168-177), aeolian: Gb G ────────────────────────────────────────────────────────────────────────────
  {
    // the engine stops; the bell, and the song's bars 2 and 3 twice: the figure with G, the choir, the roll creeping in
    strike(168);
    temple.play(s.drums({ bell: 'X...............|................|................|................', bowl: 'x...............|................|x...............|................', chime: '........x.......|................|........x.......|................' }), 168, 4);
    harp.play(s.notes(bars(FIG_DAWN, FIG_DAWN, FIG_DAWN, FIG_LIFT), { art: 'ring', vel: 0.8 }), 168, 4);
    choir.play(s.notes('[F3,C4]:64', { gate: 1 }), 168, 4);
    shaker.play(shake, 168, 4);
    bass.play(roll(pedal(2)), 170, 2);
    swell.note(171, 'A3', 4, 0.8);
    // the first half of the theme, as in bars 4 to 8; its climb is slower (C, Db, Eb: a bar) and the roll goes with it, bVI bVII
    const t = D('aeolian', [...TH.harp.slice(0, 3), '5 - - - 6 - - - 7 - - - - - - -'], 4);
    harp.play(t, 172, 4);
    under(172, 4, [t], { roots: [...rep<Root>('F1', 13), 'Db2', 'Eb2', 'Eb2'], wish: [...rep(WISH.aeolian.below, 6), ['F3', 'Ab3', 'Db4'], ['Eb3', 'Bb3', 'Eb4']], on: choir });
    kit(172, 4, { tick: 'g', shaker: true });
    boom.hit(172, '', 0.7);
    riser.hit(174, '', 0.7, 0, 4);
    swell.note(175, 'A3', 4, 0.9);
    // the last bar: the tonic, and the figure's own chord F C G, left to ring. The next day
    const END = 176;
    kick.hit(END, '', 1);
    boom.hit(END, '', 1);
    crash.hit(END, '', 0.9);
    temple.play(s.drums({ bell: 'X...............', bowl: 'x...............', chime: '....x...........' }), END, 1);
    harp.play(s.notes('[F3,C4,F4,G4,C5,F5]!{ring}:16'), END, 1);
    choir.play(s.notes('[F3,C4,G4]:14 . .', { gate: 1 }), END, 1);
    bass.note(END, 'F1', 1.5, 0.9);
  }
  s.key('F', 'aeolian');

  // ── automation ───────────────────────────────────────────────────────────────────────────────────────────────────
  // the roll creeps in at both dawns, and stands back while the sun stands still
  bass.auto('mix.hp', [[2, 500], [3.9, 120, 'exp'], [4, 20, 'step'], [26, 20], [27.9, 220, 'exp'], [28, 20, 'step'], [54, 20], [55.9, 220, 'exp'], [56, 20, 'step'], [68, 250, 'step'], [71.5, 120, 'exp'], [72, 20, 'step'], [138, 300, 'step'], [139.9, 100, 'exp'], [140, 20, 'step'], [170, 500, 'step'], [171.9, 120, 'exp'], [172, 20, 'step']]);
  bass.auto('mix.gain', [[2, -14], [3.9, -9], [4, -7.5, 'step'], [12, -7, 'step'], [28, -6, 'step'], [68, -10, 'step'], [72, -6, 'step'], [84, -6.8, 'step'], [96, -6.3, 'step'], [112, -7.2, 'step'], [124, -6.8, 'step'], [138, -10, 'step'], [140, -6, 'step'], [170, -14, 'step'], [171.9, -9], [172, -7.5, 'step']]);
  // the engine itself follows the sun a little: the kick and the roll are lightest at the two twilights, full by day and at night
  kick.auto('mix.gain', [[4, -4.5], [12, -4, 'step'], [28, -3, 'step'], [84, -3.6, 'step'], [96, -3.2, 'step'], [112, -4, 'step'], [124, -3.6, 'step'], [140, -3, 'step'], [172, -4.5, 'step']]);
  // the choir opens with the light: "oo" at first light, "ah" by sunrise; "oo" again for the next dawn
  choir.auto('vowel', [[2, 0.3], [12, 1, 'smooth'], [24, 2, 'smooth'], [168, 0.3, 'step']]);
  // the 303: it wakes at sunrise, comes back at dusk, and owns the night
  acid.auto('cutoff', [[12, 320], [24, 900, 'exp'], [28, 500, 'exp'], [112, 420, 'step'], [124, 800, 'exp'], [136, 1000, 'exp'], [140, 2000, 'exp'], [140, 1000, 'step'], [144, 1400, 'exp'], [152, 2200, 'exp'], [152, 1300, 'step'], [156, 2000, 'exp'], [156, 1600, 'step'], [164, 2600, 'exp'], [164, 1500, 'step'], [168, 3400, 'exp']]);
  acid.auto('mix.gain', [[12, -15], [16, -13], [112, -14, 'step'], [124, -12], [140, -9, 'step'], [144, -10, 'step'], [152, -8.5, 'step'], [156, -11, 'step'], [164, -8.5, 'step']]);
  // the arp opens through the morning, is brightest at noon and closes through the afternoon
  arp.auto('fx.filter.cutoff', [[28, 900], [40, 2200, 'exp'], [56, 3200, 'exp'], [68, 3600], [72, 4200, 'step'], [84, 2800, 'step'], [100, 2400, 'exp'], [108, 2000], [112, 600, 'exp']]);
  // the sky: gated by day, a dark band at dusk and at night
  pad.auto('mix.lp', [[28, 20000], [112, 4500, 'step'], [140, 6000, 'step']]);
  // the grand's pedal in the break: down through each bar
  piano.auto('pedal', [[68, 1, 'step'], [68.95, 0, 'step'], [69, 1, 'step'], [69.95, 0, 'step'], [70, 1, 'step'], [70.95, 0, 'step'], [71, 1, 'step'], [71.9, 0, 'step']]);
  // a longer room where the sun stands still and at the last dawn
  s.auto('reverb.time', [[67, 2.8], [68, 3.8, 'smooth'], [72, 2.8, 'step'], [167, 2.8], [168, 3.6, 'step']]);

  // ── mix ──────────────────────────────────────────────────────────────────────────────────────────────────────────
  s.setReverb({ time: 2.8, return: -9, lowCut: 200 });
  s.setDelay({ time: '1/8.', feedback: 0.35, return: -10 });
  s.setSidechain({ release: 0.1 });
  s.setMaster({ trim: TRIM });
});
