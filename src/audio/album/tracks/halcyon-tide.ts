// Halcyon Tide: Goa trance for Xeno-Racer Vol. 2, side B. 138 BPM, E major, 105 bars and a tail of 5 s (3:08).
// Halcyon Ring: a circuit on an atoll, six thousand years from now, on a ring so large that it has seas and weather. A warm
// lagoon, a tide, and in the sky the rest of the world: the far side of the ring, rising beyond the horizon as a bright arch, up
// and over. The warm, luminous song of the album: a choir, a harp and a pan flute over a Goa engine that rolls gently, more water
// than machine.
//
// The ring is the harmony. Goa usually stands still on a drone; this song travels. Seven chords, each a fifth below the one
// before, go all the way round the key and come home, a bar each:
//   E  A  D#m7b5  G#m  C#m  F#m  B7  E        I IV vii iii vi ii V I
// and the roll follows the roots (E A D# G# C# F# B: up a fourth, down a fifth). A round is eight bars, and the song is thirteen
// of them (in one the ring stands still, in one it goes round twice) and a last chord. Every part is made from the chord of its
// bar (the roll, the 303, the arp, the harp's figures, the flute's ripples, the low choir), so the ring is one table at the top
// of the file, and a chord that changes (the sixth, at high water) changes in every part at once.
//
// The theme is the arch, sung (a vowel to a note: "oh" below B4, "ah" from there up, so that the mouth opens as the tune rises):
//   E - G# B | C# - - .       up the chord of E to the sixth, and a breath
//   F# - A C# | D# - - .      the same a step higher, to the leading note
//   E' - G#' E' | C# - - .    over: the octave, the tenth (the peak, saved for here), the octave; the sixth again, from above
//   B - A F# | E - - -        down the chord of B7, and home
// Every note of it is a note of its chord. One rhythm, twice in a round: a bar that moves (a half and two quarters), a bar that
// holds. In the bar that holds, the pan flute answers with a ripple of short notes down the chord and back (5 3 1 3 5: from E6,
// then D#6, then C#6, so the answers come down while the tune goes up), and in the last bar the ripple turns upwards to the
// high E. The harp runs under both: the chord in sixteenths, five strings up and three down, twice a bar.
//
// The tide is the form and the mix. The waves are nested: the kick's own pulse (the sidechain); a swell every two bars, which
// crests where the theme's long note begins (the shaker is the surf: its sixteenths swell and fall back; the filters of the arp and
// of the 303 and the level of the low choir breathe with it); a great swell every eight, which crests with the theme in its fifth
// bar (the same filters, the roll's, the low choir's vowel, which opens from "oo" towards "ah", a crash at the crest of the high
// rounds) and breaks on the first beat of the next round (a wash of noise through the last two bars). And the song is one tide:
//     0 sand     low water. The harp has the theme, the flute answers it, the low choir breathes a chord to a bar; the kick and
//                the roll creep in from bar 4.
//     8 turn     the altos sing the theme; the harp becomes water, in sixteenths.
//    16 flood    sopranos and altos in octaves; the 303 wakes under them.
//    24 current  the voices rest: the harp's double of the theme (the tune on every beat, the chord rippling under it), the arp.
//                From 32 the two have changed places: the flute has the bars that move, the choir answers with the long notes,
//                and the ripples are the harp's.
//    40 slack    the water stands and there is no kick. The ring stops turning: a pedal E, and over it the chords of E and of
//                F# (E lydian: the A# is the far side of the world in the sky). The flute alone, the head of the theme a step
//                higher each time; the harp rolls the chords and runs up their five notes.
//    48 surge    the ring turns twice as fast, a chord to a half bar, twice round; the sopranos climb through it and leave
//                before the top; the last bar stands on B.
//    56 high     high water: the theme three times. In octaves with the harp's double over it; then with a descant over its
//                second half, and from here the sixth chord is F# major: the lydian fourth has come down into the ring, and
//                the descant brings it home, A# A G#; then with a second voice a third or a fourth under the whole tune.
//    80 ebb      the voices are gone. The harp's double an octave lower, the 303 and the arp closing; then (88) the harp in
//                eighths as at the beginning, with only the long notes of the theme left, the flute answering what nobody
//                sings, and the kick and the roll going out with the water.
//    96 bare     the theme, bare on the sand: the voices on closed vowels ("oo", "oh"), a chord of the harp to a bar, the surf,
//                one last ripple. Bar 104 is the last chord, left to ring.
//
// Harmony check: CLASH=1 and CLASH=2 print no clashes. CLASH=3 prints one line, and it is false: the riser of the surge, read as a
// very low note against the roll. The harp's strings are damped when their notes end (ring: false) and written as long as their
// chord lasts, so nothing rings from one chord into the next; its glissandi are on five notes (E F# G# B C#, or those of F# or B),
// which have no semitone between them.
//
// Probe:  ALBUM=1 ONLY=halcyon-tide AUTOTRIM=1 SPEC=1 CLASH=1 npx vitest run tests/probes/album-render.test.ts
import { FLAG, Pattern, defineTrack, fx, noteToMidi, type FluteOpts, type PluckOpts, type VoiceOpts } from '../song';

const TRIM = 2.5; // master trim in dB (AUTOTRIM=1)

type Evt = Pattern['events'][number];
const rep = <T>(x: T, n: number): T[] => Array.from({ length: n }, () => x);
/** Bars of note text joined with bar lines. */
const bars = (...b: string[]): string => b.join(' | ');

