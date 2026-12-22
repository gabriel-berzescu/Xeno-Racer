// Radio Check: melodic dubstep for Xeno-Racer Vol. 2, the album's opener. 150 BPM in half time, A major.
//
// The team radio. The race engineer's voice is a vocal chop, and the hook is a sentence: four syllables, "ra-di-o check" (ah, ee, oh, eh),
// three eighth notes and a landing. Said twice in a bar, the first lands on the snare and the second on the next downbeat; then the
// transmission ends with a beep and the driver answers, low, with his one word: "co-py" (oh, ee), a talking growl with a voice inside it,
// a fifth falling to the root of the chord. The sentence keeps its vowels and its rhythm on whatever notes and chords it returns: in
// sixteenths with every syllable doubled, in chopped chords, in the growl's own mouth, and four and eight times slower on a choir.
//
// Harmony: a bass that climbs, IV V vi iii | IV V vi V6 | I:
//   D | E | F#m | C#m7 | D | E | F#m E/G# | A
// The hook (8 bars) says F# E F# A again and again, and what changes is where the second call lands: on G# (the question), down the
// pentatonic to C#5 (the low point), up to B, and at last up the dominant's arpeggio to C#6 over the tonic, where the driver says "copy"
// on A. The break has its own chords, the bass falling (D | F#m/C# | Bm7 | E | D | F#m/C# | Bm7 | A), and the outro ends bVI bVII I.
//
// The voices: the chop sings the hook from C#5 to C#6 with a second chop an octave below it, where vowels are easier to tell apart; the
// radio is one alto behind a telephone's band (a high-pass and a low-pass on the strip), a crusher and a little drive, in mono. The
// driver is a growl whose formant filter is stepped to the vowel of every syllable, and a machine-flat tenor that sings the same notes.
//
// Form (bars): intro 0-8 (the hook over the radio, a beep after every call, and no answer until bar 7), build 8-16 (the band opens; the
// sentence stutters and climbs; "ra-di-o" alone in the silence), drop 16-32 (the sentence in full, the driver answering), verse 32-40
// (the driver talks, the engineer stutters, chopped chords sing the vowels on the off-beats), break 40-56 (radio silence: sopranos sing the
// sentence four times slower over a choir on "oo", then the radio calls return under it), build2 56-64 (the driver calls, the engineer
// answers), drop2 64-80 (the roles change: the growl says the sentence and the chops say "copy"; then the hook with a second voice under
// it), switch 80-88 (future bass over the break's chords: the sentence in chopped chords, the slow sentence above), finale 88-104
// (everything, and the sentence in whole notes on the sopranos), outro 104-112 (back on the radio; then the band for bVI bVII I, a last
// "check" on the third of the tonic, a last "copy", the beep).
//
// No clashes are meant: CLASH=1 and CLASH=2 are clean. CLASH=3 adds three lines, all of them the riser's and the downlifter's hit, which
// the check reads as a note C-1 against a C#2 in the bass: a noise sweep has no such note.
//
// Probe:  ALBUM=1 ONLY=radio-check AUTOTRIM=1 SPEC=1 CLASH=1 npx vitest run tests/probes/album-render.test.ts
import { defineTrack, fx, midiToName, FLAG } from '../song';
import type { GrowlOpts, Pattern, SynthOpts, VoiceOpts } from '../song';

// ── patches ──────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * The engineer, in full: the vocal chop, with a sustain so that the landing of a call holds, and a vibrato that only a held note reaches.
 * The preset snaps every note from "ee" to its vowel; here the snap is half as wide, because the sentence is its vowels.
 */
const CHOP: VoiceOpts = { preset: 'vocal-chop', vowelEnv: 1, formantShift: 4, tension: 0.8, drive: 6, onsetLevel: 0.65, decay: 0.3, sustain: 0.45, release: 0.09, vibDepth: 14, vibRate: 5.8, vibDelay: 0.2 };
/** The same sentence an octave down, on altos: where the vowels are easiest to tell apart. */
const CHOP_LOW: VoiceOpts = { preset: 'vocal-chop', vowelEnv: 1, voiceType: 'alto', formantShift: 2, tension: 0.75, decay: 0.3, sustain: 0.4, release: 0.09 };
/** The engineer over the radio: one singer, no pitched-up head, in the middle. The strip makes the radio (band, crusher, drive). */
const RADIO: VoiceOpts = { preset: 'vocal-chop', vowelEnv: 0.6, voiceType: 'alto', singers: 1, formantShift: 0, decay: 0.3, sustain: 0.5, release: 0.08, spread: 0 };
/** The driver's own voice inside the growl: a machine-flat tenor in a helmet. */
const DRIVER: VoiceOpts = { preset: 'robot', drive: 8, tension: 0.85, decay: 0.25, sustain: 0.8, release: 0.07 };
/** The sopranos of the slow sentence: the high choir with an attack quick enough for half notes. */
const SOPRANOS: VoiceOpts = { preset: 'choir-high', attack: 0.14, release: 0.8 };

/**
 * The talking growl: the formant filter nearly alone, the ladder open above the vowels and hardly wobbling, so that a `vowel` step is a
 * syllable (the song writes one before every note the driver's voice sings). Every syllable bites down into its pitch.
 */
const TALK: GrowlOpts = {
  preset: 'yoi', sub: 0, vowel: 3, cutoff: 4200, res: 0.3, lfoRate: 2, lfoPhase: 0.75, lfoDepth: 0.4, lfoVowel: 0.25, lfoFm: 1.2,
  formant: 0.9, fmMix: 0.45, fmIndex: 3.2, drive: 16, fold: 0.2, envAmt: 0.8, envDecay: 0.1, release: 0.05,
  width: 0.7, pEnv: 4, pEnvTime: 0.05,
};
/** The bass growl under the second halves: an eighth-note wobble that opens from closed. */
const GROWL: GrowlOpts = {
  preset: 'dubstep-growl', sub: 0, cutoff: 360, res: 0.45, lfoRate: 2, lfoPhase: 0.75, lfoDepth: 3.0, lfoFm: 2.0, lfoVowel: 1.2, vowel: 1,
  formant: 0.6, fmRatio: 2, fmIndex: 3.2, drive: 16, fold: 0.28, clip: 7, envAmt: 1.1, envDecay: 0.12, release: 0.05,
  width: 0.6, pEnv: 3, pEnvTime: 0.05,
};
/** The beep that ends a transmission: a sine with a faint octave. */
const BEEP: SynthOpts = {
  layers: [{ wave: 'sine' }, { wave: 'sine', octave: 1, level: 0.2 }],
  filter: 'off', attack: 0.002, decay: 0.05, sustain: 1, release: 0.012, velAmp: 0.4, mono: true, voices: 2,
};
/** Static: band-passed noise, the key pressed and let go. */
const STATIC: SynthOpts = {
  layers: [{ wave: 'noise' }],
  filter: 'bp', cutoff: 2400, res: 0.2, keytrack: 0, attack: 0.004, decay: 0.09, sustain: 0.55, release: 0.03, velAmp: 0.5, mono: true, voices: 2,
};

