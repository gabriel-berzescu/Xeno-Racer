// Rubber Duck Rally: melodic dubstep for Xeno-Racer Vol. 2, side A: the playful one. 150 BPM in half time, Bb major.
//
// Sunday morning in the paddock, before the real race: the children's rubber duck rally. A hundred yellow ducks tipped into the stream
// behind the pits. Four of them are a cartoon orchestra: the small one is an ocarina, the fat one a tuba, the loud one a trumpet with a
// plunger, the many are pizzicato strings. Under them the melodic dubstep: a sub, pumped supersaw chords and a growl that quacks.
//
// THE QUACK is the motif: two notes a third apart, on a second plunger trumpet: "kwa" tongued with the plunger opening, "aak" slurred a
// third lower with the plunger closing (its `wah` automated by hand on every quack). It opens the song ("quack, quack!"), says "go!",
// answers the tune at the end of every fourth bar, climbs on every beat in the builds, and has the last word. In the drops the growl says it
// too, on every chord: "kwa" on the chord's third, "aak" sliding down to the root, its vowel stepped for each syllable.
//
// THE DUCKS' TUNE (8 bars, the hook): "bob-bob-BING" (a note repeated in sixteenths, then a leap up, accented, off the beat) and a little
// arpeggio, three times, then a run down that ends on a falling third, the quack's own shape:
//   A:  Bb | Gm | Eb | F | Bb | G7 | Cm7 | F7         (ends on the dominant)
//   B:  Bb | Gm | Eb | F | Bb | G7 | Cm7 F7 | Bb      (the peak, Bb5, saved for its last bar)
// It is handed from duck to duck, and the ducks overtake each other: who has the tune changes every bar or two, often in the middle of a
// phrase (`relay`: legs in beats). The tuba sings it two octaves down, the ocarina one up, the pizzicato at pitch and an octave down.
//
// THE STORY, for a child: the ducks are tipped in and race. At the end of the first drop the little duck (the ocarina) gets stuck in the
// reeds: it tries the tune's first notes and cannot go on, wriggles, gives up, while the fat duck and the loud duck float past (left to
// right, right to left). It tries harder, louder, and pops free (a slide whistle shoots up two octaves). It catches up, overtaking the
// others one by one in the middle of their phrases, runs neck and neck with the loud duck, goes over the waterfall, and in the last drop it
// leads the tune with the others behind it. In the sprint its Bb6 crosses the line a beat before everybody else's Bb5. Then the quack.
//
// THE WATERFALL: the tune's bars at double speed, arpeggios and climbing quacks, a trill and a tremolo at the edge, then over it: the
// ocarina and the chords bend down an octave, the slide whistle two, the trumpet and the tuba fall away (`{fall}`, 24 semitones over 1.2 s
// on the trumpet), the pizzicato tumbles down two octaves, a tam-tam and a downlifter; one beat in the air; the drop is the splash (a
// splash cymbal, the gran cassa and the piatti, an impact).
//
//   bars     section    what happens
//   0-4      tipin      "quack, quack!", the ducks tumble in (a pizzicato cascade, toms plopping), two bars of oom-pah, a count, "go!"
//   4-20     race       the tune twice (A, B), relayed among the four ducks over the oom-pah (tuba on 1 and 3, pizzicato on 2 and 4)
//                       and a light half-time beat; a woodblock bobbing in the second half
//   20-28    build      the rapids: the tune's bars on ocarina and pizzicato, chords struck faster, quacks climbing, a "waaaah" into the drop
//   28-44    drop       half-time drums, the sub, the growl quacking on every chord, pumped chords, the tune relayed faster and faster;
//                       a quack flurry in every eighth bar; the tutti's Bb5
//   44-60    reeds      stuck (Gm Eb Gm Eb Cm Eb F F | Cm D7 Gm Eb Cm Ebm F F7): two pan flutes are the reeds, the stream ripples in
//                       pizzicato eighths, the ocarina tries; the others float past; the beat comes back as it tries harder; pop
//   60-76    catchup    the ocarina overtakes each duck mid-phrase, then runs neck and neck with the trumpet
//   76-84    waterfall  speeding to the edge (Eb F Gm Gm Eb F F7 F7), trembling there, over it, a beat in the air
//   84-100   splash     the drop again, the ocarina leading the tune and the trumpet behind it
//   100-108  sprint     everybody together, the crowd clapping; the ocarina's beak first over the line
//   108-116  finish     the winner's tune on the ocarina over the oom-pah, Bb Eb Ebm Bb (the minor iv: a contented sigh), the last quack
//
// No clash is meant: CLASH=1, 2 and 3 are clean.
//
// Probe:  ALBUM=1 ONLY=rubber-duck-rally AUTOTRIM=1 SPEC=1 CLASH=1 npx vitest run tests/probes/album-render.test.ts
import { defineTrack, fx, FLAG } from '../song';
import type { GrowlOpts, LaneCurve, Pattern, SynthOpts } from '../song';

type Pt = [bar: number, value: number, curve?: LaneCurve];

// ── harmony ──────────────────────────────────────────────────────────────────────────────────────────────────────────

type Seg = readonly [chord: string, steps: number];
type Bar = readonly Seg[];
const prog = (...cs: (string | Bar)[]): Bar[] => cs.map((c) => (typeof c === 'string' ? [[c, 16] as Seg] : c));

/** The race: the ducks' tune, first ending on the dominant (A), then home (B). */
const PA = prog('Bb', 'Gm', 'Eb', 'F', 'Bb', 'G7', 'Cm7', 'F7');
const PB = prog('Bb', 'Gm', 'Eb', 'F', 'Bb', 'G7', [['Cm7', 8], ['F7', 8]], 'Bb');
/** The start line: two bars of oom-pah. */
const PV = prog('Bb', 'F7');
/** Build 1 (the rapids) and the waterfall: IV V vi vi, then the dominant held. */
const PBLD = prog('Eb', 'F', 'Gm', 'Gm', 'Eb', 'F', 'F', 'F');
const PW = prog('Eb', 'F', 'Gm', 'Gm', 'Eb', 'F', 'F7', 'F7');
/** The reeds: stuck between Gm and Eb, then trying harder (D7, the borrowed Ebm) until it pops free on F7. */
const PRA = prog('Gm', 'Eb', 'Gm', 'Eb', 'Cm', 'Eb', 'F', 'F');
const PRB = prog('Cm', 'D7', 'Gm', 'Eb', 'Cm', 'Ebm', 'F', 'F7');
/** The finish: the tune's first half, then a plagal close through the minor iv. */
const PFIN = prog('Bb', 'Gm', 'Eb', 'F', 'Bb', 'Eb', 'Ebm', 'Bb');

