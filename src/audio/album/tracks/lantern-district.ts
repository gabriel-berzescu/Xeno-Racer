/**
 * Lantern District: cyberpunk with a shamisen, a koto, taiko and a shakuhachi. F#, the in scale, 112 BPM, 92 bars, 3:22.
 * The old quarter of the megacity that Xenon Ring runs through: paper lanterns under holograms, rain on tiled roofs, a festival drum
 * somewhere, and the circuit cutting through it at night.
 *
 * The scale is the in scale (miyako-bushi) on F#: F# G B C# D, with E for D on the way up. Two semitones, F#-G and C#-D, and no third:
 * the tonic chord is fifths and fourths (F# C#, or the stacked fourths F# B E), and the cadence is the step down from G to F#.
 *
 * The hook is the riff: four bars on the shamisen, dry and percussive, doubled two octaves down by the distorted bass. Its cell is six
 * sixteenths, "DON . do-ko-don .": the tonic with its upper semitone (F# . F# G F# .), then the same cell on the fifth (C# . C# D C# .),
 * then four sixteenths that turn it round, so a bar is 6 + 6 + 4. Bar 3 climbs to the octave, bar 4 falls through the scale (E C# B, G,
 * F#) and the bass answers with the same fall in the last beat. The great drum (odaiko, tuned down to F#) strikes the three accents of
 * every bar where a kick would, the middle drum (chu) plays the "do-ko-don" between them, in unison with the riff, the small drum (shime)
 * keeps the ji (ten-teke ten-teke) and the rim (ka) the backbeat. Parallel fifths stab on the accents.
 *
 * The tune is the koto's: eight bars over F#7sus4 | G | Em7 | C#m7b5 | F#7sus4 | Bm | G | F#5 (every chord inside the scale; C#m7b5, the
 * tritone C#-G, stands where a dominant would). One rhythm (long, short-short, long, short) four times, the fall B, G, F# at the end of its
 * second bar, the octave F#5 saved for bar 5 and answered by the way down through the other semitone (F#, D, C#, B). Its first two bars
 * already fit over the riff, and the riff's second half states them. In the last drop the tune's second half goes one step further, to G5,
 * the scale's semitone above the octave, and the harmony lifts to G under it for half a bar (the riff climbs to G with it). The tune's
 * last F# leans up to G and back on the pressed string (the koto's `bend`, and the lead's with it): the riff's cell once more.
 *
 * The still place: the city stops. The shakuhachi alone over rain, a pad, a low drone and the wooden fish, four slow phrases that end on
 * the tune's fall (B, G, F#), the koto answering in its rests. Then the taiko alone: single strokes that accelerate into a roll (oroshi),
 * a last stroke, the shamisen's four notes up, and the last drop. The song ends on a bell, the rain and the shakuhachi's fall.
 *
 * Form (bars): 0 intro (8: a bell, the riff alone in the rain, then the bass and the drums), 8 riff (16: full force, taiko only; the koto
 * from bar 16), 24 alley (8: half time, koto arpeggios, two calls of the shakuhachi, the riff muted from bar 28), 32 build (4), 36 drop
 * (16: the tune on the koto over a quiet lead, kick and taiko together), 52 still (12: 8 of shakuhachi, 4 of taiko), 64 drop2 (16: the
 * tune on koto and lead, the koto in octaves from bar 72, G5 in bar 76), 80 outro (12: the riff with kick and odaiko on its accents, the
 * last chord at bar 88, then bell, rain and shakuhachi).
 *
 * The mix. The taiko is the drum kit: it keys the sidechain (its odaiko does), and there is no kick until the drops, where kick and snare
 * join it; that, more than level, is what makes a drop bigger than the riff. The odaiko is shortened and the chu held back (rolls of a
 * ringing drum add up), the shime and the rim are raised, so that the kit chatters above its low end. The plucked strings sit high on
 * their faders (shamisen -1, koto +3): their notes are short and their loudness is all in the attack. The rain is a noise pad and, on
 * the tiles, short high plucks at seeded random times on F#, B, C# and E (no semitone between them).
 *
 * Harmony check. Clean at CLASH=1 and CLASH=2. The pads are voiced by hand so that the riff's two neighbour notes meet no semitone in them
 * (F#7sus4 is B E F#, with no C# and no F# under the G; "Bm" is B and E, the D is the tune's and the shamisen's); in the drops the bass
 * doubles the shamisen wherever it plays and holds the root between, so the G over the F# pedal is in both. CLASH=3 adds two lines that
 * are meant, bars 28 and 31: the muted riff's G, a sixteenth, a ninth and an octave over the sub's F# (the flat second over the tonic is
 * the mode), and six that are false (a riser's hit read as a very low note against the bass, bars 4-7 and 32-33).
 *
 * One chord per bar in HARMONY ("A>B": half a bar each); the bass and the pads read it, the stabs are written out.
 *
 * Probe: ALBUM=1 ONLY=lantern-district SPEC=1 CLASH=1 npx vitest run tests/probes/album-render.test.ts
 */
import { FLAG, defineTrack, fx, type Pattern } from '../song';

const TRIM = 4.3; // master trim in dB, found with the probe's AUTOTRIM=1

