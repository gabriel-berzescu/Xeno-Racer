// Sârba Turbo: a sârba played by a punk band, for Xeno-Racer Vol. 2, side A. 200 BPM with every beat in three; C, the minor with a
// raised fourth (C D Eb F# G A Bb), the refren in C major with the same raised fourth, and the last round a tone higher, in D.
// A Romanian brass band at the side of a rally stage in the Carpathians, the kind that plays weddings faster than anybody thought
// brass could be played. The sârba is the fast round dance in two with a triplet lilt; the game is made in Romania, and this is the
// album's song from home. The tunes are written for it and quote no existing one. At the centre are the brass (a tuba for the oom,
// one trumpet and then three for the tune, a trombone for the answers) and the cimbalom, the țambal of every such band, with the gang
// shouting between the phrases; round them the punk band, which joins in and takes over: kit, two guitars, a lead guitar, a bass.
//
// The idea: the tempo cannot change, so the dance gets faster the way a band makes it feel faster. The hook comes round five times,
// in three gears.
//   First gear (dance1): long notes and the lilt, on one trumpet, over the tuba and the cimbalom alone.
//   Second gear (dance1b, dance2): the lilt runs through every beat and the long notes get mordents; the drummer and the bass player
//     join, then three trumpets have the tune and the guitars gallop under them.
//   Third gear (turbo, trade): every triplet is filled, ten notes a second, by the trumpets and the cimbalom together, a tone higher,
//     over the gallop (the kick on the beat and the snare on the lilt: the sârba's own oom-pah on a punk kit) and guitars whose low
//     string is tuned down to the new key note.
// And the gang's shouts come closer together: every four bars, every two, every bar, twice a bar.
// Between the second and the third round the turbo spools up: the cimbalom has its solo, then four bars on the dominant of the new
// key with a whistle rising under them, a silent beat, the blow-off valve, "hey!", and the third round.
//
// The hook (A, eight bars; a bar of this song is two bars of a sârba, so its phrases of four bars are two bars here). It starts on
// the fifth, turns on it, and falls through the step and a half that gives the mode its colour, F# to Eb:
//   G - - A - G F# - Eb D - - | Eb - F# G - - -       it asks, and holds the fifth
//   F# - - G - F# Eb - D C - - | B - C D - - -        the same a step lower, and stops on the dominant
//   the first two bars again, but they climb on to Bb5, the top note of the tune, kept for that bar
//   A - G F# - Eb D - C B - D | C - - G - - C!        down the whole mode, and the tag
// The tag (ta, ta, tam: C, G, C on three beats, and the gang's "hey!" on the fourth) ends every strain of the song.
// The answer (B) is two stamps and a run, on D (the major chord on the second step, the mode's other colour) and then on C; nobody
// plays a chord in it: band and brass have the riff in unison. The refren (C) is the same tonic in the major, a fanfare in broad
// notes, in thirds the second time.
//
// Harmony: A       Cm | Cm | Cm | G  | Cm | Cm | Cm G | Cm      a drone on the key note, and the dominant only at the cadences
//          B       D  | D  | Cm | Cm | D  | D  | Cm G | Cm      in unison
//          C       C  | C  | G  | G  | C  | Am | G    | C       the refren
//          solo    Cm | Cm | Cm | Cm | D  | D  | G    | G ,  then A for four bars: the dominant of D
//          the turbo round is all of it a tone up: Dm and A; E and Dm; D, A and Bm
// The chords on G (and on A, a tone up) are open fifths in every part: their third, B natural, is left to the tune, which has it
// only there. The guitars play power chords throughout, so the difference between the minor dance and the major refren is made by
// the tune, the cimbalom and the trombone.
// Form (123 bars, 2:28 and the ring-out): intro 8 (six free, two of count), dance1 8, dance1b 8, answer1 8 | dance2 8, answer2 8,
// refren2 16 | tambal 8 (the cimbalom's solo), spool 4 | turbo 8, trade 8 (the lead guitar and the trombone call with the tune, the
// trumpets answer), answer3 8, refren3 16 | coda 6, end 1.
//
// The grid: twelve triplet eighths a bar. The tunes are written on it and turned into sixteenth triplets by `fine`, so that an
// ornament (half a step) can be written in the place where it is played.
// CLASH=1 and CLASH=2 are clean. CLASH=3 adds two things, both meant. The upper note of a mordent: in the fourth bar of the hook's
// second gear (bars 19 and 35) the mordent on D touches Eb, a sixteenth triplet long, over the D of the open fifth on G. And the
// flat ninth of a chord: in the cimbalom's solo (bars 68 and 69) Eb and Bb pass over the D and the A of the bass, two octaves down.
//
// The new instruments in the mix: the trumpet section has a high-pass at 200 Hz (the thump under its short notes) and, as the lead
// with running notes, a fader near 0; the cimbalom's fader moves with its role (the accompaniment, the solo, the tune in the turbo).
//
// Probe: ALBUM=1 ONLY=sarba-turbo AUTOTRIM=1 SPEC=1 CLASH=1 npx vitest run tests/probes/album-render.test.ts
import { defineTrack, FLAG } from '../song';
import type { Pattern } from '../song';

// ── vocabulary ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
// The dance is written on a grid of triplet eighths: twelve steps a bar, three to a beat. A bar of this song is two bars of a sârba.
const rep = (tok: string, n: number): string => Array(n).fill(tok).join(' ');
const REST = rep('.', 12);
/**
 * A bar of tune, written in triplet eighths (twelve tokens) and returned in sixteenth triplets (24 steps), so that an ornament fits:
 * `a+b` splits one triplet eighth in two (`G5+A5 G5` is a mordent, `-+F#5` a grace note before the next beat).
 */
function fine(bar: string): string {
  const toks = bar.trim().split(/\s+/);
  if (toks.length !== 12) throw new Error(`sarba-turbo: the bar "${bar}" has ${toks.length} steps, not 12`);
  return toks.map((t) => (t.includes('+') ? t.split('+').join(' ') : t === '.' || t === '-' ? `${t} ${t}` : `${t} -`)).join(' ');
}

