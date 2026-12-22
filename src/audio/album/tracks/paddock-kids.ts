// Paddock Kids: punk for Xeno-Racer Vol. 2, side A. 188 BPM, E major, 112 bars, 2:26 and the ring-out.
// The kids who grow up in the paddock: karts, a helmet handed down from a brother, sleeping in the van, racing each other on bicycles
// between the trucks. One day they will be on that grid. At the centre is the gang, singing: the kids in two parts (a third in the last
// chorus), a syllable to a note, `gang-shout` for the "hey!"s between; round them a fast, bright punk band: kit, two single-take guitars
// hard left and right, a bass guitar, a lead guitar that talks in the verses, and the kids' stamping and clapping.
//
// The idea: the playground chant. Children everywhere tease each other on the same notes, so-mi, so-mi-la-so-mi (here B G#, B G# C# B G#,
// "naa naa, na na na-na na"). The song opens on it, sung by the kids over stamps and claps ("Slow-coach! Can't catch us, slow-coach!"),
// and turns it into its chorus. The voices sing vowels, not words, so the song has a text of which only the vowels are heard:
//   chorus  Paddock kids, we're the paddock kids, we race all day       (the chant, then up to E5 and down over A)
//           Helmet handed down from my brother's, now it's mine          (the chant, then up to D#5 over B)
//           Round and round between the trucks on our bikes              (the chant a fourth higher, on the IV, and so-mi home)
//           Lights out and away we go                                    (a scale up from A4 to the peak, G#5, held over E)
// The second voice sings a third or a sixth under the tune, note for note (the same syllables); in the last chorus sopranos sing a
// descant of long notes over both, up to B5. The verses are the band's: the lead guitar talks for two bars (repeated notes, a scoop at
// the end like a question), the kids answer "slow-coach!" on the so-mi of the next chord (E5 C#5 over A, F#5 D#5 over B), and the gang
// shouts "hey!" in the gap the guitars leave on beat 2. The pre-chorus holds "whoa" in two parts over an E5 pedal and stops for a beat.
// The bridge is the chase between the trucks: the chant as a round, the kids on the left, the kids on the right two beats later, the
// lead guitar two beats after them (B, G# and C# are all in C#m7 and E6, so any two of them agree); then "whoa" climbs back.
// Growing up: at the end the chant comes back, the kids alone, then once more with grown voices an octave under them (tenors on the
// chant, basses a third under it), while the kids' own formants slide down from +3 semitones to 0: they are on the grid now. The band
// strikes the five red lights, one every half bar on B, the gang counting them ("one, two, three, four, five": ah oo ee oh ah, the kids
// up B C# D# E F#, the men an octave under, the shouts on B3, the basses on B2); a silence of five eighths; lights out: "GO!" on E, every
// voice on one chord (E3 E4 G#4 E5 G#5 B5) and the band's last hit.
//
// Harmony (one chord a bar): verse   E E A B, three times, then C#m A F#m B
//                             pre     C#m A E B C#m A F#m B (the band stops on the last B)
//                             chorus  E E C#m A | E E F#m B | A A E E | F#m B E E
//                             bridge  C#m C#m C#m C#m A A B B
// Form (bars): intro 8 (the chant over stamps and claps, again with the second voice and the guitars muttering, then the band with the
// lead guitar playing the chorus's first phrase), verse1 16, pre1 8, chorus1 16 (the first phrase in unison), verse2 8, pre2 8, chorus2 16
// (two parts throughout, claps), bridge 8, final 16 (the descant), outro 8 (the chant, grown up; the lights; GO).
// CLASH=1, 2 and 3 are clean.
//
// The voices: every sung part is the `whoa` preset (a gang of five in legato mode, one note at a time) with its glide off, so that every
// note that is not slid (`~`) is a new syllable with a hard onset (a consonant). The kids are `voiceType: 'soprano'` (the second voice
// 'alto') with `formantShift: 3` (smaller heads), little vibrato and a straight tone; the grown-ups are the preset's tenors and 'bass'. A
// formant voice has little above 1.2 kHz: every voice channel has a bell at 2.8 kHz (+7 dB) and a high shelf (+5 dB from 5 kHz).
// The pre-chorus and the bridge's climb hold the guitars and the voices back by 2.5 to 3 dB, so that the choruses land 2 LU above them.
//
// Probe: ALBUM=1 ONLY=paddock-kids SPEC=1 CLASH=1 npx vitest run tests/probes/album-render.test.ts
import { defineTrack } from '../song';
import type { Pattern, VoiceOpts } from '../song';

