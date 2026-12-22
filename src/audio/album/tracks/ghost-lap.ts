// Ghost Lap: darksynth noir for Xeno-Racer Vol. 1, side B. 104 BPM, C minor. A time trial at night against the ghost of your own best lap.
//
// The idea: the song is a canon at one bar. The THEME is the lap. The ghost (a pale voice an octave above) drives it one bar ahead and
// the lead chases it, note for note; in the second build the gap closes (four beats, two, one, half a beat, level), and in the last drop
// the order is turned round: the lead goes first and the ghost follows one bar behind. The lead crosses the line on the tonic (the
// leading tone B goes up to C for the only time in the song), and one bar later the pale voice plays the same two notes after it:
// the lap just driven is the new ghost.
//
// The theme is written so that the canon works by itself. Every chord lasts two bars; in the first of them the theme moves ("da-di-DAAH,
// da-di-DAAAH": two anapaests, the second ending on a long note), in the second it holds that note for two beats and then rests. So
// while one voice moves the other holds or is silent, and what the follower plays is always over the chord it was written for:
//   Cm  G C Eb.. D C Eb~~~   Ab  Ab C Eb.. G Eb F~~~   Fm  C Eb F.. Ab F G~~~   G7  D G B.. Ab F G~~~
// The long notes climb Eb, F, G and the last bar reaches over them to the flat ninth, Ab, and falls back to G: the lap never ends on C
// until the last one. The second time round the last bar goes over the top (D6).
//
// Harmony: i VI iv V, two bars each (Cm Ab Fm G7). The G7 is written Bdim: the pad and the stabs leave its root to the bass, so that the
// theme's Ab can pass over it. The first build goes through the relative major (Eb Fm G7), the break starts on a deceptive cadence
// (Ab Eb Fm Ab) and has a tune of its own in long notes, and the outro closes plagally (Cm Ab Fm Cm): no dominant after the line.
//
// Form (88 bars, 3:28): intro 0-8 (the ghost alone, the theme), verse 8-24 (the lead learns the lap an octave down; from bar 16 the
// ghost is back, two octaves ahead, the lead a bar behind), build 24-32, drop 32-48 (the canon, the ghost ahead, half-time drums),
// break 48-56, build2 56-64 (the gap closes), drop2 64-80 (the lead ahead, four on the floor), outro 80-88.
//
// CLASH=1 and CLASH=2 are clean: no clash is meant. The two voices do meet a seventh or a ninth apart (F under Eb in the Ab bars, G under F
// in the F minor ones): chord tones of the bar they sound in.
//
// Probe: ALBUM=1 ONLY=ghost-lap AUTOTRIM=1 SPEC=1 CLASH=1 npx vitest run tests/probes/album-render.test.ts
import { defineTrack, fx } from '../song';
import type { Pattern, SynthOpts } from '../song';

const TRIM = 3.5; // master trim in dB (AUTOTRIM)

// ── the harmony: one chord per bar ───────────────────────────────────────────
const LOOP = ['Cm', 'Cm', 'Ab', 'Ab', 'Fm', 'Fm', 'Bdim', 'Bdim'];
const BUILD = ['Eb', 'Eb', 'Fm', 'Fm', 'Bdim', 'Bdim', 'Bdim', 'Bdim'];
const BREAK = ['Ab', 'Ab', 'Eb', 'Eb', 'Fm', 'Fm', 'Ab', 'Ab'];
const BUILD2 = ['Fm', 'Fm', 'Bdim', 'Bdim', 'Bdim', 'Bdim', 'Bdim', 'Bdim'];
const OUTRO = ['Cm', 'Cm', 'Ab', 'Ab', 'Fm', 'Fm', 'Cm', 'Cm'];
/** The bass note of each chord: low, and the octave above it for the pops. */
const BASS: Record<string, [string, string]> = { Cm: ['C2', 'C3'], Ab: ['Ab1', 'Ab2'], Fm: ['F1', 'F2'], Bdim: ['G1', 'G2'], Eb: ['Eb2', 'Eb3'] };

