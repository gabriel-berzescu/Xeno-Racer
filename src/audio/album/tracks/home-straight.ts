// Home Straight: instrumental pop-punk for Xeno-Racer Vol. 1, side B. 172 BPM, D major. Aurelia Ring, a grand-prix circuit round a lake,
// at golden hour: the last lap of a long race, the last corner, and 940 m of home straight with the sun low, the grandstands on their
// feet and the flag. The anthem of the album: the one everybody would sing if it had words.
//
// The idea: coming home. The hook is the crowd's chant, five notes in two bars (mi re do, sol mi: F#5 E5 D5, A5 F#5; a dotted quarter, an
// eighth and a half, then a quarter and a half) and its answer a step up (G5 E5 D5, Bb5 G5), where the note on top is not the B the ear
// expects but Bb: the fourth degree has turned minor, as the light does at the end of the day. Two guitars sing it a sixth apart, and
// the lower one walks B, Bb, A through it. The song first hears the chant from far away: the intro plays the same tune a fifth lower, on
// the fourth degree (over G and B minor), nearly mono, with the bass, the toms and a third guitar all on its rhythm, and neither the
// verses nor the pre-choruses touch the D chord. The verse tune is spoken more than sung: three repeated notes off the beat, a third
// higher each time, and every answer leans on the note next to its chord tone. The pre-chorus climbs E minor, F# minor, G, A, twice: the
// thirds in long notes, then B, C#, D, E on top in the chant's rhythm; the band stops for a beat, and the chorus takes the F# over the
// first D chord of the song. The chorus ends on the straight itself: the scale G, A, B, C#, and D6 held on top, the peak of the song.
// The bridge is the last corner: a solo over B minor, G and E minor that ends on an A bent up to Bb over G minor. G minor is the door:
// Bb and C follow (bVI, bVII: the pre-chorus again on borrowed chords, D and E on top) and D is the final chorus. Its third phrase is in
// half time, guitars ringing (the flag comes into sight); the cadence is in double time, the only fast punk beat of the song (across the
// line). Then the band is gone and the grandstand has the chant: two stamps on the toms and a clap, two guitars, then four, and a last
// hit where G minor gives way to D: the G falls to F#, the Bb to A.
//
// Harmony: verse   G | G | Bm | Bm | Em | Em | A | A   (IV, vi, ii, V: power chords, never D)
//          pre     Em | F#m | G | A, twice
//          chorus  D | F#m | G | Gm | D | F#m | G | A | D | F#m | G | Gm | Bm | G A | D | D   (I, iii, IV, iv)
//          bridge  Bm | Bm | G | G | Em | Em | Gm | Gm, then Bb | Bb | C | C
// Form (118 bars, 2:48): far 4, intro 4, verse 16, pre 8, chorus 16, verse 8, pre 8, chorus 16, bridge 8, rise 4, final 8, flag 4, line 4,
// chant 8, end 2.
// CLASH=1 is clean: no clash is meant. (The third guitar leaves the F# out of its first two strums of every D bar of the chant, where the
// second guitar passes through G4.)
//
// The leads are the album's `lead-guitar` with strings that ring longer (`decay: 8, bright: 0.85`). Measured: the preset's D6 is 6 dB
// down after 0.9 s and gone after 1.3 s (its A5 loses 3 dB in that time); with these settings D6 loses 3 dB in 1.3 s, which is the bar it
// is held for. Eighth notes repeated on one pitch at 172 BPM: with the notes at 0.9 of their length the level between two picks dips by
// 3 dB (one long note with bumps), at 0.85 by 9 dB, at 0.8 by 21 dB (choppy): the verse tune is played at 0.85.
//
// Probe: ALBUM=1 ONLY=home-straight AUTOTRIM=1 SPEC=1 CLASH=1 npx vitest run tests/probes/album-render.test.ts
import { defineTrack } from '../song';
import type { Pattern } from '../song';

