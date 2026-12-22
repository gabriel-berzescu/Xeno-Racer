// Stop-Go Penalty: instrumental ska punk for Xeno-Racer Vol. 2, side A. 176 BPM; the verses in G minor, the choruses in B flat major,
// the last chorus in D flat major. A stop-go penalty: into the pit lane, stop in the box, ten seconds counted out while the race goes
// by, and go, furious, back out to make up the time. The brass is at the centre: a horn section (three trumpets with trombones an
// octave under them) has the tunes, three more trumpets make chords of its stabs, and one trombone on its own is the driver. Round
// them the punk band: two guitars, a bass, the kit, and a wood block for a clock.
//
// The idea: stop and go, at three sizes.
// In the hook: one accented note on the first beat (stop), a beat and a half of nothing, then four eighths up from the fifth below
// (F4 Bb4 C5 D5) into a long F5 that ends in a fall (go). Its answer starts on E flat and runs down; the third phrase runs up again
// and overshoots to G5, the top note of the tune, kept for that bar. Eight bars that ask (they end on C over the F chord) and eight
// that tell (they end on the key note).
// In the form: the verses skank (up-strokes on the off-beats with the amps turned down, a cross-stick, a bass that walks in quarters)
// and the trombone calls: up the pentatonic, a slide into the top note, held across the bar line, and the same way down. The section
// answers on the off-beats and its long notes fall. The last four bars of a verse are a ramp (palm mutes, the floor tom, the horns
// climbing in half notes to a note that rips up), and the choruses go flat out in straight punk with the section on the tune.
// And once, the penalty itself. After the second chorus comes the pit lane: one scale down from G5 to A3, every bar at half the speed
// of the one before (eighths, quarters, halves, a whole note), and the band brakes with it. The scale's last step, G, is the stop,
// but the chord under it is E flat and not G minor (an interrupted cadence), choked. Then nothing but the clock: ten counts on the
// wood block and the rim of the snare, a dotted half apart, which at 176 BPM is 1.02 s: the ten seconds are real ones, and their
// threes cut across the band's fours. The trombone has nothing to do. It yawns up a fifth and back; a car goes by (three trumpets far
// away with the run of the hook, the last note falling like an engine as it passes) and the trombone copies the fall; it tries the
// note a semitone above its G, twice, and stays there. That A flat is the way out: one guitar starts to chug on it, then both and the
// bass, the trombone climbs the A flat chord, on the tenth count a bell, the horns rip up from A flat, and the last chorus is in
// D flat, a minor third above the other two (E flat, A flat, D flat: the stop was the dominant of the dominant), on the fast beat
// with a snare on every off-beat, the second trumpets in thirds, and B flat 5 on top. The outro holds the last chord under a roll
// and ends going up: a rip of an octave, one hit, a fall.
//
// Harmony: verse   Gm | Gm | Cm | D, twice; Cm | Cm | Gm | Gm; Eb | Eb | F | F (the ramp)
//          chorus  Bb | Gm | Eb | F | Bb | Gm | Eb F | F, then the same eight ending on Bb   (I, vi, IV, V; power chords)
//          pit     Gm | Bb | Cm | D, and the stop on Eb
//          penalty no chord for six bars, then A flat for two
//          final   Db | Bbm | Gb | Ab | Db | Bbm | Gb Ab | Ab, then ending on Db;   outro  Db | Bbm | Db | Bbm | Gb | Ab | Db | Db, Db
// Form (110 bars, 2:30 and the ring-out): count 1, intro 8, verse 16, chorus 16, verse 16, chorus 16, pit 4, penalty 8, final 16,
// outro 8, end 1. The count-in is the clock too: four ticks.
// CLASH=1 and CLASH=2 are clean. CLASH=3 adds one line, and it is meant: in the first bar of the pit lane the scale's E flat 5
// passes, for an eighth on the weak half of beat 2, over the D of the guitars' G chord.
//
// The brass in the mix (measured with the instrument lab): the two section presets put a thump under every short or accented note
// (stabs on G4 alone: 20-60 Hz at -36 dB with horn-section and -45 dB with trumpet-section, where a held note has -63 dB and the
// soloists nothing at all), so the sections have a high-pass in their strips, under their lowest notes. The trombone's verse tune
// stays on the notes of G minor pentatonic: A and E flat would rub against the B flat and the D of the guitars' triads.
//
// Probe: ALBUM=1 ONLY=stop-go-penalty AUTOTRIM=1 SPEC=1 CLASH=1 npx vitest run tests/probes/album-render.test.ts
import { defineTrack } from '../song';
import type { Pattern } from '../song';

