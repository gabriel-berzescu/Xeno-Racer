/**
 * World percussion (s.worldKit): drums and struck things from outside the drum kit, as seven kits chosen by the preset: the taiko of a
 * Japanese drum ensemble, the tabla, the darbuka, the big drums and the gong of an orchestra, a grandstand crowd's hands and feet, the bells
 * of a temple, and scrap metal. Like the acoustic kit, the parts are named and written in drum lanes.
 *
 * Every sound is a recipe: a few modes (frequency, time to fall 40 dB, level), a noise part and a strike. A part is a resonator that keeps
 * ringing: a strike drives its modes with a force pulse (a raised cosine as long as the contact of the stick, the hand or the mallet), so a
 * drum struck again while it rings is struck again, not restarted, and a harder strike is a shorter contact and so a brighter sound, not
 * only a louder one. Membranes have a pitch that relaxes after the strike (the head is stretched by the blow); the tabla's `ge` is bent up
 * by the heel of the hand. The long ringing metal (the tam-tam, the crash cymbals, the singing bowl, the temple bell, the thunder sheet) is
 * rendered once into buffers (dsp/gong.ts), only for the parts a track uses (`prepare`), and played back with velocity mixing in the upper
 * layer. Nothing is a sample.
 *
 * Flags: `X` accent, `g` ghost, `m` muted (the hand stays on the head, the gong or bell is choked: the part rings until its next strike at a
 * fifth of its length), `f` flam (a soft grace stroke, then the stroke 20 ms later), `r` the part's other stroke where it has one.
 */
import { Rng, TAU, dbToLin } from '../dsp/core';
import { GongBuffer, GongMode, GongSpec, renderGong } from '../dsp/gong';
import { BLOCK, Ctx, FLAG, Instrument, ParamBase, ParamSpecs, PresetDef, resolveOpts } from '../instrument';
import { Key, midiToName, toMidi } from '../theory';

// ── the recipes ──────────────────────────────────────────────────────────────

/** One stroke of a modal part: what is struck and how. */
export interface Strike {
  /** Frequency (Hz) of the lowest strong mode; a tuned part takes it from its note instead. */
  f: number;
  /** Every mode: [frequency as a ratio of f, time to fall 40 dB (s), level]. The first is the lowest strong mode. */
  modes: readonly (readonly [number, number, number])[];
  /** Contact time of the strike at velocity 1 (ms): longer is softer and darker. A softer strike is a longer contact. */
  contact: number;
  /** Pitch at the moment of the strike in semitones from the resting pitch, and the time constant of the return (s). Positive: the head is stretched by the blow and relaxes (scaled by velocity); negative: the pitch is bent up afterwards. */
  bend?: readonly [number, number];
  /** Band-passed noise: centre (Hz), q, time to fall 40 dB (s), level; `rattle` makes it buzz with the head (snare wires, loose boards). */
  noise?: { hz: number; q: number; t40: number; level: number; rattle?: number };
  /** The strike's own click: high-passed noise (corner Hz), decay time constant (ms), level. */
  click?: { hz: number; ms: number; level: number };
  /** How much a harder strike wakes the upper modes (default 2): their level goes as velocity ^ (bright x octaves above the first). */
  bright?: number;
}

/** The long ringing parts: a buffer recipe (dsp/gong.ts) and how hard the strike must be to wake its upper layer. */
interface Ring {
  spec: (hz: number) => GongSpec;
  /** Frequency of the lowest strong mode when the part is not tuned by a note. */
  f: number;
  /** Time (s) the lowest strong mode takes to fall 40 dB. */
  t40: number;
}

export interface PartDef {
  doc: string;
  strike?: Strike;
  ring?: Ring;
  /** Level (dB) inside the kit: the kit's balance, as a player would play it. */
  gain: number;
  /** Position (-1 left .. 1 right, as the audience sees the player). */
  pan: number;
  /** The option whose note tunes the part (its lowest strong mode sounds that note). */
  tunedBy?: NoteOption;
  /** The `r` stroke: another strike on its own resonator (the rim of a drum), plus `drum` times the stroke on the head; `noBend`: the stroke without its pitch bend. */
  alt?: { doc: string; strike?: Strike; drum: number; noBend?: boolean };
  /** Parts this stroke stops (a flat hand on the bass drum stops its open stroke). */
  chokes?: readonly string[];
  /** Several quick strokes for one hit: [seconds after the hit, velocity factor]. */
  taps?: readonly (readonly [number, number])[];
  /** A dropped chain: `n` impacts over `span` seconds, each quieter than the one before. */
  scatter?: { n: number; span: number };
  /** Played by the whole crowd: 'hands' (every person has their own hands), 'feet' (every person's feet on the same boards). */
  crowd?: 'hands' | 'feet';
  /** True for the parts that carry the low end (they key the sidechain on a keyed channel). */
  low?: boolean;
  /** Time (s) the whole part takes to fall 40 dB when it is not the first mode's (a dropped chain, a crowd). */
  t40?: number;
}

export type NoteOption = 'tune' | 'timpLoNote' | 'timpHiNote' | 'bowlNote' | 'pipeNote';

/** Ratios of an ideal membrane's modes (Bessel zeros over the first one). */
const M = [1, 1.593, 2.136, 2.295, 2.653, 2.917, 3.155, 3.5];
/** Ratios of a free bar (a stick, a pipe). */
const BAR = [1, 2.756, 5.404, 8.933, 13.34];

const membrane = (t40: readonly number[], lv: readonly number[]): [number, number, number][] => t40.map((t, i) => [M[i], t, lv[i]]);

const TAIKO_RIM = (f: number): Strike => ({ f, modes: [[1, 0.07, 1], [2.31, 0.05, 0.6], [3.9, 0.035, 0.4]], contact: 0.15, noise: { hz: 3200, q: 1.1, t40: 0.03, level: 0.22 }, click: { hz: 2500, ms: 0.6, level: 0.35 } });
const TEK: Strike = {
  f: 455,
  modes: [[1, 0.3, 0.6], [1.34, 0.28, 1], [1.66, 0.22, 0.7], [1.98, 0.18, 0.5], [2.6, 0.14, 0.4], [3.4, 0.1, 0.3]],
  contact: 0.5,
  noise: { hz: 4000, q: 0.9, t40: 0.04, level: 0.3 },
  click: { hz: 3000, ms: 0.6, level: 0.4 },
};
const TIMP = (t40: number): Strike => ({
  f: 110,
  modes: [[1, t40, 1], [1.504, t40 * 0.66, 0.5], [1.742, t40 * 0.45, 0.22], [2.0, t40 * 0.45, 0.3], [2.44, t40 * 0.33, 0.18], [2.94, t40 * 0.25, 0.1]],
  contact: 4,
  bend: [0.35, 0.05],
  noise: { hz: 500, q: 0.8, t40: 0.1, level: 0.08 },
});
const TIMP_CENTRE: Strike = {
  f: 110,
  modes: [[1, 0.5, 0.35], [1.7, 0.16, 1], [2.0, 0.35, 0.2], [2.6, 0.14, 0.45]],
  contact: 2.5,
  bend: [0.25, 0.04],
  noise: { hz: 700, q: 0.7, t40: 0.08, level: 0.2 },
};

