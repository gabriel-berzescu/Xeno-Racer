// Campfire at Turn Six: Goa trance for Xeno-Racer Vol. 2, side A. 145 BPM, A: the notes of one drone, A B C# E (and a flat G).
//
// The night before the race. The fans have camped on the hill above turn six: fires, drums passed from hand to hand, somebody
// singing two notes at once, a circle dancing until the generators run out. The song begins as people round a fire, hands and
// voices and no machine. Then somebody on the hill switches a sound system on, and the engine of Goa comes up under the circle (it
// lives on a bus of its own, `system`, faded in through a low-pass that opens); by the middle it is full Goa with the circle inside
// it. Near the end the generator coughs twice and the machine winds down (its pitch falls, its filter closes), and the circle is
// still there.
//
// The notes. An overtone singer can sing only the harmonics of the drone. Over the throat singer's A2 the eighth, ninth, tenth and
// twelfth are A, B, C# and E; the seventh is a flat G. The chant is made of those four notes, so that the whistle above the fire
// sings it note for note (harmonic(): A3 is the 8th, B3 the 9th, C#4 the 10th, E4 the 12th), and the 303 plays the same notes, with
// G as its flat seventh.
//
// The hook: call and answer. The caller (one voice) hollers a long note and a turn; the circle answers with the refrain, the same
// every time, so that anybody can join after one hearing:
//   e - ya  e - ya  HEY - ya  HO       E4 C#4 E4 C#4 B3 C#4 A3: sol mi sol mi re mi do, the harmonics 12 10 12 10 9 10 8
// Eight bars: four calls, each answered (C1-C4: on E; on E falling to B; the peak, the high A; rising from C# to E). A second verse
// of calls (D1-D4) reaches the high A from the first call and comes home on A. Before each drop the circle stops on HEY and holds
// its breath; the HO it held back lands on the first beat of the drop, with the shouts.
//
// Threes against fours. The darbuka strikes every third sixteenth for three bars (tek, a ghosted ka between, the doum on every
// fourth stroke, so that the doum also walks across the bar: beat 1, beat 4, beat 3, beat 2), then plays a bar that comes home. The
// tabla's keherwa, the stamps and later the kick hold the four. In the peak the 303 and the arp turn in threes too.
//
// Harmony. The drone does not move: A for the whole song. The roll walks under it twice, in the call section and in the middle of
// the peak: A G F# E, two bars each. The 303 calls on each chord (A, G, F#m, E7sus4: one shape moved along), and the circle's
// unchanged refrain takes a new colour over each bass note (its C# is the sharp eleventh over G, the fifth over F#, the sixth over
// E); E7sus4 falls home to A.
//
// Form (bars): fire 0-8 (the darbuka and the drone; the whistle sings the refrain; the caller and the circle from bar 4), circle 8-24
// (the hook twice; the tabla joins; the second time the second verse, the altos and the whistle with the circle), switch 24-32 (the
// sound system comes up under the circle: the whistle calls, the circle answers; then the refrain on every bar, and HEY with a held
// breath), dance 32-48 (HO: the full engine and the hook; then the throat singer's own tune over the groove), call 48-64 (the 303
// calls, the circle answers, the bass walks; the second time the caller calls with the 303), break 64-72 (the generator off: the
// caller and the throat singer answer each other over the drone and the circle humming it), build 72-80 (the circle's own: the taiko,
// the stamps on every beat, the refrain on every bar, the roll creeping back through the filter), peak 80-104 (HO: the hook with the
// second verse; the 303's calls over the walking bass; the refrain on every bar under the caller's long notes), runout 104-112 (the
// dance goes on; two coughs in bar 109; the machine winds down over bars 110-111), ember 112-123 (the circle alone: the hook, the
// peak call, the last HO held over one stroke of every drum, and the drone rings out).
//
// The voices. The caller is the `whoa` preset reduced to one singer, with a breath before each call and glides inside it. The circle
// is two takes of `whoa` set for syllables (no glide, a hard onset), seven cents apart, with altos an octave up from the second round
// on, and two takes of `gang-shout` on HEY and HO. Every voice channel has a bell at 2.8 kHz and a high shelf. The throat singer's
// whistle is raised (`whistle` 1) only while it sings a tune and lowered to 0.2 between tunes, so that it is not a constant line over
// the song; a low shelf lifts the drone, and the circle humming A2 and E3 (`monks`) holds it under the quiet sections.
//
// Harmony check: CLASH=1, CLASH=2 and CLASH=3 are clean. The notes have no semitones but C#-D and F#-G, which meet only in the
// walking bars, and the 303 stays below the chant, so its D lies a major seventh under the chant's C#, never a second over it. The
// throat singer is silent while the 303 plays G2 or B2 (a tone from the drone's A2). The whistle is automation, not notes: the check
// does not see it, and it sings only A B C# E (and in its own tune the 6th, 14th and 16th harmonics: E, a flat G, A).
//
// Probe:  ALBUM=1 ONLY=campfire-at-turn-six AUTOTRIM=1 SPEC=1 CLASH=1 npx vitest run tests/probes/album-render.test.ts
import { defineTrack, type Pattern, type VoiceOpts } from '../song';

