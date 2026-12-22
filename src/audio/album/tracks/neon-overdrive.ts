/**
 * Neon Overdrive: outrun / cyberpunk, A minor on its bright side, 128 BPM, 112 bars (3:34). Xenon Ring after dark: the Strip, 950 m of
 * boulevard between towers of light, flat out under the signs.
 *
 * The idea is a neon tube catching. THE FLICKER: two notes a step or a third apart, alternating in thirty-second notes on a thin, buzzing
 * pulse voice (the low note on the left, the high one on the right), growing louder, and then THE CATCH: a long note on the downbeat, a step
 * or a third above the flicker's last note, on both sides at once and, in the hook, on the lead. The song opens with the flicker alone for
 * two bars (D5 E5, sparse, then dense) and ends with it alone for one; in between it is the pickup into the long notes of the hook.
 *
 * Harmony, one chord per bar in HARMONY (every part reads it). The hook never starts on the tonic: it starts on the bright side,
 *   Fmaj7 | G6 | Am7 | C | Fmaj7 | G6 | Dm7 | E      (VI VII i III | VI VII iv V: the bass climbs F G A C, and the harmonic minor's E major
 *                                                     falls a semitone short of the next F, so every return is a deceptive cadence upwards)
 * and its answer puts a B on top of F and of C (the #11 of F lydian, the major seventh of C). The verse is the minor side at half the
 * pace, Am Am | Fmaj7 Fmaj7 | C C | E E (the G of C turning into the G# of E); the builds are Dm7 Dm7 | G G | Dm7 Dm7 | E E. The hook
 * itself only lands on the tonic in the outro.
 *
 * The hook (HOOK_A, 8 bars on the supersaw lead): every other bar a long note catches on the downbeat and three eighths turn under it
 * (E5 - D C D); the bars between walk long, short, long (B - D E -). The catches climb through Am7: E5, G5, A5, C6. The answer (HOOK_B) is
 * the same turn a sixth higher, C6 - B A B over F (the lydian colour), and an octave above bar 1 over Am7 (E6, the peak).
 *
 * Overdrive: the song shifts up through its gears, and every return of the hook has one more.
 *   bars     section    gear  what happens
 *   0-8      intro      1     the flicker alone for two bars; the catch at bar 2: the hook's first phrase on a soft lead over a pad and an
 *                             arp whose filter opens; the kick from bar 4, from under a low-pass
 *   8-24     verse      2     the bass in eighths; the sign flickers at each change of chord (E, G, G#, A), then the verse tune (16-24)
 *   24-32    build            off-beat brass stabs, the lead climbing A B C D E G# B behind a filter that opens, no kick under the roll,
 *                             a beat of silence with the flicker alone in it
 *   32-48    drop       3     the hook and its answer over the galloping bass (an eighth and two sixteenths) and a wall of saws
 *   48-56    break            the bell sings the hook at half speed over the pad and the arp; the kick returns filtered at bar 52
 *   56-64    verse 2          the verse tune on the big lead, the sign flickering in its gaps
 *   64-72    build 2          as the first, the riser from its first bar, two beats of silence for the flicker
 *   72-88    drop 2     4     the bass in rolling sixteenths with the octave on the off-beats, open hats, the hook harmonised below, a
 *                             flicker before every catch, the lead's filter and drive a step further open; bar 87 is the gear shift:
 *                             one stab, then the flicker alone for three beats over a riser
 *   88-104   overdrive  5     top gear: the answer twice, with a counter-melody (the head of the verse tune, A C E, moved through the
 *                             chords), the bell on the catches, a shaker, accents in the bass, the lead wide open. The last four bars
 *                             are the lift that takes the place of a key change: the bass walks up D E F G, the tune catches in every
 *                             bar a step higher (A5 B5 C6 D6), and both arrive on
 *   104-112  outro            A minor, the tonic at last, the hook's first bar an octave up (E6); the band stops at bar 108, the tube
 *                             flickers alone once more (bar 110) and catches on a last Am9 that rings out
 *
 * Harmony check: CLASH=1 and CLASH=2 are clean. To keep them so, the saws (which sound every note an octave up too) leave the F out of
 * Fmaj7, the arp and the harmony voice take only the upper triad of Fmaj7 (POOL), and the arp leaves out the C wherever the tune holds a B.
 *
 * Probe:  ALBUM=1 ONLY=neon-overdrive AUTOTRIM=1 SPEC=1 CLASH=1 npx vitest run tests/probes/album-render.test.ts
 */
import { FLAG, defineTrack, fx, type Pattern, type SynthOpts } from '../song';

const TRIM = 4.9; // master trim in dB (AUTOTRIM=1)

// ── the harmony: one chord per bar ───────────────────────────────────────────

const INTRO = ['E', 'E', 'Fmaj7', 'G6', 'Am7', 'C', 'Dm7', 'E']; // bars 0-1: the flicker alone (nothing plays the chord)
const VERSE = ['Am', 'Am', 'Fmaj7', 'Fmaj7', 'C', 'C', 'E', 'E'];
const BUILD = ['Dm7', 'Dm7', 'G', 'G', 'Dm7', 'Dm7', 'E', 'E'];
const DROP = ['Fmaj7', 'G6', 'Am7', 'C', 'Fmaj7', 'G6', 'Dm7', 'E'];
const ANSWER = ['Fmaj7#11', 'G6', 'Am7', 'Cmaj7', 'Fmaj7', 'G6', 'Dm7', 'E']; // the same chords; the tune adds the B to F and to C
const BREAK = ['Fmaj7', 'Fmaj7', 'G6', 'G6', 'Am7', 'Am7', 'E', 'E'];
const CLIMB = ['Fmaj7#11', 'G6', 'Am7', 'Cmaj7', 'Dm7', 'E', 'Fmaj7', 'G6'];
const OUTRO = ['Am', 'Am', 'Fmaj7', 'G6', 'Am', 'Am', 'Am', 'Am9']; // bar 110: the flicker alone again

