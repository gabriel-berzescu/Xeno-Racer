// Blue Hour: melodic dubstep for the album "Xeno-Racer Vol. 1", side B: the tender one. Isvik in winter: packed snow, a frozen lake, a low
// sun, and then the blue hour over snow that gives the light back. 138 BPM in half time, F# major.
//
// THE IDEA: the light changes and nothing moves. The hook never changes a note; the harmony under it is different every time it returns.
// It can do that because it is made of a chain of fifths: bar 1 climbs F# C# G# (two dotted eighths and a long note, the ninth left
// hanging), bar 5 climbs the next links, G# D# A#. Those five notes are the F# major pentatonic, which has no semitone in it, so a dozen
// chords can hold the hook. The answers fall through the same five notes on the same rhythm, an eighth later, onto the snare:
//   F#4 C#5 G#5 - | . F#5 D#5 C#5 - | F#4 C#5 G#5 - | . A#5 G#5 D#5 - | G#4 D#5 A#5 - | . C#6 A#5 G#5 - | F#4 C#5 G#5 - | . A#5 G#5 F#5 -
// The peak (C#6) is in bar 6; the last bar comes home 3 2 1. An ostinato on the hook's first three notes (F#3 C#4 G#4, the same dotted
// rhythm twice a bar, a muted pluck) runs under almost everything: it is the pulse of the quiet places and the thing that does not move.
// The delay is a dotted eighth, the hook's own step, so the three rising notes pile up into one chord of fifths.
//
// The lights, one chord a bar. Every chord is voiced open; the dominant is always suspended (no E# under the hook's F#):
//   low sun (intro, verse)      F#     F#     B      B      | D#m    C#sus2 B      F#       the major tonic, a plagal close
//   long shadows (drop 1)       D#m    B      F#     C#sus2 | D#m    B      G#m7   C#sus4   the same hook heard from the relative minor
//   blue hour (break)           B      B      F#/A#  F#/A#  | G#m9   G#m9   D      C#sus4   from the fourth degree, the bass sinking
//   the snow answers (drop 2)   B      C#sus4 D#m    F#/A#  | B      C#sus2 G#m7   C#sus4   a rising bass; the second time it ends D, E
//   four lights (bridge)        F#     F#     D#m11  D#m11  | B6/9   B6/9   D      D        one chord held over a bass that moves
//   home (finale)               F#     D#m    B      F#/A#  | G#/B#  C#sus2 D#m    B        the tonic under a drop at last (then B, F#)
// D and E, borrowed from F# minor, are the blue chords, and under this hook they are lydian: its F# C# G# are the third, the seventh and
// the raised fourth of D (Dmaj7#11), its A# G# D# the raised fourth, the third and the seventh of E. In the bridge the pad shows the idea
// plainly: three notes held for eight bars over the basses F#, D#, B and D, and one voice that slips a semitone, A# to A, when the bass
// reaches D. There the hook's answer bends once, D# to E: the only note of the hook that ever changes.
//
// The cold light of the title is the raised fourth, B# over F# (written C). It comes late: the sparkle (seeded bell grace notes on three
// channels across the stereo field) plays it from the break on (B# over F#, E# over B, inside the triad a tone above the root); build 2
// walks the chain to its end (F# C# G#, G# D# A#, A# E# B#); the bass plays it once (G#/B#, the lydian second degree, the fifth bar of the
// finale, where the hook climbs G# D# A#); the outro walks the chain once more over an F# pedal, and the last chord is the whole chain
// rolled upwards, seven fifths from F#2 to B#5: the F# lydian scale.
//
// The verse has a theme of its own (the tread: even half notes and quarters, steps and thirds, on a breathy voice), answered in its long
// bars by the hook's falling bars on the electric piano; the break gives the tread to a bell (its seventh bar bent to E over the first D
// chord), then the hook to the piano over a hummed line that slips the same semitone. The drops are warm more than huge: chords that
// breathe on every beat (fx.pump), a soft growl that says "wow" in half notes (drop 1) and one that talks (drop 2, the finale) over a
// deep sub, the hook on a lead that is glass more than saw; in the second eights the lead is doubled a fourth below (the chain again).
//
// Form (bars): intro 0-8 (the hook on the piano, a heartbeat from bar 4), verse 8-16, build 16-24 (the hook's first bar, closer and
// closer), drop 24-40, break 40-56, build2 56-64, drop2 64-80, bridge 80-88, finale 88-104 (the last answer rises to F#6, the highest
// note of the melody), outro 104-112 and the last chord left to ring.
// Clashes meant: none. CLASH=1 and CLASH=2 are clean.
//
// Probe:  ALBUM=1 ONLY=blue-hour AUTOTRIM=1 SPEC=1 CLASH=1 npx vitest run tests/probes/album-render.test.ts
import { defineTrack, fx, midiToName } from '../song';
import type { DrumOpts, GrowlOpts, Pattern, Song, SynthOpts } from '../song';

// ── patches ──────────────────────────────────────────────────────────────────────────────────────────────────────────

/** The frost piano: an electric piano (one FM pair that is bright for a moment), a soft triangle body and a faint glass tine two octaves up. */
const FROST: SynthOpts = {
  layers: [
    { wave: 'fm', level: 1 },
    { wave: 'tri', unison: 2, detune: 0.7, level: 0.26 },
    { wave: 'sine', octave: 2, level: 0.08 },
  ],
  fmRatio: 1, fmIndex: 2.4, fmDecay: 0.5, fmSustain: 0.1, fmFeedback: 0.05,
  filter: 'lp', cutoff: 4800, res: 0.05, envAmt: 1.2, fAttack: 0.001, fDecay: 0.4, fSustain: 0.3, fRelease: 0.6, keytrack: 0.7, velFilter: 0.9,
  attack: 0.002, decay: 4.5, sustain: 0, release: 1.2, velAmp: 0.75,
  unisonDetune: 5, spread: 0.6, voices: 14,
  click: 0.16, clickTone: 3000, clickDecay: 0.004,
};

/** The drop's voice: glass more than saw. An FM pair at the octave that rings like a bell at the start of every note and settles into a
 *  clear tone, three quiet saws for an edge that carries over engines, a triangle an octave up. Mono, every note struck anew. */
