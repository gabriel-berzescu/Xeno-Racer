/**
 * Twelve Cylinders: a hymn for an engine, in a cathedral of glass and steel. Darksynth in 12/8, Bb minor, 84 BPM (56 dotted quarters a
 * minute), 48 bars, 3:31. The Taccola's V12: twelve cylinders firing in turn, a machine that learns to sing.
 *
 * Twelve. The bar is 12/8: four slow beats of three eighths (a bar is six of the engine's quarter-note beats, 4.3 s). A V12 fires
 * 1-7-5-11-3-9-6-12-2-8-4-10: the left bank (cylinders 1-6) and the right bank (7-12) in turn. The engine of the song is an arpeggio of
 * twelve notes played in that order, one cylinder to an eighth. Each cylinder has its note of the chord of the beat: a bank is root,
 * fifth, octave, third, fifth, octave, and the right bank is the left an octave higher; the left bank is a pluck on the left, the right
 * bank a pluck on the right. Two things come of the firing order by themselves. The arpeggio moves in pairs, a note and its octave: six
 * pairs against the four beats of the bar, two against three all the way through. And the third of the chord is fired last (cylinders 4
 * and 10), so a bar of the engine is bare fifths and octaves until its end. At an idle the engine runs in eighths; at speed (the end of
 * the rev, the two great verses, the subdominant of the close) in sixteenths, the firing order twice to the bar.
 *
 * The hymn is a chorale of eight bars in four voices, four phrases of two bars, A A' B A''. The tune, in long notes with the lilt of
 * 12/8 (long, long-short, long, long): Bb, Bb-C, Db, F | Eb, Db-Bb, C, a half close; the same again, closing in Db major (Eb, F-Eb, Db);
 * the same shape a third higher, up to Ab, the peak of the tune, and back to the dominant (Gb, F-Eb, F); the first bar a last time and
 * a full close (Eb-Db, C, Bb). The harmony, a chord to a beat:
 *   Bbm Bbm Gb Db | Ebm Bbm/F Fsus F7 | Bbm Bbm Gb Db | Ebm Ab Db Db | Db Db Bbm Ab | Ebm Bbm/F Fsus F | Bbm Bbm Gb Db | Ebm F Bbm Bbm
 * The half closes are a cadential six-four whose fourth stays in the tenor over the dominant and resolves, Bb to A (a 4-3 suspension);
 * the alto adds the seventh (Eb) the first time. Verses two and four end deceptively: the bass steps up to Gb under the tune's last Bb.
 * The voices sing vowels, not words, so the hymn has a text of which only the vowels are heard, a syllable to a note:
 *   Ave machina cantabilis / Rota et ignis, cor ferreum / Machina cantat in excelsis / Duodecim voces, una vox.
 *   (Hail, machine worthy of song / wheel and fire, a heart of iron / the machine sings in the highest / twelve voices, one voice.)
 * All four voices sing it together: a lower voice takes the vowel the tune has when its note starts.
 *
 * The machine learns to sing. Verse one is the `robot` alone, flat and exact (the voice's `human` at 0, no vibrato, a pressed tone); a
 * second machine joins it with the tenor. In verse two everything human about that voice starts to arrive (`human`, vibrato, a scoop,
 * breath, a softer tone, all automated from here to the last verse) and people join under it: altos and tenors, then the basses, then
 * six tenors on the tune behind the machine. Verse three is the statement: four french horns and the people on the tune, sopranos an
 * octave over them (trumpets with them from "in excelsis"), the choir in four parts, the drums at last. Verse four adds a descant of
 * sopranos over the tune and puts the drums on every beat. Between the verses the song leaves the hymn: a Kyrie that climbs by step (Gb,
 * Ab, Bbm, three times, the machine alone, the horns swelling under it in bare fifths) and a Sanctus that falls by step (Ebm, Db, C
 * diminished, three times, the machine as the cantor, the sopranos answering, the choir humming); each ends on the dominant with the
 * same three notes up the F major chord (e-lei-son, Ho-san-na) and a beat of silence.
 *
 * The close is plagal, an Amen: two bars of Eb minor on "oh", then Bb MAJOR on "ah", the only major tonic of the song. The major chord
 * is not struck: in bar 44 the engine drops back to an idle, and each of its twelve notes is taken by a voice that holds it to the end,
 * in the firing order: two notes of the monks, three of the choir, four of the sopranos, and the two machines with the last three. Ten
 * entries are Bb and F; the third, D, is cylinders 4 and 10, the last two to fire, and cylinder 4 is the robot's. Twelve voices on one
 * chord; over them the horns and the trumpets play the first bar of the hymn in the major, and everything strikes the chord once.
 *
 * Form (bars): 0 ignition (2: one bank, then both), 2 machine (8: verse one), 10 choir (8: verse two), 18 rev (4: Kyrie, the build),
 * 22 hymn (8: verse three), 30 nave (4: Sanctus, Hosanna), 34 descant (8: verse four), 42 amen (6: the subdominant, the twelve entries,
 * the hook in the major, the last chord).
 *
 * The mix: the voices and the horns are the centre, the darksynth band is under them: a dark bass in eighths, three to the beat (a pulse,
 * then long-short, then triplets), a sub, a slow kick and a gated snare (half time in verse three, every beat in verse four), toms as
 * kettledrums on the dominants. A formant voice has little above 1.2 kHz, so every voice channel has a bell at 2.8 kHz (the singer's
 * formant): without it the mix measured 7 dB darker than Vol. 1 from 3 to 6 kHz, and the vowels differ mostly up there.
 *
 * Harmony check: CLASH=1, 2 and 3 are clean. The engine is placed last and reads the score: a cylinder whose note would sit a minor
 * second or a minor ninth from a sung or blown note plays the nearest note of its chord that does not (in the verses at speed, the two
 * thirds under the tune's passing C: twelve notes in all).
 *
 * One chord per beat in HARMONY; the engine, the bass and the sub read it.
 *
 * Probe: ALBUM=1 ONLY=twelve-cylinders SPEC=1 CLASH=1 npx vitest run tests/probes/album-render.test.ts
 */