// ── harmony ──────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Hand-voiced chords in G#3-B4: the hook lives above them (C#5 to C#6), and its lower octave moves between their notes by whole tones. */
const V: Record<string, string[]> = {
  D: ['A3', 'D4', 'F#4', 'A4'],
  E: ['G#3', 'B3', 'E4', 'G#4'],
  'F#m': ['A3', 'C#4', 'F#4', 'A4'],
  'C#m7': ['G#3', 'C#4', 'E4', 'B4'],
  'E/G#': ['G#3', 'B3', 'E4', 'B4'],
  A: ['A3', 'C#4', 'E4', 'B4'], // add9: the tonic with its ninth on top
  // the verse, the break
  Bm7: ['A3', 'B3', 'D4', 'F#4'],
  'A/C#': ['A3', 'C#4', 'E4', 'A4'],
  'F#m/C#': ['A3', 'C#4', 'F#4', 'A4'],
  // the outro's borrowed chords
  F: ['A3', 'C4', 'F4', 'A4'],
  G: ['B3', 'D4', 'G4', 'B4'],
};
/** The bass note of each chord (MIDI): the line climbs D2 E2 F#2, and the cadence falls to G#1 and A1. */
const ROOT: Record<string, number> = {
  D: 38, E: 40, 'F#m': 42, 'C#m7': 37, 'E/G#': 32, A: 33, Bm7: 35, 'A/C#': 37, 'F#m/C#': 37, F: 41, G: 43,
};
/** Close triads for the chopped chords (the verse's off-beats). */
const VP: Record<string, string> = {
  Bm7: '[D4,F#4,A4]', 'A/C#': '[C#4,E4,A4]', D: '[D4,F#4,A4]', E: '[E4,G#4,B4]',
};

type Seg = readonly [chord: string, steps: number];
type Bar = readonly Seg[];
const one = (c: string): Bar => [[c, 16]];
const two = (a: string, b: string): Bar => [[a, 8], [b, 8]];
/** The hook's progression. */
const P1: Bar[] = [one('D'), one('E'), one('F#m'), one('C#m7'), one('D'), one('E'), two('F#m', 'E/G#'), one('A')];
/** The first build: the hook's first half, then IV and V held. */
const PB: Bar[] = [one('D'), one('E'), one('F#m'), one('C#m7'), one('D'), one('D'), one('E'), one('E')];
/** The verse: ii I6 IV V, twice. */
const PV: Bar[] = [one('Bm7'), one('A/C#'), one('D'), one('E'), one('Bm7'), one('A/C#'), one('D'), one('E')];
/** The break: IV vi6 ii V | IV vi6 ii I, the bass falling D C# B. The second time (and the switch) it ends on V. */
const PBR: Bar[] = [one('D'), one('F#m/C#'), one('Bm7'), one('E'), one('D'), one('F#m/C#'), one('Bm7'), one('A')];
const PBR2: Bar[] = [...PBR.slice(0, 7), one('E')];
/** The second build: the bass walks up from ii to vi and waits on V. */
const PB2: Bar[] = [one('Bm7'), one('C#m7'), one('D'), one('E'), one('F#m'), one('F#m'), one('E'), one('E')];
/** The outro: the hook's first half, IV, then bVI bVII and home. */
const PO: Bar[] = [one('D'), one('E'), one('F#m'), one('C#m7'), one('D'), two('F', 'G'), one('A'), one('A')];

/**
 * Writes a progression on a rhythm of 16 steps a bar: a letter strikes (upper case with an accent), '-' holds, '.' rests. A held note
 * is struck again where the chord changes under it; `pick` turns the chord and the letter into the note or chord that is played.
 */
function lay(prog: readonly Bar[], rhythm: string | readonly string[], pick: (chord: string, letter: string) => string): string {
  return prog
    .map((bar, i) => {
      const r = (typeof rhythm === 'string' ? rhythm : rhythm[i % rhythm.length]).replace(/[\s|]/g, '');
      if (r.length !== 16) throw new Error(`rhythm "${r}" has ${r.length} steps, not 16`);
      const chordAt: string[] = [];
      for (const [c, n] of bar) for (let k = 0; k < n; k++) chordAt.push(c);
      const out: string[] = [];
      let letter = '';
      for (let k = 0; k < 16; ) {
        const c = r[k];
        if (c === '.') letter = '';
        const strike = c !== '.' && c !== '-' ? c : c === '-' && letter !== '' && chordAt[k] !== chordAt[k - 1] ? letter : '';
        if (strike === '') {
          out.push('.');
          k++;
          continue;
        }
        letter = strike;
        let n = 1;
        while (k + n < 16 && r[k + n] === '-' && chordAt[k + n] === chordAt[k]) n++;
        const accent = strike !== strike.toLowerCase() ? '!' : '';
        out.push(`${pick(chordAt[k], strike.toLowerCase())}${accent}:${n}`);
        k += n;
      }
      return out.join(' ');
    })
    .join(' | ');
}
const chordOf = (c: string): string => `[${V[c].join(',')}]`;
const rootOf = (c: string): string => midiToName(ROOT[c]);
/** A bass riff: x the root, o the octave above, f the fifth above. */
const riffNote = (c: string, letter: string): string => midiToName(ROOT[c] + ({ x: 0, o: 12, f: 7 } as Record<string, number>)[letter]);

// ── the sentence ─────────────────────────────────────────────────────────────────────────────────────────────────────