// ── vocabulary (eighth-note grid: 8 steps a bar) ─────────────────────────────────────────────────────────────────────────────
const rep = (tok: string, n: number): string => Array(n).fill(tok).join(' ');
const PC: Record<string, string> = { E: '[E2,B2,E3]', 'F#': '[F#2,C#3,F#3]', A: '[A2,E3,A3]', B: '[B2,F#3,B3]', 'C#': '[C#3,G#3,C#4]' };
const ROOT: Record<string, string> = { E: 'E', 'F#m': 'F#', A: 'A', B: 'B', 'C#m': 'C#' };
const LOW: Record<string, string> = { E: 'E1', 'F#': 'F#1', A: 'A1', B: 'B1', 'C#': 'C#2' };
const pc = (ch: string): string => PC[ROOT[ch]];
const lo = (ch: string): string => LOW[ROOT[ch]];
/** Palm-muted eighths. */
const pmBar = (ch: string): string => rep(`${pc(ch)}{pm}`, 8);
/** Open eighths, the first one accented. */
const openBar = (ch: string): string => `${pc(ch)}! ${rep(pc(ch), 7)}`;
/** Two big strums a bar, left ringing. */
const halfRing = (ch: string): string => `${pc(ch)}!{ring}:4 ${pc(ch)}{ring}:4`;
const bassBar = (ch: string, art = ''): string => `${lo(ch)}!${art} ${rep(`${lo(ch)}${art}`, 7)}`;

// ── the chart: one chord a bar ───────────────────────────────────────────────────────────────────────────────────────────────
const CH = {
  verseUnit: ['E', 'E', 'A', 'B'],
  verseTurn: ['C#m', 'A', 'F#m', 'B'],
  pre: ['C#m', 'A', 'E', 'B', 'C#m', 'A', 'F#m', 'B'],
  chorus: ['E', 'E', 'C#m', 'A', 'E', 'E', 'F#m', 'B', 'A', 'A', 'E', 'E', 'F#m', 'B', 'E', 'E'],
  bridge: ['C#m', 'C#m', 'C#m', 'C#m', 'A', 'A', 'B', 'B'],
};

