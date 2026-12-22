// Empty Grandstands: melodic dubstep for the album "Xeno-Racer Vol. 2", side B. A piano song. After the race: evening, the grandstands
// empty, a paper cup rolling in the wind, the tyre marks still on the track, somebody sitting on the pit wall. The race comes back as a
// memory. 132 BPM in half time (a quarter note is a walking pace); D minor now, F major then.
//
// THE IDEA: one tune in two lights, and the piano keeps it from the first bar to the last. The present is a felt piano, close, in D minor;
// the memory is a concert grand in octaves, in F major, over the sub, the saws and a growl. The tune of the present is the tune of the
// memory two steps of the scale lower (its shadow: the same degrees of the relative minor), so what is remembered is brighter than the
// evening it is remembered in, note for note. In the last drop the grand plays the two together: the shadow is the voice inside its octaves.
//
// The hook is a lap: four eighths after the snare that go round one note and over it (3 2 3 5), and a long note on the next downbeat. Twice
// it comes round (the second time over the top, to the sixth), then it falls, climbs in quarters to the peak that was saved (bar 6) and
// comes down by step onto the leading tone. One bar of it is a long note (beats 1 and 2, where the left hand moves) and a lap (beats 3
// and 4, where the left hand waits):
//   memory   F      C/E    Dm     Bb    | F/A        Bb      Gm7        C
//            A5 lap G5 lap D6 fall D5 .. | A5 C6 D6 E6 F6 fall Bb5 A5 G F E5 lap      lap = A5 G5 A5 C6, fall = C6 A5 G5 F5 (E6 D6 C6 A5)
//   present  Dm     C      Bb     Gm    | Dm/F       Gm      Gm/Bb      A
//            F5 lap E5 lap Bb5 fall Bb4  | F5 A5 Bb5 C6 D6 fall G5 F5 E D C#5 lap     lap = F5 E5 F5 A5, fall = A5 F5 E5 D5 (C6 Bb5 A5 F5)
// The memory's motion has no semitone in it (A G C, C A G F, E D C A): the grand's pedal can hold a whole lap. The present's is made of
// semitones (F E, A Bb, D C#), and its accompaniment is hollow: open fifths in the left hand and in the choir, no thirds but the tune's.
// The present has a second, smaller theme for the pit wall: a sigh of three falling notes on the downbeat (D5 C5 A4) over a pedal D.
//
// How a memory comes and goes. It arrives from far away: the grand behind a closed filter and a long reverb, the tune over Bb F/A Gm7 C so
// that the tonic is saved for the drop, a crowd made of reverb (the hands of the `crowd` kit and a band of noise), and then the lap alone,
// near and dry, as the pickup into the drop. It leaves without a bang: the last C of a drop does not go home to F. It falls to D minor (V
// to vi), and the lap that the grand began lands on the felt piano, on A: the third of F and the fifth of D minor, the note the two keys
// share. Each memory is sharper than the last: the first behind a half-closed filter over a reese (its choir and its running pizzicato
// come with its second eight); the second open, with a growl that dives into its notes like a car going by, and in its second eight the
// laps come round twice as fast (sixteenths over the eighths); the third fully open, the fast laps from its first bar, the shadow inside
// the octaves, and in its second eight the top of the keyboard over the long notes.
//
// Who plays when: in a memory everything that moves under the tune (the grand's left hand, the pizzicato, the growl's wobble) moves on
// beats 1 and 2, under the long note; beats 3 and 4 belong to the lap. In the present the pizzicato walks in quarters (footsteps: two
// notes, two feet), a low kick is a heartbeat on the downbeat, the choir is wind, and a wood block is the paper cup.
//
// Form (bars): 0 intro (8: the felt piano alone, the hook in D minor; the cup, the wind, footsteps), 8 pit wall (8: the sigh theme, a
// heartbeat, pizzicato footsteps, the choir as wind), 16 far (8: the build: the whole tune from far away), 24 memory 1 (16), 40 evening
// (8: the sigh theme; the pizzicato remembers the major lap), 48 nearer (4: the tune's second half, coming), 52 memory 2 (16), 68 two
// pianos (8: the bridge: the felt and the far grand answer each other, a lap each, minor and major), 76 nearest (4), 80 memory 3 (16),
// 96 outro (8: the present; the lap once more at half speed, and an open fifth on D left to ring: an empty chord, and over it one far A).
//
// Clashes that are meant: none (CLASH=1, 2 and 3 are clean). Where the shadow would rub on a major chord it is bent (see INNER), and the
// hollow chords of the present leave out the notes its semitones would rub on (see WIND).
// Probe:  ALBUM=1 ONLY=empty-grandstands AUTOTRIM=1 SPEC=1 CLASH=1 npx vitest run tests/probes/album-render.test.ts
import { defineTrack, type Pattern, type SynthOpts } from '../song';

// ── patches ──────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** The memory's wall: five saws spread wide and a quiet octave over them (under 0.3: the harmony check does not count it), a slow swell. */
const WALL: SynthOpts = {
  layers: [{ wave: 'saw', unison: 5, detune: 1 }, { wave: 'saw', octave: 1, level: 0.2 }],
  filter: 'lp', cutoff: 3000, res: 0.08, envAmt: 0.8, fAttack: 0.08, fDecay: 1.1, fSustain: 0.5, fRelease: 0.9, keytrack: 0.5,
  attack: 0.04, decay: 1, sustain: 0.85, release: 0.5, unisonDetune: 20, spread: 1, voices: 8, drive: 2,
};
/** The roar of a crowd that is not there: a band of noise round 1 kHz that swells slowly. */
const ROAR: SynthOpts = { preset: 'noise-pad', cutoff: 1100, res: 0.25, keytrack: 0, attack: 1.8, decay: 2, sustain: 0.85, release: 2.5 };
const KICK = { preset: 'punchy-kick', decay: 0.36, tail: 0.1 };
const SNARE = { preset: 'trap-snare', tune: 190, noiseDecay: 0.26, tail: 0.3 };
/** Memory 1's bass: a dark, slow reese without a sub of its own. */
const REESE = { preset: 'reese', sub: 0, detune: 16, drift: 0.6, driftRate: 0.14, cutoff: 520, res: 0.2, envAmt: 0.8, envDecay: 0.8, drive: 8, width: 0.8, release: 0.3, tone: 3200 };
/** Memories 2 and 3: an engine: a growl that dives into every note from a fifth up, wide above its lows. */
const ENGINE = { preset: 'dubstep-growl', sub: 0, cutoff: 420, lfoDepth: 2.4, drive: 13, fold: 0.2, width: 0.6, pEnv: 7, pEnvTime: 0.12, lfoPhase: 0.75 };