const REST = (n: number): string => Array<string>(n).fill('.').join(' ');
/** "Ra-di-o check": two silent steps, three eighths and the landing on the snare (10 steps). */
const CALL = '. . F#5{ah}:2 E5{ee}:2 F#5{oh}:2 A5{eh}!:2';
/** "Ra-di-o" again, for a landing on the next downbeat (6 steps). */
const AGAIN = 'F#5{ah}:2 E5{ee}:2 F#5{oh}:2';
/** The hook, bar by bar. */
const HOOK_BARS = [
  `${CALL} ${AGAIN}`,
  `G#5{eh}!:4 ${REST(12)}`, // the question
  `${CALL} A5{ah}:2 F#5{ee}:2 E5{oh}:2`,
  `C#5{eh}!:4 ${REST(12)}`, // down the pentatonic, the low point
  `${CALL} ${AGAIN}`,
  `B5{eh}!:4 ${REST(12)}`,
  '. . A5{ah}:2 F#5{ee}:2 A5{oh}:2 B5{eh}!:2 E5{ah}:2 G#5{ee}:2 B5{oh}:2', // up the dominant
  `C#6{eh}!:6 ${REST(10)}`, // the peak, on the tonic
];
const HOOK = HOOK_BARS.join(' | ');
/** A drop begins on the "check" of the call said into the silence before it. */
const landed = (text: string): string => text.replace('. .', 'A5{eh}!:2');
/** The second time: the falling call and the last climb stutter in sixteenths. */
const HOOK_2 = [
  ...HOOK_BARS.slice(0, 2),
  `${CALL} A5{ah} A5{ah} F#5{ee} F#5{ee} E5{oh} E5{oh}`,
  ...HOOK_BARS.slice(3, 6),
  '. . A5{ah}:2 F#5{ee}:2 A5{oh}:2 B5{eh}!:2 E5{ah} E5{ah} G#5{ee} G#5{ee} B5{oh} B5{oh}',
  HOOK_BARS[7],
].join(' | ');
/** The last time: the peak is held for two beats. */
const HOOK_LAST = [...HOOK_BARS.slice(0, 7), `C#6{eh}!:8 ${REST(8)}`].join(' | ');
/** A second engineer under the hook: chord notes a third, a fourth or a sixth below, holding still where the hook dips. */
const HARM = [
  '. . D5{ah}:2 D5{ee}:2 D5{oh}:2 F#5{eh}!:2 D5{ah}:2 D5{ee}:2 D5{oh}:2',
  `E5{eh}!:4 ${REST(12)}`,
  '. . C#5{ah}:2 C#5{ee}:2 C#5{oh}:2 F#5{eh}!:2 F#5{ah}:2 C#5{ee}:2 C#5{oh}:2',
  `G#4{eh}!:4 ${REST(12)}`,
  '. . D5{ah}:2 D5{ee}:2 D5{oh}:2 F#5{eh}!:2 D5{ah}:2 D5{ee}:2 D5{oh}:2',
  `G#5{eh}!:4 ${REST(12)}`,
  '. . F#5{ah}:2 C#5{ee}:2 F#5{oh}:2 G#5{eh}!:2 B4{ah}:2 E5{ee}:2 G#5{oh}:2',
  `A5{eh}!:6 ${REST(10)}`,
].join(' | ');

/** The driver's word, in the second half of a bar: "co" on the fifth of the chord, "py" on its root (the voice's octave; the growl is one below). */
const COPY: Record<string, string> = {
  E: `${REST(10)} B3{oh}!:2 E3{ee}:4`,
  'C#m7': `${REST(10)} G#3{oh}!:2 C#3{ee}:4`,
  A: `${REST(10)} E3{oh}!:2 A2{ee}:4`,
};
/** The engineer's "copy" (drop 2), in the same place: one for each bar of the hook that has a landing. */
const CHOP_COPY = [
  REST(16), `${REST(10)} B5{oh}!:2 E5{ee}:4`,
  REST(16), `${REST(10)} G#5{oh}!:2 C#5{ee}:4`,
  REST(16), `${REST(10)} B5{oh}!:2 E5{ee}:4`,
  REST(16), `${REST(10)} C#6{oh}!:2 A5{ee}:4`,
].join(' | ');

/** The build: the call twice, then faster and faster, then every syllable four times up the dominant; "check" held, a breath, and "ra-di-o" alone. */
const STUTTER_RISE = 'B4{ah} B4{ah} B4{ah} B4{ah} E5{ee} E5{ee} E5{ee} E5{ee} G#5{oh} G#5{oh} G#5{oh} G#5{oh} B5{eh} B5{eh} B5{eh} B5{eh}';
const BUILD_CALLS = [
  `${CALL} ${AGAIN}`,
  'A5{eh}!:2 F#5{ah} E5{ee} F#5{oh} A5{eh}! F#5{ah} E5{ee} F#5{oh} A5{eh}! F#5{ah} E5{ee} F#5{oh} A5{eh}! . .',
].join(' | ');
const LAST_BREATH = `B5{eh}!:6 . . . . ${AGAIN}`;

/** The verse: the engineer's sentence with every syllable said twice, in sixteenths. */
const STUTTERS = [
  REST(16), `. . E5{ah} E5{ah} C#5{ee} C#5{ee} E5{oh} E5{oh} A5{eh}!:2 ${REST(6)}`,
  REST(16), `. . G#5{ah} G#5{ah} E5{ee} E5{ee} G#5{oh} G#5{oh} B5{eh}!:2 ${REST(6)}`,
  REST(16), `. . A5{ah} A5{ah} E5{ee} E5{ee} A5{oh} A5{oh} C#6{eh}!:2 ${REST(6)}`,
  REST(16), `. . B5{ah} B5{ah} G#5{ee} G#5{ee} B5{oh} B5{oh} E5{eh}!:2 . . B5{eh}:2 . .`,
].join(' | ');
/** The verse: the driver says his word twice in a bar ("copy ... copy-py"), on ii and on IV. */
const VERSE_TALK: Record<string, string> = {
  Bm7: 'F#3{oh}!:2 B2{ee}:4 . . . . F#3{oh}:2 B2{ee}:2 B2{ee}:2',
  D: 'A3{oh}!:2 D3{ee}:4 . . . . A3{oh}:2 D3{ee}:2 D3{ee}:2',
};

/** The break: the sentence four times slower, a half note a syllable, over the break's chords. The second time it ends on the dominant. */
const SLOW_BARS = [
  'F#5{ah}:8 E5{ee}:8', 'F#5{oh}:8 A5{eh}:8', 'F#5{ah}:8 E5{ee}:8', 'F#5{oh}:8 G#5{eh}:8',
  'F#5{ah}:8 E5{ee}:8', 'F#5{oh}:8 A5{eh}:8', 'A5{ah}:8 F#5{ee}:8',
];
const SLOW = [...SLOW_BARS, 'E5{oh}:8 C#5{eh}:8'].join(' | ');
const SLOW_2 = [...SLOW_BARS, 'E5{oh}:8 G#5{eh}:8'].join(' | ');
/** The finale: the sentence in whole notes, twice, the second time climbing to the hook's own peak. */
const DESCANT = 'F#5{ah}:16 | E5{ee}:16 | F#5{oh}:16 | G#5{eh}:16 | A5{ah}:16 | B5{ee}:16 | A5{oh}:8 B5{eh}:8 | C#6{ah}:16';
/** One call a bar, for the break's second half and the switch: over V it lands on G#. */
const callOn = (chord: string, first: string): string => `${first} F#5{ah}:2 E5{ee}:2 F#5{oh}:2 ${chord === 'E' ? 'G#5' : 'A5'}{eh}!:4 . . . .`;

