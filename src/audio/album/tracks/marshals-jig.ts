// Marshals' Jig: folk punk for Xeno-Racer Vol. 2, side B. A jig in 6/8 at 198 BPM (132 dotted quarters a minute, the beat in two),
// A mixolydian (A B C# D E F# G); the paddock's refrain goes round F#m D A E, in A major.
// The track marshals: the volunteers in orange at every post, in every weather, flags under their arms. When the last car is in and
// the light is going they have their own party in the paddock, and this is their dance. At the centre are the tin whistle (the tune),
// the banjo and the mandolin (rolls, chopped chords, and the tune when it is their turn), a strummed steel-string guitar, the stamping
// and clapping of the crowd, and everybody singing: a "whoa" refrain in two takes and a bass an octave under, and "hey!" in two takes.
// Round them the punk band, which crashes in: kit, two single-take guitars hard left and right, a bass guitar, a lead guitar that
// doubles the whistle an octave down.
//
// The tune is written for the song and quotes no existing one. Two parts of eight bars, each played twice (A A B B), as jigs are; a
// bar is six running eighths, often long-short (a quarter and an eighth). The whistle ornaments it: cuts (a grace note above, one 32nd,
// slurred into the note), taps (a grace note below) and rolls (the note, the note cut, the note tapped, over three eighths). The grace
// note is chosen by `grace()`: the scale note two steps above (or one below) unless it would rub a semitone against the chord, then the
// next one out. The whistle breathes every four bars (a dropped eighth, as players do).
//   A (the hook): A - C# E - C# | A' - E F# E C# | G - B D - B | G' - D E D .     an arpeggio of A climbing to the octave, the same a
//                 tone lower on G (the flat seventh's chord), then the answer: a run up to B', down through G' (the colour note) and
//                 home to A.  Chords: A | A | G | G | A | A | G | A (the mixolydian swing, I and bVII).
//   B (the high part): A' (rolled) A' - F# | D E F# A' - F# | E (rolled) E - C# | A B C# E . C# | D (rolled) D - B | G A B D E F# |
//                 G' - E D - B | C# - A A - .     three rolled long notes, each a step lower, each followed by a run.
//                 Chords: D | D | A | A | G | G | Em | A.
//   The refrain (the paddock): F#m | F#m | D | D | A | A | E | E. The "whoa" climbs a step every two bars, C#, D, E ("WHOA - - WHOA -
//                 oh"), and falls to B on the E chord, where the gang shouts "hey!"; the second time the whistle sings a descant over it
//                 and the basses an octave under. The E major of its last bars (G sharp) is the only place outside the mode, and it
//                 leads back to the tune on A.
// A marshal's day passes through the song: the yellow flag (everything held back: the tune at half speed on a mandolin tremolo, then the
// whistle, over palm mutes, a kick on the downbeat and a rim click, the guitars' amp turned down; it builds and stops a beat short),
// the green flag (go: "hey!" and part B at full tilt, the kick on the gallop), and at the end the chequered flag: the session and the
// band take a dotted quarter each, the next bar the other way round, a chequer of the two colours, and the tune passes between them
// (whistle and banjo in the session's squares, lead guitar in the band's); then everybody, and a last A on the second beat.
//
// Form (169 bars, 2:33 and the ring-out):
//   session1 8   A, the session alone: whistle, steel-string guitar, feet on the boards
//   session2 8   A again: the banjo's rolls, the mandolin's chops, claps; the band counts itself in on the last beat
//   band 16      B B: the punk band crashes in on the high part
//   refrain1 16  the paddock sings (the whistle rests), then the descant, the basses, the claps
//   tuneA 16     A A with the band; the lead guitar doubles the second A
//   tuneB 16     B: the banjo has the tune, over palm mutes and the ride; B: the whistle and the lead guitar
//   yellow 16    the yellow flag (A at half speed)
//   green 16     the green flag (B B)
//   refrain2 16  the band stops: the paddock sings with the stamping and the clapping, the guitar and the mandolin; then the band again
//   lastA 16     A A, everybody: the gang holds long "whoa"s under the second A
//   lastB 16     B, everybody; B again, and the band plays the tune itself, guitars in octaves, banjo and mandolin in unison
//   chequered 8  the chequered flag, then the end of A and the last chord
//   end 1        the A rings
// CLASH=1, CLASH=2 and CLASH=3 are clean.
//
// The new instruments in the mix: the whistle's `glide` is 6 ms (a cut is a 32nd, 38 ms at this tempo); the session's guitar and the
// crowd stand 4 dB higher while the session plays alone; the banjo comes forward 6 dB while it has the tune; the gang's shouts are two
// takes 8 cents apart at -2.5.
//
// Probe: ALBUM=1 ONLY=marshals-jig AUTOTRIM=1 SPEC=1 CLASH=1 npx vitest run tests/probes/album-render.test.ts
import { defineTrack, FLAG, midiToName, noteToMidi } from '../song';
import type { Pattern } from '../song';