const HARMONY: string[] = [
  ...INTRO, // 0 intro
  ...VERSE, ...VERSE, // 8 verse
  ...BUILD, // 24 build
  ...DROP, ...ANSWER, // 32 drop
  ...BREAK, // 48 break
  ...VERSE, // 56 verse 2
  ...BUILD, // 64 build 2
  ...DROP, ...ANSWER, // 72 drop 2
  ...ANSWER, ...CLIMB, // 88 overdrive
  ...OUTRO, // 104 outro
];

/** How the pad, the brass and the saws voice each chord: close position around middle C, the common tones kept. */
const VOICE: Record<string, string[]> = {
  Am: ['A3', 'C4', 'E4', 'A4'],
  Am7: ['A3', 'C4', 'E4', 'G4'],
  Am9: ['A3', 'C4', 'E4', 'G4', 'B4'],
  C: ['G3', 'C4', 'E4', 'G4'],
  Dm7: ['A3', 'C4', 'D4', 'F4'],
  E: ['G#3', 'B3', 'E4', 'G#4'],
  Cmaj7: ['G3', 'C4', 'E4', 'G4'], // the B is the tune's
  Fmaj7: ['F3', 'A3', 'C4', 'E4'],
  'Fmaj7#11': ['F3', 'A3', 'C4', 'E4'], // and here too
  G: ['G3', 'B3', 'D4', 'G4'],
  G6: ['G3', 'B3', 'D4', 'E4'],
};
/**
 * The saws sound every note an octave up as well, so they leave out the F of Fmaj7 (its upper octave would sit a semitone over the E; the
 * bass has the root) and the C of the last chord (under the B).
 */
const SAWS: Record<string, string[]> = { ...VOICE, Fmaj7: ['A3', 'C4', 'E4', 'A4'], 'Fmaj7#11': ['A3', 'C4', 'E4', 'A4'], Am9: ['A3', 'E4', 'G4', 'B4'] };
/**
 * The pitch classes the arp and the harmony voice take from each chord. Fmaj7 gives its upper triad (A C E) only: an F above the pad's E
 * would be a semitone rub, and the bass has the F.
 */
const POOL: Record<string, number[]> = {
  Am: [9, 0, 4],
  Am7: [9, 0, 4, 7],
  Am9: [9, 0, 4, 7],
  C: [0, 4, 7],
  Dm7: [2, 5, 9, 0],
  E: [4, 8, 11],
  Cmaj7: [4, 7], // no C while the tune holds the B above it
  Fmaj7: [9, 0, 4],
  'Fmaj7#11': [9, 4],
  G: [7, 11, 2],
  G6: [7, 11, 2, 4],
};
/** The bass root of each chord, E1 .. D2: the drop's line climbs F G A C, F G D and falls to the low E, a semitone under the next F. */
const ROOT: Record<string, number> = { E: 28, F: 29, G: 31, A: 33, C: 36, D: 38 };

// ── the melodies (sixteenth-note grid, one bar per line) ─────────────────────

// The hook: every other bar a long note "catches" on the downbeat (E, G, A, C: the catches climb through Am7), three eighths turn under it.
const HOOK_A = [
  'E5 - - - - - - - - - D5 - C5 - D5 -', // Fmaj7 (the major seventh)
  'B4 - - - - - D5 - - - E5 - - - - -', // G6 (long, short, long: the E comes early and waits for the catch)
  'G5 - - - - - - - - - E5 - D5 - E5 -', // Am7
  'C5 - - - - - - - D5 - E5 - . . . .', // C (the flicker G5 A5 on the last beat)
  'A5 - - - - - - - - - G5 - E5 - G5 -', // Fmaj7
  'D5 - - - - - G5 - - - B5 - - - - -', // G6
  'C6 - - - - - - - - - A5 - G5 - F5 -', // Dm7 (the peak of the first half)
  'E5 - - - - - - - - - - - . . . .', // E
];
// The answer: the same turn a sixth higher, where its middle note is B, the #11 of F (the lydian colour), then an octave above bar 1.
const HOOK_B = [
  'C6 - - - - - - - - - B5 - A5 - B5 -', // Fmaj7
  'G5 - - - - - A5 - - - B5 - - - - -', // G6
  'E6 - - - - - - - - - D6 - C6 - D6 -', // Am7 (the peak)
  'B5 - - - - - - - G5 - - - . . . .', // C (the major seventh on top)
  'A5 - - - - - - - - - G5 - E5 - G5 -', // Fmaj7
  'D5 - - - - - G5 - - - B5 - - - - -', // G6
  'D6 - - - - - - - - - C6 - A5 - C6 -', // Dm7
  'B5 - - - - - - - - - - - . . . .', // E
];
// The last line of the song: a catch in every bar, a step higher each time, over a bass that climbs D E F G to the tonic.
const HOOK_CLIMB = [
  'A5 - - - - - - - - - F5 - G5 - A5 -', // Dm7
  'B5 - - - - - - - - - G#5 - B5 - D6 -', // E
  'C6 - - - - - - - - - A5 - C6 - - -', // Fmaj7 (the last two bars hold their top note under the flicker)
  'D6 - - - - - - - - - B5 - D6 - - -', // G6
];
const INTRO_MEL = [
  ...HOOK_A.slice(0, 4),
  'A5 - - - - - - - - - G5 - F5 - D5 -', // Dm7
  'E5 - - - - - - - - - - - . . . .', // E
];
const VERSE_MEL = [
  '. . A4 - C5 - E5 - - - D5 - C5 - - -', // Am
  'D5 - - - - - C5 - A4 - - - - - - -', // Am
  '. . A4 - C5 - E5 - - - G5 - E5 - - -', // Fmaj7
  'D5 - - - - - C5 - A4 - - - C5 - D5 -', // Fmaj7
  'E5 - - - - - - - G5 - - - E5 - - -', // C
  'D5 - - - - - C5 - G4 - - - - - - -', // C
  '. . G#4 - B4 - D5 - - - E5 - D5 - - -', // E
  'B4 - - - - - - - - - - - . . . .', // E
];
// The build: one long note per chord, climbing the scale (the revs rising), then the dominant's arpeggio.
const buildMel = (silentBeats: number): string[] => [
  'A4 - - - - - - - - - - - - - - -', // Dm7
  '- - - - - - - - - - - - - - - -',
  'B4 - - - - - - - - - - - - - - -', // G
  '- - - - - - - - - - - - - - - -',
  'C5 - - - - - - - - - - - - - - -', // Dm7
  'D5 - - - - - - - - - - - - - - -',
  'E5 - - - - - - - - - - - - - - -', // E
  silentBeats === 2 ? 'G#5 - - - B5 - - - . . . . . . . .' : 'G#5 - - - - - - - B5 - - - . . . .',
];
// The break: the hook's first three bars at half speed on the bell, then a fall by step to the dominant.
const BREAK_MEL = [
  'E5 - - - - - - - - - - - - - - -', // Fmaj7
  '- - - - D5 - - - C5 - - - D5 - - -',
  'B4 - - - - - - - - - - - - - - -', // G6
  'D5 - - - - - - - E5 - - - - - - -',
  'G5 - - - - - - - - - - - - - - -', // Am7
  '- - - - E5 - - - D5 - - - C5 - - -',
  'B4 - - - - - - - - - - - - - - -', // E
  'E5 - - - - - - - G#5 - - - . . . .',
];
// The counter-melody of the overdrive: the head of the verse tune (A C E), moved through the chords under the hook's long notes.
const COUNTER_B = [
  '. . A4 - C5 - E5 - - - - - . . . .', // Fmaj7
  '. . B4 - D5 - E5 - - - D5 - B4 - - -', // G6
  '. . C5 - E5 - G5 - - - - - . . . .', // Am7
  '. . E5 - G5 - E5 - - - C5 - . . . .', // C
  '. . A4 - C5 - E5 - - - - - . . . .', // Fmaj7
  '. . G4 - B4 - D5 - - - E5 - D5 - - -', // G6
  '. . D5 - F5 - A5 - - - - - . . . .', // Dm7
  '. . B4 - E5 - G#5 - - - E5 - . . . .', // E
];
const COUNTER_CLIMB = [
  '. . A4 - D5 - F5 - - - - - . . . .', // Dm7
  '. . B4 - E5 - G#5 - - - - - . . . .', // E
  '. . A4 - C5 - E5 - - - - - . . . .', // Fmaj7
  '. . B4 - D5 - G5 - - - - - . . . .', // G6
];
const OUTRO_MEL = [
  'E6 - - - - - - - - - - - - - - -', // Am: the top of the climb, the hook's first note an octave up, at last over the tonic
  '- - - - - - - - D6 - - - C6 - - -',
  'A5 - - - - - - - - - G5 - E5 - G5 -', // Fmaj7
  'D5 - - - - - G5 - - - B5 - - - - -', // G6
  'A5 - - - - - - - - - - - - - - -', // Am
  '- - - - - - - - - - - - . . . .',
];