const P = ['F#7sus4', 'G', 'Em7', 'C#m7b5', 'F#7sus4', 'Bm', 'G', 'F#5'];
const P2 = ['F#7sus4', 'G', 'Em7', 'C#m7b5', 'F#7sus4>G6', 'Bm', 'G', 'F#5'];
const PEDAL = (n: number): string[] => Array.from({ length: n }, () => 'F#5');

const HARMONY: string[] = [
  ...PEDAL(8), // 0 intro
  ...PEDAL(16), // 8 riff
  ...P, // 24 alley
  'C#m7b5', 'C#m7b5', 'G', 'G', // 32 build
  ...P, ...P, // 36 drop
  'F#7sus4', 'F#7sus4', 'G', 'G', 'Em7', 'Em7', 'G', 'F#5', 'C#m7b5', 'C#m7b5', 'G', 'G', // 52 still
  ...P, ...P2, // 64 drop 2
  ...PEDAL(12), // 80 outro
];

/** Pad voicings, by hand: no note a semitone from the riff's neighbour notes (G over F#, D over C#) in their bars. */
const PAD_V: Record<string, string[]> = {
  'F#7sus4': ['B3', 'E4', 'F#4'],
  'F#5': ['C#4', 'F#4', 'C#5'],
  G: ['G3', 'B3', 'D4'],
  G6: ['G3', 'B3', 'E4'],
  Em7: ['E3', 'G3', 'B3', 'D4'],
  'C#m7b5': ['G3', 'B3', 'C#4', 'E4'],
  Bm: ['B2', 'B3', 'E4'], // no third: the shamisen and the tune have the D, and a D here would rub on their C#
};

// ── the riff: four bars; the shamisen, the bass two octaves under it, the stabs on its accents ──
const RIFF = [
  'F#3! . F#3 G3 F#3 . C#4! . C#4 D4 C#4 . E4! . C#4 B3',
  'F#3! . F#3 G3 F#3 . C#4! . C#4 D4 C#4 . B3! . G3 .',
  'F#3! . F#3 G3 F#3 . C#4! . C#4 D4 C#4 . E4! . F#4! .',
  'E4! . C#4 B3 C#4 . G3! . F#3:4 . . . .',
];
const RIFF_BASS = [
  'F#1! . F#1 G1 F#1 . C#2! . C#2 D2 C#2 . E2! . C#2 B1',
  'F#1! . F#1 G1 F#1 . C#2! . C#2 D2 C#2 . B1! . G1 .',
  'F#1! . F#1 G1 F#1 . C#2! . C#2 D2 C#2 . E2! . F#2! .',
  'E2! . C#2 B1 C#2 . G1! . F#1:4 E2 C#2 B1 G1', // the last beat: the bass answers with the fall
];
const RIFF_STAB = [
  '[F#2,C#3,F#3] . . . . . [C#3,F#3,C#4] . . . . . [E3,B3,E4] . . .',
  '[F#2,C#3,F#3] . . . . . [C#3,F#3,C#4] . . . . . [B2,F#3,B3] . . .',
  '[F#2,C#3,F#3] . . . . . [C#3,F#3,C#4] . . . . . [E3,B3,E4] . [F#3,C#4,F#4] .',
  '[E3,B3,E4] . . . . . [G2,D3,G3] . [F#2,C#3,F#3]:4 . . . .',
];
// the koto over the riff: the first two bars of the tune, then the riff's own fall an octave up
const RIFF_THEME = [
  'C#5 - - - - - B4 - C#5 - E5 - - - C#5 -',
  'B4 - - - - - - - G4 - - - F#4 - - -',
  'C#5 - - - - - B4 - C#5 - E5 - - - - -',
  'E5 - C#5 B4 C#5 - G4 - F#4 - - - - - . .',
];

// ── the drops: the riff's cell on every chord of the progression ──
const DROP_SHAM = [
  RIFF[0], // F#7sus4
  'G3! . G3 B3 G3 . D4! . D4 E4 D4 . B3! . G3 .', // G
  'E3! . E3 G3 E3 . B3! . B3 D4 B3 . E4! . D4 B3', // Em7
  'C#3! . C#3 E3 C#3 . G3! . G3 B3 G3 . C#4! . E4 .', // C#m7b5
  RIFF[2], // F#7sus4
  'B3! . B3 D4 B3 . F#4! . F#4 G4 F#4 . D4! . C#4 B3', // Bm
  'G3! . G3 B3 G3 . D4! . D4 E4 D4 . B3! . G3 .', // G
  'F#3! . F#3 G3 F#3 . C#4! . C#4 B3 G3 . F#3! . . .', // F#5
];
const DROP_STAB = [
  RIFF_STAB[0],
  '[G2,D3,G3] . . . . . [D3,G3,D4] . . . . . [G2,D3,G3] . . .',
  '[E2,B2,E3] . . . . . [B2,E3,B3] . . . . . [E3,B3,E4] . . .',
  '[C#3,G3,C#4] . . . . . [G2,C#3,G3] . . . . . [C#3,G3,C#4] . . .',
  RIFF_STAB[2],
  '[B2,F#3,B3] . . . . . [F#3,B3,F#4] . . . . . [B2,F#3,B3] . . .',
  '[G2,D3,G3] . . . . . [D3,G3,D4] . . . . . [G2,D3,G3] . . .',
  '[F#2,C#3,F#3] . . . . . [C#3,F#3,C#4] . . . . . [F#2,C#3,F#3]:4',
];
/** Bar 5 of the last pass: the harmony lifts to G under the tune's G5, and the riff climbs to G with it. */
const DROP_SHAM_5B = 'F#3! . F#3 G3 F#3 . C#4! . C#4 D4 C#4 . E4! . G4! .';
const DROP_STAB_5B = '[F#2,C#3,F#3] . . . . . [C#3,F#3,C#4] . . . . . [G2,D3,G3] . [D3,G3,D4] .';

