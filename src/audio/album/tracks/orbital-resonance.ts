// Orbital Resonance: morning Goa trance for Xeno-Racer Vol. 1, side B. 141 BPM, G lydian (G A B C# D E F#: the notes of D major,
// at rest on G). No phrygian and no 303: plucks, bells and one long tune.
//
// The idea. Hyperion Ring lies in orbit round Saturn, whose moons keep time with one another: Titan goes round four times while
// Hyperion goes round three, Mimas twice for each turn of Tethys. The song is made of those two ratios.
//
// 4:3, at every scale. The kick and the roll count in fours; the tune counts in threes. Three sixteenths against the beat's four
// meet every twelve sixteenths (three beats, a "conjunction"); three beats against the bar's four meet every twelve beats (three
// bars, an "orbit"); and four orbits make a section of twelve bars, which three four-bar phrases fill as well. So the form is in
// twelves, the harmony moves by orbits (every three bars), a new layer enters at a homecoming, and the tambourine marks the
// conjunctions: the place where the cycles meet drifts across the bar (beat 1, 4, 3, 2) and is home again every third bar. The
// shaker is accented in threes, the pad is gated in threes, the echoes return after three sixteenths. 4:3 is also the perfect
// fourth: the theme opens with one (D up to G), the build is a ladder of them, and the second voice of the climax sings a fourth
// under the tune.
//
// 1:2:4, one line at three speeds. The theme is 48 units long, in sixteen cells of three (long-short, "daa da"):
//   D-G  A-B  D'-B  A--   |   D-G  A-B  E'-A  B--   |   A-B  E'C#'-  G'--  E'-D'   |   B-E'  A-B  E-F#  G--
// (the call; the call again; the climb, where the lydian C# comes a beat early and stays, to the high tonic; the way home, through
// the leading note). The lead plays it with a beat to the unit: a waltz of twelve bars over a kick in four, four phrases of one
// orbit each. Tethys (a mallet) plays the same line twice as fast and an octave higher, Mimas (a glass pluck) four times as fast
// and two octaves higher: the tune on a tape at double and at four times the speed. The two never stop, so the fast moon has told
// the whole theme ten times before the lead first plays it, and at the end of every twelve bars all three reach the last G in the
// same bar. The line was written against itself: wherever a slower voice holds C# or F#, no faster voice above it is on the D or
// the G a semitone higher (checked for all 48 units, .cache/album/orbital-resonance/canon.mjs; the major sevenths the other way
// round are the sparkle). That is why the C# sits where it does.
//
// Harmony. A drone on G that learns to climb: the bass goes G - A - B - D, an orbit each, and falls the fifth home. The pad's chords
// have no C# and no F#, so every note of the line can pass over them: G (the only one with its third), A with its second, G over
// B, D with its second. The C# is the tune's alone: the lydian fourth over the G drone in the theme, the major third of A when the
// bass moves under it. In the break and in the climax the same four roots go by four times as fast, one to a conjunction.
//
// Form (bars): dawn 0-6 (the fast moon alone, the theme's first phrase on a bell; the kick at 3), orbit 6-18 (the groove; Hyperion's
// ostinato in fours from 9), pair 18-30 (Tethys joins; the bass leaves the drone), theme 30-42 (the lead, in the tune's own octave,
// over the drone), ascent 42-54 (the theme an octave higher over the climbing bass), transit 54-66 (Hyperion's riff: three phrases
// of four bars, squarely in four, over G, E and A; Tethys answers in the rests), freefall 66-78 (the break: the kick goes, and
// without the four the theme is the waltz it always was, on a glass voice over a waltz bass), build 78-84 (the kick on the
// conjunctions only, a ladder of fourths), peak 84-96 (the theme in octaves over the riff: four phrases of three bars against three
// of four), climax 96-108 (the second voice a fourth below, a root to every conjunction, the way home turned upwards to G6), outro
// 108-121 (the layers leave at the homecomings; the lead says the last phrase, the three moons land on G in bar 119, and bar 120
// is the chord).
//
// Harmony check: CLASH=1 and CLASH=2 are clean. Four notes step aside for it (clear(), and one chord): Tethys's leading note F#5,
// an eighth long, under the last G of the tune wherever the lead plays in Tethys's own octave (ascent, peak, climax); Mimas's F#6
// under the G6 that ends the climax; the riff's G4 against the F#4 of the lower octave in the peak; and the waltz's chord on B takes
// A for G in the last orbit of the break, under the tune's F#4.
//
// Probe:  ALBUM=1 ONLY=orbital-resonance AUTOTRIM=1 SPEC=1 CLASH=1 npx vitest run tests/probes/album-render.test.ts
import { Pattern, defineTrack, fx, type SynthOpts } from '../song';

const TRIM = 2.0; // master trim in dB (AUTOTRIM=1)

/** Bars of note text joined with bar lines. */
const bars = (...b: string[]): string => b.join(' | ');