// ── the gears: the bass figure of each return. Per step: L = the root, H = the octave above, 5 = the fifth, A = an accented root ──
const GEAR2 = 'L.L.L.L.L.L.L.L.'; // eighths
const GEAR3 = 'L.LLL.LLL.LLL.LL'; // the gallop
const GEAR3B = 'L.LLL.HLL.LLL.HL'; // the gallop with the octave on two of its off-beats
const GEAR4 = 'LLHLLLHLLLHLLLHL'; // rolling sixteenths, the octave on every off-beat
const GEAR5 = 'ALHLLLHLALHLL5HL'; // the same with accents and the fifth
const SIXTEENTHS = 'LLLLLLLLLLLLLLLL';

// ── the neon tube: a narrow, buzzing pulse with a tick at the start of every note ──
const NEON: SynthOpts = {
  layers: [
    { wave: 'pulse', level: 1, phase: 'reset' },
    { wave: 'saw', octave: 1, level: 0.3, phase: 'reset' },
  ],
  mono: true, voices: 3,
  pw: 0.2, filter: 'lp', cutoff: 3600, res: 0.3, envAmt: 1.6, fAttack: 0.001, fDecay: 0.06, fSustain: 0.35, keytrack: 0.6,
  attack: 0.001, decay: 0.09, sustain: 0.5, release: 0.06,
  vibDepth: 8, vibDelay: 0.3,
  click: 0.3, clickDecay: 0.006, clickTone: 4200,
};

// the flicker, thirty-second notes (8 to a beat): x = lit
const FLICK_BEAT = 'xxxxxxxx';
const FLICK_OPEN = 'x....... ....x... x.x..... ..x.x.x. | x...x.x. xx.xx.xx x.xxxxxx xxxxxxxx'; // two bars: the tube tries, then catches
const FLICK_CLOSE = 'x...x.x. xx.xx.xx x.xxxxxx xxxxxxxx';
const FLICK_SHIFT = 'x.x.xx.x xxxxxxxx xxxxxxxx'; // three beats