/** Hand-voiced chords in F#3-G4: the tune lives from G4 up and never sits a semitone from them. */
const V: Record<string, string[]> = {
  Bb: ['F3', 'Bb3', 'D4', 'F4'],
  Gm: ['G3', 'Bb3', 'D4', 'G4'],
  Eb: ['G3', 'Bb3', 'Eb4', 'G4'],
  F: ['F3', 'A3', 'C4', 'F4'],
  F7: ['F3', 'A3', 'C4', 'Eb4'],
  G7: ['G3', 'B3', 'D4', 'F4'],
  Cm7: ['G3', 'Bb3', 'C4', 'Eb4'],
  Cm: ['G3', 'C4', 'Eb4', 'G4'],
  D7: ['F#3', 'A3', 'C4', 'D4'],
  Ebm: ['Gb3', 'Bb3', 'Eb4', 'Gb4'],
};
/** The sub's root of each chord (MIDI, F1-Eb2). */
const ROOT: Record<string, number> = { Bb: 34, Gm: 31, Eb: 39, F: 29, F7: 29, G7: 31, Cm7: 36, Cm: 36, D7: 38, Ebm: 39 };
const MINOR = new Set(['Gm', 'Cm7', 'Cm', 'Ebm']);
/** The third over the root: the growl's "kwa" (it falls a third to the root, "aak"). */
const third = (c: string): number => ROOT[c] + (MINOR.has(c) ? 3 : 4);
/** The reeds' pair of pipes: a third or a sixth of each chord, G4-D5. */
const REED: Record<string, string[]> = {
  Gm: ['Bb4', 'D5'], Eb: ['G4', 'Bb4'], Cm: ['C5', 'Eb5'], F: ['A4', 'C5'], F7: ['A4', 'C5'], D7: ['F#4', 'A4'], Ebm: ['Gb4', 'Bb4'],
};

/** Every segment of a progression with its start and length in beats. */
function segs(p: readonly Bar[]): { c: string; t: number; d: number }[] {
  const out: { c: string; t: number; d: number }[] = [];
  p.forEach((bar, i) => {
    let t = i * 4;
    for (const [c, n] of bar) {
      out.push({ c, t, d: n / 4 });
      t += n / 4;
    }
  });
  return out;
}
/** The chord under a beat of a progression. */
function chordAt(p: readonly Bar[], beat: number): string {
  const bar = p[Math.floor(beat / 4) % p.length];
  let step = Math.round((beat % 4) * 4);
  for (const [c, n] of bar) {
    if (step < n) return c;
    step -= n;
  }
  return bar[bar.length - 1][0];
}

// ── the ducks' tune (8 bars; one chord a bar; the "bob-bob-BING" of bars 1-3 is the hook) ─────────────────────────────

const T1 = 'D5 D5 . F5! . . D5 . Bb4 . D5 . F5 - - .';
const T2 = 'D5 D5 . G5! . . D5 . Bb4 . G4 . Bb4 - - .';
const T3 = 'Eb5 Eb5 . G5! . . Eb5 . Bb4 . Eb5 . G5 - - .';
const T4 = 'F5 . Eb5 . D5 . C5 . A4 - - . . . . .'; // ends on a falling third, the quack's own shape; the quack answers in the rest
const T6 = 'D5 D5 . G5! . . D5 . B4 . D5 . F5 - - .';
const TA7 = 'Eb5 Eb5 . G5! . . Eb5 . C5 . Bb4 . G4 - - .';
const TA8 = 'A4 . C5 . Eb5 . F5 - - - . . . . . .';
const TB7 = 'Eb5 Eb5 . G5! . . Eb5 . C5 . Eb5 . A5 - - .';
const TB8 = 'Bb5! - - . F5 . D5 . Bb4 - - - . . . .'; // the peak, Bb5, saved for the last bar
const TUNE_A = [T1, T2, T3, T4, T1, T6, TA7, TA8].join(' | ');
const TUNE_B = [T1, T2, T3, T4, T1, T6, TB7, TB8].join(' | ');

// the little duck stuck in the reeds (the ocarina's own pitch, over PRA then PRB)
const STUCK_A = [
  'D6 D6 . G6! . . D6 . . . . . . . . .', // it tries the bob ...
  '. . . . . . . . Eb6 Eb6 . G6 . . Eb6 .', // ... and again, smaller
  'D6 . Bb5 . D6 . Bb5 . D6 - - - - - . .', // it wriggles (the long D6 wobbles)
  '. . . . . . . . . . . . . . . .', // the fat duck floats past
  'C6 C6 . Eb6! . . C6 . . . . . . . . .',
  '. . . . . . . . Bb5 . Eb6 . G6 - - .', // almost
  'F6 - - . Eb6 - - . C6 - - - A5 - - -', // it gives up, sinking
  '. . . . . . . . . . . . . . . .', // the loud duck floats past
].join(' | ');
const STUCK_B = [
  'C6 Eb6 C6 Eb6 C6 Eb6 C6 Eb6 G6! - - . . . . .', // it wriggles
  'D6 F#6 D6 F#6 D6 F#6 D6 F#6 A6! - - . . . . .', // harder
  'D6 D6 . G6! . . D6 . Bb5 . G5 . Bb5 - - .', // it races along with the many for two bars (the tune's bars 2 and 3) ...
  'Eb6 Eb6 . G6! . . Eb6 . Bb5 . Eb6 . G6 - - .',
  'C6 . Eb6 . G6 . C7! - - . . . . . . .', // ... a big jump ...
  'Bb5 - - . Gb6 - - . Eb6 - - - . . . .', // ... and stuck again
  'C6 C6 C6 C6 C6 C6 C6 C6 C6 C6 C6 C6 C6 C6 C6 C6', // wriggling, louder and louder
  'C6 C6 C6 C6 C6 C6 C6 C6 Eb6 Eb6 Eb6 Eb6 F6! - - .', // pop!
].join(' | ');