// ── vocabulary (eighth-note grid: 8 steps a bar) ─────────────────────────────────────────────────────────────────────────────
const rep = (tok: string, n: number): string => Array(n).fill(tok).join(' ');
// power chords for the choruses, the ramps and the pit lane
const PC: Record<string, string> = {
  G: '[G2,D3,G3]', Bb: '[Bb2,F3,Bb3]', C: '[C3,G3,C4]', D: '[D3,A3,D4]', Eb: '[Eb3,Bb3,Eb4]', F: '[F2,C3,F3]',
  Gb: '[Gb2,Db3,Gb3]', Ab: '[Ab2,Eb3,Ab3]', Db: '[Db3,Ab3,Db4]',
};
// the skank: triads on the top three strings, played as up-strokes on the off-beats
const TRI: Record<string, string> = { Gm: '[Bb3,D4,G4]', Cm: '[C4,Eb4,G4]', D: '[A3,D4,F#4]' };
/** Up-strokes on the four off-beats. */
const skank = (c: string): string => rep(`. ${TRI[c]}{up}`, 4);
/** The same with a dead-note scratch on every beat (chk-CHA). */
const scratch = (c: string): string => rep(`${TRI[c]}? ${TRI[c]}{up}`, 4);
/** Palm-muted eighths. */
const mute = (c: string): string => rep(`${PC[c]}{pm}`, 8);
/** Open eighths, the first one accented. */
const open = (c: string): string => `${PC[c]}! ${rep(PC[c], 7)}`;
/** Two chords in a bar, open eighths. */
const open2 = (a: string, b: string): string => `${PC[a]}! ${rep(PC[a], 3)} ${PC[b]}! ${rep(PC[b], 3)}`;
/** A bar of bass eighths on one note, the first accented. */
const roots = (n: string, art = ''): string => `${n}!${art} ${rep(`${n}${art}`, 7)}`;
/** A bar of walking quarters from four note names. */
const walk = (four: string): string => four.split(' ').map((n, i) => `${n}${i === 0 ? '!' : ''} -`).join(' ');