// ── vocabulary (eighth-note grid: 8 steps a bar) ─────────────────────────────────────────────────────────────────────────────
const rep = (tok: string, n: number): string => Array(n).fill(tok).join(' ');
// power chords: the rhythm guitars never say major or minor, the leads, the third guitar and the bass do
const PC: Record<string, string> = {
  D: '[D3,A3,D4]', 'F#m': '[F#2,C#3,F#3]', G: '[G2,D3,G3]', Gm: '[G2,D3,G3]', A: '[A2,E3,A3]', Bm: '[B2,F#3,B3]', Em: '[E2,B2,E3]', Bb: '[Bb2,F3,Bb3]', C: '[C3,G3,C4]',
};
// the third guitar: full chords on the top four strings; its top note goes A, A, B, Bb, A through the chorus
const FULL: Record<string, string> = {
  D: '[A3,D4,F#4,A4]', 'F#m': '[A3,C#4,F#4,A4]', G: '[B3,D4,G4,B4]', Gm: '[Bb3,D4,G4,Bb4]', A: '[A3,C#4,E4,A4]', Asus: '[A3,D4,E4,A4]', Bm: '[B3,D4,F#4,B4]',
  Em: '[B3,E4,G4,B4]', Bb: '[Bb3,D4,F4,Bb4]', C: '[C4,E4,G4,C5]', D5: '[A3,D4,A4,D5]',
};
/** Palm-muted eighths after an open, accented first one. */
const chug = (c: string): string => `${PC[c]}! ${rep(`${PC[c]}{pm}`, 7)}`;
/** Palm-muted eighths. */
const mute = (c: string): string => rep(`${PC[c]}{pm}`, 8);
/** Palm mutes that open up on the last beat. */
const lift = (c: string): string => `${rep(`${PC[c]}{pm}`, 6)} ${PC[c]} ${PC[c]}`;
/** Open eighths, the first one accented. */
const open = (c: string): string => `${PC[c]}! ${rep(PC[c], 7)}`;
/** Open eighths that lean on the rhythm of the chant: bar a (accents on 1, the and of 2, and 3) and bar b (on 1 and 2). */
const openA = (c: string): string => `${PC[c]}! ${PC[c]} ${PC[c]} ${PC[c]}! ${PC[c]}! ${rep(PC[c], 3)}`;
const openB = (c: string): string => `${PC[c]}! ${PC[c]} ${PC[c]}! ${rep(PC[c], 5)}`;
/** Two chords in a bar, open eighths. */
const open2 = (a: string, b: string): string => `${PC[a]}! ${rep(PC[a], 3)} ${PC[b]}! ${rep(PC[b], 3)}`;
/** Open eighths that stop on the last beat. */
const stopBar = (c: string): string => `${PC[c]}! ${rep(PC[c], 5)} . .`;
/** One strum that rings for the bar. */
const ring = (c: string): string => `${PC[c]}!{ring}:8`;
/** The third guitar strums the rhythm of the chant: bar a (dotted quarter, eighth, half) and bar b (quarter, then a long one). */
const chimeA = (c: string): string => {
  const first = c === 'D' ? FULL.D5 : FULL[c]; // over D the third waits for the third note: the second guitar passes through G4 before it
  return `${first}!{ring}:3 ${first}{ring,up}:1 ${FULL[c]}{ring}:4`;
};
const chimeB = (c: string, d = c): string => `${FULL[c]}!{ring}:2 ${FULL[d]}{ring}:6`;
const chimeRing = (c: string): string => `${FULL[c]}!{ring}:8`;
/** Bass: eighths on one note, the first accented. */
const bassBar = (n: string, art = ''): string => `${n}!${art} ${rep(`${n}${art}`, 7)}`;
/** Bass: six eighths, then two that lead on. */
const bassWalk = (n: string, a: string, b: string, art = ''): string => `${n}!${art} ${rep(`${n}${art}`, 5)} ${a}${art} ${b}${art}`;