const TRIM = 1.0; // master trim in dB (AUTOTRIM=1)
const WHISTLE_REST = 0.2; // the whistle's level while the overtone singer holds the drone alone

/** Bars of note text joined with bar lines. */
const bars = (...b: string[]): string => b.join(' | ');
const REST = '. . . . . . . . . . . . . . . .';

// ── the chant ───────────────────────────────────────────────────────────────────────────────────────────────────────
// The circle's answer, the refrain: "e-ya e-ya HEY-ya HO", sol mi sol mi re mi do on the drone's harmonics 12 10 12 10 9 10 8.
const R = 'E4{eh} - C#4{ah} - E4{eh} - C#4{ah} - B3!{eh} - - C#4{ah} A3!{oh} - - .';
const R_STOP = 'E4{eh} - C#4{ah} - E4{eh} - C#4{ah} - B3!{eh} - - . . . . .'; // stops on HEY: a held breath before a drop
const R_LAST = 'E4{eh} - C#4{ah} - E4{eh} - C#4{ah} - B3!{eh} - - C#4{ah} A3!{oh} - - -'; // the last HO, held on
// The caller's four calls: a long holler and a turn; each ends open, the circle brings it home. The third one is the peak (A4).
const C1 = 'E4!{ah} - - - - - - - - - C#4{eh} - E4~{ah} - - .';
const C2 = 'E4!{ah} - - - - - - - B3{oh} - C#4{eh} - B3~{ah} - - .';
const C3 = 'A4!{ah} - - - - - - - - - E4{eh} - C#4~{ah} - - .';
const C4 = 'C#4{oh} - E4~{ah} - - - - - B3{eh} - C#4{ah} - E4~{oh} - - .';
// The caller's second verse, for the peak: the holler reaches the high A from the first call on, and the fourth call comes home.
const D1 = 'E4!{oh} - - - C#4{eh} - E4~{ah} - - - A4~{ah} - - - - .';
const D2 = 'A4!{ah} - - - - - E4{eh} - C#4~{ah} - - - B3{oh} - - .';
const D3 = 'C#4{eh} - E4~{ah} - A4~{ah} - - - - - - - - - - .';
const D4 = 'E4!{ah} - - - - - C#4{eh} - B3~{oh} - - - A3~{ah} - - .';
// the shouts double the refrain's two accents: HEY and HO
const SH = '. . . . . . . . B3!{eh} - - . A3!{oh} - . .';
const SH_HEY = '. . . . . . . . . . . . B3!{eh} - . .'; // one HEY on beat 4

/** A voice's harmonic for a note of the chant, over the drone on A2: A3 is the 8th harmonic, B3 the 9th, C#4 the 10th, E4 the 12th. */
const harmonic = (midi: number): number => Math.round(8 * 2 ** ((midi - 57) / 12));