// ── the words: only their vowels are sung, a syllable to a note ──────────────────────────────────────────────────────────────
/** The playground chant, so-mi, so-mi-la-so-mi: "Slow-coach, can't catch us, slow-coach!" */
const CHANT = ['B4 - - - G#4 - - -', 'B4 - G#4 - C#5 B4 G#4 -'];
const CHANT_W = 'oh oh | ah eh ah oh oh';
/** The chant a third (and a sixth) under. */
const CHANT_LOW = ['G#4 - - - E4 - - -', 'G#4 - E4 - E4 G#4 E4 -'];
/** The chorus tune: the chant twice, the chant on the fourth degree, and the climb to the peak. */
const TUNE = [
  'B4 - - - G#4 - - -', 'B4 - G#4 - C#5 B4 G#4 -', 'C#5 - - - E5 - - -', 'C#5 - B4 - A4 - . .', // Pad-dock kids, we're the pad-dock kids, we race all day
  'B4 - - - G#4 - - -', 'B4 - G#4 - C#5 B4 G#4 -', 'A4 - - - C#5 - - -', 'D#5 - C#5 - B4 - . .', // Hel-met hand-ed down from my bro-ther's, now it's mine
  'E5 - - - C#5 - - -', 'E5 - C#5 - F#5 E5 C#5 -', 'B4 - - - G#4 - - -', 'B4 - - - . . . .', // Round and round be-tween the trucks on our bikes
  'A4 - B4 - C#5 - - -', 'D#5 - E5 - F#5 - - -', 'G#5 - - - - - - -', 'E5~ - - - . . . .', // Lights out and a-way we go-o
];
const TUNE_W = [
  'ah oh | ee ee eh ah oh | ee ee | eh ah eh',
  'eh eh | ah eh ah oh ah | oh eh | ah ee ah',
  'ah eh | ah ee ee eh ah | oh ah | ah',
  'ah ah eh | ah eh ee | oh | oh',
].join(' | ');
/** The second voice, a third or a sixth under the tune, note for note. */
const SECOND = [
  'G#4 - - - E4 - - -', 'G#4 - E4 - E4 G#4 E4 -', 'E4 - - - G#4 - - -', 'A4 - E4 - C#4 - . .',
  'G#4 - - - E4 - - -', 'G#4 - E4 - E4 G#4 E4 -', 'F#4 - - - A4 - - -', 'B4 - A4 - F#4 - . .',
  'C#5 - - - A4 - - -', 'C#5 - A4 - A4 C#5 A4 -', 'G#4 - - - E4 - - -', 'G#4 - - - . . . .',
  'F#4 - G#4 - A4 - - -', 'B4 - C#5 - D#5 - - -', 'E5 - - - - - - -', 'B4~ - - - . . . .',
];
/** The descant of the last chorus: long notes over the tune. */
const DESCANT = [
  'G#5 - - - - - - -', '- - - - E5 - - -', 'G#5 - - - - - - -', 'A5 - - - E5 - . .',
  'G#5 - - - - - - -', 'B5 - - - G#5 - - -', 'A5 - - - - - - -', 'F#5 - - - - - . .',
  'A5 - - - - - - -', 'E5 - - - A5 - - -', 'G#5 - - - B5 - - -', 'G#5 - - - . . . .',
  'F#5 - - - A5 - - -', 'B5 - - - - - - -', 'B5 - - - - - - -', 'G#5~ - - - . . . .',
];
const DESCANT_W = 'ah | ah | ah | ah oh | ah | ah ah | ah | oh | ah | ah ah | ah ah | oh | ah ah | ah | ah | oh';
/** The pre-chorus: the gang holds "whoa" in two parts. */
const PRE_TOP = [
  'E5 - - - - - - -', '- - - - C#5 - E5 -', 'E5 - - - - - - -', 'D#5 - - - - - . .',
  'E5 - - - - - - -', '- - - - C#5 - E5 -', 'F#5 - - - - - - -', '- - - - . . . .',
];
const PRE_TOP_W = 'oh | oh ah | oh | oh | oh | oh ah | ah';
const PRE_LOW = [
  'G#4 - - - - - - -', 'A4 - - - A4 - C#5 -', 'G#4 - - - - - - -', 'B4 - - - - - . .',
  'G#4 - - - - - - -', 'A4 - - - A4 - C#5 -', 'A4 - - - - - - -', 'B4 - - - . . . .',
];
const PRE_LOW_W = 'oh | oh oh ah | oh | oh | oh | oh oh ah | ah | ah';
/** The bridge's climb back to the chorus. */
const CLIMB_TOP = ['C#5 - - - - - - -', 'E5 - - - - - - -', 'D#5 - - - - - - -', 'F#5 - - - - - . .'];
const CLIMB_LOW = ['A4 - - - - - - -', 'C#5 - - - - - - -', 'B4 - - - - - - -', 'D#5 - - - - - . .'];
const CLIMB_W = 'oh | oh | ah | ah';
/** The verse: the lead guitar talks (two bars), the kids answer "slow-coach!" on the so-mi of the next chord. */
const CALLS = [
  ['. . B4 B4 B4 - G#4~ -', 'B4 - E5~ - - - . .'],
  ['. . E5 E5 C#5 - B4 -', 'G#4 - B4 - G#4~ - E4 -'],
  ['. . B4 C#5 E5 - E5 -', 'F#5~ - E5 - C#5 - B4 -'],
  ['. . G#4 G#4 B4 - G#4 -', 'C#5~ - - - A4 - . .'],
  ['. B4 B4 B4 . B4 C#5 B4', 'E5~ - - - B4 - G#4 -'],
  ['. . G#4 G#4 B4 - C#5 -', 'E5~ - - - C#5 - . .'],
];
/** The five red lights, one a half bar, then the silence, then the start: the gang counts them. */
const LIGHTS = ['B4 - - - C#5 - - -', 'D#5 - - - E5 - - -', 'F#5 - - . . . . .', '. . . . . . . .'];
const LIGHTS_W = 'ah oo | ee oh | ah'; // one, two, three, four, five

/** Gives every note of a line its vowel, in order. */
const withWords = (bars: string[], words: string): string => {
  const v = words.split(/[\s|]+/).filter(Boolean);
  let i = 0;
  const out = bars
    .join(' | ')
    .split(' ')
    .map((tok) => (/^[A-G]/.test(tok) ? `${tok}{${v[i++] ?? '??'}}` : tok))
    .join(' ');
  if (i !== v.length) throw new Error(`paddock-kids: ${v.length} vowels for ${i} notes in "${bars[0]} ..."`);
  return out;
};