import { FLAG, defineTrack, fx, type ChannelHandle, type Pattern } from '../song';

/** Eighths: 12 steps per bar. Every part of the song is on this grid, except the idle at speed and the fills. */
const E = { res: 2 } as const;
/** Sixteenths: 24 steps per bar. */
const X = { res: 4 } as const;
/** A 12/8 bar in quarter-note beats (the engine's unit). */
const BAR = 6;

/** The firing order of a V12: cylinders 1-6 are the left bank, 7-12 the right; the banks fire in turn. */
const ORDER = [1, 7, 5, 11, 3, 9, 6, 12, 2, 8, 4, 10];

// ── the hymn: four phrases of two bars, A A' B A'' (one bar per line, 12 eighths) ──
const TUNE = [
  'Bb4 - - Bb4 - C5 Db5 - - F5 - -', // A-ve ma-chi-na
  'Eb5 - - Db5 - Bb4 C5 - - - - .', // can-ta-bi-lis
  'Bb4 - - Bb4 - C5 Db5 - - F5 - -', // Ro-ta et ig-nis
  'Eb5 - - F5 - Eb5 Db5 - - - - .', // cor fer-re-um
  'Db5 - - Db5 - Eb5 F5 - - Ab5 - -', // Ma-chi-na can-tat
  'Gb5 - - F5 - Eb5 F5 - - - - .', // in ex-cel-sis
  'Bb4 - - Bb4 - C5 Db5 - - F5 - -', // Du-o-de-cim vo-
  'Eb5 - Db5 C5 - - Bb4 - - - - .', // -ces, u-na vox
];
/** The vowels of the text, a syllable to a note. */
const WORDS = 'ah eh ah ee ah  ah ah ee ee | oh ah eh ee ee  oh eh eh oo | ah ee ah ah ah  ee eh eh ee | oo oh eh ee oh  eh oo ah oh';
const ALTO = [
  'Db4 - - Db4 - Eb4 Db4 - - Db4 - -',
  'Gb4 - - F4 - - F4 - - Eb4 - -',
  'Db4 - - Db4 - Eb4 Db4 - - Db4 - -',
  'Gb4 - - Eb4 - - F4 - - - - .',
  'F4 - - F4 - Eb4 Db4 - - Eb4 - -',
  'Eb4 - - Db4 - - C4 - - - - -',
  'Db4 - - Db4 - Eb4 Db4 - - Db4 - -',
  'Gb4 - - F4 - - Db4 - - - - .',
];
const TENOR = [
  'Bb3 - - Bb3 - - Bb3 - - Ab3 - -',
  'Bb3 - - Bb3 - - Bb3 - - A3 - -', // the fourth held over the dominant, then the leading note
  'Bb3 - - Bb3 - - Bb3 - - Ab3 - -',
  'Bb3 - - C4 - - Ab3 - - - - .',
  'Ab3 - - Ab3 - - Bb3 - - C4 - -',
  'Bb3 - - Bb3 - - Bb3 - - A3 - -',
  'Bb3 - - Bb3 - - Bb3 - - Ab3 - -',
  'Bb3 - - Bb3 - A3 Bb3 - - - - .',
];
const BASS = [
  'Bb2 - - Bb2 - - Gb2 - - Db3 - -',
  'Eb3 - - F3 - - F2 - - - - -',
  'Bb2 - - Bb2 - - Gb2 - - Db3 - -',
  'Eb3 - - Ab2 - - Db3 - - - - .',
  'Db3 - - Db3 - - Bb2 - - Ab2 - -',
  'Eb3 - - F3 - - F2 - - - - -',
  'Bb2 - - Bb2 - - Gb2 - - Db3 - -',
  'Eb3 - - F3 - - Bb2 - - - - .',
];
/** The deceptive ending: the bass steps up to Gb under the tune's last Bb. */
const BASS_DECEPTIVE = 'Eb3 - - F3 - - Gb3 - - - - .';
/** The descant of the last verse: long notes over the tune. */
const DESCANT = [
  'F5 - - - - - Gb5 - - Ab5 - -',
  'Bb5 - - - - - F5 - - - - .',
  'Bb5 - - - - - Bb5 - - Ab5 - -',
  'Gb5 - - Ab5 - - F5 - - - - .',
  'Ab5 - - - - - Bb5 - - C6 - -',
  'Bb5 - - - - - - - - A5 - .',
  'Bb5 - - - - - Bb5 - - Ab5 - -',
  'Gb5 - - F5 - - Gb5 - - - - .',
];

// ── the harmony: one chord to a beat (four to the bar); every part that is not sung by hand reads it ──
const H_A = ['Bbm', 'Bbm', 'Gb', 'Db'];
const H_HALF = ['Ebm', 'Bbm/F', 'Fsus', 'F'];
const VERSE = [H_A, H_HALF, H_A, ['Ebm', 'Ab', 'Db', 'Db'], ['Db', 'Db', 'Bbm', 'Ab'], H_HALF, H_A, ['Ebm', 'F', 'Bbm', 'Bbm']];
const VERSE_DECEPTIVE = [...VERSE.slice(0, 7), ['Ebm', 'F', 'Gb', 'Gb']];
const whole = (c: string): string[] => [c, c, c, c];
const DOMINANT = ['Fsus', 'Fsus', 'F', 'F'];
const HARMONY: string[][] = [
  whole('Bbm'), whole('Bbm'), // 0 ignition
  ...VERSE, // 2 machine
  ...VERSE_DECEPTIVE, // 10 choir
  whole('Gb'), whole('Ab'), whole('Bbm'), DOMINANT, // 18 rev
  ...VERSE, // 22 hymn
  whole('Ebm'), whole('Db'), whole('Cdim'), DOMINANT, // 30 nave
  ...VERSE_DECEPTIVE, // 34 descant
  whole('Ebm'), whole('Ebm'), whole('Bb'), whole('Bb'), whole('Bb'), whole('Bb'), // 42 amen
];

