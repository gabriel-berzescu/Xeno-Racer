// Champagne Shower: melodic dubstep for Xeno-Racer Vol. 2, side A (it closes the side). 150 BPM in half time, E flat major.
//
// The podium. Three steps, the anthem just over, the corks go, champagne everywhere, the crowd pressed under the podium with its arms
// up. The brass and the crowd are at the centre: a fanfare on the trumpets, answered by the crowd's voices ("whoa") and its hands, a
// harp for the fizz, over the pumping chords and the sub of future bass.
//
// The hook (8 bars) is a fanfare: a dotted pickup and a long note at the top, up a fourth and a fifth (Bb4. Eb5 Bb5) and then a fifth
// and a fourth (Bb4. F5 Bb5), each call falling back down the chord. After each call the crowd answers with a leap of its own,
// "whoa-OH" (C4 to F4, A flat 3 to E flat 4), sliding up into the top note, and it answers again on the last bar (B flat 3 to E flat 4).
// The second half runs down, climbs to a long C6 and comes home to E flat. The last time it is played it climbs on through D6 to E flat 6,
// the top of the podium.
//
// Harmony: under the hook the bass climbs the scale of E flat a step a bar, one octave in eight bars (the podium's steps):
//   Eb | Fm7 | Gm7 | Ab | Bb | Cm | Bb/D | Eb      (I ii iii IV V vi V6 I; the sub from E flat 1 to E flat 2)
// builds  Cm | Ab | Fm7 | Bbsus4 | Cm | Ab | Bbsus4 | Bb;  break  Ab | Bb | Gm7 | Cm | Fm7 | Gm7 | Ab | Bbsus4 Bb;
// outro   Eb | Fm7 | Gm7 | Ab | Cm | Bbsus4 Bb | Eb.
//
// The cork and the spray: every build ends on a held breath (the last half bar is silent but for the reverb) and a cork's pop on the
// last eighth before the drop. The first bar of every drop sprays: the harp rushes up the pentatonic of E flat in 32nds (E flat 4 to
// E flat 7, every string left to ring), and over the three bars after it a fizz of noise falls and the harp's drops fall back, fewer and
// lower, on the notes of the chords.
//
// Three steps, made with forces and register (no key change): drop 1 is third place, one trumpet and the crowd answering, the hands
// clapping with the snare; drop 2 is second, three trumpets, the vocal chops answering with the crowd, the hands on 2 and 4, a growl
// in its second half; drop 3 is first, everything: the horn section (trumpets with trombones an octave under) on the tune, three more
// trumpets a third under it, the crowd answering in three voices and then singing the tune itself an octave down, chopped chords an
// octave above the chords, the hands on every beat, the growl throughout; a second cork in the middle of it, and the last statement
// climbs to E flat 6.
//
// Form (bars): intro 0-8 (applause; the trumpet calls and the crowd answers; the harp finishes the tune), build 8-16 (the crowd stomps
// and chants, the fanfare's head climbs: G, A flat, B flat; the breath, the cork), drop 16-32 (third place), break 32-48 (the fizz
// settles; the vocal chops sing the fanfare's leaps over a new progression, then the trumpet calls and the chops answer), build2
// 48-56, drop2 56-72 (second place), crowd 72-80 (no kick: stomps and claps, the trumpet calls, the crowd answers and then sings the
// second half of the tune alone), build3 80-88 (the horns), drop3 88-112 (first place, three statements), outro 112-120 (the calls and
// answers once more, vi V, the last cork, the last chord with a spray, applause).
//
// No clashes are meant: CLASH=1, CLASH=2 and CLASH=3 are clean.
//
// The new instruments in the mix: the brass sections have a high-pass in their strips (their thump under short and accented notes);
// the vocal chops carry the settings that made their syllables read in Radio Check; the crowd's voices carry almost nothing above
// 1.2 kHz, so every voice channel has a bell near 2.8 kHz and a high shelf; the harp has a harder finger and a brighter string.
//
// Probe:  ALBUM=1 ONLY=champagne-shower AUTOTRIM=1 SPEC=1 CLASH=1 npx vitest run tests/probes/album-render.test.ts
import { defineTrack, fx, midiToName, noteToMidi } from '../song';
import type { ChannelHandle, GrowlOpts, Pattern, PluckOpts, VoiceOpts } from '../song';

// ── harmony ──────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Hand-voiced chords in G3-Bb4: the fanfare lives above them (Bb4 to C6). */
const V: Record<string, string[]> = {
  Eb: ['G3', 'Bb3', 'Eb4', 'G4'],
  Fm7: ['Ab3', 'C4', 'Eb4', 'F4'],
  Gm7: ['Bb3', 'D4', 'F4', 'G4'],
  Ab: ['Ab3', 'C4', 'Eb4', 'Ab4'],
  Bb: ['Bb3', 'D4', 'F4', 'Bb4'],
  Cm: ['G3', 'C4', 'Eb4', 'G4'],
  'Bb/D': ['Bb3', 'D4', 'F4', 'Bb4'],
  Bbsus4: ['Bb3', 'Eb4', 'F4', 'Bb4'],
};
/** The pitch classes of each chord: the harp's falling drops choose from them. */
const PCS: Record<string, number[]> = {
  Eb: [3, 7, 10], Fm7: [5, 8, 0, 3], Gm7: [7, 10, 2, 5], Ab: [8, 0, 3], Bb: [10, 2, 5], Cm: [0, 3, 7], 'Bb/D': [10, 2, 5], Bbsus4: [10, 3, 5],
};