/** The seven kits: their parts, in the order of the guide's table. */
export const WORLD_KITS: Record<string, { doc: string; options: readonly string[]; parts: Record<string, PartDef> }> = {
  taiko: {
    doc: 'Japanese ensemble drums',
    options: ['players'],
    parts: {
      odaiko: {
        doc: 'the great drum, about 55 Hz, long: the room shakes',
        strike: { f: 55, modes: membrane([2.6, 1.4, 0.9, 0.8, 0.6, 0.5], [1, 0.45, 0.28, 0.2, 0.15, 0.12]), contact: 6, bend: [1.2, 0.06], noise: { hz: 300, q: 0.8, t40: 0.12, level: 0.15 }, click: { hz: 1500, ms: 2, level: 0.2 } },
        gain: 0,
        pan: 0,
        low: true,
        alt: { doc: 'a stroke on the rim (fuchi)', strike: TAIKO_RIM(1150), drum: 0.12 },
      },
      chu: {
        doc: 'the middle drum (nagado), about 118 Hz',
        strike: { f: 118, modes: membrane([1.2, 0.7, 0.45, 0.4, 0.3], [1, 0.55, 0.4, 0.3, 0.2]), contact: 2.5, bend: [1, 0.04], noise: { hz: 700, q: 0.9, t40: 0.08, level: 0.12 }, click: { hz: 2000, ms: 1.2, level: 0.3 } },
        gain: -2,
        pan: -0.25,
        alt: { doc: 'a stroke on the rim', strike: TAIKO_RIM(1500), drum: 0.12 },
      },
      shime: {
        doc: 'the small, high, tight drum, about 420 Hz',
        strike: { f: 420, modes: membrane([0.32, 0.26, 0.2, 0.18, 0.15, 0.12], [1, 0.8, 0.6, 0.5, 0.4, 0.3]), contact: 0.8, bright: 3, bend: [0.6, 0.02], noise: { hz: 2500, q: 0.8, t40: 0.05, level: 0.2 }, click: { hz: 3000, ms: 0.8, level: 0.45 } },
        gain: -2,
        pan: 0.3,
        alt: { doc: 'a stroke on the rim', strike: TAIKO_RIM(2100), drum: 0.12 },
      },
      ka: { doc: 'the stick on the rim of the middle drum', strike: TAIKO_RIM(1650), gain: -1.5, pan: -0.25 },
      clack: {
        doc: 'two sticks struck together',
        strike: { f: 2350, modes: [[BAR[0], 0.05, 1], [BAR[1], 0.04, 0.6], [BAR[2], 0.03, 0.3]], contact: 0.1, noise: { hz: 4000, q: 1, t40: 0.025, level: 0.2 }, click: { hz: 3000, ms: 0.5, level: 0.3 } },
        gain: -2,
        pan: 0.1,
      },
    },
  },
  tabla: {
    doc: 'the tabla: the bass drum (bayan) and the small tuned drum (dayan)',
    options: ['tune'],
    parts: {
      ge: {
        doc: 'the bass drum\'s open stroke, its pitch bent up by the heel of the hand',
        strike: { f: 113, modes: [[1, 1.5, 1], [1.62, 0.8, 0.5], [2.18, 0.5, 0.3], [2.66, 0.35, 0.2]], contact: 3, bend: [-6, 0.04], noise: { hz: 400, q: 1, t40: 0.05, level: 0.1 }, click: { hz: 1500, ms: 1, level: 0.15 } },
        gain: 0,
        pan: -0.2,
        low: true,
        alt: { doc: 'the open stroke without the heel (no bend)', drum: 1, noBend: true },
      },
      ka: {
        doc: 'the bass drum\'s dead slap (kat): a flat hand, it stops the open stroke',
        strike: { f: 150, modes: [[1, 0.06, 1], [1.7, 0.05, 0.6], [2.3, 0.04, 0.4]], contact: 1.5, noise: { hz: 900, q: 0.7, t40: 0.04, level: 0.5 }, click: { hz: 2500, ms: 1, level: 0.4 } },
        gain: 5,
        pan: -0.2,
        chokes: ['ge'],
      },
      na: {
        doc: 'the small drum\'s ringing rim stroke: the note of `tune`, with its harmonics',
        strike: { f: 262, modes: [[1, 0.45, 0.6], [2, 0.7, 1], [3, 0.5, 0.55], [4, 0.3, 0.3], [5, 0.2, 0.15]], contact: 0.45, noise: { hz: 3000, q: 1.5, t40: 0.03, level: 0.15 }, click: { hz: 3000, ms: 0.6, level: 0.25 } },
        gain: 1,
        pan: 0.2,
        tunedBy: 'tune',
      },
      tin: {
        doc: 'the small drum\'s soft open stroke',
        strike: { f: 262, modes: [[1, 0.6, 1], [2, 0.5, 0.5], [3, 0.35, 0.3], [4, 0.25, 0.15]], contact: 1, noise: { hz: 2000, q: 1.2, t40: 0.03, level: 0.08 } },
        gain: -3,
        pan: 0.2,
        tunedBy: 'tune',
      },
      tun: {
        doc: 'the small drum\'s full open note',
        strike: { f: 262, modes: [[1, 1.1, 1], [2, 0.6, 0.55], [3, 0.4, 0.3], [4, 0.3, 0.15]], contact: 1.1, noise: { hz: 1500, q: 1, t40: 0.03, level: 0.06 } },
        gain: -2.5,
        pan: 0.2,
        tunedBy: 'tune',
      },
      te: {
        doc: 'a dead finger tap on the small drum: it stops na, tin and tun',
        strike: { f: 262, modes: [[1, 0.07, 1], [2, 0.05, 0.6], [3, 0.04, 0.4]], contact: 1.2, noise: { hz: 1800, q: 1, t40: 0.03, level: 0.35 }, click: { hz: 2500, ms: 0.6, level: 0.25 } },
        gain: 2.5,
        pan: 0.2,
        tunedBy: 'tune',
        chokes: ['na', 'tin', 'tun'],
      },
    },
  },
  darbuka: {
    doc: 'the goblet drum',
    options: [],
    parts: {
      doum: {
        doc: 'the deep centre stroke: the goblet\'s air under the head',
        strike: { f: 95, modes: [[1, 0.55, 1], [3, 0.3, 0.5], [4.78, 0.2, 0.3], [6.4, 0.15, 0.2]], contact: 1.8, bend: [0.8, 0.03], noise: { hz: 600, q: 0.8, t40: 0.06, level: 0.12 }, click: { hz: 1800, ms: 1, level: 0.15 } },
        gain: 0,
        pan: 0,
        low: true,
      },
      tek: { doc: 'the high ringing edge stroke (right hand)', strike: TEK, gain: -1.5, pan: 0.1 },
      ka: { doc: 'the edge stroke of the left hand: softer and a little darker', strike: { ...TEK, contact: 0.75 }, gain: -6.5, pan: -0.1 },
      slap: {
        doc: 'a sharp closed slap: the hand stays on the head (it stops doum, tek and ka)',
        strike: { f: 380, modes: [[1, 0.06, 1], [1.59, 0.05, 0.6], [2.4, 0.04, 0.5]], contact: 0.8, noise: { hz: 2200, q: 0.7, t40: 0.06, level: 0.8 }, click: { hz: 3000, ms: 0.8, level: 0.5 } },
        gain: 4.5,
        pan: 0,
        chokes: ['doum', 'tek', 'ka'],
      },
      roll: {
        doc: 'a short finger roll: three quick taps on the edge, growing',
        strike: { ...TEK, contact: 0.6 },
        gain: -5.5,
        pan: 0.05,
        taps: [[0, 0.62], [0.024, 0.78], [0.048, 1]],
      },
    },
  },
  orchestral: {
    doc: 'the percussion section of an orchestra',
    options: ['timpLoNote', 'timpHiNote'],
    parts: {
      timpLo: { doc: 'the low kettledrum, tuned by `timpLoNote`', strike: TIMP(2.4), gain: 0, pan: -0.35, tunedBy: 'timpLoNote', low: true, alt: { doc: 'a stroke in the centre: dull and short', strike: TIMP_CENTRE, drum: 0 } },
      timpHi: { doc: 'the high kettledrum, tuned by `timpHiNote`', strike: TIMP(2.1), gain: -1.5, pan: -0.2, tunedBy: 'timpHiNote', alt: { doc: 'a stroke in the centre', strike: TIMP_CENTRE, drum: 0 } },
      granCassa: {
        doc: 'the concert bass drum: soft, huge, long',
        strike: { f: 46, modes: membrane([2.8, 1.6, 1.0, 0.9, 0.7], [1, 0.5, 0.3, 0.22, 0.15]), contact: 9, bend: [0.6, 0.08], noise: { hz: 200, q: 0.7, t40: 0.2, level: 0.06 } },
        gain: 0,
        pan: 0.2,
        low: true,
      },
      tamtam: {
        doc: 'the great gong: it swells after the stroke and rings for ten seconds and more',
        ring: {
          f: 74,
          t40: 9.5,
          spec: () => ({
            seed: 101,
            seconds: 13,
            contact: 12,
            body: [[74, 9.5, 1, 0, 0.3], [101, 8.5, 0.7, 0.4, 0.35], [142, 8, 0.55, 0.5, 0.4], [183, 7.5, 0.45, 0, 0.45]],
            cloud: { n: 110, fLo: 220, fHi: 5500, t40: 8, alpha: 0.35, level: 0.16, tilt: -2, swell: 0.6, swellExp: 0.3 },
            noise: { hz: 2500, q: 0.5, t40: 5, level: 0.02, swell: 0.8 },
          }),
        },
        gain: 1.5,
        pan: 0.35,
      },
      piatti: {
        doc: 'a pair of crash cymbals',
        ring: {
          f: 330,
          t40: 4.5,
          spec: () => ({
            seed: 102,
            seconds: 6,
            contact: 1.5,
            body: [[330, 4.5, 1, 0, 0], [505, 4, 0.75, 1.1, 0], [690, 3.6, 0.6, 0, 0]],
            cloud: { n: 100, fLo: 800, fHi: 14000, t40: 4, alpha: 0.6, level: 0.3, tilt: 1, swell: 0.02, swellExp: 0 },
            noise: { hz: 7000, q: 0.5, t40: 1.2, level: 0.5, swell: 0 },
          }),
        },
        gain: 5.5,
        pan: 0.25,
      },
      snare: {
        doc: 'an orchestral snare drum: crisp; a roll is written as fast notes',
        strike: { f: 330, modes: membrane([0.25, 0.18, 0.14, 0.12, 0.1], [1, 0.5, 0.35, 0.25, 0.2]), contact: 0.6, bend: [0.4, 0.02], noise: { hz: 5000, q: 0.6, t40: 0.28, level: 0.9, rattle: 0.85 }, click: { hz: 3000, ms: 0.6, level: 0.35 } },
        gain: 0,
        pan: 0.1,
        alt: { doc: 'a rim shot: the stick on the head and the rim at once', strike: { f: 1700, modes: [[1, 0.06, 1], [2.31, 0.04, 0.5]], contact: 0.3, click: { hz: 2500, ms: 0.6, level: 0.5 } }, drum: 1 },
      },
    },
  },
  crowd: {
    doc: 'a grandstand of people',
    options: ['people'],
    parts: {
      clap: {
        doc: 'the crowd clapping: every pair of hands a little different, all within about 30 ms',
        strike: { f: 1250, modes: [], contact: 0.6, noise: { hz: 1250, q: 4, t40: 0.04, level: 1 }, click: { hz: 3000, ms: 0.45, level: 1.2 } },
        gain: 19,
        pan: 0,
        crowd: 'hands',
        t40: 0.08,
      },
      stomp: {
        doc: 'the crowd\'s feet on wooden boards: a low thud with a rattle',
        strike: { f: 68, modes: [[1, 0.35, 1], [1.72, 0.22, 0.45], [2.9, 0.14, 0.3]], contact: 6, noise: { hz: 1100, q: 0.6, t40: 0.2, level: 0.35, rattle: 0.9 }, click: { hz: 1500, ms: 1.5, level: 0.1 } },
        gain: 0,
        pan: 0,
        crowd: 'feet',
        low: true,
      },
      snap: {
        doc: 'the crowd snapping their fingers',
        strike: { f: 2300, modes: [], contact: 0.4, noise: { hz: 2300, q: 6, t40: 0.035, level: 1 }, click: { hz: 3500, ms: 0.3, level: 0.8 } },
        gain: 13.5,
        pan: 0,
        crowd: 'hands',
      },
    },
  },
  temple: {
    doc: 'the bells and woods of a temple',
    options: ['bowlNote'],
    parts: {
      bowl: {
        doc: 'a singing bowl: a long ring with slow beating, tuned by `bowlNote`',
        tunedBy: 'bowlNote',
        ring: {
          f: 220,
          t40: 9,
          spec: (f) => ({
            seed: 201,
            seconds: 12,
            contact: 3,
            body: [[f, 9, 1, 1.4, 0], [f * 2.71, 6, 0.55, 2.3, 0]],
            upper: [[f * 5.15, 3.5, 0.3, 3.1, 0], [f * 8.19, 2.2, 0.18, 4, 0], [f * 12, 1.4, 0.1, 0, 0]],
            noise: { hz: 3000, q: 0.8, t40: 0.03, level: 0.15, swell: 0 },
          }),
        },
        gain: -2,
        pan: -0.2,
      },
      bell: {
        doc: 'a large hanging bell struck with a log: a deep hum under a bright strike',
        ring: {
          f: 98,
          t40: 11,
          spec: () => ({
            seed: 202,
            seconds: 14,
            contact: 8,
            body: [[98, 11, 1, 0.9, 0], [204, 8, 0.6, 1.3, 0]],
            upper: [[267, 5, 0.6, 0, 0], [341, 3.5, 0.5, 2, 0], [451, 2.4, 0.45, 0, 0], [578, 1.8, 0.4, 0, 0], [760, 1.2, 0.3, 0, 0], [1010, 0.8, 0.25, 0, 0]],
            noise: { hz: 400, q: 0.7, t40: 0.25, level: 0.3, swell: 0 },
          }),
        },
        gain: 0,
        pan: 0,
        low: true,
      },
      gong: {
        doc: 'a small flat gong: its pitch rises a little after the stroke',
        strike: { f: 420, modes: [[1, 2.2, 1], [1.47, 1.8, 0.6], [2.09, 1.4, 0.5], [2.56, 1.0, 0.35], [3.24, 0.8, 0.25], [4.02, 0.6, 0.2]], contact: 0.7, bend: [-1.2, 0.1], noise: { hz: 2500, q: 0.8, t40: 0.15, level: 0.1 } },
        gain: -10,
        pan: 0.3,
      },
      mokugyo: {
        doc: 'the wooden fish: a dry, hollow tok',
        strike: { f: 480, modes: [[1, 0.13, 1], [1.83, 0.1, 0.7], [3.1, 0.07, 0.5]], contact: 0.8, bright: 3, noise: { hz: 1500, q: 1, t40: 0.04, level: 0.25 }, click: { hz: 2500, ms: 0.8, level: 0.2 } },
        gain: -2.5,
        pan: -0.1,
      },
      chime: {
        doc: 'a pair of small finger cymbals (tingsha): two bright tones beating',
        strike: { f: 2650, modes: [[1, 3.2, 1], [1.0031, 3.0, 0.85], [2.33, 2.2, 0.6], [2.336, 2.1, 0.5], [3.9, 1.2, 0.3]], contact: 0.12, noise: { hz: 7000, q: 0.8, t40: 0.05, level: 0.15 } },
        gain: -20,
        pan: 0.25,
      },
    },
  },
  metal: {
    doc: 'scrap metal',
    options: ['pipeNote'],
    parts: {
      anvil: {
        doc: 'a hammer on an anvil: a bright ping with a hard knock',
        strike: { f: 1180, modes: [[1, 2.6, 1], [2.27, 1.6, 0.55], [3.9, 1.0, 0.4], [5.6, 0.7, 0.25]], contact: 0.18, noise: { hz: 900, q: 0.6, t40: 0.05, level: 0.6 }, click: { hz: 3000, ms: 0.6, level: 0.5 } },
        gain: -6,
        pan: -0.3,
      },
      pipe: {
        doc: 'a length of steel pipe: a clang with a clear pitch, tuned by `pipeNote`',
        strike: { f: 440, modes: BAR.map((r, i) => [r, [3.2, 1.9, 1.1, 0.7, 0.45][i], [1, 0.6, 0.4, 0.25, 0.15][i]] as const), contact: 0.25, noise: { hz: 3000, q: 0.7, t40: 0.04, level: 0.2 }, click: { hz: 3000, ms: 0.5, level: 0.3 } },
        gain: -5,
        pan: 0.3,
        tunedBy: 'pipeNote',
      },
      sheet: {
        doc: 'a thunder sheet: a swelling roar',
        ring: {
          f: 52,
          t40: 3.5,
          spec: () => ({
            seed: 301,
            seconds: 6,
            contact: 6,
            body: [[52, 3.5, 1, 0, 0.08], [71, 3.2, 0.8, 0, 0.1], [96, 3, 0.7, 0, 0.12]],
            cloud: { n: 120, fLo: 120, fHi: 3500, t40: 2.6, alpha: 0.4, level: 0.22, tilt: -1, swell: 0.3, swellExp: 0.2 },
            noise: { hz: 900, q: 0.5, t40: 2, level: 0.12, swell: 0.3 },
          }),
        },
        gain: 1.5,
        pan: 0,
        low: true,
      },
      chain: {
        doc: 'a chain dropped on the floor',
        strike: { f: 2200, modes: [[1, 0.045, 1], [1.53, 0.035, 0.7], [2.37, 0.03, 0.5], [3.6, 0.025, 0.35]], contact: 0.15, noise: { hz: 5000, q: 0.7, t40: 0.03, level: 0.5 }, click: { hz: 3000, ms: 0.4, level: 0.3 } },
        gain: 1,
        pan: 0.2,
        scatter: { n: 26, span: 0.45 },
        t40: 0.45,
      },
      clank: {
        doc: 'a dull clank',
        strike: { f: 310, modes: [[1, 0.28, 1], [2.43, 0.18, 0.6], [4.1, 0.1, 0.4], [5.9, 0.07, 0.2]], contact: 0.8, noise: { hz: 700, q: 0.7, t40: 0.06, level: 0.4 } },
        gain: 1,
        pan: -0.15,
      },
      hammer: {
        doc: 'a sledgehammer on a steel plate: a low boom with a rattle',
        strike: { f: 78, modes: [[1, 1.3, 1], [1.61, 0.9, 0.6], [2.47, 0.6, 0.45], [3.9, 0.35, 0.35], [6.1, 0.25, 0.25]], contact: 2, noise: { hz: 1800, q: 0.6, t40: 0.35, level: 0.5, rattle: 0.8 }, click: { hz: 2500, ms: 1, level: 0.4 } },
        gain: 1,
        pan: 0,
        low: true,
      },
    },
  },
};

