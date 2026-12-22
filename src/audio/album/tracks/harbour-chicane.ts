// Harbour Chicane: instrumental surf punk for Xeno-Racer Vol. 1, side B. 184 BPM, A phrygian dominant (A Bb C# D E F G), the scale of
// the Mediterranean, with its lowered second and the augmented second from Bb up to C#. Porto Vela: a floodlit street circuit through a
// harbour town, a chicane over the kerbs, a 660 m quay straight along the water.
//
// The idea: the hook is the chicane. Three stabs by the whole band, left, right, left: the chords zigzag A, Bb, A (I, bII, I), the lead
// leaps up a sixth and down a third (A4, F5, C#5) and a second guitar leaps the other way (E5, Bb4, E5), so the top note changes sides
// with every stab. Then a beat where the band is gone (the brake) and a bar of tremolo-picked sixteenths bursts out of it. The eight bars
// climb the scale to Bb5, the lowered second on top, and come down it to three more stabs. The verses are surf: a low, twangy lead that
// tremolo-picks a tune made of short-short-long (up the A triad, then D, Bb and the augmented second up to C#), over a tresillo (3+3+2)
// in the palm mutes and the floor tom, and a bass that walks the triads. The quay straight opens everything up: the hook's last A resolves
// to D minor, the chords ring and last two bars each (Dm, Bb, Gm, A), the beat does not stop any more, the lead leaves the tremolo and
// sings long notes in octaves with the second guitar, and the second time every leap is wider, up to D6. Then the straight is taken flat
// out (one chord a bar, tremolo arpeggios, a run up the scale) until the band brakes on one stab and the lead falls down the whole scale
// alone, from C#6 to A3. A tom break with the walking bass, a tremolo glissando up (the reverse of the dive that opens the song), the hook
// twice, the second time over the top (D6, C#6, Bb5: the augmented second at the peak), and the scale goes on down through the outro to
// three last stabs, a ringing A major chord and the dive.
//
// Harmony: verse  A | Bb A | A | Bb A | Gm | A | Bb | A   (power chords: the lead and the bass say major or minor)
//          hook   A Bb A | A Bb A | Bb Gm Bb | Bb Gm Bb A | A Bb A | A Bb Gm A | Bb | A Bb A   (the band follows the lead's line)
//          quay   Dm | Dm | Bb | Bb | Gm | Gm | A | A   (iv, bII, bvii, I: every chord of it is in the scale), then one bar each
// Form (112 bars, 2:30): dive 2, hook 8, verse 16, hook 8, verse 16, hook 8, quay 16, run 8, brake 8, final 16 (the hook twice), outro 6.
// CLASH=1 is clean: no clash is meant.
//
// The lead is not the album's high-gain lead guitar. Measured on a tremolo of sixteenths at 184 BPM (the level from one pick down to the
// lowest point before the next): `lead-guitar` at its own amp gain of 0.8 leaves 1 to 3 dB, a buzz in which the picking is lost;
// `clean-guitar` 14 dB, but a held note of it is 17 dB down after a second. This one (the clean preset's 2x12 cabinet, picked near the
// bridge on the bridge pickup, amp gain 0.42) leaves 8.5 dB, and has a reverb of its own as an insert (the drip). For the long notes of the
// quay the amp is turned up to 0.68 (a held note then loses 5 dB in that second, not 13) and the fader down by the 3 dB that adds.
//
// Probe: ALBUM=1 ONLY=harbour-chicane AUTOTRIM=1 SPEC=1 CLASH=1 npx vitest run tests/probes/album-render.test.ts
import { defineTrack, fx } from '../song';
import type { GuitarOpts, Pattern } from '../song';

// ── vocabulary ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
const rep = (tok: string, n: number): string => Array(n).fill(tok).join(' ');
/**
 * Tremolo picking on a sixteenth-note grid: 'E5:4 F5~:8 .' is four picks of E5, eight of F5 (the first one scooped) and a rest. The
 * first pick of every note is hard, the others lighter, so that the tune stands out of the tremolo.
 */
const T = (text: string): string =>
  text
    .split(/\s+/)
    .map((tok) => {
      if (tok === '.') return '.';
      const [name, n] = tok.split(':');
      const slide = name.endsWith('~');
      const note = slide ? name.slice(0, -1) : name;
      const count = Number(n ?? 1);
      return count > 1 ? `${note}!${slide ? '~' : ''} ${rep(`${note}@0.7`, count - 1)}` : `${note}!${slide ? '~' : ''}`;
    })
    .join(' ');