/** A counter-line that yields: drops the notes of `p` that would sound a minor second or a minor ninth against a note of `against`. */
const clear = (p: Pattern, ...against: Pattern[]): Pattern => {
  const others = against.flatMap((q) => q.events.filter((e) => e.part === ''));
  return p.filter((e) => !others.some((o) => o.t < e.t + e.d - 1e-9 && e.t < o.t + o.d - 1e-9 && (Math.abs(o.n - e.n) === 1 || Math.abs(o.n - e.n) === 13)));
};
/**
 * Phrases a line in cells, for a legato voice: the first note of every cell (`cell` beats long, counted from the start of the
 * pattern) is tongued (the note before it stops a moment early, so the envelopes start again), and the notes inside a cell are
 * slurred (held a hair into the next, so the pitch moves with the patch's fingered glide). The tune is tongued every three beats:
 * the lead itself counts in threes.
 */
const sing = (p: Pattern, cell = 3): Pattern => {
  const ev = p.events;
  return p.map((e, i) => {
    const next = ev[i + 1];
    if (!next) return e;
    const tongued = Math.abs(next.t / cell - Math.round(next.t / cell)) < 1e-9;
    return { ...e, d: next.t - e.t + (tongued ? -0.07 : 0.01) };
  });
};
/** Lets every note of a line last until the next one starts, `max` beats at the most. */
const ring = (p: Pattern, max: number): Pattern => p.legato(0.03).map((e) => ({ ...e, d: Math.min(e.d, max) }));
/** Accents the first note of every cell (`cell` beats long) and plays the others lighter. */
const lilt = (p: Pattern, cell: number, strong = 0.95, weak = 0.68): Pattern =>
  p.map((e) => ({ ...e, v: Math.abs(e.t / cell - Math.round(e.t / cell)) < 1e-9 ? strong : weak }));

// ── patches ─────────────────────────────────────────────────────────────────────────────────────────────────────────
/** The slow moon, the theme's voice: five saws and a hollow pulse, a ladder that blooms on every tongued note, a late vibrato.
 * Fingered glide: a short slide inside the cells only. No octave layer: the octave above belongs to Tethys. */
const LEAD: SynthOpts = {
  mode: 'legato', voices: 1,
  layers: [{ wave: 'saw', unison: 5, detune: 1, phase: 'free' }, { wave: 'pulse', level: 0.45, phase: 'free' }],
  pw: 0.4, pwmDepth: 0.08, pwmRate: 0.35,
  filter: 'ladder', cutoff: 2100, res: 0.28, envAmt: 1.7, fAttack: 0.004, fDecay: 0.35, fSustain: 0.5, fRelease: 0.4, keytrack: 0.6, velFilter: 0.6,
  attack: 0.006, decay: 0.6, sustain: 0.85, release: 0.4,
  glide: 0.02, glideMode: 'fingered', vibDepth: 14, vibRate: 5.2, vibDelay: 0.4, unisonDetune: 12, spread: 0.7, level: 6,
};
/** The second voice, an octave under the tune in the peak and a fourth under it in the climax: the same family, darker and
 * narrower, so the tune stays on top. */
const ORGANUM: SynthOpts = {
  ...LEAD,
  layers: [{ wave: 'saw', unison: 3, detune: 0.8, phase: 'free' }, { wave: 'tri', level: 0.6, phase: 'free' }],
  cutoff: 1700, res: 0.2, envAmt: 1.3, vibDepth: 10, vibRate: 5,
};
/** The break's voice: a glass flute (triangle, a sine an octave up, a whisper of saws and breath), slow vibrato. */
const GLASS: SynthOpts = {
  mode: 'legato', voices: 1,
  layers: [{ wave: 'tri', phase: 'free' }, { wave: 'sine', octave: 1, level: 0.2, phase: 'free' }, { wave: 'saw', unison: 3, detune: 0.5, level: 0.18, phase: 'free' }],
  filter: 'lp', cutoff: 2600, res: 0.1, keytrack: 0.4, envAmt: 0.5, fAttack: 0.2, fDecay: 1, fSustain: 0.7,
  attack: 0.05, decay: 0.8, sustain: 0.9, release: 0.9, noise: 0.03,
  glide: 0.05, glideMode: 'fingered', vibDepth: 20, vibRate: 4.8, vibDelay: 0.45, unisonDetune: 8, spread: 0.5,
};
/** Mimas, the fast moon (two octaves above the tune): a glass pluck, a little FM for the ping and a triangle for the body. */
const MIMAS: SynthOpts = {
  layers: [{ wave: 'fm' }, { wave: 'tri', level: 0.6 }],
  fmRatio: 2, fmIndex: 1.4, fmDecay: 0.05, fmSustain: 0.05,
  filter: 'lp', cutoff: 7000, res: 0.1, keytrack: 0,
  attack: 0.001, decay: 0.17, sustain: 0, release: 0.09, voices: 6, mono: true, level: 8,
  click: 0.12, clickTone: 5000, clickDecay: 0.004,
};
/** Tethys, the middle moon (an octave above the tune): a mallet, round and wooden (FM at 4:1 that dies at once, a triangle). */
const TETHYS: SynthOpts = {
  layers: [{ wave: 'tri' }, { wave: 'fm', level: 0.7 }],
  fmRatio: 4, fmIndex: 1.1, fmDecay: 0.035, fmSustain: 0,
  filter: 'lp', cutoff: 5200, res: 0.1, keytrack: 0.3,
  attack: 0.001, decay: 0.34, sustain: 0, release: 0.16, voices: 6, mono: true, level: 10,
  click: 0.18, clickTone: 2600, clickDecay: 0.006,
};
/** Hyperion, the voice that counts in fours (the ostinato, then the riff): a rubbery resonant pluck, one voice. */
const HYPERION: SynthOpts = {
  mode: 'mono', voices: 1, mono: true,
  layers: [{ wave: 'saw', phase: 'reset' }, { wave: 'pulse', level: 0.6, phase: 'reset' }],
  pw: 0.35,
  filter: 'ladder', cutoff: 620, res: 0.42, envAmt: 2.8, fAttack: 0.001, fDecay: 0.13, fSustain: 0.12, keytrack: 0.6, velFilter: 0.8,
  attack: 0.002, decay: 0.25, sustain: 0.3, release: 0.07, drive: 4, level: 15,
};
/** The pad: the supersaw pad without its sub-octave saws. */
const PADP: SynthOpts = { preset: 'supersaw-pad', layers: [{ wave: 'saw', unison: 6 }], cutoff: 2200 };