/** The note options: the octave each default lands in (the key's tonic at or above this MIDI note), and the range a given note may take. */
const NOTE_OPTIONS: Record<NoteOption, { from: number; lo: number; hi: number; doc: string }> = {
  tune: { from: 55, lo: 48, hi: 72, doc: 'the tonic between G3 and F#4' },
  timpLoNote: { from: 36, lo: 33, hi: 60, doc: 'the tonic between C2 and B2' },
  timpHiNote: { from: 43, lo: 33, hi: 64, doc: 'the fifth above `timpLoNote`' },
  bowlNote: { from: 55, lo: 48, hi: 84, doc: 'the tonic between G3 and F#4' },
  pipeNote: { from: 67, lo: 48, hi: 96, doc: 'the tonic between G4 and F#5' },
};

// ── parameters ───────────────────────────────────────────────────────────────

export const WORLD_SPECS = {
  level: { default: 0, min: -30, max: 12, unit: 'dB', doc: 'Trim in dB on top of the preset\'s calibrated loudness (0 = as calibrated; the fader is the channel\'s `gain` in the mix).' },
  tone: { default: 0, min: -1, max: 1, doc: 'Brightness of every part: negative is softer sticks and hands (longer contact), positive harder.' },
} satisfies ParamSpecs;

/** The parameters every part has, addressed as `<part>.<name>` (`odaiko.tune`, `na.gain`). */
export const WORLD_PART_SPECS = {
  gain: { default: 0, min: -60, max: 12, unit: 'dB', doc: 'Level of the part inside the kit.' },
  pan: { default: 0, min: -1, max: 1, doc: 'Position of the part (default: where the kit puts it).' },
  tune: { default: 0, min: -12, max: 12, unit: 'semitones', doc: 'Tuning of the part, on top of its note.' },
  decay: { default: 1, min: 0.25, max: 2, doc: 'Ring-time multiplier (the parts played from a buffer, `tamtam`, `piatti`, `bowl`, `bell` and `sheet`, only get shorter).' },
} satisfies ParamSpecs;