// ── the tune (sixteenths, one bar per line) ──
const HOOK_A = [
  'C#5 - - - - - B4 - C#5 - E5 - - - C#5 -', // F#7sus4
  'B4 - - - - - - - G4 - - - F#4 - - -', // G: the fall B, G, F#
  'B4 - - - - - G4 - B4 - D5 - - - C#5 -', // Em7
  'B4 - - - - - - - . . . . C#5 - E5 -', // C#m7b5: a breath, and the way up
  'F#5 - - - - - E5 - C#5 - E5 - - - F#5 -', // F#7sus4: the octave
  'D5 - - - - - - - C#5 - - - B4 - - -', // Bm: down through the other semitone
  'G4 - - - - - B4 - C#5 - B4 - - - G4 -', // G
  'F#4 - - - - - - - - - - - . . . .', // F#5
];
const HOOK_B = [
  ...HOOK_A.slice(0, 4),
  'F#5 - - - - - E5 - F#5 - G5 - - - F#5 -', // F#7sus4, then G: the semitone above the octave
  'D5 - - - - - - - C#5 - - - B4 - - -', // Bm
  'G4 - - - - - B4 - D5 - C#5 - B4 - G4 -', // G
  'F#4 - - - - - - - - - - - . . . .', // F#5
];

// ── the alley: the koto in broken chords, the shakuhachi calling twice ──
const ALLEY_KOTO = [
  'F#4:2 B4:2 C#5:2 E5:2 C#5:2 B4:2 F#4:2 B4:2', // F#7sus4
  'G4:2 B4:2 D5:2 E5:2 D5:2 B4:2 G4:2 B4:2', // G
  'E4:2 G4:2 B4:2 D5:2 B4:2 G4:2 E4:2 G4:2', // Em7
  'C#4:2 E4:2 G4:2 B4:2 C#5:2 B4:2 G4:2 E4:2', // C#m7b5
  'F#4:2 B4:2 C#5:2 E5:2 C#5:2 B4:2 F#4:2 B4:2', // F#7sus4
  'B3:2 D4:2 F#4:2 B4:2 D5:2 B4:2 F#4:2 B3:2', // Bm
  'G4:2 B4:2 D5:2 E5:2 D5:2 B4:2 G4:2 B4:2', // G
  'F#4:2 C#5:2 F#4:2 B4:2 C#5:4 . . . .', // F#5
];
const ALLEY_SHAKU_1 = 'B4! - - - - - - - D5~ - - - C#5~ - - - | B4~ - - - - - - - - - . . . . . .'; // bars 2-3: Em7, C#m7b5
const ALLEY_SHAKU_2 = 'B4! - - - - - - - G4~ - - - - - - - | F#4~ - - - - - - - - - - - . . . .'; // bars 6-7: G, F#5 (the fall)

// ── the still place: four phrases of the shakuhachi, each two bars and a breath; the koto answers in the rests ──
const STILL_SHAKU = [
  'C#5! - - - - - - - - - - - D5~ - C#5~ - | B4~ - - - - - - - - - - - . . . .', // F#7sus4
  'F#4 - - - G4~ - - - B4~ - - - - - - - | C#5 - - - - - - - - - . . . . . .', // G
  'E5 - - - - - F#5~ - - - - - - - - - | D5~ - - - C#5~ - - - - - - - . . . .', // Em7
  'B4 - - - - - - - G4~ - - - - - - - | F#4~ - - - - - - - - - - - . . . .', // G, F#5: the fall
];
const STILL_KOTO = [
  '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . F#4 B4 E5{ring}:2',
  '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . G4 B4 D5{ring}:2',
  '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . E4 G4 B4{ring}:2',
  '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . F#4 C#5 F#5{ring}:2',
];

/** The four notes up that the shamisen plays alone in the last beat before a drop. */
const RUN_UP = 'F#3 G3 B3 C#4!';

