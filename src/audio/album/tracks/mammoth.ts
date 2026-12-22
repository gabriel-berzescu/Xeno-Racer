/**
 * Mammoth: slow, heavy, shuffled darksynth with an industrial edge, D phrygian, 92 BPM, 77 bars. The album's heavy one, and a little funny:
 * the Mammoth is the heaviest car on the grid, a big friendly monster as much as a menace.
 *
 * The grid is eighth-note triplets all the way through (12 steps per bar), so everything shuffles; the fills are sixteenth-note triplets.
 *
 * The riff is four notes and a lot of silence, low on D1: D, a pickup D, F, Eb ("DUM .. da-DAAH DUH"), then a bar with one D and nothing
 * else. The silence belongs to the call: a brass voice plays a triplet pickup up the D minor triad (F A D) and holds the D, which bends
 * upward at its end, a fourth or more. That is the mammoth trumpeting, and the song's signature. It is heard alone in the intro, answered
 * by a calf an octave higher in the walk, sung as the last note of the anthem, and harmonised by the herd in the stampede.
 *
 * The anthem is a march for the same brass over Dm Dm Bb Bb Cm Cm Eb Dm: three phrases of one rhythm that climb (the long notes are A, Bb, C),
 * a peak on Eb5 over the Eb chord (the phrygian second) that falls to D, and that D trumpets. The second ending climbs to G5 first.
 *
 * Momentum: the tempo never changes, the drums change gear. Stomp: half time, the kick on 1 and a giant snare on 3. Walk: the snare on 2
 * and 4. Run: the kick on every beat and the snare on every swung off-beat (double time, a gallop: boom-chack boom-chack), with the bass
 * galloping, the tuba on the beat and the chords on the off-beat: an oom-pah the size of a building. At the end the riff comes back under
 * the run. Between walk and run the Mammoth slips on the ice (the last note of the anthem bends down instead of up, and lands with a
 * thud), the calf calls, the Mammoth answers from the ground, and its footsteps gather speed: 1, 2, 2, 4, 8, 12 to the bar.
 *
 * Form (bars): 0 intro (4: footsteps and the call alone), 4 stomp (8: the riff), 12 walk (8: the calf answers), 20 anthem (16),
 * 36 ice (8: the slip, the build), 44 run (16: the anthem at a gallop), 60 stampede (12: the riff at a gallop, the herd), 72 outro (5:
 * two last stomps, the call rising an octave into the last thud).
 *
 * The low end: the bass and the sub play the riff on D1 (37 Hz), the tuba plays it an octave up and the stabs put power chords on its
 * accents, so the riff is there on small speakers too.
 *
 * Harmony check: CLASH=1 and CLASH=2 are clean. The check reads the written notes, not the bends: a call of one voice ends a fourth or a
 * fifth up (G or A over the D), the herd's chord ends on G minor or on the bare fifth D A (each voice by its own interval, so that no E
 * natural sounds), and the two long glides (the slip, and the major seventh into the run) are glides.
 *
 * One chord per bar in HARMONY; every melodic part reads it.
 *
 * Probe: ALBUM=1 ONLY=mammoth SPEC=1 CLASH=1 npx vitest run tests/probes/album-render.test.ts
 */
import { FLAG, defineTrack, fx, type Pattern, type SynthOpts } from '../song';

const RIFF_H = ['D5', 'D5', 'D5', 'D5'];
const ANTHEM = ['Dm', 'Dm', 'Bb', 'Bb', 'Cm', 'Cm', 'Eb', 'Dm'];
const ICE = ['Gm', 'Dm', 'Gm', 'Dm', 'Bb', 'Cm', 'Eb', 'Eb'];

const HARMONY: string[] = [
  ...RIFF_H, // 0 intro
  ...RIFF_H, ...RIFF_H, // 4 stomp
  ...RIFF_H, ...RIFF_H, // 12 walk
  ...ANTHEM, ...ANTHEM, // 20 anthem
  ...ICE, // 36 ice
  ...ANTHEM, ...ANTHEM, // 44 run
  ...RIFF_H, ...RIFF_H, ...RIFF_H, // 60 stampede
  ...RIFF_H, 'D5', // 72 outro
];

/** Eighth-note triplets: 12 steps per bar. Every pattern of the song is on this grid, except the fast fills. */
const T = { res: 3 } as const;
/** Sixteenth-note triplets: 24 steps per bar. */
const T6 = { res: 6 } as const;