const STRUCT = ['players', 'people', 'tune', 'timpLoNote', 'timpHiNote', 'bowlNote', 'pipeNote'] as const;

export interface WorldKitOpts {
  preset?: string;
  name?: string;
  /** taiko: 1..4 players, every hit doubled a few ms apart. */
  players?: number;
  /** crowd: 4..24 people. */
  people?: number;
  /** tabla: the note of the small drum (na, tin, tun). */
  tune?: string | number;
  timpLoNote?: string | number;
  timpHiNote?: string | number;
  bowlNote?: string | number;
  pipeNote?: string | number;
  [param: string]: unknown;
}

export const WORLD_PRESETS: Record<string, PresetDef> = {
  taiko: { doc: 'Taiko: odaiko (the great drum, 55 Hz), chu, shime (small and high), ka (the rim), clack (two sticks). Write the odaiko on the big beats; `players: 3` for an ensemble.', opts: { level: -11.5 } },
  tabla: { doc: 'Tabla: ge (the bass drum, bent up by the heel), ka (its dead slap), na, tin, tun (the small drum, tuned to `tune`: the key\'s tonic near C4), te (a dead tap). Cycles of 8 or 16 steps.', opts: { level: -9.5 } },
  darbuka: { doc: 'Darbuka: doum (the deep centre), tek (the ringing edge), ka (the left hand), slap, roll (three quick taps). The maqsum and the baladi.', opts: { level: -4 } },
  orchestral: { doc: 'Orchestral percussion: timpLo, timpHi (the kettledrums, the key\'s tonic and fifth below C3), granCassa, tamtam (swells, rings 10 s), piatti, snare. Builds, impacts and the end of a race.', opts: { level: -11.5 } },
  crowd: { doc: 'A grandstand: clap (about twelve people within 30 ms), stomp (feet on wooden boards), snap. Set `people` (4 to 24); "stomp stomp clap".', opts: { level: -6.5 } },
  temple: { doc: 'A temple: bowl (a singing bowl tuned by `bowlNote`), bell (a great hanging bell), gong (a small flat gong), mokugyo (the wooden fish), chime (finger cymbals). Intros, rests and endings.', opts: { level: -2.5 } },
  metal: { doc: 'Scrap metal: anvil, pipe (tuned by `pipeNote`), sheet (a thunder sheet), chain, clank, hammer (a sledgehammer on a plate). Industrial cyberpunk.', opts: { level: -11 } },
};

// ── the voices ───────────────────────────────────────────────────────────────

const MAXM = 8;
const MAXP = 64;
const CHUNK = 64;
/** Modes, noise and voices are only cut on this grid of the clock (any block size then renders the same samples). */
const CHECK = 256;
const LN100 = Math.log(100);
/** A muted stroke rings at this fraction of its length (the hand stays on the head). */
const MUTE = 0.2;
/** A part stopped by another (a flat hand) rings at this fraction. */
const CHOKE = 0.06;

/**
 * A modal part: modes driven by force pulses, a noise part and a click. It lives as long as the instrument and is struck again and again.
 * Every mode is a rotating, decaying phasor; what is heard is its real part, the mode's velocity (the radiated pressure follows it): a
 * mode struck from rest rings around a net displacement (its first half-cycle is never quite paid back), but its velocity has no offset.
 */
class Drum {
  nm = 0;
  readonly ratio = new Float64Array(MAXM);
  readonly t40 = new Float64Array(MAXM);
  readonly amp = new Float64Array(MAXM);
  /** Octaves of every mode above the first (for the velocity's brightness). */
  readonly oct = new Float64Array(MAXM);
  /** How much more a harder strike wakes the upper modes: their level goes as velocity ^ (bright x octaves above the first). */
  bright = 2;
  readonly re = new Float64Array(MAXM);
  readonly im = new Float64Array(MAXM);
  readonly cr = new Float64Array(MAXM);
  readonly ci = new Float64Array(MAXM);
  readonly rho = new Float64Array(MAXM);
  /** 0 once a mode has died away (it is skipped until the next strike). */
  readonly live = new Uint8Array(MAXM);
  noiseLive = false;
  /** The current pulse's shape over the block (scratch). */
  private readonly hann = new Float64Array(BLOCK);
  /** Resting frequency of the first mode (Hz), with this player's detune. */
  f0 = 100;
  detune = 1;
  bendTau = 0.05;
  bendVel = true;
  // noise and click
  nT40 = 0.05;
  nQ = 1;
  rattle = 0;
  hasNoise = false;
  hpK = 0;
  cK = 0;
  nK = 0;
  nb0 = 0;
  na1 = 0;
  na2 = 0;
  nz1 = 0;
  nz2 = 0;
  nE = 0;
  cE = 0;
  lp = 0;
  ns: number;
  rNorm = 0;
  // pulses
  readonly pStart = new Float64Array(MAXP);
  readonly pLen = new Float64Array(MAXP);
  readonly pAmp = new Float64Array(MAXP);
  readonly pVel = new Float64Array(MAXP);
  /** The contact time (s) of a stroke at velocity 1: the modes' levels are their levels for it. */
  readonly pT1 = new Float64Array(MAXP);
  readonly pN = new Float64Array(MAXP);
  readonly pC = new Float64Array(MAXP);
  readonly pBend = new Float64Array(MAXP);
  readonly pHz = new Float64Array(MAXP);
  readonly pDamp = new Float64Array(MAXP);
  readonly pDone = new Uint8Array(MAXP);
  np = 0;
  // state
  bendSt = 0;
  bendT0 = 0;
  damp = 1;
  nHz = 1000;
  dirty = true;
  on = false;
  tuneSt = 0;
  decayMul = 1;
  pan = 0;
  constructor(seed: number) {
    this.ns = seed | 0 || 0x1234567;
  }

  bind(s: Strike, f0: number, detune: number, sr: number): void {
    this.nm = Math.min(MAXM, s.modes.length);
    for (let k = 0; k < this.nm; k++) {
      this.ratio[k] = s.modes[k][0];
      this.t40[k] = s.modes[k][1];
      this.amp[k] = s.modes[k][2];
      this.oct[k] = Math.max(0, Math.log2(s.modes[k][0] / s.modes[0][0]));
    }
    this.bright = s.bright ?? 2;
    this.f0 = f0;
    this.detune = detune;
    this.bendTau = s.bend ? s.bend[1] : 0.05;
    this.bendVel = s.bend ? s.bend[0] > 0 : true;
    this.hasNoise = !!s.noise || !!s.click;
    this.nT40 = s.noise ? s.noise.t40 : 0.05;
    this.nQ = s.noise ? s.noise.q : 1;
    this.nHz = s.noise ? s.noise.hz : 1000;
    this.rattle = s.noise?.rattle ?? 0;
    this.hpK = s.click ? 1 - Math.exp((-TAU * s.click.hz) / sr) : 0;
    this.cK = s.click ? Math.exp(-1 / ((s.click.ms / 1000) * sr)) : 0;
    this.dirty = true;
    this.coefs(0, sr);
  }

  /** Queues a strike: its force pulse starts at `start` (the instrument's sample clock). */
  schedule(start: number, len: number, t1: number, vel: number, amp: number, nAmp: number, cAmp: number, bend: number, hz: number, damp: number): void {
    if (this.np >= MAXP) return;
    const i = this.np++;
    this.pStart[i] = start;
    this.pLen[i] = Math.max(2, len);
    this.pAmp[i] = amp;
    this.pVel[i] = vel;
    this.pT1[i] = t1;
    this.pN[i] = nAmp;
    this.pC[i] = cAmp;
    this.pBend[i] = bend;
    this.pHz[i] = hz;
    this.pDamp[i] = damp;
    this.pDone[i] = 0;
    this.on = true;
  }