// ── patches ──────────────────────────────────────────────────────────────────────────────────────────────────────────

/** The growl that quacks: the talking preset brightened (formant 0.9, cutoff 800), its own vowel moved by hand on every syllable,
 * the filter opened by the envelope at each "kwa" and closing through the "aak". */
const QUACKER: GrowlOpts = {
  preset: 'yoi', sub: 0, formant: 0.9, vowel: 0.6, lfoVowel: 0.2, lfoDepth: 0.9, lfoRate: 1, lfoPhase: 0.25, cutoff: 800, res: 0.35,
  envAmt: 2.2, envDecay: 0.2, fmMix: 0.45, fmIndex: 3.2, drive: 16, fold: 0.2, release: 0.06, glide: 0.06, width: 0.5,
};
/** Drop chords: the supersaw staple. */
const CHORDS: SynthOpts = { preset: 'supersaw-chord' };

export default defineTrack({ id: 'rubber-duck-rally', title: 'Rubber Duck Rally', genre: 'Melodic dubstep', bpm: 150, bars: 116, tail: 4, album: 2, side: 'A', track: 5 }, (s) => {
  s.key('Bb', 'major');
  const S = s.sections({ tipin: 4, race: 16, build: 8, drop: 16, reeds: 16, catchup: 16, waterfall: 8, splash: 16, sprint: 8, finish: 8 });
  const music = s.bus('music', {});

  // ── the ducks ──
  const small = s.flute('ocarina', { name: 'small', gain: -1, pan: 0.2, hp: 300, reverb: 0.25, delay: 0.12 });
  const fat = s.brass('tuba', { name: 'fat', gain: -4, pan: -0.15, reverb: 0.08 });
  const loud = s.brass({ preset: 'plunger-trumpet', wah: 0.7, wahLfo: 0.3, wahRate: 1 }, { name: 'loud', gain: -2, pan: 0.1, hp: 150, reverb: 0.2 });
  const many = s.pluck({ preset: 'pizzicato', brightness: 0.5, hardness: 0.75 }, { name: 'many', gain: 3, pan: -0.1, hp: 80, reverb: 0.2 });
  // ── the quack, the orchestra round them ──
  const quack = s.brass({ preset: 'plunger-trumpet', wahLfo: 0, wah: 0.05 }, { name: 'quack', gain: -3, hp: 150, reverb: 0.18, delay: 0.08 });
  const pah = s.pluck({ preset: 'pizzicato', brightness: 0.5, hardness: 0.75 }, { name: 'pah', gain: 0, pan: 0.2, hp: 120, reverb: 0.2, bus: 'music' });
  const reeds = s.flute({ preset: 'pan-flute', voices: 2 }, { name: 'reeds', gain: -8, pan: -0.1, hp: 200, reverb: 0.4, delay: 0.1 });
  const slide = s.flute({ preset: 'ocarina', vibDepth: 0, human: 0 }, { name: 'slide', gain: -8, hp: 300, reverb: 0.3 }); // the slide whistle
  // ── the dubstep under them ──
  const sub = s.sub('sub-sine', { gain: -8, duck: 0.9 });
  const growl = s.growl(QUACKER, { name: 'growl', gain: -2, duck: 0.35, hp: 60 });
  const chords = s.synth(CHORDS, { name: 'chords', gain: -9, duck: 0.4, reverb: 0.25, hp: 150, bus: 'music', fx: [fx.pump({ pattern: 'x...x...x...x...', depth: 0.7, release: 0.28, curve: 1.6 })] });
  // ── drums ──
  const kick = s.kick('punchy-kick', { gain: -4 });
  const snare = s.snare('trap-snare', { gain: -5, reverb: 0.25 });
  const clap = s.clap('big-clap', { gain: -9, reverb: 0.3, pan: 0.06 });
  const roll = s.snare('tight-snare', { name: 'roll', gain: -12, reverb: 0.2 });
  const hat = s.hat('tight-hat', { gain: -10, pan: -0.15 });
  const ohat = s.hat('closed-hat', { name: 'ohat', gain: -13, pan: 0.2 });
  const shaker = s.perc('shaker', { gain: -15, pan: 0.3 });
  const block = s.perc('block', { gain: -12, pan: -0.25, reverb: 0.15 });
  const plop = s.tom({ preset: 'synth-tom', decay: 0.25 }, { name: 'plop', gain: -10, reverb: 0.25 });
  const crash = s.cymbal('crash', { gain: -11, reverb: 0.15 });
  const splash = s.cymbal('splash', { gain: -10, reverb: 0.2, pan: -0.2 });
  const swell = s.cymbal('reverse-crash', { name: 'swell', gain: -13 });
  const orch = s.worldKit('orchestral', { name: 'orch', gain: -10, reverb: 0.3 });
  const crowd = s.worldKit({ preset: 'crowd', people: 16 }, { name: 'crowd', gain: -11, reverb: 0.25 });
  const riser = s.riser('riser', { gain: -16 });
  const wash = s.riser('noise-wash', { name: 'wash', gain: -18 });
  const down = s.riser('downlifter', { name: 'down', gain: -14, reverb: 0.3 });
  const boom = s.impact('impact', { name: 'boom', gain: -6, reverb: 0.3 });

  // automation collected over the whole song, one lane each (a later clip on a lane would win over an earlier one)
  const wahPts: Pt[] = [];
  const vowelPts: Pt[] = [];
  const bendPts: Pt[] = [[0, 0]];

  // ── builders ──
  /** One quack: "kwa" on `hi` (tongued, the plunger opening), "aak" a third lower (slurred, the plunger closing). */
  const quackAt = (bar: number, hi: string, lo: string, vel = 1, len = 2): void => {
    quack.play(s.pattern(1).note(0, hi, len / 4, vel, FLAG.ACCENT).note(len / 4, lo, len / 4, vel, FLAG.SLIDE).done(), bar, len / 8);
    const t1 = bar + len / 16;
    wahPts.push([bar, 0.05, 'step'], [bar + 0.035, 1, 'out'], [t1, 1], [t1 + len / 16, 0.05, 'in']);
  };
  /** The growl's quacks: "kwa" on the third, "aak" on the root, at the given steps of every bar (each [step, kwa steps, aak steps]). */
  const growlQuacks = (p: readonly Bar[], at: number, hits: readonly (readonly [number, number, number])[][], vel = 1): void => {
    const b = s.pattern(p.length);
    p.forEach((_, i) => {
      for (const [st, k, a] of hits[i % hits.length]) {
        const beat = i * 4 + st / 4;
        const c = chordAt(p, beat);
        b.note(beat, third(c), k / 4, vel, FLAG.ACCENT).note(beat + k / 4, ROOT[c], a / 4, vel * 0.9, FLAG.SLIDE);
        const t = at + beat / 4;
        const t1 = t + k / 16;
        vowelPts.push([t, 3, 'step'], [t + 0.02, 0.5, 'out'], [t1, 0.6], [t1 + a / 16, 0, 'in']);
      }
    });
    growl.play(b.done(), at, p.length);
  };
  const held = (p: readonly Bar[]): Pattern => {
    const b = s.pattern(p.length);
    for (const g of segs(p)) b.chord(g.t, V[g.c], g.d, 0.8);
    return b.done();
  };
  /** Chords re-struck every `every` beats. */
  const struck = (p: readonly Bar[], every: number, len = every * 0.9): Pattern => {
    const b = s.pattern(p.length);
    for (let t = 0; t < p.length * 4 - 1e-9; t += every) b.chord(t, V[chordAt(p, t)], len, 0.8);
    return b.done();
  };
  /** The sub: the root at each chord and again on step 10 (with the kick). */
  const subLine = (p: readonly Bar[]): Pattern => {
    const b = s.pattern(p.length);
    p.forEach((_, i) => {
      b.note(i * 4, ROOT[chordAt(p, i * 4)], 2.25, 0.85);
      b.note(i * 4 + 2.5, ROOT[chordAt(p, i * 4 + 2.5)], 1.4, 0.8);
    });
    return b.done();
  };
  const subHeld = (p: readonly Bar[]): Pattern => {
    const b = s.pattern(p.length);
    for (const g of segs(p)) b.note(g.t, ROOT[g.c], g.d * 0.95, 0.8);
    return b.done();
  };
  /** Oom-pah: the tuba's oom on beats 1 and 3 (root, fifth below), the pizzicato's pah on 2 and 4. `busy` are the beats when the tuba
   * sings the tune instead. */
  const oomPah = (p: readonly Bar[], at: number, busy: readonly (readonly [number, number])[] = [], every = 2): void => {
    const o = s.pattern(p.length);
    const ph = s.pattern(p.length);
    let n = 0;
    for (let t = 0; t < p.length * 4 - 1e-9; t += every / 2) {
      const c = chordAt(p, t);
      if (Math.round(t / (every / 2)) % 2 === 0) {
        if (busy.some(([a, b]) => t >= a - 1e-9 && t < b - 1e-9)) continue;
        o.note(t, ROOT[c] + 12 - (n++ % 2 === 1 ? 5 : 0), 0.45, 0.85);
      } else ph.chord(t, V[c].slice(1), 0.25, 0.7);
    }
    fat.play(o.done(), at, p.length);
    pah.play(ph.done(), at, p.length);
  };

  type Duck = 'small' | 'fat' | 'loud' | 'many';
  const DUCKS: Record<Duck, { sing: (p: Pattern, bar: number, bars: number, vel: number) => void }> = {
    small: { sing: (p, bar, bars, vel) => small.play(p, bar, bars, { transpose: 12, vel }) },
    fat: { sing: (p, bar, bars, vel) => fat.play(p, bar, bars, { transpose: -24, vel }) },
    loud: { sing: (p, bar, bars, vel) => loud.play(p, bar, bars, { vel }) },
    many: {
      sing: (p, bar, bars, vel) => {
        many.play(p, bar, bars, { vel });
        many.play(p, bar, bars, { transpose: -12, vel: vel * 0.8 });
      },
    },
  };
  const ALL: Duck[] = ['small', 'fat', 'loud', 'many'];
  type Leg = readonly [beat: number, who: Duck | 'all'];
  /** The tune handed from duck to duck: each leg runs from its beat to the next leg's. */
  const relay = (tune: Pattern, at: number, legs: readonly Leg[], vel = 1): void => {
    legs.forEach(([from, who], i) => {
      const to = i + 1 < legs.length ? legs[i + 1][0] : tune.beats;
      const part = tune.slice(from, to);
      if (part.events.length === 0) return;
      for (const d of who === 'all' ? ALL : [who]) DUCKS[d].sing(part, at + from / 4, (to - from) / 4, vel);
    });
  };
  /** The beats when the tuba carries the tune in a relay. */
  const fatBusy = (legs: readonly Leg[], beats: number): [number, number][] =>
    legs.flatMap(([from, who], i) => (who === 'fat' || who === 'all' ? [[from, i + 1 < legs.length ? legs[i + 1][0] : beats] as [number, number]] : []));

  const tuneA = s.notes(TUNE_A);
  const tuneB = s.notes(TUNE_B);
  const KICK = s.hits('X.........x..... | X.....x...x.....');
  const KICK_LIGHT = s.hits('X.........x.....');
  const BACK = s.hits('........X.......');
  const HATS8 = s.hits('x.x.x.x.x.x.x.x.');
  const HATS16 = s.hits('x.xgx.xgx.xgx.xg | x.xgx.xgxgxgxxxx');
  const OFF = s.hits('..x...x...x...x.');
  const OPEN_OFF = s.hits('..o...o...o...o.');
  const SHAKE = s.hits('x.xxx.xxx.xxx.xx');
  const BOB = s.hits('x..x....x..x....');
  const FILL = s.hits('............x.xX');
  const QUACK_BAR: (readonly [number, number, number])[] = [[0, 2, 4], [10, 2, 2]];
  const QUACK_FLURRY: (readonly [number, number, number])[] = [[0, 1, 2], [4, 1, 2], [8, 1, 2], [12, 1, 3]];

  // ══ tip-in (0-4): "quack, quack!", a hundred ducks tumble into the stream, the start line's oom-pah, a count, "go!" ══
  quackAt(0, 'F4', 'D4', 0.85);
  quackAt(6 / 16, 'F4', 'D4', 1);
  many.play(s.notes('. . . . . . . . . . Bb5 F5 D5 Bb4 F4 D4 | Bb3 F3 D3 Bb2 . . . . . . . . . . . .').vel((e, i) => 0.95 - i * 0.04), 0, 2);
  plop.play(s.notes('. . . . . . . . . . . . . . . . | . Bb4 . . F4 . D5 Bb3 . . F4 . . D4 . Bb4'), 0, 2, { vel: 0.7 });
  oomPah(PV, 2);
  block.play(s.hits('x...x...x.......'), 3, 1, { vel: 0.8 });
  quackAt(3.75, 'Eb5', 'C5', 1); // "go!"
  sub.play(subHeld(PV), 2, 2);
  kick.play(s.hits('X.......x.......'), 2, 2, { vel: 0.5 });

  // ══ race (4-20): the tune handed from duck to duck, overtaking ══
  const R = S.race.bar;
  const RACE_A: Leg[] = [[0, 'small'], [6, 'fat'], [12, 'loud'], [16, 'many'], [24, 'small'], [26, 'loud'], [28, 'fat']];
  const RACE_B: Leg[] = [[0, 'loud'], [8, 'small'], [12, 'many'], [16, 'small'], [18, 'fat'], [20, 'loud'], [22, 'many'], [24, 'small'], [26, 'fat'], [28, 'all']];
  relay(tuneA, R, RACE_A);
  relay(tuneB, R + 8, RACE_B);
  oomPah(PA, R, fatBusy(RACE_A, 32));
  oomPah(PB, R + 8, fatBusy(RACE_B, 32));
  quackAt(R + 3.75, 'C5', 'A4');
  quackAt(R + 7.75, 'Eb5', 'C5');
  quackAt(R + 11.75, 'C5', 'A4');
  quackAt(R + 15.75, 'F5', 'D5');
  sub.play(subHeld(PA), R, 8);
  sub.play(subHeld(PB), R + 8, 8);
  crash.hit(R, '', 0.8);
  kick.play(KICK_LIGHT, S.race, undefined, { vel: 0.6 });
  snare.play(BACK, S.race, undefined, { vel: 0.6 });
  hat.play(OFF, S.race, undefined, { vel: 0.5 });
  block.play(BOB, R + 8, 8, { vel: 0.5 });
  shaker.play(SHAKE, R + 8, 8, { vel: 0.45 });

  // ══ build (20-28): the rapids: the tune's bars in turn, quacks climbing faster and faster, a "waaaah" into the drop ══
  const B = S.build.bar;
  const bldTune = s.notes([T3, T4, T2, T2].join(' | '));
  small.play(bldTune, B, 4, { transpose: 12, vel: 0.9 });
  many.play(bldTune, B, 4, { vel: 0.6 });
  oomPah(PBLD.slice(0, 6), B);
  chords.play(struck(PBLD.slice(0, 4), 1), B, 4, { vel: 0.7 });
  chords.play(struck(PBLD.slice(4, 6), 0.5), B + 4, 2, { vel: 0.72 });
  chords.play(struck(PBLD.slice(6, 7), 0.25, 0.2), B + 6, 1, { vel: 0.74 });
  chords.play(s.notes(`[${V.F.join(',')}]:12 . . . .`), B + 7, 1, { vel: 0.74 });
  const climb: [string, string][][] = [
    [['G4', 'Eb4'], ['Bb4', 'G4'], ['G5', 'Eb5'], ['Bb5', 'G5']],
    [['A4', 'F4'], ['C5', 'A4'], ['A5', 'F5'], ['C6', 'A5']],
  ];
  quackAt(B + 1.75, 'C5', 'A4', 0.7);
  quackAt(B + 3.75, 'D5', 'Bb4', 0.7);
  climb.forEach((row, i) => row.forEach(([hi, lo], j) => quackAt(B + 4 + i + j / 4, hi, lo, 0.55 + 0.04 * j, 1)));
  quack.play(s.notes('F5!:28{doit} . . . .'), B + 6, 2, { vel: 0.6 }); // "waaaaah": the plunger opens over two bars
  wahPts.push([B + 6, 0.05, 'step'], [B + 7.75, 1, 'in'], [B + 8, 0.05, 'step']);
  kick.play(s.hits('x...x...x...x...'), B, 4, { vel: 0.5 });
  kick.play(s.hits('x.x.x.x.x.x.x.x.'), B + 4, 2, { vel: 0.55 });
  kick.play(s.hits('xxxxxxxxxxxxxxxx'), B + 6, 1, { vel: 0.55 });
  kick.auto('mix.hp', [[B, 20], [B, 180, 'step'], [B + 8, 20, 'step']]);
  snare.play(BACK, B, 4, { vel: 0.55 });
  roll.play(s.hits('3.3.3.3.4.4.4.4. | 5.5.5.5.6.6.6.6.'), B + 4, 2, { vel: 0.55 });
  roll.play(s.hits('6666777777888888'), B + 6, 1, { vel: 0.55 });
  roll.play(s.hits('999999999999999999999999........', { res: 8 }), B + 7, 1, { vel: 0.55 });
  hat.play(HATS8, B, 6, { vel: 0.5 });
  riser.hit(B, '', 1, 0, 31);
  wash.hit(B + 4, '', 1, 0, 15);
  swell.note(B + 7, 'A3', 4, 1);
  music.auto('mix.lp', [[B, 2400], [B + 7.75, 20000, 'exp']]);

  // ══ a drop: half-time drums, the sub, the growl quacking on every chord, pumped chords, the tune relayed over the top ══
  const drop = (at: number, legsA: readonly Leg[], legsB: readonly Leg[], extra?: (at: number) => void): void => {
    boom.hit(at, '', 1);
    crash.hit(at, '', 1);
    crash.hit(at + 8, '', 0.8);
    kick.play(KICK, at, 16);
    snare.play(BACK, at, 16);
    clap.play(BACK, at, 16);
    hat.play(HATS8, at, 8, { vel: 0.75 });
    hat.play(HATS16, at + 8, 8, { vel: 0.8 });
    ohat.play(OPEN_OFF, at + 8, 8, { vel: 0.5 });
    roll.play(FILL, at + 7, 1, { vel: 0.75 });
    sub.play(subLine(PA), at, 8);
    sub.play(subLine(PB), at + 8, 8);
    growlQuacks(PA, at, [QUACK_BAR, QUACK_BAR, QUACK_BAR, QUACK_BAR, QUACK_BAR, QUACK_BAR, QUACK_BAR, QUACK_FLURRY]);
    growlQuacks(PB, at + 8, [QUACK_BAR, QUACK_BAR, QUACK_BAR, QUACK_BAR, QUACK_BAR, QUACK_BAR, QUACK_BAR, QUACK_FLURRY]);
    chords.play(held(PA), at, 8);
    chords.play(held(PB), at + 8, 8);
    relay(tuneA, at, legsA);
    relay(tuneB, at + 8, legsB);
    many.play(tuneA, at, 8, { vel: 0.5, transpose: -12 }); // the many paddle under everything
    many.play(tuneB, at + 8, 8, { vel: 0.5, transpose: -12 });
    quackAt(at + 3.75, 'C5', 'A4');
    quackAt(at + 7.75, 'Eb5', 'C5');
    quackAt(at + 11.75, 'C5', 'A4');
    quackAt(at + 15.75, 'F5', 'D5');
    extra?.(at);
  };
  drop(
    S.drop.bar,
    [[0, 'loud'], [8, 'small'], [12, 'loud'], [16, 'fat'], [24, 'many'], [28, 'loud']],
    [[0, 'small'], [4, 'loud'], [8, 'fat'], [12, 'many'], [16, 'small'], [18, 'loud'], [20, 'fat'], [22, 'small'], [24, 'loud'], [26, 'small'], [28, 'all']],
  );

  // ══ reeds (44-60): the little duck is stuck; the others float past; it tries, wriggles, and pops free ══
  const RE = S.reeds.bar;
  plop.note(RE, 'D3', 1, 1); // bonk: into the reeds
  down.hit(RE, '', 1, 0, 8);
  small.play(s.notes(STUCK_A), RE, 8);
  small.play(s.notes(STUCK_B).vel((e) => (e.t >= 24 ? Math.min(1, 0.55 + (e.t - 24) * 0.06) : e.v)), RE + 8, 8);
  // the long D6 of bar 3 wobbles; the last bar's wriggle shakes it
  bendPts.push([RE + 2.5, 0], [RE + 2.6, 0.5, 'smooth'], [RE + 2.7, -0.4, 'smooth'], [RE + 2.8, 0.5, 'smooth'], [RE + 2.9, 0, 'smooth']);
  const reedPipes = (p: readonly Bar[]): Pattern => {
    const b = s.pattern(p.length);
    for (const g of segs(p)) b.chord(g.t, REED[g.c], g.d * 0.95, 0.45);
    return b.done();
  };
  reeds.play(reedPipes(PRA), RE, 8);
  reeds.play(reedPipes(PRB), RE + 8, 8);
  // the stream: the pizzicato rippling up and down the chord in eighths
  const ripple = (p: readonly Bar[]): Pattern => {
    const b = s.pattern(p.length);
    for (let t = 0; t < p.length * 4; t += 0.5) {
      const v = V[chordAt(p, t)];
      const k = Math.round(t * 2) % 6;
      b.note(t, v[[0, 1, 2, 3, 2, 1][k]], 0.4, 0.5);
    }
    return b.done();
  };
  pah.play(ripple(PRA), RE, 8);
  pah.play(ripple(PRB), RE + 8, 8);
  sub.play(subHeld(PRA), RE, 8);
  sub.play(subHeld(PRB), RE + 8, 8);
  block.play(s.hits('....x.......x...'), RE, 8, { vel: 0.35 });
  // the fat duck floats past (left to right), then the loud one (right to left), each with its bar of the tune
  fat.play(s.notes(T3), RE + 3, 1, { transpose: -24, vel: 0.8 });
  fat.auto('mix.pan', [[RE + 3, -0.8], [RE + 4, 0.8], [RE + 4.5, -0.15, 'step']]);
  loud.play(s.notes(T4), RE + 7, 1, { vel: 0.75 });
  loud.auto('mix.pan', [[RE + 7, 0.8], [RE + 8, -0.8], [RE + 8.5, 0.1, 'step']]);
  quackAt(RE + 7.75, 'C5', 'A4', 0.6);
  quack.auto('mix.pan', [[RE + 7.75, 0.6], [RE + 8, -0.6], [RE + 8.5, 0, 'step']]);
  // the many race past alongside the little duck for two bars
  many.play(s.notes([T2, T3].join(' | ')), RE + 10, 2, { vel: 0.8 });
  // the beat comes back as it tries harder
  kick.play(s.hits('X.....x.........'), RE + 10, 6, { vel: 0.55 });
  snare.play(BACK, RE + 12, 4, { vel: 0.5 });
  hat.play(OFF, RE + 12, 4, { vel: 0.45 });
  oomPah(PRB.slice(4), RE + 12);
  roll.play(s.hits('1.2.3.4.5.6.7.8.'), RE + 14, 1, { vel: 0.6 });
  roll.play(s.hits('3333444455556666'), RE + 15, 1, { vel: 0.55 });
  // pop! the slide whistle shoots up two octaves
  slide.note(RE + 15.5, 'C5', 2, 0.9);
  const slidePts: Pt[] = [[RE + 15.5, 0, 'step'], [RE + 15.95, 24, 'in'], [RE + 16.1, 24], [RE + 16.1, 0, 'step']];
  block.hit(RE + 15.875, '', 1);
  quackAt(RE + 15.75, 'F5', 'D5', 0.9);

  // ══ catch-up (60-76): the little duck overtakes them one by one, then runs neck and neck with the loud one ══
  const C = S.catchup.bar;
  const CATCH_A: Leg[] = [[0, 'fat'], [2, 'small'], [4, 'many'], [6, 'small'], [8, 'loud'], [10, 'small'], [16, 'fat'], [18, 'small'], [20, 'many'], [22, 'small'], [24, 'loud'], [26, 'small']];
  relay(tuneA, C, CATCH_A);
  relay(tuneB, C + 8, [[0, 'small'], [28, 'all']]);
  loud.play(tuneB, C + 8, 7, { vel: 0.8 }); // neck and neck
  oomPah(PA, C, fatBusy(CATCH_A, 32));
  oomPah(PB, C + 8, fatBusy([[28, 'fat']], 32));
  quackAt(C + 2.5 + 2 / 16, 'Bb4', 'G4', 0.8); // overtaken: the loud duck complains
  quackAt(C + 6.5 + 2 / 16, 'Eb5', 'C5', 0.8);
  quackAt(C + 7.75, 'Eb5', 'C5');
  quackAt(C + 11.75, 'C5', 'A4');
  quackAt(C + 15.75, 'F5', 'D5');
  sub.play(subHeld(PA), C, 8);
  sub.play(subLine(PB), C + 8, 8);
  chords.play(struck(PB, 2), C + 8, 8, { vel: 0.6 });
  kick.play(KICK_LIGHT, C, 8, { vel: 0.7 });
  kick.play(KICK, C + 8, 8, { vel: 0.75 });
  snare.play(BACK, S.catchup, undefined, { vel: 0.7 });
  clap.play(BACK, C + 8, 8, { vel: 0.6 });
  hat.play(HATS8, C, 8, { vel: 0.6 });
  hat.play(HATS16, C + 8, 8, { vel: 0.55 });
  block.play(BOB, S.catchup, undefined, { vel: 0.5 });
  shaker.play(SHAKE, S.catchup, undefined, { vel: 0.45 });
  crash.hit(C, '', 0.8);
  crash.hit(C + 8, '', 0.7);

  // ══ waterfall (76-84): everything speeds toward the edge, trembles there, and goes over (a fall in pitch); one beat in the air ══
  const W = S.waterfall.bar;
  const fast = (t: string): Pattern => s.notes(t).scaleTime(0.5);
  const rush = fast(T3).then(fast(T3), fast(T4), fast(T4), fast(T2), fast(T2), fast(T2), fast(T2));
  small.play(rush, W, 4, { transpose: 12, vel: 0.9 });
  many.play(rush, W, 4, { vel: 0.5 });
  loud.play(rush, W + 2, 2, { vel: 0.65, from: 8 });
  oomPah(PW.slice(0, 6), W);
  chords.play(struck(PW.slice(0, 4), 1), W, 4, { vel: 0.6 });
  chords.play(struck(PW.slice(4, 6), 0.5), W + 4, 2, { vel: 0.6 });
  chords.play(struck(PW.slice(6, 7), 0.25, 0.2), W + 6, 1, { vel: 0.6 });
  small.play(s.notes('Bb5 Eb6 G6 Eb6 Bb5 Eb6 G6 Eb6 Bb5 Eb6 G6 Eb6 Bb5 Eb6 G6 Bb6 | C6 F6 A6 F6 C6 F6 A6 F6 C6 F6 A6 F6 C6 F6 A6 C7'), W + 4, 2, { vel: 0.85 });
  climb.forEach((row, i) => row.forEach(([hi, lo], j) => quackAt(W + 4 + i + j / 4, hi, lo, 0.55 + 0.04 * j, 1)));
  // the edge: a trill, a tremolo, a roll
  small.play(s.notes('F6 Eb6 F6 Eb6 F6 Eb6 F6 Eb6 F6 Eb6 F6 Eb6 F6 Eb6 F6 Eb6 F6 Eb6 F6 Eb6 F6 Eb6 F6 Eb6 F6 Eb6 F6 Eb6 F6 Eb6 F6 Eb6', { res: 8 }), W + 6, 1, { vel: 0.8 });
  many.play(s.notes('C5 C5 C5 C5 C5 C5 C5 C5 C5 C5 C5 C5 C5 C5 C5 C5').vel((e, i) => 0.45 + i * 0.02), W + 6, 1);
  // over the edge: the little duck, the chords and the slide whistle fall; the loud duck and the tuba fall away; the pizzicato tumbles down
  small.note(W + 7, 'F6', 3, 1);
  bendPts.push([W + 7, 0, 'step'], [W + 7.75, -12, 'in'], [W + 8, 0, 'step']);
  chords.play(s.notes(`[${V.F7.join(',')}]:12 . . . .`), W + 7, 1, { vel: 0.6 });
  chords.auto('bend', [[W + 7, 0], [W + 7.75, -12, 'in'], [W + 8, 0, 'step']]);
  slide.note(W + 7, 'C7', 3, 0.9);
  slidePts.push([W + 7, 0, 'step'], [W + 7.75, -24, 'in'], [W + 8, 0, 'step']);
  loud.play(s.notes('C6:4{fall} . . . . . . . . . . . .'), W + 7, 1, { vel: 0.85 });
  loud.auto('fallDepth', [[W + 7, 24, 'step'], [W + 8, 7, 'step']]);
  loud.auto('fallTime', [[W + 7, 1.2, 'step'], [W + 8, 0.25, 'step']]);
  fat.play(s.notes('F2:4{fall} . . . . . . . . . . . .'), W + 7, 1, { vel: 0.8 });
  many.play(s.notes('Eb6 C6 A5 F5 Eb5 C5 A4 F4 Eb4 C4 A3 F3 . . . .'), W + 7, 1, { vel: 0.65 });
  down.hit(W + 7, '', 1, 0, 3);
  orch.play(s.drums({ timpLo: '1111222233334444 | 5555556666667777 | ................', tamtam: '................ | ................ | 7...............' }), W + 5, 3);
  kick.play(s.hits('x.x.x.x.x.x.x.x.'), W, 4, { vel: 0.42 });
  kick.play(s.hits('xxxxxxxxxxxxxxxx'), W + 4, 2, { vel: 0.38 });
  kick.auto('mix.hp', [[W, 20], [W, 260, 'step'], [W + 8, 20, 'step']]);
  roll.play(s.hits('3.3.3.3.4.4.4.4. | 5.5.5.5.6.6.6.6.'), W + 2, 2, { vel: 0.55 });
  roll.play(s.hits('6666777777888888 | 8888888899999999'), W + 4, 2, { vel: 0.55 });
  roll.play(s.hits('99999999999999999999999999999999', { res: 8 }), W + 6, 1, { vel: 0.55 });
  hat.play(HATS8, W, 6, { vel: 0.5 });
  riser.hit(W, '', 1, 0, 28);
  music.auto('mix.lp', [[W, 2400], [W + 6.9, 20000, 'exp']]);

  // ══ splash (84-100): the drop again, and the little duck in front: the ocarina leads, the others follow ══
  const SP = S.splash.bar;
  drop(SP, [[0, 'small']], [[0, 'small'], [28, 'all']], (at) => {
    loud.play(tuneA, at, 8, { vel: 0.75 });
    loud.play(tuneB, at + 8, 7, { vel: 0.75 });
    splash.hit(at, '', 1);
    orch.play(s.drums({ granCassa: 'X...............', piatti: 'X...............' }), at, 1);
  });

  // ══ sprint (100-108): the last stretch, everybody together and the crowd clapping; the little duck's beak is first over the line ══
  const SPR = S.sprint.bar;
  for (const d of ALL) if (d !== 'small') DUCKS[d].sing(tuneB.slice(0, 28), SPR, 7, 0.9);
  small.play(tuneB, SPR, 8, { transpose: 12 });
  const lastBar = s.notes(TB8);
  for (const d of ALL) if (d !== 'small') DUCKS[d].sing(lastBar, SPR + 7.25, 0.75, 0.9); // the others arrive a beat later
  growlQuacks(PB, SPR, [QUACK_BAR, QUACK_BAR, QUACK_BAR, QUACK_BAR, QUACK_BAR, QUACK_BAR, QUACK_FLURRY, QUACK_BAR]);
  chords.play(held(PB), SPR, 8);
  sub.play(subLine(PB), SPR, 8);
  kick.play(KICK, SPR, 8);
  snare.play(BACK, SPR, 8);
  clap.play(BACK, SPR, 8);
  hat.play(HATS16, SPR, 8, { vel: 0.85 });
  ohat.play(OPEN_OFF, SPR, 8, { vel: 0.5 });
  crowd.play(s.drums({ clap: '....x.......x...' }), SPR, 6);
  crowd.play(s.drums({ clap: 'x.x.x.x.x.x.x.x. | xxxxxxxxxxxxxxxx' }), SPR + 6, 2);
  crash.hit(SPR, '', 0.9);
  crash.hit(SPR + 7, '', 1);
  quackAt(SPR + 3.75, 'C5', 'A4');

  // ══ finish (108-116): the race is over: the winner's tune on the ocarina over the oom-pah, a plagal close, and the last word ══
  const F = S.finish.bar;
  small.play(s.notes([T1, T2, T3, T4].join(' | ')), F, 4, { transpose: 12, vel: 0.8 });
  small.play(s.notes('D6 D6 . F6! . . D6 . Bb5 - - - - - . . | G6 - - . Eb6 - - . Bb5 - - - - - - - | Gb6 - - . Eb6 - - . Bb5 - - - - - . .'), F + 4, 3, { vel: 0.8 });
  oomPah(PFIN.slice(0, 7), F);
  sub.play(subHeld(PFIN.slice(0, 7)), F, 7);
  crowd.play(s.drums({ clap: '....x.......x...' }), F, 2, { vel: 0.7 });
  kick.play(KICK_LIGHT, F, 4, { vel: 0.5 });
  snare.play(BACK, F, 4, { vel: 0.45 });
  hat.play(OFF, F, 4, { vel: 0.4 });
  quackAt(F + 3.75, 'C5', 'A4', 0.9);
  const fin = F + 7;
  many.play(s.notes('[Bb2,F3,Bb3,D4,F4,Bb4]:8 . . . . . . . .').strum(0.06), fin, 1, { vel: 0.9 });
  fat.note(fin, 'Bb1', 2, 0.8);
  sub.note(fin, 'Bb1', 2.5, 0.8);
  chords.play(s.notes(`[${V.Bb.join(',')}]:10 . . . . . .`), fin, 1, { vel: 0.6 });
  small.note(fin, 'Bb5', 2, 0.8);
  quackAt(fin + 0.5, 'F4', 'D4', 0.9); // the quack has the last word

  // ── the lanes ──
  const byBar = (a: Pt, b: Pt): number => a[0] - b[0];
  quack.auto('wah', wahPts.sort(byBar));
  growl.auto('vowel', vowelPts.sort(byBar));
  small.auto('bend', bendPts.sort(byBar));
  slide.auto('bend', slidePts.sort(byBar));
  // the sub sits lower outside the drops
  sub.auto('mix.gain', [[0, -13], [S.drop.bar, -7, 'step'], [S.reeds.bar, -14, 'step'], [S.catchup.bar, -11, 'step'], [S.splash.bar, -7, 'step'], [S.finish.bar, -12, 'step']]);
  chords.auto('fx.pump.depth', [[0, 0], [S.drop.bar, 0.7, 'step'], [S.reeds.bar, 0, 'step'], [S.catchup.bar + 8, 0.5, 'step'], [S.waterfall.bar, 0, 'step'], [S.splash.bar, 0.7, 'step'], [S.finish.bar, 0, 'step']]);

  music.auto('mix.gain', [[0, 0], [S.build.bar, -3, 'step'], [S.drop.bar, 0, 'step'], [S.waterfall.bar, -3, 'step'], [S.splash.bar, 0, 'step']]);
  s.setReverb({ time: 2.4, preDelay: 0.02, return: -9, lowCut: 220, highCut: 8500 });
  s.setDelay({ time: '1/8.', feedback: 0.3, return: -12 });
  s.setSidechain({ release: 0.24, curve: 1.4 });
  s.setMaster({ trim: 3.5 }); // found with the probe's AUTOTRIM=1
});