// ── the ring: seven chords, each a fifth below the one before, and home ────────────────────────────────────────────────
/**
 * A chord of the ring: the root of the roll (octave 1), the harp's left-hand root, its triad and all its notes as pitch classes (root
 * first), and the three notes the low choir holds.
 */
interface Chord {
  root: number;
  lh: number;
  tri: number[];
  pcs: number[];
  pad: string[];
}
const I: Chord = { root: 28, lh: 40, tri: [4, 8, 11], pcs: [4, 8, 11], pad: ['G#3', 'B3', 'E4'] }; //        E
const IV: Chord = { root: 33, lh: 45, tri: [9, 1, 4], pcs: [9, 1, 4], pad: ['A3', 'C#4', 'E4'] }; //         A
const VII: Chord = { root: 39, lh: 39, tri: [3, 6, 9], pcs: [3, 6, 9, 1], pad: ['A3', 'C#4', 'F#4'] }; //    D# half-diminished
const III: Chord = { root: 32, lh: 44, tri: [8, 11, 3], pcs: [8, 11, 3], pad: ['G#3', 'B3', 'D#4'] }; //     G#m
const VI: Chord = { root: 37, lh: 49, tri: [1, 4, 8], pcs: [1, 4, 8], pad: ['G#3', 'C#4', 'E4'] }; //        C#m
const II: Chord = { root: 30, lh: 42, tri: [6, 9, 1], pcs: [6, 9, 1], pad: ['A3', 'C#4', 'F#4'] }; //        F#m
const IIX: Chord = { root: 30, lh: 42, tri: [6, 10, 1], pcs: [6, 10, 1], pad: ['A#3', 'C#4', 'F#4'] }; //    F# major: the lydian fourth
const V: Chord = { root: 35, lh: 47, tri: [11, 3, 6], pcs: [11, 3, 6, 9], pad: ['A3', 'D#4', 'F#4'] }; //    B7
const SKY: Chord = { root: 28, lh: 40, tri: [6, 10, 1], pcs: [6, 10, 1], pad: ['A#3', 'C#4', 'F#4'] }; //    F# over E: the arch at slack water
const RING = [I, IV, VII, III, VI, II, V, I];
const RING_HIGH = [I, IV, VII, III, VI, IIX, V, I]; // at high water the sixth chord turns major

/** A chord in time: its start and its length in beats. */
interface Seg {
  c: Chord;
  t: number;
  d: number;
}
const prog = (chords: Chord[], len = 4): Seg[] => chords.map((c, i) => ({ c, t: i * len, d: len }));
const endOf = (segs: Seg[]): number => segs[segs.length - 1].t + segs[segs.length - 1].d;
/** The first `n` notes of the chord `pcs` from `low` upwards. */
const ladder = (pcs: number[], low: number, n: number): number[] => {
  const out: number[] = [];
  for (let m = low; out.length < n; m++) if (pcs.includes(m % 12)) out.push(m);
  return out;
};
/** The `k`th note of the chord below `from` (k = 1: the next one down), or above it (k negative). */
const below = (pcs: number[], from: number, k: number): number => {
  let m = from;
  for (let left = Math.abs(k); left > 0; ) {
    m -= Math.sign(k);
    if (pcs.includes(((m % 12) + 12) % 12)) left--;
  }
  return m;
};

// ── the theme: an arch, as the far side of the ring goes over the sky ─────────────────────────────────────────────────
type Row = [note: string, steps: number][];
// the soprano's octave; the altos sing it an octave lower
const THEME: Row[] = [
  [['E4', 8], ['G#4', 4], ['B4', 4]], //     up the chord of E ...
  [['C#5', 12], ['.', 4]], //                ... to the sixth, and a breath
  [['F#4', 8], ['A4', 4], ['C#5', 4]], //    the same a step higher ...
  [['D#5', 12], ['.', 4]], //                ... to the leading note
  [['E5!', 8], ['G#5!', 4], ['E5', 4]], //   over: the octave, the tenth (the peak, saved for here), the octave
  [['C#5', 12], ['.', 4]], //                the sixth again, from above
  [['B4', 8], ['A4', 4], ['F#4', 4]], //     down the chord of B7
  [['E4', 14], ['.', 2]], //                 home
];
// the second voice of the last high water: a third or a fourth under the theme (the altos, at pitch)
const HARMONY: Row[] = [
  [['B3', 8], ['E4', 4], ['G#4', 4]],
  [['A4', 12], ['.', 4]],
  [['D#4', 8], ['F#4', 4], ['A4', 4]],
  [['B4', 12], ['.', 4]],
  [['C#5!', 8], ['E5!', 4], ['C#5', 4]],
  [['A#4', 12], ['.', 4]],
  [['F#4', 8], ['F#4', 4], ['D#4', 4]],
  [['B3', 14], ['.', 2]],
];
// the descant over the second half of the arch: its line A# A G# is the lydian fourth coming home
const DESCANT: Row[] = [
  [['G#5!', 8], ['B5!', 4], ['G#5', 4]],
  [['A#5', 12], ['.', 4]],
  [['A5', 8], ['B5', 4], ['A5', 4]],
  [['G#5', 14], ['.', 2]],
];
/** The vowel opens with the height of the tune: "oh" below, "ah" from B4 up (in the soprano's octave); at the end, closed: "oo" and "oh". */
const vowelOf = (midi: number, closed: boolean): string => (closed ? (midi >= 71 ? 'oh' : 'oo') : midi >= 71 ? 'ah' : 'oh');
/** Rows as note text; `like` gives the vowels (the theme's own, for a voice that sings with it), none when it is null. */
const text = (rows: Row[], like: Row[] | null = null, closed = false): string =>
  bars(
    ...rows.map((bar, i) =>
      bar
        .map(([n, len], j) => {
          if (n === '.') return rep('.', len).join(' ');
          const v = like ? `{${vowelOf(noteToMidi(like[i][j][0].replace('!', '')), closed)}}` : '';
          return [n + v, ...rep('-', len - 1)].join(' ');
        })
        .join(' '),
    ),
  );