  /** Recomputes the modes' rotations (pitch, bend, damping) and the noise filter at sample `t`. */
  coefs(t: number, sr: number): void {
    let st = 0;
    if (this.bendSt !== 0) {
      st = this.bendSt * Math.exp(-(t - this.bendT0) / (this.bendTau * sr));
      // within a cent of rest: the bend is over
      if (Math.abs(st) < 0.01) {
        st = 0;
        this.bendSt = 0;
      }
    }
    const fac = this.f0 * this.detune * Math.pow(2, (st + this.tuneSt) / 12);
    if (this.dirty) {
      // damping changes only with a strike, a mute, a choke or the decay parameter: a bend alone only turns the rotations
      const dm = this.decayMul * this.damp;
      for (let k = 0; k < this.nm; k++) this.rho[k] = Math.exp(-LN100 / (this.t40[k] * dm * sr));
      if (this.hasNoise) {
        this.nK = Math.exp(-LN100 / (this.nT40 * dm * sr));
        const w0 = (TAU * Math.min(this.nHz, sr * 0.42)) / sr;
        const alpha = Math.sin(w0) / (2 * this.nQ);
        const a0 = 1 + alpha;
        this.nb0 = alpha / a0;
        this.na1 = (-2 * Math.cos(w0)) / a0;
        this.na2 = (1 - alpha) / a0;
      }
    }
    for (let k = 0; k < this.nm; k++) {
      const w = (TAU * fac * this.ratio[k]) / sr;
      if (w > 2.9) {
        this.cr[k] = 0;
        this.ci[k] = 0;
        continue;
      }
      const rho = this.rho[k];
      this.cr[k] = rho * Math.cos(w);
      this.ci[k] = rho * Math.sin(w);
    }
    this.dirty = false;
  }

  /** The noise and the click from sample j0 to end of the block (the filter and the envelopes as the grid last set them). */
  private noise(j0: number, end: number, force: boolean, N: Float64Array, C: Float64Array, m0: Float64Array, acc: Float64Array): void {
    let s = this.ns;
    let nE = this.nE;
    let cE = this.cE;
    let z1 = this.nz1;
    let z2 = this.nz2;
    let lp = this.lp;
    const nK = this.nK;
    const cK = this.cK;
    const b0 = this.nb0;
    const a1 = this.na1;
    const a2 = this.na2;
    const hpK = this.hpK;
    const rt = this.rattle;
    const rn = this.rNorm;
    for (let j = j0; j < end; j++) {
      s ^= s << 13;
      s ^= s >>> 17;
      s ^= s << 5;
      const w = s * 4.656612875245797e-10;
      if (force) {
        nE = nE * nK + N[j];
        cE = cE * cK + C[j];
      } else {
        nE *= nK;
        cE *= cK;
      }
      const y = b0 * w + z1;
      z1 = -a1 * y + z2;
      z2 = -b0 * w - a2 * y;
      let g = nE;
      if (rt > 0) {
        let m = m0[j] * rn;
        if (m < 0) m = -m;
        g *= 1 - rt + rt * (m > 2 ? 2 : m);
      }
      lp += hpK * (w - lp);
      acc[j] += y * g + (w - lp) * cE;
    }
    this.ns = s;
    this.nE = nE;
    this.cE = cE;
    this.nz1 = z1;
    this.nz2 = z2;
    this.lp = lp;
  }

  /** Is a force pulse pushing at clock time t? */
  private pushing(t: number): boolean {
    for (let p = 0; p < this.np; p++) if (this.pStart[p] <= t && t < this.pStart[p] + this.pLen[p]) return true;
    return false;
  }

  /**
   * Adds `n` samples starting at clock `t0` into `acc` (mono). Fm (a force per mode), N, C, m0 are scratch buffers. Whatever is cut
   * (a mode that has died away, the noise, the whole voice) is cut on the clock's 256-sample grid, so any block size renders the same.
   */
  render(t0: number, n: number, sr: number, acc: Float64Array, Fm: Float64Array, N: Float64Array, C: Float64Array, m0: Float64Array): void {
    const nm = this.nm;
    // the force of the pulses that overlap this block, per mode: a harder strike wakes the upper modes more (velocity ^ (bright x octaves))
    let force = false;
    let grid = this.dirty || this.bendSt !== 0;
    let firstPush = n;
    for (let p = 0; p < this.np; p++) {
      const s = this.pStart[p];
      if (!this.pDone[p] && s < t0 + n) grid = true;
      const len = this.pLen[p];
      const i0 = Math.max(0, s - t0);
      const i1 = Math.min(n, s + len - t0);
      if (i1 <= i0) continue;
      if (!force) {
        for (let k = 0; k < nm; k++) Fm.fill(0, k * BLOCK, k * BLOCK + n);
        N.fill(0, 0, n);
        C.fill(0, 0, n);
        force = true;
      }
      if (i0 < firstPush) firstPush = i0;
      const na = this.pN[p];
      const ca = this.pC[p];
      const kk = TAU / len;
      const H = this.hann;
      for (let i = i0; i < i1; i++) {
        const x = (1 - Math.cos(kk * (t0 + i - s + 0.5))) / len;
        H[i] = x;
        N[i] += na * x;
        C[i] += ca * x;
      }
      // a mode's level in the recipe is its level for a stroke at velocity 1: the pulse's spectrum at that contact is divided out (12 dB at
      // most); a softer, longer contact then darkens the sound on top of the velocity's own weights
      const lv = Math.log(Math.max(this.pVel[p], 0.02));
      const fac = this.f0 * this.detune * Math.pow(2, this.tuneSt / 12) * this.pT1[p];
      for (let k = 0; k < nm; k++) {
        const x = fac * this.ratio[k];
        const q = Math.abs(1 - x * x) < 1e-6 ? 0.5 : Math.abs(Math.sin(Math.PI * x) / (Math.PI * x * (1 - x * x)));
        const a = this.amp[k] * this.pAmp[p] * Math.exp(lv * this.bright * this.oct[k]) * Math.min(4, 1 / Math.max(q, 1e-9));
        const o = k * BLOCK;
        for (let i = i0; i < i1; i++) Fm[o + i] += a * H[i];
      }
    }
    const rat = this.rattle > 0;
    const live = this.live;
    let i = 0;
    while (i < n) {
      const t = t0 + i;
      if (grid && t % CHUNK === 0) {
        // strikes that have started apply their damping, bend and noise colour here (on the clock's 64-sample grid)
        for (let p = 0; p < this.np; p++) {
          if (this.pDone[p] || this.pStart[p] > t) continue;
          this.pDone[p] = 1;
          this.damp = this.pDamp[p];
          if (this.pBend[p] !== 0 || this.bendSt !== 0) {
            this.bendSt = this.pBend[p];
            this.bendT0 = this.pStart[p];
          }
          this.nHz = this.pHz[p];
          this.rNorm = this.pAmp[p] > 0 && nm > 0 ? 1 / (this.pAmp[p] * this.amp[0]) : 0;
          this.dirty = true;
        }
        if (this.dirty || this.bendSt !== 0) this.coefs(t, sr);
      }
      if (t % CHECK === 0 && !this.pushing(t)) {
        // modes that have died away (74 dB under a full stroke) stop; so does the noise
        for (let k = 0; k < nm; k++) {
          if (live[k] && this.re[k] * this.re[k] + this.im[k] * this.im[k] < 4e-8) {
            live[k] = 0;
            this.re[k] = 0;
            this.im[k] = 0;
          }
        }
        if (this.noiseLive && this.nE < 1e-4 && this.cE < 1e-4) {
          this.noiseLive = false;
          this.nE = 0;
          this.cE = 0;
        }
      }
      const step = grid ? CHUNK : CHECK;
      const end = Math.min(n, i + step - (t % step));
      // the modes two at a time, in fixed pairs (0 1, 2 3 ...): a dead mode has a zero state and adds exactly 0, so the sums are the
      // same whichever modes are live, and any block size renders the same samples
      for (let k = 0; k < nm; k += 2) {
        const two = k + 1 < nm;
        if (!force && !live[k] && (!two || !live[k + 1])) {
          if (k === 0 && rat) m0.fill(0, i, end);
          continue;
        }
        const cra = this.cr[k];
        const cia = this.ci[k];
        let rea = this.re[k];
        let ima = this.im[k];
        const oa = k * BLOCK;
        if (!two) {
          if (force) {
            for (let j = i; j < end; j++) {
              const r2 = cra * rea - cia * ima + Fm[oa + j];
              ima = cia * rea + cra * ima;
              rea = r2;
              acc[j] += rea;
            }
          } else {
            for (let j = i; j < end; j++) {
              const r2 = cra * rea - cia * ima;
              ima = cia * rea + cra * ima;
              rea = r2;
              acc[j] += rea;
            }
          }
          if (k === 0 && rat) for (let j = i; j < end; j++) m0[j] = acc[j];
          this.re[k] = rea;
          this.im[k] = ima;
          continue;
        }
        const crb = this.cr[k + 1];
        const cib = this.ci[k + 1];
        let reb = this.re[k + 1];
        let imb = this.im[k + 1];
        const ob = oa + BLOCK;
        if (k === 0 && rat) {
          // the first mode is kept apart too: the rattle follows it
          for (let j = i; j < end; j++) {
            const ra = cra * rea - cia * ima + (force ? Fm[oa + j] : 0);
            ima = cia * rea + cra * ima;
            rea = ra;
            const rb = crb * reb - cib * imb + (force ? Fm[ob + j] : 0);
            imb = cib * reb + crb * imb;
            reb = rb;
            acc[j] += rea + reb;
            m0[j] = rea;
          }
        } else if (force) {
          for (let j = i; j < end; j++) {
            const ra = cra * rea - cia * ima + Fm[oa + j];
            ima = cia * rea + cra * ima;
            rea = ra;
            const rb = crb * reb - cib * imb + Fm[ob + j];
            imb = cib * reb + crb * imb;
            reb = rb;
            acc[j] += rea + reb;
          }
        } else {
          for (let j = i; j < end; j++) {
            const ra = cra * rea - cia * ima;
            ima = cia * rea + cra * ima;
            rea = ra;
            const rb = crb * reb - cib * imb;
            imb = cib * reb + crb * imb;
            reb = rb;
            acc[j] += rea + reb;
          }
        }
        this.re[k] = rea;
        this.im[k] = ima;
        this.re[k + 1] = reb;
        this.im[k + 1] = imb;
      }
      // noise and click: from the first sample a pulse pushes, until the check grid finds them gone
      if (this.hasNoise) {
        if (this.noiseLive) this.noise(i, end, force, N, C, m0, acc);
        else if (force && firstPush < end) {
          this.noiseLive = true;
          this.noise(Math.max(i, firstPush), end, force, N, C, m0, acc);
        }
      }
      i = end;
    }
    if (force) live.fill(1);
    // drop the pulses that are over
    let w = 0;
    const tEnd = t0 + n;
    for (let p = 0; p < this.np; p++) {
      if (this.pDone[p] && this.pStart[p] + this.pLen[p] <= tEnd) continue;
      if (w !== p) {
        this.pStart[w] = this.pStart[p];
        this.pLen[w] = this.pLen[p];
        this.pAmp[w] = this.pAmp[p];
        this.pVel[w] = this.pVel[p];
        this.pT1[w] = this.pT1[p];
        this.pN[w] = this.pN[p];
        this.pC[w] = this.pC[p];
        this.pBend[w] = this.pBend[p];
        this.pHz[w] = this.pHz[p];
        this.pDamp[w] = this.pDamp[p];
        this.pDone[w] = this.pDone[p];
      }
      w++;
    }
    this.np = w;
    // the voice ends when nothing is left (decided on the check grid: the noise is gone and every mode is)
    if (w === 0 && !this.noiseLive) {
      let any = false;
      for (let k = 0; k < nm; k++) if (live[k]) any = true;
      if (!any) {
        this.on = false;
        this.nz1 = 0;
        this.nz2 = 0;
        this.lp = 0;
        this.bendSt = 0;
      }
    }
  }
}