// ── the tunes, in C (the turbo round plays them a tone higher) ──────────────────────────────────────────────────────────────
// The mode: C D Eb F# G A Bb, the minor with a raised fourth; B natural only under the cadences, over G.
// A, the hook, in first gear: long notes and the lilt (long, short). Chords: Cm Cm Cm G | Cm Cm Cm-G Cm.
const TAG = 'C5 - - G4 - - C5! - . . . .'; // ta, ta, tam: every strain ends with it, and the gang answers on the fourth beat
const A1 = [
  'G5 - - A5 - G5 F#5 - Eb5~ D5~ - -',
  'Eb5 - F#5 G5+A5~ G5~ - - - - . . .',
  'F#5 - - G5 - F#5 Eb5 - D5~ C5~ - -',
  'B4 - C5 D5 - - - - - . . .',
  'G5 - - A5 - G5 F#5 - Eb5~ D5~ - -',
  'Eb5 - F#5 G5 - A5 Bb5 - - - - .',
  'A5 - G5 F#5 - Eb5 D5 - C5 B4 - D5',
  TAG,
];
// second gear: the lilt runs through every beat, mordents on the long notes
const A2 = [
  'G5 - G5 A5 - G5 F#5 - Eb5 D5 - C5',
  'Eb5 - F#5 G5+A5 G5 F#5 G5 - - - . .',
  'F#5 - F#5 G5 - F#5 Eb5 - D5 C5 - D5',
  'B4 - C5 D5+Eb5 D5 B4 D5 - - - . .',
  'G5 - G5 A5 - G5 F#5 - Eb5 D5 - C5',
  'Eb5 - F#5 G5 - A5 Bb5+C6 Bb5 A5 Bb5 - .',
  'A5 - G5 F#5 - Eb5 D5 - C5 B4 - D5',
  TAG,
];
// the same for one trumpet, with its slurs and a grace note
const A2_SOLO = [
  'G5 - G5 A5 - G5~ F#5 - Eb5~ D5 - C5',
  'Eb5 - F#5 G5+A5~ G5~ F#5~ G5~ - - - . .',
  'F#5 - F#5 G5 - F#5~ Eb5 - D5~ C5 - D5',
  'B4 - C5 D5+Eb5~ D5~ B4 D5 - - - . .',
  'G5 - G5 A5 - G5~ F#5 - Eb5~ D5 - C5',
  'Eb5 - F#5 G5 - A5 Bb5+C6~ Bb5~ A5~ Bb5~ - .',
  'A5 - G5~ F#5 - Eb5~ D5 - C5 B4 - D5',
  TAG,
];
// third gear: every triplet filled, the notes of the first gear still on the beats
const A3 = [
  'G5 A5 G5 A5 Bb5 G5 F#5 G5 Eb5 D5 Eb5 F#5',
  'Eb5 F#5 G5 A5 G5 F#5 G5 - - - . .',
  'F#5 G5 F#5 G5 A5 F#5 Eb5 F#5 D5 C5 D5 C5',
  'B4 C5 D5 G5 D5 B4 D5 - - - . .',
  'G5 A5 G5 A5 Bb5 G5 F#5 G5 Eb5 D5 Eb5 F#5',
  'Eb5 F#5 G5 A5 G5 A5 Bb5 A5 Bb5 - - .',
  'A5 Bb5 G5 F#5 G5 Eb5 D5 C5 D5 B4 C5 D5',
  TAG,
];
// the notes on the beats alone, an octave down: what the trombone and the lead guitar play under the third gear
const A_BEATS = [
  'G4 . . A4 . . F#4 . . D4 . .',
  'Eb4 . . G4 . . G4 - - - . .',
  'F#4 . . G4 . . Eb4 . . C4 . .',
  'B3 . . G4 . . D4 - - - . .',
  'G4 . . A4 . . F#4 . . D4 . .',
  'Eb4 . . A4 . . Bb4 - - - - .',
  'A4 . . F#4 . . D4 . . B3 . .',
  'C4 - - G3 - - C4! - . . . .',
];
// B, the answer: two stamps and a run, on D (the major chord on the second step) and on C. Everybody plays it in unison.
const B2 = [
  'D5! . . D5! . . D5 - Eb5 F#5 - G5',
  'A5 - - F#5 - Eb5 D5 - - . . .',
  'C5! . . C5! . . C5 - D5 Eb5 - F#5',
  'G5 - - Eb5 - D5 C5 - - . . .',
  'D5! . . D5! . . D5 - Eb5 F#5 - G5',
  'A5 - Bb5 A5 - G5 F#5 - Eb5 D5 - C5',
  'Eb5 - D5 C5 - Eb5 D5 - C5 B4 - D5',
  TAG,
];
// in third gear it is the same riff, triple-tongued
const B3 = [
  'D5! . . D5! . . D5 D5 Eb5 F#5 F#5 G5',
  'A5 A5 A5 F#5 F#5 Eb5 D5 - - . . .',
  'C5! . . C5! . . C5 C5 D5 Eb5 Eb5 F#5',
  'G5 G5 G5 Eb5 Eb5 D5 C5 - - . . .',
  'D5! . . D5! . . D5 D5 Eb5 F#5 F#5 G5',
  'A5 A5 Bb5 A5 A5 G5 F#5 F#5 Eb5 D5 D5 C5',
  'Eb5 Eb5 D5 C5 C5 Eb5 D5 D5 C5 B4 B4 D5',
  TAG,
];
// C, the refren: the same tonic in the major, and the fourth is still raised (C D E F# G A B). Chords: C C G G | C Am G C.
const C2 = [
  'G5 - - E5 - G5 A5 - - G5 - E5',
  'F#5 - G5 A5 - F#5 G5 - - - . .',
  'D5 - - B4 - D5 E5 - - D5 - B4',
  'C5 - D5 E5 - C5 D5 - - - . .',
  'G5 - - E5 - G5 A5 - - G5 - E5',
  'A5 - G5 A5 - B5 A5 - - - . .',
  'G5 - F#5 E5 - D5 C5 - B4 A4 - B4',
  TAG,
];
// the second trumpets' thirds under it
const C2_THIRDS = [
  'E5 - - C5 - E5 F#5 - - E5 - C5',
  'D5 - E5 F#5 - D5 E5 - - - . .',
  'B4 - - G4 - B4 C5 - - B4 - G4',
  'A4 - B4 C5 - A4 B4 - - - . .',
  'E5 - - C5 - E5 F#5 - - E5 - C5',
  'F#5 - E5 F#5 - G5 F#5 - - - . .',
  'E5 - D5 C5 - B4 C5 - B4 A4 - B4',
  'E5 - - D5 - - E5! - . . . .',
];
// the cimbalom's solo: triplets all the way. Chords: Cm Cm Cm Cm | D D G G
const SOLO = [
  'C5 D5 Eb5 F#5 G5 A5 Bb5 A5 G5 F#5 Eb5 D5',
  'C5 G4 C5 Eb5 C5 Eb5 G5 Eb5 G5 C6+C6 C6+C6 C6+C6',
  'Bb5 A5 G5 A5 G5 F#5 G5 F#5 Eb5 F#5 Eb5 D5',
  'Eb5 D5 C5 D5 C5 Bb4 C5 G4 C5 Eb5 G5 C6',
  'D5 F#5 A5 C6 A5 F#5 Eb5 F#5 A5 C6 A5 F#5',
  'Eb5 D5 C5 Bb4 G4 A4 Bb4 G4 A4 C5 Eb5 F#5',
  'G5 D5 B4 G4 B4 D5 G5 B5 G5 D5 B4 D5',
  'G5 F#5 G5 A5 G5 A5 B5 A5 B5 C6 B5 C6',
];

// ── the accompaniment ────────────────────────────────────────────────────────────────────────────────────────────────────────
// The cimbalom's running accompaniment (the țiitură): a low string on the beat, a soft dyad, the chord on the lilt. The chords on G
// are open fifths: their third is left to the tune.
const TI: Record<string, { lo: [string, string]; dy: string; ch: string }> = {
  Cm: { lo: ['C3', 'G3'], dy: '[Eb4,G4]', ch: '[Eb4,G4,C5]' },
  C: { lo: ['C3', 'G3'], dy: '[E4,G4]', ch: '[E4,G4,C5]' },
  G: { lo: ['G2', 'D3'], dy: '[D4,G4]', ch: '[G3,D4,G4]' },
  Am: { lo: ['A2', 'E3'], dy: '[E4,A4]', ch: '[E4,A4,C5]' },
};
const tiBeat = (c: string, k: number): string => `${TI[c].lo[k % 2]} ${TI[c].dy}? ${TI[c].ch}`;
/** A bar of the țiitură on one chord, or on two (half a bar each); `fill` replaces beats 3 and 4 with six notes of a run. */
const ti = (a: string, b = a, fill = ''): string => (fill ? `${tiBeat(a, 0)} ${tiBeat(a, 1)} ${fill}` : `${tiBeat(a, 0)} ${tiBeat(a, 1)} ${tiBeat(b, 0)} ${tiBeat(b, 1)}`);
const TAG_CIMB_MINOR = '[C4,Eb4,G4,C5]! - - [G3,D4,G4]! - - [C4,Eb4,G4,C5]! - . . . .';
const TAG_CIMB_MAJOR = '[C4,E4,G4,C5]! - - [G3,D4,G4]! - - [C4,E4,G4,C5]! - . . . .';
// the cimbalom in the turbo refren: the chord broken into triplets (no third on G)
const ARP: Record<string, string> = {
  C: 'C4 E4 G4 E4 G4 C5 G4 C5 E5 C5 G4 E4',
  G: 'G3 D4 G4 D4 G4 D5 G4 D5 G5 D5 G4 D4',
  Am: 'A3 E4 A4 E4 A4 C5 A4 C5 E5 C5 A4 E4',
};