const PC: Record<string, string> = { A: '[A2,E3,A3]', Bb: '[Bb2,F3,Bb3]', G: '[G2,D3,G3]', D: '[D3,A3,D4]' }; // power chords
const FULL: Record<string, string> = { D: '[D3,A3,D4,F4,A4]', Bb: '[Bb2,F3,Bb3,D4,F4]', G: '[G2,D3,G3,Bb3,D4]', A: '[A2,E3,A3,C#4,E4]' }; // Dm, Bb, Gm, A
const CHANK: Record<string, string> = { A: '[E4,A4,C#5]', Bb: '[F4,Bb4,D5]', G: '[D4,G4,Bb4]' }; // the up-stroke on the top strings
const LOW: Record<string, string> = { A: 'A1', Bb: 'Bb1', G: 'G1', D: 'D2' };
/** Eight eighths from 1, 2, 4 or 8 names: each name fills an equal share of the bar. */
const spread = (cs: string[]): string[] => Array.from({ length: 8 }, (_, i) => cs[Math.floor((i * cs.length) / 8)]);

// rhythm guitar bars (eighth-note grid: 8 steps a bar)
/** The verse riff: palm mutes with open accents on the tresillo (3+3+2); `b` is the chord of the second half of the bar. */
const tres = (a: string, b = a): string => `${PC[a]}! ${PC[a]}{pm} ${PC[a]}{pm} ${PC[a]}! ${PC[b]}{pm} ${PC[b]}{pm} ${PC[b]}! ${PC[b]}{pm}`;
/** Open eighths, the first one accented. */
const open = (...cs: string[]): string => spread(cs).map((c, i) => `${PC[c]}${i === 0 ? '!' : ''}`).join(' ');
/** The chicane: three stabs on beats 1, 2 and 3, nothing on beat 4. */
const stab = (a: string, b: string, c: string): string => `${PC[a]}! . ${PC[b]}! . ${PC[c]}! . . .`;
/** One strum that rings for the bar. */
const ring = (c: string): string => `${PC[c]}!{ring}:8`;
/** Short up-strokes on the off-beats (the second guitar of the second verse). */
const chank = (a: string, b = a): string => spread([a, b]).map((c) => `. ${CHANK[c]}'{up}`).filter((_, i) => i % 2 === 0).join(' ');
/** The third guitar on the quay: the full chord, down on beat 1 and up on beat 3, left ringing. */
const chime = (c: string): string => `${FULL[c]}!{ring}:4 ${FULL[c]}{ring,up}:4`;

// bass bars (eighth-note grid)
const bOpen = (...cs: string[]): string => spread(cs).map((c, i) => `${LOW[c]}${i === 0 ? '!' : ''}`).join(' ');
const bStab = (a: string, b: string, c: string, fill = '. .'): string => `${LOW[a]}! . ${LOW[b]}! . ${LOW[c]}! . ${fill}`;
/** The walking bass of the verses: root, third and fifth of each chord, every note twice. */
const WALK: Record<string, string> = {
  A: 'A1! A1 C#2 C#2 E2 E2 C#2 C#2',
  'A*': 'A1! A1 E2 E2 C#2 C#2 E2 E2',
  'Bb A': 'Bb1! Bb1 D2 D2 A1! A1 C#2 E2',
  G: 'G1! G1 Bb1 Bb1 D2 D2 Bb1 Bb1',
  Bb: 'Bb1! Bb1 D2 D2 F2 F2 D2 D2',
};
const VERSE = ['A', 'Bb A', 'A*', 'Bb A', 'G', 'A', 'Bb', 'A*'];
/** The verse riff of one chart entry. */
const riff = (c: string): string => (c === 'Bb A' ? tres('Bb', 'A') : tres(c.replace('*', '')));

// the lead: a clean amp turned up to the edge, picked near the bridge, the clean preset's 2x12 cabinet
const SURF: GuitarOpts = { preset: 'clean-guitar', level: 0, gain: 0.42, boost: 0.22, treble: 3, presence: 2, mid: 1.5, pickPos: 0.1, pickup: 0.1, pickHard: 0.85, bright: 0.75, sag: 0.3, vibrato: 0.3, vibratoDelay: 0.22 };

