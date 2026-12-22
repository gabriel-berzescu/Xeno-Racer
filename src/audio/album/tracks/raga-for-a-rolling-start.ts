// Raga for a Rolling Start: Goa trance for Xeno-Racer Vol. 2. 146 BPM, D, one raga: D E F# G A Bb C (a major scale with its sixth
// and seventh lowered: bright below, dark above; the raga Charukeshi).
// A rolling start: the field behind the pace car, the pace rising a little at a time, the lights, the release. A raga has that
// shape: it finds its notes one by one, finds its pulse, and ends as fast as hands can play. The sitar, the tabla and the bansuri
// play it over a drone, and under them runs the engine of Goa: the kick and the rolling bass.
//
// The raga, as this song keeps it. Sa and Pa (D, A) are the resting notes. Ga (F#) is the bright note, the first note of the tune;
// dha (Bb) is the dark one, and it falls to Pa, by a glide along the string when there is time. The tunes rise D F# G A Bb C D:
// re (E) is passed over on the way up and touched on the way down (G F# E D); its one rise is in the antara's sixth bar, where
// it is the third of the C chord. No part plays a note outside the seven.
// The scale is two triads and two notes between them: D major (D F# A) and G minor (G Bb D), with C and E. The harmony is those two
// colours: the drone on D for the first half of the song, then I and iv, and a bass that moves under them.
//
// The gat (the hook, 8 bars, on the sitar). One thing said twice, a line from the top, a way home:
//   F#--- G A--- d | F# G A Bb A~     Ga, ma, Pa; then the same three in a 3-3-2 and the dark note on beat 3, falling to Pa
//   F#--- G A--- d | F# G A C Bb~ A   the same, a note higher: ni, and down through dha
//   D'--- C Bb-- A | Bb A G F# G~     the upper Sa (the peak, saved for bar 5; struck on ni, it rises to Sa along the string)
//   A---- G F#- E D | (a d)           home through re; the pickup Pa Sa (the mukhra) leads back to Ga
//
// The form (bars), a raga's: alap 0-8 (the sitar alone over the tanpura finds the notes one by one; the tabla's pulse from bar 4),
// gat 8-16 (the tune over tintal, sixteen beats in four bars; the roll creeps in at 12; bar 15 is the lights: a tihai),
// roll 16-32 (the release: the kick and the rolling bass, the tabla twice as fast, the gat twice), antara 32-48 (the second theme,
// on the bansuri, rising to the upper Sa and to Pa above it, over a bass that climbs home: Gm, D/A, Gm/Bb, C, D), sawal 48-56 (the
// break: the sitar asks, the bansuri answers, in two-bar turns over the tabla and the drone), build 56-64 (one-bar turns, half-bar
// turns, then both together in a tihai of two bars), peak 64-80 (the gat over I and iv, the second time with the bansuri in
// unison), climb 80-96 (the antara again, the sitar under it in a slow jhala; the kick leaves at 92), jhala 96-112 (the fast
// climax: the gat's notes struck between strokes on the drone string, a stroke on every sixteenth; the bansuri joins at 104),
// tihai 112-120 (the line from the top twice more, then the tihai, and Sa).
//
// The tihais: one phrase three times, its last note on the first beat of what comes next. Each is a bar longer than the one
// before. Bar 15: Pa Sa Ga (A D F#), six sixteenths apart, three times in one bar; the third Ga is the first note of the gat at 16.
// Bars 62-63: A D F# A G F#, twelve sixteenths apart, landing on 64. Bars 116-118: F# G A Bb A G F# E D, nine notes in fourteen
// sixteenths and three of rest, so each time it starts a sixteenth later against the kick (on the beat, a sixteenth late, an eighth
// late); 3 x 14 + 2 x 3 = 48 sixteenths, so the third D lands exactly on the first beat of bar 119, the last bar.
//
// How the parts keep off each other's semitones. The raga has two: Ga under ma (F# G) and Pa under dha (A Bb). Sa, re and ni have
// no neighbour a semitone away, so the 303 and the arp are made of them (and of Pa and the G minor triad, each note of which is
// dropped where it would rub the tune: clear()). The drone pad is Sa alone, in octaves: no Pa under the tune's dha, no Ga under its
// ma. G minor is voiced wholly below the tune, where the tune's Pa and Ga are sevenths over it, not seconds.
//
// Harmony check. CLASH=1 and CLASH=2: no clashes. CLASH=3 adds six lines, one thing six times, and it is meant: dha (Bb4) in the
// sitar or the bansuri for a sixteenth over a stroke of the tanpura's Pa (A2), two octaves and a semitone below (bars 6, 49, 50, 52,
// 53, 57). The check sees only the strokes; the tanpura's strings ring on, so in the quiet sections its Pa sounds under every
// dha. That is the tension this raga is made of, and it is why dha falls to Pa.
//
// Probe:  ALBUM=1 ONLY=raga-for-a-rolling-start AUTOTRIM=1 SPEC=1 CLASH=1 npx vitest run tests/probes/album-render.test.ts
import { FLAG, Pattern, defineTrack, fx, noteToMidi, type PluckOpts, type SynthOpts } from '../song';

const TRIM = 2; // master trim in dB (AUTOTRIM=1)

/** Bars of note text joined with bar lines. */
const bars = (...b: string[]): string => b.join(' | ');
const rep = <T>(x: T, n: number): T[] => Array.from({ length: n }, () => x);

/**
 * A counter-line that yields to the melody: drops the notes of `p` that would sound a minor second or a minor ninth (with `wide`
 * also the same an octave or two wider) against a note of `against` (all patterns placed at the same bar).
 */
const clear = (p: Pattern, against: Pattern[], wide = false): Pattern => {
  const others = against.flatMap((q) => q.events.filter((e) => e.part === ''));
  const bad = wide ? [1, 13, 25, 37] : [1, 13];
  return p.filter((e) => !others.some((o) => o.t < e.t + e.d - 1e-9 && e.t < o.t + o.d - 1e-9 && bad.includes(Math.abs(o.n - e.n))));
};
/**
 * A kan, the sitar's grace: each note of `p` that starts on a beat named in `at` is struck on another note (the one named) and
 * reaches its own a thirty-second later by a glide along the string, with no second stroke.
 */