// ── the riff: a cell of four bars (a b a c), written for the low bass; the tuba plays it an octave up ──
const RIFF_A = 'D1! - . . . D1 F1! - - Eb1 - .';
const RIFF_B = 'D1! - . . . . . . . . . .'; // one note and a silence: the call's bar
const RIFF_C = 'D1! - . . . . . . . A1 C2 Eb2'; // the turnaround: a triplet up the diminished triad, back to D
const RIFF = [RIFF_A, RIFF_B, RIFF_A, RIFF_C].join(' | ');
// power chords on the riff's accents
const STAB_A = '[D2,A2,D3]! - . . . . [F2,C3,F3]! - - [Eb2,Bb2,Eb3] - .';
const STAB_B = '[D2,A2,D3]! - . . . . . . . . . .';
const STABS = [STAB_A, STAB_B, STAB_A, STAB_B].join(' | ');
// the run's off-beat chords under the riff: they follow its notes
const PAH_A = '. . [D3,A3] . . [D3,A3] . . [F3,C4] . . [Eb3,Bb3]';
const PAH_B = '. . [D3,A3] . . [D3,A3] . . [D3,A3] . . [D3,A3]';
const PAH_C = '. . [D3,A3] . . [D3,A3] . . [D3,A3] . . .'; // the turnaround takes the last one
const PAHS = [PAH_A, PAH_B, PAH_A, PAH_C].join(' | ');
// the arp over the last cell: D minor, and the riff's F and Eb where it has them
const ARP_A = 'D4 F4 A4 D5 F5 A5 C5 A4 F4 Eb4 G4 Bb4';
const ARP_B = 'D4 F4 A4 D5 F5 A5 D5 A4 F4 D4 F4 A4';
const ARPS = [ARP_A, ARP_B, ARP_A, ARP_B].join(' | ');
// the galloping bass under the riff
const GALLOP_A = 'D1! . D1 D1 . D1 F1! . F1 Eb1 . Eb1';
const GALLOP_B = 'D1! . D1 D1 . D1 D1 . D1 D1 . D1';
const GALLOP_C = 'D1! . D1 D1 . D1 D1 . D1 A1 C2 Eb2';
const GALLOPS = [GALLOP_A, GALLOP_B, GALLOP_A, GALLOP_C].join(' | ');

// ── the anthem (one bar per line) ──
const HOOK_A = [
  'D4 . D4 F4 . D4 A4 - - - . .', // Dm: dum da-dum da-DAAH
  '. . A4 G4 . F4 D4 - - - - .', // Dm
  'D4 . D4 F4 . D4 Bb4 - - - . .', // Bb: the same, a step higher on top
  '. . Bb4 G4 . F4 D4 - - - - .', // Bb
  'Eb4 . Eb4 G4 . Eb4 C5 - - - . .', // Cm
  '. . C5 Bb4 . G4 Eb4 - - - - .', // Cm
  'Eb4 . Eb4 G4 . Bb4 Eb5 - - - - -', // Eb: the peak
  'D5~ - - - - - - - - - . .', // Dm: the phrygian second falls to D, and the D trumpets (see `trumpet`)
];
// the second ending: instead of falling, the sixth bar climbs to G5
const HOOK_B = [
  ...HOOK_A.slice(0, 5),
  '. . C5 Eb5 . F5 G5 - - - - -', // Cm
  '- - - - . F5 Eb5 - - - - -', // Eb
  'D5~ - - - - - - - - - . .', // Dm
];
// the slip: the last D holds for the whole bar and falls
const HOOK_SLIP = [...HOOK_A.slice(0, 7), 'D5~ - - - - - - - - - - -'];

// ── the ice: a music box of bells, one bar per chord ──
const BELLS = [
  'G5 . D6 . . Bb5 . . D6 . . .', // Gm
  'F5 . D6 . . A5 . . D6 . . .', // Dm
  'G5 . D6 . . Bb5 . . D6 . . G6', // Gm
  'A5 . D6 . . F5 . . D6 . . .', // Dm
  'F5 . D6 . . Bb5 . . D6 . . .', // Bb
  'G5 . Eb6 . . C6 . . Eb6 . . .', // Cm
  'G5 . Eb6 . . Bb5 . . Eb6 . . G6', // Eb
];

// ── bass figures on the chord root: A = root with an accent, L = root, H = an octave up, 5 = the fifth, - = hold ──
const WALK_FIG = 'A - . . . L H - - 5 - .'; // the riff's rhythm
const SLIP_FIG = 'A - . . . . . . . . . .';
const LONG_FIG = 'A - - - - - - - - - - .';
const GALLOP_FIG = 'A . L L . L H . L L . 5';
const OOM_FIG = 'L . . L . . L . . 5 . .';