// the hook's progression: the bass climbs the scale of E flat, a step a bar, one octave in eight bars (the podium's steps)
const P1 = ['Eb', 'Fm7', 'Gm7', 'Ab', 'Bb', 'Cm', 'Bb/D', 'Eb'];
const R1 = ['Eb1', 'F1', 'G1', 'Ab1', 'Bb1', 'C2', 'D2', 'Eb2'];
// the builds: vi IV ii V, twice, the second time suspended
const PB = ['Cm', 'Ab', 'Fm7', 'Bbsus4', 'Cm', 'Ab', 'Bbsus4', 'Bb'];
const RB = ['C2', 'Ab1', 'F1', 'Bb1', 'C2', 'Ab1', 'Bb1', 'Bb1'];
// the break: IV V iii vi ii iii IV V
const PBR = ['Ab', 'Bb', 'Gm7', 'Cm', 'Fm7', 'Gm7', 'Ab', 'Bbsus4 Bb'];
const RBR = ['Ab1', 'Bb1', 'G1', 'C2', 'F1', 'G1', 'Ab1', 'Bb1'];
// the outro: the hook's first four bars, then vi V I
const PO = ['Eb', 'Fm7', 'Gm7', 'Ab', 'Cm', 'Bbsus4 Bb', 'Eb', 'Eb'];
const RO = ['Eb1', 'F1', 'G1', 'Ab1', 'C2', 'Bb1', 'Eb1', 'Eb1'];

/**
 * A progression on a 16-step rhythm per bar: 'x' strikes (X accented), '-' holds, '.' rests. A bar may hold two chords ('Bbsus4 Bb'); a held
 * note is struck again where the chord changes under it. `pick` turns a chord (and the bar's index) into what is played.
 */
function onBars(prog: readonly string[], rhythm: string | readonly string[], pick: (chord: string, i: number) => string): string {
  return prog
    .map((cell, i) => {
      const r = (typeof rhythm === 'string' ? rhythm : rhythm[i % rhythm.length]).replace(/[\s|]/g, '').split('');
      if (r.length !== 16) throw new Error(`rhythm "${r.join('')}" is not 16 steps`);
      const parts = cell.split(' ');
      const at = (k: number): string => parts[Math.floor((k * parts.length) / 16)];
      for (let k = 1; k < 16; k++) if (r[k] === '-' && at(k) !== at(k - 1)) r[k] = 'x';
      const out: string[] = [];
      for (let k = 0; k < 16; ) {
        if (r[k] === '.' || r[k] === '-') {
          out.push('.');
          k++;
          continue;
        }
        let n = 1;
        while (k + n < 16 && r[k + n] === '-') n++;
        out.push(`${pick(at(k), i)}${r[k] === 'X' ? '!' : ''}:${n}`);
        k += n;
      }
      return out.join(' ');
    })
    .join(' | ');
}
const chordOf = (c: string): string => `[${V[c].join(',')}]`;
const rootsBy = (roots: readonly string[]) => (_c: string, i: number): string => roots[i];
const upBy = (roots: readonly string[], n: number) => (_c: string, i: number): string => midiToName(noteToMidi(roots[i]) + n, true);

// ── melodies (16 steps a bar) ────────────────────────────────────────────────────────────────────────────────────────

const bars = (list: readonly string[]): string => list.join(' | ');
const REST = '. . . . . . . . . . . . . . . .';
/** The crowd's answer: "whoa-OH", a leap of a fourth or a fifth in the second half of a bar, sliding up into its top note. */
const ans = (a: string, b: string): string => `. . . . . . . . ${a}:3 ${b}~:5`;