const PC: Record<string, number> = { C: 0, Db: 1, D: 2, Eb: 3, E: 4, F: 5, Gb: 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };
interface Chord {
  root: number;
  third: number;
  fifth: number;
  bass: number;
}
const chordOf = (sym: string): Chord => {
  const m = /^([A-G]b?)(m|sus|dim)?(?:\/([A-G]b?))?$/.exec(sym);
  if (!m) throw new Error(`twelve-cylinders: the chord "${sym}" is not understood`);
  const q = m[2];
  return { root: PC[m[1]], third: q === 'm' || q === 'dim' ? 3 : q === 'sus' ? 5 : 4, fifth: q === 'dim' ? 6 : 7, bass: PC[m[3] ?? m[1]] };
};
/**
 * The twelve notes of a chord, one to a cylinder. The left bank (cylinders 1-6) is root, fifth, octave, third, fifth, octave from the root
 * in the octave of C2; the right bank (7-12) is the same an octave higher. In the firing order the third sounds last: cylinders 4 and 10.
 */
const ladder = (sym: string): number[] => {
  const c = chordOf(sym);
  const r = 36 + c.root;
  const bank = [r, r + c.fifth, r + 12, r + 12 + c.third, r + 12 + c.fifth, r + 24];
  return [...bank, ...bank.map((n) => n + 12)];
};
/** The bass note of a chord in the bass register, F1 to E2. */
const bassOf = (sym: string): number => {
  const b = 24 + chordOf(sym).bass;
  return b < 29 ? b + 12 : b;
};

/** Gives every note of a line its vowel, in order. */
const withWords = (text: string, words: string): string => {
  const v = words.split(/[\s|]+/).filter(Boolean);
  let i = 0;
  const out = text
    .split(' ')
    .map((tok) => (/^[A-G]/.test(tok) ? `${tok}{${v[i++]}}` : tok))
    .join(' ');
  if (i !== v.length) throw new Error(`twelve-cylinders: ${v.length} vowels for ${i} notes`);
  return out;
};