const PC: Record<string, number> = { C: 0, 'C#': 1, D: 2, E: 4, 'F#': 6, G: 7, A: 9, B: 11 };
/** The chord's root in the bass register (E1 .. D#2). */
const bassRoot = (sym: string): number => {
  let r = PC[/^[A-G]#?/.exec(sym)![0]] + 24;
  while (r < 28) r += 12;
  while (r > 39) r -= 12;
  return r;
};
/** The chord of a bar at one of its sixteen steps ("A>B" changes at step 8). */
const chordAt = (bar: number, step: number): string => {
  const halves = HARMONY[bar].split('>');
  return halves[step < 8 ? 0 : halves.length - 1];
};

export default defineTrack({ id: 'lantern-district', title: 'Lantern District', genre: 'Cyberpunk', bpm: 112, bars: 92, tail: 5, album: 2, side: 'A', track: 4 }, (s) => {
  s.key('F#', 'phrygian'); // the tonic, for the bowl; the notes are written out (the in scale is F# phrygian without its third)
  const S = s.sections({ intro: 8, riff: 16, alley: 8, build: 4, drop: 16, still: 12, drop2: 16, outro: 12 });
  if (HARMONY.length !== s.bars) throw new Error(`lantern-district: ${HARMONY.length} chords for ${s.bars} bars`);
  const mel = (lines: string[]): Pattern => s.notes(lines.join(' | '));

  /** The pad over [from, to): the hand voicings, a chord held for as long as it stays. */
  const padOf = (from: number, to: number): Pattern => {
    const b = s.pattern(to - from);
    const segs: { at: number; sym: string; len: number }[] = [];
    for (let bar = from; bar < to; bar++) {
      const halves = HARMONY[bar].split('>');
      halves.forEach((sym, i) => {
        const at = (bar - from) * 4 + (i * 4) / halves.length;
        const last = segs[segs.length - 1];
        if (last && last.sym === sym && i === 0) last.len += 4 / halves.length;
        else segs.push({ at, sym, len: 4 / halves.length });
      });
    }
    for (const g of segs) b.chord(g.at, PAD_V[g.sym].map((n) => s.note(n)), g.len - 0.1, 0.8);
    return b.done();
  };
  /**
   * The drop's bass over [bar, bar + lines.length): sixteenths; where the shamisen plays, its note two octaves down (kept above the
   * root), with its accent; between, the root.
   */
  const bassUnder = (lines: string[], bar: number): Pattern => {
    const b = s.pattern(lines.length);
    lines.forEach((line, k) => {
      const sham = s.notes(line);
      for (let i = 0; i < 16; i++) {
        const root = bassRoot(chordAt(bar + k, i));
        const e = sham.events.find((x) => Math.abs(x.t - i * 0.25) < 1e-6);
        let n = root;
        if (e) {
          n = e.n - 24;
          while (n < root) n += 12;
        }
        const accent = e !== undefined && (e.f & FLAG.ACCENT) !== 0;
        b.note(k * 4 + i * 0.25, n, 0.2, accent ? 1 : e ? 0.82 : 0.7, accent ? FLAG.ACCENT : 0);
      }
    });
    return b.done();
  };
  /** Long roots for the sub over [from, to), a note held for as long as the chord stays. */
  const rootsOf = (from: number, to: number): Pattern => {
    const b = s.pattern(to - from);
    let bar = from;
    while (bar < to) {
      let n = 1;
      while (bar + n < to && HARMONY[bar + n] === HARMONY[bar]) n++;
      b.note((bar - from) * 4, bassRoot(HARMONY[bar]), n * 4 - 0.15, 0.8);
      bar += n;
    }
    return b.done();
  };

  // ── the mix ──
  s.setReverb({ time: 2.3, damp: 0.5, return: -10, lowCut: 200, width: 1.2 });
  s.setDelay({ time: '1/8.', feedback: 0.34, return: -12, tone: 3600 });
  s.setSidechain({ release: 0.2, curve: 1.4 });
  s.setMaster({ trim: TRIM });

  const drums = s.bus('drums', {});
  const music = s.bus('music', {});
  const low = s.bus('low', {});

  // the taiko: the great drum on F#1, the middle drum near B2, the small drum near F#4; three players
  const taiko = s.worldKit(
    { preset: 'taiko', players: 3, 'odaiko.tune': -3, 'odaiko.decay': 0.45, 'odaiko.gain': -2.5, 'chu.tune': 1, 'chu.gain': -2, 'shime.tune': -2, 'shime.gain': 3, 'ka.gain': 4, 'clack.gain': 3 },
    { name: 'taiko', gain: -8.5, reverb: 0.2, key: true, bus: 'drums' },
  );
  const temple = s.worldKit({ preset: 'temple', 'bell.tune': -1, 'bell.decay': 0.6, 'bowl.decay': 0.5 }, { name: 'temple', gain: -9, reverb: 0.3 });
  const kick = s.kick({ preset: 'darksynth-kick', decay: 0.28, drive: 8 }, { gain: -2.5, bus: 'drums', eqMid: -5, eqMidFreq: 260, eqMidQ: 0.9 });
  const snare = s.snare('darksynth-snare', { gain: -8, bus: 'drums', reverb: 0.06, fx: [fx.reverb({ gated: true, mix: 0.5, time: 1.6 })] });
  const clap = s.clap('big-clap', { gain: -14, bus: 'drums', reverb: 0.12 });
  const hat = s.hat('closed-hat', { gain: -17, pan: 0.2, bus: 'drums' });
  const crash = s.cymbal('crash', { gain: -12, reverb: 0.1, pan: -0.15 });
  const swell = s.cymbal('reverse-crash', { name: 'swell', gain: -13 });

  const sham = s.pluck('shamisen', {
    name: 'shamisen', gain: -1, pan: -0.12, hp: 110, reverb: 0.1, delay: 0.05, eqMid: 2, eqMidFreq: 2400,
    fx: [fx.drive({ drive: 5 })], comp: { threshold: -20, ratio: 3, attack: 0.004, release: 0.12, makeup: 3 },
  });
  const koto = s.pluck('koto', { name: 'koto', gain: 3, pan: 0.14, hp: 160, reverb: 0.22, delay: 0.22, comp: { threshold: -20, ratio: 2.5, attack: 0.006, release: 0.15, makeup: 2 } });
  const shaku = s.flute('shakuhachi', { name: 'shakuhachi', gain: -3, pan: -0.05, hp: 200, reverb: 0.42, delay: 0.14 });
  const drips = s.pluck({ preset: 'koto', decay: 0.5, brightness: 0.8 }, { name: 'drips', gain: -14, hp: 900, reverb: 0.4, delay: 0.3 });

  const riff = s.darkBass('dark-growl', { name: 'riff', gain: -9.5, duck: 0.5, bus: 'low' });
  const bass = s.darkBass('darksynth-bass', { name: 'bass', gain: -8, duck: 0.7, bus: 'low' });
  const sub = s.sub('sub-sine', { gain: -12, duck: 0.8, bus: 'low' });
  // the stab's grit is the synth's own drive: a drive insert on this channel cost a third of the whole render
  const stab = s.synth({ preset: 'brass-stab', drive: 9 }, { name: 'stab', gain: -4, reverb: 0.12, duck: 0.3, width: 1.3, bus: 'music' });
  const pad = s.synth('supersaw-pad', { name: 'pad', gain: -14, width: 1.5, reverb: 0.3, duck: 0.6, hp: 180, fx: [fx.chorus({ mix: 0.4 })], bus: 'music' });
  const lead = s.synth('saw-lead', { name: 'lead', gain: -10, reverb: 0.22, delay: 0.24, bus: 'music' });
  const sparkle = s.synth('square-lead', { name: 'sparkle', gain: -19, reverb: 0.25, delay: 0.3, pan: -0.1, bus: 'music' });
  const rain = s.synth({ preset: 'noise-pad', cutoff: 5200, res: 0.2, keytrack: 0 }, { name: 'rain', gain: -22, hp: 1800, width: 1.6 });
  const riser = s.riser('riser-dark', { gain: -17 });
  const boom = s.impact('impact-deep', { name: 'boom', gain: -9, reverb: 0.3 });

  sham.groove({ humanize: { time: 3, vel: 0.06 } });
  koto.groove({ humanize: { time: 4, vel: 0.06 } });

  // ── the rain: a hiss, and drips on the tiles (short high plucks at seeded random times, on four notes of the scale with no semitone between them) ──
  const rng = s.rng.fork('rain');
  const DRIP_NOTES = ['F#5', 'B5', 'C#6', 'E6', 'F#6', 'B6', 'C#7'];
  const rainOver = (bar: number, bars: number, vel = 0.8, perBeat = 2.2): void => {
    rain.note(bar, 'B6', bars * 4, vel); // noise: the note only has to keep out of the harmony check's way
    const b = s.pattern(bars);
    const count = Math.round(bars * 4 * perBeat);
    for (let i = 0; i < count; i++) {
      const t = Math.min(bars * 4 - 0.1, rng.next() * bars * 4);
      b.note(t, DRIP_NOTES[Math.floor(rng.next() * DRIP_NOTES.length)], 0.12, 0.3 + 0.5 * rng.next());
    }
    drips.play(b.done(), bar, bars);
  };

  // ── taiko patterns ──
  const TAIKO_RIFF = s.drums({
    odaiko: 'X.....X.....X...|X.....X.....X...|X.....X.....X.X.|X.....X.X.......',
    chu: '..xxx...xxx...xx|..xxx...xxx...x.|..xxx...xxx.....|..xxx.......5689',
    shime: '6.446.446.446.44|6.446.446.446.44|6.446.446.446.44|6.446.446.44....',
    ka: '....x.......x...|....x.......x..x|....x.......x...|....x.....x.....',
  });
  const TAIKO_RIFF_2 = s.drums({
    odaiko: 'X.....X.....X...|X.....X.....X...|X.....X.....X.X.|X.....X.X.......',
    chu: '..xxx...xxx...xx|..xxx...xxx...x.|..xxx...xxx.....|..xxx.....r.5689',
    shime: '6.446.446.446.44|6.446.446.446.44|6.446.446.446.44|6.446.446.44....',
    ka: '....x..x....x.xx|....x..x....x..x|....x..x....x...|....x.....x.....',
    clack: '................|................|................|........X.......',
  });
  const TAIKO_DROP = s.drums({
    odaiko: 'X.....x.....x...|X.....x.....x...',
    chu: '..xxx...xxx...xx|..xxx...xxx...x.',
    shime: '6.446.446.446.44|6.446.446.446.44',
    ka: '.......x......x.|..x....x......x.',
  });
  const TAIKO_DROP_FILL = s.drums({
    odaiko: 'X.....x.....X...',
    chu: '..xxx...xxx.5689',
    shime: '6.446.446.44....',
    ka: '.......x........',
  });
  const TAIKO_ALLEY = s.drums({
    odaiko: 'X...............|X.........x.....',
    shime: '5.335.335.335.33|5.335.335.335.33',
    ka: '........x.......|........x.....x.',
  });
  const FOUR = s.hits('X...x...x...x...');
  const FOUR_TURN = s.hits('X...x...x...x.x.');
  const BACKBEAT = s.hits('....X.......X...');
  const ACCENTS = s.hits('X.....X.....X...|X.....X.....X...|X.....X.....X.X.|X.....X.X.......');
  const kick4 = (bar: number, bars: number): void => {
    for (let b = bar; b < bar + bars; b++) kick.play((b - bar) % 4 === 3 ? FOUR_TURN : FOUR, b, 1);
  };

  /** The riff over [bar, bar + bars): shamisen, bass and stabs in unison, the taiko under them. */
  const playRiff = (bar: number, bars: number, busy = false): void => {
    sham.play(mel(RIFF), bar, bars);
    riff.play(mel(RIFF_BASS), bar, bars);
    stab.play(mel(RIFF_STAB), bar, bars);
    taiko.play(busy ? TAIKO_RIFF_2 : TAIKO_RIFF, bar, bars);
  };

  // ── intro (0-8): a bell, the riff alone in the rain over the wooden fish; from bar 4 the bass behind a filter and the drums ──
  const I = S.intro;
  temple.hit(I.bar, 'bell', 1);
  rainOver(I.bar, 8, 0.8);
  rain.auto('mix.gain', [[I.bar, -20], [I.bar + 5, -20], [I.end, -34]]);
  drips.auto('mix.gain', [[I.bar, -4], [I.bar + 5, -4], [I.end, -18]]);
  temple.play(s.drums({ mokugyo: 'x...x...x...x...' }), I.bar, 4, { vel: 0.8 });
  sham.play(mel(RIFF), I);
  riff.play(mel(RIFF_BASS), I.bar + 4, 4);
  low.auto('mix.lp', [[I.bar + 4, 220], [I.end - 0.25, 2400, 'exp'], [I.end, 20000, 'step']]);
  taiko.play(TAIKO_RIFF, I.bar + 4, 4, { only: ['shime', 'ka'], vel: 0.8 });
  taiko.play(TAIKO_RIFF, I.bar + 6, 2, { only: ['odaiko', 'chu'], from: 8, vel: 0.85 });
  riser.hit(I.bar + 4, '', 0.9, 0, 16);
  swell.note(I.end - 1, 'A3', 4, 1);

  // ── the riff (8-24): full force, the taiko alone as the drums; the koto states the head of the tune over the second half ──
  const R = S.riff;
  crash.hit(R.bar, '', 1);
  boom.hit(R.bar, '', 0.9);
  playRiff(R.bar, 4);
  playRiff(R.bar + 4, 12, true);
  crash.hit(R.bar + 8, '', 0.8);
  koto.play(mel(RIFF_THEME), R.bar + 8, 8, { vel: 0.9 });
  lead.play(mel(RIFF_THEME), R.bar + 12, 4, { vel: 0.8 });

  // ── alley (24-32): half time; koto arpeggios, the shakuhachi calls twice, the riff comes back muted ──
  const A = S.alley;
  taiko.set('mix.gain', -7, A.bar);
  bass.set('mix.gain', -11, A.bar);
  crash.hit(A.bar, '', 0.7);
  rainOver(A.bar, 8, 0.7, 1.5);
  rain.set('mix.gain', -24, A.bar);
  drips.set('mix.gain', -8, A.bar);
  taiko.play(TAIKO_ALLEY, A);
  temple.play(s.drums({ mokugyo: 'x...x...x...x...' }), A, undefined, { vel: 0.7 });
  koto.play(mel(ALLEY_KOTO), A, undefined, { vel: 0.6 });
  shaku.play(s.notes(ALLEY_SHAKU_1), A.bar + 2, 2, { vel: 0.85 });
  shaku.play(s.notes(ALLEY_SHAKU_2), A.bar + 6, 2, { vel: 0.85 });
  sham.play(mel(DROP_SHAM.slice(4)), A.bar + 4, 4, { art: 'pm', vel: 0.8 });
  bass.play(s.chords(HARMONY.slice(A.bar, A.end).join(' | '), { octave: 1 }).roots({ rhythm: 'X.....x.....x...', low: 28, len: 3 }), A);
  bass.set('cutoff', 380, A.bar);
  bass.set('drive', 8, A.bar);
  sub.play(rootsOf(A.bar, A.end), A, undefined, { vel: 0.7 });
  pad.play(padOf(A.bar, A.end), A);

  // ── build (32-36): C#m7b5, then G; the taiko rolls up, the koto in tremolo climbs, a beat for the shamisen alone ──
  const B = S.build;
  sham.set('mix.gain', -3, B.bar);
  koto.set('mix.gain', -1, B.bar);
  taiko.play(
    s.drums({
      odaiko: '6...6...6...6...|6...6...6...6...|7...7...7...7...|8...8...8.......',
      chu: '..x...x...x...x.|..x.x.x...x.x.x.|2222333344445555|444455556666....',
      shime: '4.4.4.4.4.4.4.4.|4444444444444444|5555555566666666|666666667777....',
      ka: '....x.......x...|....x.......x.x.|....x.......x...|............X...',
    }),
    B,
    undefined,
    { vel: 0.7 },
  );
  sham.play(s.notes(`${DROP_SHAM[3]} | ${DROP_SHAM[3]} | ${DROP_SHAM[1]} | G3! . G3 B3 D4! . G3 B3 D4! . B3 D4 ${RUN_UP}`), B, undefined, { vel: 0.85 });
  koto.play(s.notes(`${'B4 '.repeat(16)}| ${'C#5 '.repeat(16)}`), B.bar, 2, { vel: 0.35 });
  koto.play(s.notes(`${'D5 '.repeat(32)}| ${'E5 '.repeat(24)}${'. '.repeat(8)}`, { res: 8 }), B.bar + 2, 2, { vel: 0.45 });
  bass.play(s.chords(HARMONY.slice(B.bar, B.end).join(' | '), { octave: 1 }).roots({ rhythm: 'x.x.x.x.x.x.x.x.', low: 28 }), B.bar, B.bars - 0.25);
  bass.ramp('cutoff', B.bar, B.end, 380, 1300, 'exp');
  bass.set('drive', 14, B.bar);
  low.auto('mix.hp', [[B.bar + 2, 20], [B.end - 0.25, 200, 'exp'], [B.end, 20, 'step']]);
  stab.play(s.notes('[C#3,G3,C#4] . . . . . [G2,C#3,G3] . . . . . [C#3,G3,C#4] . . .'), B.bar, 2, { vel: 0.8 });
  stab.play(s.notes('[G2,D3,G3] . . [G2,D3,G3] . . [G2,D3,G3] . . [G2,D3,G3] . . [G2,D3,G3] . . . | [G2,D3,G3] . . [D3,G3,D4] . . [G2,D3,G3] . . [D3,G3,D4] . . . . . .'), B.bar + 2, 2, { vel: 0.9 });
  pad.play(padOf(B.bar, B.end), B.bar, B.bars - 0.25);
  pad.auto('mix.hp', [[B.bar, 180], [B.end - 0.25, 900, 'exp'], [B.end, 180, 'step']]);
  riser.hit(B.bar, '', 1, 0, 15);
  swell.note(B.end - 1, 'A3', 4, 1);

  /** A drop over [bar, bar + 16): the tune over the progression twice; `last` is the last drop (octaves, the lead, G5). */
  const playDrop = (bar: number, last: boolean): void => {
    const tune = mel(HOOK_A).then(mel(last ? HOOK_B : HOOK_A));
    boom.hit(bar, '', 1);
    crash.hit(bar, '', 1);
    crash.hit(bar + 8, '', 0.9);
    kick4(bar, 16);
    snare.play(BACKBEAT, bar, 16);
    clap.play(BACKBEAT, bar, 16);
    if (!last) hat.play(s.hits('..x...x...x...x.'), bar, 8);
    hat.play(s.hits('x3x3x3o3x3x3x3o3'), last ? bar : bar + 8, last ? 16 : 8);
    for (const b8 of [bar, bar + 8]) {
      taiko.play(TAIKO_DROP, b8, 7);
      taiko.play(TAIKO_DROP_FILL, b8 + 7, 1);
    }
    const shamLines = [...DROP_SHAM, ...DROP_SHAM];
    if (last) shamLines[12] = DROP_SHAM_5B;
    sham.play(mel(shamLines), bar, 16);
    bass.play(bassUnder(shamLines, bar), bar, 16);
    const stabLines = [...DROP_STAB, ...DROP_STAB];
    if (last) stabLines[12] = DROP_STAB_5B;
    stab.play(mel(stabLines), bar, 16, { vel: 0.85 });
    pad.play(padOf(bar, bar + 16), bar, 16);
    koto.play(tune, bar, 16);
    if (last) koto.play(tune.slice(32, 64).octave(1), bar + 8, 8, { vel: 0.8 });
    lead.play(tune, bar, 16);
    // the pressed string: the tune's last F# leans up to G and back, the riff's cell once more (the lead bends with the koto)
    for (const b of [bar + 7, bar + 15]) {
      const press: [number, number][] = [[b + 0.25, 0], [b + 0.31, 1], [b + 0.42, 1], [b + 0.48, 0]];
      koto.auto('bend', press);
      lead.auto('bend', press);
    }
    if (last) sparkle.play(tune.slice(32, 64), bar + 8, 8, { transpose: 12, vel: 0.8 });
  };

  // ── drop (36-52): the tune on the koto, a quiet lead under it; kick and taiko together ──
  const D = S.drop;
  bass.set('cutoff', 700, D.bar);
  bass.set('drive', 16, D.bar);
  bass.set('mix.gain', -8, D.bar);
  taiko.set('mix.gain', -6, D.bar);
  koto.set('mix.gain', 3, D.bar);
  sham.set('mix.gain', -3, D.bar);
  playDrop(D.bar, false);
  lead.set('mix.gain', -9, D.bar);
  lead.set('mix.gain', -8, D.bar + 8);

  // ── the still place (52-64): the shakuhachi over rain, a pad, a drone and the wooden fish; then the taiko alone, accelerating ──
  const K = S.still;
  sham.set('mix.gain', -1, K.bar);
  temple.hit(K.bar, 'bell', 0.9);
  temple.hit(K.bar, 'bowl', 0.8);
  temple.play(s.drums({ mokugyo: 'x.......x.......' }), K.bar, 8, { vel: 0.9 });
  temple.hit(K.bar + 3.75, 'chime', 0.6);
  temple.hit(K.bar + 7.75, 'chime', 0.6);
  rainOver(K.bar, 12, 0.9, 2.6);
  rain.auto('mix.gain', [[K.bar, -19], [K.bar + 8, -19], [K.end, -30]]);
  drips.auto('mix.gain', [[K.bar, -3], [K.bar + 8, -3], [K.end, -16]]);
  shaku.play(s.notes(STILL_SHAKU.join(' | ')), K.bar, 8, { vel: 0.9 });
  koto.play(s.notes(STILL_KOTO.join(' | ')), K.bar, 8, { vel: 0.5 });
  pad.play(padOf(K.bar, K.end), K.bar, K.bars - 0.25);
  pad.auto('mix.gain', [[K.bar, -9], [K.end - 0.25, -9], [K.end, -14, 'step']]);
  pad.auto('mix.hp', [[K.bar + 8, 180], [K.end - 0.25, 700, 'exp'], [K.end, 180, 'step']]);
  sub.play(rootsOf(K.bar, K.end), K.bar, K.bars - 0.25, { vel: 0.5 });
  // oroshi: sixteen beats; single strokes two beats apart that close up into a roll, a last stroke on beat 15, a beat for the shamisen
  const oroshi = s.pattern(4);
  let t = 0;
  let gap = 2;
  let n = 0;
  while (t < 15 - 0.06) {
    const p = t / 15;
    const v = 0.72 + 0.2 * p;
    if (gap > 0.45) {
      oroshi.hit(t, 'odaiko', Math.min(1, v + 0.1), FLAG.ACCENT);
      oroshi.hit(t, 'chu', v);
    } else {
      oroshi.hit(t, n % 2 === 0 ? 'chu' : 'shime', v - 0.38);
    }
    t += gap;
    gap = Math.max(0.125, gap * 0.84);
    n++;
  }
  oroshi.hit(15, 'odaiko', 1, FLAG.ACCENT).hit(15, 'chu', 1, FLAG.ACCENT).hit(15, 'clack', 1);
  taiko.play(oroshi.done(), K.bar + 8, 4);
  sham.play(s.notes(`. . . . . . . . . . . . ${RUN_UP}`), K.end - 1, 1);
  riser.hit(K.bar + 10, '', 0.8, 0, 7);
  swell.note(K.end - 1, 'A3', 4, 0.9);

  // ── drop 2 (64-80): the tune in octaves on the koto and on the lead; the second time it climbs to G5 ──
  const D2 = S.drop2;
  bass.set('cutoff', 780, D2.bar);
  bass.set('drive', 19, D2.bar);
  playDrop(D2.bar, true);
  lead.set('mix.gain', -6, D2.bar);
  sham.set('mix.gain', -3, D2.bar);

  // ── outro (80-92): the riff with the kick on its accents; the last chord, the bell, the rain and the shakuhachi's fall ──
  const O = S.outro;
  sham.set('mix.gain', -1, O.bar);
  taiko.set('mix.gain', -7.5, O.bar);
  crash.hit(O.bar, '', 1);
  boom.hit(O.bar, '', 0.9);
  playRiff(O.bar, 8, true);
  kick.play(ACCENTS, O.bar, 8);
  snare.play(BACKBEAT, O.bar, 8, { vel: 0.85 });
  koto.play(mel(RIFF_THEME), O.bar, 8);
  lead.play(mel(RIFF_THEME), O.bar + 4, 4, { vel: 0.9 });
  const last = O.bar + 8;
  stab.play(s.notes('[F#2,C#3,F#3,C#4]:16'), last, 1, { vel: 1 });
  pad.play(s.notes('[C#4,F#4,C#5]:15 .'), last, 1);
  music.auto('mix.lp', [[last, 20000], [last + 1, 1500, 'exp']]);
  riff.note(last, 'F#1', 6, 1, FLAG.ACCENT);
  sub.note(last, 'F#1', 3.5, 0.9);
  kick.hit(last, '', 1);
  taiko.hit(last, 'odaiko', 1, FLAG.ACCENT);
  taiko.hit(last, 'chu', 1);
  crash.hit(last, '', 1);
  boom.hit(last, '', 1);
  temple.hit(last, 'bell', 1);
  sham.play(s.notes('[F#3,C#4,F#4]!:8'), last, 1);
  koto.play(s.notes('[F#4,C#5,F#5]!{ring}:8'), last, 1);
  rainOver(last, 4, 0.9, 2.4);
  rain.auto('mix.gain', [[last, -30], [last + 1, -19], [O.end, -19]]);
  drips.auto('mix.gain', [[last, -16], [last + 1, -3], [O.end, -3]]);
  shaku.play(s.notes('B4 - - - - - - - G4~ - - - - - - - | F#4~ - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . .'), last + 1, 3);
  temple.hit(last + 3.5, 'mokugyo', 0.6);
  koto.play(s.notes('[F#3,C#4,F#4]{ring}:8', { vel: 0.4 }), last + 3.5, 0.5);
});