export default defineTrack({ id: 'orbital-resonance', title: 'Orbital Resonance', genre: 'Goa trance', bpm: 141, bars: 121, tail: 4.5, album: 1, side: 'B', track: 7 }, (s) => {
  s.key('G', 'lydian');
  const S = s.sections({ dawn: 6, orbit: 12, pair: 12, theme: 12, ascent: 12, transit: 12, freefall: 12, build: 6, peak: 12, climax: 12, outro: 13 });
  const ORBIT = 3; // bars: the three-beat cycle is home on the bar line every third bar

  // ── instruments ───────────────────────────────────────────────────────────────────────────────────────────────────
  const kick = s.kick('psy-kick', { gain: -3 });
  const bass = s.synth('psy-bass', { name: 'bass', gain: -6, duck: 1 });
  const sub = s.sub('sub-sine', { name: 'sub', gain: -11 });
  const clap = s.clap('clap', { gain: -9, reverb: 0.15, pan: -0.05 });
  const snare = s.snare('tight-snare', { name: 'snare', gain: -11, reverb: 0.12 });
  const chat = s.hat('tight-hat', { name: 'chat', gain: -11, pan: 0.22 });
  const ohat = s.hat('closed-hat', { name: 'ohat', gain: -11, pan: -0.15 });
  const shaker = s.perc('shaker', { name: 'shaker', gain: -15, pan: -0.35 });
  const tamb = s.perc('tambourine', { name: 'tamb', gain: -10, pan: 0.35 });
  const crash = s.cymbal('crash', { gain: -10, reverb: 0.2 });
  const swell = s.cymbal('reverse-crash', { name: 'swell', gain: -12 });
  const pad = s.synth(PADP, { name: 'pad', gain: -12, duck: 0.7, reverb: 0.35, hp: 200, fx: [fx.gate({ pattern: 'x.x' }), fx.chorus({ rate: 0.25, depth: 4 })] });
  const mimas = s.synth(MIMAS, { name: 'mimas', gain: -10, pan: 0.3, delay: 0.2, reverb: 0.2, fx: [fx.filter({ mode: 'lp', cutoff: 4000, res: 0.9, lfoRate: 1 / 12, lfoDepth: 0.8, lfoPhase: 0.25 })] }); // waxes and wanes once an orbit
  const tethys = s.synth(TETHYS, { name: 'tethys', gain: -8, pan: -0.3, delay: 0.22, reverb: 0.2 });
  const hyperion = s.synth(HYPERION, { name: 'hyperion', gain: -9, pan: 0.1, delay: 0.15, reverb: 0.1, duck: 0.3 });
  const lead = s.synth(LEAD, { name: 'lead', gain: -2, delay: 0.28, reverb: 0.25 });
  const harm = s.synth(ORGANUM, { name: 'harm', gain: -8, delay: 0.2, reverb: 0.3, pan: 0.2 });
  const glass = s.synth(GLASS, { name: 'glass', gain: -2, delay: 0.4, reverb: 0.5 });
  const bell = s.synth('fm-bell', { name: 'bell', gain: -5, delay: 0.45, reverb: 0.45, pan: 0.15 });
  const riser = s.riser('riser', { gain: -15 });
  const wash = s.riser('noise-wash', { name: 'wash', gain: -17 });
  const whoosh = s.riser('whoosh', { name: 'whoosh', gain: -16, reverb: 0.3 });
  const down = s.riser('downlifter', { name: 'down', gain: -14, reverb: 0.3 });
  const boom = s.impact('impact', { name: 'boom', gain: -7, reverb: 0.25 });

  // ── the line ─────────────────────────────────────────────────────────────────────────────────────────────────────
  // 48 units in sixteen cells of three, written with a beat to the unit (lengths in sixteenths: 8 4 is "daa da", 12 a held cell).
  // No bar lines: a cell is three beats long, so the bar line falls somewhere else in each of them.
  const P0 = 'D4:8 G4:4  A4:8 B4:4  D5:8 B4:4  A4:12'; //        the call: the fourth up, a step, up to the fifth and back
  const P1 = 'D4:8 G4:4  A4:8 B4:4  E5:8 A4:4  B4:12'; //        the call again, a step further, at rest on the third
  const P2 = 'A4:8 B4:4  E5:4 C#5:8  G5:12  E5:8 D5:4'; //       the climb: the C# comes early and stays, then the high tonic
  const P3 = 'B4:8 E5:4  A4:8 B4:4  E4:8 F#4:4  G4:12'; //       home: the fourth again (B up to E), down, and the leading note up
  const P3HIGH = 'B4:8 E5:4  A4:8 B4:4  D5:8 E5:4  G5:12'; //    the climax's way home: up the pentatonic to the high tonic
  const phrase = (t: string): Pattern => lilt(s.notes(t, { gate: 1 }), 3);
  const theme = phrase(P0).then(phrase(P1), phrase(P2), phrase(P3)); // 48 beats = 12 bars
  const themeHigh = phrase(P0).then(phrase(P1), phrase(P2), phrase(P3HIGH));
  // the three speeds: the lead's (1), Tethys's (2, an octave up), Mimas's (4, two octaves up)
  const slowLow = sing(theme); //                      D4 - G5: the theme, the break, the lower octave of the peak
  const slowUp = sing(theme.octave(1)); //             D5 - G6: the ascent and the peak
  const slowClimax = sing(themeHigh.octave(1)); //     the same with the way home turned upwards
  const midLine = theme.scaleTime(0.5).octave(1).gate(0.9); // 24 beats = 6 bars
  const fastLine = theme.scaleTime(0.25).octave(2).gate(0.9); // 12 beats = 3 bars: one orbit
  // the second voice of the climax: a fourth under the tune, a fifth under its B's (the fourth below B is F#, which would rub the
  // G's of the faster moons) and a third under the C#
  const organum = sing(lilt(s.notes([
    'A4:8 D5:4  E5:8 E5:4  A5:8 E5:4  E5:12',
    'A4:8 D5:4  E5:8 E5:4  B5:8 E5:4  E5:12',
    'E5:8 E5:4  B5:4 A5:8  D6:12  B5:8 A5:4',
    'E5:8 B5:4  E5:8 E5:4  A5:8 B5:4  D6:12',
  ].join(' '), { gate: 1 }), 3));
  // the build: a ladder of fourths, a rung to a conjunction, two octaves up
  const ladder = sing(lilt(s.notes('D4:8 G4:4  E4:8 A4:4  A4:8 D5:4  B4:8 E5:4  D5:8 G5:4  E5:8 A5:4  A5:8 D6:4  D6:12', { gate: 1 }), 3));

  // ── harmony ──────────────────────────────────────────────────────────────────────────────────────────────────────
  // pad voicings without C# and F#: any note of the theme may pass over them
  const V: Record<string, string> = { G: '[G3,B3,D4]', A: '[A3,B3,E4]', B: '[B3,D4,G4]', D: '[D4,E4,A4]', E: '[G3,B3,E4]', Bm: '[B3,D4,A4]' };
  const ROOT: Record<string, string> = { G: 'G1', A: 'A1', B: 'B1', D: 'D2', E: 'E1' };
  const CLIMB = ['G', 'A', 'B', 'D'];
  /** Chords held one after the other: [name, bars]. */
  const hold = (...spec: [string, number][]): Pattern => s.notes(spec.map(([c, n]) => `${V[c]}:${16 * n}`).join(' '), { gate: 1 });
  const TURN: Record<string, string> = { G: 'G2', A: 'A2', B: 'B2', D: 'A2', E: 'E2' };
  /**
   * The off-beat roll (psy-bass: the three sixteenths after each kick): [root, beats] one after the other. A root that stays for an
   * orbit or longer turns on its last sixteenth (the octave; under D the fifth): the roll marks the homecoming too.
   */
  const roll = (...spec: [string, number][]): Pattern =>
    s.notes(spec.flatMap(([c, n]) => Array.from({ length: n }, (_, i) => `. ${ROOT[c]} ${ROOT[c]} ${n >= 12 && i % 12 === 11 ? TURN[c] : ROOT[c]}`)).join(' '));
  const climbPad = hold(...CLIMB.map((c): [string, number] => [c, ORBIT])); // 12 bars
  const climbRoll = roll(...CLIMB.map((c): [string, number] => [c, 12]));
  /** Twelve bars of chords, one to a conjunction; `b4` is the chord on B in the last orbit. */
  const waltzPad = (b4 = 'B'): Pattern => hold(...Array.from({ length: 16 }, (_, k): [string, number] => [k === 14 ? b4 : CLIMB[k % 4], 0.75]));
  const waltzRoll = roll(...CLIMB.map((c): [string, number] => [c, 3]));

  // ── Hyperion: the voice in fours. The ostinato is a gallop to the beat (x.xx); it follows the bass.
  const OST: Record<string, string> = {
    G: 'G3 . D4 G3 B3 . D4 G3 G3 . D4 G3 E4 . D4 B3',
    A: 'A3 . E4 A3 B3 . E4 A3 A3 . E4 A3 G4 . E4 B3',
    B: 'B3 . D4 B3 E4 . D4 B3 B3 . D4 B3 G4 . E4 D4',
    D: 'A3 . D4 A3 B3 . D4 A3 A3 . D4 A3 E4 . D4 B3',
  };
  const ost = (...spec: [string, number][]): Pattern => s.notes(bars(...spec.flatMap(([c, n]) => Array.from({ length: n }, () => OST[c]))));
  // the riff: three phrases of four bars (a call of two bars and its answer); the third starts a step higher, on A
  const riff1 = s.notes(bars(
    'G3 . G3 B3 . . D4 . E4 . D4 B3 . . D4 .',
    'E4 . D4 B3 . . A3 . G3 . . . . . . .',
    'G3 . G3 B3 . . D4 . E4 . D4 E4 . . G4 .',
    'E4 . D4 E4 . . D4 . B3 . . . . . . .',
  ));
  const riff2 = riff1.slice(0, 12).then(s.notes('A4 . G4 E4 . . D4 . E4 . . . . . . .'));
  const riff3 = s.notes(bars(
    'A3 . A3 B3 . . E4 . G4 . E4 D4 . . E4 .',
    'G4 . E4 D4 . . B3 . A3 . . . . . . .',
    'A3 . A3 B3 . . E4 . G4 . E4 G4 . . A4 .',
    'B4 . A4 G4 . . E4 . A4 . . . . . . .',
  ));
  const riff = ring(riff1.then(riff2, riff3), 1); // 12 bars
  // Tethys answers in the riff's rests with cells of the line at its own speed: the fourth, the step, and over A the lydian cell
  const answers = s.silence(12).and(
    ...['D5:4 G5:2', 'A5:4 B5:2', 'D5:4 G5:2', 'E6:4 A5:2', 'A5:4 B5:2', 'E6:2 C#6:4'].map((cell, i) => s.silence(1.625 + 2 * i).then(lilt(s.notes(cell, { gate: 0.9, free: true }), 1.5))),
  );

  // ── drums
  const four = s.hits('X...X...X...X...');
  const fourEnd = s.hits('X...X...X.......'); // the last beat left out: a breath before a new section
  const conj = 'X...........x...........x...........x...........'; // three bars: a hit at every conjunction, the one at home accented
  const backbeat = s.hits('....X.......X...');
  const offHat = s.hits('..o...o...o...o.');
  const tick = s.hits('.x.g.x.g.x.g.x.g');
  const shake3 = s.hits('Xgg'.repeat(16)); // three bars of sixteenths, accented in threes
  const snareFill = s.hits('..........x..xxX');
  const snareBuild = s.hits('........x.x.xxxX');
  const roll3 = s.hits(bars('2.....2.....3...', '..3.....4.....4.', '5.5.5.5.66666666')); // the build's roll: in threes, then straight
  const roll3b = s.hits('7777888899999...');

  // ── arrangement ──────────────────────────────────────────────────────────────────────────────────────────────────
  /** A bell at the conjunctions of `n` orbits from `bar`: G at home, D at the three others (short in the score: a bell rings). */
  const pings = (bar: number, n: number, vel = 0.6): void => {
    for (let k = 0; k < 4 * n; k++) bell.note(bar + (3 * k) / 4, k % 4 === 0 ? 'G6' : 'D6', 0.25, k % 4 === 0 ? vel : vel * 0.6);
  };

  // dawn: the fast moon alone over the pad, the theme's first phrase on the bell; the kick and the roll at the first homecoming
  whoosh.hit(S.dawn.bar, '', 0.8, 0, 12);
  pad.play(hold(['G', 6]), S.dawn);
  mimas.play(fastLine, S.dawn);
  bell.play(phrase(P0).octave(1), S.dawn.bar, ORBIT);
  kick.play(four, S.dawn.bar + 3, 2);
  kick.play(fourEnd, S.dawn.end - 1, 1);
  bass.play(roll(['G', 12]), S.dawn.bar + 3, 3);
  shaker.play(shake3, S.dawn.bar + 3, 3);
  riser.hit(S.dawn.bar + 4, '', 0.8, 0, 8);
  snare.play(snareFill, S.dawn.end - 1, 1);
  swell.note(S.dawn.end - 1, 'A3', 4, 0.9);

  // orbit: the groove on the G drone, a new layer at every homecoming: Hyperion's ostinato at 9, the ticks and a bell on the
  // conjunctions at 12, the tambourine on them and the bell's second phrase at 15
  boom.hit(S.orbit.bar, '', 0.8);
  crash.hit(S.orbit.bar, '', 1);
  kick.play(four, S.orbit.bar, S.orbit.bars - 1);
  kick.play(fourEnd, S.orbit.end - 1, 1);
  bass.play(roll(['G', 12]), S.orbit);
  ohat.play(offHat, S.orbit);
  shaker.play(shake3, S.orbit);
  pad.play(hold(['G', 12]), S.orbit);
  mimas.play(fastLine, S.orbit);
  hyperion.play(ost(['G', 9]), S.orbit.bar + 3, 9);
  chat.play(tick, S.orbit.bar + 6, 6);
  pings(S.orbit.bar + 6, 1, 0.45);
  bell.play(phrase(P1).octave(1), S.orbit.bar + 9, ORBIT); // the call again, as far as the bell knows it
  tamb.play(s.hits(conj), S.orbit.bar + 9, 3);
  snare.play(snareFill, S.orbit.bar + 5, 1);
  snare.play(snareBuild, S.orbit.end - 1, 1);
  swell.note(S.orbit.end - 1, 'A3', 4, 1);

  // pair: Tethys joins, the same line at half Mimas's speed and an octave below it; the bass leaves the drone at 24 (A) and 27 (D)
  boom.hit(S.pair.bar, '', 0.9);
  for (const b of [S.pair.bar, S.pair.bar + 6]) crash.hit(b, '', 1);
  kick.play(four, S.pair.bar, S.pair.bars - 1);
  kick.play(fourEnd, S.pair.end - 1, 1);
  bass.play(roll(['G', 24], ['A', 12], ['D', 12]), S.pair);
  ohat.play(offHat, S.pair);
  chat.play(tick, S.pair);
  shaker.play(shake3, S.pair);
  clap.play(backbeat, S.pair);
  tamb.play(s.hits(conj), S.pair.bar + 6, 6);
  pad.play(hold(['G', 6], ['A', 3], ['D', 3]), S.pair);
  mimas.play(fastLine, S.pair);
  tethys.play(midLine, S.pair);
  hyperion.play(ost(['G', 6], ['A', 3], ['D', 3]), S.pair);
  snare.play(snareFill, S.pair.bar + 5, 1);
  snare.play(snareBuild, S.pair.end - 1, 1);
  swell.note(S.pair.end - 1, 'A3', 4, 1);

  // theme: the slow moon. The lead plays the line with a beat to the unit, in the tune's own octave, over the drone
  boom.hit(S.theme.bar, '', 1);
  crash.hit(S.theme.bar, '', 1);
  kick.play(four, S.theme);
  bass.play(roll(['G', 12]), S.theme);
  ohat.play(offHat, S.theme);
  shaker.play(shake3, S.theme);
  clap.play(backbeat, S.theme);
  pad.play(hold(['G', 12]), S.theme);
  mimas.play(fastLine, S.theme);
  tethys.play(midLine, S.theme);
  hyperion.play(ost(['G', 12]), S.theme);
  lead.play(slowLow, S.theme);
  snare.play(snareFill, S.theme.end - 1, 1);
  swell.note(S.theme.end - 1, 'A3', 4, 0.8);

  // ascent: the theme an octave higher (2:1), in Tethys's own octave, while the bass climbs G - A - B - D, an orbit each
  crash.hit(S.ascent.bar, '', 1);
  kick.play(four, S.ascent.bar, S.ascent.bars - 1);
  kick.play(fourEnd, S.ascent.end - 1, 1);
  bass.play(climbRoll, S.ascent);
  ohat.play(offHat, S.ascent);
  shaker.play(shake3, S.ascent);
  clap.play(backbeat, S.ascent);
  chat.play(tick, S.ascent);
  tamb.play(s.hits(conj), S.ascent);
  pad.play(climbPad, S.ascent);
  mimas.play(fastLine, S.ascent);
  tethys.play(clear(midLine.repeat(2), slowUp), S.ascent);
  hyperion.play(ost(...CLIMB.map((c): [string, number] => [c, ORBIT])), S.ascent);
  lead.play(slowUp, S.ascent);
  snare.play(snareFill, S.ascent.bar + 5, 1);
  snare.play(snareBuild, S.ascent.end - 1, 1);
  swell.note(S.ascent.end - 1, 'A3', 4, 0.8);

  // transit: the riff, in fours, over G, E and A (four bars each); lean, the fast moon still turning above; all stop at 65.5
  boom.hit(S.transit.bar, '', 0.8);
  for (const b of [S.transit.bar, S.transit.bar + 4, S.transit.bar + 8]) crash.hit(b, '', b === S.transit.bar ? 1 : 0.7);
  kick.play(four, S.transit.bar, S.transit.bars - 1);
  kick.play(s.hits('X...X...........'), S.transit.end - 1, 1);
  bass.play(roll(['G', 16], ['E', 16], ['A', 16]), S.transit.bar, S.transit.bars - 0.5);
  ohat.play(offHat, S.transit.bar, S.transit.bars - 0.5);
  clap.play(backbeat, S.transit.bar, S.transit.bars - 0.5);
  shaker.play(shake3, S.transit.bar, S.transit.bars - 0.5);
  chat.play(tick, S.transit.bar + 4, 7.5);
  tamb.play(backbeat, S.transit.bar + 8, 3.5);
  pad.play(hold(['G', 4], ['E', 4], ['A', 4]), S.transit.bar, S.transit.bars - 0.5);
  mimas.play(fastLine, S.transit);
  hyperion.play(riff, S.transit);
  tethys.play(answers, S.transit);
  snare.play(snareFill, S.transit.bar + 3, 1);
  snare.play(snareFill, S.transit.bar + 7, 1);

  // freefall: the kick goes, the cycles carry on turning. Without the four the tune is a waltz: a sub on the first beat of every
  // cell, a chord to the cell (G A B D, the climb four times as fast), the theme on the glass voice
  down.hit(S.freefall.bar, '', 0.9, 0, 8);
  boom.hit(S.freefall.bar, '', 0.7);
  for (let k = 0; k < 16; k++) sub.note(S.freefall.bar + (3 * k) / 4, ROOT[CLIMB[k % 4]], 2.6, 0.8);
  pad.play(waltzPad('Bm'), S.freefall); // Bm in the last orbit: its G would rub the tune's F#
  glass.play(slowLow, S.freefall);
  mimas.play(fastLine, S.freefall);
  tethys.play(midLine, S.freefall);
  shaker.play(shake3, S.freefall);
  pings(S.freefall.bar, 4, 0.35);

  // build: the kick comes back on the conjunctions only (every three beats); a ladder of fourths on the lead, the roll on D, a
  // snare roll that starts in threes
  kick.play(s.hits(conj), S.build.bar, S.build.bars - 0.5);
  sub.note(S.build.bar, 'D2', 11.5, 0.7);
  bass.play(roll(['D', 12]), S.build.bar + 3, 2.75);
  pad.play(hold(['D', 6]), S.build.bar, S.build.bars - 0.25);
  lead.play(ladder, S.build.bar, S.build.bars - 0.25);
  mimas.play(fastLine, S.build.bar, S.build.bars - 0.25);
  tethys.play(midLine, S.build.bar, S.build.bars - 0.25);
  shaker.play(shake3, S.build);
  chat.play(tick, S.build.bar + 3, 3);
  snare.play(roll3, S.build.bar + 2, 3);
  snare.play(roll3b, S.build.end - 1, 1);
  riser.hit(S.build.bar, '', 1, 0, 24);
  wash.hit(S.build.end - 2, '', 1, 0, 8);
  swell.note(S.build.end - 1, 'A3', 4, 1);

  // peak: the four is back and the theme, an octave up, turns over the riff: four phrases of three bars against three of four
  boom.hit(S.peak.bar, '', 1);
  for (const b of [S.peak.bar, S.peak.bar + 6]) crash.hit(b, '', 1);
  kick.play(four, S.peak.bar, S.peak.bars - 1);
  kick.play(fourEnd, S.peak.end - 1, 1);
  bass.play(climbRoll, S.peak);
  ohat.play(offHat, S.peak);
  chat.play(tick, S.peak);
  shaker.play(shake3, S.peak);
  clap.play(backbeat, S.peak);
  tamb.play(s.hits(conj), S.peak);
  pad.play(climbPad, S.peak);
  mimas.play(fastLine, S.peak);
  tethys.play(clear(midLine.repeat(2), slowUp), S.peak);
  hyperion.play(clear(riff, slowLow), S.peak);
  lead.play(slowUp, S.peak);
  harm.play(slowLow, S.peak); // the tune in octaves (2:1), before the fourth (4:3) of the climax
  snare.play(snareFill, S.peak.bar + 5, 1);
  snare.play(snareBuild, S.peak.end - 1, 1);
  swell.note(S.peak.end - 1, 'A3', 4, 1);

  // climax: the second voice a fourth under the tune; the four roots go by at every conjunction (the waltz bass under the kick)
  boom.hit(S.climax.bar, '', 1);
  for (const b of [S.climax.bar, S.climax.bar + 6]) crash.hit(b, '', 1);
  kick.play(four, S.climax);
  bass.play(waltzRoll, S.climax);
  ohat.play(offHat, S.climax);
  chat.play(tick, S.climax);
  shaker.play(shake3, S.climax);
  clap.play(backbeat, S.climax);
  tamb.play(s.hits(conj), S.climax);
  pad.play(waltzPad(), S.climax);
  mimas.play(clear(fastLine.repeat(4), slowClimax), S.climax);
  tethys.play(clear(midLine.repeat(2), slowClimax, organum), S.climax);
  hyperion.play(riff, S.climax);
  lead.play(slowClimax, S.climax);
  harm.play(organum, S.climax);
  snare.play(snareFill, S.climax.bar + 5, 1);
  snare.play(snareBuild, S.climax.end - 1, 1);

  // outro: back on the drone. The bell's call as at dawn, the layers leave at the homecomings; the lead says the last phrase in
  // its own octave, the three moons land on G in bar 119 (the lead on its second beat, Tethys on the and of three, Mimas on the
  // last sixteenths), and bar 120 is the chord
  const last = S.outro.end - 1;
  boom.hit(S.outro.bar, '', 0.9);
  crash.hit(S.outro.bar, '', 1);
  kick.play(four, S.outro.bar, 11);
  bass.play(roll(['G', 36]), S.outro.bar, 9);
  ohat.play(offHat, S.outro.bar, 6);
  chat.play(tick, S.outro.bar, 6);
  clap.play(backbeat, S.outro.bar, 3);
  shaker.play(shake3, S.outro.bar, 9);
  tamb.play(s.hits(conj), S.outro.bar, 3);
  pad.play(hold(['G', 12]), S.outro.bar, 12);
  mimas.play(fastLine, S.outro.bar, 12);
  tethys.play(midLine, S.outro.bar, 12);
  hyperion.play(ost(['G', 6]), S.outro.bar, 6);
  bell.play(phrase(P0).octave(1), S.outro.bar, ORBIT);
  pings(S.outro.bar + 3, 2, 0.4);
  lead.play(sing(phrase(P3)), S.outro.bar + 9, ORBIT);
  pad.play(s.notes('[G3,B3,D4,G4]:16', { gate: 1 }), last, 1);
  sub.note(last, 'G1', 4, 0.8);
  bell.note(last, 'G5', 4, 0.8);
  bell.note(last, 'D6', 4, 0.6);
  boom.hit(last, '', 0.7);

  // ── automation ───────────────────────────────────────────────────────────────────────────────────────────────────
  // dawn opens: the pad from a high-pass, the fast moon from a low-pass, the roll arrives thin and fills out
  pad.auto('mix.hp', [[S.dawn.bar, 900], [S.dawn.end, 200, 'exp'], [S.build.bar, 200], [S.build.end - 0.25, 1200, 'exp'], [S.build.end, 200, 'step']]);
  pad.auto('fx.gate.depth', [[S.dawn.bar, 0.2], [S.orbit.bar, 0.8, 'step'], [S.theme.bar, 0.6, 'step'], [S.freefall.bar, 0, 'step'], [S.build.bar, 0.5, 'step'], [S.peak.bar, 1, 'step'], [last, 0, 'step']]);
  pad.auto('mix.gain', [[S.dawn.bar, -9], [S.dawn.end, -12], [S.freefall.bar, -12], [S.freefall.bar, -8, 'step'], [S.build.bar, -10, 'step'], [S.peak.bar, -12, 'step'], [last, -8, 'step']]);
  mimas.auto('fx.filter.cutoff', [
    [S.dawn.bar, 700], [S.dawn.end, 4000, 'exp'], [S.transit.bar, 3000, 'step'], [S.freefall.bar, 2200, 'step'], [S.build.bar, 2200], [S.build.end, 4000, 'exp'],
    [S.outro.bar + 6, 4000], [last, 900, 'exp'],
  ]);
  bass.auto('mix.hp', [[S.dawn.bar + 3, 400], [S.dawn.end, 90, 'exp'], [S.dawn.end, 20, 'step'], [S.build.bar + 3, 300, 'step'], [S.build.end - 0.25, 30, 'exp'], [S.build.end, 20, 'step']]);
  shaker.auto('mix.gain', [[S.dawn.bar + 3, -28], [S.dawn.end, -15, 'in'], [S.freefall.bar, -18, 'step'], [S.build.end, -15, 'step']]);
  // Hyperion: muted while it is an ostinato, open when it is the riff
  hyperion.auto('cutoff', [
    [S.orbit.bar + 3, 300], [S.orbit.end, 620, 'exp'], [S.transit.bar, 1100, 'step'], [S.transit.end, 1500, 'exp'], [S.peak.bar, 1000, 'step'], [S.climax.end, 1400, 'exp'],
    [S.outro.bar, 620, 'step'], [S.outro.bar + 6, 250, 'exp'],
  ]);
  hyperion.auto('mix.gain', [[S.orbit.bar, -8], [S.theme.bar, -10, 'step'], [S.transit.bar, -3, 'step'], [S.peak.bar, -7, 'step'], [S.outro.bar, -9, 'step']]);
  mimas.auto('mix.gain', [[S.dawn.bar, -10], [S.theme.bar, -13, 'step'], [S.transit.bar, -12, 'step'], [S.freefall.bar, -14, 'step'], [S.build.bar, -14], [S.build.end, -13], [S.outro.bar, -11, 'step']]);
  tethys.auto('mix.gain', [[S.pair.bar, -9], [S.theme.bar, -12, 'step'], [S.transit.bar, -8, 'step'], [S.freefall.bar, -13, 'step'], [S.peak.bar, -12, 'step'], [S.outro.bar, -10, 'step']]);
  // the lead: the ladder comes from far away; the last phrase closes
  lead.auto('cutoff', [[S.build.bar, 700], [S.build.end, 2100, 'exp'], [S.outro.bar + 9, 1500, 'step'], [last, 900, 'exp']]);
  harm.auto('mix.gain', [[S.peak.bar, -11], [S.climax.bar, -8, 'step']]);
  lead.auto('mix.gain', [[S.theme.bar, -2], [S.ascent.bar, -3, 'step'], [S.build.bar, -6, 'step'], [S.peak.bar, -3, 'step'], [S.climax.bar, -2.5, 'step'], [S.outro.bar, -5, 'step']]);
  // delay throws on the held ends of the second and the last phrase
  for (const b of [S.theme.bar, S.ascent.bar, S.peak.bar, S.climax.bar]) {
    lead.auto('mix.delay', [[b + 5, 0.28], [b + 5.25, 0.6, 'step'], [b + 6, 0.28, 'step'], [b + 11.25, 0.6, 'step'], [b + 12, 0.28, 'step']]);
  }
  s.auto('reverb.time', [[S.transit.end - 1, 3], [S.freefall.bar, 5, 'smooth'], [S.build.end - 1, 4.5], [S.peak.bar, 3, 'step']]);

  // ── mix ──────────────────────────────────────────────────────────────────────────────────────────────────────────
  s.setReverb({ time: 3, return: -9, lowCut: 200 });
  s.setDelay({ time: '1/8.', feedback: 0.36, return: -9 }); // a dotted eighth: the echoes come back in threes
  s.setSidechain({ release: 0.1 });
  s.setMaster({ trim: TRIM });
});