export default defineTrack({ id: 'stop-go-penalty', title: 'Stop-Go Penalty', genre: 'Punk', bpm: 176, bars: 110, tail: 3.5, album: 2, side: 'A', track: 3 }, (s) => {
  s.key('G', 'minor');
  const S = s.sections({ count: 1, intro: 8, verse1: 16, chorus1: 16, verse2: 16, chorus2: 16, pit: 4, penalty: 8, final: 16, outro: 8, end: 1 });

  // ── the band ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
  const kit = s.acousticKit('punk-kit', { gain: -7, reverb: 0.05 });
  const gtrL = s.guitar('punk-guitar-L', { name: 'gtrL', gain: -4, hp: 100, eqMid: -1.5, eqMidFreq: 300, eqMidQ: 0.8 });
  const gtrR = s.guitar('punk-guitar-R', { name: 'gtrR', gain: -4, hp: 100, eqMid: -1.5, eqMidFreq: 300, eqMidQ: 0.8 });
  const bass = s.bassGuitar('punk-bass', { gain: -5 });
  // the brass: the section (three trumpets, trombones an octave under them) carries the tunes; three more trumpets split off for
  // the chords of a stab and the thirds under a long note; one trombone on its own is the driver
  const horns = s.brass('horn-section', { name: 'horns', gain: -2, hp: 110, reverb: 0.15 });
  const tpts = s.brass('trumpet-section', { name: 'tpts', gain: -5, pan: 0.2, hp: 200, reverb: 0.15 });
  const bone = s.brass('trombone', { name: 'bone', gain: -1.5, pan: -0.1, hp: 120, reverb: 0.2 });
  // the race going by, heard from the pit box: three trumpets far away whose last note falls like a car's engine as it passes
  const far = s.brass({ preset: 'trumpet-section', fallDepth: 5, fallTime: 0.9 }, { name: 'far', gain: 0, hp: 200, lp: 3200, reverb: 0.5, delay: 0.2 });
  const air = s.riser('whoosh', { name: 'air', gain: -9 });
  // the clock: a wood block at two pitches
  const tick = s.perc({ preset: 'block', tune: 1.3 }, { name: 'tick', gain: 0, pan: 0.15, reverb: 0.12 });
  const tock = s.perc({ preset: 'block', tune: 0.95 }, { name: 'tock', gain: 0, pan: -0.15, reverb: 0.12 });
  const gtrs = [gtrL, gtrR];
  kit.groove({ humanize: { time: 3, vel: 0.07 } });
  bass.groove({ humanize: { time: 2, vel: 0.05 } });
  bone.groove({ humanize: { time: 5, vel: 0.05 } });

  const g = (bars: string[], gate = 1): Pattern => s.notes(bars.join(' | '), { res: 2, gate });
  const D = (lanes: Record<string, string>): Pattern => s.drums(lanes);

  // ── the hook: stop, then go ────────────────────────────────────────────────────────────────────────────────────────────────
  // in B flat; the last chorus plays it a minor third higher. Eight bars that ask (they end on C over the F chord) and eight that tell
  // (they end on the key note)
  const hookTop = [
    'Bb4! . . . F4 Bb4 C5 D5', 'F5 - - - - D5{fall} . .', 'Eb5! . . . Eb5 D5 C5 Bb4', 'C5 - - - - A4 . .',
    'Bb4! . . . F4 Bb4 C5 D5', 'G5! - - - - F5{fall} . .',
  ];
  const hookAsk = g([...hookTop, 'Eb5 - D5 - C5 - D5 -', 'C5!{fall} - - - . . . .'], 0.92);
  const hookTell = g([...hookTop, 'Eb5 - D5 - C5 - A4 -', 'Bb4!{fall} - - - . . . .'], 0.92);
  const hook = hookAsk.then(hookTell);
  // the second trumpets: the third on top of each stab, the third (once the fourth) under each long note
  const harmTop = [
    'D5! . . . . . . .', 'D5 - - - - Bb4{fall} . .', 'G5! . . . . . . .', 'A4 - - - - F4 . .',
    'D5! . . . . . . .', 'D5! - - - - D5{fall} . .',
  ];
  const harmAsk = g([...harmTop, 'C5 - Bb4 - A4 - Bb4 -', 'A4!{fall} - - - . . . .'], 0.92);
  const harmTell = g([...harmTop, 'C5 - Bb4 - A4 - F4 -', 'F4!{fall} - - - . . . .'], 0.92);
  const ASK_BB = ['Bb', 'G', 'Eb', 'F', 'Bb', 'G', 'Eb F', 'F'];
  const CHORUS_BB = [...ASK_BB.slice(0, 7), 'F', ...ASK_BB.slice(0, 7), 'Bb'];
  const CHORUS_DB = ['Db', 'Bb', 'Gb', 'Ab', 'Db', 'Bb', 'Gb Ab', 'Ab', 'Db', 'Bb', 'Gb', 'Ab', 'Db', 'Bb', 'Gb Ab', 'Db'];
  const chorusGtr = (ch: string[]): Pattern => g(ch.map((c) => (c.includes(' ') ? open2(c.split(' ')[0], c.split(' ')[1]) : open(c))));
  // the bass: roots in eighths; at the end of every four bars it walks through the chord into the next one
  const askBassBb = [roots('Bb1'), roots('G1'), roots('Eb2'), 'F2! F2 F2 F2 F2 F2 A1 A1', roots('Bb1'), roots('G1'), 'Eb2! Eb2 Eb2 Eb2 F2! F2 F2 F2', 'F2! F2 F2 F2 C2 C2 A1 A1'];
  const chorusBassBb = g([...askBassBb, ...askBassBb.slice(0, 7), 'Bb1! Bb1 Bb1 Bb1 D2 D2 F2 F2']);
  const askBassDb = [roots('Db2'), roots('Bb1'), roots('Gb1'), 'Ab1! Ab1 Ab1 Ab1 Ab1 Ab1 C2 C2', roots('Db2'), roots('Bb1'), 'Gb1! Gb1 Gb1 Gb1 Ab1! Ab1 Ab1 Ab1', 'Ab1! Ab1 Ab1 Ab1 Eb2 Eb2 C2 C2'];
  const chorusBassDb = g([...askBassDb, ...askBassDb.slice(0, 7), 'Db2! Db2 Db2 Db2 F2 F2 Ab2 Ab2']);

  // ── count-in: the clock, four ticks, and a snare pickup ─────────────────────────────────────────────────────────────────────
  for (let b = 0; b < 4; b++) (b % 2 === 0 ? tick : tock).hit(S.count.bar + b / 4, '', 0.9);
  kit.play(D({ snare: '............6.8.' }), S.count.bar, 1);

  // ── intro: the hook over ringing chords and the floor tom, then over the whole band ─────────────────────────────────────────
  horns.play(hookAsk, S.intro);
  for (const gt of gtrs) gt.play(g([...CHORUS_BB.slice(0, 4).map((c) => `${PC[c]}!{ring}:8`), open('Bb'), open('G'), open2('Eb', 'F'), open('F')]), S.intro);
  bass.play(chorusBassBb, S.intro);

  // ── verses: the skank. The trombone calls, the section answers on the off-beats ─────────────────────────────────────────────
  const VERSE = ['Gm', 'Gm', 'Cm', 'D', 'Gm', 'Gm', 'Cm', 'D', 'Cm', 'Cm', 'Gm', 'Gm'];
  const ramp = [mute('Eb'), mute('Eb'), mute('F'), `${rep(`${PC.F}{pm}`, 6)} ${PC.F} ${PC.F}`];
  const verseSkank = g([...VERSE.map(skank), ...ramp], 0.55);
  const verseScratch = g([...VERSE.map(scratch), ...ramp], 0.55);
  for (const sec of [S.verse1, S.verse2]) gtrL.play(verseSkank, sec);
  gtrR.play(verseSkank, S.verse1);
  gtrR.play(verseScratch, S.verse2); // verse 2: the right guitar scratches on the beats
  // the bass walks in quarters, and runs in eighths under the ramp
  const verseBass = g(
    [
      walk('G2 Bb2 D3 Bb2'), walk('G2 F2 Eb2 D2'), walk('C2 Eb2 G2 Eb2'), walk('D2 F#2 A2 C3'),
      walk('G2 Bb2 D3 Bb2'), walk('G2 D3 Bb2 B2'), walk('C3 Bb2 Ab2 G2'), walk('F#2 D2 E2 F#2'),
      walk('C2 Eb2 G2 Bb2'), walk('C3 Bb2 G2 Eb2'), walk('G2 Bb2 D3 Bb2'), walk('G2 D2 F2 E2'),
      roots('Eb2', '{pm}'), roots('Eb2', '{pm}'), roots('F2', '{pm}'), 'F2! F2 F2 F2 A2 A2 C3 C3',
    ],
    0.8,
  );
  for (const sec of [S.verse1, S.verse2]) bass.play(verseBass, sec);
  // the trombone: up the pentatonic and a slide into the top note, held across the bar line; then the same way down
  const call1 = ['. . G3 Bb3 C4 - D4~ -', '- - C4 Bb3 G3 - . .'];
  const call2 = ['. . Bb3 C4 D4 - F4~ -', '- - D4 C4 D4 - . .'];
  const rest = '. . . . . . . .';
  const boneVerse = g([...call1, rest, rest, ...call2, rest, rest, 'G4 - Eb4 - C4 - . .', rest, 'F4 - D4 - Bb3 - . .', rest], 0.95);
  // verse 2: the second call reaches a step higher, to G, and comes down to C, the root of the chord that answers it
  const boneVerse2 = g([...call1, rest, rest, '. . Bb3 C4 D4 - G4~ -', '- - F4 D4 C4 - . .', rest, rest, 'G4 - Eb4 - C4 - . .', rest, 'F4 - D4 - Bb3 - . .', rest], 0.95);
  bone.play(boneVerse, S.verse1.bar, 12, { vel: 1.1 });
  bone.play(boneVerse2, S.verse2.bar, 12, { vel: 1.1 });
  // the section: off-beat stabs up the chord and a long note that falls; then one-bar answers; then the ramp, which ends going up
  const rampHorns = ['G4 - - - Bb4 - - -', 'Eb5 - - - - - . .', 'A4 - - - C5 - - -', 'F5{doit} - - - - - . .'];
  const hornsVerse1 = g(
    [
      rest, rest, '. G4! . G4! . C5 . Eb5', 'D5!{fall} - - - . . . .',
      rest, rest, '. Eb5! . Eb5! . G5 . Eb5', 'F#5!{fall} - - - . . . .',
      rest, '. C5! . C5! . Eb5! . .', rest, '. Bb4! . Bb4! . D5! . .',
      ...rampHorns,
    ],
    0.92,
  );
  // verse 2: the first answer comes down and climbs the D chord, the one-bar answers reach higher
  const hornsVerse2 = g(
    [
      rest, rest, '. Eb5! . Eb5! . C5 . G4', 'F#4! - A4 - D5{fall} - . .',
      rest, rest, '. Eb5! . Eb5! . G5 . Eb5', 'F#5!{fall} - - - . . . .',
      rest, '. Eb5! . Eb5! . G5! . .', rest, '. D5! . D5! . G5! . .',
      ...rampHorns,
    ],
    0.92,
  );
  // and the second trumpets make chords of the stabs
  const tptsVerse2 = g(
    [
      rest, rest, '. G5! . G5! . Eb5 . C5', '. . . . F#5{fall} - . .',
      rest, rest, '. C5! . C5! . Eb5 . C5', 'D5!{fall} - - - . . . .',
      rest, '. C5! . C5! . Eb5! . .', rest, '. Bb4! . Bb4! . D5! . .',
      'Bb4 - - - Eb5 - - -', 'G5 - - - - - . .', 'C5 - - - F5 - - -', 'A5{doit} - - - - - . .',
    ],
    0.92,
  );
  horns.play(hornsVerse1, S.verse1);
  horns.play(hornsVerse2, S.verse2);
  tpts.play(tptsVerse2, S.verse2);

  // ── choruses: flat out, the section carries the tune ────────────────────────────────────────────────────────────────────────
  for (const sec of [S.chorus1, S.chorus2]) {
    for (const gt of gtrs) gt.play(chorusGtr(CHORUS_BB), sec);
    bass.play(chorusBassBb, sec);
    horns.play(hook, sec);
  }
  // the second trumpets come in by steps: in chorus 1, second time round, only the chords on the stabs; in chorus 2 the thirds under
  // the long notes as well; in the last chorus all of it from the start
  tpts.play(g(['D5! . . . . . . .', rest, 'G5! . . . . . . .', rest, 'D5! . . . . . . .', rest, rest, 'D5!{fall} - - - . . . .'], 0.92), S.chorus1.bar + 8, 8);
  tpts.play(harmTell, S.chorus2.bar + 8, 8);

  // ── the pit lane: one scale down two octaves, every bar at half the speed of the one before ─────────────────────────────────
  const p = S.pit.bar;
  horns.play(g(['D5 G5 F5 Eb5 D5 C5 Bb4 A4', 'G4 - F4 - Eb4 - D4 -', 'C4 - - - Bb3 - - -', 'A3 - - - - - - -'], 0.95), p, 4);
  for (const gt of gtrs) gt.play(g([open('G'), `${rep(`${PC.Bb}! .`, 4)}`, `${PC.C}!{ring}:4 ${PC.C}{ring}:4`, `${PC.D}!{ring}:8`]), p, 4);
  bass.play(g([roots('G1'), 'Bb1! . Bb1 . Bb1 . Bb1 .', 'C2!:4 C2:4', 'D2!:8']), p, 4);

  // ── the penalty: the band stops dead; ten counts a dotted half apart (1.02 s each); go ──────────────────────────────────────
  const q = S.penalty.bar;
  // the stop: the scale's last step, G, lands on E flat instead of G minor
  for (const gt of gtrs) gt.play(g([`${PC.Eb}! . . . . . . .`], 0.7), q, 1);
  bass.play(g(['Eb2! . . . . . . .'], 0.7), q, 1);
  horns.play(g(['G4! . . . . . . .'], 0.7), q, 1);
  tpts.play(g(['[Bb4,Eb5]! . . . . . . .'], 0.7), q, 1);
  // the clock
  for (let k = 1; k <= 10; k++) {
    (k % 2 === 1 ? tick : tock).hit(q + (3 * k) / 4, '', k >= 8 ? 1 : 0.85);
    kit.hit(q + (3 * k) / 4, 'rim', k >= 8 ? 0.9 : 0.7); // the drummer counts along on the rim
  }
  kit.hit(q + 7.5, 'bell', 1); // ten
  // the trombone, with nothing to do: a yawn up a fifth and back; it watches a car go by and copies its fall; it tries the note a
  // semitone above G, likes it, and climbs the A flat chord
  bone.play(
    g(
      [
        rest, 'G3 - - - D4~ - - -', '- - G3~ - - - . .', '. . . . . . F4 -',
        '- - D4~ - Bb3~ - G3~ -', '- . G3 Ab3~ G3~ Ab3~ - -', '- - - - C4~ - - -', 'Eb4~ - - - . . . .',
      ],
      1,
    ),
    q,
    8,
    { vel: 1.1 },
  );
  // a car goes by with the hook's run, and its last note falls away
  far.play(g(['. . . . F4@0.45 Bb4@0.6 C5@0.75 D5@0.9', 'F5!{fall} - - . . . . .']), q + 2, 2);
  far.auto('mix.pan', [[q + 2.4, -0.9], [q + 3, -0.25], [q + 3.6, 0.9]]);
  air.hit(q + 0.25, '', 0.8, 0, 5);
  air.hit(q + 2.25, '', 1, 0, 6);
  air.auto('mix.pan', [[q, 0.8], [q + 1.5, -0.8], [q + 2.25, -0.8, 'step'], [q + 3.75, 0.8]]);
  // the engine: one guitar on A flat, then both and the bass, opening up
  gtrL.play(g([mute('Ab')], 0.9), q + 6, 1, { vel: 0.8 });
  for (const gt of gtrs) gt.play(g([`${rep(`${PC.Ab}{pm}`, 4)} ${PC.Ab}! ${rep(PC.Ab, 3)}`]), q + 7, 1);
  bass.play(g([roots('Ab1')]), q + 7, 1);
  // on the tenth count the horns take the A flat and rip up into the last chorus
  horns.play(g(['. . . . Ab4!{doit} - - .']), q + 7, 1);
  tpts.play(g(['. . . . Eb5!{doit} - - .']), q + 7, 1);

  // ── final chorus: a minor third up, in D flat, on the fast beat ─────────────────────────────────────────────────────────────
  for (const gt of gtrs) gt.play(chorusGtr(CHORUS_DB), S.final);
  bass.play(chorusBassDb, S.final);
  horns.play(hook.transpose(3), S.final);
  tpts.play(harmAsk.then(harmTell).transpose(3), S.final);

  // ── outro: the hook's two rising phrases, a broad cadence, a held chord that rips up, the last hit ──────────────────────────
  const ob = S.outro.bar;
  const OUTRO = ['Db', 'Bb', 'Db', 'Bb', 'Gb', 'Ab', 'Db', 'Db'];
  for (const gt of gtrs) gt.play(g(OUTRO.map(open)), S.outro);
  bass.play(g([roots('Db2'), roots('Bb1'), roots('Db2'), roots('Bb1'), roots('Gb1'), 'Ab1! Ab1 Ab1 Ab1 Ab1 Ab1 C2 C2', roots('Db2'), roots('Db2')]), S.outro);
  horns.play(
    g(
      [
        'Db5! . . . Ab4 Db5 Eb5 F5', 'Ab5 - - - - F5{fall} . .', 'Db5! . . . Ab4 Db5 Eb5 F5', 'Bb5! - - - - Ab5{fall} . .',
        'Gb5 - - - F5 - - -', 'Eb5 - - - C5 - - -', 'Db5!{doit} - - - - - - -', '- - - - - . . .',
      ],
      0.95,
    ),
    S.outro,
  );
  tpts.play(
    g(
      [
        'F5! . . . . . . .', 'F5 - - - - Db5{fall} . .', 'F5! . . . . . . .', 'F5! - - - - F5{fall} . .',
        'Eb5 - - - Db5 - - -', 'C5 - - - Ab4 - - -', 'F5!{doit} - - - - - - -', '- - - - - . . .',
      ],
      0.95,
    ),
    S.outro,
  );
  // the last rip and the last fall are an octave deep
  for (const h of [horns, tpts]) {
    h.set('fallDepth', 12, ob + 6);
    h.set('fallTime', 0.4, ob + 6);
  }
  const eb = S.end.bar;
  for (const gt of gtrs) gt.play(g([`${PC.Db}!{ring}:8`]), eb, 1);
  bass.play(g(['Db2!{ring}:8']), eb, 1);
  horns.play(g(['Db5!{fall} - . . . . . .']), eb, 1);
  tpts.play(g(['[F5,Ab5]!{fall} - . . . . . .']), eb, 1);

  // ── the amps: turned down to a crunch for the skank, up for the ramps and the choruses ──────────────────────────────────────
  for (const gt of gtrs) {
    const a = gt.param('gain');
    gt.auto('gain', [
      [S.verse1.bar, 0.36, 'step'], [S.verse1.bar + 12, a, 'step'], [S.chorus1.bar, a + 0.03, 'step'],
      [S.verse2.bar, 0.36, 'step'], [S.verse2.bar + 12, a, 'step'], [S.chorus2.bar, a + 0.03, 'step'],
      [q + 6, 0.4, 'step'], [q + 7.75, a + 0.05], [S.final.bar, a + 0.04, 'step'],
    ]);
  }

  // ── drums ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  const HAT8 = '8.6.8.6.8.6.8.6.';
  const SKA_HAT = '4.8.4.8.4.8.4.8.'; // the off-beats lead
  // the verse: kick on 1 and 3, a cross-stick on 2 and 4
  const ska = D({ kick: 'x.......x.......', rim: '....x.......x...', hat: SKA_HAT });
  const skaB = D({ kick: 'x.......x.x.....', rim: '....x.......x...', hat: SKA_HAT });
  const skaFill = D({ kick: 'x.......x.......', rim: '....x...........', snare: '............7.89', hat: '4.8.4.8.4.8.....' });
  const skaFill2 = D({ kick: 'x.......x.......', rim: '....x...........', snare: '..........7.8...', tomHi: '............xx..', tomMid: '..............xx', hat: '4.8.4.8.4.......' });
  // verse 2: the snare takes beat 4 and the hat opens on the last off-beat
  const ska2 = D({ kick: 'x.......x.......', rim: '....x...........', snare: '............x...', hat: '4.8.4.8.4.8.4.o.' });
  const ska2B = D({ kick: 'x.......x.x.....', rim: '....x...........', snare: '............x...', hat: '4.8.4.8.4.8.4.o.' });
  const tomBeat = D({ kick: 'x...x...x...x...', snare: '....x.......x...', tomLo: '6.5.6.5.6.5.6.5.' });
  const snare8 = D({ kick: 'x...x...x...x...', snare: '5.5.6.6.7.7.8.8.' });
  const roll = D({ kick: 'x...x...x...x...', snare: '5.5.6.6.66777788' });
  // the chorus: straight punk, snare on 2 and 4
  const punk = D({ kick: 'x.....x.x.....x.', snare: '....X.......X...', hat: HAT8 });
  const punkFill = D({ kick: 'x.....x.x.......', snare: '....X.......6789', hat: '8.6.8.6.8.6.....' });
  const punkToms = D({ kick: 'x.....x.x.......', snare: '....X...xx......', tomHi: '..........xx....', tomMid: '............xx..', tomLo: '..............xX', hat: '8.6.8.6.........' });
  const punkRide = D({ kick: 'x.....x.x.....x.', snare: '....X.......X...', ride: HAT8 });
  const punkRideFill = D({ kick: 'x.....x.x.......', snare: '....X.......6789', ride: '8.6.8.6.8.6.....' });
  const bigFill = D({ kick: 'x.......x.......', snare: 'X.x.x.x.6789....', tomHi: '............xx..', tomLo: '..............xX' });
  // the last chorus: the fast beat, a snare on every off-beat
  const polkaRide = D({ kick: 'x...x...x...x...', snare: '..X...8...X...8.', ride: '8...7...8...7...' });
  const polkaCrash = D({ kick: 'x...x...x...x...', snare: '..X...8...X...8.', crash: '8.......8.......', crash2: '....7.......7...' });
  const polkaFill = D({ kick: 'x...x...x.......', snare: '..X...8...X.5678', ride: '8...7...8.......' });
  const polkaToms = D({ kick: 'x...x...........', snare: '..X...8.xx......', tomHi: '..........xx....', tomMid: '............xx..', tomLo: '..............xX' });
  const crash = (bar: number, v = 1, second = false): void => {
    kit.hit(bar, 'crash', v);
    if (second) kit.hit(bar, 'crash2', v * 0.85);
  };
  /** Places one bar of drums per entry. */
  const bars = (at: number, list: Pattern[]): void => list.forEach((pat, i) => kit.play(pat, at + i, 1));

  // intro
  bars(S.intro.bar, [tomBeat, tomBeat, tomBeat, punkToms, punk, punk, punk, bigFill]);
  crash(S.intro.bar, 1, true);
  crash(S.intro.bar + 4, 1);
  // verses
  bars(S.verse1.bar, [ska, skaB, ska, skaFill, ska, skaB, ska, skaFill2, ska, skaB, ska, skaFill, tomBeat, tomBeat, snare8, roll]);
  bars(S.verse2.bar, [ska2, ska2B, ska2, skaFill, ska2, ska2B, ska2, skaFill2, ska2, ska2B, ska2, skaFill, tomBeat, tomBeat, snare8, roll]);
  for (const sec of [S.verse1, S.verse2]) {
    crash(sec.bar, 0.8);
    crash(sec.bar + 12, 0.8);
  }
  // choruses: a crash with every stab of the hook
  for (const sec of [S.chorus1, S.chorus2]) {
    const c = sec.bar;
    bars(c, [punk, punk, punk, punkFill, punk, punk, punk, punkToms, punkRide, punkRide, punkRide, punkRideFill, punkRide, punkRide, punkRide, bigFill]);
    for (const k of [0, 8]) {
      crash(c + k, 1, true);
      crash(c + k + 2, 0.85);
      crash(c + k + 4, 0.9);
    }
  }
  // the pit lane: eighths, quarters, halves, one hit
  bars(p, [
    punk,
    D({ kick: 'x.......x.......', snare: '....X.......X...', hat: '8...8...8...8...' }),
    D({ kick: 'x...............', snare: '........X.......', hat: '8.......8.......' }),
    D({ kick: 'x...............', crash2: '7...............' }),
  ]);
  crash(p, 0.9);
  // the penalty: the stop, choked; nothing but the clock; then two kicks and the fill on the tenth count
  kit.play(D({ kick: 'X...............', snare: 'X...............', crash: 'm...............', crash2: 'm...............' }), q, 1);
  kit.play(D({ kick: '6...6...........', snare: '........6.67....', tomHi: '............77..', tomLo: '..............78' }), q + 7, 1);
  // final chorus
  const f = S.final.bar;
  bars(f, [polkaRide, polkaRide, polkaRide, polkaFill, polkaRide, polkaRide, polkaRide, polkaToms, polkaCrash, polkaCrash, polkaCrash, polkaFill, polkaCrash, polkaCrash, polkaCrash, bigFill]);
  for (const k of [0, 8]) {
    crash(f + k, 1, true);
    crash(f + k + 2, 0.85);
    crash(f + k + 4, 0.9);
  }
  // outro: the fast beat, the roll under the held chord, the last hit
  bars(ob, [polkaCrash, polkaCrash, polkaCrash, polkaCrash, polkaRide, polkaToms, D({ kick: 'x.......x.......', snare: '3344556677889999', crash: 'X...............' }), D({ kick: 'x.......x.......', snare: '6677889999999999' })]);
  crash(ob, 1, true);
  crash(ob + 4, 1);
  kit.play(D({ kick: 'X...............', snare: 'X...............', crash: 'X...............', crash2: 'X...............' }), eb, 1);

  // ── sends and master ────────────────────────────────────────────────────────────────────────────────────────────────────────
  // the trombone alone in the pit box gets more room and comes forward
  bone.auto('mix.reverb', [[q, 0.32, 'step']]);
  bone.auto('mix.gain', [[q, 0.5, 'step']]);
  bone.auto('mix.delay', [[q, 0.15, 'step']]);
  s.setReverb({ time: 1.3, damp: 0.55, return: -11, lowCut: 200 });
  s.setDelay({ time: '1/8.', feedback: 0.25, return: -14, tone: 3800 });
  s.setMaster({ glue: 1, sat: 0.3, trim: 0.4 }); // AUTOTRIM's value
});