// ── the theme: the lap (sixteenth-note grid, one bar per line; the lead's octave) ──
const HOLD = '- - - - - - - - . . . . . . . .'; // the long note for two more beats, then two beats of rest: room for the other voice
const T1 = 'G4 - C5 Eb5~ - - - - D5 - C5 Eb5~ - - - -'; // Cm
const T3 = 'Ab4 - C5 Eb5~ - - - - G5 - Eb5 F5~ - - - -'; // Ab
const T5 = 'C5 - Eb5 F5~ - - - - Ab5 - F5 G5~ - - - -'; // Fm
const T7 = 'D5 - G5 B5~ - - - - Ab5 - F5 G5~ - - - -'; // G7: the flat ninth falls back to the fifth of the key
const T7_TOP = 'D5 - G5 B5~ - - - - D6 - Ab5 G5~ - - - -'; // the second time: over the top (D6), and the flat ninth from there
const FINISH = '- - - - - - - - . . . . B5 - - -'; // the last bar of the last lap: the leading tone, which goes up to C on the line
const LAP = [T1, HOLD, T3, HOLD, T5, HOLD, T7, HOLD].join(' | ');
const LAP_TOP = [T1, HOLD, T3, HOLD, T5, HOLD, T7_TOP, HOLD].join(' | ');
const LAP_LAST = [T1, HOLD, T3, HOLD, T5, HOLD, T7_TOP, FINISH].join(' | ');

// the break's own tune, in long notes (bar 0 leaves two beats for the end of the canon)
const BREAK_TUNE = [
  '. . . . . . . . Eb5 - - - - - - -', // Ab
  'Ab5 - - - - - - - - - - - G5 - - -',
  '- - - - - - - - Bb5 - - - - - - -', // Eb
  'G5 - - - - - - - - - - - F5 - - -',
  '- - - - - - - - Ab5 - - - - - - -', // Fm
  'C6 - - - - - - - - - - - Bb5 - - -',
  'Ab5 - - - - - - - Eb5 - - - - - - -', // Ab
  'C5 - - - - - - - - - - - . . . .',
].join(' | ');
// the ghost in the break: the head of the theme, far ahead, once in each chord
const REST = '. . . . . . . . . . . . . . . .';
const BREAK_GHOST = [REST, 'Ab5 - C6 Eb6~ - - - - . . . . . . . .', REST, 'G5 - Bb5 Eb6~ - - - - . . . . . . . .', REST, 'Ab5 - C6 F6~ - - - - . . . . . . . .', REST, 'Eb5 - Ab5 C6~ - - - - . . . . . . . .'].join(' | ');

// ── the voices ───────────────────────────────────────────────────────────────
/** The ghost: the same articulation as the lead (legato, a little glide, vibrato) with none of its weight: a triangle, its octave, breath. */
const GHOST: SynthOpts = {
  layers: [{ wave: 'tri', level: 1 }, { wave: 'sine', octave: 1, level: 0.3 }],
  mode: 'legato', voices: 1, glide: 0.06, filter: 'lp', cutoff: 5000, res: 0.1, keytrack: 0.5, noise: 0.12,
  attack: 0.04, decay: 0.5, sustain: 0.85, release: 0.5, vibDepth: 14, vibRate: 5.2, vibDelay: 0.3,
};