export default defineTrack({ id: 'twelve-cylinders', title: 'Twelve Cylinders', genre: 'Cyberpunk', bpm: 84, bars: 48, signature: [12, 8], tail: 5, album: 2, side: 'B', track: 8 }, (s) => {
  s.key('Bb', 'minor');
  const S = s.sections({ ignition: 2, machine: 8, choir: 8, rev: 4, hymn: 8, nave: 4, descant: 8, amen: 6 });
  if (HARMONY.length !== s.bars) throw new Error(`twelve-cylinders: ${HARMONY.length} bars of harmony for ${s.bars} bars`);

  // ── the mix ──
  s.setReverb({ time: 3.4, damp: 0.45, preDelay: 0.03, return: -9, lowCut: 220, width: 1.2 }); // the cathedral
  s.setDelay({ time: 1, feedback: 0.3, return: -11, tone: 3200 }); // a quarter: the echo of a cylinder falls on the next firing of its own bank
  s.setSidechain({ release: 0.3, curve: 1.4 });
  s.setMaster({ trim: 2.6, highShelf: 1.5 }); // the trim found with the probe's AUTOTRIM=1

  const kick = s.kick({ preset: 'darksynth-kick', pitch: 47, decay: 0.55, tail: 0.3 }, { gain: -5 });
  const snare = s.snare({ preset: 'heavy-snare', noiseDecay: 0.32 }, { gain: -4, reverb: 0.1, fx: [fx.reverb({ gated: true, mix: 0.5, time: 2.4, hold: 220 })] });
  const clap = s.clap('big-clap', { gain: -12, reverb: 0.15 });
  const hat = s.hat('dark-hat', { gain: -5, pan: 0.2 });
  const toms = s.tom({ preset: 'tom-low', decay: 0.6 }, { gain: -7, reverb: 0.2 });
  const crash = s.cymbal('crash-dark', { gain: -9, reverb: 0.15, pan: -0.15 });
  const swell = s.cymbal('reverse-crash', { name: 'swell', gain: -13 });
  const boom = s.impact('impact-deep', { name: 'boom', gain: -8, reverb: 0.3 });
  const riser = s.riser('riser-dark', { gain: -17 });

  const bass = s.darkBass('darksynth-bass', { gain: -11, duck: 0.8 });
  const sub = s.sub('sub-sine', { gain: -12, duck: 0.9 });
  // the engine: one pluck for each bank of six
  const bankL = s.synth({ preset: 'dark-pluck', decay: 0.45, release: 0.2 }, { name: 'bankL', gain: 0, pan: -0.5, hp: 90, reverb: 0.18, delay: 0.18, duck: 0.3 });
  const bankR = s.synth({ preset: 'dark-pluck', decay: 0.45, release: 0.2 }, { name: 'bankR', gain: 0, pan: 0.5, hp: 90, reverb: 0.18, delay: 0.18, duck: 0.3 });

  // the voices. A formant synthesiser's upper formants are weak (a choir chord measured 19 dB less from 1.2 to 3 kHz than below it):
  // a bell at 2.8 kHz is the singer's formant, which is what carries a voice over an orchestra, and here the vowels
  const FORMANT = { eqMid: 6, eqMidFreq: 2800, eqMidQ: 0.8, eqHigh: 4, eqHighFreq: 5500 } as const;
  const robot = s.voice('robot', { name: 'robot', gain: -3, reverb: 0.22, delay: 0.12, eqMid: 3, eqMidFreq: 2800, eqMidQ: 0.8 });
  const robot2 = s.voice('robot', { name: 'robot2', gain: -7, pan: 0.2, reverb: 0.22, delay: 0.1, eqMid: 3, eqMidFreq: 2800, eqMidQ: 0.8 });
  const folk = s.voice({ preset: 'choir-aah', voiceType: 'tenor', singers: 6, attack: 0.1, release: 0.5, ensemble: 16, scoop: 0.4, tension: 0.85 }, { name: 'folk', gain: -5, reverb: 0.3, ...FORMANT });
  const choir = s.voice({ preset: 'choir-aah', attack: 0.4, release: 0.7 }, { name: 'choir', gain: -9, reverb: 0.35, duck: 0.2, ...FORMANT });
  const monks = s.voice({ preset: 'monks', attack: 0.35, release: 0.8 }, { name: 'monks', gain: -8, reverb: 0.3, duck: 0.2, eqMid: 4, eqMidFreq: 2600, eqMidQ: 0.8 });
  const high = s.voice({ preset: 'choir-high', attack: 0.2, release: 0.8, tension: 0.8 }, { name: 'high', gain: -4, reverb: 0.4, ...FORMANT });
  // the brass
  const horns = s.brass('horns-epic', { name: 'horns', gain: -3, reverb: 0.3 });
  const bones = s.brass('trombone-section', { name: 'bones', gain: -9, reverb: 0.2 });
  const trumpets = s.brass('trumpet-section', { name: 'trumpets', gain: -6, reverb: 0.25 });

  type Chan = ChannelHandle;

  // ── helpers ──
  const hits = (text: string): Pattern => s.hits(text, E);
  const rows = (r: string[]): string => r.join(' | ');
  /** Every pitched note that is sung or blown, in beats from the start of the song: the engine's arpeggio steps out of their way. */
  const score: { t: number; d: number; n: number }[] = [];
  /** Places a line once, at its own length, and writes it into the score. */
  const sing = (ch: Chan, p: Pattern, bar: number, o: { transpose?: number; vel?: number } = {}): void => {
    ch.play(p, bar, Math.ceil(p.beats / BAR - 1e-9), o);
    for (const e of p.events) score.push({ t: bar * BAR + e.t, d: e.d, n: e.n + (o.transpose ?? 0) });
  };
  /** The lower voices sing the text with the tune: each note takes the vowel the tune has when it starts. */
  const follow = (p: Pattern, lead: Pattern): Pattern =>
    p.map((e) => {
      let vowel = 0;
      for (const t of lead.events) if (t.t <= e.t + 1e-6) vowel = t.f & FLAG.VOWEL;
      return { ...e, f: (e.f & ~FLAG.VOWEL) | vowel };
    });
  /** True when a note of the arpeggio would sit a minor second or a minor ninth (also an octave or two wider) from a sung note. */
  const rubs = (n: number, t: number, len: number): boolean =>
    score.some((e) => e.t < t + len - 1e-6 && e.t + e.d > t + 1e-6 && [1, 13, 25, 37].includes(Math.abs(e.n - n)));
  /**
   * The engine: the firing order over bars [from, to), one cylinder to a step (`res` 2: eighths, the idle; 4: sixteenths, at speed), each
   * cylinder playing its note of the chord of the beat. Returns the two banks.
   */
  const engine = (from: number, to: number, res: 2 | 4): [Pattern, Pattern] => {
    const per = res * BAR;
    const step = 1 / res;
    const L = s.pattern(to - from);
    const R = s.pattern(to - from);
    for (let bar = from; bar < to; bar++) {
      for (let j = 0; j < per; j++) {
        const cyl = ORDER[j % 12];
        const lad = ladder(HARMONY[bar][Math.floor((j * 4) / per)]);
        const t = bar * BAR + j * step;
        let n: number | undefined = lad[cyl - 1];
        if (rubs(n, t, step)) {
          const want = n;
          n = lad.filter((c) => !rubs(c, t, step)).sort((a, b) => Math.abs(a - want) - Math.abs(b - want))[0];
        }
        if (n === undefined) continue;
        const onBeat = j % (per / 4) === 0;
        (cyl <= 6 ? L : R).note(t - from * BAR, n, step * 0.9, onBeat ? 0.95 : cyl <= 6 ? 0.8 : 0.7);
      }
    }
    return [L.done(), R.done()];
  };
  /** A bass figure, 12 eighths to the bar, on the bass note of each beat's chord: A = accent, L = the note, H = an octave up, - = hold. */
  const figure = (from: number, to: number, fig: string, vel = 0.8): Pattern => {
    const steps = fig.split(' ');
    if (steps.length !== 12) throw new Error(`twelve-cylinders: the figure "${fig}" has ${steps.length} steps`);
    const b = s.pattern(to - from);
    for (let bar = from; bar < to; bar++) {
      for (let i = 0; i < 12; i++) {
        const c = steps[i];
        if (c === '.' || c === '-') continue;
        let len = 1;
        while (i + len < 12 && steps[i + len] === '-') len++;
        const root = bassOf(HARMONY[bar][Math.floor(i / 3)]);
        b.note((bar - from) * BAR + i * 0.5, c === 'H' ? root + 12 : root, (len - 0.15) * 0.5, c === 'A' ? 1 : vel, c === 'A' ? FLAG.ACCENT : 0);
      }
    }
    return b.done();
  };
  /** The sub: one long note for every stretch of beats on one bass note (inside a bar). */
  const subLine = (from: number, to: number): Pattern => {
    const b = s.pattern(to - from);
    for (let bar = from; bar < to; bar++) {
      for (let i = 0; i < 4; ) {
        const n = bassOf(HARMONY[bar][i]);
        let len = 1;
        while (i + len < 4 && bassOf(HARMONY[bar][i + len]) === n) len++;
        b.note((bar - from) * BAR + i * 1.5, n, len * 1.5 - 0.12, 0.85);
        i += len;
      }
    }
    return b.done();
  };
  const PULSE = 'L - . L - . L - . L - .'; // every beat
  const LILT = 'L - L L - L L - L L - L'; // long, short
  const TRIPLETS = 'A L L L L H A L L L L H';

  // ── the chorale as patterns (eight bars each) ──
  const tune = s.notes(withWords(rows(TUNE), WORDS), E);
  const alto = follow(s.notes(rows(ALTO), E), tune);
  const tenor = follow(s.notes(rows(TENOR), E), tune);
  const bassV = follow(s.notes(rows(BASS), E), tune);
  const bassD = follow(s.notes(rows([...BASS.slice(0, 7), BASS_DECEPTIVE]), E), tune);
  const descant = s.notes(rows(DESCANT), E).art('ah');
  const plain = (p: Pattern): Pattern => p.map((e) => ({ ...e, f: e.f & ~FLAG.VOWEL }));
  /** The second half of a verse: phrases three and four. */
  const second = (p: Pattern): Pattern => p.slice(4 * BAR, 8 * BAR);
  /** A sung line for the brass: no vowels, an accent at the head of every phrase, and the last note of a phrase let go early, to breathe. */
  const blown = (p: Pattern): Pattern =>
    plain(p).map((e) => {
      const head = e.t % (2 * BAR) < 1e-6;
      return { ...e, d: e.d > 2 ? 1.7 : e.d, v: head ? 1 : e.v, f: head ? e.f | FLAG.ACCENT : e.f };
    });

  // ── ignition (0-2): the engine turns over: one bank, then both ──
  const I = S.ignition;
  boom.hit(I.bar, '', 0.7);
  kick.play(hits('X.....x.....'), I);
  bass.play(figure(I.bar, I.end, PULSE), I);
  sub.play(subLine(I.bar, I.end), I);
  swell.note(I.end - 0.5, 'A3', 3, 0.7);

  // ── machine (2-10): the robot sings the hymn alone, flat and exact; a second machine takes the tenor for the second half ──
  const M = S.machine;
  sing(robot, tune, M.bar, { transpose: -12 });
  sing(robot2, second(tenor), M.bar + 4);
  kick.play(hits('X...........'), M.bar, 4, { vel: 0.85 });
  kick.play(hits('X.....x.....'), M.bar + 4, 4, { vel: 0.85 });
  hat.play(hits('x..x..x..x..'), M.bar + 4, 4, { vel: 0.7 });
  bass.play(figure(M.bar, M.bar + 4, PULSE), M.bar, 4);
  bass.play(figure(M.bar + 4, M.end, LILT), M.bar + 4, 4);
  sub.play(subLine(M.bar, M.end), M);

  // ── choir (10-18): the machine finds a vibrato; people join under it, altos and tenors, then the basses; the cadence is deceptive ──
  const C = S.choir;
  crash.hit(C.bar, '', 0.7);
  sing(robot, tune, C.bar, { transpose: -12 });
  sing(choir, alto, C.bar, { vel: 0.8 });
  sing(choir, tenor, C.bar, { vel: 0.8 });
  sing(monks, second(bassD), C.bar + 4);
  sing(folk, second(tune), C.bar + 4, { transpose: -12, vel: 0.75 }); // the first people on the tune, behind the machine
  kick.play(hits('X.....x.....'), C.bar, 4);
  kick.play(hits('X.....x....x'), C.bar + 4, 4);
  snare.play(hits('......r.....'), C.bar, 4, { vel: 0.8 });
  snare.play(hits('......x.....'), C.bar + 4, 4, { vel: 0.7 });
  hat.play(hits('x..x..x..x..'), C.bar, 4);
  hat.play(hits('9.59.59.59.5'), C.bar + 4, 4);
  toms.play(s.notes('. . . . . . . . . Gb3 Db3 Gb2', E), C.end - 1, 1, { vel: 0.8 });
  bass.play(figure(C.bar, C.bar + 4, LILT), C.bar, 4);
  bass.play(figure(C.bar + 4, C.end, TRIPLETS, 0.75), C.bar + 4, 4);
  sub.play(subLine(C.bar, C.end), C);

  // ── rev (18-22): Kyrie, three times, a step higher each time; the horns swell in bare fifths; the engine doubles its speed ──
  const R = S.rev;
  const KYRIE = [
    'Db4{ee} - - - - - Bb3{ee} - - Db4{eh} - -',
    'Eb4{ee} - - - - - C4{ee} - - Eb4{eh} - -',
    'F4{ee} - - - - - Db4{ee} - - F4{eh} - -',
    'C4{eh} - - F4{ee} - - A4{oh} - - . . .', // e-lei-son: up the dominant chord, and a beat of silence
  ];
  const kyrie = s.notes(rows(KYRIE), E);
  crash.hit(R.bar, '', 0.6);
  sing(robot, kyrie, R.bar);
  sing(horns, s.notes('[Gb3,Db4]@0.4:11 . | [Ab3,Eb4]@0.5:11 . | [Bb3,F4]@0.55:11 . | [F3,C4]@0.55:9 . . .', E), R.bar);
  sing(choir, s.notes('[Bb3,Db4]{oo}:11 . | [C4,Eb4]{oh}:11 . | [Db4,F4]{ah}:11 . | [C4,F4]{ah}:9 . . .', E), R.bar);
  sing(monks, s.notes('Gb2{oo}:11 . | Ab2{oh}:11 . | Bb2{ah}:11 . | F2{ah}:9 . . .', E), R.bar);
  kick.play(hits('X.....x.....'), R.bar, 2, { vel: 0.75 });
  kick.play(hits('X.....x.....'), R.bar + 2, 1, { vel: 0.75 });
  kick.hit(R.bar + 3, '', 0.75); // the last bar of the build has one kick: the toms and the roll carry it
  hat.play(hits('9.59.59.59.5'), R.bar, 3.75);
  snare.play(s.hits('1.2.3.4.5.6.778899......', X), R.end - 1, 1, { vel: 0.45 });
  toms.play(s.notes('F2 . F2 Bb2 . Bb2 Db3 Db3 F3 . . .', E), R.end - 1, 1, { vel: 0.5 });
  bass.play(figure(R.bar, R.bar + 2, PULSE), R.bar, 2);
  bass.play(figure(R.bar + 2, R.bar + 3, 'L L L L L L L L L L L L', 0.65), R.bar + 2, 1);
  bass.play(figure(R.bar + 3, R.end, 'L L L L L L L L L . . .', 0.7), R.bar + 3, 1);
  sub.play(subLine(R.bar, R.end), R.bar, 3.75);
  riser.hit(R.bar + 1, '', 0.6, 0, 2.75 * BAR);
  swell.note(R.end - 1, 'A3', BAR, 0.9);

  // ── hymn (22-30): the statement: four horns and the people on the tune, sopranos an octave over them, the choir in four parts ──
  const hymnVerse = (bar: number, bassLine: Pattern, withDescant: boolean): void => {
    if (withDescant) sing(trumpets, blown(tune), bar, { vel: 1.1 });
    else sing(trumpets, blown(second(tune)), bar + 4, { vel: 1.1 }); // the trumpets come in for "in excelsis"
    sing(horns, blown(tune), bar, { transpose: -12, vel: 1.2 });
    sing(folk, tune, bar, { transpose: -12 });
    sing(robot, tune, bar, { transpose: -12 });
    sing(high, tune, bar, { vel: 0.9 });
    if (withDescant) sing(high, descant, bar, { vel: 0.9 });
    sing(choir, alto, bar);
    sing(choir, tenor, bar);
    sing(monks, bassLine, bar);
    bones.play(plain(bassLine), bar, 8);
    bass.play(figure(bar, bar + 8, TRIPLETS), bar, 8);
    sub.play(subLine(bar, bar + 8), bar, 8);
  };
  const H = S.hymn;
  boom.hit(H.bar, '', 1);
  crash.hit(H.bar, '', 1);
  crash.hit(H.bar + 4, '', 0.8);
  hymnVerse(H.bar, bassV, false);
  kick.play(hits('X........x.x'), H);
  snare.play(hits('......X.....'), H);
  hat.play(hits('9.59.59.59.5'), H);
  const TIMP_V = s.notes('. . . . . . F2 . . F2 . F2', E); // kettledrum strokes on the dominant
  toms.play(TIMP_V, H.bar + 1, 1);
  toms.play(s.notes('. . . . . . . . . F3 Db3 Ab2', E), H.bar + 3, 1, { vel: 0.85 });
  toms.play(TIMP_V, H.bar + 5, 1);
  toms.play(s.notes('. . . . . . Bb2 . . . . .', E), H.end - 1, 1);

  // ── nave (30-34): Sanctus, three times, falling: the machine is the cantor now, the sopranos answer, the choir hums; then Hosanna ──
  const N = S.nave;
  const CANTOR = ['Gb4{ah} - - Eb4{oo} - - . . . . . .', 'F4{ah} - - Db4{oo} - - . . . . . .', 'Eb4{ah} - - C4{oo} - - . . . . . .', 'C4{oh} - - F4{ah} - - A4{ah} - - . . .'];
  const ANSWER = ['. . . . . . Bb4{ah} - - Gb4{oo} - -', '. . . . . . Ab4{ah} - - F4{oo} - -', '. . . . . . Gb4{ah} - - Eb4{oo} - -', 'C5{oh} - - F5{ah} - - A5{ah} - - . . .'];
  const cantor = s.notes(rows(CANTOR), E);
  boom.hit(N.bar, '', 0.6);
  sing(robot, cantor, N.bar);
  sing(folk, cantor.slice(3 * BAR, 4 * BAR), N.end - 1, { vel: 0.6 });
  sing(high, s.notes(rows(ANSWER), E), N.bar, { vel: 0.85 });
  sing(choir, s.notes('[Bb3,Eb4]{mm}:11 . | [Ab3,Db4]{mm}:11 . | [Gb3,C4]{mm}:11 . | [Bb3,C4]{oh}:6 [A3,C4]{ah}:3 . . .', E), N.bar);
  sing(monks, s.notes('Eb3{mm}:11 . | Db3{mm}:11 . | C3{mm}:11 . | F2{oh}:9 . . .', E), N.bar);
  sing(horns, s.notes('[F3,C4]@0.6:9 . . .', E), N.end - 1);
  kick.play(hits('X...........'), N.bar, 3, { vel: 0.85 });
  kick.hit(N.end - 1, '', 0.75);
  hat.play(hits('x..x..x..x..'), N.bar, 3.75, { vel: 0.8 });
  snare.play(s.hits('1.2.3.4.5.6.778899......', X), N.end - 1, 1, { vel: 0.45 });
  toms.play(s.notes('F2 . F2 Bb2 . Bb2 Db3 Db3 F3 . . .', E), N.end - 1, 1, { vel: 0.5 });
  bass.play(figure(N.bar, N.end - 1, PULSE), N.bar, 3);
  bass.play(figure(N.end - 1, N.end, 'L - L L - L L L L . . .', 0.7), N.end - 1, 1);
  sub.play(subLine(N.bar, N.end), N.bar, 3.75);
  riser.hit(N.bar + 2, '', 0.6, 0, 1.75 * BAR);
  swell.note(N.end - 1, 'A3', BAR, 0.9);

  // ── descant (34-42): the last verse: the tune as before, a descant of sopranos over it, the drums on every beat; deceptive again ──
  const D = S.descant;
  boom.hit(D.bar, '', 1);
  crash.hit(D.bar, '', 1);
  crash.hit(D.bar + 4, '', 0.9);
  hymnVerse(D.bar, bassD, true);
  kick.play(hits('X.....X....x'), D.bar, 4);
  kick.play(hits('X....xX....x'), D.bar + 4, 4);
  crash.hit(D.bar + 6, '', 0.8);
  snare.play(hits('...X.....X..'), D);
  clap.play(hits('...X.....X..'), D);
  hat.play(hits('945945945945'), D);
  toms.play(TIMP_V, D.bar + 1, 1);
  toms.play(s.notes('. . . . . . . . . F3 Db3 Ab2', E), D.bar + 3, 1, { vel: 0.85 });
  toms.play(TIMP_V, D.bar + 5, 1);
  toms.play(s.notes('. . . . . . Gb2 . . Gb3 Db3 Gb2', E), D.end - 1, 1, { vel: 0.9 });

  // ── amen (42-48): the subdominant, held; then the major chord, one voice to a cylinder in the firing order: twelve voices on one chord ──
  const A = S.amen;
  crash.hit(A.bar, '', 0.9);
  sing(choir, s.notes('[Bb3,Eb4,Gb4]{oh}:12 [Bb3,Eb4,Gb4]{oh}:11 .', E), A.bar);
  sing(high, s.notes('[Bb4,Eb5,Gb5]{oh}:12 [Bb4,Eb5,Gb5]{oh}:11 .', E), A.bar, { vel: 0.75 });
  sing(monks, s.notes('Eb3{oh}:12 Eb3{oh}:11 .', E), A.bar);
  sing(folk, s.notes('Gb4{oh}:12 Gb4{oh}:11 .', E), A.bar);
  sing(robot, s.notes('Eb4{oh}:12 Eb4{oh}:11 .', E), A.bar);
  sing(horns, s.notes('[Eb3,Bb3]@0.7:11 .', E), A.bar + 1);
  bones.play(s.notes('Eb3:12 Eb3:11 .', E), A.bar, 2);
  kick.play(hits('X.....X....x'), A.bar, 1);
  snare.play(hits('...X.....X..'), A.bar, 1);
  clap.play(hits('...X.....X..'), A.bar, 1);
  kick.play(hits('X.....x.....'), A.bar + 1, 1, { vel: 0.8 });
  hat.play(hits('945945945945'), A.bar, 2);
  toms.play(s.notes('Eb2 . Eb2 Gb2 . Gb2 Bb2 Bb2 Eb3 Eb3 Gb3 Gb3', E), A.bar + 1, 1, { vel: 0.45 });
  snare.play(s.hits('............123456778899', X), A.bar + 1, 1, { vel: 0.45 });
  bass.play(figure(A.bar, A.bar + 2, TRIPLETS), A.bar, 2);
  sub.play(subLine(A.bar, A.bar + 2), A.bar, 2);
  riser.hit(A.bar + 1, '', 0.6, 0, BAR);
  swell.note(A.bar + 1, 'A3', BAR, 1);

  // the major chord (bar 44): each cylinder's note is taken by a voice, which holds it to the end
  const P = A.bar + 2; // the Picardy bar
  const END = A.end - 0.25; // where the last chord is let go
  const AH = FLAG.VOWEL & (3 << 10);
  const who: Chan[] = [monks, monks, choir, robot, choir, choir, robot2, robot2, high, high, high, high]; // cylinders 1-12
  const last = ladder('Bb');
  ORDER.forEach((cyl, j) => {
    const at = P + j / 12;
    const len = (END - at) * BAR;
    who[cyl - 1].note(at, last[cyl - 1], len, 1, AH);
    score.push({ t: at * BAR, d: len, n: last[cyl - 1] });
  });
  boom.hit(P, '', 1);
  crash.hit(P, '', 1);
  kick.play(hits('X.....X.....'), P, 1);
  snare.play(hits('......X.....'), P, 1);
  hat.play(hits('9.59.59.59.5'), P, 1);
  toms.play(s.notes('Bb2 . . . . . . . . Bb2 . Bb2', E), P, 1);
  bones.play(s.notes('[Bb2,F3]:36', E), P, 3);
  bass.play(figure(P, P + 3, TRIPLETS), P, 3);
  sub.play(subLine(P, P + 3), P, 3);
  // the hook in the major, on the horns, over the twelve
  sing(horns, s.notes('Bb3! - - Bb3 - C4 D4 - - F4 - - | F4 - - - - - Bb4 - - - - .', E), P + 1, { vel: 1.2 });
  sing(trumpets, s.notes('Bb4! - - Bb4 - C5 D5 - - F5 - - | F5 - - - - - Bb5 - - - - .', E), P + 1, { vel: 1.1 });
  crash.hit(P + 1, '', 0.9);
  kick.play(hits('X.....X....x'), P + 1, 2);
  snare.play(hits('...X.....X..'), P + 1, 2);
  clap.play(hits('...X.....X..'), P + 1, 2);
  hat.play(hits('945945945945'), P + 1, 2);
  toms.play(s.notes('. . . . . . F3 F3 D3 D3 Bb2 Bb2', E), P + 2, 1, { vel: 0.9 });
  // the last bar: one stroke of everything
  const Z = A.end - 1;
  kick.hit(Z, '', 1);
  snare.hit(Z, '', 1);
  toms.note(Z, 'Bb2', 1, 1);
  boom.hit(Z, '', 1);
  crash.hit(Z, '', 1);
  horns.note(Z, 'Bb3', 4.5, 1, FLAG.ACCENT);
  horns.note(Z, 'F4', 4.5, 1, FLAG.ACCENT);
  bones.note(Z, 'Bb2', 4.5, 1, FLAG.ACCENT);
  bones.note(Z, 'F3', 4.5, 1, FLAG.ACCENT);
  for (const n of ['Bb4', 'D5', 'F5']) trumpets.note(Z, n, 4.5, 0.85);
  bass.note(Z, 'Bb1', 4, 1, FLAG.ACCENT);
  sub.note(Z, 'Bb1', 4.5, 0.9);

  // ── the engine, placed last: it reads the score and steps out of the way of what is sung ──
  const idle = (from: number, to: number, res: 2 | 4, len = to - from, left = false): void => {
    const [l, r] = engine(from, to, res);
    bankL.play(l, from, len);
    if (!left) bankR.play(r, from, len);
  };
  idle(0, 1, 2, 1, true); // one bank
  idle(1, 20, 2); // the idle: eighths
  idle(20, 22, 4, 1.75); // at speed: sixteenths, and the beat of silence
  idle(22, 30, 4);
  idle(30, 34, 2, 3.75);
  idle(34, 44, 4);
  idle(44, 47, 2); // back to an idle under the twelve voices
  bankL.note(Z, 'Bb2', 1, 0.95);
  bankR.note(Z, 'Bb3', 1, 0.95);

  // ── automation ──
  // the machine learns to sing: everything human about the voice arrives verse by verse
  robot.auto('human', [[C.bar, 0], [R.bar, 0.4], [H.bar, 0.6], [N.bar, 0.6], [D.bar, 0.85]]);
  robot.auto('vibDepth', [[C.bar, 0], [R.bar, 10], [N.bar, 14], [D.bar, 20]]);
  robot.auto('tension', [[C.bar, 1], [H.bar, 0.75], [D.bar, 0.6]]);
  robot.auto('scoop', [[C.bar, 0], [H.bar, 0.25], [D.bar, 0.4]]);
  robot.auto('breath', [[C.bar, 0], [D.bar, 0.12]]);
  robot2.set('human', 0.8, A.bar);
  robot2.set('vibDepth', 16, A.bar);
  robot2.set('tension', 0.65, A.bar);
  robot.set('mix.gain', -9, H.bar);
  robot.set('mix.gain', -5, N.bar);
  robot.set('mix.gain', -9, D.bar);
  robot.set('mix.gain', -7, P);
  robot2.set('mix.gain', -8, P);
  // the choir: a pad under the machine, then a choir that speaks
  folk.set('mix.gain', -11, C.bar);
  folk.set('mix.gain', -5, H.bar);
  choir.set('attack', 0.15, H.bar);
  choir.set('mix.gain', -6, H.bar);
  monks.set('mix.gain', -6, H.bar);
  // the horns swell in the builds and speak in the verses
  for (const [bar, swell] of [[R.bar, true], [H.bar, false], [N.bar, true], [D.bar, false], [A.bar, true], [P, false]] as const) {
    horns.set('mix.gain', swell ? -8 : -2, bar);
    horns.set('bright', swell ? 1.1 : 1.6, bar);
  }
  choir.set('tension', 0.75, H.bar);
  horns.set('attack', 0.35, R.bar);
  horns.set('attack', 0.1, H.bar);
  horns.set('attack', 0.35, N.bar);
  horns.set('attack', 0.1, D.bar);
  horns.set('attack', 0.35, A.bar);
  horns.set('attack', 0.1, P);
  // the engine: the filter opens as it catches, and with the revs
  for (const b of [bankL, bankR]) {
    const c = b.param('cutoff');
    b.auto('cutoff', [[0, 550], [I.end, c, 'exp'], [R.bar + 2, c], [R.end - 0.25, 2200, 'exp'], [H.bar, 2400, 'step'], [N.bar, 1000, 'step'], [D.bar, 2800, 'step'], [P, c, 'step'], [Z, 700, 'exp']]);
    b.set('mix.gain', -4, R.bar + 2); // twice the notes
    b.set('mix.gain', 0, H.bar);
    b.set('mix.gain', 0, N.bar);
    b.set('mix.gain', 0, D.bar);
    b.set('mix.gain', -2, P);
  }
  // the low end steps up for the two great verses
  for (const [bar, lift] of [[R.bar, -2], [H.bar, 3], [N.bar, -1], [D.bar, 3]] as const) {
    bass.set('mix.gain', -11 + lift, bar);
    sub.set('mix.gain', -12 + lift * 0.67, bar);
  }
  // the bass opens verse by verse
  bass.auto('cutoff', [[0, 300], [C.bar, 420, 'exp'], [R.bar, 520, 'exp'], [R.end - 0.25, 900, 'exp'], [H.bar, 800, 'step'], [N.bar, 420, 'step'], [D.bar, 850, 'step']]);
});