const GLASS: SynthOpts = {
  mode: 'mono', voices: 1,
  layers: [
    { wave: 'fm', level: 1, phase: 'free' },
    { wave: 'saw', unison: 3, detune: 0.8, level: 0.4, phase: 'free' },
    { wave: 'tri', octave: 1, level: 0.2, phase: 'free' },
  ],
  fmRatio: 2, fmIndex: 2.6, fmDecay: 0.5, fmSustain: 0.3,
  filter: 'lp', cutoff: 3800, res: 0.1, envAmt: 1, fAttack: 0.003, fDecay: 0.5, fSustain: 0.5, keytrack: 0.6,
  attack: 0.006, decay: 0.9, sustain: 0.75, release: 0.6,
  vibDepth: 14, vibRate: 5, vibDelay: 0.45,
  unisonDetune: 14, spread: 0.7,
  click: 0.12, clickTone: 4500, clickDecay: 0.004,
};

/** The verse's voice: breath on glass. A nearly pure FM tone with a little air, a slow attack and a late vibrato; it glides only where
 *  two notes touch. */
const BREATH: SynthOpts = {
  mode: 'legato', voices: 1, glideMode: 'fingered',
  layers: [
    { wave: 'fm', level: 1, phase: 'free' },
    { wave: 'sine', octave: 1, level: 0.1, phase: 'free' },
    { wave: 'noise', level: 0.05 },
  ],
  fmRatio: 1, fmIndex: 0.9, fmDecay: 0.9, fmSustain: 0.55,
  filter: 'lp', cutoff: 3400, res: 0.06, envAmt: 0.5, fAttack: 0.06, fDecay: 0.8, fSustain: 0.6, keytrack: 0.5,
  attack: 0.05, decay: 0.8, sustain: 0.85, release: 0.6,
  glide: 0.07, vibDepth: 13, vibRate: 4.7, vibDelay: 0.5,
};

/** A bell of ice: an inharmonic FM pair with a long ring, over a plain sine that keeps the pitch clear while the strike clangs. */
const BELL: SynthOpts = {
  layers: [{ wave: 'fm', level: 1 }, { wave: 'sine', level: 0.35 }, { wave: 'sine', octave: 1, level: 0.1 }],
  fmRatio: 3.5, fmIndex: 2.2, fmDecay: 0.7, fmSustain: 0.04,
  filter: 'off', attack: 0.002, decay: 2.6, sustain: 0, release: 1.4, velAmp: 0.7, mono: true, voices: 10,
};

/** The sparkle: a short, nearly pure ping (odd harmonics for a moment, then a sine) with a tick of ice at its start. */
const SPARK: SynthOpts = {
  layers: [{ wave: 'fm', level: 1 }],
  fmRatio: 2, fmIndex: 1.3, fmDecay: 0.12, fmSustain: 0,
  filter: 'off', attack: 0.001, decay: 0.7, sustain: 0, release: 0.7, velAmp: 0.8, mono: true, voices: 6,
  click: 0.25, clickTone: 6500, clickDecay: 0.003, clickKeytrack: 0,
};

/** The ostinato: a muted pluck, the tyres' tread. A triangle and two quiet saws behind a filter that snaps shut. */
const TREAD: SynthOpts = {
  layers: [{ wave: 'tri', level: 1 }, { wave: 'saw', unison: 2, detune: 0.6, level: 0.35 }],
  filter: 'lp', cutoff: 1000, res: 0.12, envAmt: 2.2, fAttack: 0.001, fDecay: 0.14, fSustain: 0.05, keytrack: 0.7,
  attack: 0.002, decay: 0.3, sustain: 0, release: 0.2, unisonDetune: 8, spread: 0.6, voices: 8,
  click: 0.2, clickTone: 2500, clickDecay: 0.004,
};

/** The drop's chords: five saws and a quiet octave, darker and slower than the supersaw staple, made to breathe under a pump. */
const AURORA: SynthOpts = {
  layers: [{ wave: 'saw', unison: 5, detune: 1 }, { wave: 'saw', unison: 2, detune: 0.5, octave: 1, level: 0.2 }],
  filter: 'lp', cutoff: 3000, res: 0.08, envAmt: 0.9, fAttack: 0.05, fDecay: 0.8, fSustain: 0.5, fRelease: 0.6, keytrack: 0.5,
  attack: 0.02, decay: 0.8, sustain: 0.85, release: 0.6, unisonDetune: 18, spread: 1, voices: 10, drive: 2,
};

/** The sky: four slow saws and a triangle shimmer an octave up, dark, breathing on a two-bar LFO. */
const SKY: SynthOpts = {
  layers: [{ wave: 'saw', unison: 4, detune: 1 }, { wave: 'tri', octave: 1, unison: 2, detune: 0.6, level: 0.25 }],
  filter: 'lp', cutoff: 1500, res: 0.1, envAmt: 0.6, fAttack: 1.2, fDecay: 2.2, fSustain: 0.6, fRelease: 1.8, keytrack: 0.4,
  attack: 0.9, decay: 1.5, sustain: 0.9, release: 1.8, unisonDetune: 14, spread: 1, voices: 10,
  mods: [{ src: 'lfo1', dst: 'cutoff', amount: 0.3 }], lfo1Rate: 0.125,
};

/** The soft growl of drop 1: a slow, round "wow" (the vowels O to A on a half-note wobble), little drive, wide above its lows. */
const HUM: GrowlOpts = {
  preset: 'yoi', sub: 0, lfoRate: 0.5, lfoPhase: 0.75, vowel: 3, lfoVowel: 2.2, formant: 0.8, fmMix: 0.35, fmIndex: 2.4, lfoFm: 1.6,
  cutoff: 520, lfoDepth: 2.2, drive: 10, fold: 0.05, clip: 3, tone: 5000, attack: 0.02, release: 0.12, width: 0.7,
};

/** The talking growl of drop 2 and the finale: the same voice with more to say (a wider sweep of vowels, a brighter top, a scoop into each word). */
const TALK: GrowlOpts = {
  preset: 'yoi', sub: 0, lfoRate: 0.5, lfoPhase: 0.75, vowel: 1.2, lfoVowel: 2.8, formant: 0.85, fmMix: 0.42, fmIndex: 3.6, lfoFm: 2.2,
  cutoff: 800, lfoDepth: 2.6, drive: 15, fold: 0.15, clip: 4, tone: 8000, attack: 0.01, release: 0.08, width: 0.8, pEnv: -4, pEnvTime: 0.1,
};

const KICK: DrumOpts = { preset: 'punchy-kick', pitch: 48, decay: 0.36, click: 0.25, tail: 0.1 }; // deeper and rounder than the preset
const SNARE: DrumOpts = { preset: 'trap-snare', tune: 185, body: 0.7, noiseTone: 4200, noiseDecay: 0.24, snap: 0.6, tail: 0.2 }; // lower, softer
/** Snow under the tyres: a snare with no body, a short burst of wide, low noise. */
const CRUNCH: DrumOpts = { preset: 'tight-snare', body: 0, noise: 1, noiseTone: 2400, noiseQ: 0.5, noiseDecay: 0.06, snap: 0.15, drive: 12 };