// the fanfare: a dotted pickup and a long note at the top, up a fourth and a fifth (bar 1), a fifth and a fourth (bar 3)
const H = [
  'Bb4:3 Eb5:1 Bb5!:8 . . . .', 'Ab5:3 F5:1 C5:4 . . . . . . . .', 'Bb4:3 F5:1 Bb5!:8 . . . .', 'C6:3 Bb5:1 Ab5:4 . . . . . . . .',
  'Bb5:3 Ab5:1 G5:3 F5:1 D5:4 F5:4', 'Eb5:3 G5:1 C6!:8 Bb5:4',
];
const H7 = 'Ab5:3 G5:1 F5:4 D5:4 Bb4:4';
const H8 = 'Eb5:12 . . . .';
const HOOK = bars([...H, H7, H8]);
const HOOK_B = bars([...H, 'Ab5:3 Bb5:1 C6:4 Bb5:4 Ab5:4', 'G5:3 F5:1 Eb5:12']); // the second time: up to C6 again, and down
const HOOK_F = bars([...H, 'Ab5:3 Bb5:1 C6:4 D6!:8', 'Eb6!:12 . . . .']); // the last time: up to the top of the podium
// the second trumpets: a third (or a fourth) under the tune
const HA = [
  'G4:3 Bb4:1 G5:8 . . . .', 'F5:3 C5:1 Ab4:4 . . . . . . . .', 'G4:3 D5:1 G5:8 . . . .', 'Ab5:3 Eb5:1 C5:4 . . . . . . . .',
  'F5:3 F5:1 D5:3 D5:1 Bb4:4 D5:4', 'C5:3 Eb5:1 G5:12',
];
const HARM = bars([...HA, 'F5:3 D5:1 D5:4 Bb4:4 F4:4', 'Bb4:12 . . . .']);
const HARM_B = bars([...HA, 'F5:3 F5:1 Ab5:4 F5:4 F5:4', 'Eb5:4 Bb4:12']);
const HARM_F = bars([...HA, 'F5:3 G5:1 Ab5:4 Bb5:8', 'Bb5:12 . . . .']);
// the crowd answers the fanfare with its own first leaps
const ANSWER = bars([REST, ans('C4', 'F4'), REST, ans('Ab3', 'Eb4'), REST, REST, REST, ans('Bb3', 'Eb4')]);
const CHOP_ANS = bars([
  REST, '. . . . . . . . C5{oh}:3 F5{ah}:5', REST, '. . . . . . . . Ab4{oh}:3 Eb5{ah}:5', REST, REST, REST, '. . . . . . . . Bb4{oh}:3 Eb5{ah}:5',
]);
// the builds: the crowd chants over the stomps, then the fanfare's head climbs to the held breath (the last half bar is silent)
const CHANT = bars([ans('G3', 'C4'), ans('Ab3', 'Eb4'), ans('C4', 'F4'), ans('Bb3', 'Eb4')]);
const TEASE = bars([REST, REST, REST, REST, 'G4:3 C5:1 G5!:8 . . . .', 'Ab4:3 Eb5:1 Ab5!:8 . . . .', 'Bb4:3 Eb5:1 F5:4 Bb4:3 Eb5:1 F5:4', 'Bb5!:8 . . . . . . . .']);
const TEASE_H = bars([REST, REST, REST, REST, 'Eb4:3 G4:1 Eb5!:8 . . . .', 'Eb4:3 C5:1 Eb5!:8 . . . .', 'F4:3 Bb4:1 Eb5:4 F4:3 Bb4:1 Eb5:4', 'F5!:8 . . . . . . . .']);
// the break: the chops sing the fanfare's leaps over a new progression; the second time the trumpet calls and the chops answer
const BREAK_CHOPS = bars([
  'C5{ah}:2 Eb5{oh}:2 Ab5{ah}:4 . . Eb5{ee}:2 C5{oh}:4',
  'D5{ah}:2 F5{oh}:2 Bb5{ah}:4 . . F5{ee}:2 D5{oh}:4',
  'D5{ah}:2 G5{oh}:2 Bb5{ah}:4 . . G5{ee}:2 F5{oh}:4',
  'Eb5{ah}:2 G5{oh}:2 C6{ah}:8 . . . .',
  'C5{ah}:2 F5{oh}:2 Ab5{ah}:4 . . F5{ee}:2 Eb5{oh}:4',
  'D5{ah}:2 G5{oh}:2 Bb5{ah}:4 . . G5{ee}:2 D5{oh}:4',
  'Eb5{ah}:2 Ab5{oh}:2 C6{ah}:4 Bb5{ee}:4 Ab5{oh}:4',
  'F5{ah}:4 Eb5{oh}:4 D5{ah}:8',
]);
const BREAK_CALL = bars([
  'C5:2 Eb5:2 Ab5:4 . . . . . . . .', 'D5:2 F5:2 Bb5:4 . . . . . . . .', 'D5:2 G5:2 Bb5:4 . . . . . . . .', 'Eb5:2 G5:2 C6!:8 . . . .',
  'C5:2 F5:2 Ab5:4 . . . . . . . .', 'D5:2 G5:2 Bb5:4 . . . . . . . .', 'Eb5:2 Ab5:2 C6:4 . . . . . . . .', 'F5:4 Eb5:4 D5:8',
]);
const BREAK_ANS = bars([
  '. . . . . . . . . . Eb5{ee}:2 C5{oh}:4', '. . . . . . . . . . F5{ee}:2 D5{oh}:4', '. . . . . . . . . . G5{ee}:2 F5{oh}:4', REST,
  '. . . . . . . . . . F5{ee}:2 Eb5{oh}:4', '. . . . . . . . . . G5{ee}:2 D5{oh}:4', '. . . . . . . . Bb5{ee}:4 Ab5{oh}:4', REST,
]);

// ── patches ──────────────────────────────────────────────────────────────────────────────────────────────────────────