/** The second build: the driver calls, a bar at a time and a step higher each time. */
const DRIVER_CALLS = [
  ['F#3', 'E3', 'F#3', 'A3'], ['G#3', 'F#3', 'G#3', 'B3'], ['A3', 'F#3', 'A3', 'D4'], ['B3', 'G#3', 'B3', 'E4'], ['A3', 'F#3', 'A3', 'C#4'], ['C#4', 'A3', 'C#4', 'F#4'],
].map(([a, b, c, d]) => `. . ${a}{ah}:2 ${b}{ee}:2 ${c}{oh}:2 ${d}{eh}!:2 ${REST(6)}`).join(' | ');
/** ... and the engineer answers "copy", then stutters it. */
const ENGINEER_ANSWERS = [
  `${REST(12)} F#5{oh}:2 B4{ee}:2`, `${REST(12)} G#5{oh}:2 C#5{ee}:2`, `${REST(12)} A5{oh}:2 D5{ee}:2`, `${REST(12)} B5{oh}:2 E5{ee}:2`,
  `${REST(12)} C#6{oh} C#6{oh} F#5{ee} F#5{ee}`, `${REST(10)} C#6{oh} C#6{oh} C#6{oh} C#6{oh} F#5{ee} F#5{ee}`,
].join(' | ');

/** The switch: the sentence in chopped chords, the top voice singing the call an octave under the chop. */
const SENTENCE_CHORDS: Record<string, string[]> = {
  D: ['[A3,D4,F#4]', '[A3,D4,E4]', '[A3,D4,F#4]', '[D4,F#4,A4]'],
  'F#m/C#': ['[A3,C#4,F#4]', '[A3,C#4,E4]', '[A3,C#4,F#4]', '[C#4,F#4,A4]'],
  Bm7: ['[B3,D4,F#4]', '[B3,D4,E4]', '[B3,D4,F#4]', '[D4,F#4,A4]'],
  E: ['[B3,E4,F#4]', '[G#3,B3,E4]', '[B3,E4,F#4]', '[B3,E4,G#4]'],
};
const sentenceChords = (chord: string): string => {
  const [ra, di, o, check] = SENTENCE_CHORDS[chord];
  return `${check}{eh}:2 ${ra}{ah}:2 ${di}{ee}:2 ${o}{oh}:2 ${check}{eh}!:4 . . . .`;
};

/** The outro's last call, over the borrowed chords: A G A B over F and G, then up G major to the third of A. */
const LAST_CALL = `. . A5{ah}:2 G5{ee}:2 A5{oh}:2 B5{eh}!:2 D5{ah}:2 G5{ee}:2 B5{oh}:2 | C#6{eh}!:8 ${REST(8)}`;

// ── drums (16 steps a bar) ─────────────────────────────────────────────────────────────────────────────────────────────
// the snare owns step 8; in the second bar of a pair the kick stays out of steps 10-15, where the driver speaks
const KICK_DROP = 'X.........x..... | X.....x.........';
const KICK_LIGHT = 'X.........x..... | X...............';
const KICK_VERSE = 'X.....x.........';

// the voice's vowel numbers (1 oo, 2 oh, 3 ah, 4 eh, 5 ee, 6 mm) on the growl's own scale (0 A, 1 E, 2 I, 3 O, 4 U)
const GROWL_VOWEL = [0, 4, 3, 0, 1, 2, 4];