export default defineTrack({ id: 'paddock-kids', title: 'Paddock Kids', genre: 'Punk', bpm: 188, bars: 112, tail: 3.5, album: 2, side: 'A', track: 9 }, (s) => {
  s.key('E', 'major');
  const S = s.sections({ intro: 8, verse1: 16, pre1: 8, chorus1: 16, verse2: 8, pre2: 8, chorus2: 16, bridge: 8, final: 16, outro: 8 });

  // ── the band ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
  const kit = s.acousticKit('punk-kit', { gain: -7, reverb: 0.05 });
  const gtrL = s.guitar('punk-guitar-L', { name: 'gtrL', gain: -5, hp: 100 });
  const gtrR = s.guitar('punk-guitar-R', { name: 'gtrR', gain: -5, hp: 100 });
  const gtrs = [gtrL, gtrR];
  const bass = s.bassGuitar('punk-bass', { gain: -5 });
  const lead = s.guitar('lead-guitar', { name: 'lead', gain: -8, hp: 160, reverb: 0.14, delay: 0.1 });
  const crowd = s.worldKit({ preset: 'crowd', people: 10 }, { name: 'crowd', gain: -10, reverb: 0.15 });
  kit.groove({ humanize: { time: 3, vel: 0.07 } });
  bass.groove({ humanize: { time: 2, vel: 0.05 } });
  lead.groove({ humanize: { time: 4, vel: 0.06 } });

  // ── the voices ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
  // a voice has little above 1.2 kHz: a bell at 2.8 kHz (the singer's formant) and a high shelf on every voice channel
  const VOX = { hp: 150, eqMid: 7, eqMidFreq: 2800, eqMidQ: 0.8, eqHigh: 5, eqHighFreq: 5000 } as const;
  // the kids: the gang's "whoa" with smaller heads (formants up 3 semitones), a straight tone, a consonant at every syllable
  const KID: VoiceOpts = { preset: 'whoa', voiceType: 'soprano', formantShift: 3, glide: 0, scoop: 0.5, vibDepth: 5, tension: 0.7, breath: 0.2, drive: 5, onset: 'hard', onsetLevel: 0.5, attack: 0.02, release: 0.14 };
  const kidsL = s.voice(KID, { name: 'kidsL', gain: -2, pan: -0.35, reverb: 0.14, ...VOX });
  const kidsR = s.voice({ ...KID, bend: 0.07 }, { name: 'kidsR', gain: -2, pan: 0.35, reverb: 0.14, ...VOX });
  const kids2 = s.voice({ ...KID, voiceType: 'alto' }, { name: 'kids2', gain: -4, pan: 0.1, reverb: 0.14, ...VOX });
  const desc = s.voice({ ...KID, singers: 4, formantShift: 3.5, vibDepth: 9, attack: 0.05 }, { name: 'descant', gain: -5, pan: -0.1, reverb: 0.2, ...VOX });
  // the grown-ups: the same gang at full size
  const GROWN: VoiceOpts = { preset: 'whoa', glide: 0, onset: 'hard', onsetLevel: 0.5, release: 0.16 };
  const grown = s.voice(GROWN, { name: 'grown', gain: -3, pan: 0.15, reverb: 0.14, ...VOX, hp: 110 });
  const grownB = s.voice({ ...GROWN, voiceType: 'bass' }, { name: 'grownB', gain: -5, pan: -0.15, reverb: 0.14, ...VOX, hp: 80 });
  const shoutL = s.voice('gang-shout', { name: 'shoutL', gain: -2.5, pan: -0.5, reverb: 0.12 });
  const shoutR = s.voice({ preset: 'gang-shout', bend: 0.08 }, { name: 'shoutR', gain: -2.5, pan: 0.5, reverb: 0.12 });
  const kids = [kidsL, kidsR];

  const g = (bars: string[], gate = 1): Pattern => s.notes(bars.join(' | '), { res: 2, gate });
  const sung = (bars: string[], words: string, gate = 0.9): Pattern => s.notes(withWords(bars, words), { res: 2, gate });
  const D = (lanes: Record<string, string>): Pattern => s.drums(lanes);
  /** "Hey!" from both takes, on the eighth `at` (0-7) of a bar. */
  const hey = (bar: number, note = 'B3', at = 6): void => {
    const toks = Array(8).fill('.');
    toks[at] = `${note}!`;
    for (const take of [shoutL, shoutR]) take.play(s.notes(toks.join(' '), { res: 2 }), bar, 1);
  };

  const chant = sung(CHANT, CHANT_W);
  const chantLow = sung(CHANT_LOW, CHANT_W);
  const tune = sung(TUNE, TUNE_W);
  const second = sung(SECOND, TUNE_W);
  const descant = sung(DESCANT, DESCANT_W, 0.95);

  // ── intro: the playground, then the band ───────────────────────────────────────────────────────────────────────────────────
  const ib = S.intro.bar;
  for (const k of kids) k.play(chant, ib, 2);
  for (const k of kids) k.play(chant, ib + 2, 2);
  kids2.play(chantLow, ib + 2, 2);
  for (const gt of gtrs) gt.play(g([pmBar('E'), pmBar('E')], 0.9), ib + 2, 2);
  bass.play(g([bassBar('E', '{pm}'), bassBar('E', '{pm}')], 0.9), ib + 2, 2);
  const introChart = ['E', 'E', 'C#m', 'A'];
  for (const gt of gtrs) gt.play(g(introChart.map(openBar)), ib + 4, 4);
  bass.play(g(introChart.map((c) => bassBar(c))), ib + 4, 4);
  lead.play(g(TUNE.slice(0, 4), 0.95), ib + 4, 4);
  hey(ib + 7, 'A3');

  // ── verses: the lead guitar talks, the kids answer ─────────────────────────────────────────────────────────────────────────
  /** A verse unit of four bars: palm mutes, the B bar with a stab and a gap for the "hey!". */
  const unitGtr = (chs: string[], last: string): string[] => [...chs.slice(0, 3).map(pmBar), last];
  const stabBar = (ch: string): string => `${pc(ch)}! - . . ${pc(ch)}{pm} ${pc(ch)}{pm} ${pc(ch)} ${pc(ch)}`;
  const stabBass = (ch: string): string => `${lo(ch)}! - . . ${lo(ch)}{pm} ${lo(ch)}{pm} ${lo(ch)} ${lo(ch)}`;
  const verseGtrA = g(unitGtr(CH.verseUnit, stabBar('B')), 0.9);
  const verseBassA = g([...CH.verseUnit.slice(0, 3).map((c) => bassBar(c, '{pm}')), stabBass('B')], 0.9);
  const verseGtrT = g([...CH.verseTurn.slice(0, 3).map(pmBar), `${rep(`${pc('B')}{pm}`, 4)} ${rep(pc('B'), 4)}`], 0.9);
  const verseBassT = g([...CH.verseTurn.slice(0, 3).map((c) => bassBar(c, '{pm}')), 'B1!{pm} B1{pm} B1{pm} B1{pm} B1 B1 C#2 D#2'], 0.9);
  const answerA = sung(['E5 - - - C#5 - . .'], 'oh oh'); // over A
  const answerA2 = sung(['C#5 - - - A4 - . .'], 'oh oh'); // over A, the second voice; over F#m, the tune
  const answerB = sung(['F#5 - - - D#5 - . .'], 'oh oh'); // over B
  const answerB2 = sung(['D#5 - - - B4 - . .'], 'oh oh');
  /** A verse: `units` units of four bars, the last one the turn; the kids answer in two parts from unit `harmonyFrom` on. */
  const verse = (bar: number, units: number, calls: string[][], harmonyFrom: number): void => {
    for (let u = 0; u < units; u++) {
      const b = bar + u * 4;
      const turn = u === units - 1;
      const harmony = u >= harmonyFrom;
      for (const gt of gtrs) gt.play(turn ? verseGtrT : verseGtrA, b, 4);
      bass.play(turn ? verseBassT : verseBassA, b, 4);
      lead.play(g(calls[u], 0.92), b, 2);
      if (!turn) {
        for (const k of kids) k.play(answerA, b + 2, 1);
        if (harmony) kids2.play(answerA2, b + 2, 1);
        hey(b + 3, 'B3', 2);
      } else {
        for (const k of kids) k.play(answerA2, b + 2, 1);
        for (const k of kids) k.play(answerB, b + 3, 1);
        if (harmony) kids2.play(answerB2, b + 3, 1);
      }
    }
  };
  verse(S.verse1.bar, 4, CALLS.slice(0, 4), 2);
  verse(S.verse2.bar, 2, CALLS.slice(4, 6), 0);

  // ── pre-choruses: the gang holds "whoa", the guitars ring, the band stops ──────────────────────────────────────────────────
  const preGtr = g([...CH.pre.slice(0, 7).map(halfRing), `${pc('B')}!{ring}:4 . . . .`]);
  // the first four bars hold back (the bass in half notes), the last four drive
  const preBass = g([...CH.pre.slice(0, 4).map((c) => `${lo(c)}!:4 ${lo(c)}:4`), ...CH.pre.slice(4, 7).map((c) => bassBar(c)), 'B1!:4 . . . .']);
  const preTop = sung(PRE_TOP, PRE_TOP_W, 0.95);
  const preLow = sung(PRE_LOW, PRE_LOW_W, 0.95);
  for (const sec of [S.pre1, S.pre2]) {
    for (const gt of gtrs) gt.play(preGtr, sec);
    bass.play(preBass, sec);
    for (const k of kids) k.play(preTop, sec);
    kids2.play(preLow, sec);
    hey(sec.end - 1, 'B3', 6);
    // the first half of the pre-chorus holds back, so that the chorus lands above it
    for (const [ch, base] of [[gtrL, -5], [gtrR, -5], [kidsL, -2], [kidsR, -2], [kids2, -4]] as const) {
      ch.set('mix.gain', base - 3, sec.bar);
      ch.set('mix.gain', base - 1.5, sec.bar + 4);
      ch.set('mix.gain', base, sec.end);
    }
  }

  // ── choruses ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
  const chorusGtr = g(CH.chorus.map(openBar));
  const chorusBassBars = CH.chorus.map((c) => bassBar(c));
  chorusBassBars[7] = 'B1! B1 B1 B1 B1 B1 A1 G#1'; // falls through G# into the A of the third phrase
  chorusBassBars[13] = 'B1! B1 B1 B1 B1 B1 C#2 D#2'; // climbs into the E under the peak
  const chorusBass = g(chorusBassBars);
  for (const sec of [S.chorus1, S.chorus2, S.final]) {
    for (const gt of gtrs) gt.play(chorusGtr, sec);
    bass.play(chorusBass, sec);
    for (const k of kids) k.play(tune, sec);
    hey(sec.bar + 3, 'A3', 6);
    hey(sec.bar + 7, 'B3', 6);
    hey(sec.bar + 15, 'B3', 4);
  }
  kids2.play(second.slice(16, 64), S.chorus1.bar + 4, 12); // the first phrase in unison, then two parts
  kids2.play(second, S.chorus2);
  kids2.play(second, S.final);
  desc.play(descant, S.final);

  // ── bridge: the chant as a round (the kids chase each other between the trucks), then the climb ──────────────────────────
  const br = S.bridge.bar;
  const chant2 = sung([...CHANT, ...CHANT], `${CHANT_W} | ${CHANT_W}`);
  kidsL.play(chant2, br, 4);
  kidsR.play(chant2, br + 0.5, 3.5);
  lead.play(g([...CHANT, ...CHANT], 0.92), br + 1, 3);
  for (const k of kids) k.play(sung(CLIMB_TOP, CLIMB_W, 0.95), br + 4, 4);
  kids2.play(sung(CLIMB_LOW, CLIMB_W, 0.95), br + 4, 4);
  gtrL.play(g(CH.bridge.slice(0, 4).map(pmBar), 0.9), br, 4);
  gtrR.play(g(CH.bridge.slice(2, 4).map(pmBar), 0.9), br + 2, 2);
  for (const gt of gtrs) gt.play(g([halfRing('A'), halfRing('A'), openBar('B'), `${pc('B')}! ${rep(pc('B'), 5)} . .`]), br + 4, 4);
  bass.play(g([...CH.bridge.slice(0, 4).map((c) => bassBar(c, '{pm}'))], 0.9), br, 4);
  bass.play(g([bassBar('A'), bassBar('A'), bassBar('B'), 'B1! B1 B1 B1 B1 B1 . .']), br + 4, 4);
  hey(br + 7, 'B3', 6);
  for (const [ch, base] of [[gtrL, -5], [gtrR, -5], [kidsL, -2], [kidsR, -2], [kids2, -4]] as const) {
    ch.set('mix.gain', base - 2.5, br + 4);
    ch.set('mix.gain', base, S.final.bar);
  }

  // ── outro: the chant again, then grown up; the five red lights; lights out ─────────────────────────────────────────────────
  const ob = S.outro.bar;
  for (const k of kids) k.play(chant, ob, 2);
  for (const k of kids) k.play(chant, ob + 2, 2);
  grown.play(chant, ob + 2, 2, { transpose: -12 });
  grownB.play(chantLow, ob + 2, 2, { transpose: -12 });
  for (const k of kids) k.auto('formantShift', [[ob + 2, 3], [ob + 4, 0, 'smooth']]); // the kids grow up while they sing it
  for (const gt of gtrs) gt.play(g([pmBar('E'), pmBar('E')], 0.9), ob + 2, 2);
  bass.play(g([bassBar('E', '{pm}'), bassBar('E', '{pm}')], 0.9), ob + 2, 2);
  const lights = sung(LIGHTS, LIGHTS_W, 0.9);
  for (const k of kids) k.play(lights, ob + 4, 3);
  grown.play(lights, ob + 4, 3, { transpose: -12 });
  grownB.play(sung(['B2 - - - B2 - - -', 'B2 - - - B2 - - -', 'B2 - - . . . . .'], LIGHTS_W), ob + 4, 3);
  for (const take of [shoutL, shoutR]) take.play(sung(['B3! - - . B3! - - .', 'B3! - - . B3! - - .', 'B3! - - . . . . .'], LIGHTS_W), ob + 4, 3);
  const stab = `${pc('B')}! - - . ${pc('B')}! - - .`;
  for (const gt of gtrs) gt.play(g([stab, stab, `${pc('B')}! - - . . . . .`, `${pc('E')}!{ring}:8`]), ob + 4, 4);
  bass.play(g(['B1! - - . B1! - - .', 'B1! - - . B1! - - .', 'B1! - - . . . . .', 'E1!{ring}:8']), ob + 4, 4);
  // GO: everybody on one chord
  const go = (ch: typeof kidsL, note: string): void => {
    ch.play(sung([`${note}! - - - - - - -`], 'oh', 1), ob + 7, 1);
  };
  for (const k of kids) go(k, 'G#5');
  go(kids2, 'E5');
  go(desc, 'B5');
  go(grown, 'G#4');
  go(grownB, 'E3');
  for (const take of [shoutL, shoutR]) take.play(sung(['E4! - - . . . . .'], 'oh'), ob + 7, 1);

  // ── drums ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  const HAT8 = '8.5.8.5.8.5.8.5.';
  const skate = D({ kick: 'x.......x.x.....', snare: '....X.......X...', hat: HAT8 });
  const skateB = D({ kick: 'x.x.....x.x.....', snare: '....X.......X...', hat: '8.5.8.5.8.5.8.5o' });
  const verseStab = D({ kick: 'X.......x.x.....', snare: '........X...X...', hat: '........8.5.8.5.', crash: 'X...............' });
  const verseStabFill = D({ kick: 'X.......x.......', snare: '........X...5678', hat: '........8.5.....' });
  const polka = D({ kick: 'x...x...x...x...', snare: '..X...8...X...8.', hat: '8...7...8...7...' });
  const polkaRide = D({ kick: 'x...x...x...x...', snare: '..X...8...X...8.', ride: '8...7...8...7...' });
  const polkaCrash = D({ kick: 'x...x...x...x...', snare: '..X...8...X...8.', crash: '8.......8.......', crash2: '....7.......7...' });
  const polkaFill = D({ kick: 'x...x...x.......', snare: '..X...8...X.5678', hat: '8...7...8.......' });
  const polkaToms = D({ kick: 'x...x...........', snare: '..X...8.xx......', tomHi: '..........xx....', tomMid: '............xx..', tomLo: '..............xX' });
  const polkaHey = D({ kick: 'x...x...x.......', snare: '..X...8...X.....', ride: '8...7...8.......' });
  const bigFill = D({ kick: 'x.......x.......', snare: 'X.x.x.x.6789....', tomHi: '............xx..', tomLo: '..............xX' });
  const tomBeat = D({ kick: 'x...x...x...x...', snare: '....x.......x...', tomLo: '6.5.6.5.6.5.6.5.' });
  const tomQuarter = D({ kick: 'x.......x.......', snare: '....x.......x...', tomLo: '6...5...6...5...' });
  const chase = D({ kick: 'x.......x.......', snare: '....x.......x...', tomLo: '5.4.5.4.5.4.5.4.' });
  const snare8 = D({ kick: 'x...x...x...x...', snare: 'x.x.x.x.x.x.x.x.' });
  const stop = D({ kick: 'X...............', crash: 'X...............', snare: '............5678' });
  const crash = (bar: number, v = 1, second = false): void => {
    kit.hit(bar, 'crash', v);
    if (second) kit.hit(bar, 'crash2', v * 0.85);
  };
  /** Places one bar of drums per entry. */
  const bars = (at: number, list: Pattern[]): void => list.forEach((p, i) => kit.play(p, at + i, 1));
  // the playground: stomp, stomp, clap
  const stompClap = D({ stomp: '8...7.......8...', clap: '........8.......' });
  crowd.play(stompClap, ib, 4);
  crowd.play(stompClap, ob, 2);
  crowd.play(stompClap, br, 4);
  const claps = D({ clap: '....x.......x...' });
  crowd.play(claps, S.chorus2.bar, 16);
  crowd.play(claps, S.final.bar, 16);

  // intro
  bars(ib + 2, [D({ kick: 'x.......x.......', hat: HAT8 }), D({ kick: 'x.......x.......', snare: '........x.x.5678', hat: '8.5.8.5.' + '........' })]);
  bars(ib + 4, [polka, polka, polka, polkaHey]);
  crash(ib + 4, 1, true);
  // verses
  const verseDrums = (bar: number, units: number): void => {
    for (let u = 0; u < units; u++) {
      const b = bar + u * 4;
      const last = u === units - 1;
      bars(b, [u % 2 ? skateB : skate, skate, skateB, last ? verseStabFill : verseStab]);
      if (u === 0) crash(b, 0.9);
    }
  };
  verseDrums(S.verse1.bar, 4);
  verseDrums(S.verse2.bar, 2);
  // pre-choruses
  for (const sec of [S.pre1, S.pre2]) {
    bars(sec.bar, [tomQuarter, tomQuarter, tomQuarter, tomQuarter, tomBeat, tomBeat, snare8, stop]);
    crash(sec.bar, 0.9);
    crash(sec.bar + 4, 0.9);
  }
  // choruses
  for (const sec of [S.chorus1, S.chorus2, S.final]) {
    const c = sec.bar;
    const body = sec === S.chorus1 ? polkaRide : polkaCrash;
    bars(c, [polkaRide, polkaRide, polkaRide, polkaHey, polkaRide, polkaRide, polkaRide, polkaHey, body, body, body, polkaFill, body, body, body, sec === S.final ? polkaHey : bigFill]);
    crash(c, 1, true);
    crash(c + 4, 0.9);
    crash(c + 8, 1, true);
    crash(c + 12, 0.9);
  }
  // bridge: the chase on the toms, then the snare
  bars(br, [
    chase, chase, chase, polkaToms,
    D({ kick: 'x...x...x...x...', snare: '4.4.4.4.5.5.5.5.' }), D({ kick: 'x...x...x...x...', snare: '5.5.5.5.6.6.6.6.' }),
    D({ kick: 'x...x...x...x...', snare: '5455545565666566' }), D({ kick: 'x...x...x.......', snare: '2234455667778...' }),
  ]);
  crash(br + 4, 0.9);
  // outro: the stomps alone, the kick and the snare climbing, the five lights, the start
  bars(ob + 2, [D({ kick: 'x...x...x...x...', snare: '..4...5...6...7.' }), D({ kick: 'x...x...x...x...', snare: '4.5.6.7.8.9.9999' })]);
  const lightHit = D({ kick: 'X.......X.......', snare: 'X.......X.......', crash: 'X.......X.......' });
  bars(ob + 4, [lightHit, lightHit, D({ kick: 'X...............', snare: 'X...............', crash: 'X...............' })]);
  bars(ob + 7, [D({ kick: 'X...............', snare: 'X...............', crash: 'X...............', crash2: 'X...............' })]);

  // ── sends and master ───────────────────────────────────────────────────────────────────────────────────────────────────────
  s.setReverb({ time: 1.4, damp: 0.55, return: -11, lowCut: 200 });
  s.setDelay({ time: '1/8.', feedback: 0.28, return: -14, tone: 3800 });
  s.setMaster({ glue: 1, sat: 0.3, trim: -0.2 });
});