/** The harp carries in a dense mix only with a harder finger and a brighter string. */
const HARP: PluckOpts = { preset: 'harp', brightness: 0.75, hardness: 0.9 };
/** The vocal chop with what makes its syllables read: half the vowel snap, a bigger head shift, drive, a softer onset, a little sustain. */
const CHOP: VoiceOpts = { preset: 'vocal-chop', vowelEnv: 1, formantShift: 4, tension: 0.8, drive: 6, onsetLevel: 0.65, decay: 0.3, sustain: 0.45, release: 0.09 };
const CHOP_LOW: VoiceOpts = { preset: 'vocal-chop', vowelEnv: 1, voiceType: 'alto', formantShift: 2, tension: 0.75, decay: 0.3, sustain: 0.4, release: 0.09 };
/** The growl of the second and first steps: an "eh" leaning to "ah", an eighth-note wobble that opens from closed. */
const GROWL: GrowlOpts = {
  preset: 'dubstep-growl', sub: 0, cutoff: 420, res: 0.4, lfoRate: 2, lfoPhase: 0.75, lfoDepth: 2.8, lfoFm: 2, lfoVowel: 1.3, vowel: 1.6, formant: 0.6,
  fmMix: 0.5, fmRatio: 2, fmIndex: 3, drive: 15, fold: 0.25, clip: 7, envAmt: 1.1, envDecay: 0.12, release: 0.05, width: 0.6, pEnv: 3, pEnvTime: 0.05,
};