// ── the mode and the chords ──────────────────────────────────────────────────────────────────────────────────────────────────
const MIXO = [9, 11, 1, 2, 4, 6, 7]; // A B C# D E F# G
const pcOf = (m: number): number => ((m % 12) + 12) % 12;
/** The note `k` scale steps away from m (negative = down) in A mixolydian. */
function stepIn(m: number, k: number): number {
  let n = m;
  const dir = Math.sign(k);
  for (let left = Math.abs(k); left > 0; ) {
    n += dir;
    if (MIXO.includes(pcOf(n))) left--;
  }
  return n;
}
const CHORD_PCS: Record<string, number[]> = { A: [9, 1, 4], G: [7, 11, 2], D: [2, 6, 9], Em: [4, 7, 11], 'F#m': [6, 9, 1], E: [4, 8, 11] };
/** A semitone from a tone of the chord. */
const rubs = (m: number, chord: string): boolean => CHORD_PCS[chord].some((c) => [1, 11].includes(pcOf(m - c)));
/** A grace note for `m`: a cut (above) or a tap (below), the nearest scale note that does not rub against the chord. */
function grace(m: number, dir: 1 | -1, chord: string): number {
  for (const k of dir > 0 ? [2, 3, 1] : [-1, -2, -3]) {
    const g = stepIn(m, k);
    if (!rubs(g, chord)) return g;
  }
  return stepIn(m, 2 * dir);
}

const rep = (tok: string, n: number): string => Array(n).fill(tok).join(' ');

// ── the tune: six eighths a bar ──────────────────────────────────────────────────────────────────────────────────────────────
// `^N` a cut (a grace note above, a 32nd, slurred into N), `,N` a tap (a grace note below), `.` a rest (where the player breathes).
const A_PART = [
  'A5 - C#6 ^E6 - C#6',
  'A6 - E6 F#6 E6 C#6',
  '^G5 - B5 D6 - B5',
  'G6 - D6 ^E6 D6 .',
  'A5 C#6 E6 ^A6 - B6',
  'A6 G6 E6 F#6 E6 C#6',
  'D6 E6 D6 B5 G5 B5',
];
const A_END1 = 'C#6 - A5 . . E5';
const A_END2 = 'C#6 - A5 A5 - .';
const B_PART = [
  'A6 ^A6 ,A6 A6 - F#6',
  'D6 E6 F#6 A6 - F#6',
  'E6 ^E6 ,E6 E6 - C#6',
  'A5 B5 C#6 E6 . C#6',
  'D6 ^D6 ,D6 D6 - B5',
  'G5 A5 B5 D6 E6 F#6',
  'G6 - E6 D6 - B5',
];
const B_END1 = 'C#6 - A5 . . E6';
const B_END2 = 'C#6 - A5 A5 - .';
const A_RUN = [...A_PART, A_END1, ...A_PART, A_END2];
const B_RUN = [...B_PART, B_END1, ...B_PART, B_END2];
const A_CH = ['A', 'A', 'G', 'G', 'A', 'A', 'G', 'A'];
const B_CH = ['D', 'D', 'A', 'A', 'G', 'G', 'Em', 'A'];
const R_CH = ['F#m', 'F#m', 'D', 'D', 'A', 'A', 'E', 'E'];
const twice = <T,>(xs: T[]): T[] => [...xs, ...xs];

/**
 * The whistle's text: six eighth tokens a bar, written out in 32nd notes (res 8: four steps an eighth, eight when `stretch` is 2), so
 * that a cut or a tap takes one 32nd of its note and the note is slurred after it. A cut or a tap that follows a sounding note is slurred
 * into as well: it is the articulation, in place of the tongue.
 */