/** One playback of a ringing buffer. */
interface BufVoice {
  on: boolean;
  start: number;
  pos: number;
  rate: number;
  g: number;
  wBright: number;
  lp: number;
  lpK: number;
  fade: number;
  fadeK: number;
  choke: number;
  pan: number;
}

/** What a hit does to one part, and the voices that sound it. */
interface PartState {
  name: string;
  def: PartDef;
  /** One resonator per player (taiko), per person (the crowd's hands) or one. */
  drums: Drum[];
  /** The `r` stroke's resonators (one per player). */
  alts: Drum[];
  bufs: BufVoice[];
  buffer: GongBuffer | null;
  /** The part's resting frequency (its note's, for a tuned part). */
  f: number;
  /** Per-voice stereo offsets and level factors (players and people). */
  spread: number[];
  people: { lvl: number; hz: number }[];
  /** Every person's own hands (the crowd's clap and snap). */
  own: Strike[];
  /** The part's parameters, kept as numbers here (`setParam` writes them): reading them by their dotted names in every block is slow. */
  gain: number;
  pan: number;
  tune: number;
  decay: number;
  lastTune: number;
  lastDecay: number;
}

/** Buffers are deterministic: one per recipe, frequency and sample rate, shared by every instance. */
const BUFFERS = new Map<string, GongBuffer>();
function gongBuffer(part: string, ring: Ring, hz: number, sr: number): GongBuffer {
  const key = `${part}@${hz.toFixed(4)}@${sr}`;
  let b = BUFFERS.get(key);
  if (!b) {
    b = renderGong(sr, ring.spec(hz));
    BUFFERS.set(key, b);
  }
  return b;
}

const mtofLocal = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

export class WorldKit extends ParamBase<ParamSpecs> implements Instrument {
  readonly stereo = true;
  /** A kit of world percussion keys the sidechain only when the mix says `key: true` (and then with its low parts: `keyed`). */
  readonly keysByDefault = false;
  readonly parts: readonly string[];
  readonly kit: string;
  private readonly sr: number;
  private readonly rng: Rng;
  private readonly states: PartState[] = [];
  private readonly byName = new Map<string, PartState>();
  private readonly keyOf: () => Key | null;
  private readonly noteOpts: Partial<Record<NoteOption, number>> = {};
  private readonly players: number;
  private readonly people: number;
  private notesResolved = false;
  /** The instrument's own sample clock (strikes are scheduled on it). */
  private clock = 0;
  private readonly acc = new Float64Array(BLOCK);
  private readonly F = new Float64Array(BLOCK * MAXM);
  private readonly N = new Float64Array(BLOCK);
  private readonly C = new Float64Array(BLOCK);
  private readonly m0 = new Float64Array(BLOCK);

  /** `keyOf` gives the song's key (the default notes of the tuned parts follow it). */
  constructor(ctx: Ctx, input?: WorldKitOpts | string, keyOf: () => Key | null = () => null) {
    const presetName = typeof input === 'string' ? input : ((input?.preset as string | undefined) ?? 'taiko');
    const kitDef = WORLD_KITS[presetName];
    const specs: ParamSpecs = { ...WORLD_SPECS };
    if (kitDef) {
      for (const [part, def] of Object.entries(kitDef.parts)) {
        for (const [k, sp] of Object.entries(WORLD_PART_SPECS)) specs[`${part}.${k}`] = k === 'pan' ? { ...sp, default: def.pan } : sp;
      }
    }
    const o = resolveOpts('worldKit', WORLD_PRESETS, typeof input === 'string' || input === undefined ? presetName : { ...input, preset: presetName }, specs, STRUCT);
    super('WorldKit', specs, o);
    this.kit = presetName;
    const kit = WORLD_KITS[presetName];
    for (const opt of STRUCT) {
      if (o[opt] !== undefined && !kit.options.includes(opt)) {
        const owner = Object.keys(WORLD_KITS).find((k) => WORLD_KITS[k].options.includes(opt));
        throw new Error(`worldKit: option "${opt}" belongs to the ${owner} kit; this is the ${presetName} kit${kit.options.length ? ` (its options: ${kit.options.join(', ')})` : ''}`);
      }
    }
    const int = (name: string, lo: number, hi: number, def: number): number => {
      const v = o[name];
      if (v === undefined) return def;
      if (typeof v !== 'number' || !Number.isInteger(v) || v < lo || v > hi) throw new Error(`worldKit: option "${name}" must be a whole number from ${lo} to ${hi}, got ${String(v)}`);
      return v;
    };
    this.players = int('players', 1, 4, 1);
    this.people = int('people', 4, 24, 12);
    for (const opt of Object.keys(NOTE_OPTIONS) as NoteOption[]) {
      const v = o[opt];
      if (v === undefined) continue;
      let m: number;
      try {
        m = toMidi(v as string | number);
      } catch (e) {
        throw new Error(`worldKit: option "${opt}": ${(e as Error).message}`);
      }
      const r = NOTE_OPTIONS[opt];
      if (!Number.isFinite(m) || m < r.lo || m > r.hi) throw new Error(`worldKit: option "${opt}" is ${String(v)}, outside ${midiToName(r.lo)} .. ${midiToName(r.hi)}`);
      this.noteOpts[opt] = m;
    }
    this.sr = ctx.sr;
    this.rng = new Rng(ctx.seed ^ 0x2c1b3c6d);
    this.keyOf = keyOf;
    this.parts = Object.keys(kit.parts);
    const seeds = new Rng(ctx.seed ^ 0x51ed270b);
    for (const [name, def] of Object.entries(kit.parts)) {
      const st: PartState = {
        name,
        def,
        drums: [],
        alts: [],
        bufs: [],
        buffer: null,
        f: def.ring ? def.ring.f : (def.strike?.f ?? 100),
        spread: [],
        people: [],
        own: [],
        gain: (this.params as Record<string, number>)[`${name}.gain`],
        pan: (this.params as Record<string, number>)[`${name}.pan`],
        tune: (this.params as Record<string, number>)[`${name}.tune`],
        decay: (this.params as Record<string, number>)[`${name}.decay`],
        lastTune: NaN,
        lastDecay: NaN,
      };
      const nv = def.crowd === 'hands' ? this.people : def.strike ? this.players : 0;
      for (let p = 0; p < nv; p++) {
        const d = new Drum((ctx.seed ^ Math.imul(this.states.length * 64 + p + 1, 0x9e3779b1)) | 0);
        if (def.crowd === 'hands' && def.strike) {
          // every pair of hands is a little different: the hollow of the palms, how damped, how loud, where they sit
          const s = def.strike;
          const own: Strike = { ...s, noise: s.noise ? { ...s.noise, hz: s.noise.hz * Math.pow(2, 0.24 * (seeds.next() - 0.5)), q: s.noise.q * (0.75 + 0.5 * seeds.next()), t40: s.noise.t40 * (0.75 + 0.5 * seeds.next()) } : undefined };
          d.bind(own, st.f, 1, ctx.sr);
          st.own.push(own);
          st.spread.push((seeds.next() * 2 - 1) * 0.75);
          st.people.push({ lvl: 0.7 + 0.3 * seeds.next(), hz: own.noise?.hz ?? st.f });
        } else {
          // taiko players: each on their own drum, a few cents apart, spread across the stage
          // (the other players' drums sound their first four modes: the upper ones of four drums at once are a blur that costs a lot)
          const s = def.strike as Strike;
          d.bind(p === 0 ? s : { ...s, modes: s.modes.slice(0, 4) }, st.f, p === 0 ? 1 : Math.pow(2, ((seeds.next() * 2 - 1) * 9) / 1200), ctx.sr);
          st.spread.push(p === 0 ? 0 : [-0.4, 0.4, -0.7][p - 1]);
          st.people.push({ lvl: 1, hz: st.f });
        }
        st.drums.push(d);
        if (def.alt?.strike) {
          const a = new Drum((ctx.seed ^ Math.imul(this.states.length * 64 + p + 33, 0x85ebca6b)) | 0);
          a.bind(def.alt.strike, def.alt.strike.f, 1, ctx.sr);
          st.alts.push(a);
        }
      }
      if (def.ring) for (let i = 0; i < 6; i++) st.bufs.push({ on: false, start: 0, pos: 0, rate: 1, g: 0, wBright: 0, lp: 0, lpK: 1, fade: 1, fadeK: 1, choke: 1, pan: 0 });
      this.states.push(st);
      this.byName.set(name, st);
    }
  }