export default defineTrack({ id: 'champagne-shower', title: 'Champagne Shower', genre: 'Melodic dubstep', bpm: 150, bars: 120, tail: 4.5, album: 2, side: 'A', track: 10 }, (s) => {
  s.key('Eb', 'major');
  const S = s.sections({ intro: 8, build: 8, drop: 16, break: 16, build2: 8, drop2: 16, crowd: 8, build3: 8, drop3: 24, outro: 8 });

  const music = s.bus('music', {});

  // ── drums and hands ──
  const kick = s.kick('punchy-kick', { gain: -4 });
  const snare = s.snare('trap-snare', { gain: -5, reverb: 0.25 });
  const clap = s.clap('big-clap', { gain: -10, reverb: 0.3, pan: 0.06 });
  const roll = s.snare('tight-snare', { name: 'roll', gain: -12, reverb: 0.2 });
  const hat = s.hat('tight-hat', { gain: -10, pan: -0.15 });
  const ohat = s.hat('closed-hat', { name: 'ohat', gain: -14, pan: 0.2 });
  const crash = s.cymbal('crash', { gain: -11, reverb: 0.15 });
  const hands = s.worldKit({ preset: 'crowd', people: 16 }, { name: 'hands', gain: -7, reverb: 0.22, hp: 90 });
  const applause = s.worldKit({ preset: 'crowd', people: 24 }, { name: 'applause', gain: -12, reverb: 0.5, hp: 250, width: 1.3 });
  // ── bass ──
  const sub = s.sub('sub-sine', { gain: -8, duck: 0.9 });
  const growl = s.growl(GROWL, { name: 'growl', gain: -4, duck: 0.7, hp: 60, eqMid: -3, eqMidFreq: 1200 });
  // ── chords ──
  const chords = s.synth('supersaw-chord', { name: 'chords', gain: -7, duck: 0.35, reverb: 0.25, hp: 150, width: 1.2, bus: 'music', fx: [fx.pump({ pattern: 'x...x...x...x...', depth: 0, release: 0.28, curve: 1.6 })] });
  const chopPad = s.voice('chop-pad', { name: 'chopPad', gain: -9, reverb: 0.2, delay: 0.1, duck: 0.3, hp: 250, eqMid: 5, eqMidFreq: 2800, eqMidQ: 0.9, eqHigh: 4, eqHighFreq: 4000, bus: 'music', fx: [fx.pump({ pattern: 'x...x...x...x...', depth: 0.8, release: 0.28, curve: 1.6 })] });
  const pad = s.synth('string-pad', { name: 'pad', gain: -12, duck: 0.5, reverb: 0.4, hp: 130, fx: [fx.chorus()], bus: 'music' });
  // ── the harp: arpeggios, and the spray (the rush up, the drops that fall back) ──
  const harp = s.pluck(HARP, { name: 'harp', gain: -9, reverb: 0.3, delay: 0.12, hp: 90, bus: 'music' });
  const spray = s.pluck(HARP, { name: 'spray', gain: -2, reverb: 0.4, delay: 0.2, hp: 200 });
  // ── the brass: third place, second, first ──
  const trumpet = s.brass('trumpet', { name: 'trumpet', gain: -2, hp: 150, reverb: 0.25, delay: 0.06 });
  const tpts = s.brass('trumpet-section', { name: 'tpts', gain: -3, hp: 200, reverb: 0.2 });
  const horns = s.brass('horn-section', { name: 'horns', gain: -2, hp: 110, reverb: 0.2 });
  // ── the crowd's voice ──
  // the voices carry little above 1.2 kHz: a bell near 2.8 kHz and a high shelf on every voice channel
  const AIR = { eqMid: 5, eqMidFreq: 2800, eqMidQ: 0.9, eqHigh: 4, eqHighFreq: 4000 };
  const whoaL = s.voice('whoa', { name: 'whoaL', gain: -4, pan: -0.4, reverb: 0.2, hp: 120, ...AIR });
  const whoaR = s.voice({ preset: 'whoa', bend: 0.07 }, { name: 'whoaR', gain: -4, pan: 0.4, reverb: 0.2, hp: 120, ...AIR });
  const whoaLow = s.voice({ preset: 'whoa', voiceType: 'bass' }, { name: 'whoaLow', gain: -7, reverb: 0.2, hp: 90, ...AIR });
  const sing = s.voice({ preset: 'whoa', voiceType: 'alto', singers: 6 }, { name: 'sing', gain: -5, reverb: 0.25, hp: 150, ...AIR });
  const PRESENCE = { eqMid: 4.5, eqMidFreq: 2300, eqMidQ: 0.8, eqHigh: 7, eqHighFreq: 3200 };
  const chop = s.voice(CHOP, { name: 'chop', gain: -7, reverb: 0.2, delay: 0.22, duck: 0.15, ...PRESENCE });
  const chopLow = s.voice(CHOP_LOW, { name: 'chopLow', gain: -8, reverb: 0.15, delay: 0.12, duck: 0.15, eqHigh: 4, eqHighFreq: 3200 });
  const whoas = [whoaL, whoaR];
  // ── the cork and the fizz ──
  const riser = s.riser('riser', { gain: -16 });
  const fizz = s.riser({ preset: 'downlifter', startHz: 1800, endHz: 13000, tone: 0, q: 0.7 }, { name: 'fizz', gain: -15, hp: 1200, reverb: 0.3, width: 1.3 });
  const pop = s.zap({ preset: 'zap', wave: 'sine', startHz: 1500, endHz: 450, time: 0.02, decay: 0.07, drive: 6 }, { name: 'pop', gain: -6, reverb: 0.35 });
  const cork = s.perc({ preset: 'snap', tune: 1.3 }, { name: 'cork', gain: -6, reverb: 0.3 });
  const boom = s.impact('impact', { name: 'boom', gain: -7, reverb: 0.3 });

  // ── patterns ──
  const held = 'x---------------';
  const N = (t: string): Pattern => s.notes(t);
  const p1Chords = N(onBars(P1, held, chordOf));
  const p1Stabs = N(onBars(P1, 'x-.x-.x-x-.x-.x-', chordOf));
  const p1Sub = N(onBars(P1, 'x-----....x-----', rootsBy(R1)));
  const p1SubHeld = N(onBars(P1, held, rootsBy(R1)));
  const p1Growl = N(onBars(P1, ['x---..x-..x--x--', 'x--x--x-..x---..'], upBy(R1, 12)));
  const brChords = N(onBars(PBR, held, chordOf));
  const brSub = N(onBars(PBR, held, rootsBy(RBR)));
  const harpArp = (p: Pattern): Pattern => s.arp(p.transpose(12), { order: 'updown', octaves: 1, res: 2 });

  const KICK_DROP = s.hits('X.........x..... | X.....x...x.....');
  const KICK_LIGHT = s.hits('X.........x..... | X...............');
  const BACK = s.hits('........X.......');
  const HATS8 = s.hits('x.x.x.x.x.x.x.x.');
  const HATS_OFF = s.hits('..x...x...x...x.');
  const HATS16 = s.hits('x.xgx.xgx.xgx.xg | x.xgx.xgxgxgxxxx');
  const OPEN_OFF = s.hits('..o...o...o...o.');
  const FILL = s.hits('............x.xX');

  /** Applause: claps of a grandstand at random, thinning from one density to another. */
  const applauseLane = (n: number, from: number, to: number, seed: string): string => {
    const r = s.rng.fork(seed);
    let lane = '';
    for (let k = 0; k < n * 16; k++) {
      const p = from + ((to - from) * k) / (n * 16);
      lane += r.next() < p ? String(Math.min(9, 3 + Math.floor(r.next() * 3 + 3 * p))) : '.';
    }
    return lane;
  };

  // ── the spray: a rush up the pentatonic in 32nds, then drops that fall back, fewer and lower, over three bars ──
  const GLISS = ((): Pattern => {
    const p = s.pattern(1);
    [63, 65, 67, 70, 72, 75, 77, 79, 82, 84, 87, 89, 91, 94, 96, 99].forEach((m, i) => p.note(i * 0.125, m, 0.25, 0.7 + (0.3 * i) / 15));
    return p.done();
  })();
  const droplets = (at: number, prog: readonly string[]): Pattern => {
    const r = s.rng.fork(`drops:${at}`);
    const p = s.pattern(prog.length);
    const n = prog.length * 16;
    for (let k = 0; k < n; k++) {
      const t = k / n;
      if (r.next() > 0.55 * Math.pow(1 - t, 1.4) + 0.05) continue;
      const top = 96 - 22 * t;
      const pcs = PCS[prog[Math.floor(k / 16)]];
      const cands: number[] = [];
      for (let m = Math.round(top - 8); m <= top; m++) if (pcs.includes(m % 12)) cands.push(m);
      p.note(k / 4, cands[Math.floor(r.next() * cands.length)], 0.25, 0.95 - 0.4 * t);
    }
    return p.done();
  };
  /** The cork: a held breath (the composer leaves it silent), then the pop on the last eighth before `at`. */
  const corkAt = (at: number, v = 1): void => {
    pop.hit(at - 0.125, '', v);
    cork.hit(at - 0.125, '', v);
  };
  /** The spray at the first bar of a drop. `prog` is the harmony of the three bars after it. */
  const sprayAt = (at: number, prog: readonly string[], v = 1): void => {
    spray.play(GLISS, at, 1, { vel: v });
    spray.play(droplets(at + 1, prog), at + 1, prog.length, { vel: v });
    fizz.hit(at, '', v, 0, 12);
    boom.hit(at, '', v);
    crash.hit(at, '', 1);
  };

  // ── a build: the crowd stomps and chants, the chords are struck faster, the fanfare's head climbs; a held breath; the cork ──
  type Ch = ChannelHandle;
  const build = (at: number, leads: [Ch, string][], chant: Ch[]): void => {
    const pb = (from: number, to: number, r: string): Pattern => N(onBars(PB.slice(from, to), r, chordOf));
    chords.play(pb(0, 4, 'x-------x-------'), at, 4, { vel: 0.55 });
    chords.play(pb(4, 6, 'x---x---x---x---'), at + 4, 2, { vel: 0.52 });
    chords.play(pb(6, 7, 'x-x-x-x-x-x-x-x-'), at + 6, 1, { vel: 0.5 });
    chords.play(pb(7, 8, 'xxxxxxxx........'), at + 7, 1, { vel: 0.5 });
    chords.auto('mix.hp', [[at, 150], [at + 7.5, 900, 'exp'], [at + 8, 150, 'step']]);
    sub.play(N(onBars(PB, held, rootsBy(RB))), at, 7.5);
    hands.play(s.drums({ stomp: 'x.x.....x.x.....', clap: '....x.......x...' }), at, 4, { vel: 1 });
    hands.play(s.drums({ stomp: 'x.......x.......', clap: 'x...x...x...x...' }), at + 4, 2, { vel: 0.6 });
    hands.play(s.drums({ stomp: 'x...x...x...x...', clap: 'x.x.x.x.x.x.x.x.' }), at + 6, 1, { vel: 0.55 });
    hands.play(s.drums({ stomp: '................', clap: '45678888........' }), at + 7, 1, { vel: 0.6 });
    for (const c of chant) c.play(N(CHANT), at, 4);
    for (const [ch, line] of leads) ch.play(N(line), at, 8, { vel: 0.7 });
    kick.play(s.hits('X.......X.......'), at + 4, 2, { vel: 0.6 });
    kick.play(s.hits('X...X...X...X...'), at + 6, 1, { vel: 0.6 });
    kick.play(s.hits('X.X.X.X.........'), at + 7, 1, { vel: 0.6 });
    hat.play(HATS8, at, 7.5, { vel: 0.55 });
    roll.play(s.hits('3.3.3.3.4.4.4.4. | 5.5.5.5.6.6.6.6. | 6666777777888888 | 99999999........'), at + 4, 4, { vel: 0.5 });
    riser.hit(at, '', 1, 0, 30);
    music.auto('mix.lp', [[at, 2400], [at + 7.5, 20000, 'exp']]);
    corkAt(at + 8);
  };

  // ── the bed of a drop: half-time drums, the hands, the climbing sub ──
  const bed = (at: number, n: number, claps: string, busy: boolean): void => {
    kick.play(KICK_DROP, at, n);
    snare.play(BACK, at, n);
    clap.play(BACK, at, n);
    hands.play(s.drums({ clap: claps }), at, n);
    hat.play(busy ? HATS16 : HATS8, at, n, { vel: 0.75 });
    if (busy) ohat.play(OPEN_OFF, at, n, { vel: 0.5 });
    for (let b = 8; b <= n; b += 8) roll.play(FILL, at + b - 1, 1, { vel: 0.75 });
    sub.play(p1Sub, at, n);
  };

  // ── intro: the anthem is over; applause; the trumpet calls and the crowd answers; the harp finishes the tune ──
  const I = S.intro.bar;
  applause.play(s.drums({ clap: applauseLane(4, 0.9, 0.1, 'intro') }), I, 4);
  pad.play(p1Chords, I, 8, { vel: 0.7 });
  harp.play(harpArp(p1Chords), I, 8, { vel: 0.75 });
  trumpet.play(N(bars(H.slice(0, 4))), I, 4, { vel: 0.85 });
  for (const w of whoas) w.play(N(ANSWER), I, 8, { vel: 0.8 });
  spray.play(N(bars([H[4], H[5], H7, H8])), I + 4, 4, { vel: 0.95 });
  kick.play(KICK_LIGHT, I + 4, 4, { vel: 0.75 });
  snare.play(BACK, I + 4, 4, { vel: 0.55 });
  hands.play(s.drums({ clap: '........x.......' }), I + 4, 4, { vel: 0.8 });
  hat.play(HATS_OFF, I + 4, 4, { vel: 0.5 });
  sub.play(p1SubHeld, I + 4, 4, { from: 16 });
  chords.play(p1Chords, I + 4, 4, { from: 16, vel: 0.5 }); // a soft pulse under the harp's half of the tune

  // ── build 1 ──
  build(S.build.bar, [[trumpet, TEASE]], whoas);

  // ── drop 1, third place: one trumpet, the crowd answers ──
  const D1 = S.drop.bar;
  sprayAt(D1, P1.slice(1, 4));
  bed(D1, 16, '........x.......', false);
  chords.play(p1Chords, D1, 8);
  chords.play(p1Stabs, D1 + 8, 8);
  trumpet.play(N(HOOK), D1, 8);
  trumpet.play(N(HOOK_B), D1 + 8, 8);
  for (const w of whoas) w.play(N(ANSWER), D1, 8, { vel: 0.8 });
  chop.play(N(CHOP_ANS), D1 + 8, 8);
  chopLow.play(N(CHOP_ANS), D1 + 8, 8, { transpose: -12 });
  crash.hit(D1 + 8, '', 0.8);

  // ── break: the fizz settles; the chops sing the leaps over a new progression; then the trumpet calls and the chops answer ──
  const B = S.break.bar;
  fizz.hit(B, '', 0.7, 0, 16);
  pad.play(brChords, B, 16, { vel: 0.8 });
  harp.play(s.arp(brChords.transpose(12), { order: 'updown', octaves: 1, res: 4, mask: 'x.xxx.xxx.xxx.xx' }), B, 16, { vel: 0.7 });
  sub.play(brSub, B, 16);
  chop.play(N(BREAK_CHOPS), B, 8);
  chopLow.play(N(BREAK_CHOPS), B, 8, { transpose: -12, vel: 0.85 });
  hat.play(HATS_OFF, B, 8, { vel: 0.45 });
  hands.play(s.drums({ snap: '....x.......x...' }), B, 8, { vel: 0.7 });
  trumpet.play(N(BREAK_CALL), B + 8, 8);
  chop.play(N(BREAK_ANS), B + 8, 8);
  chopLow.play(N(BREAK_ANS), B + 8, 8, { transpose: -12, vel: 0.85 });
  kick.play(KICK_LIGHT, B + 8, 8, { vel: 0.65 });
  snare.play(BACK, B + 8, 8, { vel: 0.7 });
  hands.play(s.drums({ clap: '........x.......', snap: '....x.......x...' }), B + 8, 8, { vel: 0.8 });
  hat.play(HATS8, B + 8, 8, { vel: 0.5 });

  // ── build 2 and drop 2, second place: the section, the crowd louder, a growl ──
  build(S.build2.bar, [[tpts, TEASE]], whoas);
  const D2 = S.drop2.bar;
  sprayAt(D2, P1.slice(1, 4));
  bed(D2, 16, '....x.......x...', true);
  chords.play(p1Chords, D2, 8);
  chords.play(p1Stabs, D2 + 8, 8);
  tpts.play(N(HOOK), D2, 8);
  tpts.play(N(HOOK_B), D2 + 8, 8);
  for (const w of whoas) w.play(N(ANSWER), D2, 16);
  chop.play(N(CHOP_ANS), D2, 16);
  chopLow.play(N(CHOP_ANS), D2, 16, { transpose: -12 });
  growl.play(p1Growl, D2 + 8, 8);
  crash.hit(D2 + 8, '', 0.9);

  // ── the crowd under the podium: stomps and claps, the trumpet calls, the crowd answers and then sings the tune itself ──
  const C = S.crowd.bar;
  pad.play(p1Chords, C, 8, { vel: 0.8 });
  harp.play(harpArp(p1Chords), C, 8, { vel: 0.7 });
  sub.play(p1SubHeld, C, 8);
  hands.play(s.drums({ stomp: 'x.x.....x.x.....', clap: '....x.......x...' }), C, 4);
  hands.play(s.drums({ stomp: 'x.x.....x.x.....', clap: '....x.x.....x.x.' }), C + 4, 4);
  hat.play(HATS_OFF, C, 8, { vel: 0.45 });
  trumpet.play(N(bars([H[0], REST, H[2], REST, REST, REST, REST, H8])), C, 8);
  for (const w of whoas) w.play(N(ANSWER), C, 8);
  whoaLow.play(N(ANSWER), C, 8, { transpose: -12 });
  sing.play(N(bars([REST, REST, REST, REST, H[4], H[5], H7, H8])), C, 8, { transpose: -12 });

  // ── build 3 and drop 3, first place: all the brass, the crowd singing, everything ──
  build(S.build3.bar, [[horns, TEASE], [tpts, TEASE_H]], [...whoas, sing]);
  const D3 = S.drop3.bar;
  sprayAt(D3, P1.slice(1, 4));
  // three statements; the second stops a quarter of a bar early for the second cork, and the third sprays again
  const blocks: [number, number, string, string][] = [
    [D3, 8, HOOK, HARM],
    [D3 + 8, 7.75, HOOK_B, HARM_B],
    [D3 + 16, 8, HOOK_F, HARM_F],
  ];
  for (const [at, n, hook, harm] of blocks) {
    bed(at, n, 'x...x...x...x...', true);
    chords.play(at === D3 + 8 ? p1Stabs : p1Chords, at, n);
    chopPad.play(p1Chords, at, n, { transpose: 12, vel: 0.8 });
    horns.play(N(hook), at, n);
    tpts.play(N(harm), at, n);
    for (const w of whoas) w.play(N(ANSWER), at, n);
    whoaLow.play(N(ANSWER), at, n, { transpose: -12 });
    chop.play(N(CHOP_ANS), at, n);
    chopLow.play(N(CHOP_ANS), at, n, { transpose: -12 });
    growl.play(p1Growl, at, n);
    if (at > D3) sing.play(N(hook), at, n, { transpose: -12 });
  }
  trumpet.play(N(HOOK_F), D3 + 16, 8);
  corkAt(D3 + 16);
  sprayAt(D3 + 16, P1.slice(1, 4), 0.85);
  crash.hit(D3 + 8, '', 0.9);

  // ── outro: the calls and answers once more, vi V, the last cork, the last chord, the applause ──
  const O = S.outro.bar;
  chords.play(N(onBars(PO.slice(0, 5), held, chordOf)), O, 5);
  chords.play(N(onBars(PO.slice(5, 6), 'x-------x---....', chordOf)), O + 5, 1);
  sub.play(N(onBars(PO.slice(0, 6), held, rootsBy(RO))), O, 5.75);
  harp.play(harpArp(N(onBars(PO.slice(0, 6), held, chordOf))), O, 5.75, { vel: 0.7 });
  horns.play(N(bars([...H.slice(0, 4), 'Eb5:3 G5:1 C6!:12', 'Bb5:3 Ab5:1 F5:4 D5:4 . . . .'])), O, 6);
  tpts.play(N(bars([...HA.slice(0, 4), 'C5:3 Eb5:1 G5:12', 'F5:3 F5:1 Eb5:4 Bb4:4 . . . .'])), O, 6);
  for (const w of whoas) w.play(N(ANSWER), O, 4);
  whoaLow.play(N(ANSWER), O, 4, { transpose: -12 });
  kick.play(KICK_DROP, O, 4, { vel: 0.85 });
  snare.play(BACK, O, 4);
  clap.play(BACK, O, 4);
  hands.play(s.drums({ clap: 'x...x...x...x...' }), O, 5.75);
  hat.play(HATS8, O, 5.75, { vel: 0.6 });
  roll.play(s.hits('3.3.3.3.4.4.4.4. | 5.5.6.6.7.7.8.8.'), O + 4, 1.75, { vel: 0.6 });
  // the last chord
  const E = O + 6;
  corkAt(E);
  const fin = s.notes('[G3,Bb3,Eb4,G4,Bb4]:24');
  chords.play(fin, E, 2, { vel: 0.7 });
  sub.play(s.notes('Eb1:24'), E, 2);
  horns.play(s.notes('Eb5!:24'), E, 2, { vel: 0.75 });
  tpts.play(s.notes('[G5,Bb5]!:24'), E, 2, { vel: 0.75 });
  trumpet.play(s.notes('Eb6!:14 . .'), E, 2, { vel: 0.8 });
  for (const w of whoas) w.play(s.notes('Bb3:3 Eb4~:21'), E, 2, { vel: 0.8 });
  kick.hit(E, '', 0.8);
  spray.play(GLISS, E, 1);
  fizz.hit(E, '', 1, 0, 8);
  boom.hit(E, '', 0.7);
  crash.hit(E, '', 1);
  applause.play(s.drums({ clap: applauseLane(2, 0.9, 0.05, 'outro') }), E, 2);

  // ── the mix over time ──
  // the pump: soft in the intro, off in the builds, deeper at every step of the podium
  chords.auto('fx.pump.depth', [
    [0, 0.3], [S.build.bar, 0, 'step'], [S.drop.bar, 0.6, 'step'], [S.break.bar, 0, 'step'], [S.drop2.bar, 0.75, 'step'], [S.crowd.bar, 0, 'step'],
    [S.drop3.bar, 0.85, 'step'], [S.outro.bar, 0.6, 'step'], [E, 0, 'step'],
  ]);
  // the sub sits lower outside the drops
  sub.auto('mix.gain', [
    [0, -11], [S.build.bar, -12, 'step'], [S.drop.bar, -8, 'step'], [S.break.bar, -13, 'step'], [S.drop2.bar, -8, 'step'], [S.crowd.bar, -12, 'step'], [S.build3.bar, -13, 'step'],
    [S.drop3.bar, -8, 'step'],
  ]);
  music.auto('mix.lp', [[0, 4000], [S.intro.end, 14000, 'exp']]);

  s.setReverb({ time: 2.6, preDelay: 0.03, return: -9, lowCut: 220, highCut: 8500 });
  s.setDelay({ time: '1/8.', feedback: 0.3, return: -12 });
  s.setSidechain({ release: 0.24, curve: 1.4 });
  s.setMaster({ trim: 2.6 }); // found with the probe's AUTOTRIM=1
});