export default defineTrack({ id: 'harbour-chicane', title: 'Harbour Chicane', genre: 'Punk', bpm: 184, bars: 112, tail: 4, album: 1, side: 'B', track: 2 }, (s) => {
  s.key('A', 'phrygian dominant');
  const S = s.sections({ dive: 2, hook1: 8, verse1: 16, hook2: 8, verse2: 16, hook3: 8, quay: 16, run: 8, brake: 8, final: 16, outro: 6 });

  // ── the band ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
  const kit = s.acousticKit({ preset: 'punk-kit', tomDecay: 1.15, room: 0.4 }, { gain: -7, reverb: 0.06 });
  const gtrL = s.guitar('punk-guitar-L', { name: 'gtrL', gain: -4, hp: 100, eqMid: -1.5, eqMidFreq: 300, eqMidQ: 0.8 });
  const gtrR = s.guitar('punk-guitar-R', { name: 'gtrR', gain: -4, hp: 100, eqMid: -1.5, eqMidFreq: 300, eqMidQ: 0.8 });
  const bass = s.bassGuitar('punk-bass', { gain: -5 });
  const lead = s.guitar(SURF, { name: 'lead', gain: -4, hp: 140, reverb: 0.1, delay: 0.06, fx: [fx.reverb({ time: 1.9, damp: 0.3, preDelay: 0.025, mix: 0.4 })] });
  const harm = s.guitar({ ...SURF, treble: 4, mid: 1, pickPos: 0.12, vibratoRate: 5.1 }, { name: 'harm', gain: -6.5, pan: 0.3, hp: 140, reverb: 0.3, delay: 0.05 });
  const third = s.guitar({ preset: 'crunch-guitar', width: 0.7 }, { name: 'third', gain: -9, hp: 180 });
  const gtrs = [gtrL, gtrR];
  kit.groove({ humanize: { time: 3, vel: 0.07 } });
  bass.groove({ humanize: { time: 2, vel: 0.05 } });
  lead.groove({ humanize: { time: 3, vel: 0.05 } });
  harm.groove({ humanize: { time: 5, vel: 0.05 } });

  const g = (bars: string[], gate = 1): Pattern => s.notes(bars.join(' | '), { res: 2, gate });
  const g16 = (bars: string[], gate = 0.9): Pattern => s.notes(bars.join(' | '), { res: 4, gate });
  const D = (lanes: Record<string, string>): Pattern => s.drums(lanes);
  /** Places one bar of drums per entry. */
  const bars = (at: number, list: Pattern[]): void => list.forEach((p, i) => kit.play(p, at + i, 1));
  const crash = (bar: number, v = 1, second = false): void => {
    kit.hit(bar, 'crash', v);
    if (second) kit.hit(bar, 'crash2', v * 0.85);
  };

  // ── the dive: the lead alone, tremolo-picked, sliding down an octave (E4 to E3, the dominant) into the first stab ───────────────
  const dive = g16([T('E3:16'), `${T('E3:12')} . . . .`]).vel((e, i) => Math.min(1, 0.55 + 0.016 * i + (e.v > 0.9 ? 0.1 : 0)));
  lead.play(dive, S.dive);
  lead.auto('bend', [[0, 12], [1.7, 0], [S.dive.end, 0]]);
  kit.play(D({ tomLo: '........4.5.6.7.', snare: '............5678' }), S.dive.bar + 1, 1);

  // ── the hook: the chicane ──────────────────────────────────────────────────────────────────────────────────────────────────
  // rhythm guitars and bass: three stabs, then eighths that follow the lead's line from chord to chord
  const hookGtr = g([
    stab('A', 'Bb', 'A'), open('A', 'Bb', 'A', 'A'), stab('Bb', 'G', 'Bb'), open('Bb', 'G', 'Bb', 'A'),
    stab('A', 'Bb', 'A'), open('A', 'Bb', 'G', 'A'), open('Bb'), stab('A', 'Bb', 'A'),
  ], 0.9);
  // from the third hook on, the bass walks through the brakes alone: two eighths up the next chord
  const hookBassOf = (fillA: string, fillBb: string): Pattern => g([
    bStab('A', 'Bb', 'A', fillA), bOpen('A', 'Bb', 'A', 'A'), bStab('Bb', 'G', 'Bb', fillBb), bOpen('Bb', 'G', 'Bb', 'A'),
    bStab('A', 'Bb', 'A', fillA), bOpen('A', 'Bb', 'G', 'A'), bOpen('Bb'), bStab('A', 'Bb', 'A'),
  ], 0.9);
  const hookBass = hookBassOf('. .', '. .');
  const hookBassWalk = hookBassOf('C#2 E2', 'D2 F2');
  // the lead: up a sixth, down a third, the burst; the same a step higher; again, and up the scale to Bb5; down it to three stabs
  const STABS_A = 'A4!:2 . . F5!~:2 . . C#5!:2 . . . . . .';
  const hookBars = [
    STABS_A, T('E5:4 F5:4 E5:4 D5:2 C#5:2'), 'Bb4!:2 . . G5!~:2 . . D5!:2 . . . . . .', T('F5:4 G5:4 F5:4 E5:2 D5:2'),
    STABS_A, T('E5:4 F5:4 G5:4 A5:4'), 'Bb5!~:6 A5:2 G5:4 F5:4', 'E5!:2 . . D5!:2 . . C#5!:2 . . . . . .',
  ];
  const hookLead = g16(hookBars);
  // the second guitar: the stabs in contrary motion (down and up again while the lead goes up and down), the bursts an octave below
  const HARM_A = 'E5!:2 . . Bb4!:2 . . E5!:2 . . . . . .';
  const hookHarmBars = [
    HARM_A, T('E4:4 F4:4 E4:4 D4:2 C#4:2'), 'F5!:2 . . Bb4!:2 . . F5!:2 . . . . . .', T('F4:4 G4:4 F4:4 E4:2 D4:2'),
    HARM_A, T('E4:4 F4:4 G4:4 A4:4'), 'F5!:8 D5:4 Bb4:4', 'C#5!:2 . . F5!~:2 . . A4!:2 . . . . . .',
  ];
  const hookHarm = g16(hookHarmBars);
  // the last pass goes over the top: D6, and the augmented second C#6 to Bb5 at the peak; the scale goes on down into the outro
  const lastLead = g16([...hookBars.slice(0, 6), 'D6!~:6 C#6:2 Bb5:4 A5:4', 'G5!:2 . . F5!:2 . . E5!:2 . . . . . .']);
  const lastHarm = g16([...hookHarmBars.slice(0, 6), 'F5!:8 D5:8', 'E5!:2 . . Bb4!:2 . . C#5!:2 . . . . . .']);

  for (const at of [S.hook1.bar, S.hook2.bar, S.hook3.bar, S.final.bar, S.final.bar + 8]) {
    for (const gt of gtrs) gt.play(hookGtr, at, 8);
    bass.play(at < S.hook3.bar ? hookBass : hookBassWalk, at, 8);
  }
  lead.play(hookLead, S.hook1);
  lead.play(hookLead, S.hook2);
  lead.play(hookLead, S.hook3);
  lead.play(hookLead, S.final.bar, 8);
  lead.play(lastLead, S.final.bar + 8, 8);
  harm.play(hookHarm, S.hook2);
  harm.play(hookHarm, S.hook3);
  harm.play(hookHarm, S.final.bar, 8);
  harm.play(lastHarm, S.final.bar + 8, 8);

  // ── verses: the tune tremolo-picked low, over the tresillo and the walking bass ────────────────────────────────────────────────
  const verseGtr = g([...VERSE.map(riff), ...VERSE.slice(0, 6).map(riff), open('Bb'), `${PC.A}!:2 . . . . . .`], 0.9);
  const verseBass = g([...VERSE.map((c) => WALK[c]), ...VERSE.slice(0, 6).map((c) => WALK[c]), bOpen('Bb'), 'A1!:2 . . . . . .'], 0.9);
  // short-short-long: up the triad to the fifth; D, Bb and the augmented second up to C#; the second phrase reaches the seventh and leans
  // on F to E; the third climbs G minor to Bb4 and steps down to the tonic; the fourth falls through the Bb chord to C# and A
  const tune = [
    T('A3:4 C#4:4 E4:8'), `${T('D4:4 Bb3:4 C#4:6')} . .`, T('A3:4 C#4:4 E4:4 G4:4'), `${T('F4:8 E4:6')} . .`,
    T('D4:4 G4:4 Bb4:8'), T('A4:8 G4:4 E4:4'), T('F4:4 D4:4 Bb3:8'), `${T('C#4:8 A3:4')} . . . .`,
  ];
  // the second time the tune does not come down: it climbs the A triad into the hook's octave and holds F5 over Bb until the stop
  const climb = [T('D4:4 G4:4 Bb4:8'), T('A4:4 C#5:4 E5:8'), T('F5:16'), 'E5!:2 . . . . . . . . . . . . . .'];
  const verseLead = g16([...tune, ...tune.slice(0, 4), ...climb]);
  // verse 2 scoops into its long notes
  const tune2 = [
    T('A3:4 C#4:4 E4~:8'), `${T('D4:4 Bb3:4 C#4~:6')} . .`, T('A3:4 C#4:4 E4:4 G4~:4'), `${T('F4~:8 E4:6')} . .`,
    T('D4:4 G4:4 Bb4~:8'), T('A4:8 G4:4 E4:4'), T('F4:4 D4:4 Bb3:8'), `${T('C#4~:8 A3:4')} . . . .`,
  ];
  const verseLead2 = g16([...tune2, ...tune2.slice(0, 4), ...climb]);
  // and in its second half the second guitar doubles the tune an octave above, then holds the tonic and the lowered second on top
  const verseHarm = g16([T('A4:4 C#5:4 E5:8'), `${T('D5:4 Bb4:4 C#5:6')} . .`, T('A4:4 C#5:4 E5:4 G5:4'), `${T('F5:8 E5:6')} . .`, T('D5:4 G5:4 Bb5:8'), T('A5:16'), T('Bb5:16'), 'A5!:2 . . . . . . . . . . . . . .']);
  for (const sec of [S.verse1, S.verse2]) {
    gtrL.play(verseGtr, sec);
    bass.play(verseBass, sec);
  }
  gtrR.play(verseGtr, S.verse1);
  // verse 2: the right guitar plays up-strokes on the off-beats for eight bars, then goes back to the riff
  gtrR.play(g(VERSE.map((c) => (c === 'Bb A' ? chank('Bb', 'A') : chank(c.replace('*', '')))), 0.9), S.verse2.bar, 8);
  gtrR.play(verseGtr.slice(32, 64), S.verse2.bar + 8, 8);
  lead.play(verseLead, S.verse1);
  lead.play(verseLead2, S.verse2);
  harm.play(verseHarm, S.verse2.bar + 8, 8);

  // ── the quay straight: long ringing chords, the tune in octaves ─────────────────────────────────────────────────────────────────
  const QUAY = ['D', 'D', 'Bb', 'Bb', 'G', 'G', 'A', 'A'];
  for (const gt of gtrs) gt.play(g([...QUAY, ...QUAY].map(ring)), S.quay);
  third.play(g([...QUAY, ...QUAY].map(chime)), S.quay);
  // the bass drives the roots and walks the chord in every second bar
  const quayBass = g([
    bOpen('D'), 'D2! D2 F2 F2 A2 A2 F2 D2', bOpen('Bb'), 'Bb1! Bb1 D2 D2 F2 F2 D2 Bb1',
    bOpen('G'), 'G1! G1 Bb1 Bb1 D2 D2 Bb1 G1', bOpen('A'), 'A1! A1 C#2 C#2 E2 E2 C#2 E2',
  ]);
  bass.play(quayBass, S.quay);
  // a quarter note that leaps to a long one, then a half and two quarters coming down: A4 to D5, D5 to F5, G5 to Bb5, home on A
  const quayLead = g16(
    [
      'A4:4 D5~:12', 'F5:8 E5:4 D5:4', 'D5:4 F5~:12', 'A5:8 G5:4 F5:4', 'G5:4 Bb5!~:12', 'A5:8 G5:4 D5:4', 'C#5:4 E5~:12', 'G5:8 E5:4 C#5:4',
      // the second time every leap is wider: a fifth, a fourth, a fifth up to D6
      'D5:4 A5~:12', 'F5:8 E5:4 D5:4', 'F5:4 Bb5~:12', 'A5:8 G5:4 F5:4', 'G5:4 D6!~:12', 'Bb5:8 A5:4 G5:4', 'E5:4 A5~:12', 'A5:8 G5:4 E5:4',
    ],
    0.97,
  );
  // the octave below, on the long notes (it holds D4 under the passing E5 of bar 2, which would rub against the F4 of the third guitar)
  const quayHarm = g16(
    [
      'A3:4 D4:12', 'F4:8 D4:8', 'D4:4 F4:12', 'A4:8 F4:8', 'G4:4 Bb4:12', 'A4:8 G4:4 D4:4', 'C#4:4 E4:12', 'G4:8 E4:4 C#4:4',
      'D4:4 A4:12', 'F4:8 D4:8', 'F4:4 Bb4:12', 'A4:8 F4:8', 'G4:4 D5:12', 'Bb4:8 A4:4 G4:4', 'E4:4 A4:12', 'A4:8 G4:4 E4:4',
    ],
    0.97,
  );
  lead.play(quayLead, S.quay);
  harm.play(quayHarm, S.quay);

  // ── flat out: one chord a bar, tremolo arpeggios, the run up the scale, the brake and the fall ─────────────────────────────────
  const RUN = ['D', 'Bb', 'G', 'A', 'D', 'Bb'];
  for (const gt of gtrs) gt.play(g([...RUN.map((c) => open(c)), `${PC.A}! . . . . . . .`, ring('A')], 0.9), S.run);
  bass.play(g([...RUN.map((c) => bOpen(c)), 'A1! . . . . . . .', 'A1!:4 . . . .'], 0.9), S.run);
  const runLead = g16([
    T('D5:4 F5:4 A5:4 F5:4'), T('D5:4 F5:4 Bb5:4 F5:4'), T('D5:4 G5:4 Bb5:4 G5:4'), T('C#5:4 E5:4 A5:4 E5:4'),
    'D5! E5 F5 G5 E5! F5 G5 A5 F5! G5 A5 Bb5 G5! A5 Bb5 C#6',
    T('D6:4 Bb5:4 D6:4 Bb5:3 D6:1'),
    // the band has stopped: the lead falls down the scale alone, from C#6 to Bb3, and lands on A3 with the band
    'C#6! Bb5 A5 G5 F5! E5 D5 C#5 Bb4! A4 G4 F4 E4! D4 C#4 Bb3',
    'A3!:6 . . . . . . . . . .',
  ]);
  lead.play(runLead, S.run);
  harm.play(g16([T('D4:4 F4:4 A4:4 F4:4'), T('D4:4 F4:4 Bb4:4 F4:4'), T('D4:4 G4:4 Bb4:4 G4:4'), T('C#4:4 E4:4 A4:4 E4:4')]), S.run.bar, 4);
  harm.play(g16([T('F5:16')]), S.run.bar + 5, 1);

  // ── the brake: toms and the walking bass, the riff comes back, the lead revs up an octave into the hook ─────────────────────────
  const bk = S.brake.bar;
  bass.play(g([WALK.A, WALK['Bb A'], WALK['A*'], WALK['Bb A'], WALK.A, WALK['Bb A'], WALK['A*'], bOpen('A')], 0.9), S.brake);
  gtrL.play(g([tres('A'), tres('Bb', 'A'), tres('A'), open('A')], 0.9), bk + 4, 4);
  gtrR.play(g([tres('A'), open('A')], 0.9), bk + 6, 2);
  lead.play(g16([tune[0], tune[1], T('A3:16'), T('A3:16')]), bk + 4, 4);
  lead.auto('bend', [[bk + 7, 0], [bk + 7.94, 12, 'in'], [bk + 8, 0, 'step']]);

  // ── outro: the scale comes down to A, three last stabs, the chord and the dive ─────────────────────────────────────────────────
  const ob = S.outro.bar;
  for (const gt of gtrs) gt.play(g([stab('Bb', 'A', 'Bb'), open('A'), stab('A', 'Bb', 'A'), ring('A'), '. . . . . . . .', ring('A')], 0.9), S.outro);
  bass.play(g([bStab('Bb', 'A', 'Bb'), bOpen('A'), bStab('A', 'Bb', 'A'), 'A1!{ring}:8', '. . . . . . . .', 'A1!{ring}:8'], 0.9), S.outro);
  third.play(g([`${FULL.A}!{ring}:8`]), ob + 3, 1);
  third.play(g([`${FULL.A}!{ring}:8`]), ob + 5, 1);
  const outLead = g16(['D5!:2 . . C#5!:2 . . Bb4!:2 . . . . . .', T('A4:16'), STABS_A, T('A4:16'), T('A4:16'), '[A2,E3,A3]!{ring}:16']);
  lead.play(outLead.vel((e) => (e.t >= 12 && e.t < 20 ? e.v * (1 - 0.06 * (e.t - 12)) : e.v)), S.outro);
  harm.play(g16(['Bb4!:2 . . E5!:2 . . D5!:2 . . . . . .', T('E5:16'), HARM_A, 'E5!:16', '. . . . . . . . . . . . . . . .', 'C#4!{ring}:16']), S.outro);
  lead.auto('bend', [[ob + 3, 0], [ob + 4.9, -12, 'in'], [ob + 5, 0, 'step']]);

  // ── drums ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  // the chicane: kick, snare and a choked cymbal on each stab (left, right, left), then the kerb: nothing, a rattle or the toms
  const STAB = { kick: 'X...X...X.......', crash: 'm.......m.......', crash2: '....m...........' };
  const stabQuiet = D({ ...STAB, snare: 'X...X...X.....67' });
  const stabKerb = D({ ...STAB, snare: 'X...X...X...5678' });
  const stabToms = D({ ...STAB, snare: 'X...X...X.......', tomHi: '............xx..', tomLo: '..............xX' });
  const stabOpen = D({ kick: 'X...X...X.......', crash: 'X.......X.......', crash2: '....X...........', snare: 'X...X...X...5678' });
  // the burst: the surfer's stomp, a snare on every beat
  const stomp = D({ kick: 'x.....x.x.....x.', snare: 'X...X...X...X...', hat: '8.6.8.6.8.6.8.6.' });
  const stompTop = D({ kick: 'x...x...x...x...', snare: 'X...X...X...X...', crash: 'X.......8.......', crash2: '....8.......8...' });
  const hookDrums = [stabQuiet, stomp, stabKerb, stomp, stabQuiet, stomp, stompTop, stabToms];
  for (const at of [S.hook1.bar, S.hook2.bar, S.hook3.bar, S.final.bar]) bars(at, hookDrums);
  bars(S.final.bar + 8, [stabOpen, stompTop, stabOpen, stompTop, stabOpen, stompTop, stompTop, stabOpen]);
  for (const at of [S.hook1.bar, S.hook2.bar, S.hook3.bar, S.final.bar]) for (const k of [1, 3, 5]) crash(at + k, 0.85);

  // the surf beats: the floor tom on the tresillo, and the classic one (snare on 2, the and of 2, and 4) on the ride
  const surfTom = D({ kick: 'X.....x.x.......', snare: '....X.......X...', tomLo: '7.4.4.7.4.4.7.4.' });
  const surfTomB = D({ kick: 'X.....x.x.......', snare: '....X.......X...', tomLo: '7.4.4...4.4.7.4.', tomMid: '......7.........' });
  const surfTomFill = D({ kick: 'X.....x.x.......', snare: '....X.......X.67', tomLo: '7.4.4.7.4.4.....', tomMid: '............7...' });
  const surfRide = D({ kick: 'x.......x.x.....', snare: '....X.x.....X...', ride: '8.5.8.5.8.5.8.5.' });
  const surfRideB = D({ kick: 'x.x.....x.x.....', snare: '....X.x.....X.x.', ride: '8.5.8.5.8.5.8.5.' });
  const surfRideFill = D({ kick: 'x.......x.......', snare: '....X.x.xx......', tomHi: '..........xx....', tomMid: '............xx..', tomLo: '..............xX', ride: '8.5.8.5.........' });
  const snare8 = D({ kick: 'x...x...x...x...', snare: '5.5.6.6.7.7.8.8.' });
  const stop = D({ kick: 'X...............', snare: 'X.......3.4.5678', crash: 'm...............' });
  // the fast punk beat: kick on the beats, snare on the off-beats
  const polka = D({ kick: 'x...x...x...x...', snare: '..X...8...X...8.', hat: '8...7...8...7...' });
  const polkaFill = D({ kick: 'x...x...x.......', snare: '..X...8...X.5678', hat: '8...7...8.......' });

  // verse 1: toms for eight bars, the ride for six, the build and the stop
  bars(S.verse1.bar, [surfTom, surfTomB, surfTom, surfTomFill, surfTom, surfTomB, surfTom, surfTomFill, surfRide, surfRideB, surfRide, surfRideFill, surfRide, surfRideB, snare8, stop]);
  crash(S.verse1.bar);
  crash(S.verse1.bar + 8, 0.9);
  // verse 2: the punk beat under the up-strokes, then the toms again
  bars(S.verse2.bar, [polka, polka, polka, polkaFill, polka, polka, polka, surfRideFill, surfTom, surfTomB, surfTom, surfTomFill, surfTom, surfTomB, snare8, stop]);
  crash(S.verse2.bar);
  crash(S.verse2.bar + 8, 0.9);

  // the quay: four on the floor, the backbeat, the ride: nothing stops
  const quayA = D({ kick: 'x...x...x...x...', snare: '....X.......X...', ride: '8.5.8.5.8.5.8.5.' });
  const quayB = D({ kick: 'x...x.x.x...x.x.', snare: '....X.......X...', ride: '8.5.8.5.8.5.8.5.' });
  const quayFill = D({ kick: 'x...x...x...x...', snare: '....X.......X.xx', ride: '8.5.8.5.8.5.8...' });
  const quayToms = D({ kick: 'x...x...x.......', snare: '....X...xx......', tomHi: '..........xx....', tomMid: '............xx..', tomLo: '..............xX', ride: '8.5.8.5.........' });
  bars(S.quay.bar, [quayA, quayB, quayA, quayFill, quayA, quayB, quayA, quayToms, quayA, quayB, quayA, quayFill, quayA, quayB, quayA, quayToms]);
  for (let k = 0; k < 16; k += 2) crash(S.quay.bar + k, k % 8 === 0 ? 1 : 0.8, k % 8 === 0);
  // flat out: the punk beat with open hats, one stab for the brake, one for the landing and the toms take over
  const runBeat = D({ kick: 'x...x...x...x...', snare: '..X...8...X...8.', hatO: '7...6...7...6...' });
  const runFill = D({ kick: 'x...x...x...x...', snare: '..X...8...X.5678', hatO: '7...6...7.......' });
  bars(S.run.bar, [runBeat, runBeat, runBeat, runFill, runBeat, runFill, D({ kick: 'X...............', snare: 'X...............', crash: 'm...............' }), D({ kick: 'X...............', snare: 'X...............', crash: 'X...............', crash2: 'X...............', tomLo: '........5.6.7.8.' })]);
  for (const k of [0, 2, 4]) crash(S.run.bar + k, 0.9, k === 0);

  // the brake: sixteenths on the floor tom with the accents of the tresillo on the high toms, then the backbeat, then the roll
  const tomRollA = { kick: 'x...x...x...x...', tomLo: '.45454.45454.454', tomHi: '8.....8.....8...' };
  const tomRollB = { kick: 'x...x...x...x...', tomLo: '.45454.45454.4.4', tomMid: '8.....8.........', tomHi: '............8.8.' };
  const back = { snare: '....X.......X...' };
  bars(bk, [D(tomRollA), D(tomRollB), D(tomRollA), D(tomRollB), D({ ...tomRollA, ...back }), D({ ...tomRollB, ...back }), D({ ...tomRollA, ...back }), D({ kick: 'x...x...x...x...', snare: '2233445566778899' })]);
  crash(bk + 4, 0.85);

  // outro: stabs, a bar of snare, stabs, the chord, a roll on the floor tom, the last hit
  bars(ob, [stabOpen, snare8, D({ ...STAB, snare: 'X...X...X.......' }), D({ kick: 'X...............', snare: 'X...............', crash: 'X...............', crash2: 'X...............' }), D({ tomLo: '....2.3.44556789' }), D({ kick: 'X...............', snare: 'X...............', crash: 'X...............', crash2: 'X...............' })]);

  // ── the lead's amp, places and sends ────────────────────────────────────────────────────────────────────────────────────────
  // on the quay the amp is turned up so that the long notes sing (and the faders down by what that adds: 3 dB at 0.68, 1 dB at 0.5)
  const q = S.quay.bar;
  for (const [ch, fader] of [[lead, -4], [harm, -6.5]] as const) {
    const a = ch.param('gain');
    ch.auto('gain', [[q, 0.68, 'step'], [S.run.bar, 0.5, 'step'], [bk, a, 'step']]);
    ch.auto('mix.gain', [[q, fader - 3, 'step'], [S.run.bar, fader - 1, 'step'], [bk, fader, 'step']]);
  }
  // the zigzag: when the second guitar plays the stabs against the lead, the lead moves left of the middle
  lead.auto('mix.pan', [[S.hook2.bar, -0.3, 'step'], [S.verse2.bar, 0, 'step'], [S.hook3.bar, -0.3, 'step'], [q, -0.12, 'step'], [bk, 0, 'step'], [S.final.bar, -0.3, 'step']]);
  lead.auto('mix.delay', [[q, 0.2, 'step'], [S.run.bar, 0.06, 'step']]);
  // the verses sit a little under the hooks, and the ringing chords of the quay a little under the eighths
  for (const gt of gtrs) gt.auto('mix.gain', [[S.verse1.bar, -5.5, 'step'], [S.hook2.bar, -4, 'step'], [S.verse2.bar, -5.5, 'step'], [S.hook3.bar, -4, 'step'], [q, -5, 'step'], [S.run.bar, -4, 'step']]);
  bass.auto('mix.gain', [[S.verse1.bar, -6, 'step'], [S.hook2.bar, -5, 'step'], [S.verse2.bar, -6, 'step'], [S.hook3.bar, -5, 'step']]);
  s.setReverb({ time: 1.6, damp: 0.5, return: -11, lowCut: 200 });
  s.setDelay({ time: '1/8.', feedback: 0.25, return: -13, tone: 3600 });
  s.setMaster({ glue: 1, sat: 0.3, trim: 1.0 }); // AUTOTRIM's value
});