  setParam(name: string, value: number): void {
    super.setParam(name, value);
    const dot = name.indexOf('.');
    if (dot < 0) return;
    const st = this.byName.get(name.slice(0, dot)) as PartState;
    const v = (this.params as Record<string, number>)[name];
    const k = name.slice(dot + 1);
    if (k === 'gain') st.gain = v;
    else if (k === 'pan') st.pan = v;
    else if (k === 'tune') st.tune = v;
    else st.decay = v;
  }

  /** The note of a note option: given, or from the song's key (C major without one). */
  noteOf(opt: NoteOption): number {
    const given = this.noteOpts[opt];
    if (given !== undefined) return given;
    if (opt === 'timpHiNote') return this.noteOf('timpLoNote') + 7;
    const tonic = this.keyOf()?.tonic ?? 0;
    const from = NOTE_OPTIONS[opt].from;
    return from + ((((tonic - from) % 12) + 12) % 12);
  }

  /** Tunes the tuned parts to their notes (once the key is known: the Song calls prepare before it renders). */
  private resolveNotes(): void {
    this.notesResolved = true;
    for (const st of this.states) {
      const opt = st.def.tunedBy;
      if (!opt) continue;
      st.f = mtofLocal(this.noteOf(opt));
      for (const d of st.drums) {
        d.f0 = st.f;
        d.dirty = true;
      }
      for (const a of st.alts) {
        a.f0 = st.f;
        a.dirty = true;
      }
      if (st.buffer) st.buffer = null;
    }
  }

  /** Builds the buffers of the long ringing parts the track uses (all of them for null), and tunes the tuned parts. */
  prepare(used: Set<string> | null): void {
    this.resolveNotes();
    for (const st of this.states) {
      if (!st.def.ring || st.buffer) continue;
      if (used && !used.has(st.name)) continue;
      st.buffer = gongBuffer(st.name, st.def.ring, st.f, this.sr);
    }
  }

  /** With `key: true` on the channel only the parts that carry the low end trigger the sidechain. */
  keyed(part: string): boolean {
    return this.byName.get(part)?.def.low === true;
  }

  /** A note pattern plays the parts in order from C2 (36 the first part, 37 the second ...), round and round. */
  noteOn(note: number, vel: number, dur: number, flags: number): void {
    const n = this.parts.length;
    this.hit(this.parts[((((Math.round(note) - 36) % n) + n) % n)], vel, dur, flags);
  }
  noteOff(): void {}

  hit(part: string, vel: number, _dur: number, flags: number): void {
    if (!this.notesResolved) this.resolveNotes();
    const st = part === '' ? this.states[0] : this.byName.get(part);
    if (!st) throw new Error(`worldKit (${this.kit}): no part "${part}". Parts: ${this.parts.join(', ')}`);
    const v = Math.min(1, Math.max(0, vel));
    for (const c of st.def.chokes ?? []) this.choke(c);
    const now = this.clock;
    if (flags & FLAG.FLAM) {
      // a soft grace stroke, then the stroke itself
      this.strike(st, now, v * 0.38, flags & ~FLAG.ACCENT);
      this.strike(st, now + Math.round((0.018 + 0.004 * this.rng.next()) * this.sr), v, flags);
    } else this.strike(st, now, v, flags);
  }

  /** Stops a part that is ringing (a flat hand on the head): it rings on at a small fraction of its length until its next stroke. */
  private choke(name: string): void {
    const st = this.byName.get(name);
    if (!st) return;
    for (const d of st.drums) {
      if (!d.on) continue;
      d.damp = Math.min(d.damp, CHOKE);
      d.dirty = true;
    }
    for (const b of st.bufs) if (b.on) b.fadeK = Math.min(b.fadeK, Math.exp(-LN100 / (0.15 * this.sr)));
  }

  private strike(st: PartState, at: number, vel: number, flags: number): void {
    const def = st.def;
    if (def.ring) {
      this.ring(st, at, vel, flags);
      return;
    }
    const rim = (flags & FLAG.RIM) !== 0 && def.alt !== undefined;
    const taps = def.taps ?? [[0, 1]];
    if (def.crowd === 'hands') {
      // every person claps once, in slots spread over the crowd's 30 ms, each with a little jitter: the order changes from hit to hit
      const n = st.drums.length;
      // (muted: cupped, damped hands, the crowd tight together)
      const span = ((22 + 0.7 * n) / 1000) * this.sr * (flags & FLAG.MUTE ? 0.3 : 1);
      const order = Array.from({ length: n }, (_, i) => i);
      for (let i = n - 1; i > 0; i--) {
        const j = Math.floor(this.rng.next() * (i + 1));
        const t = order[i];
        order[i] = order[j];
        order[j] = t;
      }
      for (let p = 0; p < n; p++) {
        const slot = (order[p] + 0.5 + 0.6 * (this.rng.next() - 0.5)) / n;
        this.pulse(st.drums[p], st.own[p], at + Math.round(slot * span), vel * (0.9 + 0.1 * this.rng.next()), flags, false, st.people[p].lvl);
      }
      return;
    }
    if (def.crowd === 'feet') {
      // every foot lands on the same boards, within about 25 ms
      const span = ((18 + 0.6 * this.people) / 1000) * this.sr * (flags & FLAG.MUTE ? 0.3 : 1);
      for (let p = 0; p < this.people; p++) {
        const slot = (p + 0.5 + 0.8 * (this.rng.next() - 0.5)) / this.people;
        this.pulse(st.drums[0], def.strike as Strike, at + Math.round(slot * span), vel * (0.75 + 0.25 * this.rng.next()), flags, false, 1 / Math.sqrt(this.people / 12));
      }
      return;
    }
    if (def.scatter) {
      // a chain: impacts spread over the span, falling 40 dB over it
      // (muted: the chain falls on a cloth, a quarter as long)
      const { n } = def.scatter;
      const span = def.scatter.span * (flags & FLAG.MUTE ? 0.25 : 1);
      for (let i = 0; i < n; i++) {
        const t = (span * (i + 0.3 + 0.4 * this.rng.next())) / n;
        const lv = Math.pow(0.01, t / span) * (0.7 + 0.3 * this.rng.next());
        this.pulse(st.drums[0], def.strike as Strike, at + Math.round(t * this.sr), vel, flags, false, lv);
      }
      return;
    }
    for (let p = 0; p < st.drums.length; p++) {
      // the other players of a taiko ensemble strike a few ms after the first
      const dt = p === 0 ? 0 : Math.round((0.003 + 0.013 * this.rng.next()) * this.sr);
      const vp = p === 0 ? vel : vel * (0.88 + 0.12 * this.rng.next());
      for (const [tt, tv] of taps) {
        const t = at + dt + Math.round(tt * this.sr);
        if (rim && def.alt) {
          if (def.alt.strike) this.pulse(st.alts[p], def.alt.strike, t, vp * tv, flags, false);
          if (def.alt.drum > 0) this.pulse(st.drums[p], def.strike as Strike, t, vp * tv * def.alt.drum, flags & ~FLAG.RIM, def.alt.noBend === true);
        } else this.pulse(st.drums[p], def.strike as Strike, t, vp * tv, flags, false);
      }
    }
  }