const kan = (p: Pattern, at: [beat: number, from: string][]): Pattern => {
  const out = p.events.flatMap((e) => {
    const from = at.find(([b]) => Math.abs(b - e.t) < 1e-9);
    if (!from || e.d <= 0.25) return [e];
    return [{ ...e, n: noteToMidi(from[1]), d: 0.125 }, { ...e, t: e.t + 0.125, d: e.d - 0.125, f: (e.f & ~FLAG.ACCENT) | FLAG.SLIDE }];
  });
  return new Pattern(out, p.beats);
};

// ── patches ─────────────────────────────────────────────────────────────────────────────────────────────────────────
/** The sitar: the preset, its sympathetic strings tuned to the raga (the engine has no name for this scale), a little gamak. */
const SITAR: PluckOpts = { preset: 'sitar', tuning: ['D3', 'A3', 'C4', 'D4', 'E4', 'F#4', 'G4', 'A4', 'Bb4', 'C5', 'D5'], vibDepth: 7, vibRate: 5.5, vibDelay: 0.3, glide: 0.15 };
/** The chikari: the sitar's drone strings on the upper Sa, struck between the notes of the tune. Its own strings, so its own channel. */
const CHIKARI: PluckOpts = { preset: 'sitar', mode: 'poly', ring: true, sympathetic: 0, decay: 1.1, thump: 0.05, position: 0.1, voices: 4, level: 5 };
/** The tanpura: four open strings, Pa Sa Sa Sa, plucked softly with the flesh of the finger and left to buzz and ring. */
const TANPURA: PluckOpts = { preset: 'sitar', mode: 'poly', ring: true, sympathetic: 0, buzz: 1, decay: 7, brightness: 0.8, hardness: 0.3, position: 0.3, thump: 0, voices: 6 };
/** The drone pad: the supersaw pad without its sub-octave saws (they sat in the tabla's and the bass's register). */
const PADP: SynthOpts = { preset: 'supersaw-pad', layers: [{ wave: 'saw', unison: 6 }], cutoff: 2000 };