// the tuba: the oom, root and fifth, a beat each
const oom = (a: string, b: string): string => `${a} - . ${b} - . ${a} - . ${b} - .`;
const TAG_LOW = 'C2! - - G1! - - C2! - . . . .';
const TUBA_A = [oom('C2', 'G1'), oom('C2', 'G1'), oom('C2', 'G1'), 'G1 - . D2 - . G1 - . B1 - .', oom('C2', 'G1'), oom('C2', 'G1'), 'C2 - . G1 - . G1 - . D2 - .', TAG_LOW];
const TUBA_B = [
  'D2! - . D2! - . D2 - . A1 - .', 'D2 - . A1 - . D2 - . . . .', 'C2! - . C2! - . C2 - . G1 - .', 'C2 - . G1 - . C2 - . . . .',
  'D2! - . D2! - . D2 - . A1 - .', oom('D2', 'A1'), 'C2 - . G1 - . G1 - . B1 - .', TAG_LOW,
];
const TUBA_C = [oom('C2', 'G1'), oom('C2', 'G1'), oom('G1', 'D2'), 'G1 - . D2 - . G1 - . B1 - .', oom('C2', 'G1'), oom('A1', 'E2'), 'G1 - . D2 - . G1 - . B1 - .', TAG_LOW];

// the bass guitar: root and fifth on the lilt (the dance), or the root driven (the punk band)
const lilt = (a: string, b: string): string => `${a}! . ${a} ${b} . ${b} ${a} . ${a} ${b} . ${b}`;
const pump = (a: string): string => `${a}! - ${a} ${rep(`${a} - ${a}`, 3)}`;
const BASS_A = [lilt('C2', 'G1'), lilt('C2', 'G1'), lilt('C2', 'G1'), 'G1! . G1 D2 . D2 G1 . G1 A1 . B1', lilt('C2', 'G1'), lilt('C2', 'G1'), 'C2! . C2 Eb2 . Eb2 G1! . G1 A1 . B1', TAG_LOW];
const BASS_A_TURBO = [pump('C2'), pump('C2'), pump('C2'), 'G1! - G1 G1 - G1 G1 - G1 A1 - B1', pump('C2'), pump('C2'), 'C2! - C2 Eb2 - Eb2 G1! - G1 A1 - B1', TAG_LOW];
const BASS_B = [
  'D2! . . D2! . . D2 - Eb2 F#2 - G2', 'A2 - - F#2 - Eb2 D2 - - . . .', 'C2! . . C2! . . C2 - D2 Eb2 - F#2', 'G2 - - Eb2 - D2 C2 - - . . .',
  'D2! . . D2! . . D2 - Eb2 F#2 - G2', 'A2 - Bb2 A2 - G2 F#2 - Eb2 D2 - C2', 'Eb2 - D2 C2 - Eb2 D2 - C2 B1 - D2', TAG_LOW,
];
const BASS_C = [pump('C2'), pump('C2'), pump('G1'), 'G1! - G1 G1 - G1 G1 - G1 A1 - B1', pump('C2'), pump('A1'), 'G1! - G1 G1 - G1 G1 - A1 B1 - D2', TAG_LOW];

// the guitars: power chords by their place in the key. In C they sit in the middle of the neck; for the turbo round, in D, the low
// string is tuned down a tone and the key note is the open sixth string.
type Deg = 'i' | 'V' | 'II' | 'vi';
const GC: Record<Deg, string> = { i: '[C3,G3,C4]', V: '[G2,D3,G3]', II: '[D3,A3,D4]', vi: '[A2,E3,A3]' };
const GD: Record<Deg, string> = { i: '[D2,A2,D3]', V: '[A2,E3,A3]', II: '[E2,B2,E3]', vi: '[B2,F#3,B3]' };
/** Palm-muted, on the lilt: the gallop. */
const chug = (c: string): string => `${c}!{pm} . ${c}{pm} ${rep(`${c}{pm} . ${c}{pm}`, 3)}`;
/** The gallop with the chord let out on beats 1 and 3. */
const chugOpen = (c: string): string => rep(`${c}! - ${c}{pm} ${c}{pm} . ${c}{pm}`, 2);
const chug2 = (a: string, b: string): string => `${a}!{pm} . ${a}{pm} ${a}{pm} . ${a}{pm} ${b}!{pm} . ${b}{pm} ${b}{pm} . ${b}{pm}`;
/** Open, on the lilt. */
const drive = (c: string): string => `${c}! - ${c} ${rep(`${c} - ${c}`, 3)}`;
const drive2 = (a: string, b: string): string => `${a}! - ${a} ${a} - ${a} ${b}! - ${b} ${b} - ${b}`;
const tagGtr = (t: Record<Deg, string>): string => `${t.i}! - - ${t.V}! - - ${t.i}! - . . . .`;
// the answer's riff, in C for the second round and in D, on the low strings, for the turbo round
const RIFF_C = [
  `${GC.II}! . . ${GC.II}! . . D3 - Eb3 F#3 - G3`, 'A3 - - F#3 - Eb3 D3 - - . . .', `${GC.i}! . . ${GC.i}! . . C3 - D3 Eb3 - F#3`, 'G3 - - Eb3 - D3 C3 - - . . .',
  `${GC.II}! . . ${GC.II}! . . D3 - Eb3 F#3 - G3`, 'A3 - Bb3 A3 - G3 F#3 - Eb3 D3 - C3', 'Eb3 - D3 C3 - Eb3 D3 - C3 B2 - D3', tagGtr(GC),
];
const RIFF_D = [
  `${GD.II}! . . ${GD.II}! . . E2 - F2 G#2 - A2`, 'B2 - - G#2 - F2 E2 - - . . .', `${GD.i}! . . ${GD.i}! . . D2 - E2 F2 - G#2`, 'A2 - - F2 - E2 D2 - - . . .',
  `${GD.II}! . . ${GD.II}! . . E2 - F2 G#2 - A2`, 'B2 - C3 B2 - A2 G#2 - F2 E2 - D2', 'F3 - E3 D3 - F3 E3 - D3 C#3 - E3', tagGtr(GD),
];
// the off-beat chords the guitars take over while the cimbalom plays its solo
const SKANK: Record<string, string> = { Cm: '[G3,C4,Eb4]', D: '[A3,D4,F#4]', G: '[G3,B3,D4]' };
const skank = (c: string, beats = 4): string => `${rep(`. . ${SKANK[c]}{up}`, beats)}${beats < 4 ? ` ${rep('.', 3 * (4 - beats))}` : ''}`;