export default defineTrack({ id: 'radio-check', title: 'Radio Check', genre: 'Melodic dubstep', bpm: 150, bars: 112, tail: 4, album: 2, side: 'A', track: 1 }, (s) => {
  s.key('A', 'major');
  const S = s.sections({ intro: 8, build: 8, drop: 16, verse: 8, break: 16, build2: 8, drop2: 16, switch: 8, finale: 16, outro: 8 });

  const music = s.bus('music', {}); // chords, pads and choirs: one filter for the transitions

  // ── drums ──
  const kick = s.kick('punchy-kick', { gain: -4 });
  const snare = s.snare({ preset: 'trap-snare', tune: 185 }, { gain: -5, reverb: 0.25, eqHigh: -2 });
  const clap = s.clap('big-clap', { gain: -9, reverb: 0.3, pan: 0.06 });
  const roll = s.snare('tight-snare', { name: 'roll', gain: -12, reverb: 0.2 });
  const hat = s.hat('tight-hat', { gain: -10, pan: -0.15 });
  const ohat = s.hat('closed-hat', { name: 'ohat', gain: -13, pan: 0.2 });
  const ride = s.cymbal('ride', { gain: -17, pan: 0.25 });
  const shaker = s.perc('shaker', { gain: -15, pan: 0.3 });
  const crash = s.cymbal('crash', { gain: -11, reverb: 0.15 });
  const swell = s.cymbal('reverse-crash', { name: 'swell', gain: -13 });
  // ── bass ──
  const sub = s.sub('sub-sine', { gain: -8, duck: 0.9 });
  const growl = s.growl(GROWL, { name: 'growl', gain: -3, duck: 0.7, hp: 60, eqMid: -3, eqMidFreq: 1200 });
  // ── the driver: a talking growl and a voice inside it ──
  const talk = s.growl(TALK, { name: 'talk', gain: -3, duck: 0.4, hp: 70 });
  const driver = s.voice(DRIVER, { name: 'driver', gain: -8, hp: 250, lp: 3600, reverb: 0.1, fx: [fx.drive({ mode: 'tube', drive: 9 })] });
  // ── the engineer ──
  // a soprano on F#5 is nearly all fundamental (measured: 27 dB less above 3 kHz than in the 400-1200 Hz band): the vowels live higher, so lift them
  const PRESENCE = { eqMid: 4.5, eqMidFreq: 2300, eqMidQ: 0.8, eqHigh: 7, eqHighFreq: 3200 };
  const chop = s.voice(CHOP, { name: 'chop', gain: -8, reverb: 0.18, delay: 0.22, duck: 0.15, ...PRESENCE });
  const chopLow = s.voice(CHOP_LOW, { name: 'chopLow', gain: -7.5, reverb: 0.15, delay: 0.12, width: 1.3, duck: 0.15, eqHigh: 4, eqHighFreq: 3200 });
  const harm = s.voice(CHOP, { name: 'harm', gain: -12, reverb: 0.2, delay: 0.2, pan: -0.3, duck: 0.15, ...PRESENCE });
  // the radio: a telephone's band on the strip, a crusher and a little drive, mono
  const radio = s.voice(RADIO, {
    name: 'radio', gain: -7, hp: 700, lp: 2600, eqMid: 8, eqMidFreq: 1900, width: 0, reverb: 0.06, delay: 0.1,
    fx: [fx.crusher({ bits: 7, rate: 5, mix: 0.6 }), fx.drive({ drive: 8 })],
  });
  const beep = s.synth(BEEP, { name: 'beep', gain: -10, reverb: 0.12, delay: 0.15 });
  const hiss = s.synth(STATIC, { name: 'static', gain: -2, hp: 700, lp: 5000 });
  // ── harmony ──
  // the chords breathe on every beat (the pump) and still give way to the kick (a lighter duck)
  const chords = s.synth('supersaw-chord', { name: 'chords', gain: -6.5, duck: 0.4, reverb: 0.25, hp: 150, width: 1.25, bus: 'music', fx: [fx.pump({ pattern: 'x...x...x...x...', depth: 0, release: 0.28, curve: 1.6 })] });
  const pad = s.synth('warm-pad', { name: 'pad', gain: -12, duck: 0.5, reverb: 0.35, hp: 130, bus: 'music' });
  const ooh = s.voice('choir-ooh', { name: 'ooh', gain: -5, reverb: 0.4, duck: 0.4, hp: 140, bus: 'music' });
  const choir = s.voice('choir-aah', { name: 'choir', gain: -11, reverb: 0.4, duck: 0.5, hp: 160, bus: 'music' });
  const sopranos = s.voice(SOPRANOS, { name: 'sopranos', gain: -4.5, reverb: 0.42, delay: 0.12, duck: 0.2 });
  const chopPad = s.voice('chop-pad', { name: 'chopPad', gain: -6.5, reverb: 0.2, delay: 0.12, duck: 0.3, bus: 'music' });
  const arp = s.synth('arp-bright', { name: 'arp', gain: -15, delay: 0.2, duck: 0.5, bus: 'music' });
  // ── transitions ──
  const riser = s.riser('riser', { gain: -17.5 });
  const wash = s.riser('noise-wash', { name: 'wash', gain: -18 });
  const down = s.riser('downlifter', { name: 'down', gain: -14, reverb: 0.3 });
  const boom = s.impact('impact', { name: 'boom', gain: -6, reverb: 0.3 });

  // ── patterns ──
  const HELD = 'x---------------';
  const hook = s.notes(HOOK);
  const hookDrop = s.notes(landed(HOOK));
  const hook2 = s.notes(HOOK_2);
  const hookLast = s.notes(HOOK_LAST);
  const harmony = s.notes(HARM);
  const chordsP1 = s.notes(lay(P1, HELD, chordOf));
  const subP1 = s.notes(lay(P1, HELD, rootOf));
  const arpP1 = s.arp(chordsP1.transpose(12), { order: 'up', octaves: 1, res: 4, mask: 'x.xxx.xxx.xxx.xx' });

  const back = s.hits('........X.......');
  const twoFour = s.hits('....X.......X...');
  const four = s.hits('X...x...X...x...');
  const eights = s.hits('x.x.x.x.x.x.x.x.');
  const hats8 = s.hits('x.x.x.x.x.x.x.x.');
  const hats16 = s.hits('x.xgx.xgx.xgx.xg | x.xgx.xgxgxgxxxx');
  const hatRoll = s.hits('................................ | ........................xxxxxxxx', { res: 8 }); // only the roll that ends a pair of bars
  const hatsTrap = s.hits('x...x...x...x...x...x...x...x... | x...x...x...x...x...x...xxxxxxxx', { res: 8 });
  const openOff = s.hits('..o...o...o...o.');
  const shake16 = s.hits('x.xxx.xxx.xxx.xx');
  const fillEnd = s.hits('............x.xX');
  const roll8 = s.hits('3.3.3.3.4.4.4.4. | 5.5.5.5.6.6.6.6.');
  const roll16 = s.hits('6666777777888888');
  const roll32 = s.hits('9999999999999999................', { res: 8 }); // the second half of the bar is the breath before the drop

  // ── the driver speaks: the voice sings a line, the growl plays it (an octave lower unless told otherwise) and takes the vowel of every note ──
  const vowelSteps: [number, number, 'step'][] = [];
  const say = (line: Pattern, at: number, bars: number, o: { vel?: number; growl?: number; voice?: number } = {}): void => {
    driver.play(line, at, bars, { vel: o.vel ?? 1, transpose: o.voice ?? 0 });
    talk.play(line, at, bars, { vel: o.vel ?? 1, transpose: o.growl ?? -12 });
    for (let from = 0; from < bars * 4; from += line.beats) {
      for (const e of line.events) {
        const vowel = (e.f & FLAG.VOWEL) >>> 10;
        if (vowel > 0 && from + e.t < bars * 4) vowelSteps.push([at + (from + e.t) / 4 - 0.004, GROWL_VOWEL[vowel], 'step']);
      }
    }
  };
  const copies: Record<string, Pattern> = { E: s.notes(COPY.E), 'C#m7': s.notes(COPY['C#m7']), A: s.notes(COPY.A) };
  /** "Copy", in the second half of bar `bar`. */
  const copy = (bar: number, chord: string, vel = 1): void => say(copies[chord], bar, 1, { vel });
  /** The beep that ends a transmission (beat 2 of the bar), and the click of the key let go. */
  const over = (bar: number, vel = 0.8): void => {
    beep.note(bar + 4 / 16, 'E6', 0.4, vel);
    hiss.note(bar + 6 / 16, 'E5', 0.12, vel * 0.8);
  };
  /** The key pressed: a breath of static before a call. */
  const keyed = (bar: number, vel = 0.7): void => {
    hiss.note(bar, 'E5', 0.4, vel);
  };
  /** The four answers of one pass of the hook: a beep after each landing, "copy" on E, C#m7, E and A. */
  const answers = (at: number, o: { vel?: number; copies?: boolean; beeps?: boolean } = {}): void => {
    ['E', 'C#m7', 'E', 'A'].forEach((chord, i) => {
      if (o.beeps ?? true) over(at + 1 + 2 * i);
      if (o.copies ?? true) copy(at + 1 + 2 * i, chord, o.vel ?? 1);
    });
  };

  // ── a build: the chords struck faster and faster, a roll, a riser; everything stops half a bar early ──
  const build = (at: number, prog: Bar[]): void => {
    chords.play(s.notes(lay(prog, 'x---x---x---x---', chordOf)), at, 4, { vel: 0.7 });
    chords.play(s.notes(lay(prog.slice(4), 'x-x-x-x-x-x-x-x-', chordOf)), at + 4, 2, { vel: 0.72 });
    chords.play(s.notes(lay(prog.slice(6), 'xxxxxxxxxxxxxxxx', chordOf)), at + 6, 1.5, { vel: 0.66 });
    chords.auto('mix.hp', [[at, 160], [at + 7.5, 900, 'exp'], [at + 8, 150, 'step']]);
    kick.play(four, at, 6, { vel: 0.6 });
    kick.play(eights, at + 6, 1, { vel: 0.5 });
    kick.auto('mix.hp', [[at, 20], [at, 200, 'step'], [at + 8, 20, 'step']]);
    clap.play(twoFour, at, 6, { vel: 0.5 });
    hat.play(hats8, at, 6, { vel: 0.55 });
    roll.play(roll8, at + 4, 2, { vel: 0.65 });
    roll.play(roll16, at + 6, 1, { vel: 0.58 });
    roll.play(roll32, at + 7, 1, { vel: 0.6 });
    roll.auto('tune', [[at + 4, 200], [at + 7.5, 400, 'exp'], [at + 8, 200, 'step']]);
    riser.hit(at, '', 1, 0, 30);
    wash.hit(at + 4, '', 1, 0, 14);
    swell.note(at + 6.5, 'A3', 4, 1);
    music.auto('mix.lp', [[at, 2400], [at + 7.5, 20000, 'exp']]);
  };

  // ── the drums, the sub and the chords of a drop (16 bars), and what its second half adds ──
  const groove = (at: number, o: { heldChords?: boolean } = {}): void => {
    boom.hit(at, '', 1);
    crash.hit(at, '', 1);
    crash.hit(at + 8, '', 0.8);
    kick.play(s.hits(KICK_DROP), at, 16);
    snare.play(back, at, 16);
    clap.play(back, at, 16);
    hat.play(hats8, at, 8, { vel: 0.75 });
    hat.play(hats16, at + 8, 8, { vel: 0.8 });
    ohat.play(openOff, at + 8, 8, { vel: 0.5 });
    roll.play(fillEnd, at + 7, 1, { vel: 0.75 });
    roll.play(fillEnd, at + 15, 1, { vel: 0.8 });
    sub.play(subP1, at, 16);
    if (o.heldChords ?? true) chords.play(chordsP1, at, 8);
    chords.play(chordsP1, at + 8, 8);
    arp.play(arpP1, at + 8, 8, { vel: 0.7 });
  };
  /** The bass growl under one pass of the hook: it leaves the second half of every other bar to the driver. */
  const RIFF = [
    'x-----....o-x-..', 'x---............', 'x-----....o-x-..', 'x---............',
    'x-----....x--o--', 'x---............', 'x--x--....o-x-o-', 'x---............',
  ];
  const riff = (at: number, first = false): void => {
    if (first) {
      growl.play(s.notes(lay(P1, ['x-----..........', '................'], riffNote)), at, 8); // only the downbeat of every pair
      return;
    }
    growl.play(s.notes(lay(P1, RIFF, riffNote)), at, 8);
    growl.auto('lfoRate', [[at, 2], [at + 6.5, 4, 'step'], [at + 7, 2, 'step']]);
  };

  // ── intro: the hook over the radio, a choir on "oo", a beep after every call; nobody answers until the last bar ──
  ooh.play(chordsP1, S.intro, undefined, { vel: 0.8 });
  pad.play(chordsP1, S.intro, undefined, { vel: 0.7 });
  radio.play(hook, S.intro, undefined, { transpose: -12 });
  for (const b of [0, 2, 4, 6]) keyed(b);
  for (const b of [1, 3, 5, 7]) over(b);
  copy(7, 'A', 0.8);
  hat.play(s.hits('x...x...x...x...'), 0, 4, { vel: 0.4 });
  hat.play(hats8, 4, 4, { vel: 0.45 });
  kick.play(s.hits('X...............'), 0, 4, { vel: 0.55 });
  kick.play(s.hits(KICK_LIGHT), 4, 4, { vel: 0.6 });
  clap.play(back, 4, 4, { vel: 0.45 });
  sub.play(subP1, 0, 8);
  swell.note(S.build.bar - 1, 'A3', 4, 0.7);

  // ── build: the band of the radio opens; two calls are answered, then the sentence stutters and climbs; "ra-di-o" alone ──
  build(S.build.bar, PB);
  const b1 = S.build.bar;
  ooh.play(s.notes(lay(PB, HELD, chordOf)), b1, 7.5, { vel: 0.55 });
  radio.play(hook, b1, 4, { transpose: -12 });
  radio.play(s.notes(BUILD_CALLS), b1 + 4, 2, { transpose: -12 });
  radio.play(s.notes(STUTTER_RISE), b1 + 6, 1, { transpose: -12, vel: 0.8 });
  chop.play(s.notes(BUILD_CALLS), b1 + 4, 2, { vel: 0.4 });
  chop.play(s.notes(STUTTER_RISE), b1 + 6, 1, { vel: 0.5 });
  chop.play(s.notes(LAST_BREATH), b1 + 7, 1);
  chopLow.play(s.notes(LAST_BREATH), b1 + 7, 1, { transpose: -12 });
  for (const b of [0, 2, 4]) keyed(b1 + b);
  over(b1 + 1);
  over(b1 + 3);
  copy(b1 + 1, 'E', 0.7);
  copy(b1 + 3, 'C#m7', 0.8);
  // the radio becomes the song: the band opens, the crusher lets go
  radio.auto('mix.hp', [[b1, 700], [b1 + 7, 140, 'exp'], [S.drop.bar, 700, 'step']]);
  radio.auto('mix.lp', [[b1, 2600], [b1 + 7, 14000, 'exp'], [S.drop.bar, 2600, 'step']]);
  radio.auto('fx.crusher.mix', [[b1, 0.6], [b1 + 6, 0], [S.drop.bar, 0.6, 'step']]);
  radio.auto('mix.eqMid', [[b1, 8], [b1 + 6, 2], [S.drop.bar, 8, 'step']]);
  radio.auto('mix.gain', [[b1, -7], [b1 + 4, -11], [b1 + 7, -16], [S.drop.bar, -7, 'step']]); // an open band is louder: the fader makes up for it

  // ── drop: the sentence in full, wide and clear; the driver answers. The second time the bass growl joins and the calls stutter ──
  groove(S.drop.bar);
  chop.play(hookDrop, S.drop.bar, 8);
  chop.play(hook2, S.drop.bar + 8, 8);
  chopLow.play(hookDrop, S.drop.bar, 8, { transpose: -12, vel: 0.9 });
  chopLow.play(hook2, S.drop.bar + 8, 8, { transpose: -12, vel: 0.9 });
  answers(S.drop.bar);
  answers(S.drop.bar + 8);
  riff(S.drop.bar, true);
  riff(S.drop.bar + 8);

  // ── verse: the driver talks ("copy ... copy-py") and the engineer stutters back; chopped chords sing the vowels on the off-beats ──
  const vs = S.verse.bar;
  down.hit(vs, '', 0.8, 0, 8);
  kick.play(s.hits(KICK_VERSE), vs, 8, { vel: 0.8 });
  clap.play(back, vs, 8, { vel: 0.7 });
  hat.play(hats8, vs, 8, { vel: 0.6 });
  shaker.play(shake16, vs, 8, { vel: 0.5 });
  sub.play(s.notes(lay(PV, HELD, rootOf)), vs, 8);
  pad.play(s.notes(lay(PV, HELD, chordOf)), vs, 8, { vel: 0.7 });
  chopPad.play(s.notes(PV.map(([[c]]) => `. . ${VP[c]}{ah}:2 . . ${VP[c]}{ee}:2 . . ${VP[c]}{oh}:2 . . ${VP[c]}{eh}:2`).join(' | ')), vs, 8, { vel: 0.8 });
  for (const [b, c] of [[0, 'Bm7'], [2, 'D'], [4, 'Bm7'], [6, 'D']] as const) say(s.notes(VERSE_TALK[c]), vs + b, 1, { vel: 0.9 });
  chop.play(s.notes(STUTTERS), vs, 8, { vel: 0.9 });
  chopLow.play(s.notes(STUTTERS), vs, 8, { transpose: -12, vel: 0.8 });
  for (const b of [1, 3, 5]) beep.note(vs + b + 12 / 16, 'E6', 0.4, 0.7);
  swell.note(S.break.bar - 1, 'A3', 4, 0.7);

  // ── break: radio silence. The sopranos sing the sentence four times slower over a choir on "oo"; a telemetry blip keeps the time.
  // Then the beat comes back, light, and the radio calls again under the slow sentence, once a bar ──
  const br = S.break.bar;
  down.hit(br, '', 0.8, 0, 8);
  keyed(br, 0.6);
  ooh.play(s.notes(lay(PBR, HELD, chordOf)), br, 8, { vel: 0.75 });
  ooh.play(s.notes(lay(PBR2, HELD, chordOf)), br + 8, 8, { vel: 0.75 });
  pad.play(s.notes(lay(PBR, HELD, chordOf)), br, 8, { vel: 0.75 });
  pad.play(s.notes(lay(PBR2, HELD, chordOf)), br + 8, 8, { vel: 0.75 });
  sub.play(s.notes(lay(PBR, HELD, rootOf)), br, 8);
  sub.play(s.notes(lay(PBR2, HELD, rootOf)), br + 8, 8);
  sopranos.play(s.notes(SLOW), br, 8, { vel: 0.85 });
  sopranos.play(s.notes(SLOW_2), br + 8, 8, { vel: 0.9 });
  beep.play(s.notes('. . . . . . E6:1.5@0.5 . . . . . . . E6:1.5@0.35 .', { free: true }), br, 16);
  hat.play(hats8, br, 8, { vel: 0.35 });
  kick.play(s.hits('X...............'), br, 8, { vel: 0.55 });
  shaker.play(shake16, br + 4, 12, { vel: 0.4 });
  kick.play(s.hits(KICK_LIGHT), br + 8, 8, { vel: 0.6 });
  clap.play(back, br + 8, 8, { vel: 0.5 });
  hat.play(hats8, br + 8, 8, { vel: 0.5 });
  radio.play(s.notes(PBR2.map(([[c]]) => callOn(c, '. .')).join(' | ')), br + 8, 8, { transpose: -12, vel: 0.7 });
  for (const b of [8, 10, 12, 14]) keyed(br + b, 0.5);
  copy(br + 11, 'E', 0.75);
  copy(br + 15, 'E', 0.85);
  swell.note(S.build2.bar - 1, 'A3', 4, 0.8);

  // ── build 2: the driver calls, a step higher every bar, and the engineer says "copy"; then the stutter, the breath, and the driver's
  // "ra-di-o" alone ──
  const b2 = S.build2.bar;
  build(b2, PB2);
  choir.play(s.notes(lay(PB2, HELD, chordOf)), b2, 7.5, { vel: 0.8 });
  choir.auto('vowel', [[b2, 0.4], [b2 + 7.5, 2], [S.drop2.bar, 2, 'step']]);
  say(s.notes(DRIVER_CALLS), b2, 6, { growl: 0, vel: 0.7 });
  chop.play(s.notes(ENGINEER_ANSWERS), b2, 6, { vel: 0.85 });
  chop.play(s.notes(STUTTER_RISE), b2 + 6, 1, { vel: 0.6 });
  chop.play(s.notes('B5{eh}!:6 . . . . . . . . . .'), b2 + 7, 1);
  say(s.notes(`${REST(10)} F#3{ah}:2 E3{ee}:2 F#3{oh}:2`), b2 + 7, 1, { growl: 0 });

  // ── drop 2: the roles change. The driver says the sentence (the growl and his voice, two octaves under the hook) and the engineer
  // answers "copy"; the chords only strike the downbeats. Then the hook is back where it belongs, in thirds, over a choir ──
  const d2 = S.drop2.bar;
  groove(d2, { heldChords: false });
  chords.play(s.notes(lay(P1, 'X-----..........', chordOf)), d2, 8);
  say(hookDrop, d2, 8, { voice: -24, growl: -24 });
  chop.play(s.notes(CHOP_COPY), d2, 8);
  chopLow.play(s.notes(CHOP_COPY), d2, 8, { transpose: -12, vel: 0.8 });
  growl.play(s.notes(lay(P1, ['................', '....x-x-........'], riffNote)), d2, 8);
  hat.play(hatRoll, d2, 8, { vel: 0.6 });
  chop.play(hook2, d2 + 8, 8);
  chopLow.play(hook2, d2 + 8, 8, { transpose: -12, vel: 0.9 });
  harm.play(harmony, d2 + 8, 8);
  choir.play(chordsP1, d2 + 8, 8, { vel: 0.8 });
  answers(d2 + 8);
  riff(d2 + 8);

  // ── switch: future bass over the break's chords. The chopped chords say the sentence once a bar, the chop sings its top voice, the
  // sopranos sing it slowly over them; the growl only dives on the downbeats. The last half bar is the breath: "ra-di-o" ──
  const sw = S.switch.bar;
  crash.hit(sw, '', 0.8);
  kick.play(s.hits('X.....x...x.....'), sw, 7, { vel: 0.85 });
  snare.play(back, sw, 7, { vel: 0.9 });
  clap.play(back, sw, 7, { vel: 0.8 });
  hat.play(hatsTrap, sw, 7, { vel: 0.7 });
  sub.play(s.notes(lay(PBR2, HELD, rootOf)), sw, 7.5);
  growl.play(s.notes(lay(PBR2, 'X---............', riffNote)), sw, 7, { vel: 0.85 });
  chopPad.play(s.notes(PBR2.map(([[c]]) => sentenceChords(c)).join(' | ')), sw, 7.5);
  chords.play(s.notes(lay(PBR2, 'x-x-x-x-x---....', chordOf)), sw, 7.5, { vel: 0.6 });
  chop.play(s.notes(PBR2.map(([[c]], i) => callOn(c, i === 0 ? 'A5{eh}!:2' : '. .')).join(' | ')), sw, 7);
  chop.play(s.notes(`. . F#5{ah}:2 E5{ee}:2 F#5{oh}:2 G#5{eh}!:2 ${AGAIN}`), sw + 7, 1);
  chopLow.play(s.notes(`${REST(10)} ${AGAIN}`), sw + 7, 1, { transpose: -12 });
  sopranos.play(s.notes(SLOW_2), sw, 7.5, { vel: 0.85 });
  roll.play(roll16, S.switch.end - 1, 0.5, { vel: 0.7 });
  swell.note(S.switch.end - 1.5, 'A3', 4, 1);
  riser.hit(S.switch.end - 2, '', 0.9, 0, 6);

  // ── finale: everything. The hook in thirds, the driver's answers, the choir under the chords, and over it all the sopranos with the
  // sentence in whole notes ──
  const fi = S.finale.bar;
  groove(fi);
  chop.play(hookDrop, fi, 8);
  chop.play(hookLast, fi + 8, 8);
  chopLow.play(hookDrop, fi, 8, { transpose: -12, vel: 0.9 });
  chopLow.play(hookLast, fi + 8, 8, { transpose: -12, vel: 0.9 });
  harm.play(harmony, fi, 16);
  choir.play(chordsP1, fi, 16, { vel: 0.85 });
  sopranos.play(s.notes(DESCANT), fi, 16, { vel: 0.8 });
  answers(fi);
  answers(fi + 8);
  riff(fi);
  riff(fi + 8);
  ride.play(eights, fi + 8, 8, { vel: 0.6 });

  // ── outro: back on the radio. Two calls, two answers, the beat thinning; then the band once more for bVI bVII I, the last "check" on
  // the third of the tonic, the last "copy", the beep ──
  const ou = S.outro.bar;
  down.hit(ou, '', 0.8, 0, 8);
  ooh.play(s.notes(lay(PO, HELD, chordOf)), ou, 5, { vel: 0.85 });
  pad.play(s.notes(lay(PO, HELD, chordOf)), ou, 5, { vel: 0.75 });
  sub.play(s.notes(lay(PO, HELD, rootOf)), ou, 7.75);
  radio.play(hook, ou, 4, { transpose: -12 });
  radio.play(s.notes(callOn('D', '. .')), ou + 4, 1, { transpose: -12 });
  for (const b of [0, 2, 4]) keyed(ou + b);
  over(ou + 1);
  over(ou + 3);
  copy(ou + 1, 'E', 0.8);
  copy(ou + 3, 'C#m7', 0.8);
  kick.play(s.hits(KICK_LIGHT), ou, 4, { vel: 0.6 });
  clap.play(back, ou, 4, { vel: 0.5 });
  hat.play(hats8, ou, 5, { vel: 0.45 });
  // the cadence
  kick.play(s.hits('X.......X.......'), ou + 5, 1, { vel: 0.9 });
  crash.hit(ou + 5, '', 0.7);
  chords.play(s.notes(lay(PO.slice(5), HELD, chordOf)), ou + 5, 2.75, { vel: 0.85 });
  choir.play(s.notes(lay(PO.slice(5), HELD, chordOf)), ou + 5, 2.75, { vel: 0.85 });
  chop.play(s.notes(LAST_CALL), ou + 5, 2);
  chopLow.play(s.notes(LAST_CALL), ou + 5, 2, { transpose: -12, vel: 0.9 });
  radio.play(s.notes(LAST_CALL), ou + 5, 2, { transpose: -12, vel: 0.8 });
  kick.hit(ou + 6, '', 1);
  boom.hit(ou + 6, '', 0.9);
  crash.hit(ou + 6, '', 0.9);
  copy(ou + 6, 'A', 1);
  over(ou + 7, 0.9);
  choir.auto('vowel', [[ou + 6, 2], [ou + 7.75, 0.3]]); // the last chord closes its mouth

  // ── the mix over time ──
  // the sub sits lower outside the drops
  sub.auto('mix.gain', [[0, -11], [S.drop.bar, -8, 'step'], [S.verse.bar, -11, 'step'], [S.break.bar, -11, 'step'], [S.drop2.bar, -8, 'step'], [S.switch.bar, -10, 'step'], [S.finale.bar, -8, 'step'], [S.outro.bar, -12, 'step'], [ou + 5, -9, 'step']]);
  // the choir on "oo" carries the intro and the outro; in the break it stands behind the sopranos
  ooh.auto('mix.gain', [[0, -5], [S.break.bar, -7.5, 'step'], [S.outro.bar, -5, 'step']]);
  // the pump: off outside the drops, deepest in the switch
  chords.auto('fx.pump.depth', [[0, 0], [S.drop.bar, 0.75, 'step'], [S.verse.bar, 0, 'step'], [S.drop2.bar, 0.75, 'step'], [S.switch.bar, 0.5, 'step'], [S.finale.bar, 0.75, 'step'], [S.outro.bar, 0, 'step']]);
  // the driver is far away in the intro and comes closer over the build; far again in the break and the outro
  talk.auto('mix.lp', [[0, 1100], [S.build.bar, 1100], [S.drop.bar, 20000, 'exp'], [S.break.bar, 1400, 'step'], [S.build2.bar, 1400], [S.drop2.bar, 20000, 'exp'], [S.outro.bar, 1600, 'step'], [ou + 5, 20000, 'step']]);
  talk.auto('mix.gain', [[0, -8], [S.build.bar, -8], [S.drop.bar, -3], [S.verse.bar, -5, 'step'], [S.break.bar, -8, 'step'], [S.build2.bar, -8], [S.drop2.bar, -3], [S.outro.bar, -7, 'step'], [ou + 5, -3, 'step']]);
  // the switch's downbeat growls dive in from an octave above
  growl.auto('pEnv', [[S.switch.bar, 3], [S.switch.bar, 12, 'step'], [S.finale.bar, 3, 'step']]);
  growl.auto('pEnvTime', [[S.switch.bar, 0.05], [S.switch.bar, 0.22, 'step'], [S.finale.bar, 0.05, 'step']]);
  // the music bus: half closed at the start (the builds open it themselves), closed a little for the break's first half
  music.auto('mix.lp', [[0, 3000], [S.intro.end, 6000, 'exp']]);
  music.auto('mix.lp', [[S.break.bar, 5000, 'step'], [S.break.bar + 8, 5000], [S.build2.bar, 9000, 'exp']]);
  // the growl's vowels: one step before every syllable
  vowelSteps.sort((a, b) => a[0] - b[0]);
  talk.auto('vowel', vowelSteps);

  s.setReverb({ time: 2.8, preDelay: 0.03, return: -9, lowCut: 220, highCut: 8500 });
  s.setDelay({ time: '1/8.', feedback: 0.33, return: -11 });
  s.setSidechain({ release: 0.24, curve: 1.4 });
  s.setMaster({ trim: 3.4 }); // found with the probe's AUTOTRIM=1
});