const PC: Record<string, number> = { C: 0, Db: 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };
const rootPc = (sym: string): number => PC[/^[A-G][b#]?/.exec(sym)![0]];
/** The chord's root in the bass register (D1 .. C#2): Dm and Eb sit at the bottom, Bb and Cm above them. */
const bassRoot = (sym: string): number => {
  let r = rootPc(sym) + 24;
  while (r < 26) r += 12;
  while (r > 37) r -= 12;
  return r;
};

/** The mammoth's voice: a brass section in one voice. Every note scoops in from below; `bend` is automated for the trumpeting. */
const HORN: SynthOpts = {
  mode: 'legato', voices: 1,
  layers: [{ wave: 'saw', unison: 3, detune: 1, phase: 'free' }, { wave: 'pulse', level: 0.45, phase: 'free' }, { wave: 'saw', octave: -1, level: 0.4, phase: 'free' }],
  filter: 'lp', cutoff: 700, res: 0.16, envAmt: 2.3, fAttack: 0.07, fDecay: 0.6, fSustain: 0.6, fRelease: 0.3, keytrack: 0.5, velFilter: 0.8,
  attack: 0.025, decay: 0.3, sustain: 0.88, release: 0.26, unisonDetune: 11, spread: 0.45, pw: 0.4, drive: 6,
  pEnv: -2, pEnvTime: 0.045, vibDepth: 12, vibRate: 5.2, vibDelay: 0.5,
};
/** The calf: the same voice, smaller, thinner, quicker. */
const CALF: SynthOpts = {
  ...HORN,
  layers: [{ wave: 'pulse', unison: 2, detune: 0.6, phase: 'free' }, { wave: 'saw', level: 0.4, phase: 'free' }],
  cutoff: 1100, envAmt: 1.8, fAttack: 0.04, attack: 0.015, pw: 0.28, drive: 3, pEnv: -3, pEnvTime: 0.035, vibDepth: 16, vibRate: 6, vibDelay: 0.3,
};
/** The tuba: the riff an octave above the bass, round and a little comic. It is what speaks on small speakers. */
const TUBA: SynthOpts = {
  mode: 'mono', voices: 1, mono: true,
  layers: [{ wave: 'saw', phase: 'free' }, { wave: 'square', level: 0.6, phase: 'free' }],
  filter: 'lp', cutoff: 300, res: 0.1, envAmt: 2.4, fAttack: 0.03, fDecay: 0.3, fSustain: 0.45, fRelease: 0.1, keytrack: 0.4,
  attack: 0.012, decay: 0.3, sustain: 0.85, release: 0.09, drive: 8, pEnv: -1, pEnvTime: 0.03,
};

export default defineTrack({ id: 'mammoth', title: 'Mammoth', genre: 'Cyberpunk', bpm: 92, bars: 77, tail: 4, album: 1, side: 'B', track: 5 }, (s) => {
  s.key('D', 'phrygian');
  const S = s.sections({ intro: 4, stomp: 8, walk: 8, anthem: 16, ice: 8, run: 16, stampede: 12, outro: 5 });
  if (HARMONY.length !== s.bars) throw new Error(`mammoth: ${HARMONY.length} chords for ${s.bars} bars`);
  const prog = (from: number, to: number): string => HARMONY.slice(from, to).join(' | ');
  const chordsOf = (from: number, to: number, octave = 3): Pattern => s.chords(prog(from, to), { octave, lead: true });
  const mel = (lines: string[]): Pattern => s.notes(lines.join(' | '), T);

  /** A bass figure (see WALK_FIG) on the roots of bars [from, to), `oct` octaves above the bass register. */
  const figure = (from: number, to: number, fig: string, oct = 0, vel = 0.8): Pattern => {
    const steps = fig.split(' ');
    if (steps.length !== 12) throw new Error(`mammoth: the figure "${fig}" has ${steps.length} steps`);
    const b = s.pattern(to - from);
    for (let bar = from; bar < to; bar++) {
      const root = bassRoot(HARMONY[bar]) + oct * 12;
      for (let i = 0; i < 12; i++) {
        const c = steps[i];
        if (c === '.' || c === '-') continue;
        let len = 1;
        while (i + len < 12 && steps[i + len] === '-') len++;
        const n = c === 'H' ? root + 12 : c === '5' ? root + 7 : root;
        b.note((bar - from) * 4 + i / 3, n, (len - 0.15) / 3, c === 'A' ? 1 : vel, c === 'A' ? FLAG.ACCENT : 0);
      }
    }
    return b.done();
  };
  /** A second voice under a melody: the nearest chord tone at least a minor third below each note. */
  const harmonyBelow = (melody: Pattern, startBar: number): Pattern => {
    const b = s.pattern(Math.ceil(melody.beats / 4));
    for (const e of melody.events) {
      const tones = s.chordNotes(HARMONY[startBar + Math.floor(e.t / 4 + 1e-9)], { octave: 2 }).map((n) => n % 12);
      let h = e.n - 3;
      while (!tones.includes(((h % 12) + 12) % 12)) h--;
      b.note(e.t, h, e.d, e.v * 0.85, e.f);
    }
    return b.done();
  };
  /** Moves an arp note an octave down where it would sit a semitone from the melody. */
  const avoid = (arpP: Pattern, arpBar: number, melody: Pattern, melBar: number): Pattern => {
    const shift = (melBar - arpBar) * 4;
    return arpP.map((e) => {
      const m = melody.events.find((x) => x.t + shift <= e.t + 1e-9 && x.t + shift + x.d > e.t + 1e-9);
      const d = m ? Math.abs(e.n - m.n) : 0;
      return m && (d === 1 || d === 13) ? { ...e, n: e.n - 12 } : e;
    });
  };

  // ── the mix ──
  s.setReverb({ time: 2.4, damp: 0.5, return: -10, lowCut: 220, width: 1.2 });
  s.setDelay({ time: '1/4t', feedback: 0.36, return: -11, tone: 3400 }); // the echoes fall on the shuffle
  s.setSidechain({ release: 0.24, curve: 1.4 });
  s.setMaster({ trim: 4.9 });

  const drums = s.bus('drums', {});
  s.bus('music', {});
  const low = s.bus('low', {});

  const kick = s.kick({ preset: 'darksynth-kick', pitch: 46, decay: 0.55, tail: 0.3, drive: 12 }, { gain: -4, bus: 'drums', eqMid: -5, eqMidFreq: 260, eqMidQ: 0.9 });
  const snare = s.snare({ preset: 'heavy-snare', noiseDecay: 0.3 }, { gain: -5, bus: 'drums', reverb: 0.08, fx: [fx.reverb({ gated: true, mix: 0.55, time: 2.2, hold: 200 })] });
  const chack = s.snare('tight-snare', { name: 'chack', gain: -10, bus: 'drums', reverb: 0.05 });
  const clap = s.clap('big-clap', { gain: -12, bus: 'drums', reverb: 0.12 });
  const hat = s.hat('dark-hat', { gain: -6, pan: 0.2, bus: 'drums' });
  const toms = s.tom({ preset: 'tom-low', decay: 0.55, drop: 0.7 }, { gain: -7, reverb: 0.15, bus: 'drums' });
  const clank = s.perc({ preset: 'cowbell', tune: 0.5, decay: 1.6 }, { name: 'clank', gain: -21, pan: -0.3, reverb: 0.3, bus: 'drums', fx: [fx.drive({ mode: 'hard', drive: 14, tone: 5000 })] });
  const crash = s.cymbal('crash-dark', { gain: -12, reverb: 0.1, pan: -0.15 });
  const china = s.cymbal('china', { gain: -16, reverb: 0.1, pan: 0.25 });
  const swell = s.cymbal('reverse-crash', { name: 'swell', gain: -13 });

  const riff = s.darkBass({ preset: 'dark-growl', sub: 0.3, cutoff: 750 }, { name: 'riff', gain: -8, duck: 0.5, bus: 'low' });
  const bass = s.darkBass('darksynth-bass', { gain: -9, duck: 0.8, bus: 'low' });
  const sub = s.sub('sub-saturated', { gain: -11, duck: 0.9, bus: 'low' });
  const tuba = s.synth(TUBA, { name: 'tuba', gain: -6, duck: 0.15, bus: 'low' });

  const stab = s.synth('brass-stab', { name: 'stab', gain: -13, reverb: 0.12, duck: 0.3, width: 1.3, bus: 'music', fx: [fx.drive({ drive: 8 })] });
  const pad = s.synth('supersaw-pad', { gain: -12, width: 1.5, reverb: 0.3, duck: 0.7, hp: 180, fx: [fx.chorus({ mix: 0.4 })], bus: 'music' });
  const saws = s.synth({ preset: 'supersaw-chord', cutoff: 3800 }, { name: 'saws', gain: -5, width: 1.4, reverb: 0.18, duck: 0.6, hp: 200, bus: 'music' });
  const arp = s.synth('dark-pluck', { gain: -7, reverb: 0.15, delay: 0.3, width: 1.2, duck: 0.4, bus: 'music' });
  const horn = s.synth(HORN, { name: 'horn', gain: -4, reverb: 0.22, delay: 0.25, bus: 'music' });
  const herd = s.synth(HORN, { name: 'herd', gain: -6, pan: -0.35, reverb: 0.25, delay: 0.2, bus: 'music' });
  const calf = s.synth(CALF, { name: 'calf', gain: -8, pan: 0.35, reverb: 0.25, delay: 0.3, bus: 'music' });
  const lead = s.synth('supersaw-lead', { name: 'lead', gain: -10, reverb: 0.2, delay: 0.2, bus: 'music' });
  const bells = s.synth('fm-bell', { name: 'bells', gain: -9, reverb: 0.4, delay: 0.4, pan: 0.15, bus: 'music' });
  const wind = s.synth('noise-pad', { name: 'wind', gain: -20, reverb: 0.3 });
  const riser = s.riser('riser-dark', { gain: -18 });
  const fall = s.zap('pitch-fall', { name: 'fall', gain: -14, reverb: 0.3, delay: 0.3 });
  const boom = s.impact('impact-deep', { name: 'boom', gain: -8, reverb: 0.3 });
  const step = s.impact('boom', { name: 'step', gain: -10, reverb: 0.2 });

  type Voice = typeof horn;

  /**
   * The trumpeting: the pitch (and the brightness) of each voice rises by `semis` between two bar positions, and falls back once the note's
   * release has died away. With `keep` it stays up (the last call of the song).
   */
  const trumpet = (voices: Voice[], from: number, to: number, semis: number, keep = false): void => {
    const back = to + 1.5 / 12;
    for (const v of voices) {
      const c = v.param('cutoff');
      const up = c * (semis > 0 ? 1.7 : 0.6);
      v.auto('bend', keep ? [[from, 0], [to, semis, 'in']] : [[from, 0], [to, semis, 'in'], [back, 0, 'step']]);
      v.auto('cutoff', keep ? [[from, c], [to, up, 'exp']] : [[from, c], [to, up, 'exp'], [back, c, 'step']]);
    }
  };
  /**
   * The call: a triplet pickup of two notes into a long third note that trumpets up by `rise` semitones over its second half. `at` is the
   * triplet step of the bar where the pickup starts, `hold` the length of the long note in steps.
   */
  const call = (v: Voice, bar: number, notes: readonly [string, string, string], o: { at?: number; hold?: number; rise?: number; vel?: number; keep?: boolean } = {}): void => {
    const at = o.at ?? 3;
    const hold = o.hold ?? 5.5;
    const vel = o.vel ?? 0.9;
    const pos = (st: number): number => bar + st / 12;
    v.note(pos(at), notes[0], 0.27, vel * 0.8);
    v.note(pos(at + 1), notes[1], 0.27, vel * 0.9);
    v.note(pos(at + 2), notes[2], hold / 3, vel);
    trumpet([v], pos(at + 2 + hold * 0.5), pos(at + 2 + hold), o.rise ?? 5, o.keep);
  };
  const CALL: readonly [string, string, string] = ['F3', 'A3', 'D4']; // the mammoth
  const CALL_LOW: readonly [string, string, string] = ['D3', 'F3', 'A3']; // the herd, under it
  const CALL_CALF: readonly [string, string, string] = ['F4', 'A4', 'D5']; // the calf, an octave above
  const CALL_TOP: readonly [string, string, string] = ['A4', 'D5', 'F5']; // the calf on top of the herd's chord

  // ── drum patterns: 12 triplet steps per bar ──
  const hits = (text: string): Pattern => s.hits(text, T);
  const K_STOMP_A = hits('X....x......'); // with the riff: the 1 and the pickup
  const K_STOMP_B = hits('X...........');
  const S_HALF = hits('......X.....'); // half time: the giant snare on 3
  const K_WALK_A = hits('X....xX.....');
  const K_WALK_B = hits('X.....X....x');
  const S_BACK = hits('...X.....X..'); // 2 and 4
  const K_RUN = hits('X..x..X..x..'); // every beat
  const S_RUN = hits('..X..X..X..X'); // every swung off-beat: double time
  const HAT_TICK = hits('x..x..x..x..');
  const HAT_WALK = hits('7.47.47.47.4');
  const HAT_RUN = hits('737737737737');
  const CLANK = hits('...x.....x..');
  const TOM_STEP = s.notes('. . . . . . . . . D2 . .', T); // a footstep under the riff's Eb
  const FILL_UP = s.notes('. . . . . . . . . D2 F2 A2', T); // with the riff's turnaround
  const FILL_DOWN = s.notes('. . . . . . D3 D3 A2 A2 F2 D2', T);
  const FILL_6 = s.notes('. . . . . . . . . . . . . . . . . . D3 D3 A2 A2 F2 D2', T6); // sixteenth-note triplets on the last beat

  /**
   * A riff cell (four bars: a b a c) from `bar`, in one of the three gears. The low instruments play the riff, the drums the gear.
   * `parts` chooses who joins the bass and the sub.
   */
  const cell = (bar: number, gear: 'stomp' | 'walk' | 'run', parts: { tuba?: boolean; stab?: boolean; hat?: boolean; clank?: boolean } = {}) => {
    riff.play(s.notes(RIFF, T), bar, 4);
    sub.play(s.notes(RIFF, T), bar, 4);
    if (parts.tuba) tuba.play(s.notes(RIFF, T), bar, 4, { transpose: 12 });
    if (parts.stab) stab.play(s.notes(STABS, T), bar, 4);
    if (parts.clank) clank.play(CLANK, bar, 4);
    for (let i = 0; i < 4; i++) {
      const b = bar + i;
      const a = i % 2 === 0; // an a bar: the riff proper
      if (gear === 'stomp') {
        kick.play(a ? K_STOMP_A : K_STOMP_B, b, 1);
        snare.play(S_HALF, b, 1);
        if (a) toms.play(TOM_STEP, b, 1, { vel: 0.8 });
        if (parts.hat) hat.play(HAT_TICK, b, 1);
      } else if (gear === 'walk') {
        kick.play(a ? K_WALK_A : K_WALK_B, b, 1);
        snare.play(S_BACK, b, 1);
        if (parts.hat) hat.play(HAT_WALK, b, 1);
      } else {
        kick.play(K_RUN, b, 1);
        snare.play(S_RUN, b, 1, { vel: 0.7 });
        chack.play(S_RUN, b, 1);
        clap.play(S_BACK, b, 1, { vel: 0.8 });
        if (parts.hat) hat.play(HAT_RUN, b, 1);
      }
      if (i === 3) toms.play(FILL_UP, b, 1);
    }
  };

  // ── intro (0-4): footsteps from far away, and the call alone, twice ──
  const I = S.intro;
  kick.play(K_STOMP_B, I);
  step.hit(I.bar, '', 0.9);
  step.hit(I.bar + 2, '', 0.8);
  snare.play(S_HALF, I, undefined, { vel: 0.85 });
  toms.play(TOM_STEP, I.bar + 2, 1, { vel: 0.7 });
  clank.play(CLANK, I);
  wind.play(s.notes('[D4,A4]:48', T), I);
  drums.auto('mix.lp', [[0, 900], [I.end - 0.25, 6000, 'exp'], [I.end, 20000, 'step']]);
  call(horn, I.bar + 1, CALL, { vel: 0.85 });
  call(horn, I.bar + 3, CALL, { rise: 7, vel: 1 });
  riser.hit(I.bar + 2, '', 0.8, 0, 8);
  swell.note(I.end - 1, 'A3', 4, 0.9);

  // ── stomp (4-12): the riff, half time; the call in its silences; the tuba and the stabs join for the second cell ──
  const ST = S.stomp;
  crash.hit(ST.bar, '', 0.9);
  boom.hit(ST.bar, '', 0.9);
  cell(ST.bar, 'stomp', { clank: true });
  cell(ST.bar + 4, 'stomp', { clank: true, tuba: true, stab: true, hat: true });
  call(horn, ST.bar + 1, CALL);
  call(horn, ST.bar + 5, CALL, { rise: 7 });

  // ── walk (12-20): the snare on 2 and 4; the calf answers the call ──
  const W = S.walk;
  crash.hit(W.bar, '', 0.9);
  cell(W.bar, 'walk', { tuba: true, stab: true, hat: true });
  cell(W.bar + 4, 'walk', { tuba: true, stab: true, hat: true });
  call(horn, W.bar + 1, CALL);
  call(calf, W.bar + 3, CALL_CALF, { hold: 3.5, rise: 7 });
  call(horn, W.bar + 5, CALL, { rise: 7 });
  call(calf, W.bar + 7, CALL_CALF, { hold: 3.5, rise: 7 });

  // ── anthem (20-36): the march over Dm Dm Bb Bb Cm Cm Eb Dm, twice; the second time with a second voice and the arp, and it ends on the ice ──
  const A = S.anthem;
  const walkDrums = (bar: number, bars: number) => {
    kick.play(K_WALK_A, bar, bars);
    snare.play(S_BACK, bar, bars);
    hat.play(HAT_WALK, bar, bars);
  };
  crash.hit(A.bar, '', 1);
  boom.hit(A.bar, '', 0.8);
  walkDrums(A.bar, 15);
  toms.play(FILL_DOWN, A.bar + 7, 1, { vel: 0.8 });
  riff.play(figure(A.bar, A.bar + 15, WALK_FIG), A.bar, 15);
  sub.play(figure(A.bar, A.bar + 15, WALK_FIG), A.bar, 15);
  tuba.play(figure(A.bar, A.bar + 15, WALK_FIG, 1), A.bar, 15);
  stab.play(chordsOf(A.bar, A.bar + 15).rhythm('......X..x..', T), A.bar, 15, { vel: 0.8 });
  pad.play(chordsOf(A.bar, A.end), A.bar, 15.5);
  horn.play(mel(HOOK_A), A.bar, 8);
  trumpet([horn], A.bar + 7 + 5 / 12, A.bar + 7 + 9 / 12, 5);
  // the second time
  crash.hit(A.bar + 8, '', 0.8);
  clap.play(S_BACK, A.bar + 8, 7, { vel: 0.8 });
  const slip = mel(HOOK_SLIP);
  horn.play(slip, A.bar + 8, 8);
  herd.play(harmonyBelow(mel(HOOK_A.slice(0, 7)), A.bar + 8), A.bar + 8, 7, { vel: 0.85 });
  arp.play(avoid(s.arp(chordsOf(A.bar + 8, A.bar + 15), { order: 'up', octaves: 2, res: 3, accent: 'x..' }), A.bar + 8, slip, A.bar + 8), A.bar + 8, 7);
  // the slip (bar 35): one last step, then the legs go; the D falls more than an octave and lands on the first beat of the ice
  const SL = A.end - 1;
  kick.play(K_STOMP_B, SL, 1);
  snare.play(hits('...X........'), SL, 1);
  riff.play(figure(SL, SL + 1, SLIP_FIG), SL, 1);
  sub.play(figure(SL, SL + 1, SLIP_FIG), SL, 1);
  tuba.play(figure(SL, SL + 1, SLIP_FIG, 1), SL, 1);
  trumpet([horn], SL + 3 / 12, SL + 11 / 12, -19);
  fall.hit(SL + 0.5, '', 0.9);

  // ── ice (36-44): the thud; bells; the calf calls, the Mammoth answers from the ground; it gets up, and its steps gather speed ──
  const C = S.ice;
  boom.hit(C.bar, '', 1);
  kick.hit(C.bar, '', 1);
  toms.note(C.bar, 'D2', 1, 1);
  crash.hit(C.bar, '', 0.9);
  china.hit(C.bar, '', 0.9);
  bells.play(mel(BELLS), C.bar, 7);
  bells.ramp('mix.gain', C.bar + 4, C.bar + 7, -9, -17);
  wind.play(s.notes('D5:60 G5:36', T), C.bar, 8); // D is in every chord up to the Bb, G in the Cm and the Eb
  pad.play(chordsOf(C.bar, C.end), C, undefined, { vel: 0.9 });
  pad.set('mix.gain', -8, C.bar);
  pad.ramp('mix.hp', C.bar + 4, C.end, 180, 700, 'exp');
  sub.play(figure(C.bar + 1, C.bar + 4, LONG_FIG, 0, 0.7), C.bar + 1, 3, { vel: 0.7 });
  call(calf, C.bar + 1, CALL_CALF, { hold: 4.5, rise: 7 });
  call(horn, C.bar + 3, ['F2', 'A2', 'D3'], { hold: 6, rise: 5, vel: 0.8 });
  // the steps: 1 to the bar, 2, 2, 4, 8, and 12 on the toms alone (the last bar has no kick and no bass: the run brings them back)
  const STEPS = ['x...........', 'x.....x.....', 'X.....x.....', 'X..x..x..x..', 'x.xx.xx.xx.x'];
  for (let i = 0; i < STEPS.length; i++) kick.play(hits(STEPS[i]), C.bar + 2 + i, 1, { vel: 0.62 + 0.02 * i });
  toms.play(s.notes('. . . . . . D2 . . . . .', T), C.bar + 2, 2, { vel: 0.6 });
  toms.play(s.notes('. . . D2 . . . . . D2 . .', T), C.bar + 4, 1, { vel: 0.7 });
  toms.play(s.notes('. . D2 . . D2 . . F2 . . F2', T), C.bar + 5, 1, { vel: 0.75 });
  toms.play(s.notes('D2 . D2 D2 . D2 F2 . F2 A2 . A2', T), C.bar + 6, 1, { vel: 0.6 });
  toms.play(s.notes('D2 D2 D2 F2 F2 F2 A2 A2 A2 D3 D3 D3', T), C.bar + 7, 1, { vel: 0.6 });
  drums.auto('mix.hp', [[C.end - 1, 20], [C.end - 0.05, 260, 'exp'], [C.end, 20, 'step']]); // the bottom drains out of the last bar
  snare.play(hits('1.2.3.4.5.6.'), C.bar + 6, 1, { vel: 0.6 });
  snare.play(s.hits('3.3.4.4.5.5.666777888999', T6), C.bar + 7, 1, { vel: 0.5 });
  snare.auto('mix.hp', [[C.bar + 6, 20], [C.end - 0.1, 700, 'exp'], [C.end, 20, 'step']]);
  riff.play(figure(C.bar + 4, C.end - 1, WALK_FIG), C.bar + 4, 3, { vel: 0.8 });
  tuba.play(figure(C.bar + 4, C.end - 1, WALK_FIG, 1), C.bar + 4, 3);
  sub.play(figure(C.bar + 4, C.end - 1, WALK_FIG), C.bar + 4, 3);
  low.auto('mix.lp', [[C.bar + 4, 300], [C.end - 1, 1000, 'exp'], [C.end, 20000, 'step']]);
  low.auto('mix.gain', [[C.bar + 4, -3], [C.end, 0, 'step']]); // held back until the run
  call(horn, C.bar + 5, ['Eb3', 'G3', 'C4'], { rise: 5 }); // over Cm
  call(herd, C.bar + 6, ['G3', 'Bb3', 'Eb4'], { hold: 5, rise: 7 }); // over Eb
  // the last bar: the herd and the calf pile up on Eb and Bb and trumpet up a major seventh, onto the D and A of the run's first beat
  const LB = C.end - 1;
  herd.note(LB, 'G3', 0.27, 0.8);
  herd.note(LB + 1 / 12, 'Bb3', 0.27, 0.85);
  herd.note(LB + 2 / 12, 'Eb4', 10 / 3, 0.85);
  calf.note(LB + 3 / 12, 'Eb4', 0.27, 0.8);
  calf.note(LB + 4 / 12, 'G4', 0.27, 0.85);
  calf.note(LB + 5 / 12, 'Bb4', 7 / 3, 0.85);
  trumpet([herd, calf], LB + 6 / 12, C.end, 11);
  riser.hit(C.bar + 4, '', 0.85, 0, 16);
  swell.note(C.end - 1, 'A3', 4, 1);

  // ── run (44-60): double time. The anthem at a gallop: bass galloping, tuba on the beat, chords on the off-beat; the second time the herd sings along ──
  const R = S.run;
  kick.set('decay', 0.4, R.bar);
  boom.hit(R.bar, '', 1);
  crash.hit(R.bar, '', 1);
  crash.hit(R.bar + 8, '', 0.9);
  kick.play(K_RUN, R);
  snare.play(S_RUN, R, undefined, { vel: 0.7 });
  chack.play(S_RUN, R);
  clap.play(S_BACK, R, undefined, { vel: 0.8 });
  hat.play(HAT_RUN, R);
  toms.play(FILL_6, R.bar + 7, 1, { vel: 0.8 });
  toms.play(FILL_DOWN, R.end - 1, 1, { vel: 0.9 });
  bass.play(figure(R.bar, R.end, GALLOP_FIG), R);
  sub.play(figure(R.bar, R.end, LONG_FIG), R);
  tuba.play(figure(R.bar, R.end, OOM_FIG, 1), R);
  saws.play(chordsOf(R.bar, R.end), R);
  stab.play(chordsOf(R.bar, R.end).rhythm('..x..x..x..x', { res: 3, gate: 0.4 }), R, undefined, { vel: 0.8 });
  stab.set('mix.gain', -10, R.bar);
  stab.set('mix.gain', -13, R.end);
  const hookA = mel(HOOK_A);
  const hookB = mel(HOOK_B);
  horn.play(hookA, R.bar, 8);
  lead.play(hookA, R.bar, 8);
  trumpet([horn, lead], R.bar + 7 + 5 / 12, R.bar + 7 + 9 / 12, 5);
  horn.play(hookB, R.bar + 8, 8);
  lead.play(hookB, R.bar + 8, 8);
  herd.play(harmonyBelow(hookB, R.bar + 8), R.bar + 8, 8, { vel: 0.85 });
  calf.play(hookB, R.bar + 8, 8, { transpose: 12, vel: 0.7 });
  arp.play(avoid(s.arp(chordsOf(R.bar + 8, R.end), { order: 'up', octaves: 2, res: 3, accent: 'x..' }), R.bar + 8, hookB, R.bar + 8), R.bar + 8, 8);
  trumpet([horn, lead, calf], R.end - 1 + 5 / 12, R.end - 1 + 9 / 12, 7); // D up to A
  trumpet([herd], R.end - 1 + 5 / 12, R.end - 1 + 9 / 12, 5); // and the A under it up to D: an open fifth

  // ── stampede (60-72): the riff under the run; the herd harmonises the call; the bass gallops from the second cell, the arp joins for the third ──
  const X = S.stampede;
  for (let c = 0; c < 3; c++) {
    const b = X.bar + c * 4;
    boom.hit(b, '', c === 0 ? 1 : 0.8);
    crash.hit(b, '', 1);
    cell(b, 'run', { tuba: true, stab: true, hat: true, clank: c > 0 });
    saws.play(s.notes(PAHS, T), b, 4, { vel: c === 0 ? 0.7 : 0.85 });
    if (c > 0) china.play(S_BACK, b, 4, { vel: 0.7 });
  }
  bass.play(s.notes(GALLOPS, T), X.bar + 4, 8);
  arp.play(s.notes(ARPS, T), X.bar + 8, 4);
  call(horn, X.bar + 1, CALL);
  call(herd, X.bar + 1, CALL_LOW);
  call(calf, X.bar + 3, CALL_CALF, { hold: 3.5, rise: 7 });
  // three voices, the D minor triad: a fourth up together is G minor (the fourth degree over the D of the bass)
  call(horn, X.bar + 5, CALL);
  call(herd, X.bar + 5, CALL_LOW);
  call(calf, X.bar + 5, CALL_TOP, { vel: 0.8 });
  call(calf, X.bar + 7, CALL_CALF, { hold: 3.5, rise: 7 });
  // the same chord, each voice by its own interval: D up to A, A up to D, F up to A: it opens into the bare fifth
  call(horn, X.bar + 9, CALL, { rise: 7 });
  call(herd, X.bar + 9, CALL_LOW, { rise: 5 });
  call(calf, X.bar + 9, CALL_TOP, { rise: 4, vel: 0.8 });
  call(horn, X.bar + 11, CALL, { hold: 3.5 });
  call(herd, X.bar + 11, CALL_LOW, { hold: 3.5 });
  toms.play(FILL_6, X.end - 1, 1, { vel: 0.9 });

  // ── outro (72-77): two last stomps in half time; the herd's call rises an octave into the last thud ──
  const O = S.outro;
  kick.set('decay', 0.6, O.bar);
  boom.hit(O.bar, '', 1);
  crash.hit(O.bar, '', 1);
  cell(O.bar, 'stomp', { tuba: true, stab: true, clank: true });
  call(calf, O.bar + 1, CALL_CALF, { hold: 4.5, rise: 7 });
  call(horn, O.bar + 3, CALL, { at: 2, hold: 8, rise: 12, vel: 1, keep: true });
  call(herd, O.bar + 3, CALL_LOW, { at: 2, hold: 8, rise: 12, vel: 1, keep: true });
  call(calf, O.bar + 3, CALL_TOP, { at: 2, hold: 8, rise: 12, vel: 0.9, keep: true });
  const last = O.end - 1;
  kick.hit(last, '', 1);
  snare.hit(last, '', 1);
  toms.note(last, 'D2', 1, 1);
  boom.hit(last, '', 1);
  crash.hit(last, '', 1);
  china.hit(last, '', 0.8);
  riff.note(last, 'D1', 2, 1, FLAG.ACCENT);
  sub.note(last, 'D1', 3.5, 0.9);
  tuba.note(last, 'D2', 2, 1);
  stab.play(s.notes('[D2,A2,D3]!:9 . . .', T), last, 1, { vel: 1 });
  saws.play(s.notes('[D3,A3,D4]:9 . . .', T), last, 1);
});