// ── harmony ──────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Hand-voiced chords, F#3 to A#4, under the hook. F#, D#m11 and B6/9 are one voicing over three basses; D lydian is that voicing with
 *  one note a semitone lower (A# to A), E lydian the same shape a tone up. No chord has an E# (the hook's F#) or a low B# (its C#). */
const V: Record<string, string[]> = {
  'F#': ['F#3', 'A#3', 'C#4', 'G#4'], // add9
  'F#/A#': ['F#3', 'A#3', 'C#4', 'G#4'],
  'D#m': ['F#3', 'A#3', 'D#4', 'G#4'], // m11 without its seventh
  'D#m11': ['F#3', 'A#3', 'C#4', 'G#4'], // the F# voicing over D# (the bridge)
  B: ['F#3', 'A#3', 'C#4', 'D#4'], // maj9, rootless
  'B6/9': ['F#3', 'A#3', 'C#4', 'G#4'], // the F# voicing over B (the bridge)
  'C#sus2': ['G#3', 'C#4', 'D#4', 'G#4'],
  'C#sus4': ['G#3', 'C#4', 'F#4', 'G#4'],
  'G#m9': ['G#3', 'B3', 'D#4', 'A#4'],
  'G#m7': ['G#3', 'B3', 'D#4', 'F#4'],
  'A#m9': ['A#3', 'C#4', 'F4', 'G#4'], // F = E#; the hook's last climb puts the ninth (B#) on top
  D: ['F#3', 'A3', 'C#4', 'G#4'], // Dmaj7#11: third, fifth, seventh, raised fourth
  E: ['G#3', 'B3', 'D#4', 'A#4'], // Emaj7#11
  'G#/B#': ['G#3', 'C4', 'D#4', 'A#4'], // C = B#: the lydian second degree, add9
  'G#/F#': ['G#3', 'C4', 'D#4', 'A#4'], // the same chord over the tonic (the outro)
  'F#lyd': ['A#3', 'C4', 'F4', 'G#4'], // F#maj9#11 without root and fifth (the outro)
};
/** The bass note of each chord (the sub and the growls), F#1 to E2. */
const ROOT: Record<string, number> = {
  'F#': 30, 'F#/A#': 34, 'D#m': 39, 'D#m11': 39, B: 35, 'B6/9': 35, 'C#sus2': 37, 'C#sus4': 37, 'G#m9': 32, 'G#m7': 32, 'A#m9': 34, D: 38, E: 40,
  'G#/B#': 36, 'G#/F#': 30, 'F#lyd': 30,
};
/** The piano's left hand: the bass note and a fifth (or what the chord has there) above it. */
const LH: Record<string, string[]> = {
  'F#': ['F#2', 'C#3'], 'F#/A#': ['A#2', 'F#3'], 'D#m': ['D#3', 'A#3'], 'D#m11': ['D#3', 'A#3'], B: ['B2', 'F#3'], 'B6/9': ['B2', 'F#3'],
  'C#sus2': ['C#3', 'G#3'], 'C#sus4': ['C#3', 'G#3'], 'G#m9': ['G#2', 'D#3'], 'G#m7': ['G#2', 'D#3'], 'A#m9': ['A#2', 'F3'], D: ['D3', 'A3'], E: ['E3', 'B3'],
  'G#/B#': ['C3', 'G#3'], 'G#/F#': ['F#2', 'F#3'], 'F#lyd': ['F#2', 'F#3'],
};
/** The sparkle's notes over each chord in plain light (MIDI, F#6 to D#7): chord tones and ninths, all from the pentatonic. */
const GLINT: Record<string, number[]> = {
  'F#': [90, 92, 94, 97], 'F#/A#': [90, 92, 94, 97], 'D#m': [90, 94, 97, 99], 'D#m11': [90, 94, 97, 99], B: [90, 94, 97, 99], 'B6/9': [90, 94, 97, 99],
  'C#sus2': [90, 92, 97, 99], 'C#sus4': [90, 92, 97, 99], 'G#m9': [90, 92, 94, 99], 'G#m7': [90, 92, 94, 99], 'A#m9': [89, 92, 94, 96],
  D: [88, 90, 92, 97], E: [90, 92, 94, 99], 'G#/B#': [92, 94, 96, 99], 'G#/F#': [92, 94, 96, 99], 'F#lyd': [89, 92, 94, 96],
};
/** The sparkle in cold light: over the major chords the raised fourth (B# over F#, E# over B) inside the triad a tone above the root; over
 *  D#m its ninth, E#. */
const COLD: Record<string, number[]> = {
  'F#': [92, 94, 96, 99], 'F#/A#': [92, 94, 96, 99], B: [92, 97, 99, 101], 'B6/9': [92, 97, 99, 101], 'D#m': [89, 92, 94, 97], 'D#m11': [89, 92, 94, 97],
};

// one chord a bar
const SUN = ['F#', 'F#', 'B', 'B', 'D#m', 'C#sus2', 'B', 'F#'];
const SHADOW = ['D#m', 'B', 'F#', 'C#sus2', 'D#m', 'B', 'G#m7', 'C#sus4'];
const SHADOW_B = ['D#m', 'B', 'F#/A#', 'C#sus2', 'D#m', 'B', 'G#m7', 'C#sus4']; // the second eight: the bass steps B A# under the third bar
const BLUE = ['B', 'B', 'F#/A#', 'F#/A#', 'G#m9', 'G#m9', 'D', 'C#sus4'];
const ANSWER_A = ['B', 'C#sus4', 'D#m', 'F#/A#', 'B', 'C#sus2', 'G#m7', 'C#sus4'];
const ANSWER_B = ['B', 'C#sus4', 'D#m', 'F#/A#', 'B', 'C#sus2', 'D', 'E'];
const FOUR = ['F#', 'F#', 'D#m11', 'D#m11', 'B6/9', 'B6/9', 'D', 'D'];
const HOME_A = ['F#', 'D#m', 'B', 'F#/A#', 'G#/B#', 'C#sus2', 'D#m', 'B'];
const HOME_B = ['F#', 'D#m', 'B', 'F#/A#', 'G#/B#', 'C#sus2', 'B', 'F#'];
const RISE_1 = ['B', 'B', 'C#sus4', 'C#sus4', 'B', 'B', 'C#sus4', 'C#sus4']; // build 1: IV and V; the drop lands on vi
const RISE_2 = ['F#', 'F#', 'G#m9', 'G#m9', 'A#m9', 'A#m9', 'A#m9', 'A#m9']; // build 2: the bass climbs F# G# A# to the drop's B
const LAST = ['F#', 'F#', 'G#/F#', 'G#/F#', 'F#lyd', 'F#lyd', 'F#lyd', 'F#lyd']; // the outro: F# lydian over a pedal

/**
 * A progression on a 16-step rhythm per bar (one for every bar, or a list that cycles): a letter strikes (upper case accents), '-' holds,
 * '.' rests. `pick` turns the chord and the letter into what is played (a voicing, a root, a riff note).
 */
function onRhythm(names: readonly string[], rhythm: string | readonly string[], pick: (chord: string, ch: string) => string): string {
  return names
    .map((c, i) => {
      const r = (typeof rhythm === 'string' ? rhythm : rhythm[i % rhythm.length]).replace(/[\s|]/g, '');
      if (r.length !== 16) throw new Error(`rhythm "${r}" is not 16 steps`);
      const out: string[] = [];
      let k = 0;
      while (k < 16) {
        const ch = r[k];
        if (ch === '.' || ch === '-') {
          out.push('.');
          k++;
          continue;
        }
        let n = 1;
        while (k + n < 16 && r[k + n] === '-') n++;
        out.push(`${pick(c, ch.toLowerCase())}${ch !== ch.toLowerCase() ? '!' : ''}:${n}`);
        k += n;
      }
      return out.join(' ');
    })
    .join(' | ');
}
const chordOf = (c: string): string => `[${V[c].join(',')}]`;
const lhOf = (c: string): string => `[${LH[c].join(',')}]`;
const rootOf = (c: string): string => midiToName(ROOT[c]);
/** A bass riff: x the bass note, o its octave, f the fifth above it (over a first inversion the sixth: the chord's root, not a wrong E#). */
const riffNote = (c: string, ch: string): string => midiToName(ROOT[c] + ({ x: 0, o: 12, f: c === 'F#/A#' || c === 'G#/B#' ? 8 : 7 } as Record<string, number>)[ch]);

/** Held chords for the pad: bars that share a voicing are one long chord, so the pad does not move when only the bass does. */
function held(s: Song, names: readonly string[], vel: number): Pattern {
  const b = s.pattern(names.length);
  let i = 0;
  while (i < names.length) {
    let n = 1;
    while (i + n < names.length && V[names[i + n]].join() === V[names[i]].join()) n++;
    b.chord(i * 4, V[names[i]], n * 4 - 0.1, vel);
    i += n;
  }
  return b.done();
}

/** The three links of the chain that the ostinato and the hook's rising bar can stand on: F# C# G#, G# D# A#, A# E# B#. */
const LINKS = [['F#3', 'C#4', 'G#4'], ['G#3', 'D#4', 'A#4'], ['A#3', 'F4', 'C5']];
/** Which link a chord takes: the first wherever it fits; the second over the lydian II (its B# would rub on C#), the third over A#m and F# lydian. */
const LINK: Record<string, number> = { 'G#/B#': 1, 'G#/F#': 1, 'A#m9': 2, 'F#lyd': 2 };
/** The ostinato: low, middle, top, middle, top, middle on steps 0 3 6 8 11 14 (the hook's dotted rhythm, twice a bar). */
function ostinato(s: Song, names: readonly string[], vel: number, links?: readonly number[]): Pattern {
  const b = s.pattern(names.length);
  const steps = [0, 3, 6, 8, 11, 14];
  const order = [0, 1, 2, 1, 2, 1];
  names.forEach((c, i) => {
    const link = LINKS[links ? links[i] : (LINK[c] ?? 0)];
    steps.forEach((st, k) => b.note(i * 4 + st / 4, link[order[k]], 0.5, vel * (k === 0 ? 1 : k === 2 ? 0.9 : 0.75)));
  });
  return b.done();
}

/**
 * The sparkle: for every bar up to three grace notes (and now and then a second one a sixteenth later) from the chord's notes, at seeded
 * places in the bar, each on one of three channels (left, right, a little right of centre). `density` is the chance of each of the
 * first two notes.
 */
function sparkle(s: Song, seed: string, names: readonly string[], cold: boolean, density: number): Pattern[] {
  const rng = s.rng.fork(`sparkle:${seed}`);
  const b = [s.pattern(names.length), s.pattern(names.length), s.pattern(names.length)];
  const slots = [3, 5, 6, 7, 9, 10, 11, 12, 13];
  names.forEach((c, i) => {
    const pool = (cold ? COLD[c] : undefined) ?? GLINT[c];
    const count = (rng.next() < density ? 1 : 0) + (rng.next() < density ? 1 : 0) + (rng.next() < density * 0.4 ? 1 : 0);
    const used = new Set<number>();
    for (let k = 0; k < count; k++) {
      const step = rng.pick(slots);
      const note = rng.pick(pool);
      const vel = rng.range(0.4, 0.7);
      const ch = rng.int(3);
      const twin = rng.next() < 0.3;
      const other = rng.pick(pool);
      if (used.has(step) || used.has(step + 1)) continue;
      used.add(step);
      b[ch].note(i * 4 + step / 4, note, 0.4, vel);
      if (twin && other !== note && step < 13) {
        used.add(step + 1);
        b[(ch + 1) % 3].note(i * 4 + (step + 1) / 4, other, 0.4, vel * 0.8);
      }
    }
  });
  return b.map((x) => x.done());
}

// ── melodies ─────────────────────────────────────────────────────────────────────────────────────────────────────────

const REST = '. . . . . . . . . . . . . . . .';
// the hook's bars: three rising bars (the links of the chain) and four falling answers
const X = 'F#4:3 C#5:3 G#5:10';
const X1 = 'G#4:3 D#5:3 A#5:10';
const X2 = 'A#4:3 F5:3 C6:10'; // A# E# B#: the end of the chain (build 2 and the outro)
const Y1 = '. . F#5:3 D#5:3 C#5:8';
const Y2 = '. . A#5:3 G#5:3 D#5:8';
const Y3 = '. . C#6!:3 A#5:3 G#5:8'; // the peak
const Y4 = '. . A#5:3 G#5:3 F#5:8'; // home: 3 2 1
const Y5 = '. . A#5:3 C#6:3 F#6!:8'; // the last answer of all rises to the high tonic
const Y1_BLUE = '. . F#5:3 E5:3 C#5:8'; // the bridge, over D: the answer's D# bent to E
const bars = (...b: string[]): string => b.join(' | ');
const HOOK = bars(X, Y1, X, Y2, X1, Y3, X, Y4);
const XN = 'F#4:3 C#5:3 G#5:6 A#5:2 G#5:2'; // the second eights: the hanging ninth flicks up to the third and back
const HOOK_B = bars(X, Y1, XN, Y2, X1, Y3, X, Y4);
const HOOK_LAST = bars(X, Y1, XN, Y2, X1, Y3, X, Y5);
// the harmony: mostly a fourth below the hook (the chain again, one link down), a third where the fourth would leave the chord
const HX = 'C#4:3 G#4:3 D#5:10';
const HX_D = 'C#4:3 F#4:3 E5:10'; // under the hook's F# C# G# over D: seventh, third, ninth
const HX1 = 'D#4:3 A#4:3 D#5:10';
const HY1 = '. . D#5:3 A#4:3 G#4:8';
const HY2 = '. . F#5:3 D#5:3 A#4:8';
const HY3 = '. . G#5:3 F#5:3 D#5:8';
const HY4 = '. . F#5:3 D#5:3 C#5:8';
const HARM = bars(HX, HY1, HX, HY2, HX1, HY3, HX, HY4);
const HARM_BLUE = bars(HX, HY1, HX, HY2, HX1, HY3, HX_D, HY4); // drop 2's second eight ends on D and E
// the tread, the verse's theme over the low sun: even notes, steps and thirds, a peak on G#5 in its sixth bar
const TREAD_A = ['A#4:8 C#5:4 A#4:4', 'G#4:10 . . F#4:4', 'D#5:8 F#5:4 D#5:4', 'C#5:12 . . . .', 'A#4:4 C#5:4 D#5:8', 'G#5:8 F#5:4 D#5:4'];
const TREAD_SONG = bars(...TREAD_A, 'C#5:8 D#5:4 C#5:4', 'A#4:12 . . . .');
const TREAD_BLUE = bars(...TREAD_A, 'C#5:8 E5:4 C#5:4', 'G#4:12 . . . .'); // the break: its seventh bar bent to E over D, its end left open
// the verse's answers on the piano: the hook's falling bars in their own places (2, 4 and 8)
const VERSE_ANSWERS = bars(REST, Y1, REST, Y2, REST, REST, REST, Y4);
// build 1: the hook's first bar, alone, then closer and closer; the last beat is silence
const TEASE_1 = bars(X, REST, X, REST, X, X, 'F#4:2 C#5:2 G#5:4 F#4:2 C#5:2 G#5:4', 'F#4 C#5 G#5:2 F#4 C#5 G#5:2 F#4 C#5 G#5:2 . . . .');
// build 2: the chain walked to its end, each link echoed an octave up by the bell
const TEASE_2 = bars(X, REST, X1, REST, X2, REST, 'A#4:2 F5:2 C6:4 A#4:2 F5:2 C6:4', 'C6:12 . . . .');
const TEASE_2_BELL = bars(REST, X, REST, X1, REST, X2, REST, REST);

// ── rhythms (16 steps a bar) ───────────────────────────────────────────────────────────────────────────────────────────
const HELD = 'x---------------';
const LILT = 'x--x--x-x--x--x-'; // the ostinato's rhythm, for the chords of the second eights
const SUB_DROP = 'x-------..x-----'; // steps 8 and 9 are the snare's
// the growls leave steps 8 and 9 to the snare too
const HUM_1 = ['x-------..x-----', 'x-------..o-----'];
const HUM_2 = ['x-------..x--o--', 'x--x----..o-----'];
const TALK_1 = ['x-----x-..o-----', 'x-------..x-o-f-'];
const TALK_2 = ['x--x--x-..o--x--', 'x-------..o-x-f-'];
const HOME_1 = ['x--x--x-..x--o--', 'x-------..o--x--'];
const HOME_2 = ['x--x--x-..o--x--', 'x--x--o-..x-o-f-'];
const KICK_DROP = 'X.........x..... | X.....x...x.....';
const KICK_SOFT = 'X.........x..... | X...............';

export default defineTrack({ id: 'blue-hour', title: 'Blue Hour', genre: 'Melodic dubstep', bpm: 138, bars: 112, tail: 5, album: 1, side: 'B', track: 4 }, (s) => {
  s.key('F#', 'major');
  const S = s.sections({ intro: 8, verse: 8, build: 8, drop: 16, break: 16, build2: 8, drop2: 16, bridge: 8, finale: 16, outro: 8 });

  const music = s.bus('music', {}); // chords, pad, piano, ostinato: one filter for the transitions

  // ── drums ──
  const kick = s.kick(KICK, { gain: -4 });
  const snare = s.snare(SNARE, { gain: -6, reverb: 0.34 });
  const clap = s.clap('big-clap', { gain: -11, reverb: 0.35, pan: 0.06 });
  const rim = s.perc('rim', { name: 'rim', gain: -9, reverb: 0.4, pan: -0.08 });
  const roll = s.snare('tight-snare', { name: 'roll', gain: -13, reverb: 0.25 });
  const crunch = s.snare(CRUNCH, { name: 'crunch', gain: -15, pan: -0.2, hp: 500 });
  const hat = s.hat('tight-hat', { gain: -10, pan: 0.18 });
  const ride = s.cymbal('ride', { name: 'ride', gain: -18, pan: 0.25 });
  const crash = s.cymbal('crash-dark', { name: 'crash', gain: -12, reverb: 0.2 });
  const swell = s.cymbal('reverse-crash', { name: 'swell', gain: -14 });
  // ── bass ──
  const sub = s.sub({ preset: 'sub-sine', harmonics: 0.3 }, { gain: -8, duck: 0.9 });
  const hum = s.growl(HUM, { name: 'hum', gain: -6, duck: 0.7, hp: 60 });
  const talk = s.growl(TALK, { name: 'talk', gain: -6, duck: 0.7, hp: 60 });
  // ── harmony and melody ──
  // the chords breathe on every beat (the pump) and give way a little to the kick
  const chords = s.synth(AURORA, { name: 'chords', gain: -7, duck: 0.35, reverb: 0.3, hp: 150, width: 1.2, bus: 'music', fx: [fx.pump({ pattern: 'x...x...x...x...', depth: 0, release: 0.3, curve: 1.5 })] });
  const pad = s.synth(SKY, { name: 'pad', gain: -14, duck: 0.5, reverb: 0.45, hp: 140, fx: [fx.chorus()], bus: 'music' });
  const keys = s.synth(FROST, { name: 'keys', gain: -5, reverb: 0.35, delay: 0.22, bus: 'music' });
  const ost = s.synth(TREAD, { name: 'ost', gain: -3, reverb: 0.2, delay: 0.3, duck: 0.3, bus: 'music' });
  const lead = s.synth(GLASS, { name: 'lead', gain: -3.5, reverb: 0.32, delay: 0.26, duck: 0.2 });
  const harm = s.synth(GLASS, { name: 'harm', gain: -12, reverb: 0.32, delay: 0.2, duck: 0.2, pan: -0.2 });
  const voice = s.synth(BREATH, { name: 'voice', gain: -4, reverb: 0.4, delay: 0.25, duck: 0.2, pan: 0.1 });
  const bell = s.synth(BELL, { name: 'bell', gain: -5, reverb: 0.45, delay: 0.4 });
  const sparks = [
    s.synth(SPARK, { name: 'sparkL', gain: -6, pan: -0.75, reverb: 0.5, delay: 0.45 }),
    s.synth(SPARK, { name: 'sparkR', gain: -6, pan: 0.75, reverb: 0.5, delay: 0.45 }),
    s.synth(SPARK, { name: 'sparkC', gain: -6, pan: 0.2, reverb: 0.5, delay: 0.45 }),
  ];
  // ── transitions ──
  const riser = s.riser('riser', { gain: -17 });
  const wash = s.riser('noise-wash', { name: 'wash', gain: -19 });
  const down = s.riser('downlifter', { name: 'down', gain: -15, reverb: 0.3 });
  const boom = s.impact('impact-deep', { name: 'boom', gain: -6, reverb: 0.3 });

  // ── patterns ──
  const hook = s.notes(HOOK);
  const back = s.hits('........X.......');
  const heart = s.hits('X...............');
  const four = s.hits('X...x...X...x...');
  const eights = s.hits('x.x.x.x.x.x.x.x.');
  const twoFour = s.hits('....X.......X...');
  const hatsOff = s.hits('..x...x...x...x.');
  const hats16 = s.hits('x.xgx.xgx.xgx.xg | x.xgx.xgxgxgx.xx');
  const crunchP = s.hits('g..x..x.g..x..x.'); // on the ostinato's steps
  const fillEnd = s.hits('............x.xX');
  const roll8 = s.hits('3.3.3.3.4.4.4.4. | 5.5.5.5.6.6.6.6.');
  const roll16 = s.hits('6666777777888888');
  const roll32 = s.hits('999999999999999999999999........', { res: 8 }); // the last beat is the breath before the drop
  const lh = (names: readonly string[]): Pattern => s.notes(onRhythm(names, 'x-------x-------', lhOf));
  const subHeld = (names: readonly string[]): Pattern => s.notes(onRhythm(names, HELD, rootOf));
  const glints = (seed: string, names: readonly string[], at: number, cold: boolean, density: number, vel = 1): void => {
    sparkle(s, seed, names, cold, density).forEach((p, i) => sparks[i].play(p, at, names.length, { vel }));
  };

  // ── a build: the chords struck faster and faster, a four-on-the-floor that thins the low end, a roll, a riser, the last beat silent ──
  const build = (at: number, prog: readonly string[], links?: readonly number[]): void => {
    chords.play(s.notes(onRhythm(prog.slice(0, 4), 'x---x---x---x---', chordOf)), at, 4, { vel: 0.65 });
    chords.play(s.notes(onRhythm(prog.slice(4, 6), 'x-x-x-x-x-x-x-x-', chordOf)), at + 4, 2, { vel: 0.68 });
    chords.play(s.notes(onRhythm(prog.slice(6), ['xxxxxxxxxxxxxxxx', 'xxxxxxxxxxxx....'], chordOf)), at + 6, 2, { vel: 0.7 });
    chords.auto('mix.hp', [[at, 160], [at + 7.75, 900, 'exp'], [at + 8, 150, 'step']]);
    pad.play(held(s, prog, 0.7), at, 7.75);
    ost.play(ostinato(s, prog, 0.65, links), at, 7.75);
    sub.play(subHeld(prog), at, 6);
    kick.play(four, at, 6, { vel: 0.68 });
    kick.play(eights, at + 6, 1, { vel: 0.7 });
    kick.auto('mix.hp', [[at, 20], [at, 180, 'step'], [at + 8, 20, 'step']]);
    clap.play(twoFour, at, 6, { vel: 0.55 });
    hat.play(eights, at, 6, { vel: 0.5 });
    roll.play(roll8, at + 4, 2, { vel: 0.6 });
    roll.play(roll16, at + 6, 1, { vel: 0.6 });
    roll.play(roll32, at + 7, 1, { vel: 0.62 });
    roll.auto('tune', [[at + 4, 190], [at + 7.75, 360, 'exp'], [at + 8, 200, 'step']]);
    riser.hit(at, '', 1, 0, 31);
    wash.hit(at + 4, '', 1, 0, 15);
    swell.note(at + 7, 'A3', 4, 1);
    music.auto('mix.lp', [[at, 2400], [at + 7.75, 20000, 'exp']]);
  };

  // ── a drop: half-time drums, the sub and a growl on the roots, the chords under the pump, the hook; two eights ──
  type Ch = typeof hum;
  interface Drop { progA: readonly string[]; progB: readonly string[]; growlA: [Ch, readonly string[]]; growlB: [Ch, readonly string[]]; melA: string; melB: string; seed: string; cold: boolean }
  const drop = (at: number, d: Drop): void => {
    boom.hit(at, '', 1);
    crash.hit(at, '', 0.9);
    crash.hit(at + 8, '', 0.7);
    kick.play(s.hits(KICK_DROP), at, 16);
    snare.play(back, at, 16);
    clap.play(back, at, 16);
    hat.play(eights, at, 8, { vel: 0.6 });
    hat.play(hats16, at + 8, 8, { vel: 0.7 });
    crunch.play(crunchP, at, 16, { vel: 0.85 });
    roll.play(fillEnd, at + 7, 1, { vel: 0.65 });
    roll.play(fillEnd, at + 15, 1, { vel: 0.7 });
    sub.play(s.notes(onRhythm([...d.progA, ...d.progB], SUB_DROP, rootOf)), at, 16);
    d.growlA[0].play(s.notes(onRhythm(d.progA, d.growlA[1], riffNote)), at, 8);
    d.growlB[0].play(s.notes(onRhythm(d.progB, d.growlB[1], riffNote)), at + 8, 8);
    chords.play(s.notes(onRhythm(d.progA, HELD, chordOf)), at, 8);
    chords.play(s.notes(onRhythm(d.progB, LILT, chordOf)), at + 8, 8, { vel: 0.85 });
    lead.play(s.notes(d.melA), at, 8);
    lead.play(s.notes(d.melB), at + 8, 8);
    lead.auto('mix.delay', [[at + 15.5, 0.26], [at + 15.5, 0.7, 'step'], [at + 16, 0.26, 'step']]); // a delay throw on the last answer's last note
    ost.play(ostinato(s, d.progB, 0.55), at + 8, 8, { transpose: 12 }); // the ostinato an octave up, in the hook's own register
    glints(`${d.seed}a`, d.progA, at, d.cold, 0.55);
    glints(`${d.seed}b`, d.progB, at + 8, d.cold, 0.7);
  };

  // ── intro: the hook on the frost piano over the low sun, the ostinato from the first bar, a heartbeat from the fifth ──
  pad.play(held(s, SUN, 0.75), S.intro);
  pad.auto('cutoff', [[0, 700], [S.intro.end, 1500, 'exp']]);
  keys.play(hook, S.intro, undefined, { vel: 0.85 });
  keys.play(lh(SUN), S.intro, undefined, { vel: 0.5 });
  ost.play(ostinato(s, SUN, 0.7), S.intro);
  glints('intro', SUN.slice(2), 2, false, 0.5, 0.85);
  kick.play(heart, 4, 4, { vel: 0.55 });
  sub.play(subHeld(SUN.slice(4)), 4, 4);
  crunch.play(crunchP, 4, 4, { vel: 0.7 });
  hat.play(hatsOff, 6, 2, { vel: 0.4 });
  swell.note(S.verse.bar - 1, 'A3', 4, 0.7);

  // ── verse: a light beat, the tread on the breath voice, the hook's falling bars answering on the piano ──
  kick.play(s.hits(KICK_SOFT), S.verse, undefined, { vel: 0.62 });
  rim.play(back, S.verse, undefined, { vel: 0.85 });
  hat.play(hatsOff, S.verse, undefined, { vel: 0.5 });
  crunch.play(crunchP, S.verse, undefined, { vel: 0.8 });
  sub.play(subHeld(SUN), S.verse);
  pad.play(held(s, SUN, 0.75), S.verse);
  ost.play(ostinato(s, SUN, 0.75), S.verse);
  voice.play(s.notes(TREAD_SONG), S.verse, undefined, { vel: 0.85 });
  keys.play(s.notes(VERSE_ANSWERS), S.verse, undefined, { vel: 0.62 });
  keys.play(lh(SUN), S.verse, undefined, { vel: 0.42 });
  glints('verse', SUN, S.verse.bar, false, 0.5, 0.85);
  roll.play(s.hits('............x.xx'), S.verse.end - 1, 1, { vel: 0.4 });

  // ── build 1: IV and V, the hook's first bar closer and closer (the piano, then the lead takes it over) ──
  build(S.build.bar, RISE_1);
  keys.play(s.notes(TEASE_1), S.build.bar, 4, { vel: 0.8 });
  lead.play(s.notes(TEASE_1), S.build.bar + 4, 3.75, { from: 16, vel: 0.8 });
  lead.auto('cutoff', [[S.build.bar + 4, 1500], [S.build.bar + 7.75, 3800, 'exp']]);

  // ── drop 1: long shadows. The hook from the relative minor, the soft growl ──
  drop(S.drop.bar, { progA: SHADOW, progB: SHADOW_B, growlA: [hum, HUM_1], growlB: [hum, HUM_2], melA: HOOK, melB: HOOK_B, seed: 'drop1', cold: false });
  harm.play(s.notes(HARM), S.drop.bar + 8, 8, { vel: 0.8 });

  // ── break: the blue hour. The tread on the bell over a sinking bass (its seventh bar bent to E over the first D chord); then the hook
  // on the piano from the fourth degree, over a hummed line that slips the same semitone ──
  const br = S.break.bar;
  const BLUE2 = [...BLUE, ...BLUE];
  down.hit(br, '', 1, 0, 8);
  pad.play(held(s, BLUE2, 0.8), br, 16);
  ost.play(ostinato(s, BLUE2, 0.75), br, 16);
  crunch.play(crunchP, br, 16, { vel: 0.75 });
  sub.play(subHeld(BLUE2), br, 16);
  keys.play(lh(BLUE2), br, 16, { vel: 0.45 });
  bell.play(s.notes(TREAD_BLUE), br, 8, { transpose: 12, vel: 0.72 });
  rim.play(back, br + 4, 12, { vel: 0.8 });
  glints('break', BLUE2, br, true, 0.6);
  keys.play(hook, br + 8, 8, { vel: 0.85 });
  voice.play(s.pattern(8).note(0, 'D#5', 7.8, 0.7).note(8, 'C#5', 7.8, 0.7).note(16, 'D#5', 7.8, 0.7).note(24, 'E5', 3.9, 0.75).note(28, 'F#5', 3.9, 0.75).done(), br + 8, 8);
  kick.play(s.hits(KICK_SOFT), br + 8, 8, { vel: 0.6 });
  hat.play(hatsOff, br + 8, 8, { vel: 0.5 });
  swell.note(S.build2.bar - 1, 'A3', 4, 0.8);

  // ── build 2: the chain walked to its end over a climbing bass, each link echoed by the bell; B# held into the silence ──
  build(S.build2.bar, RISE_2, [0, 0, 1, 1, 2, 2, 2, 2]); // the ostinato walks the chain with the melody
  lead.play(s.notes(TEASE_2), S.build2.bar, 7.75, { vel: 0.8 });
  lead.auto('cutoff', [[S.build2.bar, 1500], [S.build2.bar + 7.75, 3800, 'exp']]);
  bell.play(s.notes(TEASE_2_BELL), S.build2.bar, 6, { transpose: 12, vel: 0.4 });

  // ── drop 2: the snow answers. A rising bass from the fourth degree, the talking growl, the bell an octave above the lead; the second
  // eight ends on D and E, both lydian ──
  drop(S.drop2.bar, { progA: ANSWER_A, progB: ANSWER_B, growlA: [talk, TALK_1], growlB: [talk, TALK_2], melA: HOOK, melB: HOOK_B, seed: 'drop2', cold: true });
  bell.play(hook, S.drop2.bar, 8, { transpose: 12, vel: 0.32 });
  harm.play(s.notes(HARM_BLUE), S.drop2.bar + 8, 8, { vel: 0.8 });

  // ── bridge: four lights. The hook's first two bars three times over one held chord and a moving bass (F#, D#, B); then the bass goes
  // to D, one voice of the chord slips from A# to A, and the answer bends its D# to E ──
  const bg = S.bridge.bar;
  down.hit(bg, '', 0.9, 0, 8);
  boom.hit(bg, '', 0.6); // the tonic arrives: D and E resolve here
  // the pad does what the idea says: three notes held for all eight bars, the fourth held for six and then a semitone lower
  pad.play(s.pattern(8).chord(0, ['F#3', 'C#4', 'G#4'], 31.9, 0.8).note(0, 'A#3', 23.9, 0.8).note(24, 'A3', 7.9, 0.8).done(), bg, 8);
  ost.play(ostinato(s, FOUR, 0.75), bg, 8);
  crunch.play(crunchP, bg, 8, { vel: 0.75 });
  sub.play(subHeld(FOUR), bg, 8);
  keys.play(s.notes(bars(X, Y1, X, Y1, X, Y1, X, Y1_BLUE)), bg, 8, { vel: 0.85 });
  keys.play(lh(FOUR), bg, 8, { vel: 0.48 });
  bell.play(s.notes(Y1_BLUE), bg + 7, 1, { transpose: 12, vel: 0.45 }); // the bell marks the bend
  kick.play(heart, bg + 2, 5, { vel: 0.55 });
  rim.play(back, bg + 4, 3, { vel: 0.8 });
  hat.play(hatsOff, bg + 4, 3, { vel: 0.45 });
  glints('bridge', FOUR, bg, true, 0.65);
  roll.play(s.hits('........45566778'), S.bridge.end - 1, 1, { vel: 0.6 });
  wash.hit(S.bridge.end - 2, '', 1, 0, 8);
  swell.note(S.bridge.end - 1, 'A3', 4, 1);

  // ── finale: home. The tonic under a drop at last, the lydian second degree in the bass of its fifth bar, the hook in fourths, the
  // bell above; the last answer rises to F#6 ──
  drop(S.finale.bar, { progA: HOME_A, progB: HOME_B, growlA: [talk, HOME_1], growlB: [talk, HOME_2], melA: HOOK, melB: HOOK_LAST, seed: 'finale', cold: true });
  harm.play(s.notes(HARM), S.finale.bar, 16, { vel: 0.8 });
  bell.play(hook, S.finale.bar + 8, 7, { transpose: 12, vel: 0.32 });
  ride.play(eights, S.finale.bar + 8, 8, { vel: 0.55 });

  // ── outro: the chain once more over an F# pedal (F# C# G#, G# D# A#, A# E# B#), then all seven fifths rolled upwards and left to ring ──
  const ou = S.outro.bar;
  down.hit(ou, '', 0.8, 0, 8);
  pad.play(held(s, LAST, 0.8), ou, 8);
  ost.play(ostinato(s, LAST.slice(0, 6), 0.7), ou, 6);
  keys.play(s.notes(bars(X, REST, X1, REST, X2, REST)), ou, 6, { vel: 0.82 });
  keys.play(lh(LAST.slice(0, 6)), ou, 6, { vel: 0.45 });
  sub.play(subHeld(LAST), ou, 8, { vel: 0.8 });
  kick.play(heart, ou, 4, { vel: 0.5 });
  rim.play(back, ou, 4, { vel: 0.7 });
  crunch.play(crunchP, ou, 4, { vel: 0.6 });
  glints('outro', LAST.slice(0, 6), ou, true, 0.7);
  keys.play(s.notes('[F#2,C#3,G#3,D#4,A#4,F5,C6]:32').strum(0.5), ou + 6, 2, { vel: 0.8 });
  sparks[0].note(ou + 7, 'G#6', 1, 0.5);
  sparks[1].note(ou + 7.5, 'C7', 1, 0.55);

  // ── the mix over time ──
  // the sub sits lower outside the drops
  sub.auto('mix.gain', [[0, -14], [S.drop.bar, -8, 'step'], [S.break.bar, -14, 'step'], [S.drop2.bar, -8, 'step'], [S.bridge.bar, -14, 'step'], [S.finale.bar, -8, 'step'], [S.outro.bar, -16, 'step']]);
  // the pump: off outside the drops (the builds strike the chords themselves)
  chords.auto('fx.pump.depth', [[0, 0], [S.drop.bar, 0.7, 'step'], [S.break.bar, 0, 'step'], [S.drop2.bar, 0.7, 'step'], [S.bridge.bar, 0, 'step'], [S.finale.bar, 0.75, 'step'], [S.outro.bar, 0, 'step']]);
  // the growls' words: half notes where the riffs hold long notes, quarter notes where they move in dotted eighths (drop 2's second eight
  // and the finale), faster in the last bar of each eight
  hum.auto('lfoRate', [[S.drop.bar, 0.5], [S.drop.bar + 7, 1, 'step'], [S.drop.bar + 8, 0.5, 'step'], [S.drop.bar + 15, 1, 'step'], [S.drop.end, 0.5, 'step']]);
  talk.auto('lfoRate', [[S.drop2.bar, 0.5], [S.drop2.bar + 7, 1, 'step'], [S.drop2.bar + 15, 2, 'step'], [S.drop2.end, 1, 'step']]);
  talk.auto('lfoRate', [[S.finale.bar, 1], [S.finale.bar + 7, 2, 'step'], [S.finale.bar + 8, 1, 'step'], [S.finale.bar + 15, 2, 'step'], [S.finale.end, 1, 'step']]);
  // the breath voice sings the verse and only hums under the break's hook
  voice.auto('mix.gain', [[S.break.bar, -4], [S.break.bar, -10, 'step']]);
  // the ostinato fades with the outro
  ost.auto('mix.gain', [[S.outro.bar, -3], [S.outro.bar + 6, -10]]);
  // the music bus: a little closed at the start, open by the verse
  music.auto('mix.lp', [[0, 6000], [S.intro.end, 16000, 'exp'], [S.verse.end, 20000, 'exp']]);

  s.setReverb({ time: 3.4, preDelay: 0.03, return: -9, lowCut: 220, highCut: 8500 });
  s.setDelay({ time: '1/8.', feedback: 0.42, return: -10 }); // a dotted eighth: the hook's own step, so its fifths pile up into a chord
  s.setSidechain({ release: 0.26, curve: 1.4 });
  s.setMaster({ trim: 4.5 }); // found with the probe's AUTOTRIM=1
});