// ── patches ─────────────────────────────────────────────────────────────────────────────────────────────────────────
/** The harp with a harder finger. A string is damped when its note ends: the notes are written as long as their chord lasts. */
const HARP: PluckOpts = { preset: 'harp', ring: false, releaseDamp: 0.3, brightness: 0.75, hardness: 0.9 };
const PAN: FluteOpts = { preset: 'pan-flute' };
/** The low choir: three singers a note, quick enough to breathe with every chord. */
const OOH: VoiceOpts = { preset: 'choir-ooh', singers: 3, attack: 0.45, release: 0.9, vowel: 0.9 };
/**
 * The altos and the sopranos who sing the theme: an attack short enough for its quarter notes, and a more pressed voice than the
 * presets', for the light that a choir lacks above 1.2 kHz (the altos with slightly smaller heads as well).
 */
const ALTOS: VoiceOpts = { preset: 'choir-aah', attack: 0.14, release: 0.5, tension: 0.7, formantShift: 1 };
const SOPRANOS: VoiceOpts = { preset: 'choir-high', attack: 0.14, release: 0.6, tension: 0.8 };

export default defineTrack({ id: 'halcyon-tide', title: 'Halcyon Tide', genre: 'Goa trance', bpm: 138, bars: 105, tail: 5, album: 2, side: 'B', track: 7 }, (s) => {
  s.key('E', 'major');
  const S = s.sections({ sand: 8, turn: 8, flood: 8, current: 16, slack: 8, surge: 8, high: 24, ebb: 16, bare: 9 });

  // ── instruments ───────────────────────────────────────────────────────────────────────────────────────────────────
  // the engine
  const kick = s.kick('psy-kick', { gain: -3 });
  const bass = s.synth('psy-bass', { name: 'bass', gain: -6.5, duck: 1 });
  const acid = s.acid('goa-acid', { name: 'acid', gain: -13, pan: 0.14, delay: 0.18, reverb: 0.05 });
  const arp = s.synth('trance-pluck', { name: 'arp', gain: -7.5, pan: 0.2, width: 1.5, delay: 0.25, reverb: 0.15, duck: 0.3, fx: [fx.filter({ mode: 'lp', cutoff: 2400, res: 1.1 })] });
  const chat = s.hat('tight-hat', { name: 'chat', gain: -14, pan: 0.25 });
  const ohat = s.hat('closed-hat', { name: 'ohat', gain: -12, pan: -0.18 });
  const shaker = s.perc('shaker', { name: 'shaker', gain: -15, pan: -0.35 });
  const clap = s.clap('clap', { gain: -11, reverb: 0.15, pan: 0.05 });
  const crash = s.cymbal('crash', { gain: -10, reverb: 0.2 });
  const swell = s.cymbal('reverse-crash', { name: 'swell', gain: -12 });
  const wash = s.riser('noise-wash', { name: 'wash', gain: -19, reverb: 0.2 });
  const riser = s.riser('riser', { gain: -17 });
  const boom = s.impact('impact', { name: 'boom', gain: -7, reverb: 0.25 });
  // the voices, the harp, the pan flute
  const harp = s.pluck(HARP, { name: 'harp', gain: 1.5, reverb: 0.28, delay: 0.12, hp: 90, eqMid: 2.5, eqMidFreq: 2400, eqMidQ: 0.8, comp: { threshold: -20, ratio: 2.5, attack: 0.01, release: 0.15, makeup: 2 } });
  const pad = s.voice(OOH, { name: 'choir', gain: -9, reverb: 0.4, duck: 0.4, hp: 140, eqMid: 4, eqMidFreq: 2800, eqMidQ: 0.8, eqHigh: 3 });
  const altos = s.voice(ALTOS, { name: 'altos', gain: -4.5, reverb: 0.35, duck: 0.2, hp: 120, eqMid: 6, eqMidFreq: 2400, eqMidQ: 0.7, eqHigh: 4 });
  const sops = s.voice(SOPRANOS, { name: 'sopranos', gain: -3.5, reverb: 0.4, duck: 0.2, hp: 200, eqMid: 6, eqMidFreq: 2400, eqMidQ: 0.7, eqHigh: 4 });
  const flute = s.flute(PAN, { name: 'flute', gain: -1.5, reverb: 0.3, delay: 0.2, hp: 300, pan: -0.15 });
  harp.groove({ humanize: { time: 2, vel: 0.05 } });

  // ── the lines, made from the ring ─────────────────────────────────────────────────────────────────────────────────
  /** The two-bar swell at `beat` (0 in the trough, 1 at the crest): it crests where the theme's long note begins. */
  const swellAt = (beat: number): number => 0.5 - 0.5 * Math.cos((2 * Math.PI * beat) / 8);
  /** The roll: the three sixteenths after each kick, on the root of the chord; with `turn`, the octave in its last two beats. */
  const roll = (segs: Seg[], turn = true): Pattern => {
    const total = endOf(segs);
    const b = s.pattern(total / 4);
    for (const g of segs) {
      for (let k = 0; k < g.d; k++) {
        const beat = g.t + k;
        const up = !turn ? [0, 0, 0] : beat === total - 2 ? [0, 0, 12] : beat === total - 1 ? [0, 12, 12] : [0, 0, 0];
        up.forEach((o, j) => b.note(beat + 0.25 * (j + 1), g.c.root + o, 0.22, 0.8));
      }
    }
    return b.done();
  };
  /** The low choir: each chord held for as long as it lasts. */
  const held = (segs: Seg[], vel = 0.75): Pattern => {
    const b = s.pattern(endOf(segs) / 4);
    for (const g of segs) b.chord(g.t, g.c.pad, g.d - 0.15, vel);
    return b.done();
  };
  /**
   * The harp as water: five notes of the chord up and three down, in steps of `step` beats, from D#3 upwards (the nearest inversion,
   * so the figure stays where it is while the chords go round). Every string rings until its chord ends.
   */
  const FIG = [0, 1, 2, 3, 4, 3, 2, 1];
  const water = (segs: Seg[], step: number, vel = 0.7): Pattern => {
    const b = s.pattern(endOf(segs) / 4);
    for (const g of segs) {
      const L = ladder(g.c.tri, 51, 5);
      for (let i = 0; i * step < g.d - 1e-9; i++) {
        const t = g.t + i * step;
        const k = i % 8;
        b.note(t, L[FIG[k]], Math.min(g.t + g.d - t, 2) - 0.03, vel * (k === 0 ? 1 : 0.62 + 0.04 * FIG[k]) * (0.85 + 0.15 * swellAt(t)));
      }
    }
    return b.done();
  };
  /** The harp's left hand, in eighths: root, fifth, octave, tenth, twelfth and back, from the root in the octave of E2. */
  const leftHand = (segs: Seg[], vel = 0.55): Pattern => {
    const b = s.pattern(endOf(segs) / 4);
    for (const g of segs) {
      const L = ladder(g.c.tri, g.c.lh, 6);
      [0, 2, 3, 4, 5, 4, 3, 2].forEach((ix, k) => {
        if (k * 0.5 < g.d) b.note(g.t + k * 0.5, L[ix], g.d - k * 0.5 - 0.03, vel * (k === 0 ? 1.2 : 0.8 + 0.04 * ix));
      });
    }
    return b.done();
  };
  /** A chord rolled from the left-hand root upwards, one to a chord, ringing for as long as the chord lasts. */
  const rolled = (segs: Seg[], vel = 0.8): Pattern => {
    const b = s.pattern(endOf(segs) / 4);
    for (const g of segs) b.chord(g.t, [0, 2, 3, 4, 5, 6].map((ix) => ladder(g.c.tri, g.c.lh, 7)[ix]), g.d - 0.05, vel);
    return b.done();
  };
  /**
   * The harp's double of a tune: on every beat the tune's note (transposed by `shift`), struck again while it lasts, and under it
   * the next two notes of the chord, down and back; in a beat where the tune breathes, a run up through its last note.
   */
  const double = (segs: Seg[], tune: Pattern, shift: number, vel = 1, beats = endOf(segs)): Pattern => {
    const b = s.pattern(endOf(segs) / 4);
    const notes = tune.events.filter((e) => e.part === '');
    let last = notes[0].n + shift;
    for (let k = 0; k < beats; k++) {
      const g = segs.find((x) => x.t <= k && k < x.t + x.d) as Seg;
      const m = notes.find((e) => e.t <= k + 1e-9 && k < e.t + e.d - 1e-9);
      if (m) {
        last = m.n + shift;
        const fresh = Math.abs(m.t - k) < 1e-9;
        b.note(k, last, 0.95, vel * (fresh ? 1 : 0.76));
        [below(g.c.pcs, last, 1), below(g.c.pcs, last, 2), below(g.c.pcs, last, 1)].forEach((n, j) => b.note(k + 0.25 * (j + 1), n, Math.min(0.45, 0.72 - 0.25 * j), vel * 0.5));
      } else {
        [below(g.c.pcs, last, 2), below(g.c.pcs, last, 1), last, below(g.c.pcs, last, -1)].forEach((n, j) => b.note(k + 0.25 * j, n, Math.min(0.45, 0.97 - 0.25 * j), vel * (0.5 + 0.08 * j)));
      }
    }
    return b.done();
  };
  /**
   * The ripple, the answer to a long note: from the fifth of the chord down through the chord and back (5 3 1 3 5), four short
   * notes and a longer one, from the second beat of each bar named in `inBars`. In the bars of `closing` it turns upwards
   * instead and ends on the octave of the root (5 3 5 8): the last ripple of a round.
   */
  const ripples = (segs: Seg[], inBars: number[], closing: number[] = [], long = 0.8): Pattern => {
    const b = s.pattern(endOf(segs) / 4);
    for (const g of segs) {
      const bar = Math.round(g.t / 4);
      if (g.d !== 4 || !(inBars.includes(bar) || closing.includes(bar))) continue;
      // the chord's fifth, as high as it goes up to E6
      let top = 88;
      while (top % 12 !== g.c.tri[2]) top--;
      const d1 = below(g.c.tri, top, 1);
      if (closing.includes(bar)) {
        [top, d1, top].forEach((n, j) => b.note(g.t + 1 + 0.5 * j, n, 0.3, 0.7));
        b.note(g.t + 2.5, below(g.c.tri, top, -1), 1.2, 0.85);
      } else {
        [top, d1, below(g.c.tri, top, 2), d1].forEach((n, j) => b.note(g.t + 1 + 0.5 * j, n, 0.3, 0.75 - 0.04 * j));
        b.note(g.t + 3, top, long, 0.85);
      }
    }
    return b.done();
  };
  /** The arp of the engine: sixteenths that climb the chord in overlapping fours, from E4. */
  const CLIMB = [0, 1, 2, 3, 1, 2, 3, 4, 2, 3, 4, 5, 3, 4, 5, 4];
  const arpOf = (segs: Seg[], vel = 0.7): Pattern => {
    const b = s.pattern(endOf(segs) / 4);
    for (const g of segs) {
      const L = ladder(g.c.tri, 64, 6);
      for (let i = 0; i < g.d * 4; i++) b.note(g.t + i * 0.25, L[CLIMB[i % 16]], 0.2, vel * (i % 4 === 0 ? 1.1 : 1));
    }
    return b.done();
  };
  /** The 303, an undertow on the notes of each chord: r the root (an octave over the roll), R its octave, f the fifth, t the third. */
  type Step = [what: 'r' | 'R' | 'f' | 't', mark?: '!' | '~'] | null;
  const TOW: Step[][] = [
    [['r'], null, ['R', '!'], ['r'], ['f'], ['R', '~'], ['r'], null, ['r'], ['r'], ['f', '!'], null, ['t'], ['R', '~'], ['f'], ['r', '!']],
    [['r'], ['R', '!'], ['r'], null, ['f'], ['t', '~'], ['r'], ['f'], ['r'], null, ['R', '!'], ['f', '~'], ['t'], ['f'], null, ['r', '!']],
  ];
  const acidOf = (segs: Seg[]): Pattern => {
    const ev: Evt[] = [];
    segs.forEach((g, ix) => {
      const iv = (pc: number): number => (pc - g.c.tri[0] + 12) % 12;
      const pitch = { r: g.c.root + 12, R: g.c.root + 24, f: g.c.root + 12 + iv(g.c.tri[2]), t: g.c.root + 24 + iv(g.c.tri[1]) };
      for (let i = 0; i < g.d * 4; i++) {
        const st = TOW[ix % 2][i % 16];
        if (st) ev.push({ t: g.t + i * 0.25, d: 0.22, n: pitch[st[0]], v: st[1] === '!' ? 1 : 0.75, f: st[1] === '!' ? FLAG.ACCENT : st[1] === '~' ? FLAG.SLIDE : 0, part: '' });
      }
    });
    return new Pattern(ev, endOf(segs));
  };
  /** A glissando on the harp: `n` thirty-seconds up the notes `pcs` from `from`, starting at `beat` of a bar; they ring to the end of the bar. */
  const gliss = (pcs: number[], from: number, n: number, beat: number): Pattern => {
    const b = s.pattern(1);
    ladder(pcs, from, n).forEach((m, i) => b.note(beat + i * 0.125, m, 4 - beat - i * 0.125 - 0.03, 0.45 + (0.45 * i) / n));
    return b.done();
  };
  const PENT_E = [4, 6, 8, 11, 1];
  const PENT_FS = [6, 8, 10, 1, 3];
  const PENT_B = [11, 1, 3, 6, 8];

  // the theme, as each one has it
  const tune = s.notes(text(THEME)); //                                    the harp: every note a stroke
  const sung = s.notes(text(THEME, THEME)); //                             the sopranos: a vowel to a note
  const sungLow = sung.transpose(-12); //                                  the altos
  const sungClosed = s.notes(text(THEME, THEME, true), { vel: 0.7 }); //   for the end: "oo" and "oh"
  const harmony = s.notes(text(HARMONY, THEME));
  const descant = s.silence(4).then(s.notes(text(DESCANT, THEME.slice(4))));
  // the pan flute's way with the bars of the theme that move (the long notes it leaves to the choir)
  const blown = s.notes(bars(
    'E5 - - - - - . . G#5 - - . B5 - - .',
    '. . . . . . . . . . . . . . . .',
    'F#5 - - - - - . . A5 - - . C#6 - - .',
    '. . . . . . . . . . . . . . . .',
    'E6! - - - - - . . G#6 - - . E6 - - .',
    '. . . . . . . . . . . . . . . .',
    'B5 - - - - - . . A5 - - . F#5 - - .',
    '. . . . . . . . . . . . . . . .',
  ));
  // the long notes alone: what the choir answers the flute with, and what the harp keeps when the tide is going out
  const longs = sung.filter((e) => e.d > 2.5);
  const longsHarp = tune.filter((e) => e.d > 2.5);

  // ── drums of the engine ───────────────────────────────────────────────────────────────────────────────────────────
  const four = s.hits('X...X...X...X...');
  const fourEnd = s.hits('X...X...X.......'); // the last beat left out: a breath
  const tick = s.hits('.x.x.x.x.x.x.x.x');
  const tickG = s.hits('.x.g.x.g.x.g.x.g');
  const offHat = s.hits('..o...o...o...o.');
  const offHatAcc = s.hits('..O...o...O...o.');
  const backbeat = s.hits('....X.......X...');
  const clapRoll = s.hits('....x.......x.x.|..x.x.x.x.xxxxxx');
  // the shaker is the surf: sixteenths that swell and fall back every two bars
  const surf = ((): Pattern => {
    const b = s.pattern(2);
    for (let i = 0; i < 32; i++) b.hit(i * 0.25, '', (0.28 + 0.6 * swellAt(i * 0.25)) * (i % 2 ? 0.8 : 1));
    return b.done();
  })();
  /** `n` bars of the kit from `bar`. */
  const kit = (bar: number, n: number, o: { kick?: boolean; breath?: boolean; tick?: 'x' | 'g'; hat?: 'o' | 'O'; shaker?: boolean; clap?: boolean }): void => {
    if (o.kick !== false) {
      if (o.breath) {
        if (n > 1) kick.play(four, bar, n - 1);
        kick.play(fourEnd, bar + n - 1, 1);
      } else kick.play(four, bar, n);
    }
    if (o.tick) chat.play(o.tick === 'x' ? tick : tickG, bar, n);
    if (o.hat) ohat.play(o.hat === 'O' ? offHatAcc : offHat, bar, n);
    if (o.shaker !== false) shaker.play(surf, bar, n);
    if (o.clap) clap.play(backbeat, bar, n);
  };
  /** The great swell: a wave that gathers through the last two bars of a round and breaks on the first beat of `bar`. */
  const wave = (bar: number, vel = 0.8, crashVel = 0): void => {
    wash.hit(bar - 2, '', vel, 0, 8);
    swell.note(bar - 1, 'A3', 4, 0.7 * vel);
    if (crashVel > 0) crash.hit(bar, '', crashVel);
  };

  // ── sand (0-8): low water. The harp has the theme, the flute answers it, and the water begins to move ──────────────
  {
    const b0 = S.sand.bar;
    const ring = prog(RING);
    harp.play(tune, b0, 8);
    harp.play(tune.transpose(12).vel(0.55), b0, 8);
    harp.play(leftHand(ring), b0, 8);
    flute.play(ripples(ring, [1, 3, 5], [7]), b0, 8);
    pad.play(held(ring), b0, 8);
    kit(b0, 8, { kick: false });
    // the engine creeps in under the second half
    kick.play(four, b0 + 4, 4);
    bass.play(roll(prog(RING.slice(4))), b0 + 4, 4);
    chat.play(tickG, b0 + 4, 4);
    wave(S.turn.bar, 0.8, 0.7);
  }

  // ── turn (8-16): the tide turns. The altos sing the theme; the harp is water, in sixteenths ─────────────────────────
  {
    const b0 = S.turn.bar;
    const ring = prog(RING);
    altos.play(sungLow, b0, 8);
    harp.play(water(ring, 0.25), b0, 8);
    flute.play(ripples(ring, [1, 3, 5], [7]), b0, 8);
    pad.play(held(ring), b0, 8);
    bass.play(roll(ring), b0, 8);
    kit(b0, 8, { tick: 'x' });
    ohat.play(offHat, b0 + 4, 4);
    boom.hit(b0, '', 0.7);
    wave(S.flood.bar, 0.8, 0.8);
  }

  // ── flood (16-24): sopranos and altos in octaves; the 303 wakes under them ────────────────────────────────────────
  {
    const b0 = S.flood.bar;
    const ring = prog(RING);
    sops.play(sung, b0, 8);
    altos.play(sungLow, b0, 8);
    harp.play(water(ring, 0.25), b0, 8);
    flute.play(ripples(ring, [1, 3, 5], [7]), b0, 8);
    pad.play(held(ring), b0, 8);
    bass.play(roll(ring), b0, 8);
    acid.play(acidOf(ring), b0, 8);
    kit(b0, 8, { tick: 'x', hat: 'o' });
    clap.play(backbeat, b0 + 4, 4);
    wave(S.current.bar, 0.9, 0.9);
  }

  // ── current (24-40): the voices rest. First the harp's double of the theme, then the flute has the theme's moving bars
  //    and the choir answers with the long notes: the two have changed places ─────────────────────────────────────────
  {
    const b0 = S.current.bar;
    const ring = prog(RING);
    harp.play(double(ring, tune, 12), b0, 8);
    flute.play(ripples(ring, [1, 3, 5], [7]), b0, 8);
    pad.play(held(ring), b0, 16);
    bass.play(roll(ring), b0, 16);
    acid.play(acidOf(ring), b0, 16);
    arp.play(arpOf(ring), b0, 16);
    kit(b0, 16, { tick: 'x', hat: 'O', clap: true });
    wave(b0 + 8, 0.8, 0.8);
    // the exchange
    flute.play(blown, b0 + 8, 8);
    sops.play(longs, b0 + 8, 8);
    altos.play(longs.transpose(-12), b0 + 8, 8);
    harp.play(water(ring, 0.25), b0 + 8, 8);
    harp.play(ripples(ring, [1, 3, 5], [7], 0.95), b0 + 8, 8, { vel: 0.9 });
    wave(S.slack.bar, 0.8);
  }

  // ── slack (40-48): the water stands, and the far side of the world is in the sky: E lydian over a pedal, no kick ──
  {
    const b0 = S.slack.bar;
    const still = [{ c: I, t: 0, d: 8 }, { c: SKY, t: 8, d: 8 }, { c: I, t: 16, d: 8 }, { c: SKY, t: 24, d: 4 }, { c: V, t: 28, d: 4 }];
    boom.hit(b0, '', 0.8);
    crash.hit(b0, '', 0.6);
    pad.play(held(still, 0.7), b0, 8);
    // the harp: the chord of each two bars rolled over the pedal E, and a glissando up its five notes at the end of them
    const chordsP = s.pattern(8);
    chordsP.chord(0, ['E2', 'B2', 'E3', 'G#3', 'B3', 'E4'], 7.9, 0.8);
    chordsP.chord(8, ['E2', 'C#3', 'F#3', 'A#3', 'C#4', 'F#4'], 7.9, 0.8);
    chordsP.chord(16, ['E2', 'B2', 'E3', 'G#3', 'B3', 'E4'], 7.9, 0.8);
    chordsP.chord(24, ['E2', 'C#3', 'F#3', 'A#3', 'C#4', 'F#4'], 3.9, 0.8);
    chordsP.chord(28, ['B2', 'F#3', 'A3', 'D#4', 'F#4'], 3.9, 0.8);
    harp.play(chordsP.done(), b0, 8);
    harp.play(gliss(PENT_E, 64, 8, 3), b0 + 1, 1);
    harp.play(gliss(PENT_FS, 66, 8, 3), b0 + 3, 1);
    harp.play(gliss(PENT_E, 68, 8, 3), b0 + 5, 1);
    // the flute, alone under the arch: the head of the theme, and each time a step higher
    const free = s.notes(bars(
      '. . . . E5 . G#5 . B5 - - - - - . .',
      'C#6 - - - B5 - G#5 - - - . . . . . .',
      '. . . . F#5 . A#5 . C#6 - - - - - . .',
      'D#6 - - - C#6 - A#5 - - - . . . . . .',
      '. . . . G#5 . B5 . E6 - - - - - . .',
      'D#6 - C#6 - B5 - G#5 - - - . . . . . .',
      '. . . . A#5 . C#6 . F#6 - - - - - . .',
      'D#6 - - - B5 - A5 - F#5 - - - . . . .',
    ));
    flute.play(free, b0, 8);
    // a pulse stays: the roll far away, on the pedal (on B in the last bar), and the surf
    bass.play(roll([{ c: I, t: 0, d: 28 }, { c: V, t: 28, d: 4 }], false), b0, 8);
    kit(b0, 8, { kick: false, tick: 'g' });
    wave(S.surge.bar, 0.7);
  }

  // ── surge (48-56): the ring turns twice as fast, a chord to a half bar, and the last bar stands on B ────────────────
  {
    const b0 = S.surge.bar;
    const fast = [...prog([I, IV, VII, III, VI, II, V, I], 2), ...prog([I, IV, VII, III, VI, IIX], 2).map((g) => ({ ...g, t: g.t + 16 })), { c: V, t: 28, d: 4 }];
    harp.play(water(fast, 0.25, 0.75), b0, 7);
    harp.play(gliss(PENT_B, 59, 16, 2), b0 + 7, 1);
    pad.play(held(fast), b0, 8);
    bass.play(roll(fast, false), b0, 8);
    acid.play(acidOf(fast), b0, 8);
    arp.play(arpOf(fast), b0 + 4, 4, { from: 16 });
    // the sopranos climb through it, and leave before the top
    sops.play(s.notes(bars(
      'G#4{oo} - - - - - - - A4{oo} - - - - - - -',
      'A4{oh} - - - - - - - B4{oh} - - - - - - -',
      'C#5{oh} - - - - - - - - - - - - - - .',
      'D#5{ah} - - - - - - - E5{ah} - - - - - - -',
      'E5{ah} - - - - - - - - - - - - - - .',
      'F#5{ah}! - - - - - - - - - - - - - . .',
    )), b0, 6);
    kit(b0, 8, { breath: true, tick: 'x' });
    ohat.play(offHat, b0 + 4, 4);
    clap.play(clapRoll, b0 + 6, 2, { vel: 0.7 });
    riser.hit(b0 + 4, '', 0.9, 0, 16);
    swell.note(b0 + 7, 'A3', 4, 0.9);
  }

  // ── high (56-80): high water. The theme three times, and each time more of the choir ─────────────────────────────────
  {
    const b0 = S.high.bar;
    for (let r = 0; r < 3; r++) {
      const at = b0 + 8 * r;
      const ring = prog(r === 0 ? RING : RING_HIGH);
      boom.hit(at, '', r === 0 ? 1 : 0.7);
      crash.hit(at, '', r === 0 ? 1 : 0.85);
      crash.hit(at + 4, '', 0.6); // the crest of the great swell, with the theme's peak
      sops.play(sung, at, 8);
      altos.play(sungLow, at, 8);
      if (r >= 1) sops.play(descant, at, 8);
      if (r === 2) altos.play(harmony, at, 8);
      // the harp doubles the tune an octave over the sopranos; in the last two beats of the second and third round a glissando instead
      harp.play(double(ring, tune, 12, 1, r === 0 ? 32 : 30), at, 8);
      if (r >= 1) harp.play(gliss(PENT_E, 64, 16, 2), at + 7, 1);
      flute.play(ripples(ring, [1, 3, 5], [7]), at, 8);
      pad.play(held(ring), at, 8);
      bass.play(roll(ring), at, 8);
      acid.play(acidOf(ring), at, 8);
      arp.play(arpOf(ring), at, 8);
      kit(at, 8, { tick: 'x', hat: 'O', clap: true });
      if (r < 2) wave(at + 8, 0.8);
    }
    swell.note(S.ebb.bar - 1, 'A3', 4, 0.6);
  }

  // ── ebb (80-96): the tide goes out. The harp's double an octave lower; then the theme is gone but for its long notes,
  //    and the flute answers what nobody sings ────────────────────────────────────────────────────────────────────────
  {
    const b0 = S.ebb.bar;
    const ring = prog(RING);
    crash.hit(b0, '', 0.7);
    harp.play(double(ring, tune, 0, 0.9), b0, 8);
    flute.play(ripples(ring, [1, 3, 5], [7]), b0, 16);
    pad.play(held(ring), b0, 16);
    bass.play(roll(ring), b0, 16);
    acid.play(acidOf(ring), b0, 8);
    arp.play(arpOf(ring), b0, 8);
    kit(b0, 8, { tick: 'x', hat: 'o' });
    // the second round: eighths again, as at the beginning; the kick and the roll go out with the water
    harp.play(leftHand(ring), b0 + 8, 8);
    harp.play(longsHarp, b0 + 8, 8);
    harp.play(longsHarp.transpose(12).vel(0.55), b0 + 8, 8);
    kit(b0 + 8, 8, { breath: true, tick: 'g' });
    wave(S.bare.bar, 0.6);
  }

  // ── bare (96-105): the theme, bare on the sand: the voices and a chord of the harp to a bar; then the last chord ───
  {
    const b0 = S.bare.bar;
    const ring = prog(RING);
    boom.hit(b0, '', 0.6);
    sops.play(sungClosed, b0, 8);
    altos.play(sungClosed.transpose(-12), b0, 8);
    harp.play(rolled(ring, 0.75), b0, 8);
    flute.play(ripples(ring, [3], [7]), b0, 8);
    kit(b0, 8, { kick: false });
    wave(b0 + 8, 0.4);
    const END = b0 + 8;
    boom.hit(END, '', 0.8);
    harp.play(s.notes('[E2,B2,E3,G#3,B3,E4,G#4,B4,E5]!{ring}:16'), END, 1);
    harp.play(s.notes('. . . . . . . . E6{ring} - - - - - - -'), END, 1);
    pad.play(s.notes('[E3,B3,E4,G#4]:14 . .', { gate: 1 }), END, 1);
  }

  // ── automation ───────────────────────────────────────────────────────────────────────────────────────────────────
  // the tide in the engine: the roll creeps in, stands far away at slack water, and goes out
  bass.auto('mix.hp', [[4, 400], [7.9, 60, 'exp'], [8, 20, 'step'], [40, 220, 'step'], [48, 300, 'step'], [55.9, 50, 'exp'], [56, 20, 'step'], [88, 20], [96, 500, 'exp']]);
  bass.auto('mix.gain', [[4, -11], [8, -7.5], [16, -7, 'step'], [40, -9, 'step'], [48, -10, 'step'], [56, -6.5, 'step'], [80, -7, 'step'], [88, -8], [96, -15]]);
  kick.auto('mix.gain', [[4, -8], [8, -4], [16, -3.5, 'step'], [48, -7, 'step'], [55, -5], [56, -3, 'step'], [80, -3.5, 'step'], [88, -5, 'step'], [96, -10]]);
  // the harp leads where it has the tune (sand, the first round of the current, slack water, the end) and stands back where it is water
  harp.auto('mix.gain', [[0, 1.5], [8, -1, 'step'], [24, 1.5, 'step'], [32, 0, 'step'], [40, 1.5, 'step'], [48, -0.5, 'step'], [56, 0.5, 'step'], [80, 1, 'step'], [96, 1.5, 'step']]);
  // the flute steps back where it is nearly alone
  flute.auto('mix.gain', [[0, -1.5], [40, -2.5, 'step'], [48, -1.5, 'step'], [88, -3.5, 'step']]);
  // the 303 and the arp open with the water and close as it leaves
  acid.auto('cutoff', [[16, 320], [24, 700, 'exp'], [40, 1300, 'exp'], [48, 450, 'step'], [56, 2000, 'exp'], [56, 1100, 'step'], [80, 2000, 'exp'], [88, 300, 'exp']]);
  arp.auto('fx.filter.cutoff', [[24, 900], [40, 2600, 'exp'], [52, 800, 'step'], [56, 5000, 'exp'], [56, 3000, 'step'], [80, 4200, 'exp'], [88, 500, 'exp']]);
  // the nested waves: a swell every two bars (it crests where the theme's long note begins) and a great swell every eight (it
  // crests with the theme, in its fifth bar)
  const SMALL = { period: 8, phase: 0.75 };
  const GREAT = { period: 32, phase: 0.6875 };
  arp.lfo('fx.filter.cutoff', { ...SMALL, depth: 0.4, mode: 'exp' });
  arp.lfo('fx.filter.cutoff', { ...GREAT, depth: 0.5, mode: 'exp' });
  acid.lfo('cutoff', { ...SMALL, depth: 0.3, mode: 'exp' });
  acid.lfo('cutoff', { ...GREAT, depth: 0.4, mode: 'exp' });
  bass.lfo('cutoff', { ...GREAT, depth: 0.3, mode: 'exp' });
  pad.lfo('vowel', { ...GREAT, depth: 0.6 }); // the low choir opens from "oo" towards "ah" and closes again
  pad.lfo('mix.gain', { ...SMALL, depth: 1.2 });
  // the low choir: a hum at slack water
  pad.auto('vowel', [[0, 0.9], [40, 0.4, 'step'], [48, 0.9, 'step'], [96, 0.5, 'step']]);
  // a longer room where the water stands and at the end
  s.auto('reverb.time', [[39, 3], [40, 4, 'smooth'], [56, 3, 'step'], [95, 3], [96, 3.8, 'smooth']]);

  // ── mix ──────────────────────────────────────────────────────────────────────────────────────────────────────────
  s.setReverb({ time: 3, return: -9, lowCut: 200 });
  s.setDelay({ time: '1/8.', feedback: 0.35, return: -10 });
  s.setSidechain({ release: 0.1 });
  s.setMaster({ trim: TRIM });
});