function whistleLine(bars: string[], chords: string[], stretch = 1): string {
  const per = 4 * stretch;
  let sounding = false;
  const out: string[] = [];
  bars.forEach((bar, i) => {
    const toks = bar.trim().split(/\s+/);
    if (toks.length !== 6) throw new Error(`marshals-jig: the bar "${bar}" has ${toks.length} eighths, not 6`);
    const words: string[] = [];
    for (const tok of toks) {
      if (tok === '.') {
        words.push(rep('.', per));
        sounding = false;
      } else if (tok === '-') {
        words.push(rep('-', per));
      } else if (tok[0] === '^' || tok[0] === ',') {
        const name = tok.slice(1);
        const g = midiToName(grace(noteToMidi(name), tok[0] === '^' ? 1 : -1, chords[i]));
        words.push(`${g}${sounding ? '~' : ''} ${name}~ ${rep('-', per - 2)}`);
        sounding = true;
      } else {
        words.push(`${tok} ${rep('-', per - 1)}`);
        sounding = true;
      }
    }
    out.push(words.join(' '));
  });
  return out.join(stretch === 1 ? ' | ' : ' ');
}
/** The tune without its ornaments, for the guitars, the banjo and the mandolin. */
const plain = (bar: string): string => bar.replace(/[\^,]/g, '');

// ── voicings ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const POWER: Record<string, string> = { A: '[A2,E3,A3]', G: '[G2,D3,G3]', D: '[D3,A3,D4]', Em: '[E2,B2,E3]', 'F#m': '[F#2,C#3,F#3]', E: '[E2,B2,E3]' };
const LOW: Record<string, string> = { A: 'A1', G: 'G1', D: 'D2', Em: 'E1', 'F#m': 'F#1', E: 'E1' };
const OPEN: Record<string, string> = {
  A: '[A2,E3,A3,C#4,E4]', G: '[G2,B2,D3,G3,B3,G4]', D: '[D3,A3,D4,F#4]', Em: '[E2,B2,E3,G3,B3,E4]', 'F#m': '[F#2,C#3,F#3,A3,C#4,F#4]', E: '[E2,B2,E3,G#3,B3,E4]',
};
const MANDO: Record<string, string> = { A: '[A3,E4,A4,C#5]', G: '[G3,D4,G4,B4]', D: '[A3,D4,F#4,A4]', Em: '[G3,E4,B4,E5]', 'F#m': '[A3,C#4,F#4,A4]', E: '[G#3,E4,B4,E5]' };
const BANJO: Record<string, string[]> = {
  A: ['E4', 'A4', 'C#5', 'E5'], G: ['D4', 'G4', 'B4', 'D5'], D: ['D4', 'F#4', 'A4', 'D5'], Em: ['E4', 'G4', 'B4', 'E5'], 'F#m': ['C#4', 'F#4', 'A4', 'C#5'], E: ['E4', 'G#4', 'B4', 'E5'],
};
const openBar = (c: string): string => `${POWER[c]}! ${rep(POWER[c], 2)} ${POWER[c]}! ${rep(POWER[c], 2)}`;
const pmBar = (c: string): string => rep(`${POWER[c]}{pm}`, 6);
const ringBar = (c: string): string => `${POWER[c]}!{ring} - - ${POWER[c]}! ${rep(POWER[c], 2)}`; // a strum left to ring, then eighths
const bassBar = (c: string, art = ''): string => `${LOW[c]}!${art} ${rep(`${LOW[c]}${art}`, 5)}`;
const strumBar = (c: string): string => {
  const C = OPEN[c];
  return `${C}! ${C}{up}@0.55 ${C}@0.7 ${C}@0.9 ${C}{up}@0.55 ${C}@0.7`;
};
const chopBar = (c: string): string => `. ${MANDO[c]}{pm}@0.85 ${MANDO[c]}{pm}@0.6 . ${MANDO[c]}{pm}@0.85 ${MANDO[c]}{pm}@0.6`;
/** A banjo roll: twelve sixteenths, up the chord and back in each half of the bar. */
const rollBar = (c: string): string => [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 2, 1].map((k, i) => `${BANJO[c][k]}@${i % 6 === 0 ? 0.95 : 0.7}`).join(' ');