export default defineTrack({ id: 'raga-for-a-rolling-start', title: 'Raga for a Rolling Start', genre: 'Goa trance', bpm: 146, bars: 120, tail: 4, album: 2, side: 'A', track: 2 }, (s) => {
  s.key('D', 'mixolydian'); // the tonic for the tabla's small drum (D4); the raga's own scale is written out note by note
  const S = s.sections({ alap: 8, gat: 8, roll: 16, antara: 16, sawal: 8, build: 8, peak: 16, climb: 16, jhala: 16, tihai: 8 });

  // ── instruments ───────────────────────────────────────────────────────────────────────────────────────────────────
  const kick = s.kick('psy-kick', { gain: -3 });
  const bass = s.synth('psy-bass', { name: 'bass', gain: -6, duck: 1 });
  // the two drums as they sit before the player: the low one (ge, ka) a little to the left, the small one to the right
  const tabla = s.worldKit({ preset: 'tabla', 'ge.pan': -0.25, 'ka.pan': -0.25, 'na.pan': 0.25, 'tin.pan': 0.25, 'tun.pan': 0.25, 'te.pan': 0.2 }, { name: 'tabla', gain: -7, reverb: 0.14 });
  const sitar = s.pluck(SITAR, { name: 'sitar', gain: 0.5, reverb: 0.22, delay: 0.12, hp: 100, comp: { threshold: -22, ratio: 2.5, attack: 0.012, release: 0.14, makeup: 2 } });
  const chik = s.pluck(CHIKARI, { name: 'chikari', gain: -3, pan: 0.32, reverb: 0.15, hp: 300 });
  const tanpura = s.pluck(TANPURA, { name: 'tanpura', gain: -5, reverb: 0.3, hp: 70, pan: -0.28 });
  const flute = s.flute('bansuri', { name: 'bansuri', gain: -5, reverb: 0.3, delay: 0.16, hp: 200, pan: -0.1 });
  const pad = s.synth(PADP, { name: 'pad', gain: -13, duck: 0.7, reverb: 0.35, hp: 180, fx: [fx.gate({ pattern: 'x.xx.x.xx.xx.x.x' }), fx.chorus({ rate: 0.25, depth: 4 })] });
  const drone = s.sub('sub-sine', { name: 'drone', gain: -13 });
  const acid = s.acid('goa-acid', { name: 'acid', gain: -14, pan: 0.12, delay: 0.18, reverb: 0.05 });
  const arp = s.synth('trance-pluck', { name: 'arp', gain: -8, pan: 0.3, delay: 0.25, reverb: 0.15, duck: 0.3, fx: [fx.filter({ mode: 'lp', cutoff: 2400, res: 1.1 })] });
  const chat = s.hat('tight-hat', { name: 'chat', gain: -14, pan: 0.25 });
  const ohat = s.hat('closed-hat', { name: 'ohat', gain: -12, pan: -0.18 });
  const shaker = s.perc('shaker', { name: 'shaker', gain: -17, pan: -0.35 });
  const clap = s.clap('clap', { gain: -11, reverb: 0.15, pan: 0.05 });
  const crash = s.cymbal('crash', { gain: -10, reverb: 0.2 });
  const swell = s.cymbal('reverse-crash', { name: 'swell', gain: -12 });
  const riser = s.riser('riser', { gain: -17 });
  const down = s.riser('downlifter', { name: 'down', gain: -14, reverb: 0.3 });
  const boom = s.impact('impact', { name: 'boom', gain: -7, reverb: 0.25 });
  // hands, not a sequencer: a few milliseconds and a little weight either way on the played instruments
  tabla.groove({ humanize: { time: 3, vel: 0.1 } });
  sitar.groove({ humanize: { time: 2, vel: 0.05 } });
  chik.groove({ humanize: { time: 2, vel: 0.1 } });
  tanpura.groove({ humanize: { time: 5, vel: 0.1 } });

  // ── the gat (see the header). ~ is a meend: a glide along the string from the note before, with no new stroke
  const H = [
    'F#4! - - - - - G4 - A4 - - - - - D4 -',
    'F#4 - - G4 - - A4 - Bb4 - - A4~ - - . .',
    'F#4 - - - - - G4 - A4 - - - - - D4 -',
    'F#4 - - G4 - - A4 - C5 - - Bb4~ - - A4 -',
    'D5! - - - - - C5 - Bb4 - - - - - A4 -',
    'Bb4 - - A4 - - G4 - F#4 - - G4~ - - . .',
    'A4 - - - - - G4 - F#4 - - - E4 - D4 -',
  ];
  const MUKHRA = '- - - - - - . . . . . . A3 - D4 -'; // Sa held, a breath, the pickup Pa Sa: the tune goes round
  const REST = '- - - - - - - - . . . . . . . .'; // Sa held: the tune ends
  const TIHAI1 = 'A3 - D4 - F#4! - A3 - D4 - F#4! - A3 - D4 -'; // Pa Sa Ga three times; the third Ga is the next bar's first note
  const TAAN = 'Bb4 - - A4 - - G4 - F#4 G4 A4 Bb4 C5 Bb4 A4 G4'; // bar 6 with a run (a taan) in place of its long ma
  // two graces, as the sitar plays it: the peak is struck on ni and rises to the upper Sa; the way home starts on dha, which falls to Pa
  const graced = (p: Pattern): Pattern => kan(p, [[16, 'C5'], [24, 'Bb4']]);
  const hook = graced(s.notes(bars(...H, MUKHRA)));
  const hookLights = graced(s.notes(bars(...H, TIHAI1)));
  const hookTaan = graced(s.notes(bars(...H.slice(0, 5), TAAN, H[6], REST)));
  // the bansuri's unison at the peak: the same notes (its ~ is a slur); it leaves the taan to the sitar
  const hookFlutePlain = s.notes(bars(...H.slice(0, 5), 'Bb4 - - A4 - - G4 - . . . . . . . .', H[6], REST));
  const hookFlute = graced(hookFlutePlain); // with the sitar's two graces (a tap and a cut); plain over the jhala, where the sitar has none

  // ── the alap: the notes of the raga found one by one. Sa; Ga, with ma touched from it; up to Pa; dha falling to Pa, and home
  // through re; then the dark upper notes, the upper Sa, the whole way down, and the pickup into the gat
  const alap = kan(s.notes(bars(
    'D4! - - - - - - - - - - - A3 - D4 -',
    'F#4 - - - - - - - G4~ - F#4~ - - - . .',
    'D4 - F#4 - G4 - A4 - - - - - - - . .',
    'Bb4 - - - A4~ - - - G4 - F#4 - E4 - D4 -',
    '- - - - . . A4 - Bb4 - C5 - - - Bb4~ -',
    'A4~ - - - . . A4 - Bb4 - C5 - D5 - - -',
    '- - C5 - Bb4 - A4 - G4 - F#4 - E4 - D4 -',
    MUKHRA,
  )), [[4, 'D4'], [12, 'A4']]); // Ga is reached from Sa along the string, dha from Pa

  // ── the antara, on the bansuri: from Pa through the dark notes to the upper Sa; the bright Ga above it; ma, and the climb
  // C E G over the C chord; the peak, Pa (A5), and home. Tongued where a phrase starts, slurred (~) inside it, a breath after each.
  const A = [
    'A4 - Bb4~ - C5~ - D5~ - - - - - - - - -', //      Gm
    '- - - - . . . . C5 - D5~ - Bb4 - A4~ -', //       Gm
    'D5 - - - F#5 - - - - - - - E5~ - D5~ -', //       D/A
    '- - - - - - - - . . . . D5 - F#5 -', //           D/A
    'G5 - - - - - - - F#5~ - D5 - Bb4 - - -', //       Gm/Bb
    'C5 - - - E5 - - - G5 - - - - - . .', //           C
    'A5! - - - - - - - - - - - G5~ - F#5~ -', //       D    the peak
  ];
  const antara = s.notes(bars(...A, 'E5~ - D5~ - - - - - - - - - . . . .')); // home on the upper Sa
  const antaraOpen = s.notes(bars(...A, 'G5~ - A5~ - - - - - - - - - . . . .')); // the second time it turns back up to Pa and stays open
  // the sitar in the bansuri's breaths: an echo of what was just said, and the pickup
  const antaraFills = s.notes(bars(
    '. . . . . . . . . . . . . . . .',
    '. . . . G4 - Bb4 - . . . . . . . .',
    '. . . . . . . . . . . . . . . .',
    '. . . . . . . . A3 - D4 - F#4 - . .',
    '. . . . . . . . . . . . . . . .',
    '. . . . . . . . . . . . . . . .',
    '. . . . . . . . . . . . . . . .',
    '. . . . . . . . . . . . A3 - D4 -',
  ));
  // the climb: the sitar under the antara in a slow jhala, a chord note on every beat (the chikari fills the sixteenths between)
  const climbComp = s.notes(bars(
    'G4 - - - D4 - - - G4 - - - Bb4 - - -',
    'G4 - - - D4 - - - G4 - - - D4 - - -',
    'A4 - - - F#4 - - - A4 - - - F#4 - - -',
    'A4 - - - F#4 - - - D4 - - - F#4 - - -',
    'Bb4 - - - G4 - - - D4 - - - G4 - - -',
    'C5 - - - G4 - - - E4 - - - G4 - - -',
    'D4 - - - F#4 - - - A4 - - - D4 - - -',
    'D4 - - - A3 - - - D4 - - - A3 - D4 -',
  ), { vel: 0.62 });

  // ── sawal-jawab: question and answer. The sitar rises and stops on ni; the bansuri comes down the same way from the upper Sa
  // to Sa. The sitar asks again, to the upper Sa; the bansuri goes over it to Ga and settles on Pa, open.
  const sawal1 = s.notes(bars('D4 - F#4 - G4 - A4 - - - Bb4 - A4~ - - -', 'G4 - A4 - Bb4 - C5 - - - - - . . . .'));
  const jawab1 = s.notes(bars('D5 - C5~ - Bb4~ - A4~ - - - Bb4 - A4~ - - -', 'G4 - F#4~ - E4~ - D4~ - - - - - . . . .'));
  const sawal2 = s.notes(bars('A4 - - Bb4 - - A4 - G4 - - A4 - - F#4 -', 'G4 - A4 - Bb4 - C5 - D5 - - - . . . .'));
  const jawab2 = s.notes(bars('D5 - F#5 - - - - - E5~ - D5~ - C5 - Bb4~ -', 'A4~ - - - - - - - . . . . . . . .'));
  // the build: the turns shorten once (a bar each, then half a bar each), then both play the tihai together
  const TIHAI2 = ['A3 D4 F#4 - A4 - G4 - F#4! - - - A3 D4 F#4 -', 'A4 - G4 - F#4! - - - A3 D4 F#4 - A4 - G4 -']; // lands on the peak's first Ga
  const buildSitar = s.notes(bars(
    'D4 - F#4 - G4 - A4 - Bb4 - - - A4~ - . .',
    '. . . . . . . . . . . . . . . .',
    'F#4 - G4 - A4 - Bb4 - C5 - - - D5 - . .',
    '. . . . . . . . . . . . . . . .',
    'D4 - F#4 - A4 - . . . . . . . . . .',
    'F#4 - A4 - C5 - . . . . . . . . . .',
    ...TIHAI2,
  ));
  const buildFlute = s.notes(bars(
    '. . . . . . . . . . . . . . . .',
    'D5 - C5~ - Bb4~ - A4~ - G4 - - - F#4~ - . .',
    '. . . . . . . . . . . . . . . .',
    'F#5 - E5~ - D5~ - C5~ - Bb4 - - - A4~ - . .',
    '. . . . . . . . D5 - C5 - A4 - . .',
    '. . . . . . . . F#5 - E5 - D5 - . .',
    'A4 D5 F#5 - A5 - G5 - F#5! - - - A4 D5 F#5 -', // the tihai an octave above the sitar
    'A5 - G5 - F#5! - - - A4 D5 F#5 - A5 - G5 -',
  ));

  // ── the jhala: the gat's notes in their own rhythm, a long note struck again on the beat, and the chikari on every sixteenth
  // the tune leaves free (no glides now: every note is a stroke)
  const J = [
    'F#4! - - - F#4 - G4 - A4! - - - A4 - D4 -',
    'F#4! - - G4 - - A4 - Bb4! - - A4 - - A4 -',
    'F#4! - - - F#4 - G4 - A4! - - - A4 - D4 -',
    'F#4! - - G4 - - A4 - C5! - - Bb4 - - A4 -',
    'D5! - - - D5 - C5 - Bb4! - - - Bb4 - A4 -',
    'Bb4! - - A4 - - G4 - F#4! - - G4 - - G4 -',
    'A4! - - - A4 - G4 - F#4! - - - E4 - D4 -',
    'D4! - - - D4 - - - D4 - - - A3 - D4 -',
  ];
  const jhala = s.notes(bars(...J));
  const jhalaTaan = s.notes(bars(...J.slice(0, 5), TAAN, ...J.slice(6)));
  const jhalaLast = s.notes(bars(J[4], J[5], J[4], J[6])); // the line from the top, twice, and home: into the tihai
  /** The chikari of a jhala: the upper Sa on every sixteenth where `tune` has no stroke of its own. */
  const chikOf = (tune: Pattern, vel = 0.8): Pattern => {
    const taken = new Set(tune.events.map((e) => Math.round(e.t * 4)));
    const b = s.pattern(tune.beats / 4);
    for (let i = 0; i < tune.beats * 4; i++) if (!taken.has(i)) b.note(i / 4, 'D5', 0.2, i % 2 ? vel : vel * 0.85);
    return b.done();
  };
  // the chikari in the gat: a stroke after each long note, two in the rest at the end of each phrase
  const chikGat = s.notes(bars('. . . . D5 . . . . . . . D5 . . .', '. . . . . . . . . . . . . . D5 D5'), { vel: 0.75 });

  // ── the last tihai (bars 116-118): nine notes in fourteen sixteenths, three of rest, three times; the third D is bar 119's
  const PHRASE: [step: number, note: string, len: number][] = [[0, 'F#4', 2], [2, 'G4', 2], [4, 'A4', 2], [6, 'Bb4', 2], [8, 'A4', 1], [9, 'G4', 1], [10, 'F#4', 2], [12, 'E4', 2], [14, 'D4', 3]];
  const t3sitar = s.pattern(3);
  const t3flute = s.pattern(3);
  const t3tabla = s.pattern(3);
  const t3chik = s.pattern(3);
  for (let k = 0; k < 3; k++) {
    for (const [o, n, len] of PHRASE) {
      const step = 17 * k + o;
      if (step >= 48) continue; // the third landing is the last bar's own stroke
      const land = o === 14;
      t3sitar.note(step / 4, n, (len / 4) * 0.9, land ? 1 : 0.85, land ? FLAG.ACCENT : 0);
      t3flute.note(step / 4, s.note(n) + 12, (len / 4) * 0.85, land ? 1 : 0.85, land ? FLAG.ACCENT : 0);
      if (land) t3chik.chord(step / 4, ['D4', 'D5'], 0.5, 0.9);
      if (land) t3tabla.hit(step / 4, 'ge', 1).hit(step / 4, 'na', 1);
      else t3tabla.hit(step / 4, o === 8 || o === 9 ? 'te' : 'na', o === 0 ? 0.9 : 0.7);
    }
  }

  // ── the tanpura: its four strings (Pa, Sa, Sa, low Sa), one a beat, the low Sa on the first; each is left to ring (written a sixteenth
  // long, so the harmony check sees only its stroke: its Pa does ring on under the tune's dha, as on any tanpura)
  const tanpuraBar = s.notes('D2 . . . A2 . . . D3 . . . D3 . . .', { vel: 0.7 });

  // ── harmony: the drone, and the two triads of the raga. Voicings under the tune: the drone has no Pa (dha lies a semitone over
  // it) and no Ga (ma does); G minor lies wholly below the tune, where the tune's Pa and Ga are sevenths over it, not seconds.
  const V: Record<string, string> = { D: '[D3,D4]', Da: '[A3,D4]', DM: '[F#3,A3,D4]', Gm: '[G3,Bb3,D4]', C: '[G3,C4,E4]' };
  /** Chords held for whole bars, one name per bar; the same chord on the next bar is held on, not struck again. */
  const hold = (names: string[]): Pattern => {
    const toks: string[] = [];
    for (let i = 0; i < names.length; ) {
      let j = i;
      while (j < names.length && names[j] === names[i]) j++;
      toks.push(`${V[names[i]]}:${16 * (j - i)}`);
      i = j;
    }
    return s.notes(toks.join(' '), { gate: 1 });
  };
  const GAT_CHORDS = ['D', 'D', 'D', 'D', 'Gm', 'Gm', 'D', 'D']; // I, and iv under the line from the top; bass D D D D G Bb A D
  const ANTARA_CHORDS = ['Gm', 'Gm', 'DM', 'DM', 'Gm', 'C', 'Da', 'Da']; // bass G G A A Bb C D D: it climbs home

  // ── bass: the off-beat roll (psy-bass: the three sixteenths after each kick)
  const rollBar = (n: string): string => `. ${n} ${n} ${n} . ${n} ${n} ${n} . ${n} ${n} ${n} . ${n} ${n} ${n}`;
  const TURN1 = '. D2 D2 D2 . D2 D2 D2 . D2 D2 D2 . D2 A1 D2'; // Pa below, just before the bar line
  const TURN2 = '. D2 D2 D2 . D2 D2 D2 . D2 D2 A1 . C2 C2 D2'; // Pa, ni, Sa: up into the next phrase
  const pedal = s.notes(bars(rollBar('D2'), rollBar('D2'), rollBar('D2'), TURN1, rollBar('D2'), rollBar('D2'), rollBar('D2'), TURN2));
  const gatRoll = s.notes(bars(rollBar('D2'), rollBar('D2'), rollBar('D2'), TURN1, rollBar('G1'), rollBar('Bb1'), rollBar('A1'), TURN2));
  const antaraRoll = s.notes(bars(rollBar('G1'), rollBar('G1'), rollBar('A1'), rollBar('A1'), rollBar('Bb1'), rollBar('C2'), rollBar('D2'), TURN2));
  const lastRoll = s.notes(bars(rollBar('G1'), rollBar('Bb1'), rollBar('C2'), rollBar('A1'))); // under the last line: iv, iv6, bVII, I over Pa

  // ── the 303: Sa, ni and re only, the three notes of the raga that have no neighbour a semitone away, and Pa
  const acidA = s.notes('D2 . D3! D2 C3 D3~ D2 . D2 D2 A2! . C3 D3~ E3 D3!');
  const acidB = s.notes('D2 D3! D2 . C3 C4!~ D3 A2 D2 . E3 D3~ C3 D3 . D2!');
  const acidFlick = s.notes('. . . . . . . . D2 D3! . D2 C3~ D3 E3!~ D3');

  // ── the arp: a figure round the upper Sa over the drone, round the G minor triad over iv
  const arpD = 'D5 A4 D5 E5 D5 A4 C5 D5 E5 D5 A4 D5 C5 A4 D5 A4 | D5 A4 D5 E5 D5 C5 A4 D5 E5 D5 A4 D5 E5 D5 C5 A4';
  const arpG = 'D5 Bb4 D5 G5 D5 Bb4 C5 D5 G5 D5 Bb4 D5 C5 Bb4 D5 G4 | D5 Bb4 D5 G5 D5 C5 Bb4 D5 G5 D5 Bb4 D5 G5 D5 C5 Bb4';
  const arpGat = s.notes(bars(arpD, arpD, arpG, arpD), { vel: 0.7 });

  // ── tabla. dha is ge with na, dhin is ge with tin. Tintal, sixteen beats: dha dhin dhin dha | dha dhin dhin dha | dha tin tin
  // ta | ta dhin dhin dha: in the third group the low drum is silent (khali), and it comes back for the fourth.
  const tab = (lanes: Record<string, string>): Pattern => s.drums(lanes);
  // a beat of the cycle is a beat of the bar: a cycle is four bars
  const tintal = tab({
    ge: 'X...x...x...x...|x...x...x...x...|x...............|....x...x...x...',
    na: 'X...........x...|x...........x...|x...........x...|x...........x...',
    tin: '....x...x.......|....x...x.......|....x...x.......|....x...x.......',
    te: '..g...g...g...g.|..g...g...g...g.|..g...g...g..gg.|..g...g...g...gg',
  });
  // twice as fast (dugun): a beat of the cycle is an eighth, a cycle is two bars
  const tintal2 = tab({
    ge: 'X.g.g.x.x.g.g.x.|x.........g.g.x.',
    na: 'X.....x.x.....x.|x.....x.x.....x.',
    tin: '..x.x.....x.x...|..x.x.....x.x...',
    te: '.g.g.g.g.g.g.g.g|.g.g.g.g.g.g.g.g',
  });
  // keherwa under the antara: lighter, eight beats (dha ge na ti | na ka dhi na)
  const keherwa = tab({ ge: 'x.x.........x...', ka: '..........x.....', na: 'x...x...x.....x.', tin: '......x.....x...', te: '.g.g...g.g.g...g' });
  // the jhala's rela: na and te in a stream of sixteenths, the low drum across it in threes
  const rela = tab({
    ge: 'x..x..x...x..x..|x..x..x..x..x.x.',
    na: 'X.x.x.x.X.x.x.x.|X.x.x.x.X.x.x.x.',
    te: '.x.x.x.x.x.x.x.x|.x.x.x.x.x.x.x.x',
  });
  // the alap's pulse (bars 4-8): the small drum's open stroke on the one, a soft low stroke, taps; a run of taps into the gat
  const alapTabla = tab({
    tun: 'x...............|x...............|x...............|x...............',
    ge: '5...............|5...............|5.......4.......|5...............',
    na: '........5.......|........5.......|........5...5...|........5.......',
    te: '....g.......g...|....g.......g.g.|....g.......g...|....g...3.4.5678',
  });
  const tihai1Tabla = tab({ na: '6.6.X.6.6.X.6.6.', ge: '....6.....6.....' }); // with the sitar's Pa Sa Ga
  const tihai2Tabla = tab({ na: '666.6.6.X...666.|6.6.X...666.6.6.', ge: '........6.......|....6...........' });
  const fillTabla = tab({ te: 'xx....xx....xx..', na: '..x.X...x.X...x.', ge: '....x.....x.....' }); // tirakita dha, three times: a tihai of the drum alone
  const relaBuild = tab({ na: '5.5.5.5.6.6.6.6.|7.7.7.7.8.8.8.8.', te: '.3.3.3.3.4.4.4.4|.5.5.5.5.6.6.6.6', ge: 'x.......x.......|x.....x.....x...' });

  // ── drums of the engine
  const four = s.hits('X...X...X...X...');
  const fourEnd = s.hits('X...X...X.......'); // the last beat left out: a breath before a new section
  const offHat = s.hits('..o...o...o...o.');
  const offHatAcc = s.hits('..O...o...O...o.');
  const tick = s.hits('.x.x.x.x.x.x.x.x');
  const tickG = s.hits('.x.g.x.g.x.g.x.g');
  const shake = s.hits('xgxgxgxgxgxgxgxg');
  const backbeat = s.hits('....X.......X...');

  // ── frames: what the melodic voices play over a whole section, so that the counter-lines can be cleared against them
  const sitarRoll = hook.then(hookTaan);
  const sitarPeak = hook.then(hookTaan);
  const flutePeak = s.silence(8).then(hookFlute);
  const sitarJhala = jhala.then(jhalaTaan);
  const fluteJhala = s.silence(8).then(hookFlutePlain);
  const acidPhrase = s.silence(2).then(acidFlick, acidA, s.silence(2), acidFlick, acidB); // squelches at the ends of the phrases
  const acidRun = acidA.then(acidB, acidA, acidB, s.silence(3), acidB); // a line through the drone bars, silent under iv

  // ── arrangement ──────────────────────────────────────────────────────────────────────────────────────────────────
  // alap: the sitar alone over the tanpura and a low Sa; the tabla's pulse from bar 4
  sitar.play(alap, S.alap);
  tanpura.play(tanpuraBar, S.alap);
  drone.note(S.alap.bar, 'D2', 32, 0.7);
  pad.play(hold(rep('D', 8)), S.alap);
  tabla.play(alapTabla, S.alap.bar + 4, 4);
  shaker.play(shake, S.alap.bar + 4, 4);
  swell.note(S.alap.end - 1, 'A3', 4, 0.8);

  // gat: the tune, over tintal (two cycles). The roll creeps in under the second cycle; bar 15 is the lights: the tihai, alone
  sitar.play(hookLights, S.gat);
  chik.play(chikGat, S.gat.bar, 7);
  tanpura.play(tanpuraBar, S.gat.bar, 7);
  drone.note(S.gat.bar, 'D2', 28, 0.7);
  pad.play(hold(rep('D', 7)), S.gat.bar, 7);
  tabla.play(tintal, S.gat.bar, 7);
  tabla.play(tihai1Tabla, S.gat.end - 1, 1);
  shaker.play(shake, S.gat.bar, 7);
  bass.play(pedal, S.gat.bar + 4, 3);
  chat.play(tickG, S.gat.bar + 4, 3);
  riser.hit(S.gat.bar + 4, '', 0.8, 0, 16);
  swell.note(S.gat.end - 1, 'A3', 4, 0.9);

  // roll: the release. The kick and the roll, the tabla twice as fast, the gat twice (the second time with the taan and the 303)
  boom.hit(S.roll.bar, '', 1);
  for (const b of [S.roll.bar, S.roll.bar + 8]) crash.hit(b, '', 1);
  kick.play(four, S.roll.bar, S.roll.bars - 1);
  kick.play(fourEnd, S.roll.end - 1, 1);
  bass.play(pedal, S.roll);
  tabla.play(tintal2, S.roll.bar, S.roll.bars - 1);
  tabla.play(fillTabla, S.roll.end - 1, 1);
  sitar.play(sitarRoll, S.roll);
  chik.play(chikGat, S.roll);
  tanpura.play(tanpuraBar, S.roll.bar, 8);
  pad.play(hold(rep('D', 16)), S.roll);
  chat.play(tick, S.roll);
  ohat.play(offHat, S.roll);
  shaker.play(shake, S.roll.bar + 8, 8);
  acid.play(clear(acidPhrase, [hookTaan], true), S.roll.bar + 8, 8);
  swell.note(S.roll.end - 1, 'A3', 4, 0.8);

  // antara: the bansuri's theme, twice, over the bass that climbs home; the sitar in its breaths
  boom.hit(S.antara.bar, '', 0.8);
  for (const b of [S.antara.bar, S.antara.bar + 8]) crash.hit(b, '', 0.9);
  kick.play(four, S.antara.bar, S.antara.bars - 1);
  kick.play(s.hits('X...X...........'), S.antara.end - 1, 1);
  bass.play(antaraRoll, S.antara.bar, S.antara.bars - 0.5);
  tabla.play(keherwa, S.antara.bar, S.antara.bars - 1);
  tabla.play(fillTabla, S.antara.end - 1, 1);
  flute.play(antara.then(antaraOpen), S.antara);
  sitar.play(antaraFills, S.antara.bar, S.antara.bars - 1);
  pad.play(hold(ANTARA_CHORDS), S.antara);
  chat.play(tick, S.antara.bar, S.antara.bars - 0.5);
  ohat.play(offHatAcc, S.antara.bar, S.antara.bars - 0.5);
  shaker.play(shake, S.antara.bar + 8, 7.5);
  clap.play(backbeat, S.antara.bar + 8, 7.5);
  acid.play(acidFlick, S.antara.bar + 7, 1);
  down.hit(S.antara.end - 0.5, '', 0.8, 0, 6);

  // sawal: the break. No kick: the tabla's slow cycle, the tanpura and the low Sa; the sitar asks, the bansuri answers
  sitar.play(sawal1.then(s.silence(2), sawal2), S.sawal.bar, 6);
  flute.play(s.silence(2).then(jawab1, s.silence(2), jawab2), S.sawal);
  tabla.play(tintal, S.sawal);
  tanpura.play(tanpuraBar, S.sawal.bar, S.sawal.bars + S.build.bars - 2);
  drone.note(S.sawal.bar, 'D2', 32, 0.7);
  pad.play(hold(rep('D', 14)), S.sawal.bar, 14);
  shaker.play(shake, S.sawal.bar + 4, 4);

  // build: the turns shorten once, the roll comes back from far away, the tabla doubles and runs; then the tihai, together
  sitar.play(buildSitar, S.build);
  flute.play(buildFlute, S.build);
  tabla.play(tintal2, S.build.bar, 4);
  tabla.play(relaBuild, S.build.bar + 4, 2);
  tabla.play(tihai2Tabla, S.build.end - 2, 2);
  bass.play(pedal, S.build.bar, 6);
  chat.play(tickG, S.build.bar, 6);
  shaker.play(shake, S.build.bar, 6);
  riser.hit(S.build.bar, '', 0.7, 0, 32);
  swell.note(S.build.end - 1, 'A3', 4, 0.7);

  // peak: the gat over I and iv, the full engine; the second time the bansuri plays it too, and the arp turns round the upper Sa
  boom.hit(S.peak.bar, '', 1);
  for (const b of [S.peak.bar, S.peak.bar + 8]) crash.hit(b, '', 1);
  kick.play(four, S.peak.bar, S.peak.bars - 1);
  kick.play(fourEnd, S.peak.end - 1, 1);
  bass.play(gatRoll, S.peak);
  tabla.play(tintal2, S.peak.bar, S.peak.bars - 1);
  tabla.play(fillTabla, S.peak.end - 1, 1);
  sitar.play(sitarPeak, S.peak);
  flute.play(flutePeak, S.peak);
  chik.play(chikGat, S.peak);
  pad.play(hold([...GAT_CHORDS, ...GAT_CHORDS]), S.peak);
  chat.play(tick, S.peak);
  ohat.play(offHatAcc, S.peak);
  shaker.play(shake, S.peak);
  clap.play(backbeat, S.peak);
  arp.play(clear(s.silence(8).then(arpGat), [sitarPeak, flutePeak]), S.peak);
  acid.play(clear(acidPhrase.then(acidPhrase), [sitarPeak, flutePeak], true), S.peak);
  swell.note(S.peak.end - 1, 'A3', 4, 0.8);

  // climb: the antara again; under it the sitar's slow jhala, a chord note on each beat and the chikari between
  const climbChik = chikOf(climbComp, 0.6);
  boom.hit(S.climb.bar, '', 0.8);
  for (const b of [S.climb.bar, S.climb.bar + 8]) crash.hit(b, '', 0.9);
  kick.play(four, S.climb.bar, S.climb.bars - 4);
  bass.play(antaraRoll, S.climb.bar, S.climb.bars - 1);
  tabla.play(keherwa, S.climb.bar, 8);
  tabla.play(tintal2, S.climb.bar + 8, 4);
  tabla.play(relaBuild, S.climb.end - 4, 2);
  tabla.play(relaBuild.slice(4, 8), S.climb.end - 2, 1);
  tabla.play(fillTabla, S.climb.end - 1, 1);
  flute.play(antara.then(antara), S.climb);
  sitar.play(clear(climbComp, [antara]), S.climb.bar, S.climb.bars - 1);
  chik.play(climbChik, S.climb.bar, S.climb.bars - 1);
  pad.play(hold([...ANTARA_CHORDS, ...ANTARA_CHORDS]), S.climb);
  chat.play(tick, S.climb.bar, S.climb.bars - 1);
  ohat.play(offHat, S.climb.bar + 8, 4);
  shaker.play(shake, S.climb.bar + 8, 7);
  riser.hit(S.climb.end - 4, '', 0.7, 0, 16);
  swell.note(S.climb.end - 1, 'A3', 4, 0.8);

  // jhala: the fast climax. The gat's notes between the chikari's strokes, the tabla's rela; the bansuri's unison at 104
  boom.hit(S.jhala.bar, '', 1);
  for (const b of [S.jhala.bar, S.jhala.bar + 8]) crash.hit(b, '', 1);
  kick.play(four, S.jhala);
  bass.play(gatRoll, S.jhala);
  tabla.play(rela, S.jhala);
  sitar.play(sitarJhala, S.jhala);
  chik.play(chikOf(sitarJhala), S.jhala);
  flute.play(fluteJhala, S.jhala);
  pad.play(hold([...GAT_CHORDS, ...GAT_CHORDS]), S.jhala);
  chat.play(tick, S.jhala);
  ohat.play(offHatAcc, S.jhala);
  shaker.play(shake, S.jhala);
  clap.play(backbeat, S.jhala);
  arp.play(clear(s.silence(8).then(arpGat), [sitarJhala, fluteJhala]), S.jhala);
  acid.play(clear(acidRun.then(acidRun), [sitarJhala, fluteJhala], true), S.jhala);

  // tihai: the line from the top twice more, over a bass that rises to Pa; then the tihai (116-118) over the kick and the roll
  // alone, and its third D on the first beat of the last bar, with everything
  const T = S.tihai.bar;
  crash.hit(T, '', 1);
  kick.play(four, T, 7);
  bass.play(lastRoll, T, 4);
  bass.play(s.notes(rollBar('D2')), T + 4, 3);
  tabla.play(rela, T, 4);
  sitar.play(jhalaLast, T, 4);
  chik.play(chikOf(jhalaLast), T, 4);
  flute.play(s.notes(bars(H[4], 'Bb4 - - A4 - - G4 - F#4 - - G4~ - - - -', H[4], H[6])), T, 4);
  pad.play(hold(['Gm', 'Gm', 'C', 'Da']), T, 4);
  chat.play(tick, T, 4);
  ohat.play(offHatAcc, T, 4);
  shaker.play(shake, T, 4);
  clap.play(backbeat, T, 4);
  sitar.play(t3sitar.done(), T + 4, 3);
  flute.play(t3flute.done(), T + 4, 3);
  tabla.play(t3tabla.done(), T + 4, 3);
  chik.play(t3chik.done(), T + 4, 3);
  riser.hit(T + 4, '', 1, 0, 12);
  swell.note(T + 6, 'A3', 4, 1);
  // the last bar: Sa
  const END = S.tihai.end - 1;
  kick.hit(END, '', 1);
  boom.hit(END, '', 1);
  crash.hit(END, '', 1);
  tabla.play(tab({ ge: 'X...............', na: 'X...............', tun: 'X...............' }), END, 1);
  sitar.note(END, 'D4', 4, 1, FLAG.ACCENT | FLAG.RING);
  chik.play(s.notes('[D4,D5]!:4 . . . . . . . . . . . .'), END, 1);
  flute.note(END, 'D5', 2.5, 0.9);
  tanpura.play(s.notes('[D2,A2,D3]:4 . . . . . . . . . . . .', { vel: 0.9 }), END, 1);
  drone.note(END, 'D2', 3, 0.8);
  pad.play(hold(['DM']), END, 1);

  // ── automation ───────────────────────────────────────────────────────────────────────────────────────────────────
  // the tabla owns the bottom where there is no kick; under the kick it is high-passed (its low drum keeps its bend, not its weight)
  tabla.auto('mix.hp', [[0, 30], [S.roll.bar, 130, 'step'], [S.sawal.bar, 30, 'step'], [S.peak.bar, 130, 'step'], [S.climb.end - 4, 30, 'step'], [S.jhala.bar, 130, 'step']]);
  // the soloist a little forward where there is little round it
  sitar.auto('mix.gain', [[0, 3], [S.gat.bar, 1.5, 'step'], [S.roll.bar, 0.5, 'step'], [S.sawal.bar, 1.5, 'step'], [S.build.end - 2, 0, 'step'], [S.peak.bar, 0.5, 'step']]);
  tabla.auto('mix.gain', [[0, -7], [S.roll.bar, -8.5, 'step'], [S.sawal.bar, -7, 'step'], [S.peak.bar, -8.5, 'step']]);
  // the roll creeps in under the gat and under the build
  bass.auto('mix.hp', [[S.gat.bar + 4, 500], [S.gat.end - 1, 120, 'exp'], [S.roll.bar, 20, 'step'], [S.build.bar, 600, 'step'], [S.build.end - 2, 100, 'exp'], [S.peak.bar, 20, 'step'], [S.climb.end - 4, 20], [S.climb.end - 1, 500, 'exp'], [S.jhala.bar, 20, 'step']]);
  bass.auto('mix.gain', [[S.gat.bar + 4, -14], [S.gat.end - 1, -8], [S.roll.bar, -6, 'step'], [S.build.bar, -13, 'step'], [S.build.end - 2, -8], [S.peak.bar, -6, 'step']]);
  // the pad: a still drone in the quiet places, gated in the grooves
  pad.auto('fx.gate.depth', [[0, 0], [S.roll.bar, 0.9, 'step'], [S.antara.bar, 0.6, 'step'], [S.sawal.bar, 0, 'step'], [S.peak.bar, 0.9, 'step'], [S.climb.bar, 0.6, 'step'], [S.jhala.bar, 1, 'step'], [END, 0, 'step']]);
  pad.auto('mix.gain', [[0, -8], [S.roll.bar, -9, 'step'], [S.sawal.bar, -8, 'step'], [S.peak.bar, -9, 'step'], [END, -8, 'step']]);
  // the 303 brightens through the song
  acid.auto('cutoff', [[S.roll.bar + 8, 500], [S.roll.end, 1100, 'exp'], [S.peak.bar, 800, 'step'], [S.peak.end, 1600, 'exp'], [S.jhala.bar, 1000, 'step'], [S.jhala.end, 2200, 'exp']]);
  arp.auto('fx.filter.cutoff', [[S.peak.bar + 8, 900], [S.peak.end, 2800, 'exp'], [S.jhala.bar, 1200, 'step'], [S.jhala.end, 3600, 'exp']]);
  // the bansuri's slides: long in the slow places (the preset), a finger's change where it plays the gat with the sitar
  flute.auto('glide', [[0, 0.25], [S.build.bar, 0.12, 'step'], [S.peak.bar, 0.09, 'step'], [S.climb.bar, 0.25, 'step'], [S.jhala.bar, 0.09, 'step']]);
  // two throws of the delay: the sitar's last Sa before the antara, the bansuri's open Pa before the break
  sitar.auto('mix.delay', [[S.roll.end - 1.25, 0.12], [S.roll.end - 1.25, 0.6, 'step'], [S.roll.end - 0.5, 0.12, 'step']]);
  flute.auto('mix.delay', [[S.antara.end - 1, 0.16], [S.antara.end - 1, 0.55, 'step'], [S.sawal.bar, 0.16, 'step']]);
  // a longer room for the break
  s.auto('reverb.time', [[S.antara.end - 1, 2.8], [S.sawal.bar, 4, 'smooth'], [S.build.end - 1, 3.6], [S.peak.bar, 2.8, 'step']]);

  // ── mix ──────────────────────────────────────────────────────────────────────────────────────────────────────────
  s.setReverb({ time: 2.8, return: -9, lowCut: 200 });
  s.setDelay({ time: '1/8.', feedback: 0.35, return: -10 });
  s.setSidechain({ release: 0.1 });
  s.setMaster({ trim: TRIM });
});