  /** One force pulse into a resonator: velocity sets its strength and its contact time (brightness), the noise and the click. */
  private pulse(d: Drum, s: Strike, at: number, vel: number, flags: number, noBend: boolean, scale = 1): void {
    const tone = this.params.tone;
    const v = Math.max(0.02, vel);
    const c1 = s.contact * Math.pow(2, -tone);
    let contact = c1 * Math.pow(v, -0.35);
    if (flags & FLAG.ACCENT) contact *= 0.85;
    if (flags & FLAG.GHOST) contact *= 1.2;
    contact = Math.min(40, Math.max(0.1, contact));
    const g = Math.pow(v, 1.3) * (flags & FLAG.ACCENT ? 1.12 : 1) * scale;
    const nAmp = s.noise ? s.noise.level * g * Math.pow(v, 1.5) : 0;
    const cAmp = s.click ? s.click.level * g * v * v : 0;
    const bend = noBend || !s.bend ? 0 : s.bend[0] * (s.bend[0] > 0 ? v : 1);
    const hz = (s.noise?.hz ?? 1000) * Math.pow(2, 0.8 * (v - 0.8) + 0.5 * tone);
    d.schedule(at, Math.round((contact / 1000) * this.sr), Math.max(0.1, c1) / 1000, v, g, nAmp, cAmp, bend, hz, flags & FLAG.MUTE ? MUTE : 1);
  }

  /** A stroke on a long ringing part: a new playback of its buffer (a stroke on a ringing gong adds to it). */
  private ring(st: PartState, at: number, vel: number, flags: number): void {
    const ring = st.def.ring as Ring;
    if (!st.buffer) st.buffer = gongBuffer(st.name, ring, st.f, this.sr);
    // a muted stroke is a hand on the gong: what was ringing dies away at the muted rate too
    if (flags & FLAG.MUTE) {
      const k = Math.exp(-LN100 / (MUTE * ring.t40 * this.sr));
      for (const o of st.bufs) if (o.on) o.fadeK = Math.min(o.fadeK, k);
    }
    const live = st.bufs.filter((b) => b.on && b.choke >= 1);
    if (live.length >= 3) {
      let old = live[0];
      for (const b of live) if (b.start < old.start) old = b;
      old.choke = 0.9999;
    }
    let b = st.bufs.find((x) => !x.on);
    if (!b) {
      b = st.bufs[0];
      for (const x of st.bufs) if (x.choke < b.choke) b = x;
    }
    const v = Math.max(0.02, vel);
    const tone = this.params.tone;
    b.on = true;
    b.start = at;
    b.pos = 0;
    b.g = Math.pow(v, 1.3) * (flags & FLAG.ACCENT ? 1.12 : 1);
    b.wBright = Math.min(2, Math.pow(v, 1.2) * Math.pow(2, tone));
    const fc = 1200 * Math.pow(2, 3.5 * v + 1.2 * tone);
    b.lpK = 1 - Math.exp((-TAU * Math.min(fc, this.sr * 0.45)) / this.sr);
    b.lp = 0;
    b.fade = 1;
    b.fadeK = flags & FLAG.MUTE ? Math.exp(-LN100 / (MUTE * ring.t40 * this.sr)) : 1;
    b.choke = 1;
    b.rate = 1;
    b.pan = 0;
  }

  process(l: Float64Array, r: Float64Array, n: number): void {
    const out = dbToLin(this.params.level);
    const sr = this.sr;
    const acc = this.acc;
    const t0 = this.clock;
    for (const st of this.states) {
      // a part with nothing sounding costs nothing (its parameters are read when it sounds again)
      let on = false;
      for (const d of st.drums) if (d.on) on = true;
      for (const d of st.alts) if (d.on) on = true;
      for (const b of st.bufs) if (b.on) on = true;
      if (!on) continue;
      const g = out * dbToLin(st.gain + st.def.gain);
      const pan = st.pan;
      const tune = st.tune;
      const decay = st.decay;
      const changed = tune !== st.lastTune || decay !== st.lastDecay;
      st.lastTune = tune;
      st.lastDecay = decay;
      const drums = st.drums;
      for (let v = 0; v < drums.length + st.alts.length; v++) {
        const d = v < drums.length ? drums[v] : st.alts[v - drums.length];
        if (changed) {
          d.tuneSt = tune;
          d.decayMul = decay;
          d.dirty = true;
        }
        if (!d.on) continue;
        acc.fill(0, 0, n);
        d.render(t0, n, sr, acc, this.F, this.N, this.C, this.m0);
        const pp = Math.max(-1, Math.min(1, pan + st.spread[v % drums.length]));
        const a = (pp + 1) * 0.25 * Math.PI;
        const gl = g * Math.cos(a) * Math.SQRT2;
        const gr = g * Math.sin(a) * Math.SQRT2;
        for (let i = 0; i < n; i++) {
          l[i] += acc[i] * gl;
          r[i] += acc[i] * gr;
        }
      }
      if (st.buffer) this.renderBufs(st, t0, n, l, r, g, pan, tune, decay);
    }
    this.clock += n;
  }

  private renderBufs(st: PartState, t0: number, n: number, l: Float64Array, r: Float64Array, g: number, pan: number, tune: number, decay: number): void {
    const buf = st.buffer as GongBuffer;
    const body = buf.body;
    const bright = buf.bright;
    const len = body.length;
    const sr = this.sr;
    const rate = Math.pow(2, tune / 12);
    const t40 = (st.def.ring as Ring).t40;
    // decay below 1 shortens the ring: an extra fade at the rate that brings the first mode's 40 dB down to decay x its time
    const extra = decay < 1 ? Math.exp(-(LN100 * (1 / decay - 1)) / (t40 * sr)) : 1;
    const pp = Math.max(-1, Math.min(1, pan));
    const a = (pp + 1) * 0.25 * Math.PI;
    const gl = g * Math.cos(a) * Math.SQRT2;
    const gr = g * Math.sin(a) * Math.SQRT2;
    const chokeStep = 1 / (0.015 * sr);
    for (const b of st.bufs) {
      if (!b.on) continue;
      let i = Math.max(0, b.start - t0);
      if (i >= n) continue;
      let { pos, lp, fade, choke } = b;
      const fk = b.fadeK * extra;
      const lpK = b.lpK;
      const w = b.wBright;
      const gv = b.g;
      const whole = rate === 1;
      for (; i < n; i++) {
        const i0 = pos | 0;
        if (i0 + 1 >= len) {
          b.on = false;
          break;
        }
        let x: number;
        let h: number;
        if (whole) {
          // untuned: the buffer as it is, sample for sample
          x = body[i0];
          h = bright[i0];
        } else {
          const fr = pos - i0;
          x = body[i0] + fr * (body[i0 + 1] - body[i0]);
          h = bright[i0] + fr * (bright[i0 + 1] - bright[i0]);
        }
        lp += lpK * (h - lp);
        let y = (x + lp * w) * gv * fade;
        if (choke < 1) {
          choke -= chokeStep;
          if (choke <= 0) {
            b.on = false;
            break;
          }
          y *= choke;
        }
        l[i] += y * gl;
        r[i] += y * gr;
        fade *= fk;
        pos += rate;
        if (fade < 3e-5) {
          b.on = false;
          break;
        }
      }
      b.pos = pos;
      b.lp = lp;
      b.fade = fade;
      b.choke = choke;
    }
  }

  /** The parts whose buffers have been built (for the tests: only the parts a track uses). */
  get buffered(): string[] {
    return this.states.filter((st) => st.buffer !== null).map((st) => st.name);
  }

  active(): boolean {
    for (const st of this.states) {
      for (const d of st.drums) if (d.on) return true;
      for (const d of st.alts) if (d.on) return true;
      for (const b of st.bufs) if (b.on) return true;
    }
    return false;
  }

  /** For the guide and the lab: the frequency (Hz) of a part's lowest strong mode and its time to fall 40 dB, as the recipe says. */
  recipe(part: string): { f: number; t40: number; tuned: boolean } {
    if (!this.notesResolved) this.resolveNotes();
    const st = this.byName.get(part);
    if (!st) throw new Error(`worldKit (${this.kit}): no part "${part}"`);
    const d = st.def;
    const t40 = d.t40 ?? (d.ring ? d.ring.t40 : (d.strike as Strike).modes.length ? (d.strike as Strike).modes[0][1] : (d.strike as Strike).noise?.t40 ?? 0);
    // a crowd's hands: the middle (on a log scale) of every person's own hands
    const f = d.crowd === 'hands' ? Math.exp(st.people.reduce((a, q) => a + Math.log(q.hz), 0) / st.people.length) : st.f;
    return { f, t40, tuned: d.tunedBy !== undefined };
  }
}

export type { GongMode };