// ── the tune ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

const SCALE = ['C', 'D', 'E', 'F', 'G', 'A', 'Bb']; // F major and D minor: one scale
/** Moves every note of a text by `steps` steps of the scale: -2 is the shadow, the same tune a third lower, in the relative minor. */
function shift(text: string, steps = -2): string {
  return text.replace(/([A-G][b#]?)(\d)/g, (_m, name: string, o: string) => {
    const i = SCALE.indexOf(name);
    if (i < 0) throw new Error(`shift: ${name} is not in the scale`);
    const t = Number(o) * 7 + i + steps;
    return SCALE[((t % 7) + 7) % 7] + Math.floor(t / 7);
  });
}
const join = (bars: readonly string[]): string => bars.join(' | ');
const REST8 = '. . . . . . . .';
const LAP = 'A5:2 G5:2 A5:2 C6:2';

// the memory's tune, the upper line of the grand's octaves: one string per bar, the long note and then the lap
const M = [
  `A5:6 . . ${LAP}`, // F: the lap closes on the third
  `G5:6 . . ${LAP}`, // C/E: round again
  'D6:6 . . C6:2 A5:2 G5:2 F5:2', // Dm: over the top, and the fall
  'D5:8 . . . . F5:2 G5:2', // Bb: the bottom, a breath
  'A5:4 C6:4 D6:4 E6:4', // F/A: the climb, in quarters
  'F6:8 E6:2 D6:2 C6:2 A5:2', // Bb: the peak
  'Bb5:6 . . A5:4 G5:2 F5:2', // Gm7: down by step
  `E5:8 ${LAP}`, // C: the leading tone, and the lap that starts the tune again
];
// the laps twice as fast: sixteenths in the upper line, over the eighths that the lower octave keeps
const LAP16 = 'A5 G5 A5 C6 A5 G5 A5 C6';
const MF = [`A5:6 . . ${LAP16}`, `G5:6 . . ${LAP16}`, 'D6:6 . . C6 A5 G5 F5 C6 A5 G5 F5', M[3], M[4], 'F6:8 E6 D6 C6 A5 E6 D6 C6 A5', M[6], `E5:8 ${LAP16}`];
// memory 3: the voice inside the octaves is the present's own tune, a third under the upper line, bent where a major chord needs it (a
// fourth under in the laps over C, under the D6 of bar 3 and in the climb, a repeated C6 in the peak's fall)
const INNER = [
  'F5:6 . . F5:2 E5:2 F5:2 A5:2',
  'E5:6 . . E5:2 D5:2 E5:2 G5:2',
  'A5:6 . . A5:2 F5:2 E5:2 D5:2',
  'Bb4:8 . . . . D5:2 E5:2',
  'F5:4 A5:4 A5:4 C6:4',
  'D6:8 C6:2 C6:2 A5:2 F5:2',
  'G5:6 . . F5:4 E5:2 D5:2',
  'C5:8 E5:2 D5:2 E5:2 G5:2',
];
// the present's tune: the shadow, with the leading tone of D minor at its cadence
const P = M.map((bar) => shift(bar));
P[7] = P[7].replace('C5:8', 'C#5:8');
const P_LAP = shift(LAP); // F5 E5 F5 A5

// the pit wall's theme: a sigh of three notes on the downbeat, over a pedal D; its second half turns upwards and ends on the hook's cadence
const SIGH = [
  'D5:4 C5:2 A4:6 . . . .', // Dm
  'D5:4 C5:2 Bb4:6 . . . .', // Bb/D
  'Bb4:4 A4:2 G4:6 . . . .', // Gm/D
  'A4:8 . . . . F4:2 G4:2', // Dm
  'A4:4 Bb4:2 D5:6 . . . .', // Bb
  'Bb4:4 D5:2 G5:6 . . . .', // Gm
  'F5:4 E5:2 D5:6 . . . .', // Gm/Bb
  `C#5:8 ${P_LAP}`, // A
];

// ── harmony ──────────────────────────────────────────────────────────────────────────────────────────────────────────────

const C_MEM = ['F', 'C/E', 'Dm', 'Bb', 'F/A', 'Bb2', 'Gm7', 'C']; // the memory: I V6 vi IV I6 IV ii7 V
const C_FAR = ['Bb', 'F/A', 'Gm7', 'C', 'Bb', 'F/A', 'Gm7', 'C']; // the builds: IV I6 ii7 V, the tonic saved for the drop
const C_NOW = ['Dm', 'C5', 'Bb5', 'Gm', 'Dm/F', 'Gm', 'Gm/Bb', 'A']; // the present under the hook: i VII VI iv i6 iv iv6 V
const C_WALL = ['Dm', 'Bb/D', 'Gm/D', 'Dm', 'Bb5', 'Gm', 'Gm/Bb', 'A']; // the pit wall: a pedal D, then the same cadence
const C_TWO = ['Dm', 'Bb', 'F/C', 'C', 'Dm', 'Bb', 'F/A', 'Bb']; // the bridge: the two keys by turns

/** The saws and the choir of the memory: close triads between E3 and G4, under the tune. */
const WALLV: Record<string, string[]> = {
  F: ['F3', 'A3', 'C4', 'F4'], 'C/E': ['E3', 'G3', 'C4', 'E4'], Dm: ['F3', 'A3', 'D4', 'F4'], Bb: ['F3', 'Bb3', 'D4', 'F4'],
  'F/A': ['F3', 'A3', 'C4', 'F4'], Bb2: ['F3', 'Bb3', 'D4', 'F4'], Gm7: ['G3', 'Bb3', 'D4', 'F4'], C: ['E3', 'G3', 'C4', 'E4'], 'F/C': ['F3', 'A3', 'C4', 'F4'],
};
const AAH: Record<string, string[]> = {
  F: ['A3', 'C4', 'F4'], 'C/E': ['G3', 'C4', 'E4'], Dm: ['A3', 'D4', 'F4'], Bb: ['Bb3', 'D4', 'F4'],
  'F/A': ['A3', 'C4', 'F4'], Bb2: ['Bb3', 'D4', 'F4'], Gm7: ['Bb3', 'D4', 'G4'], C: ['G3', 'C4', 'E4'], 'F/C': ['C4', 'F4', 'A4'],
};
/** The wind: the choir's open fifths and fourths under the present (no third but the tune's; the A chord keeps its C# and leaves out
 *  the E that the lap's F would rub on, Dm/F leaves out the A under the climb's Bb). */
const WIND: Record<string, string[]> = {
  Dm: ['D3', 'A3', 'D4'], C5: ['C3', 'G3', 'C4'], Bb5: ['Bb2', 'F3', 'Bb3'], Gm: ['G3', 'D4', 'G4'], 'Dm/F': ['F3', 'D4', 'F4'],
  'Gm/Bb': ['Bb3', 'D4', 'G4'], A: ['A3', 'C#4', 'A4'], 'Bb/D': ['D3', 'Bb3', 'D4'], 'Gm/D': ['D3', 'G3', 'D4'],
  Bb: ['F3', 'Bb3', 'F4'], 'F/C': ['C3', 'F3', 'C4'], C: ['C3', 'G3', 'C4'], 'F/A': ['A3', 'C4', 'F4'],
};
/** The roots: the sub, the reese and the growl (G1 to F2; the memory's bass walks down F E D and comes back up). */
const ROOT: Record<string, string> = { F: 'F2', 'C/E': 'E2', Dm: 'D2', Bb: 'Bb1', 'F/A': 'A1', Bb2: 'Bb1', Gm7: 'G1', C: 'C2', 'F/C': 'C2' };
/** The grand's left hand in the memory: four eighths up the chord on beats 1 and 2, thin below C3. */
const GRAND_LH: Record<string, string[]> = {
  F: ['F2', 'C3', 'F3', 'A3'], 'C/E': ['E2', 'C3', 'E3', 'G3'], Dm: ['D2', 'A2', 'D3', 'F3'], Bb: ['Bb1', 'F2', 'Bb2', 'D3'],
  'F/A': ['A1', 'A2', 'F3', 'C4'], Bb2: ['Bb1', 'Bb2', 'F3', 'D4'], Gm7: ['G2', 'D3', 'F3', 'Bb3'], C: ['C2', 'G2', 'C3', 'E3'],
};
/** The felt piano's left hand under the hook: the bass on 1, its fifth on 2, the octave after it; hollow. */
const FELT_LH: Record<string, string[]> = {
  Dm: ['D2', 'A2', 'D3'], C5: ['C2', 'G2', 'C3'], Bb5: ['Bb2', 'F3', 'Bb3'], Gm: ['G2', 'D3', 'G3'], 'Dm/F': ['F2', 'D3', 'A3'],
  'Gm/Bb': ['Bb2', 'G3', 'D4'], A: ['A2', 'E3', 'A3'], Bb: ['Bb2', 'F3', 'Bb3'], 'F/C': ['C2', 'A2', 'F3'], C: ['C2', 'G2', 'C3'], 'F/A': ['A2', 'F3', 'C4'],
};
/** The felt piano's left hand under the sigh: the bass on 1 and a rocking figure of eighths on beats 3 and 4, where the hook's laps live. */
const ROCK: Record<string, string[]> = {
  Dm: ['D2', 'A2', 'D3', 'F3', 'D3'], 'Bb/D': ['D2', 'Bb2', 'D3', 'F3', 'D3'], 'Gm/D': ['D2', 'G2', 'D3', 'G3', 'D3'],
  Bb5: ['Bb2', 'F3', 'Bb3', 'D4', 'Bb3'], Gm: ['G2', 'D3', 'G3', 'Bb3', 'G3'], 'Gm/Bb': ['Bb2', 'G3', 'Bb3', 'D4', 'Bb3'], A: ['A2', 'A3'],
};
/** Footsteps: the pizzicato's two feet, low and high, a quarter note each. */
const STEP: Record<string, [string, string]> = {
  Dm: ['D3', 'A3'], C5: ['C3', 'G3'], Bb5: ['Bb2', 'F3'], Gm: ['G2', 'D3'], 'Dm/F': ['F2', 'D3'], 'Gm/Bb': ['Bb2', 'G3'], A: ['A2', 'A3'],
  'Bb/D': ['D3', 'Bb3'], 'Gm/D': ['D3', 'G3'], Gm7: ['G2', 'D3'], Bb: ['Bb2', 'F3'], 'F/C': ['C3', 'F3'], C: ['C3', 'G3'], 'F/A': ['A2', 'F3'],
};
/** In the memory the footsteps run: four eighths of the chord on beats 1 and 2, with the grand's left hand. */
const RUN: Record<string, string[]> = {
  F: ['F4', 'A4', 'C5', 'A4'], 'C/E': ['E4', 'G4', 'C5', 'G4'], Dm: ['D4', 'F4', 'A4', 'F4'], Bb: ['D4', 'F4', 'Bb4', 'F4'],
  'F/A': ['F4', 'A4', 'C5', 'A4'], Bb2: ['D4', 'F4', 'Bb4', 'F4'], Gm7: ['D4', 'G4', 'Bb4', 'G4'], C: ['E4', 'G4', 'C5', 'G4'],
};

// ── drums (16 steps a bar) ───────────────────────────────────────────────────────────────────────────────────────────────
const BACK = '........X.......';
const KICK_1 = 'X.........x..... | X...............'; // memory 1: soft-edged, few
const KICK_2 = 'X.........x..... | X.....x...x.....';
const KICK_3 = 'X.....x...x..... | X.....x...x..x..';
const HEART = 'X..5............'; // the present: a heartbeat on the downbeat
const HAT8 = 'x.x.x.x.x.x.x.x.';
const HAT16 = 'x.xgx.xgx.xgx.xg';
const HAT16F = 'xgxgxgxgxgxgxgxg';

export default defineTrack({ id: 'empty-grandstands', title: 'Empty Grandstands', genre: 'Melodic dubstep', bpm: 132, bars: 104, tail: 5, album: 2, side: 'B', track: 3 }, (s) => {
  s.key('D', 'minor');
  const S = s.sections({ intro: 8, pitWall: 8, far: 8, memory1: 16, evening: 8, nearer: 4, memory2: 16, twoPianos: 8, nearest: 4, memory3: 16, outro: 8 });
  const rng = s.rng.fork('grandstands');

  const music = s.bus('music', {}); // everything the memory is made of: one filter that opens when it comes and closes when it goes

  // ── the two pianos ──
  const felt = s.piano({ preset: 'felt', brightness: 0.45 }, { name: 'felt', gain: 1.5, reverb: 0.26, delay: 0.06, hp: 45, eqMid: 3, eqMidFreq: 2400, eqMidQ: 0.8 });
  felt.groove({ humanize: { time: 5, vel: 0.05 } });
  const grand = s.piano({ preset: 'grand', hardness: 0.62, brightness: 0.7 }, {
    name: 'grand', gain: 1, reverb: 0.26, delay: 0.08, hp: 40, eqMid: 1.5, eqMidFreq: 2800, eqMidQ: 0.8, bus: 'music',
    comp: { threshold: -20, ratio: 3, attack: 0.012, release: 0.16, makeup: 1.5 },
  });
  grand.groove({ humanize: { time: 3, vel: 0.04 } });
  // ── plucked strings, voices ──
  const pizz = s.pluck({ preset: 'pizzicato', brightness: 0.5, hardness: 0.75 }, { name: 'pizz', gain: 3, reverb: 0.3, delay: 0.3, hp: 80 });
  const wind = s.voice({ preset: 'choir-ooh', singers: 3, breath: 0.55, attack: 1.2, release: 1.6 }, { name: 'wind', gain: -5, reverb: 0.5, hp: 120, eqMid: 3, eqMidFreq: 2600, eqMidQ: 0.8 });
  const choir = s.voice({ preset: 'choir-aah', singers: 3, attack: 0.35, release: 0.8 }, { name: 'choir', gain: -8, reverb: 0.4, duck: 0.3, hp: 140, eqMid: 4, eqMidFreq: 2800, eqMidQ: 0.8, eqHigh: 3, bus: 'music' });
  // ── drums ──
  const kick = s.kick(KICK, { gain: -3, eqMid: -3, eqMidFreq: 280, eqMidQ: 1.2 });
  const heart = s.kick({ preset: '808-kick', decay: 0.3 }, { name: 'heart', gain: -11, lp: 500, key: false });
  const snare = s.snare(SNARE, { gain: -5.5, reverb: 0.45 });
  const clap = s.clap('big-clap', { gain: -11, reverb: 0.4, pan: 0.06 });
  const rim = s.perc('rim', { name: 'rim', gain: -15, reverb: 0.5, pan: -0.15 });
  const hat = s.hat('closed-hat', { gain: -7, pan: 0.16 });
  const crash = s.cymbal('crash-dark', { name: 'crash', gain: -12, reverb: 0.3 });
  const swell = s.cymbal('reverse-crash', { name: 'swell', gain: -14 });
  const cup = s.perc({ preset: 'block', tune: 1.5, decay: 0.5, tone: 1.3 }, { name: 'cup', gain: -17, hp: 500, reverb: 0.4 }); // a paper cup on concrete
  // ── bass ──
  const sub = s.sub('sub-sine', { gain: -6.5, duck: 0.9 });
  const reese = s.reese(REESE, { name: 'reese', gain: -6, duck: 0.75, hp: 70, bus: 'music' });
  const engine = s.growl(ENGINE, { name: 'engine', gain: -3.5, duck: 0.7, hp: 60, eqMid: -3, eqMidFreq: 2600, eqMidQ: 0.8 }); // a dip where the piano speaks
  // ── the memory's harmony and its crowd ──
  const saws = s.synth(WALL, { name: 'saws', gain: -6, duck: 0.6, reverb: 0.3, hp: 150, width: 1.3, bus: 'music' });
  const roar = s.synth(ROAR, { name: 'roar', gain: -10, reverb: 0.8, hp: 300, bus: 'music' });
  const crowd = s.worldKit({ preset: 'crowd', people: 12 }, { name: 'crowd', gain: -3, hp: 300, lp: 6000, reverb: 1.4, bus: 'music' }); // the grandstand's own hands, far off
  // ── transitions ──
  const riser = s.riser('riser', { gain: -18 });
  const wash = s.riser('noise-wash', { name: 'wash', gain: -19 });
  const down = s.riser('downlifter', { name: 'down', gain: -16, reverb: 0.4 });
  const boom = s.impact('impact', { name: 'boom', gain: -8, reverb: 0.35 });
  const roll = s.snare({ preset: 'trap-snare', tune: 210 }, { name: 'roll', gain: -14, reverb: 0.25 });

  // ── how the pianos are played ──
  const pedals = { felt: [] as [number, number][], grand: [] as [number, number][] };
  /** The pedal, a bar at a time: down just after each change of harmony and up just before the next. `half` changes it at the half bar
   *  too (the memory's laps ring, a new pedal for each); `first` holds it only through beats 1 and 2 (the present's laps are fingers). */
  const pedal = (which: 'felt' | 'grand', at: number, bars: number, how: 'bar' | 'half' | 'first' | 'sigh'): void => {
    for (let b = at; b < at + bars; b++) {
      if (how === 'bar') pedals[which].push([b + 0.01, b + 0.97]);
      else if (how === 'first') pedals[which].push([b + 0.01, b + 0.47]);
      else if (how === 'half') pedals[which].push([b + 0.01, b + 0.47], [b + 0.505, b + 0.97]);
      else pedals[which].push([b + 0.01, b + 0.36], [b + 0.385, b + 0.97]); // the sigh's last note gets a pedal of its own
    }
  };
  /** A pianist's phrasing: the long notes sung out, a lap that grows towards its landing, the peak bar a little more. */
  const phrased = (p: Pattern): Pattern =>
    p.vel((e) => {
      const inBar = e.t % 4;
      const lap = e.d < 0.75 ? 0.8 + 0.045 * Math.max(0, inBar - 2) * 2 : e.d >= 1.4 ? 1.06 : 0.96;
      return e.v * lap;
    });
  const tune = (bars: readonly string[], vel = 0.8): Pattern => phrased(s.notes(join(bars), { vel, gate: 0.98 }));
  /** The left hand of the present: the bass held for the bar, two more notes on beat 2 that the pedal keeps until the lap. */
  const feltLeft = (names: readonly string[], vel = 0.55): Pattern => {
    const b = s.pattern(names.length);
    names.forEach((c, i) => {
      const [root, fifth, top] = FELT_LH[c];
      b.note(i * 4, root, 3.9, vel).note(i * 4 + 1, fifth, 0.95, vel * 0.82).note(i * 4 + 1.5, top, 0.45, vel * 0.78);
    });
    return b.done();
  };
  /** The left hand under the sigh: the bass, and eighths that rock on beats 3 and 4. */
  const rock = (names: readonly string[], vel = 0.5): Pattern => {
    const b = s.pattern(names.length);
    names.forEach((c, i) => {
      const [root, ...fig] = ROCK[c];
      b.note(i * 4, root, 3.9, vel);
      if (fig.length === 1) b.note(i * 4 + 1, fig[0], 0.95, vel * 0.8);
      else fig.forEach((n, j) => b.note(i * 4 + 2 + j * 0.5, n, 0.48, vel * (j % 2 === 0 ? 0.8 : 0.7)));
    });
    return b.done();
  };
  /** The grand's left hand in the memory: the root held for the bar and three eighths climbing the chord over it, on beats 1 and 2. */
  const grandLeft = (names: readonly string[], vel = 0.72): Pattern => {
    const b = s.pattern(names.length);
    names.forEach((c, i) => GRAND_LH[c].forEach((n, j) => b.note(i * 4 + j * 0.5, n, j === 0 ? 3.9 : 2 - j * 0.5 - 0.05, vel * (j === 0 ? 1 : 0.8))));
    return b.done();
  };
  /** Footsteps: quarter notes, the low foot and the high foot by turns; `skip` puts a quick extra step before the last one of every
   *  fourth bar (somebody hops a puddle). */
  const steps = (names: readonly string[], vel = 0.7, skip = true): Pattern => {
    const b = s.pattern(names.length);
    names.forEach((c, i) => {
      const [lo, hi] = STEP[c];
      for (let q = 0; q < 4; q++) b.note(i * 4 + q, q % 2 === 0 ? lo : hi, 0.4, vel * (q % 2 === 0 ? 1 : 0.85));
      if (skip && i % 4 === 3) b.note(i * 4 + 2.5, lo, 0.3, vel * 0.6);
    });
    return b.done();
  };
  /** The pizzicato in the memory: running eighths on beats 1 and 2. */
  const run = (names: readonly string[], vel = 0.7): Pattern => {
    const b = s.pattern(names.length);
    names.forEach((c, i) => RUN[c].forEach((n, j) => b.note(i * 4 + j * 0.5, n, 0.4, vel * (j === 0 ? 1 : 0.82))));
    return b.done();
  };
  /** A chord a bar, held (one long pattern: nothing is struck twice). */
  const held = (names: readonly string[], table: Record<string, readonly string[] | string>, len = 15): string =>
    names.map((c) => { const v = table[c]; return `${typeof v === 'string' ? v : `[${v.join(',')}]`}:${len}${len < 16 ? ' .'.repeat(16 - len) : ''}`; }).join(' | ');
  /** A chord a bar struck on a 16-step rhythm ('x' strikes, '-' holds, '.' rests). */
  const struck = (names: readonly string[], table: Record<string, readonly string[] | string>, rhythm: string): string =>
    names.map((c) => {
      const v = table[c];
      const head = typeof v === 'string' ? v : `[${v.join(',')}]`;
      const out: string[] = [];
      for (let i = 0; i < rhythm.length; ) {
        if (rhythm[i] === 'x') { let n = 1; while (rhythm[i + n] === '-') n++; out.push(`${head}:${n}`); i += n; } else { out.push('.'); i++; }
      }
      return out.join(' ');
    }).join(' | ');
  /** The paper cup: a few hollow ticks that slow down and stop, drifting across the stand. */
  const rollCup = (bar: number, n: number, toRight: boolean): void => {
    let t = bar;
    let gap = 0.035;
    for (let i = 0; i < n; i++) {
      cup.hit(t, '', 0.35 + 0.45 * rng.next() * (1 - i / (n + 2)));
      gap *= 1.22 + 0.2 * rng.next();
      t += gap;
    }
    cup.auto('mix.pan', toRight ? [[bar, -0.5], [t, 0.45]] : [[bar, 0.5], [t, -0.45]]);
  };
  /** The crowd: hands clapping off the grid, `density` of the sixteenths (it may grow over the bars), from `from` to `to`; the strip sends them deep into the hall. */
  const applause = (bar: number, bars: number, from: number, to: number, vel = 0.6): void => {
    const b = s.pattern(bars);
    for (let i = 0; i < bars * 16; i++) {
      const p = from + ((to - from) * i) / (bars * 16);
      if (rng.next() < p) b.hit(Math.min(bars * 4 - 0.02, i * 0.25 + 0.2 * rng.next()), 'clap', vel * (0.6 + 0.4 * rng.next()));
    }
    crowd.play(b.done(), bar, bars);
  };

  // ── a memory arrives: the tune from far away over IV I6 ii7 V, and the lap alone as the pickup ──
  const arrive = (at: number, bars: 4 | 8, o: { level: 1 | 2 | 3 }): void => {
    const end = at + bars;
    const names = C_FAR.slice(8 - bars);
    const far = bars === 8 ? [`${REST8} ${LAP}`, M[0], M[2], 'D5:8 . . . . E5:2 G5:2', M[4], M[5], M[6]] : [M[4], M[5], M[6]];
    grand.play(tune(far, 0.7), at, bars - 1);
    grand.play(tune(['E5:6 . . . . . . . . . .'], 0.7), end - 1, 1);
    if (bars === 8) grand.play(tune(far.slice(4), 0.62), at + 4, 3, { transpose: -12 }); // the octave joins for the climb
    else grand.play(tune(far, 0.62), at, 3, { transpose: -12 });
    pedal('grand', at, bars - 1, 'half');
    pedals.grand.push([end - 1 + 0.01, end - 1 + 0.4]);
    // far: behind the filter and deep in the hall; it comes nearer bar by bar
    grand.auto('mix.reverb', [[at, 0.95], [end - 0.5, 0.45], [end - 0.5, 0.26, 'step']]);
    grand.auto('mix.gain', [[at, -3], [end - 0.5, 0], [end - 0.5, 1, 'step']]);
    music.auto('mix.lp', [[at, 700], [end - 0.5, 7000, 'exp'], [end - 0.5, 20000, 'step']]);
    saws.play(s.notes(held(names, WALLV)), at, bars - 0.5, { vel: 0.7 });
    saws.auto('mix.hp', [[at, 150], [end - 0.5, 700, 'exp'], [end, 150, 'step']]);
    choir.play(s.notes(held(names, AAH)), at, bars - 0.5, { vel: 0.6 });
    roar.note(at, 'C4', bars * 4 - 2, 0.8);
    roar.auto('mix.gain', [[at, -24], [end - 0.5, -7], [end - 0.5, -10, 'step']]);
    applause(at, bars - 1, 0.08, 0.75, 0.55);
    pizz.play(steps(names, 0.55, false), at, bars - 2);
    pizz.play(s.notes(struck(names.slice(-2), STEP, 'x-x-x-x-x-x-x-x-')), end - 2, 1.5, { vel: 0.45 }); // the feet of a crowd
    heart.play(s.hits(HEART), at, bars - 2, { vel: 0.8 });
    kick.play(s.hits('X.......X.......'), end - 2, 1, { vel: 0.6 });
    kick.play(s.hits('X...X...........'), end - 1, 1, { vel: 0.6 });
    kick.auto('mix.hp', [[end - 2, 20], [end - 2, 180, 'step'], [end, 20, 'step']]); // no low end before the drop
    if (o.level > 1) {
      roll.play(s.hits('2.2.3.3.4.4.5.5. | 5566667777......'), end - 2, 2, { vel: 0.6 });
      roll.auto('tune', [[end - 2, 200], [end - 0.5, 330, 'exp'], [end, 210, 'step']]);
      riser.hit(end - Math.min(bars, 4), '', 1, 0, Math.min(bars, 4) * 4 - 2);
    }
    wash.hit(end - 2, '', 1, 0, 6);
    swell.note(end - 1.5, 'A3', 4, o.level === 1 ? 0.6 : 0.9);
    // the lap alone, near and dry, in octaves: the pickup
    grand.play(tune([`${REST8} ${LAP}`], 0.9), end - 1, 1);
    grand.play(tune([`${REST8} ${LAP}`], 0.8), end - 1, 1, { transpose: -12 });
  };

  // ── a memory: half-time drums, the sub, a bass, the saws, the choir, the pizzicato running, and the grand with the tune in octaves ──
  const memory = (at: number, level: 1 | 2 | 3): void => {
    const names = [...C_MEM, ...C_MEM];
    const leave = at + 14; // the last two bars: it goes
    // the grand
    const up = level === 1 ? [...M, ...M] : level === 2 ? [...M, ...MF] : [...MF, ...MF];
    grand.play(tune(up, level === 1 ? 0.86 : 0.92), at, 16);
    grand.play(tune([...M, ...M], level === 1 ? 0.74 : 0.8), at, 16, { transpose: -12 });
    if (level === 3) {
      grand.play(tune([...INNER, ...INNER], 0.66), at, 16);
      // and in its second eight the top of the keyboard rings over the long notes
      grand.play(s.notes(join(['A6:6', 'G6:6', 'D7:6', '.', '.', 'F7:8', 'Bb6:6', '.'].map((n) => (n === '.' ? `${REST8} ${REST8}` : `${n}${' .'.repeat(16 - Number(n.split(':')[1]))}`))), { vel: 0.56 }), at + 8, 8);
    }
    grand.play(grandLeft(names, level === 1 ? 0.64 : 0.72), at, 16);
    pedal('grand', at, 16, 'half');
    // drums
    if (level > 1) boom.hit(at, '', level === 3 ? 1 : 0.8);
    crash.hit(at, '', level === 1 ? 0.5 : 0.9);
    crash.hit(at + 8, '', 0.7);
    kick.play(s.hits(level === 1 ? KICK_1 : level === 2 ? KICK_2 : KICK_3), at, 14, { vel: level === 1 ? 0.85 : 1 });
    snare.play(s.hits(BACK), at, 14, { vel: level === 1 ? 0.8 : 1 });
    if (level > 1) clap.play(s.hits(BACK), at, 14);
    hat.play(s.hits(HAT8), at, 8, { vel: level === 1 ? 0.5 : 0.7 });
    hat.play(s.hits(level === 3 ? HAT16F : level === 2 ? HAT16 : HAT8), at + 8, 6, { vel: level === 1 ? 0.6 : 0.75 });
    if (level === 3) hat.play(s.hits(HAT16), at, 8, { vel: 0.45 });
    roll.play(s.hits('.............4.7'), at + 7, 1, { vel: 0.7 }); // between the notes of the lap
    // bass
    sub.play(s.notes(held(names, ROOT, 16)), at, 15, { vel: 1 });
    if (level === 1) {
      reese.play(s.notes(held(names, ROOT, 16)), at, 15);
      reese.lfo('cutoff', { period: 2, depth: 0.8, mode: 'exp', from: at, to: at + 15 });
    } else {
      const line = names.map((c, i) => {
        const r = ROOT[c];
        const hi = r.replace(/\d/, (d) => String(Number(d) + 1));
        return i >= 8 ? `${r}:6 . . ${r}:4 ${hi}:4` : `${r}:6 . . ${r}:8`;
      });
      engine.play(s.notes(join(line)), at, 14);
      const rate: [number, number, 'step'][] = [[at, 1, 'step']];
      for (const b of level === 3 ? [3, 7, 11, 13] : [7, 13]) rate.push([at + b + 0.5, 2, 'step'], [at + b + 1, 1, 'step']);
      engine.auto('lfoRate', rate);
      if (level === 3) engine.auto('pEnv', [[at, 12, 'step'], [at + 16, 7, 'step']]);
    }
    // harmony
    const rhythm = level === 1 ? 'x---------------' : level === 2 ? 'x-----x---------' : 'x-----x---x-----';
    saws.play(s.notes(struck(names, WALLV, rhythm)), at, 16, { vel: level === 1 ? 0.7 : 0.85 });
    // (in the first memory the choir and the running feet come with its second eight)
    if (level === 1) {
      choir.play(s.notes(held(C_MEM, AAH)), at + 8, 8, { vel: 0.75 });
      pizz.play(run(C_MEM, 0.6), at + 8, 6);
    } else {
      choir.play(s.notes(held(names, AAH)), at, 16, { vel: 0.75 });
      pizz.play(run(names, 0.75), at, 14);
    }
    roar.note(at, 'C4', 58, 0.7);
    applause(at, 14, 0.5, 0.5, level === 1 ? 0.5 : 0.6);
    // each memory is sharper than the last: the first stays behind a half-closed filter
    const open = level === 1 ? 3800 : level === 2 ? 9000 : 20000;
    music.auto('mix.lp', [[at, open], [at + 8, level === 1 ? 5200 : open, 'exp'], [leave, level === 1 ? 5200 : open], [at + 16, 600, 'exp'], [at + 16, 20000, 'step']]);
    // it goes: the drums stop, the filter closes, the grand sinks back into the hall; the sub's last note lets go
    down.hit(leave, '', 0.8, 0, 8);
    grand.auto('mix.reverb', [[leave, 0.26], [at + 16, 0.9], [at + 16, 0.26, 'step']]);
    grand.auto('mix.gain', [[leave, 1], [at + 16, -5], [at + 16, 1, 'step']]);
    sub.auto('mix.gain', [[leave, -6.5], [at + 15, -14], [at + 16, -6.5, 'step']]);
    heart.play(s.hits(HEART), leave, 2, { vel: 0.9 });
  };

  // ══ intro: the felt piano alone, the hook in D minor; the cup, then the wind and the first footsteps ══
  felt.play(tune([`${REST8} ${P_LAP}`, ...P.slice(1)], 0.72), S.intro);
  felt.play(feltLeft(C_NOW), S.intro);
  pedal('felt', 0, 8, 'first');
  rollCup(2.55, 9, true);
  rollCup(6.55, 6, false);
  wind.play(s.notes(held(C_NOW.slice(4), WIND)), 4, 4, { vel: 0.6 });
  pizz.play(steps(C_NOW.slice(4), 0.5, false), 4, 4);

  // ══ pit wall: the sigh over a pedal D; a heartbeat, footsteps, the wind ══
  const W = S.pitWall.bar;
  felt.play(tune(SIGH, 0.78), S.pitWall);
  felt.play(rock(C_WALL), S.pitWall);
  pedal('felt', W, 7, 'sigh');
  pedal('felt', W + 7, 1, 'first');
  wind.play(s.notes(held(C_WALL, WIND)), S.pitWall, undefined, { vel: 0.7 });
  pizz.play(steps(C_WALL, 0.56), S.pitWall);
  heart.play(s.hits(HEART), S.pitWall);
  rim.play(s.hits(BACK), W + 4, 4, { vel: 0.6 });
  rollCup(W + 3.55, 7, true);

  // ══ far: the first memory comes ══
  felt.note(S.far.bar, 'D5', 3, 0.6); // the present's lap lands, and listens
  felt.note(S.far.bar, 'Bb2', 3.5, 0.45);
  pedals.felt.push([S.far.bar + 0.01, S.far.bar + 0.9]);
  arrive(S.far.bar, 8, { level: 1 });
  memory(S.memory1.bar, 1);

  // ══ evening: the lap lands on the felt piano, on A, in D minor; the sigh again, and the pizzicato remembers the major lap ══
  const E = S.evening.bar;
  felt.play(tune(['A4:8 . . . . . . . .', ...SIGH.slice(1, 3), 'A4:8 . . . . . . . .', ...SIGH.slice(4)], 0.78), S.evening);
  felt.play(rock(C_WALL), S.evening);
  pedal('felt', E, 7, 'sigh');
  pedal('felt', E + 7, 1, 'first');
  wind.play(s.notes(held(C_WALL, WIND)), S.evening, undefined, { vel: 0.75 });
  pizz.play(steps(C_WALL, 0.56), S.evening);
  const echo = s.notes(`${REST8} A4:2 G4:2 A4:2 C5:2`, { vel: 0.55 });
  pizz.play(echo, E, 1, { transpose: 12 });
  pizz.play(echo, E + 3, 1, { transpose: 12, vel: 0.85 });
  heart.play(s.hits(HEART), S.evening);
  rim.play(s.hits(BACK), S.evening, undefined, { vel: 0.6 });
  hat.play(s.hits('..x...x...x...x.'), E + 4, 4, { vel: 0.35 });
  rollCup(E + 5.55, 6, false);

  // ══ nearer, and the second memory ══
  arrive(S.nearer.bar, 4, { level: 2 });
  memory(S.memory2.bar, 2);

  // ══ two pianos: the felt, near, and the grand, far, a lap each: D minor and F major by turns; then the grand climbs alone ══
  const T = S.twoPianos.bar;
  const lowLap = shift(P_LAP, -7); // F4 E4 F4 A4
  felt.play(tune([`A4:6 . . ${lowLap}`, 'Bb4:6 . . . . . . . . . .', `${REST8} ${lowLap}`, 'E4:6 . . . . . . . . . .', `${REST8} A4:2 F4:2 E4:2 D4:2`, 'Bb3:8 . . . . . . . .'], 0.8), T, 6);
  felt.play(feltLeft(C_TWO.slice(0, 6), 0.5), T, 6);
  pedal('felt', T, 6, 'first');
  grand.play(tune([REST8 + ' ' + REST8, `${REST8} ${LAP}`, 'A5:6 . . . . . . . . . .', `${REST8} ${LAP}`, 'D6:6 . . . . . . . . . .', '. . . . . . . . . . . . F5:2 G5:2', M[4], M[5]], 0.74), T, 8);
  grand.play(tune([M[4], M[5]], 0.64), T + 6, 2, { transpose: -12 });
  pedal('grand', T + 1, 7, 'half');
  grand.auto('mix.reverb', [[T, 0.9], [T + 8, 0.6]]);
  grand.auto('mix.gain', [[T, -3], [T + 8, -1]]);
  music.auto('mix.lp', [[T, 1500], [T + 8, 3200, 'exp']]);
  wind.play(s.notes(held(C_TWO.slice(0, 6), WIND)), T, 6, { vel: 0.75 });
  choir.play(s.notes(held(C_TWO.slice(6), AAH)), T + 6, 2, { vel: 0.6 });
  saws.play(s.notes(held(C_TWO.slice(6), WALLV)), T + 6, 2, { vel: 0.5 });
  pizz.play(steps(C_TWO, 0.5, false), S.twoPianos);
  heart.play(s.hits(HEART), S.twoPianos);
  rim.play(s.hits(BACK), T + 4, 4, { vel: 0.55 });

  // ══ nearest: ii7 and a long V; the tune comes down, climbs once more and hangs on a high leading tone; the lap; the third memory ══
  const N = S.nearest.bar;
  {
    const names = ['Gm7', 'C', 'C', 'C'];
    const line = [M[6], 'E5:8 . . . . D5:2 E5:2', 'G5:4 A5:4 C6:4 D6:4', 'E6:6 . . . . . . . . . .']; // the five notes of C, from D5 to E6
    grand.play(tune(line, 0.8), N, 4);
    grand.play(tune(line, 0.7), N, 4, { transpose: -12 });
    pedal('grand', N, 3, 'half');
    pedals.grand.push([N + 3.01, N + 3.4]);
    grand.auto('mix.reverb', [[N, 0.6], [N + 3.5, 0.35], [N + 3.5, 0.26, 'step']]);
    grand.auto('mix.gain', [[N, -1], [N + 3.5, 0.5], [N + 3.5, 1, 'step']]);
    music.auto('mix.lp', [[N, 3200], [N + 3.5, 9000, 'exp'], [N + 3.5, 20000, 'step']]);
    saws.play(s.notes(struck(names, WALLV, 'x-------x-------')), N, 2, { vel: 0.65 });
    saws.play(s.notes(struck(names.slice(2), WALLV, 'x---x---x---x---')), N + 2, 1, { vel: 0.65 });
    saws.play(s.notes(struck(names.slice(3), WALLV, 'x-x-x-x-........')), N + 3, 1, { vel: 0.65 });
    saws.auto('mix.hp', [[N, 150], [N + 3.5, 800, 'exp'], [N + 4, 150, 'step']]);
    choir.play(s.notes(held(names, AAH)), N, 3.5, { vel: 0.65 });
    roar.note(N, 'C4', 14, 0.8);
    roar.auto('mix.gain', [[N, -18], [N + 3.5, -6], [N + 3.5, -10, 'step']]);
    applause(N, 3, 0.3, 0.9, 0.6);
    pizz.play(s.notes(struck(names, STEP, 'x-x-x-x-x-x-x-x-')), N, 3.5, { vel: 0.42 });
    kick.play(s.hits('X.......X.......'), N, 2, { vel: 0.6 });
    kick.play(s.hits('X...X...X...X... | X.X.X.X.........'), N + 2, 2, { vel: 0.6 });
    kick.auto('mix.hp', [[N, 20], [N, 180, 'step'], [N + 4, 20, 'step']]);
    roll.play(s.hits('2.2.3.3.4.4.5.5. | 5.5.6.6.6.6.7.7. | 6677777788888888 | 88888888........'), N, 4, { vel: 0.62 });
    roll.auto('tune', [[N, 195], [N + 3.5, 360, 'exp'], [N + 4, 210, 'step']]);
    riser.hit(N, '', 1, 0, 14);
    wash.hit(N + 2, '', 1, 0, 6);
    swell.note(N + 2.5, 'A3', 4, 1);
    grand.play(tune([`${REST8} ${LAP}`], 0.95), N + 3, 1);
    grand.play(tune([`${REST8} ${LAP}`], 0.85), N + 3, 1, { transpose: -12 });
  }
  memory(S.memory3.bar, 3);

  // ══ outro: the present. The lap lands on A once more; the hook's first half, low; the lap at half speed, and an empty fifth ══
  const O = S.outro.bar;
  const low = (bar: string): string => shift(bar, -7);
  felt.play(tune([`A4:6 . . ${lowLap}`, low(P[1]), low(P[2]), 'Bb3:8 . . . . . . . .', 'F4:4 E4:4 F4:4 A4:4', 'E4:12 . . . .'], 0.8), O, 6);
  felt.play(feltLeft(['Dm', 'C5', 'Bb5', 'Gm', 'Bb5', 'A'], 0.52), O, 6);
  pedal('felt', O, 4, 'first');
  pedals.felt.push([O + 4.01, O + 4.24], [O + 4.26, O + 4.49], [O + 4.51, O + 4.74], [O + 4.76, O + 4.97], [O + 5.01, O + 5.9]);
  wind.play(s.notes(held(['Dm', 'C5', 'Bb5', 'Gm', 'Bb5', 'A'], WIND)), O, 6, { vel: 0.7 });
  wind.play(s.notes('[D3,A3,D4]:32'), O + 6, 2, { vel: 0.55 });
  pizz.play(steps(['Dm', 'C5', 'Bb5', 'Gm', 'Bb5'], 0.62, false), O, 5);
  pizz.auto('mix.gain', [[O, 3], [O + 5, -8], [O + 8, 3, 'step']]); // the footsteps walk away
  heart.play(s.hits(HEART), O, 6, { vel: 0.9 });
  rollCup(O + 3.55, 8, true);
  // the last chord, rolled from the bottom: D and A and nothing between them
  const fin = s.pattern(2);
  ['D2', 'A2', 'D3', 'A3', 'D4'].forEach((n, j) => fin.note(j * 0.2, n, 8 - j * 0.2, j === 4 ? 0.62 : 0.5));
  felt.play(fin.done(), O + 6, 2);
  pedals.felt.push([O + 6.01, Infinity]); // never lifted: the chord rings into the tail
  // and one far A: the third of F, the fifth of D minor
  grand.note(O + 7, 'A5', 4, 0.62);
  grand.auto('mix.reverb', [[O, 0.26], [O + 6, 0.26], [O + 6, 0.95, 'step']]);
  grand.auto('mix.gain', [[O, 1], [O + 6, 1], [O + 6, -3, 'step']]);
  pedals.grand.push([O + 6.9, Infinity]);
  rollCup(O + 7.4, 4, false);

  // ── the pedals: one lane a piano, in order ──
  for (const [ch, list] of [[felt, pedals.felt], [grand, pedals.grand]] as const) {
    list.sort((a, b) => a[0] - b[0]);
    ch.auto('pedal', list.flatMap(([d, u]) => (Number.isFinite(u) ? [[d, 1, 'step'], [u, 0, 'step']] : [[d, 1, 'step']]) as [number, number, 'step'][]));
  }

  s.setReverb({ time: 3.6, size: 1.3, preDelay: 0.03, damp: 0.5, lowCut: 220, highCut: 8000, return: -9 }); // an empty grandstand is a big room
  s.setDelay({ time: '1/8.', feedback: 0.3, tone: 3200, lowCut: 300, return: -12 }); // the footsteps come back from the far stand
  s.setSidechain({ release: 0.28, curve: 1.4 });
  s.setMaster({ trim: 2.2 }); // found with the probe's AUTOTRIM=1
});