export default defineTrack({ id: 'marshals-jig', title: "Marshals' Jig", genre: 'Punk', bpm: 198, bars: 169, signature: [6, 8], tail: 3.5, album: 2, side: 'B', track: 2 }, (s) => {
  s.key('A', 'mixolydian');
  const S = s.sections({ session1: 8, session2: 8, band: 16, refrain1: 16, tuneA: 16, tuneB: 16, yellow: 16, green: 16, refrain2: 16, lastA: 16, lastB: 16, chequered: 8, end: 1 });

  // ── the session ────────────────────────────────────────────────────────────────────────────────────────────────────────────
  const whistle = s.flute({ preset: 'tin-whistle', glide: 0.006 }, { name: 'whistle', gain: -1, pan: 0.05, reverb: 0.15, delay: 0.04, hp: 300 });
  const banjo = s.pluck('banjo', { name: 'banjo', gain: -6, pan: -0.3, reverb: 0.12, hp: 120 });
  const mando = s.pluck('mandolin', { name: 'mando', gain: -3, pan: 0.35, reverb: 0.12, hp: 150 });
  const acou = s.pluck('steel-acoustic', { name: 'acoustic', gain: -10, pan: -0.15, reverb: 0.1, hp: 90 });
  const crowd = s.worldKit({ preset: 'crowd', people: 16 }, { name: 'crowd', gain: -12, reverb: 0.2 });
  // ── the band ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
  const kit = s.acousticKit('punk-kit', { gain: -7, reverb: 0.05 });
  const gtrL = s.guitar('punk-guitar-L', { name: 'gtrL', gain: -5, hp: 100 });
  const gtrR = s.guitar('punk-guitar-R', { name: 'gtrR', gain: -5, hp: 100 });
  const gtrs = [gtrL, gtrR];
  const bass = s.bassGuitar('punk-bass', { gain: -5 });
  const lead = s.guitar('lead-guitar', { name: 'lead', gain: -8, hp: 160, reverb: 0.12, delay: 0.06 });
  // ── the paddock ────────────────────────────────────────────────────────────────────────────────────────────────────────────
  const whoaL = s.voice('whoa', { name: 'whoaL', gain: -1, pan: -0.4, reverb: 0.18 });
  const whoaR = s.voice({ preset: 'whoa', bend: 0.07 }, { name: 'whoaR', gain: -1, pan: 0.4, reverb: 0.18 });
  const whoaLow = s.voice({ preset: 'whoa', voiceType: 'bass' }, { name: 'whoaLow', gain: -4, reverb: 0.18 });
  const whoas = [whoaL, whoaR];
  const shoutL = s.voice('gang-shout', { name: 'shoutL', gain: -2.5, pan: -0.5, reverb: 0.12 });
  const shoutR = s.voice({ preset: 'gang-shout', bend: 0.08 }, { name: 'shoutR', gain: -2.5, pan: 0.5, reverb: 0.12 });
  kit.groove({ humanize: { time: 3, vel: 0.07 } });
  bass.groove({ humanize: { time: 2, vel: 0.05 } });
  lead.groove({ humanize: { time: 4, vel: 0.06 } });
  for (const ch of [banjo, mando, acou]) ch.groove({ humanize: { time: 4, vel: 0.08 } });

  const n2 = (bars: string[]): Pattern => s.notes(bars.join(' | '), { res: 2 });
  const n4 = (bars: string[]): Pattern => s.notes(bars.join(' | '), { res: 4 });
  const D = (lanes: Record<string, string>): Pattern => s.drums(lanes);
  /** "Hey!" from both takes, on the eighth `at` (0-5) of a bar. */
  const hey = (bar: number, note = 'A3', at = 3): void => {
    const toks = Array(6).fill('.');
    toks[at] = `${note}!`;
    for (const take of [shoutL, shoutR]) take.play(s.notes(toks.join(' '), { res: 2 }), bar, 1);
  };
  const drumBars = (at: number, list: Pattern[]): void => list.forEach((p, i) => kit.play(p, at + i, 1));
  const crash = (bar: number, v = 1, both = false): void => {
    kit.hit(bar, 'crash', v);
    if (both) kit.hit(bar, 'crash2', v * 0.85);
  };

  // ── the patterns ───────────────────────────────────────────────────────────────────────────────────────────────────────────
  const wA = s.notes(whistleLine(A_RUN, twice(A_CH)), { res: 8 }); // 16 bars: A A
  const wB = s.notes(whistleLine(B_RUN, twice(B_CH)), { res: 8 }); // 16 bars: B B
  const tuneA = n2(A_RUN.map(plain)); // the tune without ornaments, as written (A5 to B6)
  const tuneB = n2(B_RUN.map(plain));
  const gOpen = (chs: string[]): Pattern => n2(chs.map(openBar));
  const gPm = (chs: string[]): Pattern => n2(chs.map(pmBar));
  const gRing = (chs: string[]): Pattern => n2(chs.map(ringBar));
  const strum = (chs: string[]): Pattern => n2(chs.map(strumBar));
  const chop = (chs: string[]): Pattern => n2(chs.map(chopBar));
  const roll = (chs: string[]): Pattern => n4(chs.map(rollBar));
  const bassA = n2(twice(A_CH).map((c, i) => (i === 15 ? 'A1! A1 A1 B1 C#2 C#2' : bassBar(c)))); // the last bar walks up to the D of part B
  const bassB = n2(twice(B_CH).map((c) => bassBar(c)));
  const bassR = n2(twice(R_CH).map((c, i) => (i === 15 ? 'E1! E1 E1 E1 G#1 G#1' : bassBar(c)))); // the refrain's E walks up into A
  const bassRing = n2(R_CH.map((c) => `${LOW[c]}! - - ${LOW[c]}! ${LOW[c]} ${LOW[c]}`));

  // the drums: twelve sixteenths a bar, the eighths on the even steps
  const HAT = '8.5.6.8.5.6.';
  const DRIVE = D({ kick: 'x...x.....x.', snare: '......X.....', hat: HAT });
  const DRIVE_R = D({ kick: 'x...x.....x.', snare: '......X.....', ride: HAT });
  const GALLOP = D({ kick: 'x.x...x.x...', snare: '....X.....X.', hat: '8.6.6.8.6.6.' });
  const REFRAIN = D({ kick: 'x.....x.....', snare: '......X.....', tomLo: '7.4.4.7.4.4.' });
  const FILL = D({ kick: 'x.....x.....', snare: '....x...6789', hat: '8.5.........' });
  const TOMS = D({ kick: 'x...........', snare: '....x.......', tomHi: '......xx....', tomMid: '........xx..', tomLo: '..........xX' });
  const eightBars = (body: Pattern, fill: Pattern): Pattern[] => [body, body, body, body, body, body, body, fill];

  // ── session: the tune as a session plays it, whistle, a guitar, feet on the boards; then the banjo and the mandolin ────────
  whistle.play(wA, S.session1.bar, 16);
  acou.play(strum(twice(A_CH)), S.session1.bar, 16);
  crowd.play(D({ stomp: '6.....6.....' }), S.session1.bar, 8);
  crowd.play(D({ stomp: '7.....7.....', clap: '......7.....' }), S.session2.bar, 8);
  banjo.play(roll(A_CH), S.session2.bar, 8);
  mando.play(chop(A_CH), S.session2.bar, 8);
  // the session is the whole picture until the band comes: its guitar and the feet stand 4 dB higher there
  acou.auto('mix.gain', [[S.session1.bar, -6], [S.band.bar, -10, 'step']]);
  crowd.auto('mix.gain', [[S.session1.bar, -8], [S.band.bar, -12, 'step']]);
  kit.play(D({ snare: '......456789' }), S.session2.end - 1, 1); // the band counts itself in
  bass.play(n2(['. . . A1 B1 C#2']), S.session2.end - 1, 1);

  // ── band: part B, and the punk band crashes in on it ───────────────────────────────────────────────────────────────────────
  whistle.play(wB, S.band);
  for (const g of gtrs) g.play(gOpen(twice(B_CH)), S.band);
  bass.play(bassB, S.band);
  drumBars(S.band.bar, [...eightBars(DRIVE, FILL), ...eightBars(DRIVE, TOMS)]);
  crash(S.band.bar, 1, true);
  crash(S.band.bar + 8, 0.9);
  banjo.play(roll(twice(B_CH)), S.band);
  mando.play(chop(twice(B_CH)), S.band);
  acou.play(strum(twice(B_CH)), S.band);
  hey(S.band.bar, 'D4', 0);
  hey(S.band.end - 1, 'A3');

  // ── refrain: the whole paddock sings ───────────────────────────────────────────────────────────────────────────────────────
  const WHOA = n2(['C#4 - - C#4 - A3~', 'C#4~ - - - - .', 'D4 - - D4 - A3~', 'D4~ - - - - .', 'E4 - - E4 - C#4~', 'E4~ - - - - .', 'E4 - - E4 - -', 'B3~ - - . . .']);
  const DESCANT = s.notes(whistleLine(['A6 - F#6 E6 - C#6', 'F#6 - - - . .', 'F#6 - D6 A5 - D6', 'F#6 - - - . .', 'E6 - C#6 A5 - C#6', 'E6 - - A6 - -', 'B6 - - ^E6 - -', 'B5 - - . . .'], R_CH), { res: 8 });
  const refrain = (sec: { bar: number; end: number }, quiet: boolean): void => {
    const r = sec.bar;
    for (const w of whoas) w.play(WHOA, r, 16);
    whoaLow.play(WHOA.transpose(-12), quiet ? r : r + 8, quiet ? 16 : 8);
    whistle.play(DESCANT, r + 8, 8);
    acou.play(strum(twice(R_CH)), r, 16);
    mando.play(chop(twice(R_CH)), r, 16);
    banjo.play(roll(R_CH), r + 8, 8);
    if (quiet) crowd.play(D({ stomp: '8.....8.....', clap: '......8.....' }), r, 16);
    else crowd.play(D({ clap: '......8.....' }), r + 8, 8);
    for (const k of [3, 7, 11, 15]) hey(r + k, k % 8 === 3 ? 'D4' : 'E4');
    if (!quiet) {
      for (const g of gtrs) g.play(gRing(R_CH), r, 8);
      bass.play(bassRing, r, 8);
    }
    for (const g of gtrs) g.play(gOpen(R_CH), r + 8, 8);
    bass.play(bassR.slice(24, 48), r + 8, 8);
    if (!quiet) drumBars(r, eightBars(REFRAIN, FILL));
    else kit.play(D({ snare: '......456789' }), r + 7, 1);
    drumBars(r + 8, eightBars(REFRAIN, TOMS));
    crash(r + 8, 1, true);
    crash(r + 12, 0.9);
    if (!quiet) {
      crash(r, 1, true);
      crash(r + 4, 0.9);
    }
  };
  refrain(S.refrain1, false);

  // ── tune: A A B B with the band; the lead guitar doubles the second A, the banjo has the first B to itself ─────────────────
  const ta = S.tuneA.bar;
  whistle.play(wA, S.tuneA);
  lead.play(tuneA.transpose(-12), ta + 8, 8, { from: 24 });
  for (const g of gtrs) g.play(gOpen(twice(A_CH)), S.tuneA);
  bass.play(bassA, S.tuneA);
  drumBars(ta, [...eightBars(DRIVE, FILL), ...eightBars(DRIVE, TOMS)]);
  crash(ta, 1, true);
  crash(ta + 8, 0.9);
  mando.play(chop(twice(A_CH)), S.tuneA);
  acou.play(strum(twice(A_CH)), S.tuneA);
  banjo.play(roll(twice(A_CH)), S.tuneA);
  const tb = S.tuneB.bar;
  banjo.play(tuneB.transpose(-12), tb, 8);
  banjo.play(roll(B_CH), tb + 8, 8);
  whistle.play(wB, tb + 8, 8, { from: 24 });
  lead.play(tuneB.transpose(-12), tb + 8, 8, { from: 24 });
  for (const g of gtrs) {
    g.play(gPm(B_CH), tb, 8);
    g.play(gOpen(B_CH), tb + 8, 8);
  }
  bass.play(n2(B_CH.map((c) => bassBar(c, '{pm}'))), tb, 8);
  bass.play(bassB.slice(24, 48), tb + 8, 8);
  drumBars(tb, [...eightBars(DRIVE_R, FILL), ...eightBars(DRIVE, TOMS)]);
  crash(tb + 8, 1, true);
  mando.play(chop(twice(B_CH)), S.tuneB);
  hey(S.tuneB.end - 1, 'A3');

  // ── yellow flag: everything held back; the tune at half speed on a mandolin tremolo, then the whistle ──────────────────────
  const yb = S.yellow.bar;
  const Y_CH = A_CH.flatMap((c) => [c, c]);
  const half = [...A_PART, A_END2];
  const slow = n2(half.map(plain)).transpose(-12);
  const trem = s.pattern(16);
  for (const e of slow.events) {
    const t0 = e.t * 2;
    const len = Math.round((e.d / 0.9) * 2 * 8); // the note's length in 32nds (the notation's gate of 0.9 taken off)
    for (let k = 0; k < len; k++) trem.note(t0 + k * 0.125, e.n, 0.11, k === 0 ? 0.85 : 0.55 + 0.1 * ((k + 1) % 2));
  }
  mando.play(trem.done(), yb, 16 - 1 / 6);
  whistle.play(s.notes(whistleLine(half, A_CH, 2), { res: 8 }), yb + 8, 8, { from: 24 });
  for (const g of gtrs) g.play(gPm(Y_CH), yb, 16 - 1 / 6);
  bass.play(n2(Y_CH.slice(0, 8).map((c) => `${LOW[c]}! - - - - -`)), yb, 8);
  bass.play(n2(Y_CH.slice(8).map((c) => bassBar(c, '{pm}'))), yb + 8, 8 - 1 / 6);
  const Y1 = D({ kick: 'x...........', rim: '......x.....', hat: '5.3.3.5.3.3.' });
  const Y2 = D({ kick: 'x.....x.....', snare: '......x.....', hat: '6.4.4.6.4.4.' });
  const Y3 = D({ kick: 'x.....x.....', snare: '3.4.5.6.7.8.' });
  const STOP = D({ kick: 'x...........', snare: '3456789XXX..' });
  drumBars(yb, [Y1, Y1, Y1, Y1, Y1, Y1, Y1, Y1, Y2, Y2, Y2, Y2, Y2, Y2, Y3, STOP]);
  for (const g of gtrs) {
    const a = g.param('gain');
    g.auto('gain', [[yb, a - 0.15, 'step'], [yb + 12, a - 0.15], [S.green.bar - 0.2, a + 0.04], [S.lastA.bar, a, 'step']]);
  }

  // ── green flag: go ──────────────────────────────────────────────────────────────────────────────────────────────────────────
  const gb = S.green.bar;
  hey(gb, 'D4', 0);
  whistle.play(wB, S.green);
  lead.play(tuneB.transpose(-12), S.green);
  for (const g of gtrs) g.play(gOpen(twice(B_CH)), S.green);
  bass.play(bassB, S.green);
  drumBars(gb, [...eightBars(GALLOP, FILL), ...eightBars(GALLOP, TOMS)]);
  for (const k of [0, 4, 8, 12]) crash(gb + k, k % 8 === 0 ? 1 : 0.85, k % 8 === 0);
  banjo.play(roll(twice(B_CH)), S.green);
  mando.play(chop(twice(B_CH)), S.green);
  hey(gb + 7, 'A3');
  hey(S.green.end - 1, 'A3');

  // ── refrain 2: the band stops and the paddock sings on its own, then the band comes back ───────────────────────────────────
  refrain(S.refrain2, true);

  // ── last round: everybody ──────────────────────────────────────────────────────────────────────────────────────────────────
  const la = S.lastA.bar;
  whistle.play(wA, S.lastA);
  lead.play(tuneA.transpose(-12), S.lastA);
  for (const g of gtrs) g.play(gOpen(twice(A_CH)), S.lastA);
  bass.play(bassA, S.lastA);
  drumBars(la, [...eightBars(DRIVE, FILL), ...eightBars(DRIVE, TOMS)]);
  crash(la, 1, true);
  crash(la + 8, 1, true);
  banjo.play(roll(twice(A_CH)), S.lastA);
  mando.play(chop(twice(A_CH)), S.lastA);
  acou.play(strum(twice(A_CH)), S.lastA);
  const PAD_A = n2(['C#4 - - - - -', '- - - - - .', 'D4 - - - - -', '- - - - - .', 'E4 - - - - -', '- - - - - .', 'D4 - - - - -', 'C#4~ - - - - .']);
  const PAD_B = n2(['A3 - - - - -', 'D4~ - - - - .', 'C#4 - - - - -', 'E4~ - - - - .', 'D4 - - - - -', 'B3~ - - - - .', 'B3 - - - - -', 'C#4~ - - - - .']);
  for (const w of whoas) {
    w.play(PAD_A, la + 8, 8);
    w.play(PAD_B, S.lastB.bar, 8);
  }
  const lb = S.lastB.bar;
  whistle.play(wB, S.lastB);
  lead.play(tuneB.transpose(-12), S.lastB);
  for (const g of gtrs) {
    g.play(gOpen(B_CH), lb, 8);
    const tune = tuneB.slice(24, 48);
    g.play(tune.transpose(-24).and(tune.transpose(-12)), lb + 8, 8); // the band plays the tune itself, in octaves
  }
  bass.play(bassB, S.lastB);
  drumBars(lb, [...eightBars(GALLOP, FILL), ...eightBars(GALLOP, TOMS)]);
  for (const k of [0, 4, 8, 12]) crash(lb + k, k % 8 === 0 ? 1 : 0.85, k % 8 === 0);
  banjo.play(roll(B_CH), lb, 8);
  mando.play(chop(B_CH), lb, 8);
  // the second time everybody has the tune: the banjo and the mandolin with the guitars
  banjo.play(tuneB.slice(24, 48).transpose(-12), lb + 8, 8);
  mando.play(tuneB.slice(24, 48).transpose(-12), lb + 8, 8);
  hey(lb + 7, 'A3');
  hey(S.lastB.end - 1, 'A3');

  // ── the chequered flag: the session and the band take a square each, the next row the other way round ────────────────────
  const cb = S.chequered.bar;
  const folkSq = (t: number): boolean => {
    const q = Math.floor(t / 1.5 + 1e-9);
    return (q + Math.floor(q / 2)) % 2 === 0;
  };
  // a note that starts a square is tongued: the note it was slurred from is in the other colour
  const folk = (p: Pattern): Pattern =>
    p.filter((e) => folkSq(e.t)).map((e) => (Math.abs(e.t / 1.5 - Math.round(e.t / 1.5)) < 1e-6 ? { ...e, f: e.f & ~FLAG.SLIDE } : e));
  const band = (p: Pattern): Pattern => p.filter((e) => !folkSq(e.t));
  const firstFour = A_CH.slice(0, 4);
  whistle.play(folk(wA.slice(0, 12)), cb, 4);
  banjo.play(folk(roll(firstFour)), cb, 4);
  mando.play(folk(chop(firstFour)), cb, 4);
  acou.play(folk(strum(firstFour)), cb, 4);
  crowd.play(folk(D({ stomp: 'X.....X.....', clap: '..x.x...x.x.' }).repeat(4)), cb, 4);
  lead.play(band(tuneA.slice(0, 12).transpose(-12)), cb, 4);
  for (const g of gtrs) g.play(band(gOpen(firstFour)), cb, 4);
  bass.play(band(n2(firstFour.map((c) => bassBar(c)))), cb, 4);
  kit.play(band(D({ kick: 'X.....X.....', snare: '..x.x...x.x.', crash: 'X.....X.....' }).repeat(4)), cb, 4);
  for (const q of [1, 2, 5, 6]) {
    for (const take of [shoutL, shoutR]) take.note(cb + q * 0.5, 'A3', 0.4, 1);
  }
  // then everybody: the end of the tune, the last A on the second beat, held
  const FINAL = ['A5 C#6 E6 ^A6 - B6', 'A6 G6 E6 F#6 E6 C#6', 'D6 E6 D6 B5 G5 B5', 'C#6 - A5 ^A5 - -', '- - - . . .'];
  whistle.play(s.notes(whistleLine(FINAL, ['A', 'A', 'G', 'A', 'A']), { res: 8 }), cb + 4, 5);
  lead.play(n2(FINAL.map(plain)).transpose(-12), cb + 4, 3);
  const last2 = (c: string, chord: string): Pattern => n2([`${c}! - . ${chord}!{ring} - -`, '- - - - - -']);
  for (const g of gtrs) {
    g.play(gOpen(['A', 'A', 'G']), cb + 4, 3);
    g.play(last2(POWER.A, POWER.A), cb + 7, 2);
  }
  bass.play(n2(['A1! A1 A1 A1 A1 A1', 'A1! A1 A1 A1 A1 A1', 'G1! G1 G1 G1 G1 G1']), cb + 4, 3);
  bass.play(last2('A1', 'A1'), cb + 7, 2);
  drumBars(cb + 4, [DRIVE, DRIVE, FILL]);
  crash(cb + 4, 1, true);
  kit.play(D({ kick: 'X.....X.....', crash: 'X.....X.....', crash2: '......X.....', snare: '......X.....' }), cb + 7, 1);
  banjo.play(roll(['A', 'A', 'G']), cb + 4, 3);
  banjo.play(n2(['. . . [E4,A4,C#5,E5]!{ring} - -', '- - - - - -']), cb + 7, 2);
  mando.play(chop(['A', 'A', 'G']), cb + 4, 3);
  mando.play(n2([`. . . ${MANDO.A}!{ring} - -`, '- - - - - -']), cb + 7, 2);
  acou.play(strum(['A', 'A', 'G']), cb + 4, 3);
  acou.play(n2([`. . . ${OPEN.A}!{ring} - -`, '- - - - - -']), cb + 7, 2);
  for (const w of whoas) w.play(n2(['C#4 - - - - -', 'E4~ - - - - .', 'D4 - - - - .', '. . . C#4 - -', '- - - - - .']), cb + 4, 5);
  whoaLow.play(n2(['. . . C#3 - -', '- - - - - .']), cb + 7, 2);
  hey(cb + 7, 'E4');

  // ── the faders that move: the guitars a decibel up for the paddock's refrains, the banjo forward while it has the tune alone ──
  for (const g of gtrs) {
    g.auto('mix.gain', [
      [S.refrain1.bar, -4, 'step'], [S.refrain1.end, -5, 'step'], [tb, -7, 'step'], [tb + 8, -5, 'step'], [S.refrain2.bar, -4, 'step'], [S.refrain2.end, -5, 'step'],
    ]);
  }
  banjo.auto('mix.gain', [[tb, 0, 'step'], [tb + 8, -6, 'step']]);

  // ── sends and master ────────────────────────────────────────────────────────────────────────────────────────────────────────
  s.setReverb({ time: 1.4, damp: 0.55, return: -11, lowCut: 200 });
  s.setDelay({ time: '1/8.', feedback: 0.25, return: -14, tone: 3800 });
  s.setMaster({ glue: 1, sat: 0.3, trim: 0.5 }); // AUTOTRIM's value
});