export default defineTrack({ id: 'ghost-lap', title: 'Ghost Lap', genre: 'Cyberpunk', bpm: 104, bars: 88, tail: 5, album: 1, side: 'B', track: 8 }, (s) => {
  s.key('C', 'minor');
  const S = s.sections({ intro: 8, verse: 16, build: 8, drop: 16, break: 8, build2: 8, drop2: 16, outro: 8 });

  // ── instruments ──
  const kick = s.kick('darksynth-kick', { gain: -5 });
  const snare = s.snare('darksynth-snare', { gain: -2, eqHigh: -2, reverb: 0.12, fx: [fx.reverb({ gated: true })] });
  const clap = s.clap('big-clap', { gain: -7, reverb: 0.1 });
  const hat = s.hat('dark-hat', { gain: -8, pan: 0.15 });
  const tom = s.tom('synth-tom', { gain: -7, reverb: 0.15 });
  const crash = s.cymbal('crash-dark', { gain: -10, reverb: 0.15 });
  const swell = s.cymbal('reverse-crash', { name: 'swell', gain: -12 });
  const bass = s.darkBass('darksynth-bass', { gain: -5, duck: 0.8 });
  const sub = s.sub('sub-sine', { gain: -10, duck: 0.8 });
  const pad = s.synth('warm-pad', { name: 'pad', gain: -7, reverb: 0.3, duck: 0.6, fx: [fx.chorus()] });
  const arp = s.synth('dark-pluck', { name: 'arp', gain: -7, reverb: 0.15, delay: 0.25, duck: 0.4, pan: 0.2 });
  const stab = s.synth('brass-stab', { name: 'stab', gain: -6, reverb: 0.2, duck: 0.3 });
  const lead = s.synth('saw-lead', { name: 'lead', gain: -2, pan: 0.12, reverb: 0.22, delay: 0.25 });
  const ghost = s.synth(GHOST, { name: 'ghost', gain: -6, pan: -0.3, hp: 400, reverb: 0.5, delay: 0.4, fx: [fx.chorus()] });
  const bell = s.synth('fm-bell', { name: 'bell', gain: -13, reverb: 0.4, delay: 0.3, pan: -0.1 });
  const riser = s.riser('riser-dark', { gain: -14 });
  const boom = s.impact('impact', { name: 'boom', gain: -6, reverb: 0.25 });

  // ── builders: every part reads the chord list of its section ──
  /** 'Cm Cm Ab Ab' as 'Cm . Ab .': a chord that lasts two bars is one held chord, not two strokes. */
  const prog = (list: string[]): string => list.map((c, i) => (i > 0 && list[i - 1] === c ? '.' : c)).join(' ');
  const chordsOf = (list: string[]) => s.chords(prog(list), { octave: 3, lead: true });
  /** A bass line: one shape per bar, 'r' the low note, 'R' the octave above it with an accent, '.' a rest; `turn` is the last bar of every eight (the walk up the dominant chord, back to C). */
  const bassLine = (list: string[], shape: string, turn?: string): Pattern =>
    s.notes(list.map((c, i) => (turn && i % 8 === 7 ? turn : [...shape].map((k) => (k === 'r' ? BASS[c][0] : k === 'R' ? `${BASS[c][1]}!` : '.')).join(' '))).join(' | '));
  const subLine = (list: string[]): Pattern => s.notes(list.map((c) => `${BASS[c][0]}:16`).join(' | '));

  const lap = s.notes(LAP);
  const lapTop = s.notes(LAP_TOP);
  const lapLast = s.notes(LAP_LAST);
  const twoLaps = lap.then(lapTop);

  // drums
  const heart = s.hits('7..5............');
  const kHalf = s.hits('X.........x.....');
  const kDrop = s.hits('X.....x...x.....');
  const kFour = s.hits('X...x...X...x...');
  const snHalf = s.hits('........X.......');
  const snBack = s.hits('....X.......X...');
  const hats8 = s.hits('x.x.x.x.x.x.x.xo');
  const hats16 = s.hits('xxXxxxXxxxXxxxXo');
  const roll = s.hits('1.2.3.4.5.6.7.8. | 123456789999....'); // the last beat is silent
  const fill = s.notes('. . . . . . . . G3 . G3 . D3 . D3 A2');

  // ── intro: the ghost alone drives the lap ──
  const cIntro = chordsOf(LOOP);
  pad.play(cIntro, S.intro);
  arp.play(s.arp(cIntro, { order: 'up', octaves: 1, mask: 'x...x...x...x.x.' }), S.intro);
  ghost.play(lap, S.intro, undefined, { transpose: 12 });
  kick.play(heart, S.intro.bar + 4, 4);
  sub.play(subLine(LOOP), S.intro.bar + 4, 4, { from: 16 });
  riser.hit(S.verse.bar - 2, '', 1, 0, 8);
  swell.note(S.verse.bar - 1, 'A3', 4, 1);

  // ── verse: the lead learns the lap an octave down; then the ghost is back, far ahead, and the lead a bar behind it ──
  const VERSE = [...LOOP, ...LOOP];
  const cVerse = chordsOf(VERSE);
  crash.hit(S.verse.bar, '', 0.8);
  pad.play(cVerse, S.verse);
  kick.play(kHalf, S.verse, undefined, { vel: 0.85 });
  snare.play(snHalf, S.verse);
  hat.play(hats8, S.verse);
  bass.play(bassLine(VERSE, 'r.rrr.rrr.rrR.rr'), S.verse);
  sub.play(subLine(VERSE), S.verse);
  lead.play(lap, S.verse.bar, 8, { transpose: -12 });
  ghost.play(lap, S.verse.bar + 8, 8, { transpose: 12 });
  lead.play(lap, S.verse.bar + 9, 8, { transpose: -12 }); // one bar behind: its last bar (the held note) runs into the build
  arp.play(s.arp(cVerse, { order: 'up', octaves: 1, mask: 'x..x..x.x..x..x.' }), S.verse.bar + 8, 8);
  tom.play(fill, S.verse.bar + 7);

  // ── build: the ghost has gone; the head of the theme climbs through the relative major to the dominant ──
  const cBuild = chordsOf(BUILD);
  pad.play(cBuild, S.build);
  bass.play(bassLine(BUILD, 'r.r.r.r.r.r.r.r.'), S.build.bar, 7.75, { vel: 0.6 });
  sub.play(subLine(BUILD), S.build.bar, 7.75);
  kick.play(s.hits('X...............'), S.build.bar, 4, { vel: 0.85 });
  kick.play(kFour, S.build.bar + 4, 3.75, { vel: 0.75 });
  hat.play(hats8, S.build.bar, 6);
  snare.play(roll, S.build.bar + 6, 2, { vel: 0.7 });
  lead.play(
    s.notes(
      [
        REST, // (the end of the lead's lap from the verse)
        'Bb4 - Eb5 G5~ - - - - . . . . . . . .', // Eb
        REST,
        'C5 - F5 Ab5~ - - - - . . . . . . . .', // Fm
        'D5 - G5 B5~ - - - - . . . . . . . .', // G7
        'D5 - G5 B5~ - - - - D5 - G5 B5~ - - - -',
        'D5 - G5 B5~ - - D5 - G5 B5~ - - D5 - G5 B5~',
        '- - D6 - - - - - - - - - . . . .',
      ].join(' | '),
    ),
    S.build,
  );
  riser.hit(S.build.bar + 4, '', 1, 0, 16);
  swell.note(S.drop.bar - 1, 'A3', 4, 1);

  // ── drop: the canon. The ghost a bar ahead, the lead after it, note for note ──
  const DROP = [...LOOP, ...LOOP];
  const cDrop = chordsOf(DROP);
  boom.hit(S.drop.bar, '', 1);
  crash.hit(S.drop.bar, '', 1);
  crash.hit(S.drop.bar + 8, '', 0.8);
  pad.play(cDrop, S.drop);
  kick.play(kDrop, S.drop);
  snare.play(snHalf, S.drop);
  clap.play(snHalf, S.drop);
  hat.play(hats8, S.drop.bar, 8);
  hat.play(hats16, S.drop.bar + 8, 8);
  bass.play(bassLine(DROP, 'r..rr.R.r.rr..Rr', 'G1 . . G1 G1 . G2! . G1 . G1 G1 B1 B1 D2! D2'), S.drop);
  sub.play(subLine(DROP), S.drop);
  ghost.play(twoLaps, S.drop.bar, 16, { transpose: 12 });
  lead.play(twoLaps, S.drop.bar + 1, 16); // its last bar (the held note) is the first bar of the break
  arp.play(s.arp(cDrop, { order: 'updown', octaves: 2 }), S.drop.bar + 8, 8);
  stab.play(cDrop.rhythm('X.....x.........'), S.drop.bar + 8, 8);
  tom.play(fill, S.drop.bar + 7);
  tom.play(fill, S.drop.bar + 15);

  // ── break: a deceptive cadence, a tune in long notes, the ghost's tail-lights far ahead ──
  const cBreak = chordsOf(BREAK);
  pad.play(cBreak, S.break);
  sub.play(subLine(BREAK), S.break);
  arp.play(s.arp(cBreak, { order: 'up', octaves: 2, mask: 'x.x.x.x.x.x.x.x.' }), S.break);
  kick.play(heart, S.break.bar + 4, 4);
  lead.play(s.notes(BREAK_TUNE), S.break);
  ghost.play(s.notes(BREAK_GHOST), S.break);

  // ── build 2: the gap closes. The ghost's cell, and the lead's after it: four beats behind, two, one, half a beat, level ──
  const cBuild2 = chordsOf(BUILD2);
  pad.play(cBuild2, S.build2);
  bass.play(bassLine(BUILD2, 'r.r.r.r.r.r.r.r.'), S.build2.bar, 7.75, { vel: 0.6 });
  sub.play(subLine(BUILD2), S.build2.bar, 7.75);
  kick.play(s.hits('X...............'), S.build2.bar, 4, { vel: 0.85 });
  kick.play(kFour, S.build2.bar + 4, 3.75, { vel: 0.75 });
  hat.play(hats8, S.build2.bar, 4);
  hat.play(hats16, S.build2.bar + 4, 2);
  snare.play(roll, S.build2.bar + 6, 2, { vel: 0.7 });
  ghost.play(
    s.notes(
      [
        'C6 - F6 Ab6~ - - - - . . . . . . . .', // Fm: an octave above, a bar ahead
        REST,
        'D6 - G6 B6~ - - - - . . . . . . . .', // G7: two beats ahead
        'D6 - G6 B6~ - - - - . . . . . . . .',
        'G5 - B5 D6~ - - - - G5 - B5 D6~ - - - -', // in the lead's own octave now: one beat ahead
        'G5 - B5 D6~ - - - - G5 - B5 D6~ - - - -',
        'B5 - D6 F6~ - - - - B5 - D6 F6~ - - - -', // half a beat
        'B5 - D6 F6~ - - - - G6 - - - . . . .', // level
      ].join(' | '),
    ),
    S.build2,
  );
  lead.play(
    s.notes(
      [
        REST,
        'C5 - F5 Ab5~ - - - - . . . . . . . .',
        '. . . . . . . . D5 - G5 B5~ - - - -',
        '. . . . . . . . D5 - G5 B5~ - - - -',
        '. . . . G5 - B5 D6~ - - - - G5 - B5 D6~',
        '- - - - G5 - B5 D6~ - - - - G5 - B5 D6~',
        '- - B5 - D6 F6~ - - - - B5 - D6 F6~ - -',
        'B5 - D6 F6~ - - - - G6 - - - . . . .',
      ].join(' | '),
    ),
    S.build2,
  );
  riser.hit(S.build2.bar + 4, '', 1, 0, 16);
  swell.note(S.drop2.bar - 1, 'A3', 4, 1);

  // ── drop 2: turned round. The lead ahead, the ghost a bar behind; four on the floor ──
  const DROP2 = [...LOOP, ...LOOP];
  const cDrop2 = chordsOf(DROP2);
  boom.hit(S.drop2.bar, '', 1);
  crash.hit(S.drop2.bar, '', 1);
  crash.hit(S.drop2.bar + 8, '', 0.9);
  pad.play(cDrop2, S.drop2);
  kick.play(kFour, S.drop2);
  snare.play(snBack, S.drop2);
  clap.play(snBack, S.drop2);
  hat.play(hats16, S.drop2);
  bass.play(bassLine(DROP2, 'rrRrrrRrrrRrrrRr', 'G1 G1 G2! G1 G1 G1 G2! G1 G1 G1 G2! G1 B1 B1 D2! D2'), S.drop2);
  sub.play(subLine(DROP2), S.drop2);
  lead.play(lap.then(lapLast), S.drop2.bar, 16);
  ghost.play(twoLaps, S.drop2.bar + 1, 16, { transpose: 12 }); // its last bar (the held note) is the first bar of the outro
  arp.play(s.arp(cDrop2, { order: 'updown', octaves: 2 }), S.drop2);
  stab.play(cDrop2.rhythm('X.....x.........'), S.drop2.bar, 8);
  stab.play(cDrop2.rhythm('X..x..x...x.....'), S.drop2.bar + 8, 8);
  bell.play(s.notes(['. . . . . . . . . . . Eb6 - - - -', REST, '. . . . . . . . . . . F6 - - - -', REST, '. . . . . . . . . . . G6 - - - -', REST, '. . . . . . . . . . . G6 - - - -', REST].join(' | ')), S.drop2.bar + 8, 8);
  tom.play(fill, S.drop2.bar + 7);
  tom.play(fill, S.drop2.bar + 15);

  // ── outro: the line. The lead's C, and a bar later the same two notes in the pale voice: the new ghost ──
  const cOutro = chordsOf(OUTRO);
  boom.hit(S.outro.bar, '', 1);
  crash.hit(S.outro.bar, '', 1);
  kick.hit(S.outro.bar, '', 1);
  pad.play(cOutro, S.outro);
  sub.play(subLine(OUTRO), S.outro.bar, 7);
  lead.note(S.outro.bar, 'C6', 3, 1);
  ghost.note(S.outro.bar + 0.75, 'B5', 1, 0.8);
  ghost.note(S.outro.bar + 1, 'C6', 8, 0.8);
  kick.play(heart, S.outro.bar + 2, 4);
  arp.play(s.arp(cOutro, { order: 'up', octaves: 1, mask: 'x...x...x...x.x.' }), S.outro.bar + 2, 4, { from: 8 });
  ghost.play(s.notes('C5 - Eb5 F5~ - - - - - - - - - - - - | . . . . . . . . . . . . . . . . | G4 - C5 Eb5~ - - - - - - - - - - - - | - - - - - - - - - - - - - - - -'), S.outro.bar + 4, 4);
  bell.note(S.outro.bar + 6, 'G5', 6, 0.6);

  // ── automation ──
  arp.ramp('cutoff', S.intro.bar, S.intro.end, 400, arp.param('cutoff'), 'exp');
  ghost.auto('mix.gain', [[S.intro.bar, -3], [S.verse.bar, -3], [S.verse.bar, -6, 'step']]); // alone in the intro, it is the lead
  bass.auto('cutoff', [[S.verse.bar, 320], [S.verse.end, 520, 'exp'], [S.drop.bar, 700, 'step']]);
  bass.auto('mix.gain', [[S.verse.bar, -8], [S.drop.bar, -8], [S.drop.bar, -5, 'step'], [S.build2.bar, -5], [S.build2.bar, -8, 'step'], [S.drop2.bar, -8], [S.drop2.bar, -5, 'step']]); // the verse and the builds sit back
  lead.auto('cutoff', [[S.verse.bar, 1500], [S.verse.end, 2600, 'exp'], [S.build.bar, 3200, 'step'], [S.drop.bar, 4200, 'step']]); // dark while it learns the lap
  lead.auto('mix.gain', [[S.verse.bar, -3], [S.build.bar, -3], [S.build.bar, -2, 'step']]);
  pad.auto('mix.hp', [[S.drop.bar - 4, 20], [S.drop.bar - 0.0625, 700, 'exp'], [S.drop.bar, 20, 'step'], [S.drop2.bar - 4, 20], [S.drop2.bar - 0.0625, 700, 'exp'], [S.drop2.bar, 20, 'step']]);
  arp.auto('mix.gain', [[S.break.bar, -10], [S.break.end, -10], [S.break.end, -7, 'step']]);

  // ── mix ──
  s.setReverb({ time: 3.0, return: -9 });
  s.setDelay({ time: '1/8.', feedback: 0.4 });
  s.setSidechain({ release: 0.2, curve: 1.4 });
  s.setMaster({ trim: TRIM });
});