export default defineTrack({ id: 'sarba-turbo', title: 'Sârba Turbo', genre: 'Punk', bpm: 200, bars: 123, tail: 3.5, album: 2, side: 'A', track: 6 }, (s) => {
  s.key('C', 'minor');
  const S = s.sections({
    intro: 8, dance1: 8, dance1b: 8, answer1: 8, dance2: 8, answer2: 8, refren2: 16, tambal: 8, spool: 4,
    turbo: 8, trade: 8, answer3: 8, refren3: 16, coda: 6, end: 1,
  });
  const UP = 2; // the turbo round: a tone up, in D

  // ── the band at the roadside ─────────────────────────────────────────────────────────────────────────────────────────────
  const tuba = s.brass('tuba', { name: 'tuba', gain: -6, reverb: 0.06 });
  const cimb = s.pluck('cimbalom', { name: 'cimb', gain: -3, pan: -0.15, hp: 90, reverb: 0.16 });
  const tpt = s.brass('trumpet', { name: 'tpt', gain: 1, pan: 0.1, reverb: 0.25, delay: 0.08 });
  const tpts = s.brass('trumpet-section', { name: 'tpts', gain: 0, pan: 0.1, hp: 200, reverb: 0.15 });
  const bone = s.brass('trombone', { name: 'bone', gain: -3, pan: -0.25, hp: 110, reverb: 0.15 });
  const shoutL = s.voice('gang-shout', { name: 'shoutL', gain: -3.5, pan: -0.55, reverb: 0.15 });
  const shoutR = s.voice({ preset: 'gang-shout', bend: 0.08 }, { name: 'shoutR', gain: -3.5, pan: 0.55, reverb: 0.15 });
  // ── and the punk band ────────────────────────────────────────────────────────────────────────────────────────────────────
  const kit = s.acousticKit('punk-kit', { gain: -7, reverb: 0.05 });
  const gtrL = s.guitar('punk-guitar-L', { name: 'gtrL', gain: -5.5, hp: 100, eqMid: -1.5, eqMidFreq: 300, eqMidQ: 0.8 });
  const gtrR = s.guitar('punk-guitar-R', { name: 'gtrR', gain: -5.5, hp: 100, eqMid: -1.5, eqMidFreq: 300, eqMidQ: 0.8 });
  const lead = s.guitar('lead-guitar', { name: 'lead', gain: -6, pan: 0.2, hp: 150, reverb: 0.1 });
  const bass = s.bassGuitar('punk-bass', { gain: -5 });
  // the turbo: a whistle that spools up, and the blow-off valve
  const spool = s.riser('riser-bright', { name: 'spool', gain: -11.5 });
  const blowoff = s.riser('downlifter', { name: 'blowoff', gain: -6 });
  const gtrs = [gtrL, gtrR];
  const shouts = [shoutL, shoutR];
  kit.groove({ humanize: { time: 3, vel: 0.07 } });
  bass.groove({ humanize: { time: 2, vel: 0.05 } });
  cimb.groove({ humanize: { time: 3, vel: 0.08 } });
  tpt.groove({ humanize: { time: 5, vel: 0.05 } });
  bone.groove({ humanize: { time: 5, vel: 0.05 } });

  /** A tune (bars written with `fine`). */
  const T = (bars: string[], gate = 0.8): Pattern => s.notes(bars.map(fine).join(' | '), { res: 6, gate });
  /** A part on the grid of triplet eighths. */
  const g = (bars: string[], gate = 0.9): Pattern => s.notes(bars.join(' | '), { res: 3, gate });
  const D = (lanes: Record<string, string>): Pattern => s.drums(lanes, { res: 3 });
  const D6 = (lanes: Record<string, string>): Pattern => s.drums(lanes, { res: 6 });
  /** Places one bar of drums per entry. */
  const drumBars = (at: number, list: Pattern[]): void => list.forEach((pat, i) => kit.play(pat, at + i, 1));
  /** The gang: one shout on a beat (0 to 3) of a bar. "hey" is the vowel eh, "hop" the vowel oh. */
  const shout = (bar: number, beat: number, note: string, word: 'hey' | 'hop' = 'hey', vel = 1, tr = 0): void => {
    const pat = s.notes(`${note}!{${word === 'hey' ? 'eh' : 'oh'}} - .`, { res: 3 });
    for (const take of shouts) take.play(pat, bar + beat / 4, 0.25, { vel, transpose: tr });
  };
  const crash = (bar: number, v = 1, second = false): void => {
    kit.hit(bar, 'crash', v);
    if (second) kit.hit(bar, 'crash2', v * 0.85);
  };

  // ── the drum beats ───────────────────────────────────────────────────────────────────────────────────────────────────────
  // the tobă: the big drum on one and three, its little cymbal on the lilts
  const toba = D({ kick: 'x.....x.....', hat: '..6..6..6..6' });
  const tobaRim = D({ kick: 'x.....x.....', rim: '...x.....x..', hat: '6.46.46.46.4' });
  const tobaRimFill = D({ kick: 'x.....x.....', rim: '...x........', snare: '.........456', hat: '6.46.46.4...' });
  const tagFolk = D({ kick: 'x..x..X.....', rim: 'x..x..x.....', hat: '.........4.6' });
  // the tag with the whole band: three hits and the toms under the shout
  const tagPunk = D({ kick: 'x..x..X.....', snare: 'X..X..X.....', crash: '......X.....', tomHi: '.........x..', tomMid: '..........x.', tomLo: '...........X' });
  // the punk shuffle: a back beat, the hat on the beat and the lilt
  const shuf = D({ kick: 'x.....x....x', snare: '...X.....X..', hat: '8.58.58.58.5' });
  const shufB = D({ kick: 'x....xx.....', snare: '...X.....X..', hat: '8.58.58.58.5' });
  const shufFill = D({ kick: 'x.....x.....', snare: '...X.....678', hat: '8.58.58.5...' });
  // the answer: two stamps, then the shuffle
  const stamp = D({ kick: 'X..X..x....x', snare: 'X..X.....X..', crash: 'm..m........', hat: '......8.58.5' });
  const stampFolk = D({ kick: 'X..X..x.....', snare: 'X..X........', crash: 'm..m........', rim: '.........x..', hat: '......6.46.4' });
  const shufGap = D({ kick: 'x.....x.....', snare: '...X.....X..', hat: '8.58.58.5...' });
  // the refren: a kick on every beat, the ride
  const ref = D({ kick: 'x..x..x..x..', snare: '...X.....X..', ride: '8.58.58.58.5' });
  const refFill = D({ kick: 'x..x..x.....', snare: '...X.....789', ride: '8.58.58.5...' });
  const refB = D({ kick: 'x..x..x..x..', snare: '..4X....4X..', ride: '8.58.58.58.5' });
  // the gallop: the kick on the beat and the snare on the lilt, the sârba's own oom-pah on a punk kit
  const galop = D({ kick: 'x..x..x..x..', snare: '..X..8..X..8', hat: '8..6..8..6..' });
  const galopFill = D({ kick: 'x..x..x..x..', snare: '..X..8..X789', hat: '8..6..8.....' });
  const galopRide = D({ kick: 'x..x..x..x..', snare: '..X..8..X..8', ride: '8..7..8..7..' });
  const galopRideFill = D({ kick: 'x..x..x..x..', snare: '..X..8..X789', ride: '8..7..8.....' });
  const galopCrash = D({ kick: 'x..x..x..x..', snare: '..X..X..X..X', crash: '8...........', crash2: '......7.....', ride: '...7.....7..' });
  const galopStamp = D({ kick: 'X..X..x..x..', snare: 'X..X....X..8', crash: 'm..m........', hat: '......8..6..' });
  const galopGap = D({ kick: 'x..x..x.....', snare: '..X..8..X...', hat: '8..6..8.....' });

  // ── intro: before the dance. A cimbalom tremolo, a lone trumpet taking its time, then the count ──────────────────────────
  const ib = S.intro.bar;
  // the trumpet's phrase is the hook before it has a beat: the fifth, the turn on it, the fall through the step and a half
  // [beat, note, length in beats, slurred from the note before, velocity]
  const CADENZA: [number, string, number, boolean, number][] = [
    [1.0, 'G4', 1.0, false, 0.7], [2.0, 'C5', 2.25, true, 0.8],
    [4.5, 'D5', 0.5, false, 0.7], [5.0, 'Eb5', 1.0, false, 0.75], [6.0, 'F#5', 0.75, true, 0.8], [6.75, 'G5', 0.25, true, 0.9], [7.0, 'A5', 0.25, true, 0.9], [7.25, 'G5', 2.5, true, 0.9],
    [10.5, 'A5', 0.5, false, 0.85], [11.0, 'G5', 0.5, true, 0.8], [11.5, 'F#5', 0.5, true, 0.8], [12.0, 'Eb5', 1.5, true, 0.75], [13.5, 'F#5', 0.5, true, 0.75], [14.0, 'Eb5', 0.5, true, 0.7], [14.5, 'D5', 2.0, true, 0.7],
    [17.25, 'C5', 0.45, false, 0.7], [17.75, 'D5', 0.4, false, 0.75], [18.2, 'Eb5', 0.35, false, 0.8], [18.6, 'F#5', 0.3, false, 0.85], [18.95, 'G5', 0.27, false, 0.9], [19.25, 'A5', 0.25, false, 0.95],
    [19.5, 'Bb5', 1.0, false, 1], [20.5, 'A5', 0.25, true, 0.9], [20.75, 'G5', 0.25, true, 0.9], [21.0, 'F#5', 0.25, true, 0.9], [21.25, 'G5', 3.4, true, 0.95],
  ];
  const cad = s.pattern(8);
  CADENZA.forEach(([t, n, d, slur, v], i) => {
    const next = CADENZA[i + 1];
    cad.note(t, n, next && next[3] ? next[0] - t : d, v, slur ? FLAG.SLIDE : 0);
  });
  tpt.play(cad.done(), ib, 8);
  // and its pickup into the dance, in the dance's triplets
  tpt.play(g(['. . . . . . . . . D5 Eb5 F#5']), ib + 7, 1, { vel: 1.1 });
  // the cimbalom: a rolled chord, then a tremolo in straight sixteenths (the dance's triplets have not begun), on C and then on G
  const trem = (a: string, b: string): Pattern => s.notes(rep(`${a} ${b}`, 8), { res: 4, gate: 1 });
  cimb.play(s.notes('[C3,G3,C4,Eb4,G4]!{ring}:8', { res: 2 }), ib, 0.5, { vel: 0.9 });
  [0.65, 0.7, 0.8, 0.7].forEach((v, i) => cimb.play(trem(i % 2 ? 'Eb4' : 'C4', 'G4'), ib + i + (i === 0 ? 0.5 : 0), i === 0 ? 0.5 : 1, { vel: v }));
  cimb.note(ib + 2, 'C3', 3, 0.7, FLAG.RING);
  [0.75, 0.9].forEach((v, i) => cimb.play(trem('G3', 'G4'), ib + 4 + i, 1, { vel: v }));
  cimb.note(ib + 4, 'G2', 3, 0.8, FLAG.RING);
  // under the count it runs up the mode, three octaves, and these are the first triplets of the song
  const countRun = g(['G3@0.7 A3@0.7 Bb3@0.75 C4@0.75 D4@0.8 Eb4@0.8 F#4@0.85 G4@0.85 A4@0.9 Bb4@0.9 C5@0.95 D5@0.95', 'Eb5 F#5 G5 A5 Bb5 C6! - - . . . .']);
  cimb.play(countRun, ib + 6, 2);
  cimb.play(countRun, ib + 6, 1, { transpose: -12, vel: 0.9 }); // both hammers for the first bar: the run in octaves
  // the count: two, then four, on the rim; the tuba walks up to the key note, and the gang gives the word
  drumBars(ib + 6, [D({ rim: 'x.....x.....', kick: '5.....5.....' }), D({ rim: 'x..x..x..x..', kick: '6..6..7..8..', tomLo: '......5.56.7' })]);
  // under them the tuba holds the key note, then the fifth, and walks up to the dance
  tuba.play(s.notes('C2:22 . . C2:22 . . G1:22 . .', { res: 3, gate: 1 }), ib, 6, { vel: 0.75 });
  tuba.play(g(['G1:9 . . .', 'G1 - . G1 - . A1 - . B1 - .']), ib + 6, 2);
  shout(ib + 7, 2, 'A3', 'hop', 0.85);
  shout(ib + 7, 3, 'A3', 'hey');

  // ── first round: the band at the roadside ────────────────────────────────────────────────────────────────────────────────
  // dance1: the tuba, the cimbalom and one trumpet; the tune in long notes
  const d1 = S.dance1.bar;
  tpt.play(T(A1, 0.9), S.dance1);
  const tiA = (fill2 = '', fill4 = ''): string[] => [ti('Cm'), ti('Cm', 'Cm', fill2), ti('Cm'), ti('G', 'G', fill4), ti('Cm'), ti('Cm'), ti('Cm', 'G'), TAG_CIMB_MINOR];
  cimb.play(g(tiA()), S.dance1);
  tuba.play(g(TUBA_A), S.dance1);
  drumBars(d1, [toba, toba, toba, toba, toba, toba, toba, tagFolk]);
  shout(d1 + 3, 3, 'D4');
  shout(d1 + 7, 3, 'C4');

  // dance1b: the drummer and the bass player join in; the trumpet in second gear, a trombone answers
  const d1b = S.dance1b.bar;
  tpt.play(T(A2_SOLO, 0.85), S.dance1b);
  // the trombone: a slide in every gap, and the tag with the others
  const BONE_A = [REST, '. . . . . . G3 - C4~ - - .', REST, '. . . . . . D4 - B3~ G3~ - .', REST, '. . . . . . Eb4 - - C4~ - .', REST, 'C4 - - G3 - - C4! - . . . .'];
  bone.play(g(BONE_A, 0.95), S.dance1b);
  cimb.play(g(tiA('', 'G4 B4 D5 G5 D5 B4')), S.dance1b);
  tuba.play(g(TUBA_A), S.dance1b, undefined, { transpose: 12 });
  bass.play(g(BASS_A, 0.8), S.dance1b);
  drumBars(d1b, [tobaRim, tobaRim, tobaRim, tobaRimFill, tobaRim, tobaRim, tobaRim, tagFolk]);
  for (const k of [1, 3, 5, 7]) shout(d1b + k, 3, k === 3 ? 'D4' : 'C4');

  // answer1: the answer in unison, trumpet and cimbalom; the guitars barge in on the stamps
  const a1 = S.answer1.bar;
  tpt.play(T(B2, 0.85), S.answer1);
  cimb.play(T(B2, 0.9), S.answer1, undefined, { transpose: -12 });
  const BONE_B = [
    'D4! . . D4! . . . . . . . .', 'A4 - - F#4 - Eb4 D4 - - . . .', 'C4! . . C4! . . . . . . . .', 'G4 - - Eb4 - D4 C4 - - . . .',
    'D4! . . D4! . . . . . . . .', 'A4 - Bb4 A4 - G4 F#4 - Eb4 D4 - C4', 'Eb4 - D4 C4 - Eb4 D4 - C4 B3 - D4', 'C4 - - G3 - - C4! - . . . .',
  ];
  bone.play(g(BONE_B, 0.85), S.answer1);
  tuba.play(g(TUBA_B), S.answer1, undefined, { transpose: 12 });
  bass.play(g(BASS_B, 0.85), S.answer1);
  const stampOnly = (c: string): string => `${c}! . . ${c}! . . . . . . . .`;
  // and stay for the last run, palm-muted, in unison with everybody
  for (const gt of gtrs) {
    gt.play(g([stampOnly(GC.II), REST, stampOnly(GC.i), REST, stampOnly(GC.II), REST, REST, tagGtr(GC)], 0.8), S.answer1);
    gt.play(g([RIFF_C[5], RIFF_C[6]], 0.8), a1 + 5, 2, { art: 'pm' });
  }
  drumBars(a1, [stampFolk, tobaRim, stampFolk, tobaRim, stampFolk, tobaRim, D({ kick: 'x..x..x..x..', snare: '..3..4..5..6', hat: '6.46.46.46.4' }), tagPunk]);
  shout(a1 + 1, 3, 'D4');
  shout(a1 + 3, 3, 'C4');
  shout(a1 + 7, 3, 'C4');

  // ── second round: the punk band is in ────────────────────────────────────────────────────────────────────────────────────
  // dance2: three trumpets, second gear; the guitars gallop under them
  const d2 = S.dance2.bar;
  tpts.play(T(A2), S.dance2);
  bone.play(g(BONE_A, 0.95), S.dance2);
  cimb.play(g(tiA('C5 Eb5 G5 C6 G5 Eb5', 'G4 B4 D5 G5 D5 B4')), S.dance2);
  tuba.play(g(TUBA_A), S.dance2, undefined, { transpose: 12 });
  bass.play(g(BASS_A, 0.8), S.dance2);
  for (const gt of gtrs) gt.play(g([chugOpen(GC.i), chugOpen(GC.i), chugOpen(GC.i), chugOpen(GC.V), chugOpen(GC.i), chugOpen(GC.i), chug2(GC.i, GC.V), tagGtr(GC)]), S.dance2);
  drumBars(d2, [shuf, shufB, shuf, shufFill, shuf, shufB, shuf, tagPunk]);
  crash(d2, 1, true);
  crash(d2 + 4, 0.85);
  for (const k of [1, 3, 5, 7]) shout(d2 + k, 3, k === 3 ? 'D4' : 'C4');

  // answer2: the riff, everybody
  const a2 = S.answer2.bar;
  tpts.play(T(B2), S.answer2);
  cimb.play(T(B2, 0.9), S.answer2);
  bone.play(g(BONE_B, 0.85), S.answer2);
  tuba.play(g(TUBA_B), S.answer2, undefined, { transpose: 12 });
  bass.play(g(BASS_B, 0.85), S.answer2);
  for (const gt of gtrs) gt.play(g(RIFF_C, 0.85), S.answer2);
  drumBars(a2, [stamp, shufGap, stamp, shufGap, stamp, shuf, shufFill, tagPunk]);
  for (const k of [0, 2, 4]) {
    shout(a2 + k, 0, k === 2 ? 'C4' : 'D4', 'hop');
    shout(a2 + k, 1, k === 2 ? 'C4' : 'D4', 'hop');
  }
  shout(a2 + 7, 3, 'C4');

  // refren2: the sun comes out, twice; the second time the trumpets split into thirds and the gang is on two and four
  const r2 = S.refren2.bar;
  const tiC = (f2: string, f4: string, f6: string): string[] => [ti('C'), ti('C', 'C', f2), ti('G'), ti('G', 'G', f4), ti('C'), ti('Am', 'Am', f6), ti('G'), TAG_CIMB_MAJOR];
  // the trombone under it: the chords' thirds and fifths in long notes, a slide in every bar
  const BONE_C = [
    'C4 - - - - - E4~ - - - - -', 'D4 - - - - - E4~ - - - . .', 'B3 - - - - - D4~ - - - - -', 'G3 - - - - - B3~ - - - . .',
    'C4 - - - - - E4~ - - - - -', 'A3 - - - - - C4~ - - - . .', 'D4 - - - - - D4 - C4 B3 - D4', 'C4 - - G3 - - C4! - . . . .',
  ];
  for (const k of [0, 8]) {
    tpts.play(T(C2), r2 + k, 8);
    bone.play(g(BONE_C, 0.95), r2 + k, 8);
    tuba.play(g(TUBA_C), r2 + k, 8, { transpose: 12 });
    bass.play(g(BASS_C, 0.85), r2 + k, 8);
    for (const gt of gtrs) gt.play(g([drive(GC.i), drive(GC.i), drive(GC.V), drive(GC.V), drive(GC.i), drive(GC.vi), drive(GC.V), tagGtr(GC)]), r2 + k, 8);
    crash(r2 + k, 1, true);
    crash(r2 + k + 4, 0.85);
  }
  cimb.play(g(tiC('C5 E5 G5 C6 G5 E5', 'G4 B4 D5 G5 D5 B4', 'A4 C5 E5 A5 E5 C5')), r2, 8);
  cimb.play(g(tiC('G5 A5 B5 C6 B5 A5', 'D5 E5 F#5 G5 F#5 E5', 'E5 A5 C6 A5 E5 C5')), r2 + 8, 8);
  tpts.play(T(C2_THIRDS), r2 + 8, 8, { vel: 0.8 });
  drumBars(r2, [ref, ref, ref, refFill, ref, ref, ref, tagPunk, refB, refB, refB, refFill, refB, refB, refB, tagPunk]);
  for (const k of [1, 3, 5, 7]) shout(r2 + k, 3, k === 3 ? 'D4' : 'C4');
  for (const k of [8, 9, 10, 11, 12, 13, 14]) {
    const n = k === 10 || k === 11 || k === 14 ? 'D4' : 'C4';
    if (k >= 12) shout(r2 + k, 1, n, 'hop', 0.9);
    shout(r2 + k, 3, n);
  }
  shout(r2 + 15, 3, 'C4');

  // ── the cimbalom's solo: the band stands back, the guitars take the off-beat chords with the amps turned down ───────────
  const tb = S.tambal.bar;
  cimb.play(T(SOLO, 0.95), S.tambal);
  tuba.play(g([oom('C2', 'G1'), oom('C2', 'G1'), oom('C2', 'G1'), oom('C2', 'G1'), oom('D2', 'A1'), oom('D2', 'A1'), oom('G1', 'D2'), 'G1 - . D2 - . G1 - . . . .']), S.tambal, undefined, { transpose: 12 });
  bass.play(g([lilt('C2', 'G1'), lilt('C2', 'G1'), lilt('C2', 'G1'), lilt('C2', 'G1'), lilt('D2', 'A1'), lilt('D2', 'A1'), lilt('G1', 'D2'), 'G1! . G1 D2 . D2 G1 . G1 . . .'], 0.8), S.tambal);
  gtrR.play(g([skank('Cm'), skank('Cm'), skank('Cm'), skank('Cm')], 0.55), tb, 4);
  for (const gt of gtrs) gt.play(g([skank('D'), skank('D'), skank('G'), skank('G', 3)], 0.55), tb + 4, 4);
  const soloBeat = D({ kick: 'x.....x.....', rim: '...x.....x..', hat: '6.46.46.46.4' });
  const soloBeat2 = D({ kick: 'x..x..x..x..', rim: '...x.....x..', snare: '..3..3..3..3', hat: '6.46.46.46.4' });
  drumBars(tb, [soloBeat, soloBeat, soloBeat, soloBeat, soloBeat2, soloBeat2, soloBeat2, D({ kick: 'x..x..x.....', rim: '...x........', snare: '..3..3..3...', hat: '6.46.46.4...' })]);
  crash(tb, 0.8);
  shout(tb + 1, 3, 'C4', 'hop', 0.85);
  shout(tb + 3, 3, 'C4', 'hop', 0.85);
  for (const k of [4, 5, 6, 7]) shout(tb + k, 3, k < 6 ? 'A3' : 'D4', 'hop', 0.9);

  // ── the turbo spools up: four bars on A, the dominant of the new key ─────────────────────────────────────────────────────
  const sp = S.spool.bar;
  const A5C = '[A2,E3,A3]';
  spool.hit(sp, '', 1, 0, 15);
  blowoff.hit(sp + 3.75, '', 1, 0, 0.9);
  // the cimbalom: a tremolo that climbs the chord
  const trem6 = (a: string, b: string, beats = 4): Pattern => s.notes(`${rep(`${a} ${b}`, 3 * beats)}${beats < 4 ? ` ${rep('.', 6 * (4 - beats))}` : ''}`, { res: 6, gate: 1 });
  ([['A4', 'E5', 4, 0.6], ['C#5', 'E5', 4, 0.7], ['E5', 'A5', 4, 0.8], ['A5', 'C#6', 3, 0.85]] as [string, string, number, number][]).forEach(([a, b, beats, v], i) => cimb.play(trem6(a, b, beats), sp + i, 1, { vel: v }));
  // the trumpets climb the seventh chord in long notes, and the last one rips up into the silence
  tpts.play(g(['A4@0.5 - - - - - - - - . . .', 'C#5@0.55 - - - - - - - - . . .', 'E5@0.6 - - - - - - - - . . .', 'G5@0.65 - - - - - A5@0.8{doit} - - . . .'], 0.95), S.spool);
  // the trombone: one long slide up the same chord
  bone.play(g(['A2 - - - - - C#3~ - - - - -', 'E3~ - - - - - G3~ - - - - -', 'A3~ - - - - - C#4~ - - - - -', 'E4~ - - - - - G4~ - - . . .'], 1), S.spool, undefined, { vel: 0.85 });
  tuba.play(g([oom('A2', 'E2'), oom('A2', 'E2'), oom('A2', 'E2'), 'A2 - . E2 - . A2 - . . . .']), S.spool);
  bass.play(g([pump('A1'), pump('A1'), pump('A1'), 'A1! - A1 A1 - A1 A1 - A1 . . .']), S.spool, undefined, { vel: 0.8, art: 'pm' });
  for (const gt of gtrs) gt.play(g([chug(A5C), chug(A5C), chug(A5C), `${A5C}!{pm} . ${A5C}{pm} ${A5C}{pm} . ${A5C}{pm} ${A5C}! - ${A5C} . . .`]), S.spool);
  drumBars(sp, [
    D({ kick: 'x.....x.....', snare: '..3..3..3..3' }),
    D({ kick: 'x..x..x..x..', snare: '..4.44..4.44' }),
    D({ kick: 'x..x..x..x..', snare: '4.44.45.55.5' }),
    D6({ kick: 'x.....x.....x...........', snare: '333333444444555555......' }),
  ]);
  shout(sp, 3, 'E4', 'hop', 0.7);
  shout(sp + 1, 1, 'E4', 'hop', 0.75);
  shout(sp + 1, 3, 'E4', 'hop', 0.75);
  for (const b of [0, 1, 2, 3]) shout(sp + 2, b, 'E4', 'hop', 0.8);
  for (const b of [0, 1, 2]) shout(sp + 3, b, 'E4', 'hop', 0.7);
  shout(sp + 3, 3, 'E4', 'hey');

  // ── third round, turbo: a tone up, every triplet filled, the gallop ──────────────────────────────────────────────────────
  // turbo: trumpets and cimbalom have the tune in triplets; the trombone plays its notes on the beats an octave below, so the tune stays plain
  const tu = S.turbo.bar;
  tpts.play(T(A3), S.turbo, undefined, { transpose: UP });
  cimb.play(T(A3, 0.9), S.turbo, undefined, { transpose: UP });
  bone.play(g(A_BEATS), S.turbo, undefined, { transpose: UP });
  tuba.play(g(TUBA_A), S.turbo, undefined, { transpose: UP + 12 });
  bass.play(g(BASS_A_TURBO, 0.85), S.turbo, undefined, { transpose: UP });
  for (const gt of gtrs) gt.play(g([drive(GD.i), drive(GD.i), drive(GD.i), drive(GD.V), drive(GD.i), drive(GD.i), drive2(GD.i, GD.V), tagGtr(GD)]), S.turbo);
  drumBars(tu, [galop, galop, galop, galopFill, galop, galop, galop, tagPunk]);
  crash(tu, 1, true);
  crash(tu + 2, 0.85);
  crash(tu + 4, 0.9, true);
  crash(tu + 6, 0.85);
  for (const k of [0, 1, 2, 3, 4, 5, 6, 7]) shout(tu + k, 3, k === 3 || k === 6 ? 'D4' : 'C4', 'hey', 1, UP);

  // trade: the punk band takes the tune. The lead guitar and the trombone call (second gear), the trumpets answer (third gear)
  const tr = S.trade.bar;
  const callBars = [A2[0], A2[1], REST, REST, A2[4], A2[5], A2[6], A2[7]];
  const answerBars = [REST, REST, A3[2], A3[3], REST, REST, 'A5 A5 G5 F#5 F#5 Eb5 D5 D5 C5 B4 B4 D5', A3[7]];
  lead.play(T(callBars, 0.85), S.trade, undefined, { transpose: UP - 12 });
  bone.play(T(callBars, 0.85), S.trade, undefined, { transpose: UP - 12 });
  tpts.play(T(answerBars), S.trade, undefined, { transpose: UP });
  cimb.play(T(callBars.map((b, i) => (b === REST ? answerBars[i] : b)), 0.9), S.trade, undefined, { transpose: UP });
  tuba.play(g(TUBA_A), S.trade, undefined, { transpose: UP + 12 });
  bass.play(g(BASS_A_TURBO, 0.85), S.trade, undefined, { transpose: UP });
  for (const gt of gtrs) gt.play(g([chug(GD.i), chug(GD.i), drive(GD.i), drive(GD.V), chug(GD.i), chug(GD.i), drive2(GD.i, GD.V), tagGtr(GD)]), S.trade);
  drumBars(tr, [galopRide, galopRide, galopRide, galopRideFill, galopRide, galopRide, galopRide, tagPunk]);
  crash(tr, 1);
  crash(tr + 2, 0.85, true);
  crash(tr + 4, 0.9);
  for (const k of [0, 1, 2, 3, 4, 5, 6, 7]) {
    if (k % 2 === 1) shout(tr + k, 1, k === 3 ? 'D4' : 'C4', 'hop', 0.9, UP);
    shout(tr + k, 3, k === 3 || k === 6 ? 'D4' : 'C4', 'hey', 1, UP);
  }

  // answer3: the riff on the low strings, the trumpets and the cimbalom above it in triplets
  const a3 = S.answer3.bar;
  tpts.play(T(B3), S.answer3, undefined, { transpose: UP });
  cimb.play(T(B3, 0.9), S.answer3, undefined, { transpose: UP });
  bone.play(g(BONE_B, 0.85), S.answer3, undefined, { transpose: UP });
  lead.play(T(B2, 0.85), S.answer3, undefined, { transpose: UP - 12 });
  tuba.play(g(TUBA_B), S.answer3, undefined, { transpose: UP + 12 });
  bass.play(g(BASS_B, 0.85), S.answer3, undefined, { transpose: UP });
  for (const gt of gtrs) gt.play(g(RIFF_D, 0.85), S.answer3);
  drumBars(a3, [galopStamp, galopGap, galopStamp, galopGap, galopStamp, galop, galopFill, tagPunk]);
  for (const k of [0, 2, 4]) {
    shout(a3 + k, 0, k === 2 ? 'C4' : 'D4', 'hop', 1, UP);
    shout(a3 + k, 1, k === 2 ? 'C4' : 'D4', 'hop', 1, UP);
  }
  for (const k of [1, 3, 7]) shout(a3 + k, 3, k === 1 ? 'D4' : 'C4', 'hey', 1, UP);

  // refren3: the refren in D major, in thirds from the start; the second time the lead guitar sings it too and the gang is on two and four
  const r3 = S.refren3.bar;
  const arpC = [ARP.C, ARP.C, ARP.G, ARP.G, ARP.C, ARP.Am, ARP.G, TAG_CIMB_MAJOR];
  for (const k of [0, 8]) {
    tpts.play(T(C2), r3 + k, 8, { transpose: UP });
    tpts.play(T(C2_THIRDS), r3 + k, 8, { transpose: UP, vel: 0.8 });
    bone.play(g(BONE_C, 0.95), r3 + k, 8, { transpose: UP });
    cimb.play(g(arpC), r3 + k, 8, { transpose: UP });
    tuba.play(g(TUBA_C), r3 + k, 8, { transpose: UP + 12 });
    bass.play(g(BASS_C, 0.85), r3 + k, 8, { transpose: UP });
    for (const gt of gtrs) gt.play(g([drive(GD.i), drive(GD.i), drive(GD.V), drive(GD.V), drive(GD.i), drive(GD.vi), drive(GD.V), tagGtr(GD)]), r3 + k, 8);
    crash(r3 + k, 1, true);
    crash(r3 + k + 4, 0.9);
  }
  lead.play(T(C2, 0.9), r3 + 8, 8, { transpose: UP });
  drumBars(r3, [galopRide, galopRide, galopRide, galopRideFill, galopRide, galopRide, galopRide, tagPunk, galopCrash, galopCrash, galopCrash, galopRideFill, galopCrash, galopCrash, galopCrash, tagPunk]);
  for (let k = 0; k < 16; k++) {
    const n = k % 8 === 2 || k % 8 === 3 || k % 8 === 6 ? 'D4' : 'C4';
    if (k >= 8 && k % 8 !== 7) shout(r3 + k, 1, n, 'hop', 0.9, UP);
    shout(r3 + k, 3, n, 'hey', 1, UP);
  }

  // ── coda: the hook's head once more, a run down the mode and up again, the top note held over the dominant, ta, ta, and tam ──
  const co = S.coda.bar;
  const RUN = ['Bb5 A5 G5 F#5 Eb5 D5 C5 Bb4 A4 G4 F#4 Eb4', 'D4 Eb4 F#4 G4 A4 Bb4 C5 D5 Eb5 F#5 G5 A5'];
  const codaTune = [A3[0], A3[1], RUN[0], RUN[1], 'Bb5! - - - - - - - - - - .', 'C5! - - G4! - - . . . . . .'];
  tpts.play(T(codaTune), S.coda, undefined, { transpose: UP });
  cimb.play(T([A3[0], A3[1], RUN[0], RUN[1]], 0.9), co, 4, { transpose: UP });
  cimb.play(trem6('G4', 'D5'), co + 4, 1, { transpose: UP });
  cimb.play(g(['[C4,Eb4,G4,C5]! - - [G3,D4,G4]! - - . . . . . .']), co + 5, 1, { transpose: UP });
  lead.play(g([A_BEATS[0], A_BEATS[1]]), co, 2, { transpose: UP });
  lead.play(T(RUN, 0.85), co + 2, 2, { transpose: UP - 12 });
  bone.play(g([A_BEATS[0], A_BEATS[1], 'C4 - - - - - - - - - - -', 'C4 - - - - - - - - - - -', 'G3 - - - - - D4~ - - - - .', 'C4! - - G3! - - . . . . . .']), S.coda, undefined, { transpose: UP });
  tuba.play(g([oom('C2', 'G1'), oom('C2', 'G1'), oom('C2', 'G1'), oom('C2', 'G1'), oom('G1', 'D2'), 'C2! - - G1! - - . . . . . .']), S.coda, undefined, { transpose: UP + 12 });
  bass.play(g([pump('C2'), pump('C2'), pump('C2'), pump('C2'), pump('G1'), 'C2! - - G1! - - . . . . . .'], 0.85), S.coda, undefined, { transpose: UP });
  for (const gt of gtrs) gt.play(g([drive(GD.i), drive(GD.i), `${GD.i}!{ring}:12`, `${GD.i}!{ring}:12`, drive(GD.V), `${GD.i}! - - ${GD.V}! - - . . . . . .`]), S.coda);
  drumBars(co, [
    galopCrash, galopCrash,
    D({ kick: 'x..x..x..x..', snare: 'x..x..x..x..', crash: 'X...........' }),
    D({ kick: 'x..x..x..x..', snare: '4.45.56.67.7', crash: '8...........' }),
    D6({ kick: 'x.....x.....x.....x.....', snare: '555555666666777777888899', crash2: 'X.......................' }),
    D({ kick: 'X..X........', snare: 'X..X........', crash: 'm..m........', tomHi: '......xxx...', tomMid: '.........xx.', tomLo: '...........X' }),
  ]);
  shout(co, 3, 'C4', 'hey', 1, UP);
  shout(co + 1, 3, 'C4', 'hey', 1, UP);
  for (const b of [0, 1, 2, 3]) shout(co + 4, b, 'D4', 'hop', 1, UP);
  // tam: one chord from everybody, the cimbalom's left to ring, and the gang has the last word
  const eb = S.end.bar;
  tpts.play(g(["[C5,G5]!' . . . . . . . . . . ."]), eb, 1, { transpose: UP });
  bone.play(g(['C4! - . . . . . . . . . .']), eb, 1, { transpose: UP });
  tuba.play(g(['C2! - . . . . . . . . . .']), eb, 1, { transpose: UP + 12 });
  cimb.play(s.notes('[C3,G3,C4,Eb4,G4,C5]!{ring}:8', { res: 2 }), eb, 1, { transpose: UP });
  bass.play(g(['C2!{ring}:12']), eb, 1, { transpose: UP });
  for (const gt of gtrs) gt.play(g([`${GD.i}!{ring}:12`]), eb, 1);
  kit.play(D({ kick: 'X...........', snare: 'X...........', crash: 'X...........', crash2: 'X...........' }), eb, 1);
  shout(eb, 1, 'C4', 'hey', 1, UP);

  // ── the amps: full for the stamps and the rounds, turned down while the cimbalom plays, up again as the turbo spools ───────
  for (const gt of gtrs) {
    const a = gt.param('gain');
    gt.auto('gain', [[tb, 0.36, 'step'], [sp, 0.36, 'step'], [sp + 3.5, a], [tu, a + 0.04, 'step']]);
  }
  // the cimbalom steps forward for its solo and back into the band
  cimb.auto('mix.gain', [[d2, -3, 'step'], [tb, 3, 'step'], [sp, -2, 'step'], [tu, 3, 'step'], [S.refren3.bar, 1, 'step'], [S.coda.bar, 3, 'step']]);
  for (const gt of gtrs) {
    gt.auto('mix.gain', [[d2, -4.5, 'step'], [S.refren2.bar, -5.5, 'step'], [sp, -8.5, 'step'], [sp + 3.75, -7], [tu, -4.5, 'step']]);
    gt.auto('mix.hp', [[tu, 85, 'step']]); // the low string is a tone lower from here on
  }
  tpts.auto('mix.gain', [[tu, 1.5, 'step'], [S.refren3.bar, 0.5, 'step']]);

  // ── sends and master ─────────────────────────────────────────────────────────────────────────────────────────────────────
  s.setReverb({ time: 1.3, damp: 0.55, return: -11, lowCut: 200 });
  s.setDelay({ time: '1/8t', feedback: 0.2, return: -14, tone: 3800 });
  s.setMaster({ glue: 1, sat: 0.3, trim: -0.2 }); // AUTOTRIM's value
});