export default defineTrack({ id: 'home-straight', title: 'Home Straight', genre: 'Punk', bpm: 172, bars: 118, tail: 3, album: 1, side: 'B', track: 9 }, (s) => {
  s.key('D', 'major');
  const S = s.sections({ far: 4, intro: 4, verse1: 16, pre1: 8, chorus1: 16, verse2: 8, pre2: 8, chorus2: 16, bridge: 8, rise: 4, final: 8, flag: 4, line: 4, chant: 8, end: 2 });

  // ── the band ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
  const kit = s.acousticKit('punk-kit', { gain: -7, reverb: 0.05 });
  const gtrL = s.guitar('punk-guitar-L', { name: 'gtrL', gain: -4, hp: 100, eqMid: -1.5, eqMidFreq: 300, eqMidQ: 0.8 });
  const gtrR = s.guitar('punk-guitar-R', { name: 'gtrR', gain: -4, hp: 100, eqMid: -1.5, eqMidFreq: 300, eqMidQ: 0.8 });
  const bass = s.bassGuitar('punk-bass', { gain: -5 });
  const lead = s.guitar({ preset: 'lead-guitar', decay: 8, bright: 0.85 }, { name: 'lead', gain: -6, hp: 160, reverb: 0.14, delay: 0.1 });
  const harm = s.guitar({ preset: 'lead-guitar', decay: 8, bright: 0.85, mid: 1, treble: 2, vibratoRate: 5.1 }, { name: 'harm', gain: -7, pan: 0.3, hp: 160, reverb: 0.16, delay: 0.08 });
  // the third guitar: one take in the middle (the far-away intro is nearly mono, and the band comes in wide)
  const chime = s.guitar({ preset: 'crunch-guitar', takes: 1 }, { name: 'chime', gain: -11, hp: 200 });
  const claps = s.clap({ preset: 'big-clap', bursts: 7, spread: 13 }, { name: 'claps', gain: -5, reverb: 0.3 });
  const gtrs = [gtrL, gtrR];
  kit.groove({ humanize: { time: 3, vel: 0.07 } });
  bass.groove({ humanize: { time: 2, vel: 0.05 } });
  lead.groove({ humanize: { time: 4, vel: 0.06 } });
  harm.groove({ humanize: { time: 6, vel: 0.06 } });
  claps.groove({ humanize: { time: 5, vel: 0.1 } });

  const g = (bars: string[], gate = 1): Pattern => s.notes(bars.join(' | '), { res: 2, gate });
  const g16 = (bars: string[], gate = 0.95): Pattern => s.notes(bars.join(' | '), { res: 4, gate });
  const D = (lanes: Record<string, string>): Pattern => s.drums(lanes);
  /** Places one bar of drums per entry. */
  const bars = (at: number, list: Pattern[]): void => list.forEach((p, i) => kit.play(p, at + i, 1));
  const crash = (bar: number, v = 1, second = false): void => {
    kit.hit(bar, 'crash', v);
    if (second) kit.hit(bar, 'crash2', v * 0.85);
  };

  // ── the chant ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
  // at home, in D: mi re do, sol mi, and its answer a step up, where the sol on top becomes Bb, the third of G minor
  const CHANT = ['F#5!:3 E5 D5:4', 'A5:2 F#5:4 . .', 'G5!:3 E5 D5:4', 'Bb5:2 G5:4 . .'];
  const CHANT_LOW = ['A4!:3 G4 F#4:4', 'C#5:2 A4:4 . .', 'B4!:3 G4 B4:4', 'D5:2 Bb4:4 . .']; // the second guitar, a sixth below: B, Bb, A
  // away from home, on the fourth degree: the same tune a fifth lower, over G and B minor
  const HINT = ['B4!:3 A4 G4:4', 'D5:2 B4:4 . .', 'B4!:3 A4 G4:4', 'E5:2 C#5:4 . .'];

  // ── intro: the chant from far away (lead, third guitar, bass and toms all on its rhythm), then the band ─────────────────────────
  const ib = S.far.bar;
  const INTRO = ['G', 'Bm', 'G', 'A'];
  lead.play(g(HINT, 0.95), ib, 8);
  harm.play(g(HINT, 0.95), ib + 4, 4, { vel: 0.85 });
  chime.play(g([chimeA('G'), chimeB('Bm'), chimeA('G'), chimeB('A')]), ib, 8);
  bass.play(g(['G1!:3 G1 G1:4', 'B1!:2 B1:4 . .', 'G1!:3 G1 G1:4', 'A1!:2 A1:4 . .'], 0.9), ib, 4);
  bass.play(g([bassBar('G1'), bassBar('B1'), bassBar('G1'), bassWalk('A1', 'A1', 'A1')]), ib + 4, 4);
  for (const gt of gtrs) gt.play(g(INTRO.map(open)), ib + 4, 4);

  // ── verses: G, B minor, E minor, A, two bars each: the tonic chord never comes ──────────────────────────────────────────────────
  const VERSE = ['G', 'G', 'Bm', 'Bm', 'Em', 'Em', 'A', 'A'];
  const verseBars = VERSE.map((c, i) => (i % 2 ? mute(c) : chug(c)));
  const verseLift = VERSE.map((c, i) => (i % 2 ? lift(c) : chug(c)));
  const verseBass = [
    bassBar('G1', '{pm}'), bassWalk('G1', 'A1', 'A1', '{pm}'), bassBar('B1', '{pm}'), bassWalk('B1', 'C#2', 'D2', '{pm}'),
    bassBar('E2', '{pm}'), bassWalk('E2', 'B1', 'B1', '{pm}'), bassBar('A1', '{pm}'), bassBar('A1', '{pm}'),
  ];
  // the tune: spoken more than sung, it starts off the beat on three repeated notes, a third higher each time, and every answer leans
  // on the note above or below its chord tone before it gives way (A to B, C# to D, A to G)
  const tune = [
    '. B4 B4 B4 A4 - G4 -', 'A4 - B4 - - - . .', '. D5 D5 D5 C#5 - B4 -', 'C#5 - D5 - - - . .',
    '. E5 E5 E5 D5 - B4 -', 'A4 - G4 - - - . .', '. A4 A4 A4 B4 - C#5 -', 'E5 - - - - - . .',
  ];
  // the second time the third phrase goes on up to F#5 before it falls, and the last one comes down the A chord
  const tuneEnd = [...tune.slice(0, 4), '. E5 E5 E5 F#5 - E5 -', 'D5 - B4 - - - . .', tune[6], 'E5 - - - C#5 - A4 -'];
  const tune2 = [
    '. B4 B4 B4 A4 - G4 -', 'A4 - B4~ - - - . .', '. D5 D5 D5 C#5 - B4 -', 'C#5 - D5~ - - - . .',
    '. E5 E5 E5 F#5~ - E5 -', 'D5 - B4 - - - . .', '. A4 A4 A4 B4 - C#5 -', 'E5~ - - - C#5 - A4 -',
  ];
  // verse 1: sixteen bars
  const v1 = S.verse1.bar;
  gtrL.play(g([...verseBars, ...verseBars.slice(0, 7), open('A')], 0.9), S.verse1);
  gtrR.play(g([...verseBars, ...verseLift.slice(0, 7), open('A')], 0.9), S.verse1);
  bass.play(g([...verseBass, ...verseBass.slice(0, 7), bassBar('A1')], 0.9), S.verse1);
  lead.play(g([...tune, ...tuneEnd], 0.85), S.verse1);
  // verse 2: eight bars; the left guitar alone at first, then the right one lets its chords ring and the second lead sings a third above
  const v2 = S.verse2.bar;
  gtrL.play(g([...verseBars.slice(0, 7), open('A')], 0.9), S.verse2);
  gtrR.play(g([ring('Em'), ring('Em'), ring('A'), open('A')]), v2 + 4, 4);
  bass.play(g([...verseBass.slice(0, 7), bassBar('A1')], 0.9), S.verse2);
  lead.play(g(tune2, 0.85), S.verse2);
  harm.play(g(['. G5 G5 G5 A5 - G5 -', 'F#5 - D5 - - - . .', '. C#5 C#5 C#5 D5 - E5 -', 'G5 - - - E5 - C#5 -'], 0.85), v2 + 4, 4);

  // ── pre-chorus: E minor, F# minor, G, A, one bar each, twice: the line climbs B, C#, D, E and the chorus takes the F# ────────────────
  const PRE = ['Em', 'F#m', 'G', 'A'];
  const preGtr = g([...PRE.map(open), ...PRE.slice(0, 3).map(open), stopBar('A')]);
  const preBass = g([bassBar('E1'), bassBar('F#1'), bassBar('G1'), bassBar('A1'), bassBar('E1'), bassBar('F#1'), bassBar('G1'), 'A1! A1 A1 A1 A1 A1 . .']);
  // first the thirds in long notes, then the fifths in the rhythm of the chant, with the thirds under them
  const preLead = g(['G4:8', 'A4:8', 'B4:8', 'C#5:8', 'B4!:3 B4 B4:4', 'C#5!:3 C#5 C#5:4', 'D5!:3 D5 D5:4', 'E5!:6 . .'], 0.95);
  const preHarm = g(['G4!:3 G4 G4:4', 'A4!:3 A4 A4:4', 'B4!:3 B4 B4:4', 'C#5!:6 . .'], 0.95);
  for (const sec of [S.pre1, S.pre2]) {
    for (const gt of gtrs) gt.play(preGtr, sec);
    bass.play(preBass, sec);
    lead.play(preLead, sec);
    harm.play(preHarm, sec.bar + 4, 4);
  }
  chime.play(g([...PRE.map(chimeRing), ...PRE.slice(0, 3).map(chimeRing), `${FULL.A}!:6 . .`]), S.pre2);

  // ── chorus: D, F# minor, G, G minor: home, and the fourth degree turning minor on the way back to it ─────────────────────────────
  const CHORUS = ['D', 'F#m', 'G', 'Gm', 'D', 'F#m', 'G', 'A', 'D', 'F#m', 'G', 'Gm', 'Bm', 'G A', 'D', 'D'];
  const chorusGtr = g(CHORUS.map((c, i) => (c === 'G A' ? open2('G', 'A') : i >= 14 ? open(c) : i % 2 ? openB(c) : openA(c))));
  // the bass climbs D, F#, G and drops an octave when the G turns minor; it walks up the G minor triad and up through C# to come home
  const chorusBass = g([
    bassBar('D2'), bassBar('F#2'), bassBar('G2'), bassWalk('G1', 'Bb1', 'Bb1'), bassBar('D2'), bassBar('F#2'), bassBar('G2'), bassWalk('A1', 'C#2', 'C#2'),
    bassBar('D2'), bassBar('F#2'), bassBar('G2'), bassWalk('G1', 'Bb1', 'Bb1'), bassBar('B1'), 'G1! G1 G1 G1 A1! A1 A1 A1', bassBar('D2'), bassBar('D2'),
  ]);
  // the chant three times (the second answer goes to B natural over A), then the straight: B minor, the scale up G, A, B, C# and D on top
  const chorusLead = g([
    ...CHANT, ...CHANT.slice(0, 3), 'B5:2 A5:4 . .',
    ...CHANT, 'B5!:3 A5 F#5:4', 'G5:2 A5:2 B5:2 C#6:2', 'D6!:8', 'A5:2 F#5:4 . .',
  ], 0.95);
  const chorusHarm = g([
    ...CHANT_LOW, ...CHANT_LOW.slice(0, 3), 'D5:2 C#5:4 . .',
    ...CHANT_LOW, 'D5!:3 C#5 D5:4', 'D5:4 E5:4', 'F#5!:8', 'D5:2 A4:4 . .',
  ], 0.95);
  const chorusChime = g([
    chimeA('D'), chimeB('F#m'), chimeA('G'), chimeB('Gm'), chimeA('D'), chimeB('F#m'), chimeA('G'), chimeB('Asus', 'A'),
    chimeA('D'), chimeB('F#m'), chimeA('G'), chimeB('Gm'), chimeA('Bm'), `${FULL.G}!{ring}:4 ${FULL.A}!{ring}:4`, chimeRing('D'), chimeRing('D'),
  ]);
  for (const sec of [S.chorus1, S.chorus2]) {
    for (const gt of gtrs) gt.play(chorusGtr, sec);
    bass.play(chorusBass, sec);
    lead.play(chorusLead, sec);
    chime.play(chorusChime, sec);
  }
  harm.play(chorusHarm.slice(32, 64), S.chorus1.bar + 8, 8); // the first chorus: the second guitar joins for the second half
  harm.play(chorusHarm, S.chorus2);

  // ── bridge: the last corner. A solo over B minor, G, E minor and G minor, which is the door: G minor, Bb, C, and D is home ───────────
  const bb = S.bridge.bar;
  const BRIDGE = ['Bm', 'Bm', 'G', 'G', 'Em', 'Em', 'Gm', 'Gm'];
  gtrL.play(g(BRIDGE.map((c, i) => (i % 2 ? mute(c) : chug(c))), 0.9), bb, 8);
  gtrR.play(g([ring('Em'), ring('Em'), '[G2,D3,G3,Bb3]!{ring}:8', '[G2,D3,G3,Bb3]!{ring}:8']), bb + 4, 4);
  chime.play(g([chimeRing('Gm'), chimeRing('Gm')]), bb + 6, 2);
  bass.play(g([
    bassBar('B1', '{pm}'), bassBar('B1', '{pm}'), bassBar('G1', '{pm}'), bassBar('G1', '{pm}'),
    bassBar('E2', '{pm}'), bassBar('E2', '{pm}'), bassBar('G1', '{pm}'), bassWalk('G1', 'A1', 'A1', '{pm}'),
  ], 0.9), bb, 8);
  // the solo: a long scooped note, a turn, a leap and the way down, a step higher the second time; a run up the scale; then A5 is bent
  // up to the Bb of G minor and let down again
  const solo = g16([
    'F#5~:6 E5:2 D5:2 E5:2 F#5:4', 'B5:6 A5:2 F#5:4 D5:4', 'G5~:6 E5:2 D5:2 E5:2 G5:4', 'B5:6 A5:2 G5:4 D5:4',
    'E5:2 F#5:2 G5:2 A5:2 B5:4 G5:4', 'A5:6 G5:2 E5:4 G5:4', 'A5!:16', 'A5:4 G5:4 D5:8',
  ]);
  lead.play(solo, bb, 8);
  lead.auto('bend', [[bb + 6, 0], [bb + 6.14, 1, 'out'], [bb + 6.94, 1], [bb + 7, 0]]);
  // Bb, Bb, C, C: the pre-chorus again, on other chords: D and E on top, the thirds of both, and F# is next
  for (const gt of gtrs) gt.play(g([open('Bb'), open('Bb'), open('C'), stopBar('C')]), bb + 8, 4);
  bass.play(g([bassBar('Bb1'), bassBar('Bb1'), bassBar('C2'), 'C2! C2 C2 C2 C2 C2 . .']), bb + 8, 4);
  chime.play(g([chimeRing('Bb'), chimeRing('Bb'), chimeRing('C'), `${FULL.C}!:6 . .`]), bb + 8, 4);
  lead.play(g(['D5!:3 D5 D5:4', 'D5!:3 D5 D5:4', 'E5!:3 E5 E5:4', 'E5!:6 . .'], 0.95), bb + 8, 4);
  harm.play(g(['F4!:3 F4 F4:4', 'F4!:3 F4 F4:4', 'G4!:3 G4 G4:4', 'G4!:6 . .'], 0.95), bb + 8, 4);

  // ── final chorus: eight bars flat out, four in half time (the flag comes into sight), four at double time across the line ──────────
  const fb = S.final.bar;
  for (const gt of gtrs) {
    gt.play(chorusGtr.slice(0, 32), fb, 8);
    gt.play(g([ring('D'), ring('F#m'), ring('G')]), fb + 8, 3);
    gt.play(chorusGtr.slice(48, 64), fb + 12, 4);
  }
  gtrL.play(g([ring('Gm')]), fb + 11, 1);
  gtrR.play(g(['[G2,D3,G3,Bb3]!{ring}:8']), fb + 11, 1);
  bass.play(chorusBass.slice(0, 32), fb, 8);
  bass.play(g(['D2!:5 D2:3', 'F#2!:5 F#2:3', 'G2!:5 G2:3', 'G1!:5 G1 Bb1 Bb1']), fb + 8, 4);
  bass.play(chorusBass.slice(48, 64), fb + 12, 4);
  chime.play(chorusChime, fb, 16);
  // the leads scoop into their long notes this time
  const finalLead = g([
    'F#5!~:3 E5 D5:4', 'A5~:2 F#5:4 . .', 'G5!~:3 E5 D5:4', 'Bb5~:2 G5:4 . .', 'F#5!~:3 E5 D5:4', 'A5~:2 F#5:4 . .', 'G5!~:3 E5 D5:4', 'B5~:2 A5:4 . .',
    'F#5!~:3 E5 D5:4', 'A5~:2 F#5:4 . .', 'G5!~:3 E5 D5:4', 'Bb5~:2 G5:4 . .', 'B5!:3 A5 F#5:4', 'G5:2 A5:2 B5:2 C#6:2', 'D6!~:8', 'D6!:6 . .',
  ], 0.95);
  lead.play(finalLead, fb, 16);
  harm.play(chorusHarm.slice(0, 60), fb, 15);
  harm.play(g(['F#5!:6 . .'], 0.95), fb + 15, 1);

  // ── the chant: the band is gone, the grandstand stamps twice and claps, two guitars sing, then four ─────────────────────────────────
  const cb = S.chant.bar;
  for (const gt of gtrs) gt.play(g([ring('D')]), cb, 1);
  bass.play(g(['D2!{ring}:8']), cb, 1);
  const outLead = g([...CHANT, ...CHANT.slice(0, 3), 'Bb5:2 G5:6'], 0.95);
  const outHarm = g([...CHANT_LOW, ...CHANT_LOW.slice(0, 3), 'D5:2 Bb4:6'], 0.95);
  lead.play(outLead, S.chant);
  harm.play(outHarm, S.chant);
  gtrL.play(outLead.slice(16, 32).octave(-1), cb + 4, 4);
  gtrR.play(outHarm.slice(16, 32).octave(-1), cb + 4, 4);

  // ── the last hit: G minor gives way to D, the G falls to F# and the Bb to A ─────────────────────────────────────────────────────
  const eb = S.end.bar;
  for (const gt of gtrs) gt.play(g([`${PC.D}!{ring}:16`]), eb, 2);
  bass.play(g(['D2!{ring}:16']), eb, 2);
  chime.play(g(['[D3,A3,D4,F#4,A4,D5]!{ring}:16']), eb, 2);
  lead.play(g(['F#5!{ring}:16']), eb, 2);
  harm.play(g(['A4!{ring}:16']), eb, 2);

  // ── drums ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  const HAT8 = '8.5.8.5.8.5.8.5.';
  const BACK = '....X.......X...';
  // the stamp of the intro: kick and floor tom on the rhythm of the chant
  const stampA = D({ kick: 'X.....6.x.......', tomLo: 'x.....6.x.......' });
  const stampB = D({ kick: 'x...x...........', tomLo: 'x...x.......5.6.' });
  const stampRoll = D({ kick: 'x...x...........', tomLo: 'x...x...........', snare: '........3.4.5678' });
  // the driving beat: the backbeat on 2 and 4, the kick pushing into 3
  const drive = D({ kick: 'x.....x.x.x.....', snare: BACK, ride: HAT8 });
  const driveB = D({ kick: 'x.x...x.x.....x.', snare: BACK, ride: HAT8 });
  const driveFill = D({ kick: 'x.....x.x.......', snare: '....X.......X.xx', ride: '8.5.8.5.8.5.8...' });
  const driveToms = D({ kick: 'x.....x.x.......', snare: '....X...xx......', tomHi: '..........xx....', tomMid: '............xx..', tomLo: '..............xX', ride: '8.5.8.5.........' });
  const bash = D({ kick: 'x.....x.x.x.....', snare: BACK, crash: '8.......7.......', crash2: '....7.......6...' });
  const bashB = D({ kick: 'x.x...x.x.....x.', snare: BACK, crash: '8.......7.......', crash2: '....7.......6...' });
  const bashFill = D({ kick: 'x.....x.x.......', snare: '....X.......X.xx', crash: '8.......7.......', crash2: '....7...........' });
  const bashToms = D({ kick: 'x.....x.x.......', snare: '....X...xx......', tomHi: '..........xx....', tomMid: '............xx..', tomLo: '..............xX', crash: '8...............', crash2: '....7...........' });
  // the straight: the whole kit on every beat under the scale
  const climb = D({ kick: 'x...x...x...x...', snare: 'X...X...X...X.XX', crash: 'X.......X.......', crash2: '....X.......X...' });
  const lastBar = D({ kick: 'x.....x.x.......', snare: '....X...x.x.xxxx', ride: '8.5.8.5.........' });
  // the verse beat on the hats
  const vBeat = D({ kick: 'x.....x.x.......', snare: BACK, hat: HAT8 });
  const vBeatB = D({ kick: 'x.....x.x...x...', snare: BACK, hat: '8.5.8.5.8.5.8.5o' });
  const vFill = D({ kick: 'x.....x.x.......', snare: '....X.......X.67', hat: '8.5.8.5.8.5.8...' });
  const vToms = D({ kick: 'x.....x.x.......', snare: '....X...xx......', tomHi: '..........xx....', tomMid: '............xx..', tomLo: '..............xX', hat: '8.5.8.5.........' });
  const vBuild = D({ kick: 'x...x...x...x...', snare: '3.3.4.4.5.6.7789' });
  const vRide = D({ kick: 'x.....x.x.......', snare: BACK, ride: HAT8 });
  const vRideB = D({ kick: 'x.....x.x...x...', snare: BACK, ride: HAT8 });
  // a quiet beat: the stick across the rim
  const side = D({ kick: 'x.......x.x.....', rim: '....8.......8...', hatC: '7.4.7.4.7.4.7.4.' });
  const sideB = D({ kick: 'x.......x.x...x.', rim: '....8.......8.8.', hatC: '7.4.7.4.7.4.7.4.' });
  // the pre-chorus: four on the floor under open hats, then the snare on every beat, and the stop
  const preA = D({ kick: 'x...x...x...x...', snare: BACK, hatO: '7...6...7...6...' });
  const preAFill = D({ kick: 'x...x...x...x...', snare: '....X.......X.xx', hatO: '7...6...7.......' });
  const preB = D({ kick: 'x...x...x...x...', snare: 'X...X...X...X...', hatO: '7...6...7...6...' });
  const preStop = D({ kick: 'x...x...x.......', snare: 'X...X...X...6789' });
  // half time, and the fast punk beat (the snare on the off-beats) for the line
  const half = D({ kick: 'X.........x.....', snare: '........X.......', ride: '8...6...8...6...' });
  const halfB = D({ kick: 'X.....x...x.....', snare: '........X.......', ride: '8...6...8...6...' });
  const halfRoll = D({ kick: 'X.........x.....', snare: '........X.5.6789', ride: '8...6...........' });
  const slowFill = D({ kick: 'x.....x.........', snare: '....X...........', tomHi: '........X.......', tomLo: '............X...', crash: '8...............' });
  const polka = D({ kick: 'x...x...x...x...', snare: '..X...8...X...8.', crash: '8.......8.......', crash2: '....7.......7...' });
  const polkaOut = D({ kick: 'x...x...x.......', snare: '..X...8.xx......', tomHi: '..........xx....', tomMid: '............xx..', tomLo: '..............xX', crash: '8...............' });
  // the grandstand: two stamps and a clap
  const stamp = D({ tomLo: '8...8...........', tomMid: '6...6...........' });
  const stampK = D({ kick: '8...8...........', tomLo: '8...8...........', tomMid: '6...6...........', snare: '........7.......' });
  const stampOut = D({ kick: '8...8...........', tomLo: '8...8...........', tomMid: '6...6...........', snare: '........34567899' });
  const hit = D({ kick: 'X...............', snare: 'X...............', crash: 'X...............', crash2: 'X...............' });

  bars(ib, [stampA, stampB, stampA, stampRoll, drive, driveB, drive, driveToms]);
  crash(ib + 4, 1, true);
  bars(v1, [vBeat, vBeatB, vBeat, vFill, vBeat, vBeatB, vBeat, vToms, vBeat, vBeatB, vBeat, vFill, vBeat, vBeatB, vBeat, vBuild]);
  crash(v1);
  crash(v1 + 8, 0.9);
  bars(v2, [side, sideB, side, vFill, vRide, vRideB, vRide, vBuild]);
  crash(v2, 0.9);
  crash(v2 + 4, 0.9);
  for (const sec of [S.pre1, S.pre2]) {
    bars(sec.bar, [preA, preA, preA, preAFill, preB, preB, preB, preStop]);
    crash(sec.bar, 0.9);
    crash(sec.bar + 4, 0.9);
  }
  bars(S.chorus1.bar, [drive, driveB, drive, driveFill, drive, driveB, drive, driveToms, bash, bashB, bash, bashFill, bash, climb, bash, lastBar]);
  bars(S.chorus2.bar, [bash, bashB, bash, bashFill, bash, bashB, bash, bashToms, bash, bashB, bash, bashFill, bash, climb, bash, lastBar]);
  for (const sec of [S.chorus1, S.chorus2]) for (const k of [0, 4, 8, 12, 14]) crash(sec.bar + k, k % 8 === 0 ? 1 : 0.9, k % 8 === 0 || k === 14);
  // bridge: the rim, then the ride; floor tom and snare under Bb and C, and the stop
  const riseA = D({ kick: 'x...x...x...x...', snare: BACK, tomLo: '5.4.5.4.5.4.5.4.' });
  const riseB = D({ kick: 'x...x...x...x...', snare: '8...6...8...6...', tomLo: '6.5.6.5.6.5.6.5.' });
  const riseC = D({ kick: 'x...x...x...x...', snare: '8.4.8.4.8.5.8.6.', tomLo: '6.6.6.6.6.6.6.6.' });
  bars(bb, [side, sideB, side, vFill, vRide, vRideB, vRide, vToms, riseA, riseB, riseC, preStop]);
  crash(bb, 0.9);
  crash(bb + 4, 0.85);
  crash(bb + 8, 1, true);
  crash(bb + 10, 0.9);
  // final chorus
  bars(fb, [bash, bashB, bash, bashFill, bash, bashB, bash, slowFill, half, halfB, half, halfRoll, polka, climb, polka, polkaOut]);
  for (const k of [0, 4, 8, 12, 14]) crash(fb + k, 1, true);
  claps.play(s.hits('....6.......6...'), fb, 8);
  claps.play(s.hits('....6.......6...'), fb + 12, 4);
  // the chant and the last hit
  bars(cb, [stamp, stamp, stamp, stamp, stampK, stampK, stampK, stampOut, hit]);
  crash(cb, 1, true);
  kit.hit(cb, 'kick', 1);
  claps.play(s.hits('........X.......'), S.chant);

  // ── amps, faders, sends and master ───────────────────────────────────────────────────────────────────────────────────────────
  // the verses and the first half of the bridge sit under the choruses
  for (const gt of gtrs) {
    gt.auto('mix.gain', [
      [ib + 4, -5.5], [v1, -5.5, 'step'], [S.pre1.bar, -5, 'step'], [S.chorus1.bar, -4, 'step'], [v2, -5.5, 'step'], [S.pre2.bar, -5, 'step'], [S.chorus2.bar, -4, 'step'],
      [bb, -5.5, 'step'], [bb + 8, -6.5, 'step'], [bb + 10, -5.5, 'step'], [fb, -4, 'step'], [cb + 1, -4], [cb + 4, -8], [eb, -3, 'step'],
    ]);
  }
  chime.auto('mix.gain', [[eb, -6, 'step']]); // the last chord is the band's: the full D major chord comes forward
  // the rise starts low: the kit comes up under Bb and C
  kit.auto('mix.gain', [[bb + 8, -9.5, 'step'], [bb + 11, -8], [fb, -7, 'step']]);
  bass.auto('mix.gain', [[v1, -6, 'step'], [S.chorus1.bar, -5, 'step'], [v2, -6, 'step'], [S.chorus2.bar, -5, 'step'], [bb, -6, 'step'], [bb + 8, -6.5, 'step'], [fb, -5, 'step']]);
  // the leads: far away in the intro, wide apart for the chant at the end
  lead.auto('mix.reverb', [[ib, 0.32], [ib + 4, 0.16, 'step'], [v1, 0.12, 'step'], [S.chorus1.bar, 0.18, 'step'], [v2, 0.12, 'step'], [S.chorus2.bar, 0.18, 'step'], [bb, 0.24, 'step'], [fb, 0.18, 'step'], [fb + 8, 0.3, 'step'], [fb + 12, 0.18, 'step'], [cb, 0.3, 'step']]);
  lead.auto('mix.pan', [[S.chorus1.bar, -0.2, 'step'], [v2, 0, 'step'], [S.chorus2.bar, -0.2, 'step'], [bb, 0, 'step'], [bb + 8, -0.2, 'step'], [cb, -0.3, 'step'], [eb, -0.2, 'step']]);
  lead.auto('mix.delay', [[bb, 0.2, 'step'], [bb + 8, 0.1, 'step']]);
  s.setReverb({ time: 1.5, damp: 0.55, return: -11, lowCut: 200 });
  s.setDelay({ time: '1/8.', feedback: 0.28, return: -14, tone: 3800 });
  s.setMaster({ glue: 1, sat: 0.3, trim: 0 }); // AUTOTRIM's value
});