export default defineTrack({ id: 'neon-overdrive', title: 'Neon Overdrive', genre: 'Cyberpunk', bpm: 128, bars: 112, tail: 4, album: 1, side: 'B', track: 1 }, (s) => {
  s.key('A', 'minor');
  const S = s.sections({ intro: 8, verse: 16, build: 8, drop: 16, break: 8, verse2: 8, build2: 8, drop2: 16, overdrive: 16, outro: 8 });
  if (HARMONY.length !== s.bars) throw new Error(`neon-overdrive: ${HARMONY.length} chords for ${s.bars} bars`);
  const mel = (lines: string[]): Pattern => s.notes(lines.join(' | '));
  const pc = (n: number): number => ((n % 12) + 12) % 12;

  /** The chords of bars [from, to), held (or `beats` long). */
  const chordsOf = (from: number, to: number, voicing = VOICE, beats = 3.92, vel = 0.8): Pattern => {
    const b = s.pattern(to - from);
    for (let bar = from; bar < to; bar++) b.chord((bar - from) * 4, voicing[HARMONY[bar]], beats, vel);
    return b.done();
  };
  /** The chords of bars [from, to) struck on the x steps of a one-bar rhythm. */
  const stabsOf = (from: number, to: number, rhythm: string, beats = 0.3, vel = 0.8): Pattern => {
    const b = s.pattern(to - from);
    for (let bar = from; bar < to; bar++) {
      for (let i = 0; i < 16; i++) if (rhythm[i] === 'x' || rhythm[i] === 'X') b.chord((bar - from) * 4 + i * 0.25, VOICE[HARMONY[bar]], beats, rhythm[i] === 'X' ? 1 : vel);
    }
    return b.done();
  };
  /** A sixteenth-note arpeggio over bars [from, to): the chord's pool between A3 and E5, restarting in every bar, the beats accented. */
  const arpOf = (from: number, to: number, order: 'up' | 'updown' = 'up', vel = 0.8): Pattern => {
    const b = s.pattern(to - from);
    for (let bar = from; bar < to; bar++) {
      const up: number[] = [];
      for (let n = 57; n <= 76; n++) if (POOL[HARMONY[bar]].includes(pc(n))) up.push(n);
      const seq = order === 'updown' ? [...up, ...up.slice(1, -1).reverse()] : up;
      for (let i = 0; i < 16; i++) b.note((bar - from) * 4 + i * 0.25, seq[i % seq.length], 0.21, i % 4 === 0 ? vel : vel * 0.8, i % 4 === 0 ? FLAG.ACCENT : 0);
    }
    return b.done();
  };
  /** The chord's root in the bass register; `up` lists the bars that play it an octave higher. */
  const rootOf = (bar: number, up: number[] = []): number => ROOT[HARMONY[bar][0]] + (up.includes(bar) ? 12 : 0);
  /** A bass line over bars [from, to) from a per-step figure (see GEAR2). */
  const bassLine = (from: number, to: number, figure: string, vel = 0.8, up: number[] = []): Pattern => {
    const b = s.pattern(to - from);
    for (let bar = from; bar < to; bar++) {
      const root = rootOf(bar, up);
      for (let i = 0; i < 16; i++) {
        const c = figure[i % figure.length];
        if (c === '.') continue;
        const n = c === 'H' ? root + 12 : c === '5' ? root + 7 : root;
        b.note((bar - from) * 4 + i * 0.25, n, 0.22, c === 'A' ? 1 : vel, c === 'A' ? FLAG.ACCENT : 0);
      }
    }
    return b.done();
  };
  /** One long root per bar, for the sub. */
  const rootsOf = (from: number, to: number, vel = 0.85, up: number[] = []): Pattern => {
    const b = s.pattern(to - from);
    for (let bar = from; bar < to; bar++) b.note((bar - from) * 4, rootOf(bar, up), 3.8, vel);
    return b.done();
  };
  /** A harmony line under a melody: the nearest tone of the bar's pool at least a minor third below each note. */
  const harmonyBelow = (melody: Pattern, startBar: number): Pattern => {
    const b = s.pattern(Math.ceil(melody.beats / 4));
    for (const e of melody.events) {
      const pool = POOL[HARMONY[startBar + Math.floor(e.t / 4 + 1e-9)]];
      let h = e.n - 3;
      while (!pool.includes(pc(h))) h--;
      b.note(e.t, h, e.d, e.v * 0.85, e.f);
    }
    return b.done();
  };

  // ── the mix ────────────────────────────────────────────────────────────────
  s.setReverb({ time: 2.2, damp: 0.4, return: -10, lowCut: 180, width: 1.2 });
  s.setDelay({ time: '1/8.', feedback: 0.36, return: -11, tone: 4200 });
  s.setSidechain({ release: 0.22, curve: 1.4 });
  s.setMaster({ trim: TRIM });

  s.bus('drums', {});
  s.bus('music', {});

  const kick = s.kick({ preset: 'darksynth-kick', decay: 0.34, drive: 8 }, { gain: -3, bus: 'drums', eqMid: -6, eqMidFreq: 260, eqMidQ: 0.9 });
  const snare = s.snare('darksynth-snare', { gain: -6, bus: 'drums', reverb: 0.08, fx: [fx.reverb({ gated: true, mix: 0.45, time: 2 })] });
  const clap = s.clap('big-clap', { gain: -12, bus: 'drums', reverb: 0.15, pan: 0.05 });
  const hat = s.hat('closed-hat', { gain: -11, pan: 0.18, bus: 'drums' });
  const ohat = s.hat({ preset: 'dark-hat', openDecay: 0.2 }, { name: 'ohat', gain: -15, pan: -0.15, bus: 'drums' });
  const shaker = s.perc('shaker', { gain: -15, pan: 0.3, bus: 'drums' });
  const toms = s.tom('synth-tom', { gain: -9, reverb: 0.2, bus: 'drums' });
  const crash = s.cymbal('crash', { gain: -12, reverb: 0.1, pan: -0.15 });
  const swell = s.cymbal('reverse-crash', { name: 'swell', gain: -13 });

  const bass = s.darkBass({ preset: 'darksynth-bass', drive: 8, clip: 4 }, { gain: -8, duck: 0.8, reverb: 0.02 });
  const sub = s.sub('sub-sine', { gain: -14, duck: 0.9 });
  const arp = s.synth('pluck', { name: 'arp', gain: -9, reverb: 0.15, delay: 0.25, width: 1.2, duck: 0.4, bus: 'music' });
  const pad = s.synth('supersaw-pad', { name: 'pad', gain: -14, width: 1.5, reverb: 0.3, duck: 0.7, hp: 160, fx: [fx.chorus({ mix: 0.4 })], bus: 'music' });
  const saws = s.synth('supersaw-chord', { name: 'saws', gain: -6.5, width: 1.4, reverb: 0.2, duck: 0.65, hp: 220, bus: 'music' });
  const brass = s.synth('brass-stab', { name: 'brass', gain: -13, reverb: 0.15, duck: 0.5, bus: 'music' });
  const lead = s.synth('supersaw-lead', { name: 'lead', gain: -4.5, reverb: 0.22, delay: 0.28, bus: 'music' });
  const harm = s.synth('saw-lead', { name: 'harm', gain: -11.5, reverb: 0.22, delay: 0.2, pan: 0.12, bus: 'music' });
  const counter = s.synth('square-lead', { name: 'counter', gain: -13, reverb: 0.25, delay: 0.3, pan: -0.2, bus: 'music' });
  const vlead = s.synth('saw-lead', { name: 'vlead', gain: -5.5, reverb: 0.22, delay: 0.3, bus: 'music' });
  const bell = s.synth('fm-bell', { name: 'bell', gain: -12, reverb: 0.4, delay: 0.3, pan: 0.15, bus: 'music' });
  // the two halves of the sign: the low note of a flicker on the left, the high one on the right, the catch on both
  const neonL = s.synth(NEON, { name: 'neonL', gain: -7, pan: -0.45, reverb: 0.25, delay: 0.3 });
  const neonR = s.synth(NEON, { name: 'neonR', gain: -7, pan: 0.45, reverb: 0.25, delay: 0.3 });
  const riser = s.riser('riser', { gain: -16 });
  const wash = s.riser('noise-wash', { name: 'wash', gain: -20 });
  const boom = s.impact('impact-deep', { name: 'boom', gain: -8, reverb: 0.3 });
  const down = s.riser('downlifter', { name: 'down', gain: -17, reverb: 0.2 });

  // ── the flicker ────────────────────────────────────────────────────────────
  /**
   * A flicker that ends at bar `end`: thirty-second notes on the x steps of `mask`, alternating the two notes of `pair` so that the last
   * one is pair[1], growing louder. Then the catch: `held` on both halves of the sign for `beats` beats (leave it out when another voice catches).
   */
  const flicker = (end: number, pair: [string, string], mask: string, held?: string, beats = 1.5, vel = 1): void => {
    const steps = [...mask.replace(/[\s|]/g, '')];
    const start = end - steps.length / 32;
    const lit = steps.map((c, i) => (c === 'x' ? i : -1)).filter((i) => i >= 0);
    const top = Math.max(s.note(pair[0]), s.note(pair[1]));
    lit.forEach((i, k) => {
      const name = (lit.length - 1 - k) % 2 === 0 ? pair[1] : pair[0]; // counted from the end: the last note is pair[1]
      const v = vel * (0.5 + (0.45 * k) / Math.max(1, lit.length - 1));
      (s.note(name) === top ? neonR : neonL).note(start + i / 32, name, 0.1, v);
    });
    if (held) {
      neonL.note(end, held, beats, 0.9 * vel);
      neonR.note(end, held, beats, 0.9 * vel);
    }
  };

  // ── drum patterns ──────────────────────────────────────────────────────────
  const FOUR = s.hits('X...x...x...x...');
  const FOUR_TURN = s.hits('X...x...x...x.x.');
  const kick4 = (bar: number, bars: number) => {
    for (let b = bar; b < bar + bars; b++) kick.play((b - bar) % 4 === 3 ? FOUR_TURN : FOUR, b, 1);
  };
  const BACKBEAT = s.hits('....X.......X...');
  const HATS8 = s.hits('x.x.x.x.x.x.x.x.');
  const HATS16 = s.hits('x2x4x2x4x2x4x2x5');
  const OFFBEAT = s.hits('..o...o...o...o.');
  // fills for the ends of phrases: toms down the tonic chord; a snare pickup and two toms; a quick run on the last beat
  const fillA = (bar: number, vel = 0.8) => toms.play(s.notes('. . . . . . . . E3 . E3 C3 A2 A2 E2 E2'), bar, 1, { vel });
  const fillB = (bar: number, vel = 0.8) => {
    snare.play(s.hits('..........x.xx..'), bar, 1, { vel: vel * 0.8 });
    toms.play(s.notes('. . . . . . . . . . . . . . C3 A2'), bar, 1, { vel });
  };
  const fillC = (bar: number, vel = 0.7) => toms.play(s.notes('. . . . . . . . . . . . E3 C3 A2 E2'), bar, 1, { vel });

  // ── intro (0-8): the tube flickers alone for two bars and catches; the hook's first phrase over a pad, the kick from bar 4 ──
  flicker(2, ['E5', 'D5'], FLICK_OPEN, 'E5', 2);
  wash.hit(0, '', 0.8, 0, 8);
  swell.note(1, 'A3', 4, 0.8);
  boom.hit(2, '', 0.7);
  pad.play(chordsOf(2, 8), 2, 6);
  arp.play(arpOf(2, 8, 'updown'), 2, 6);
  arp.ramp('cutoff', 2, 8, 500, arp.param('cutoff'), 'exp');
  sub.play(rootsOf(2, 8), 2, 6);
  vlead.play(mel(INTRO_MEL), 2, 6, { vel: 0.85 });
  flicker(6, ['A5', 'G5'], FLICK_BEAT, 'A5', 1, 0.8);
  kick4(4, 4);
  kick.auto('mix.lp', [[4, 320], [7.5, 1400, 'exp'], [8, 20000, 'step']]);
  hat.play(HATS8, 6, 2, { vel: 0.8 });
  fillA(7);
  swell.note(7, 'A3', 4, 0.9);

  // ── verse (8-24), second gear: the bass in eighths; the sign flickers at the changes, then the verse tune ──
  const V = S.verse;
  crash.hit(V.bar, '', 1);
  crash.hit(V.bar + 8, '', 0.8);
  kick4(V.bar, V.bars);
  snare.play(BACKBEAT, V);
  hat.play(HATS8, V.bar, 8);
  hat.play(HATS16, V.bar + 8, 8, { vel: 0.9 });
  clap.play(BACKBEAT, V.bar + 8, 8);
  bass.play(bassLine(V.bar, V.end, GEAR2), V);
  bass.ramp('cutoff', V.bar, V.bar + 8, 420, 700, 'exp');
  arp.play(arpOf(V.bar, V.end, 'updown'), V);
  pad.play(chordsOf(V.bar, V.end), V);
  pad.set('mix.gain', -17, V.bar);
  pad.set('mix.gain', -14, V.bar + 8);
  flicker(V.bar + 2, ['E5', 'D5'], FLICK_BEAT, 'E5', 2, 0.85); // into Fmaj7
  flicker(V.bar + 4, ['G5', 'E5'], FLICK_BEAT, 'G5', 2, 0.85); // into C
  flicker(V.bar + 6, ['E5', 'G5'], FLICK_BEAT, 'G#5', 2, 0.85); // into E: the G turns into G#
  flicker(V.bar + 8, ['E5', 'G#5'], FLICK_BEAT, 'A5', 1, 0.85); // into Am
  vlead.play(mel(VERSE_MEL), V.bar + 8, 8);
  fillB(V.end - 1, 0.75);

  // ── build (24-32): off-beat stabs, the lead climbing behind a closed filter, a roll, then a beat of silence with the flicker in it ──
  const build = (B: { bar: number; bars: number; end: number }, silent: number, second: boolean): void => {
    const stop = B.bars - silent / 4; // everything but the flicker ends here
    kick4(B.bar, 4);
    kick.play(FOUR, B.bar + 4, 2); // no kick under the roll: the last two bars lose their floor
    snare.play(BACKBEAT, B.bar, 4);
    snare.play(s.hits('....X...X...X.X.'), B.bar + 4, 1);
    snare.play(s.hits('x...x...x...x...'), B.bar + 5, 1, { vel: 0.8 });
    snare.play(s.hits('3.4.5.6.7.8.9.9.|5566778899999999'), B.bar + 6, 2 - silent / 4, { vel: second ? 0.6 : 0.55 });
    snare.auto('mix.hp', [[B.bar + 4, 20], [B.bar + stop, second ? 900 : 700, 'exp'], [B.end, 20, 'step']]);
    hat.play(HATS16, B.bar, 6);
    brass.play(stabsOf(B.bar, B.end, '..x...x...x...x.'), B.bar, stop);
    brass.ramp('cutoff', B.bar, B.end, 600, second ? 3200 : 2400, 'exp');
    bass.play(bassLine(B.bar, B.bar + 4, GEAR2), B.bar, 4);
    bass.play(bassLine(B.bar + 4, B.end, SIXTEENTHS), B.bar + 4, stop - 4);
    bass.ramp('cutoff', B.bar, B.end, 450, second ? 1500 : 1300, 'exp');
    bass.auto('mix.hp', [[B.bar + 4, 20], [B.bar + stop, 380, 'exp'], [B.end, 20, 'step']]);
    bass.set('mix.gain', -11, B.bar);
    bass.set('mix.gain', -8, B.end);
    arp.play(arpOf(B.bar, B.end, 'up'), B.bar, stop);
    arp.ramp('cutoff', B.bar, B.end, arp.param('cutoff'), 3400, 'exp');
    arp.set('cutoff', arp.param('cutoff'), B.end);
    pad.play(chordsOf(B.bar, B.end), B.bar, stop);
    pad.auto('mix.hp', [[B.bar + 4, 160], [B.bar + stop, second ? 1000 : 900, 'exp'], [B.end, 160, 'step']]);
    lead.play(mel(buildMel(silent)), B.bar, stop, { vel: 0.85 });
    lead.ramp('cutoff', B.bar, B.end, 900, 3600, 'exp');
    lead.set('mix.gain', -9, B.bar);
    lead.set('mix.gain', -4.5, B.end);
    riser.hit(second ? B.bar : B.bar + 4, '', 1, 0, (second ? stop : stop - 4) * 4);
    swell.note(B.bar + stop - 1, 'A3', 4, 1);
    flicker(B.end, ['E5', 'D5'], FLICK_BEAT.repeat(silent), 'E5', 1);
  };
  build(S.build, 1, false);
  bass.set('drive', 10, S.build.bar);

  // ── drop (32-48), third gear: the hook and its answer over the galloping bass ──
  const D = S.drop;
  boom.hit(D.bar, '', 1);
  crash.hit(D.bar, '', 1);
  crash.hit(D.bar + 8, '', 0.9);
  kick4(D.bar, D.bars);
  snare.play(BACKBEAT, D);
  clap.play(BACKBEAT, D);
  hat.play(HATS16, D);
  fillC(D.bar + 7, 0.6);
  fillA(D.end - 1, 0.6);
  down.hit(D.end, '', 0.9, 0, 8);
  bass.play(bassLine(D.bar, D.bar + 8, GEAR3), D.bar, 8);
  bass.play(bassLine(D.bar + 8, D.end, GEAR3B), D.bar + 8, 8);
  bass.set('cutoff', 720, D.bar);
  bass.set('drive', 12, D.bar);
  bass.set('clip', 6, D.bar);
  sub.play(rootsOf(D.bar, D.end), D);
  saws.play(chordsOf(D.bar, D.end, SAWS), D);
  arp.play(arpOf(D.bar, D.end, 'up', 0.7), D);
  arp.set('mix.gain', -13, D.bar);
  lead.play(mel(HOOK_A), D.bar, 8);
  lead.play(mel(HOOK_B), D.bar + 8, 8);
  lead.set('cutoff', 4200, D.bar);
  flicker(D.bar + 4, ['A5', 'G5'], FLICK_BEAT, 'A5', 1);
  flicker(D.bar + 8, ['G#5', 'B5'], FLICK_BEAT, 'C6', 1);
  flicker(D.bar + 12, ['A5', 'G5'], FLICK_BEAT, 'A5', 1);
  flicker(D.end, ['E5', 'D5'], FLICK_BEAT, 'E5', 2);
  lead.set('mix.delay', 0.6, D.end - 0.5);
  lead.set('mix.delay', 0.28, D.end);

  // ── break (48-56): no kick; the bell sings the hook at half speed; the kick comes back from under a filter ──
  const K = S.break;
  arp.set('mix.gain', -9, K.bar);
  bell.play(mel(BREAK_MEL), K, undefined, { vel: 1.2 });
  bell.set('mix.gain', -7, K.bar);
  bell.set('mix.gain', -12, K.end);
  pad.play(chordsOf(K.bar, K.end), K);
  sub.play(rootsOf(K.bar, K.end, 0.75), K);
  arp.play(arpOf(K.bar, K.end, 'updown', 0.65), K);
  arp.ramp('cutoff', K.bar, K.end, 900, arp.param('cutoff'), 'exp');
  hat.play(HATS8, K.bar, 4, { vel: 0.6 });
  hat.play(HATS16, K.bar + 4, 4, { vel: 0.75 });
  flicker(K.bar + 4, ['G5', 'E5'], FLICK_BEAT, 'G5', 2, 0.85);
  kick4(K.bar + 4, 4);
  kick.auto('mix.lp', [[K.bar + 4, 400], [K.end - 0.5, 2000, 'exp'], [K.end, 20000, 'step']]);
  snare.play(s.hits('........2.3.4567'), K.end - 1, 1, { vel: 0.8 });
  fillA(K.end - 1, 0.8);
  swell.note(K.end - 1, 'A3', 4, 0.9);

  // ── verse 2 (56-64): the verse tune on the lead with the sign flickering in its gaps, the bass stays in third gear ──
  const V2 = S.verse2;
  crash.hit(V2.bar, '', 1);
  kick4(V2.bar, V2.bars);
  snare.play(BACKBEAT, V2);
  clap.play(BACKBEAT, V2);
  hat.play(HATS16, V2, undefined, { vel: 0.9 });
  bass.play(bassLine(V2.bar, V2.end, GEAR3), V2);
  bass.set('cutoff', 640, V2.bar);
  arp.play(arpOf(V2.bar, V2.end, 'updown'), V2);
  pad.play(chordsOf(V2.bar, V2.end), V2);
  lead.play(mel(VERSE_MEL), V2, undefined, { vel: 0.85 });
  lead.set('cutoff', 3000, V2.bar);
  flicker(V2.bar + 2, ['E5', 'D5'], FLICK_BEAT, 'E5', 1, 0.8);
  flicker(V2.bar + 4, ['G5', 'E5'], FLICK_BEAT, 'G5', 1, 0.8);
  flicker(V2.bar + 6, ['E5', 'G5'], FLICK_BEAT, 'G#5', 1, 0.8);
  fillB(V2.end - 1, 0.75);

  // ── build 2 (64-72): as the first, the riser from its first bar, two beats of silence for the flicker ──
  build(S.build2, 2, true);
  saws.play(chordsOf(S.build2.bar + 4, S.build2.end, SAWS), S.build2.bar + 4, 3.5);
  saws.ramp('mix.gain', S.build2.bar + 4, S.build2.end, -24, -9);
  saws.set('mix.gain', -6.5, S.build2.end);

  // ── drop 2 (72-88), fourth gear: rolling sixteenths, open hats, the hook harmonised, a flicker before every catch ──
  const D2 = S.drop2;
  const SHIFT = D2.end - 0.75; // the band stops after the first beat of the last bar: the gear shift
  boom.hit(D2.bar, '', 1);
  crash.hit(D2.bar, '', 1);
  crash.hit(D2.bar + 8, '', 1);
  kick4(D2.bar, D2.bars - 1);
  kick.hit(D2.end - 1, '', 1);
  snare.play(BACKBEAT, D2.bar, D2.bars - 1);
  clap.play(BACKBEAT, D2.bar, D2.bars - 1);
  hat.play(HATS16, D2.bar, D2.bars - 1);
  ohat.play(OFFBEAT, D2.bar, D2.bars - 1);
  fillC(D2.bar + 7, 0.7);
  bass.play(bassLine(D2.bar, D2.end, GEAR4), D2.bar, D2.bars - 0.75);
  bass.set('cutoff', 800, D2.bar);
  bass.set('drive', 16, D2.bar);
  bass.set('clip', 8, D2.bar);
  sub.play(rootsOf(D2.bar, D2.end), D2.bar, D2.bars - 0.75);
  saws.play(chordsOf(D2.bar, D2.end, SAWS), D2.bar, D2.bars - 0.75);
  arp.play(arpOf(D2.bar, D2.end, 'up', 0.7), D2.bar, D2.bars - 0.75);
  arp.set('mix.gain', -13, D2.bar);
  const hook2 = mel(HOOK_A).then(mel([...HOOK_B.slice(0, 7), 'B5 - - - . . . . . . . . . . . .']));
  lead.play(hook2, D2);
  lead.set('cutoff', 5600, D2.bar);
  lead.set('drive', 2, D2.bar);
  harm.play(harmonyBelow(hook2, D2.bar), D2, undefined, { vel: 0.8 });
  bell.play(mel(HOOK_B.slice(0, 7)).filter((e) => e.d > 1.9), D2.bar + 8, 7, { vel: 0.6 });
  flicker(D2.bar + 2, ['G5', 'E5'], FLICK_BEAT, 'G5', 1, 0.9);
  flicker(D2.bar + 4, ['A5', 'G5'], FLICK_BEAT, 'A5', 1, 0.9);
  flicker(D2.bar + 6, ['G5', 'B5'], FLICK_BEAT, 'C6', 1, 0.9);
  flicker(D2.bar + 8, ['G#5', 'B5'], FLICK_BEAT, 'C6', 1, 0.9);
  flicker(D2.bar + 10, ['E6', 'D6'], FLICK_BEAT, 'E6', 1, 0.9);
  flicker(D2.bar + 12, ['A5', 'G5'], FLICK_BEAT, 'A5', 1, 0.9);
  flicker(D2.bar + 14, ['D6', 'B5'], FLICK_BEAT, 'D6', 1, 0.9);
  // the gear shift: one stab, then the flicker alone for three beats, rising
  flicker(D2.end, ['G#5', 'B5'], FLICK_SHIFT, 'C6', 1);
  riser.hit(SHIFT, '', 0.9, 0, 3);
  swell.note(SHIFT, 'A3', 3, 1);

  // ── overdrive (88-104), top gear: the answer twice, the counter-melody, the bell on the catches; the last four bars climb to the tonic ──
  const O = S.overdrive;
  const CLIMB_BARS = [O.end - 3, O.end - 2, O.end - 1]; // E, F and G an octave up: the bass climbs D2 E2 F2 G2 and lands on A1
  boom.hit(O.bar, '', 1);
  crash.hit(O.bar, '', 1);
  crash.hit(O.bar + 8, '', 1);
  kick4(O.bar, O.bars);
  snare.play(BACKBEAT, O.bar, O.bars - 2);
  snare.play(s.hits('....X...X...X...|X...X...X.X.XXXX'), O.end - 2, 2);
  clap.play(BACKBEAT, O);
  hat.play(HATS16, O);
  ohat.play(OFFBEAT, O);
  ohat.set('mix.gain', -13, O.bar);
  shaker.play(s.hits('2363236323632363'), O);
  fillC(O.bar + 7, 0.7);
  bass.play(bassLine(O.bar, O.end, GEAR5, 0.8, CLIMB_BARS), O);
  bass.set('cutoff', 880, O.bar);
  bass.set('drive', 20, O.bar);
  bass.set('clip', 10, O.bar);
  sub.play(rootsOf(O.bar, O.end, 0.85, CLIMB_BARS), O);
  saws.play(chordsOf(O.bar, O.end, SAWS), O);
  brass.play(stabsOf(O.bar + 8, O.end, '..x...x...x...x.'), O.bar + 8, 8);
  brass.set('cutoff', 2400, O.bar);
  brass.set('mix.gain', -16, O.bar);
  arp.play(arpOf(O.bar, O.end, 'up', 0.7), O);
  arp.set('mix.gain', -13, O.bar);
  const hook3 = mel([...HOOK_B, ...HOOK_B.slice(0, 4), ...HOOK_CLIMB]);
  lead.play(hook3, O);
  lead.set('cutoff', 7500, O.bar);
  lead.ramp('drive', O.bar, O.bar + 4, 2, 5);
  harm.play(harmonyBelow(hook3, O.bar), O, undefined, { vel: 0.8 });
  counter.play(mel([...COUNTER_B, ...COUNTER_B.slice(0, 4), ...COUNTER_CLIMB]), O);
  bell.play(hook3.filter((e) => e.d > 1.9), O, undefined, { vel: 0.7 });
  flicker(O.bar + 2, ['E6', 'D6'], FLICK_BEAT, 'E6', 1, 0.9);
  flicker(O.bar + 4, ['A5', 'G5'], FLICK_BEAT, 'A5', 1, 0.9);
  flicker(O.bar + 6, ['D6', 'B5'], FLICK_BEAT, 'D6', 1, 0.9);
  flicker(O.bar + 8, ['G#5', 'B5'], FLICK_BEAT, 'C6', 1, 0.9);
  flicker(O.bar + 10, ['E6', 'D6'], FLICK_BEAT, 'E6', 1, 0.9);
  flicker(O.bar + 12, ['A5', 'G5'], FLICK_BEAT, 'A5', 1, 0.9);
  flicker(O.bar + 13, ['G5', 'A5'], FLICK_BEAT, 'B5', 1, 0.9);
  flicker(O.bar + 14, ['G#5', 'B5'], FLICK_BEAT, 'C6', 1, 0.9);
  flicker(O.bar + 15, ['D6', 'C6'], FLICK_BEAT, 'D6', 1, 0.9);
  flicker(O.end, ['E6', 'D6'], FLICK_BEAT, 'E6', 2);

  // ── outro (104-112): the tonic at last, four bars at full speed; the band stops, the tube flickers once more and catches on Am9 ──
  const U = S.outro;
  boom.hit(U.bar, '', 1);
  crash.hit(U.bar, '', 1);
  kick4(U.bar, 4);
  snare.play(BACKBEAT, U.bar, 4);
  clap.play(BACKBEAT, U.bar, 4);
  hat.play(HATS16, U.bar, 4);
  ohat.play(OFFBEAT, U.bar, 4);
  fillA(U.bar + 3, 0.8);
  bass.play(bassLine(U.bar, U.bar + 4, GEAR4), U.bar, 4);
  bass.set('drive', 16, U.bar);
  sub.play(rootsOf(U.bar, U.bar + 4), U.bar, 4);
  saws.play(chordsOf(U.bar, U.bar + 4, SAWS), U.bar, 4);
  arp.play(arpOf(U.bar, U.bar + 6, 'updown', 0.75), U.bar, 6);
  arp.set('mix.gain', -9, U.bar + 4);
  arp.ramp('cutoff', U.bar + 4, U.bar + 6, arp.param('cutoff'), 450, 'exp');
  lead.play(mel(OUTRO_MEL), U.bar, 6);
  harm.play(harmonyBelow(mel(OUTRO_MEL.slice(0, 4)), U.bar), U.bar, 4, { vel: 0.8 });
  // bar 108: the band stops on the tonic
  crash.hit(U.bar + 4, '', 0.9);
  boom.hit(U.bar + 4, '', 0.8);
  kick.hit(U.bar + 4, '', 1);
  pad.play(chordsOf(U.bar + 4, U.bar + 6), U.bar + 4, 2);
  sub.note(U.bar + 4, 'A1', 7, 0.8);
  bass.note(U.bar + 4, 'A1', 6, 0.7);
  bass.ramp('cutoff', U.bar + 4, U.bar + 6, 700, 200, 'exp');
  // bar 110: the flicker alone, as at the start; bar 111: the catch, and the ring-out
  flicker(U.end - 1, ['E5', 'D5'], FLICK_CLOSE, 'E5', 4);
  swell.note(U.end - 2, 'A3', 4, 0.8);
  pad.play(s.pattern(1).chord(0, VOICE.Am9, 4, 0.85).done(), U.end - 1, 1);
  saws.play(s.pattern(1).chord(0, SAWS.Am9, 4, 0.85).done(), U.end - 1, 1);
  bell.play(s.notes('A4 - E5 - G5 - B5 - E6 - - - - - - -'), U.end - 1, 1, { vel: 0.8 });
  sub.note(U.end - 1, 'A1', 4, 0.9);
  boom.hit(U.end - 1, '', 0.9);
  crash.hit(U.end - 1, '', 0.7);
});