export default defineTrack({ id: 'campfire-at-turn-six', title: 'Campfire at Turn Six', genre: 'Goa trance', bpm: 145, bars: 123, tail: 4, album: 2, side: 'A', track: 7 }, (s) => {
  s.key('A', 'mixolydian'); // the tabla's small drum on A3
  const S = s.sections({ fire: 8, circle: 16, switch: 8, dance: 16, call: 16, break: 8, build: 8, peak: 24, runout: 8, ember: 11 });

  // ── the circle: hands ─────────────────────────────────────────────────────────────────────────────────────────────
  const darbuka = s.worldKit({ preset: 'darbuka', 'doum.pan': -0.1, 'tek.pan': -0.3, 'ka.pan': -0.4 }, { name: 'darbuka', gain: -8, reverb: 0.15, eqMid: -3, eqMidFreq: 700 });
  const tabla = s.worldKit({ preset: 'tabla', 'ge.pan': 0.2, 'na.pan': 0.4, 'tin.pan': 0.4, 'te.pan': 0.35 }, { name: 'tabla', gain: -9, reverb: 0.15, eqMid: -3, eqMidFreq: 700 });
  const crowd = s.worldKit({ preset: 'crowd', people: 12 }, { name: 'crowd', gain: -9, reverb: 0.2 });
  const taiko = s.worldKit({ preset: 'taiko', players: 2 }, { name: 'taiko', gain: -12, reverb: 0.25 });
  const shaker = s.perc('shaker', { name: 'shaker', gain: -18, pan: 0.5 });
  for (const ch of [darbuka, tabla, crowd, taiko]) ch.groove({ humanize: { time: 4, vel: 0.1 } });

  // ── the circle: voices ────────────────────────────────────────────────────────────────────────────────────────────
  const AIR = { eqMid: 7, eqMidFreq: 2800, eqMidQ: 0.9, eqHigh: 4, eqHighFreq: 4000 };
  const CALLER: VoiceOpts = { preset: 'whoa', singers: 1, onset: 'h', glide: 0.1, drive: 3, vibDepth: 22, human: 0.8, scoop: 0.6 };
  const GROWN: VoiceOpts = { preset: 'whoa', glide: 0, onset: 'hard', onsetLevel: 0.5, release: 0.16 };
  const caller = s.voice(CALLER, { name: 'caller', gain: -2, reverb: 0.3, delay: 0.12, hp: 120, ...AIR });
  const circleL = s.voice(GROWN, { name: 'circleL', gain: -1, pan: -0.45, reverb: 0.22, hp: 120, ...AIR });
  const circleR = s.voice({ ...GROWN, bend: 0.07 }, { name: 'circleR', gain: -1, pan: 0.45, reverb: 0.22, hp: 120, ...AIR });
  const altos = s.voice({ ...GROWN, voiceType: 'alto', drive: 3 }, { name: 'altos', gain: -4, reverb: 0.25, hp: 180, ...AIR });
  const shoutL = s.voice('gang-shout', { name: 'shoutL', gain: -3, pan: -0.5, reverb: 0.15, ...AIR });
  const shoutR = s.voice({ preset: 'gang-shout', bend: 0.08 }, { name: 'shoutR', gain: -3, pan: 0.5, reverb: 0.15, ...AIR });
  const throat = s.voice('throat', { name: 'throat', gain: -3, reverb: 0.3, eqLow: 6, eqLowFreq: 250 });
  const hum = s.voice('monks', { name: 'hum', gain: -13, reverb: 0.35 });
  const circle = [circleL, circleR];
  const shouts = [shoutL, shoutR];

  // ── the sound system on the hill: one bus, so that it can be switched on and run out of fuel ─────────────────────────
  const system = s.bus('system', {});
  const kick = s.kick('psy-kick', { gain: -3, bus: 'system' });
  const bass = s.synth('psy-bass', { name: 'bass', gain: -6, duck: 1, bus: 'system' });
  const acid = s.acid('goa-acid', { name: 'acid', gain: -10, pan: -0.1, delay: 0.15, reverb: 0.05, bus: 'system' });
  const arp = s.synth('trance-pluck', { name: 'arp', gain: -11, pan: 0.25, delay: 0.2, reverb: 0.15, duck: 0.3, bus: 'system' });
  const ohat = s.hat('closed-hat', { name: 'ohat', gain: -12, pan: 0.15, bus: 'system' });
  const crash = s.cymbal('crash', { gain: -11, reverb: 0.2 });
  const swell = s.cymbal('reverse-crash', { name: 'swell', gain: -13 });
  const riser = s.riser('riser', { gain: -17 });
  const boom = s.impact('impact', { name: 'boom', gain: -7, reverb: 0.25 });

  // ── patterns: the chant ───────────────────────────────────────────────────────────────────────────────────────────
  const callerHook = s.notes(bars(C1, REST, C2, REST, C3, REST, C4, REST));
  const callerHook2 = s.notes(bars(D1, REST, D2, REST, D3, REST, D4, REST));
  const circleHook = s.notes(bars(REST, R, REST, R, REST, R, REST, R));
  const shoutHook = s.notes(bars(REST, SH, REST, SH, REST, SH, REST, SH));
  const refrain = s.notes(R);
  const ho = s.notes('A3!{oh} - - - - - . . . . . . . . . .'); // the HO the refrain held back: it lands on the drop
  const shout1 = s.notes(SH);
  // the caller over the circle at the peak: long notes above the refrain sung every bar
  const descant = s.notes(bars(
    'A4!{ah} - - - - - - - - - - - - - - -',
    '- - - - - - - - E4{eh} - - - C#4~{ah} - - -',
    'E4!{ah} - - - - - - - - - - - - - - -',
    '- - - - - - - - B3{oh} - C#4{eh} - E4~{ah} - - .',
    'A4!{ah} - - - - - - - - - - - - - - -',
    '- - - - - - - - - - - - E4{eh} - C#4~{ah} -',
    'E4{oh} - - - - - - - - - - - C#4{eh} - B3~{ah} -',
    'A3{ah} - - - - - - - - - - - - - . .',
  ));

  // ── the overtone singer: a drone on A2, and the whistle's tune as steps of the harmonic number ─────────────────────
  const whistle: [number, number, 'step'][] = [[0, 8, 'step']];
  const sung: [number, number][] = []; // the bars where the whistle sings; between them the singer holds the drone alone
  /** The whistle sings `p` (notes of the chant) from `bar`: each note is the harmonic of the drone that sounds it. */
  const sing = (p: Pattern, bar: number): void => {
    for (const e of p.events) whistle.push([bar + e.t / 4, harmonic(e.n), 'step']);
    const last = p.events[p.events.length - 1];
    sung.push([bar + p.events[0].t / 4, bar + (last.t + last.d) / 4]);
  };
  /** The whistle's level: up for each tune (a sixteenth to rise, an eighth to fall), down to a trace between them. */
  const whistleLevel = (): [number, number][] => {
    const w = [...sung].sort((a, b) => a[0] - b[0]);
    const merged: [number, number][] = [];
    for (const [a, b] of w) {
      const m = merged[merged.length - 1];
      if (m && a - m[1] < 0.3) m[1] = Math.max(m[1], b);
      else merged.push([a, b]);
    }
    const pts: [number, number][] = [[0, WHISTLE_REST]];
    for (const [a, b] of merged) pts.push([a - 0.0625, WHISTLE_REST], [a, 1], [b, 1], [b + 0.125, WHISTLE_REST]);
    return pts;
  };
  /** The drone, in breaths: notes of `len` bars, each an eighth short. */
  const drone = (from: number, to: number, len = 4): void => {
    for (let b = from; b < to; b += len) throat.note(b, 'A2', Math.min(len, to - b) * 4 - 0.5, 0.8);
  };

  // ── patterns: hands ───────────────────────────────────────────────────────────────────────────────────────────────
  /** The darbuka in threes against the four: a stroke every three sixteenths for three bars (the doum every fourth), a bar home. */
  const threes = (v = 0.85): Pattern => {
    const b = s.pattern(4);
    for (let p = 0; p < 48; p += 3) {
      const low = p % 12 === 0;
      b.hit(p / 4, low ? 'doum' : 'tek', low ? 0.9 : v);
      b.hit((p + 2) / 4, 'ka', 0.42);
    }
    const home: [number, string, number][] = [[0, 'doum', 0.9], [2, 'tek', 0.8], [3, 'ka', 0.4], [4, 'doum', 0.85], [6, 'tek', 0.8], [7, 'ka', 0.4], [8, 'doum', 0.9], [10, 'tek', 0.85], [11, 'tek', 0.6], [12, 'slap', 0.9], [14, 'roll', 0.8]];
    for (const [st, part, vel] of home) b.hit(12 + st / 4, part, vel);
    return b.done();
  };
  const KEHERWA = { ge: 'x.x.........x...', ka: '..........x.....', na: 'x...x...x.....x.', tin: '......x.....x...', te: '.g.g...g.g.g...g' };
  const TIRAKITA = { ge: '....x.....x.....', ka: '................', na: '..x.X...x.X...x.', tin: '................', te: 'xx....xx....xx..' };
  const join = (...lanes: Record<string, string>[]): Record<string, string> => {
    const out: Record<string, string> = {};
    for (const k of Object.keys(lanes[0])) out[k] = lanes.map((l) => l[k]).join('|');
    return out;
  };
  const tablaPhrase = s.drums(join(KEHERWA, KEHERWA, KEHERWA, TIRAKITA));
  const tablaFast = s.drums({ ge: 'X.g.g.x.x.g.g.x.', ka: '................', na: 'X.....x.x.....x.', tin: '..x.x.....x.x...', te: '.g.g.g.g.g.g.g.g' });
  const feet = s.drums({ stomp: 'x.......x.......', clap: '................' });
  const feetHands = s.drums({ stomp: 'x.......x.......', clap: '....x.......x...' });
  const hands = s.drums({ stomp: '................', clap: '....x.......x...' });
  const handsBuild = s.drums({ stomp: 'x...x...x...x...', clap: '....x.......x...' });
  const handsBuild2 = s.drums({ stomp: 'x...x...x...x...', clap: '..x...x...x...x.' });
  const shake = s.hits('xgxgxgxgxgxgxgxg');

  // ── patterns: the machine ─────────────────────────────────────────────────────────────────────────────────────────
  const four = s.hits('X...X...X...X...');
  const offHat = s.hits('..o...o...o...o.');
  const rollBar = (n: string): string => `. ${n} ${n} ${n} . ${n} ${n} ${n} . ${n} ${n} ${n} . ${n} ${n} ${n}`;
  const TURN = '. A1 A1 A1 . A1 A1 A1 . A1 A1 A1 . G1 G1 A1';
  const rollA = s.notes(bars(rollBar('A1'), rollBar('A1'), rollBar('A1'), TURN));
  const rollMoving = s.notes(bars(rollBar('A1'), rollBar('A1'), rollBar('G1'), rollBar('G1'), rollBar('F#1'), rollBar('F#1'), rollBar('E1'), rollBar('E1')));
  // the 303 on the drone's notes (A C# E, B, and G as the flat seventh)
  const acidA = s.notes('A2 . A3! A2 C#3 E3~ A2 . A2 A2 G3! . E3 A3~ B3 A3!');
  const acidB = s.notes('A2 A3! A2 . E3 E2~ A2 E2 A2 . C#3 E3~ G3 E3 . A2!');
  const acidThrees = s.notes('A2 A3! E3 A2 A3! G3 A2 A3! E3 A2 A3! C#3 A2 A3! B3 A3');
  // the machine's calls: one shape moved along the chords (A, G, F#m, E7sus4)
  const acidCall = s.notes(bars(
    'A2 . A3! A2 C#3 E3~ A2 . E3! A2 G3~ A2 . E3 C#3! A2', REST,
    'G2 . G3! G2 B2 D3~ G2 . D3! G2 E3~ G2 . D3 B2! G2', REST,
    'F#2 . F#3! F#2 A2 C#3~ F#2 . C#3! F#2 E3~ F#2 . C#3 A2! F#2', REST,
    'E2 . E3! E2 A2 B2~ E2 . B2! E2 D3~ E2 . B2 A2! E2', REST,
  ));
  const arpThrees = s.notes('A4 C#5 E5 A4 C#5 E5 A4 C#5 E5 A4 C#5 E5 A4 C#5 E5 B4', { vel: 0.7 });

  // ══ fire (0-8): hands and voices round the fire. The whistle sings the refrain first; then the caller and the circle ══
  const F = S.fire.bar;
  darbuka.play(threes(0.9), F, 8);
  crowd.play(feet, F, 2);
  crowd.play(feetHands, F + 2, 2, { vel: 0.85 });
  crowd.play(feetHands, F + 4, 4);
  drone(F, F + 8);
  hum.play(s.notes('[A2,E3]:126 . .'), F, 8, { vel: 0.7 });
  sing(refrain, F + 1);
  sing(s.notes('A3 - - - B3 - C#4 - E4 - - - - - - -'), F + 2);
  sing(refrain, F + 3);
  caller.play(s.notes(bars(C1, REST, C2, REST)), F + 4, 4);
  for (const v of circle) v.play(s.notes(bars(REST, R, REST, R)), F + 4, 4);

  // ══ circle (8-24): the hook twice; the tabla joins; the second time the altos and the whistle sing the refrain too ══
  const C = S.circle.bar;
  darbuka.play(threes(), C, 16);
  tabla.play(tablaPhrase, C, 16);
  crowd.play(feetHands, C, 16);
  shaker.play(shake, C + 8, 8);
  drone(C, C + 16);
  hum.play(s.notes('[A2,E3]:126 . .'), C, 16, { vel: 0.6 });
  caller.play(callerHook.then(callerHook2), C, 16);
  for (const v of circle) v.play(circleHook, C, 16);
  altos.play(circleHook.transpose(12), C + 8, 8);
  for (let k = 0; k < 4; k++) sing(refrain, C + 9 + 2 * k);

  // ══ switch (24-32): somebody on the hill switches the sound system on. The whistle calls, the circle answers ══
  const W = S.switch.bar;
  kick.play(four, W, 8);
  bass.play(rollA, W, 8);
  ohat.play(offHat, W + 4, 4);
  acid.play(acidA.then(acidB), W + 4, 4);
  darbuka.play(threes(), W, 8);
  tabla.play(tablaPhrase, W, 8);
  crowd.play(hands, W, 8);
  shaker.play(shake, W, 8);
  drone(W, W + 8);
  sing(s.notes(C1), W);
  sing(s.notes(C2), W + 2);
  for (const v of circle) {
    v.play(s.notes(bars(REST, R, REST, R)), W, 4);
    v.play(s.notes(bars(R, R, R, R_STOP)), W + 4, 4, { vel: 0.7 }); // the refrain on every bar, and a held breath on HEY
  }
  altos.play(s.notes(bars(R, R, R, R_STOP)).transpose(12), W + 4, 4, { vel: 0.7 });
  riser.hit(W + 4, '', 0.8, 0, 16);
  swell.note(S.switch.end - 1, 'A3', 4, 0.8);

  // ══ dance (32-48): the full engine with the circle inside it; then the throat singer's tune over the groove ══
  const D = S.dance.bar;
  boom.hit(D, '', 1);
  for (const v of [...circle, ...shouts]) v.play(ho, D, 1);
  altos.play(ho.transpose(12), D, 1);
  crash.hit(D, '', 1);
  kick.play(four, D, 16);
  bass.play(rollA, D, 16);
  ohat.play(offHat, D, 16);
  acid.play(acidA.then(acidB), D, 16);
  darbuka.play(threes(), D, 16);
  tabla.play(tablaPhrase, D, 16);
  crowd.play(hands, D, 16);
  caller.play(callerHook, D, 8);
  for (const v of circle) v.play(circleHook, D, 8);
  altos.play(circleHook.transpose(12), D, 8);
  for (const v of shouts) v.play(shoutHook, D, 8);
  drone(D + 8, D + 16);
  sing(s.notes(bars(
    'A3 - - - - - - - B3 - C#4 - E4 - - -',
    '- - - - C#4 - B3 - C#4 - - - - - - -',
    'E4 - - - - - G4 - E4 - - - C#4 - - -',
    'B3 - - - - - - - A3 - - - - - - -',
    'A3 - - - C#4 - E4 - A4 - - - - - - -',
    '- - - - G4 - - - E4 - - - - - - -',
    'C#4 - - - E4 - C#4 - B3 - - - A3 - - -',
    'E3 - - - - - - - A3 - - - - - - -',
  )), D + 8);
  for (const v of shouts) v.play(s.notes(bars(REST, SH_HEY)), D + 8, 8);

  // ══ call (48-64): the machine joins the call and answer: the 303 calls, the circle answers, the bass walks A G F# E ══
  const K = S.call.bar;
  kick.play(four, K, 16);
  bass.play(rollMoving, K, 16);
  ohat.play(offHat, K, 16);
  acid.play(acidCall, K, 16);
  darbuka.play(threes(), K, 16);
  tabla.play(tablaPhrase, K, 16);
  crowd.play(hands, K, 16);
  for (const v of circle) v.play(circleHook, K, 16);
  altos.play(circleHook.transpose(12), K + 8, 8);
  caller.play(callerHook, K + 8, 8);

  // ══ break (64-72): the generator is off for a while. The caller and the throat singer answer each other over the drone ══
  const B = S.break.bar;
  drone(B, B + 8);
  hum.play(s.notes('[A2,E3]:128'), B, 8);
  tabla.play(tablaPhrase, B, 8, { vel: 0.8 });
  darbuka.play(s.drums({ doum: 'x.......x.......', tek: '......x.......x.', ka: '................', slap: '................', roll: '................' }), B, 8);
  shaker.play(shake, B + 4, 4);
  caller.play(s.notes(bars(C1, REST, C2, REST, C3, REST, C4, REST)), B, 8);
  for (let k = 0; k < 3; k++) sing(refrain, B + 1 + 2 * k);
  for (const v of circle) v.play(refrain, B + 7, 1, { vel: 0.6 });

  // ══ build (72-80): the circle's own build: the taiko, the feet on every beat, the refrain on every bar; the roll creeps back ══
  const U = S.build.bar;
  taiko.play(s.drums({ odaiko: 'X.......x.......', chu: '..x...x...x...x.', shime: '................', ka: '...x...x...x...x', clack: '................' }), U, 4);
  taiko.play(s.drums({ odaiko: 'X...x...X...x...', chu: 'x.x.x.x.x.x.x.x.', shime: 'x.xxx.xxx.xxx.xx', ka: '................', clack: '................' }), U + 4, 3);
  taiko.play(s.drums({ odaiko: 'X...x...X.......', chu: '1234567899999...', shime: 'xxxxxxxxxxxx....', ka: '................', clack: '............X...' }), U + 7, 1);
  darbuka.play(threes(0.9), U, 8);
  tabla.play(tablaFast, U, 8, { vel: 0.8 });
  crowd.play(handsBuild, U, 4, { vel: 0.7 });
  crowd.play(handsBuild2, U + 4, 4, { vel: 0.85 });
  drone(U, U + 8);
  for (const v of circle) {
    v.play(s.notes(bars(R, R, R, R)), U, 4, { vel: 0.6 }); // the refrain on every bar, louder as the circle gathers
    v.play(s.notes(bars(R, R, R, R_STOP)), U + 4, 4, { vel: 0.75 });
  }
  altos.play(s.notes(bars(R, R, R, R_STOP)).transpose(12), U + 4, 4, { vel: 0.75 });
  for (let k = 0; k < 7; k++) sing(refrain, U + k);
  bass.play(rollA, U + 4, 4);
  riser.hit(U, '', 0.8, 0, 32);
  swell.note(S.build.end - 1, 'A3', 4, 0.9);

  // ══ peak (80-104): everything. The hook; the 303's calls over the walking bass; the refrain every bar under the caller ══
  const P = S.peak.bar;
  boom.hit(P, '', 1);
  for (const v of [...circle, ...shouts]) v.play(ho, P, 1);
  altos.play(ho.transpose(12), P, 1);
  crash.hit(P, '', 1);
  crash.hit(P + 16, '', 0.9);
  taiko.play(s.drums({ odaiko: 'X...............', chu: '................', shime: '................', ka: '................', clack: '................' }), P, 1);
  kick.play(four, P, 24);
  bass.play(rollA, P, 8);
  bass.play(rollMoving, P + 8, 8);
  bass.play(rollA, P + 16, 8);
  ohat.play(offHat, P, 24);
  acid.play(acidThrees, P, 8);
  acid.play(acidCall, P + 8, 8);
  acid.play(acidA.then(acidB), P + 16, 8);
  arp.play(arpThrees, P, 24);
  darbuka.play(threes(), P, 24);
  tabla.play(tablaPhrase, P, 24);
  crowd.play(hands, P, 24);
  shaker.play(shake, P, 24);
  // 80-88: the hook
  caller.play(callerHook2, P, 8);
  for (const v of circle) v.play(circleHook, P, 8);
  altos.play(circleHook.transpose(12), P, 8);
  for (const v of shouts) v.play(shoutHook, P, 8);
  drone(P, P + 8);
  for (let k = 0; k < 4; k++) sing(refrain, P + 1 + 2 * k);
  // 88-96: the 303 calls, the circle answers; the caller calls with it
  for (const v of circle) v.play(circleHook, P + 8, 8);
  altos.play(circleHook.transpose(12), P + 8, 8);
  caller.play(callerHook, P + 8, 8);
  // 96-104: the refrain every bar, the caller's long notes over it, the whistle with the circle
  for (const v of circle) v.play(refrain, P + 16, 8);
  altos.play(refrain.transpose(12), P + 16, 8);
  for (const v of shouts) v.play(shout1, P + 16, 8);
  caller.play(descant, P + 16, 8);
  drone(P + 16, P + 24);
  for (let k = 0; k < 8; k++) sing(refrain, P + 16 + k);

  // ══ runout (104-112): the dance goes on until the generators run out: a cough, another, and the machine winds down ══
  const O = S.runout.bar;
  kick.play(four, O, 8);
  bass.play(rollA, O, 8);
  ohat.play(offHat, O, 8);
  acid.play(acidA.then(acidB), O, 8);
  arp.play(arpThrees, O, 6);
  darbuka.play(threes(), O, 8);
  tabla.play(tablaPhrase, O, 8);
  crowd.play(hands, O, 8);
  for (const v of circle) v.play(refrain, O, 6);
  altos.play(refrain.transpose(12), O, 4);
  drone(O, O + 8);
  for (let k = 0; k < 6; k++) sing(refrain, O + k);

  // ══ ember (112-123): the machine is gone and the circle is still there: the hook, a last call, the last HO, one stroke ══
  const E = S.ember.bar;
  darbuka.play(threes(0.8), E, 8);
  tabla.play(tablaPhrase, E, 8);
  crowd.play(feetHands, E, 9);
  drone(E, E + 8);
  hum.play(s.notes('[A2,E3]:126 . .'), E, 8, { vel: 0.6 });
  caller.play(callerHook, E, 8);
  for (const v of circle) v.play(circleHook, E, 8);
  altos.play(circleHook.transpose(12), E + 4, 4);
  for (let k = 0; k < 4; k++) sing(refrain, E + 1 + 2 * k);
  // the end: the peak call, the last answer held on, one stroke of everything on bar 122
  const Z = E + 8;
  darbuka.play(threes(0.8).slice(0, 8), Z, 2);
  tabla.play(s.drums(join(KEHERWA, TIRAKITA)), Z, 2);
  caller.play(s.notes(C3), Z, 1);
  for (const v of circle) v.play(s.notes(bars(REST, R_LAST, '- - - - - - - - . . . . . . . .')), Z, 3);
  altos.play(s.notes(bars(REST, R_LAST, '- - - - - - - - . . . . . . . .')).transpose(12), Z, 3);
  throat.note(Z, 'A2', 11.5, 0.8);
  hum.play(s.notes('[A2,E3]:44'), Z, 3);
  sing(refrain, Z + 1);
  const END = Z + 2;
  darbuka.play(s.drums({ doum: 'X...............', tek: '................', ka: '................', slap: '................', roll: '................' }), END, 1);
  tabla.play(s.drums({ ge: 'X...............', ka: '................', na: 'X...............', tin: '................', te: '................' }), END, 1);
  crowd.play(s.drums({ stomp: 'X...............', clap: 'X...............' }), END, 1);
  taiko.play(s.drums({ odaiko: 'X...............', chu: 'X...............', shime: '................', ka: '................', clack: '................' }), END, 1);

  // ── automation ────────────────────────────────────────────────────────────────────────────────────────────────────
  throat.auto('overtone', [...whistle].sort((a, b) => a[0] - b[0]));
  throat.auto('whistle', whistleLevel());
  // the overtone singer forward where the tune is the singer's own (the opening, and over the engine); the 303 forward where it calls
  throat.auto('mix.gain', [[0, -1], [F + 4, -3, 'step'], [D + 8, 0, 'step'], [K, -3, 'step']]);
  darbuka.auto('mix.gain', [[0, -5.5], [F + 4, -8, 'step']]); // the drum and the whistle alone open the song: a little forward
  acid.auto('mix.gain', [[0, -10], [K, -7, 'step'], [B, -10, 'step'], [P + 8, -7, 'step'], [P + 16, -10, 'step']]);
  // the sound system: switched on at 24 (it comes up through a closing filter), off for the break, back through the build,
  // and at the end out of fuel: two coughs in bar 109, then it winds down over two bars
  system.auto('mix.gain', [[W, -20], [D - 0.25, -7, 'smooth'], [D, 0, 'step'], [U + 4, -18, 'step'], [P - 0.25, -9, 'smooth'], [P, 0, 'step'], [O + 5.5, 0], [O + 5.5, -30, 'step'], [O + 5.5625, 0, 'step'], [O + 5.75, -24, 'step'], [O + 5.875, 0, 'step'], [O + 6, 0], [O + 8, -40, 'in']]);
  system.auto('mix.lp', [[W, 250], [D, 20000, 'exp'], [U + 4, 400, 'step'], [P, 20000, 'exp'], [O + 6, 20000], [O + 8, 200, 'exp']]);
  bass.auto('bend', [[O + 5.4, 0], [O + 5.5, -3, 'out'], [O + 5.8, 0], [O + 6, 0], [O + 8, -24, 'in']]);
  kick.auto('pitch', [[O + 6, 47], [O + 8, 28, 'in']]);
  acid.auto('tune', [[O + 6, 0], [O + 8, -100, 'in']]);
  arp.auto('bend', [[O + 5, 0], [O + 6, -12, 'in']]);
  acid.auto('cutoff', [[W + 4, 300], [D, 700, 'exp'], [D + 16, 1400, 'exp'], [K, 700, 'step'], [K + 16, 1500, 'exp'], [P, 900, 'step'], [P + 24, 2200, 'exp'], [O + 6, 2200], [O + 8, 200, 'exp']]);
  // hand drums under the kick: high-passed where the machine plays
  for (const ch of [darbuka, tabla]) ch.auto('mix.hp', [[0, 30], [D, 130, 'step'], [B, 30, 'step'], [P, 130, 'step'], [E, 30, 'step']]);
  crowd.auto('mix.hp', [[0, 20], [W, 120, 'step'], [B, 20, 'step'], [P, 120, 'step'], [E, 20, 'step']]);
  throat.auto('mix.hp', [[0, 20], [D, 150, 'step'], [B, 20, 'step'], [P, 150, 'step'], [E, 20, 'step']]);

  // ── mix ───────────────────────────────────────────────────────────────────────────────────────────────────────────
  s.setReverb({ time: 2.6, return: -9, lowCut: 200 });
  s.setDelay({ time: '1/8.', feedback: 0.35, return: -11 });
  s.setSidechain({ release: 0.1 });
  s.setMaster({ trim: TRIM });
});
