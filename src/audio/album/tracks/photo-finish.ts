// Photo Finish: melodic dubstep for the album "Xeno-Racer Vol. 1", side B: the sprint. The last lap: two cars side by side out of the
// last corner, a pass in the slipstream and the pass back, the line, and the photograph that decides it.
// 156 BPM in half time, G minor; the last corner turns to the relative Bb major and the sprint stays there.
//
// THE IDEA: two lead voices race for one tune. The red car is on the left (five saws: buzzy), the blue car on the right (a thin pulse
// pair with an FM partner: hollow, glassy). Both are mono, so that the pan places them. Whoever plays a bar's gallop on the downbeat
// leads. The other is in the slipstream: it plays the same notes later (one beat later in the verse, half a bar later in the drops,
// under the leader's long note), tucked in behind the leader on the leader's side, quieter, darker and further away. To pass, it pulls
// out across the road to its own side, opens up, and starts to play first. The exchange tightens through the song (a stretto):
//   drop 1    red leads eight bars; blue pulls out over four and leads the last four (the pass: a whoosh goes by, left to right)
//   drop 2    blue leads eight bars; red draws alongside for four (the line under the hook, in step) and takes the last four (the pass back)
//   sprint    four bars each (red, blue); two bars each; one bar each; half a bar each (the gallop alone, a step higher every time);
//             then the hook neck and neck, the tune and the line under it changing hands every bar; then four bars in unison to the line
//
// THE HOOK (D5 to F6) is eight bars over a bass that climbs, G Bb Eb F | G Bb C D:
//   Gm    D G Bb-A-G D'--      the gallop (eighth, eighth, two sixteenths, eighth) and a leap of a fifth to a long note on the snare
//   Bb    D' Bb F-G-Bb F--     the same gallop turned downwards
//   Eb    Eb. D. Bb  C. Bb. G  the straight: two falling threes, the second a third under the first
//   F     A C D-C-A C--        the gallop again
//   Gm    D G Bb-A-G D'--
//   Bb    D' Bb F-G-Bb F'--    as bar 2, but the long note goes up: F6, the peak
//   Cm7   Eb. D. Bb  C. Bb. G
//   Dsus4 D    A G-- F#--      a 4-3 over the dominant (the second eight of a drop closes instead: Cm7 D | Gm, through F# to G)
// Half a bar behind, the gallops fall under the leader's long notes, and bar 3 follows itself in thirds (its second half is its first
// half a third lower). The sprint keeps every note of the hook and changes the ground under it: Bb | Bb/D | Eb | F | Gm | Bb/D | Eb | F,
// the tune heard from the major tonic, its last bar bent from F# to F. The last four bars climb Eb F Gm F/A under the gallop in unison,
// twice a bar and a step higher every bar, and a scale runs up to Bb6 on the line.
//
// A second theme, the tow (verse, break, the last corner), is all long notes over Eb F Gm Bb/D (VI VII i: a rotation of the hook's
// chords): the leader sings it legato and the follower plays it one beat behind, a round. In the last corner the two play it together
// for the first time, in thirds and sixths, and then wait on the dominant of Bb with two long notes a third apart.
//
// THE PHOTOGRAPH: the line is one hit (both cars on Bb6); the shutter clicks half a bar later and cuts every tail off; after a breath
// of silence the picture is one held chord, Bb with its sixth and ninth (Bb F C D G: the G minor chord inside the Bb major one), both
// cars on the same Bb5 with their vibrato stopped.
//
// Other things that run through it: a lap timer (a muted pluck in eighths) under the quiet sections, a growl that gallops after the
// snare with the follower (drops), talks (drop 2) and wubs in eighths (the sprint, in double time: a two-step, snare on 2 and 4), and
// the engines revving at the end of every build (the growl's wobble doubling every bar, then an octave slide).
//
//   bars      section  what happens
//   0-8       intro    the lap timer and a pad opening; the hook's first half on the red car, its second half on the blue one
//   8-16      verse    the tow theme: red leads, blue one beat behind; a light half-time beat
//   16-24     build    red teases the hook's first half with blue in its tow, then the gallop closer and closer; a silent beat
//   24-40     drop     the pass in the slipstream (see above); the gallop bass; held chords, then stabs and an arpeggio
//   40-56     break    the tow theme on a bell over the timer; then blue leads it with red one beat behind, and the beat comes back
//   56-64     build2   blue teases, red follows; the chords strike the gallop
//   64-80     drop2    the pass back; the talking growl; the beat holds its breath for two beats before red takes the lead
//   80-88     corner   the tow theme side by side; four bars on the dominant of Bb while everything winds up
//   88-116    sprint   Bb major: eight bars in half time, sixteen in double time, four in unison (the kick on every beat, the snare rolling)
//   116-120   photo    the hit, the shutter, the silence, the picture (and six seconds for it to ring)
//
// Clashes meant: none. CLASH=1 and CLASH=2 are clean. One passing note that the check does not look at: in the last bar the scale's Bb5
// runs over the bass's A (an eighth, three and four octaves above it).
//
// Probe:  ALBUM=1 ONLY=photo-finish AUTOTRIM=1 SPEC=1 CLASH=1 npx vitest run tests/probes/album-render.test.ts
import { defineTrack, fx } from '../song';
import type { GrowlOpts, SynthOpts } from '../song';

// ── patches (README section 11: plain option objects) ────────────────────────────────────────────────────────────────

/** The red car, on the left: five saws and a square an octave down, mono so that the pan places it. Quick enough for the gallop's
 * sixteenths (a fingered glide: only slid notes scoop). */
export const RED: SynthOpts = {
  mode: 'legato', voices: 1, mono: true, glideMode: 'fingered', glide: 0.025,
  layers: [
    { wave: 'saw', unison: 5, detune: 1, phase: 'free' },
    { wave: 'square', octave: -1, level: 0.28, phase: 'free' },
  ],
  filter: 'lp', cutoff: 5200, res: 0.12, envAmt: 0.8, fAttack: 0.003, fDecay: 0.3, fSustain: 0.55, keytrack: 0.6,
  attack: 0.006, decay: 0.3, sustain: 0.9, release: 0.18,
  vibDepth: 16, vibRate: 5.6, vibDelay: 0.28, unisonDetune: 14,
};

/** The blue car, on the right: a thin pulse pair with a glassy FM partner and a filter that bites at every note. Hollow where the red
 * one is buzzy. */
export const BLUE: SynthOpts = {
  mode: 'legato', voices: 1, mono: true, glideMode: 'fingered', glide: 0.02,
  layers: [
    { wave: 'pulse', unison: 2, detune: 0.5, phase: 'free' },
    { wave: 'fm', level: 0.5 },
    { wave: 'sine', octave: 1, level: 0.15 },
  ],
  pw: 0.3, pwmDepth: 0.08, pwmRate: 0.6, unisonDetune: 9,
  fmRatio: 2, fmIndex: 2.2, fmDecay: 0.25, fmSustain: 0.35,
  filter: 'lp', cutoff: 3400, res: 0.28, envAmt: 1.3, fAttack: 0.002, fDecay: 0.2, fSustain: 0.5, keytrack: 0.7,
  attack: 0.004, decay: 0.25, sustain: 0.88, release: 0.16,
  vibDepth: 14, vibRate: 6, vibDelay: 0.3,
  level: -3.5, // measured alone on the hook it was 3.7 LU above the red car
};

/** The lap timer: a muted pluck ticking in eighths. */
export const TICK: SynthOpts = { preset: 'pluck', cutoff: 1300, decay: 0.2, release: 0.1 };

/** The drops' bass: the classic growl with a bark at the start of every note (the short notes of its gallop never reach the wobble). */
export const GROWL_MAIN: GrowlOpts = {
  preset: 'dubstep-growl', sub: 0, width: 0.5,
  cutoff: 400, res: 0.4, lfoRate: 1, lfoPhase: 0.75, lfoDepth: 2.8, lfoFm: 2, lfoVowel: 1, vowel: 0.5, formant: 0.55,
  fmMix: 0.45, fmIndex: 2.8, drive: 16, fold: 0.22, clip: 7, tone: 8500, release: 0.05, envAmt: 1.6, envDecay: 0.09,
};
/** Drop 2's first eight: the talking growl, its vowel moved up so that it speaks in the upper mids. */
export const GROWL_TALK: GrowlOpts = {
  preset: 'yoi', sub: 0, width: 0.6, vowel: 1, cutoff: 800, lfoPhase: 0.75, lfoRate: 1, lfoVowel: 2.2, formant: 0.8, fmMix: 0.5, fmIndex: 3.5,
  lfoFm: 2.5, drive: 17, fold: 0.2, tone: 9000, release: 0.05,
};
/** The sprint's bass: an eighth-note wub locked to the beat grid, so that its short notes all wobble in step. */
export const GROWL_RUN: GrowlOpts = {
  preset: 'wub', sub: 0, width: 0.5, lfoSync: 'beat', lfoRate: 2, lfoPhase: 0.75, cutoff: 300, lfoDepth: 3.2, fmMix: 0.3, formant: 0.3, vowel: 0.6,
  drive: 14, fold: 0.15, tone: 8500, release: 0.05,
};

// ── harmony ──────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A bar of a progression: one chord, or two that share it half and half. */
type Bar = string | readonly [string, string];

/** Hand-voiced chords, kept low (F3-A4): the saws' upper octave then stays clear of the tune's A, D and F#. */
const V: Record<string, string[]> = {
  Gm: ['G3', 'Bb3', 'D4', 'G4'],
  Bb: ['F3', 'Bb3', 'D4', 'F4'],
  'Bb/D': ['F3', 'Bb3', 'D4', 'F4'],
  Eb: ['G3', 'Bb3', 'Eb4', 'G4'],
  'Eb/G': ['G3', 'Bb3', 'Eb4', 'G4'],
  F: ['F3', 'A3', 'C4', 'F4'],
  'F/A': ['F3', 'C4', 'F4'], // no third: the bass has it, and the scale run of the last bar passes through Bb
  Cm7: ['G3', 'Bb3', 'C4', 'Eb4'],
  Dsus: ['G3', 'A3', 'D4', 'A4'],
  D: ['F#3', 'A3', 'D4', 'A4'],
};
/** The bass note of each chord: the sub's (G1 .. F2); the growls play the same notes. */
const ROOT: Record<string, string> = {
  Gm: 'G1', Bb: 'Bb1', 'Bb/D': 'D2', Eb: 'Eb2', 'Eb/G': 'G1', F: 'F2', 'F/A': 'A1', Cm7: 'C2', Dsus: 'D2', D: 'D2',
};
/** The lap timer's note under the hook: a chord tone near D5 (G over Eb: the pluck's upper octave would put an Eb6 against the hook's D6). */
const TICK_HOOK: Record<string, string> = {
  Gm: 'D5', Bb: 'D5', 'Bb/D': 'D5', Eb: 'G5', 'Eb/G': 'G5', F: 'C5', 'F/A': 'C5', Cm7: 'C5', Dsus: 'D5', D: 'D5',
};
/** The lap timer's note over the tow theme: G and F above it, and the 4-3 of the dominant. */
const TICK_TOW: Record<string, string> = { Eb: 'G5', F: 'F5', Gm: 'G5', 'Bb/D': 'F5', Dsus: 'G5', D: 'F#5' };

/** The arpeggio's notes (D4-D5; its pluck sounds an octave above too, so Eb stays at Eb4, under the hook's D6). */
const ARP: Record<string, string[]> = {
  Gm: ['G4', 'Bb4', 'D5'], Bb: ['F4', 'Bb4', 'D5'], 'Bb/D': ['F4', 'Bb4', 'D5'], Eb: ['Eb4', 'G4', 'Bb4'], 'Eb/G': ['Eb4', 'G4', 'Bb4'],
  F: ['F4', 'A4', 'C5'], 'F/A': ['F4', 'C5', 'F5'], Cm7: ['Eb4', 'G4', 'C5'], Dsus: ['D4', 'G4', 'A4'], D: ['D4', 'F#4', 'A4'],
};

const PD: Bar[] = ['Gm', 'Bb', 'Eb', 'F', 'Gm', 'Bb', 'Cm7', ['Dsus', 'D']]; // the hook's eight: i III VI VII, a rising bass, a half close
const PE: Bar[] = ['Gm', 'Bb', 'Eb', 'F', 'Gm', 'Bb', ['Cm7', 'D'], 'Gm']; // the second eight of a drop: a full close
const PV: Bar[] = ['Eb', 'F', 'Gm', 'Bb/D', 'Eb', 'F', 'Gm', ['Dsus', 'D']]; // the tow theme: VI VII i, a rotation of the hook's
const PV2: Bar[] = ['Eb', 'F', 'Bb/D', 'Gm', 'Eb', 'F', 'Gm', ['Dsus', 'D']]; // the break's second eight: Bb before Gm, a first glimpse of the major
const PB: Bar[] = ['Gm', 'Bb', 'Eb', 'F', 'Eb', 'F', 'D', 'D']; // the builds: they end on the dominant
const PC: Bar[] = ['Eb', 'F', 'Gm', 'Bb/D', 'Eb', 'Eb', 'F', 'F']; // the last corner: it turns to Bb major and waits on its dominant
const PM: Bar[] = ['Bb', 'Bb/D', 'Eb', 'F', 'Gm', 'Bb/D', 'Eb', 'F']; // the sprint: the hook's own notes heard from the major tonic
const PM2: Bar[] = ['Bb', 'Bb/D', 'Eb', 'F', 'Gm', 'Bb/D', ['Eb', 'F'], ['Eb/G', 'F/A']]; // its second time: the bass climbs a scale under the half-bar trades
const PF: Bar[] = ['Eb', 'F', 'Gm', 'F/A']; // the last four bars: the bass climbs Eb F G A to the line

/** One stretch of steps on a rhythm: 'x' strikes (X accented), '-' holds, '.' rests. `what` is a note or a chord. */
function strike(what: string | readonly string[], rhythm: string): string {
  const r = rhythm.replace(/\s/g, '');
  const head = typeof what === 'string' ? what : `[${what.join(',')}]`;
  const out: string[] = [];
  for (let i = 0; i < r.length; ) {
    if (r[i] === 'x' || r[i] === 'X') {
      let n = 1;
      while (r[i + n] === '-') n++;
      out.push(`${head}${r[i] === 'X' ? '!' : ''}:${n}`);
      i += n;
    } else {
      out.push('.');
      i++;
    }
  }
  return out.join(' ');
}
/** A progression mapped through a table and struck on a 16-step rhythm (one rhythm, or one per bar, cycling). A bar of two chords
 * strikes the second chord on beat 3 even when the rhythm holds there. */
function onBars(prog: readonly Bar[], table: Record<string, string | readonly string[]>, rhythm: string | readonly string[]): string {
  return prog
    .map((bar, i) => {
      const r = (typeof rhythm === 'string' ? rhythm : rhythm[i % rhythm.length]).replace(/\s/g, '');
      if (typeof bar === 'string') return strike(table[bar], r);
      const second = r.slice(8);
      return `${strike(table[bar[0]], r.slice(0, 8))} ${strike(table[bar[1]], second.startsWith('-') ? `x${second.slice(1)}` : second)}`;
    })
    .join(' | ');
}
/** A sixteenth-note arpeggio over a progression: the chord's notes in turn, from the lowest, on the x steps of a 16-step mask. */
function arpBars(prog: readonly Bar[], mask: string): string {
  return prog
    .map((bar) => {
      const out: string[] = [];
      let k = 0;
      let prev = '';
      for (let i = 0; i < 16; i++) {
        const name = typeof bar === 'string' ? bar : bar[i < 8 ? 0 : 1];
        if (name !== prev) k = 0;
        prev = name;
        out.push(mask[i] === 'x' ? ARP[name][k++ % ARP[name].length] : '.');
      }
      return out.join(' ');
    })
    .join(' | ');
}
/** A note name an octave up ('Eb2' gives 'Eb3'). */
function up(note: string): string {
  const m = /^([A-G][#b]?)(-?\d+)$/.exec(note);
  if (!m) throw new Error(`up: bad note ${note}`);
  return `${m[1]}${Number(m[2]) + 1}`;
}
/** A bass line: every bar of the progression through a template (cycling) in which `r` is the bar's bass note and `R` the octave
 * above it. A bar of two chords uses the two half-bar templates of `split`. */
function bassBars(prog: readonly Bar[], tpl: readonly string[], split: readonly [string, string] = ['r:6 . .', '. . r:2 r r r:2']): string {
  const fill = (t: string, root: string): string =>
    t
      .split(/\s+/)
      .map((tok) => (tok.startsWith('r') ? root + tok.slice(1) : tok.startsWith('R') ? up(root) + tok.slice(1) : tok))
      .join(' ');
  return prog.map((bar, i) => (typeof bar === 'string' ? fill(tpl[i % tpl.length], ROOT[bar]) : `${fill(split[0], ROOT[bar[0]])} ${fill(split[1], ROOT[bar[1]])}`)).join(' | ');
}

// ── the hook (D5-F6), one bar a line ───────────────────────────────────────────────────────────────────────────────────
// Every bar but the third is a gallop (eighth, eighth, two sixteenths, eighth) and a long note on the snare.
const REST = '. . . . . . . . . . . . . . . .';
const H1 = 'D5:2 G5:2 Bb5 A5 G5:2 D6:6 . .'; // out of the corner: a fourth, a third, a turn, and the leap of a fifth to D6
const H2 = 'D6:2 Bb5:2 F5 G5 Bb5:2 F5:6 . .'; // the same gallop turned downwards, from that D6 to the low F
const H3 = 'Eb6:3 D6:3 Bb5:2 C6:3 Bb5:3 G5:2'; // the straight: two falling threes, the second a third under the first
const H4 = 'A5:2 C6:2 D6 C6 A5:2 C6:6 . .'; // the gallop again, landing on the fifth of F
const H6 = 'D6:2 Bb5:2 F5 G5 Bb5:2 F6!~:6 . .'; // bar 2 once more, but the long note goes up: F6, the peak
const H8 = 'A5:2 G5:6 F#5:6 . .'; // the half close: a 4-3 over the dominant
const H8M = 'A5:2 G5:6 F5:6 . .'; // the same bar in Bb major: the ninth of F falls to its root
const H15 = 'Eb6:3 D6:3 Bb5:2 C6:3 A5:3 F#5:2'; // the full close: the second three falls through the dominant
const H16 = 'G5:12 . . . .';
const HOOK = [H1, H2, H3, H4, H1, H6, H3, H8];

// the slipstream: the other car plays each gallop half a bar later, under the leader's long note (bar 3 follows itself in thirds); where
// the echo of a falling three would spill into the next chord it is bent to that chord
const E1 = '. . . . . . . . D5:2 G5:2 Bb5 A5 G5:2';
const E2 = '. . . . . . . . D6:2 Bb5:2 F5 G5 Bb5:2';
const E3 = '. . . . . . . . Eb6:3 D6:3 Bb5:2';
const E4 = 'C6:3 A5:3 F5:2 A5:2 C6:2 D6 C6 A5:2';
const E8 = 'D6:3 A5:3 G5:2 . . . . . . . .';
const E8M = 'C6:3 A5:3 F5:2 . . . . . . . .';
const E15 = '. . . . . . . . A5:3 F#5:3 D5:2';
const E16 = 'Bb5:12 . . . .';
const ECHO = [E1, E2, E3, E4, E1, E2, E3, E8];

// side by side: the line under the hook, in its rhythm (thirds where they are chord tones, fourths and sixths elsewhere)
const N1 = 'Bb4:2 D5:2 G5 F5 D5:2 Bb5:6 . .';
const N2 = 'Bb5:2 F5:2 D5 C5 D5:2 D5:6 . .';
const N3 = 'C6:3 Bb5:3 G5:2 G5:3 G5:3 Eb5:2';
const N4 = 'F5:2 A5:2 A5:2 F5:2 A5:6 . .';
const N6 = 'Bb5:2 F5:2 D5 C5 D5:2 D6:6 . .';
const N8M = 'F5:2 C5:6 C5:6 . .';

// the tow theme (verse, break, the last corner): long notes, to be followed one beat behind. Its rhythm is quarter, half, quarter and
// dotted quarter, eighth, dotted quarter; every note that the follower carries over a bar line belongs to the next chord too
const TOW = 'G4:4 D5:8 C5:4 | C5:6 A4:2 F4:6 . . | G4:4 D5:8 F5:4 | D5:6 Bb4:2 D5:6 . . | Bb4:4 G5:8 F5:4 | A5:6 F5:2 C5:6 . . | D5:4 Bb4:8 G4:4 | A4:12 . . . .';
// the last corner: its first half an octave up, the two cars together at last (the blue one a third, a fourth or a sixth below)
const CORNER_RED = 'G5:4 D6:8 C6:4 | C6:6 A5:2 F5:6 . . | G5:4 D6:8 F6:4 | D6:6 Bb5:2 D6:6 . .';
const CORNER_BLUE = 'Eb5:4 Bb5:8 G5:4 | A5:6 F5:2 C5:6 . . | D5:4 Bb5:8 D6:4 | Bb5:6 F5:2 Bb5:6 . .';

// the builds, bars 5-8: the gallop on Eb and on F, then one bar of half-bar trades over the dominant and a held fifth
const B5 = 'Bb4:2 Eb5:2 G5 F5 Eb5:2 G5:6 . .';
const B5E = '. . . . . . . . Bb4:2 Eb5:2 G5 F5 Eb5:2';
const B6 = 'C5:2 F5:2 A5 G5 F5:2 A5:6 . .';
const B6E = '. . . . . . . . C5:2 F5:2 A5 G5 F5:2';
const B7 = 'A4:2 D5:2 F#5 E5 D5:2 . . . . . . . .';
const B7E = '. . . . . . . . D5:2 F#5:2 A5 F#5 A5:2';
const B8 = 'D5:2 F#5:2 A5:2 D6:6 . . . .';
const B8E = 'A4:2 D5:2 F#5:2 A5:6 . . . .';
const BUILD_LEAD = [H1, H2, H3, H4, B5, B6, B7, B8];
const BUILD_ECHO = [E1, E2, E3, E4, B5E, B6E, B7E, B8E];

// the stretto's last step: half a bar each, the gallop on Eb, F, Eb/G, F/A (the bass climbing under it)
const T7R = 'Bb4:2 Eb5:2 G5 F5 Eb5:2 . . . . . . . .';
const T7B = '. . . . . . . . C5:2 F5:2 A5 G5 F5:2';
const T8R = 'Eb5:2 G5:2 Bb5 G5 Bb5:2 . . . . . . . .';
const T8B = '. . . . . . . . F5:2 A5:2 C6 A5 C6:2';
// the last four bars, in unison: the gallop twice a bar, a step higher every bar, and a scale to the line (Bb6 on the next downbeat)
const U1 = 'G5:2 Bb5:2 Eb6 D6 Bb5:2 G5:2 Bb5:2 Eb6 D6 Bb5:2';
const U2 = 'A5:2 C6:2 F6 Eb6 C6:2 A5:2 C6:2 F6 Eb6 C6:2';
const U3 = 'Bb5:2 D6:2 G6 F6 D6:2 Bb5:2 D6:2 G6 F6 D6:2';
const U4 = 'A5:2 Bb5:2 C6:2 D6:2 Eb6:2 F6:2 G6:2 A6:2';

// ── bass templates (r: the bar's bass note, R: its octave) ──────────────────────────────────────────────────────────────
const G_ONE = ['r:7 . . . r:2 r r R:2', 'r:3 r:3 . . . . r:2 R:2 r:2']; // a held note with the kick, a gap for the snare, the gallop after it
const G_TWO = ['r:7 . . . R:2 r r r:2', 'r:3 r:3 . . . . R:2 r:2 R:2'];
const G_TALK = ['r:10 . . r:4', 'r:4 . . r:2 . . R:6'];
const G_RUN = ['r:4 . . r:2 r:4 . . R:2', 'r:4 . . R:2 r:4 . . r r']; // double time: gaps where the snare hits on 2 and 4
const G_LINE = ['r:2 r:2 r:2 r:2 r:2 r:2 r:2 r:2'];

// ── drums (16 steps a bar) ────────────────────────────────────────────────────────────────────────────────────────────
const KICK_DROP = 'X..x......x..... | X..x..x...x.....'; // on 1 and after the snare, never under it; dotted pushes
const KICK_TALK = 'X.........x..... | X..x......x..x..';
const KICK_STEP = 'X.........x..... | X.....x...x.....'; // double time: the two-step, snare on 2 and 4

export default defineTrack({ id: 'photo-finish', title: 'Photo Finish', genre: 'Melodic dubstep', bpm: 156, bars: 120, tail: 6, album: 1, side: 'B', track: 10 }, (s) => {
  s.key('G', 'minor');
  const S = s.sections({ intro: 8, verse: 8, build: 8, drop: 16, break: 16, build2: 8, drop2: 16, corner: 8, sprint: 28, photo: 4 });

  const music = s.bus('music', {}); // chords, pad, timer and arp: one filter for the transitions

  // ── drums ──
  const kick = s.kick('punchy-kick', { gain: -4 });
  const snare = s.snare('trap-snare', { gain: -5, reverb: 0.22, key: true }); // the half-time backbeat ducks the music too
  const snare2 = s.snare('trap-snare', { name: 'snare2', gain: -6, reverb: 0.16 }); // double time: on 2 and 4, not keyed
  const clap = s.clap('big-clap', { gain: -9, reverb: 0.28, pan: -0.08 });
  const roll = s.snare({ preset: 'tight-snare', tune: 200 }, { name: 'roll', gain: -12, reverb: 0.18 });
  const hat = s.hat('closed-hat', { gain: -9, pan: 0.15 });
  const shaker = s.perc('shaker', { gain: -15, pan: -0.25 });
  const crash = s.cymbal('crash', { gain: -11, reverb: 0.15 });
  const swell = s.cymbal('reverse-crash', { name: 'swell', gain: -13 });
  const shutter = s.drumKit({ slap: 'block', curtain: 'rim', tick: 'tight-hat' }, { name: 'shutter', gain: -3 }); // the camera: dry
  // ── bass ──
  const sub = s.sub('sub-sine', { gain: -8, duck: 0.9 });
  const growl = s.growl(GROWL_MAIN, { name: 'growl', gain: -3, duck: 0.7, hp: 60, eqMid: -3, eqMidFreq: 1100 }); // a dip where the cars sing
  const talk = s.growl(GROWL_TALK, { name: 'talk', gain: -4, duck: 0.7, hp: 60, eqMid: -3, eqMidFreq: 1100 });
  const run = s.growl(GROWL_RUN, { name: 'run', gain: -3, duck: 0.7, hp: 60, eqMid: -3, eqMidFreq: 1100 });
  // ── harmony ──
  const chords = s.synth('supersaw-chord', { name: 'chords', gain: -6.5, duck: 0.9, reverb: 0.25, hp: 140, width: 1.25, bus: 'music' });
  const pad = s.synth('supersaw-pad', { name: 'pad', gain: -11, duck: 0.6, reverb: 0.4, hp: 120, fx: [fx.chorus()], bus: 'music' });
  const tick = s.synth(TICK, { name: 'tick', gain: -6, reverb: 0.15, delay: 0.25, bus: 'music' });
  const arp = s.synth('pluck', { name: 'arp', gain: -13, delay: 0.2, duck: 0.5, bus: 'music' });
  const bell = s.synth('fm-bell', { name: 'bell', gain: -6, reverb: 0.4, delay: 0.3 });
  // ── the two cars ──
  const RED_HOME = -0.42;
  const BLUE_HOME = 0.42;
  const red = s.synth(RED, { name: 'red', gain: -3, pan: RED_HOME, hp: 180, reverb: 0.28, delay: 0.12, duck: 0.25 });
  const blue = s.synth(BLUE, { name: 'blue', gain: -3, pan: BLUE_HOME, hp: 180, reverb: 0.28, delay: 0.12, duck: 0.25 });
  // ── transitions ──
  const riser = s.riser('riser', { gain: -16 });
  const wash = s.riser('noise-wash', { name: 'wash', gain: -18 });
  const down = s.riser('downlifter', { name: 'down', gain: -14, reverb: 0.3 });
  const boom = s.impact('impact', { name: 'boom', gain: -6, reverb: 0.3 });
  const whoosh = s.riser('whoosh', { name: 'whoosh', gain: -12, reverb: 0.2 }); // the car that goes past

  // ── where a car is: its level, its place in the stereo field, how dark it is (a low-pass in its strip: the patch's own cutoff follows
  // the keys and hardly darkens a tune this high), how far away it sounds ──
  // lead: in front, on its own side.  tow: in the slipstream, tucked in behind the other car on the other's side, quieter, darker, further.
  // chase: the stretto's follower, on its own side.  duo: neck and neck.  soft / softTow: the same two places in the quiet sections.
  type Role = 'lead' | 'tow' | 'chase' | 'duo' | 'soft' | 'softTow';
  type Car = typeof red;
  const driver = (ch: Car, home: number, gain: number) => {
    const open = 20000;
    const looks: Record<Role, [gain: number, pan: number, lp: number, rev: number]> = {
      lead: [gain, home, open, 0.28],
      tow: [gain - 5, -home * 0.55, 2400, 0.5],
      chase: [gain - 4.5, home, 3600, 0.32],
      duo: [gain - 1.5, home, open, 0.28],
      soft: [gain - 3, home, 4500, 0.36],
      softTow: [gain - 8, -home * 0.55, 1800, 0.55],
    };
    const names = ['mix.gain', 'mix.pan', 'mix.lp', 'mix.reverb'] as const;
    const lanes: [number, number, ('step' | 'lin' | 'exp')?][][] = [[], [], [], []];
    const last = [gain, home, open, 0.28];
    return {
      /** Takes a role at `bar`: at once, or moving into it over `over` bars. */
      to(bar: number, role: Role, over = 0): void {
        looks[role].forEach((v, i) => {
          if (over > 0) lanes[i].push([bar, last[i], 'step'], [bar + over, v, i === 2 ? 'exp' : 'lin']);
          else lanes[i].push([bar, v, 'step']);
          last[i] = v;
        });
      },
      /** A sweep of the low-pass on top of the role (a build opening), in Hz. */
      sweep(from: number, to: number, f0: number, f1: number): void {
        lanes[2].push([from, f0, 'step'], [to, f1, 'exp']);
        last[2] = f1;
      },
      /** A move of the pan alone (the unison coming together). */
      pan(from: number, to: number, p: number): void {
        lanes[1].push([from, last[1], 'step'], [to, p, 'lin']);
        last[1] = p;
      },
      done(): void {
        names.forEach((n, i) => ch.auto(n, lanes[i]));
      },
    };
  };
  const R = driver(red, RED_HOME, -3);
  const B = driver(blue, BLUE_HOME, -3);

  // ── patterns ──
  const held = 'x---------------';
  const line = (bars: readonly string[]) => s.notes(bars.join(' | '));
  const tow = s.notes(TOW);
  const SUNG = 1.15; // the leader sings the tow theme legato: its notes overlap a little, so the envelopes carry on and the short glide joins them (the follower plays every note anew)
  const kickLight = s.hits('X.........x..... | X...............');
  const kickFour = s.hits('X...x...X...x...');
  const kickEights = s.hits('x.x.x.x.x.x.x.x.');
  const back = s.hits('........X.......');
  const twoFour = s.hits('....X.......X...');
  const hats8 = s.hits('x.x.x.x.x.x.x.x.');
  const hatsOff = s.hits('..x...x...x...x.');
  const hats16 = s.hits('x.xgx.xgx.xgx.xg | x.xgx.xgx.xgxxxo');
  const hatsRun = s.hits('x.o.x.o.x.o.x.o.'); // double time: open hats on the off-beats
  const shake16 = s.hits('x.xxx.xxx.xxx.xx');
  const fillEnd = s.hits('............x.xX'); // the last bar of an eight
  const roll8 = s.hits('3.3.3.3.4.4.4.4. | 5.5.5.5.6.6.6.6.');
  const roll16 = s.hits('6666777777888888');
  const roll32 = s.hits('999999999999999999999999........', { res: 8 }); // the last beat is the silence before the drop
  const subDrop = 'x-----....x-----';
  const subStep = 'x---..x---x-..x-';
  const arpOf = (prog: readonly Bar[]) => s.notes(arpBars(prog, 'x.xxx.xxx.xxx.xx'));
  const arpD = arpOf(PD);
  const arpE = arpOf(PE);
  const arpM = arpOf(PM);
  const arpM2 = arpOf(PM2);

  // ── a build: the leader teases the hook's first half with the other car in its slipstream, then the gallop closer and closer; the
  // chords are struck faster and faster, the snare rolls up, the bass revs, and the last beat is silent ──
  // (no sub and a high-passed kick: the low end is saved for the drop, so the build is never as loud as what it leads to)
  const build = (at: number, lead: Car, echo: Car, o: { gallop?: boolean } = {}): void => {
    const first = o.gallop ? 'x-x-xxx-x-x-xxx-' : 'x-x-x-x-x-x-x-x-'; // build 2 strikes the chords on the gallop
    chords.play(s.notes(onBars(PB.slice(0, 6), V, first)), at, 6, { vel: 0.7 });
    chords.play(s.notes(onBars(PB.slice(6), V, ['xxxxxxxxxxxxxxxx', 'xxxxxxxxxxxx....'])), at + 6, 2, { vel: 0.7 });
    chords.auto('mix.hp', [[at, 160], [at + 7.75, 900, 'exp'], [at + 8, 140, 'step']]);
    pad.play(s.notes(onBars(PB, V, held)), at, 7.75, { vel: 0.7 });
    lead.play(line(BUILD_LEAD), at, 8, { vel: 0.9 });
    echo.play(line(BUILD_ECHO), at, 8, { vel: 0.8 });
    if (o.gallop) {
      kick.play(kickLight, at, 4, { vel: 0.7 });
      clap.play(back, at, 4, { vel: 0.6 });
    } else {
      kick.play(kickFour, at, 4, { vel: 0.7 });
      clap.play(twoFour, at, 4, { vel: 0.6 });
    }
    hat.play(hats8, at, 6, { vel: 0.55 });
    kick.play(kickFour, at + 4, 2, { vel: 0.7 });
    kick.play(kickEights, at + 6, 1, { vel: 0.7 });
    kick.auto('mix.hp', [[at, 20], [at, 220, 'step'], [at + 8, 20, 'step']]);
    roll.play(roll8, at + 4, 2, { vel: 0.65 });
    roll.play(roll16, at + 6, 1, { vel: 0.65 });
    roll.play(roll32, at + 7, 1, { vel: 0.65 });
    roll.auto('tune', [[at + 4, 190], [at + 7.75, 420, 'exp'], [at + 8, 200, 'step']]);
    // the engines: the growl wakes under a closed filter, wobbles faster every bar and climbs an octave over the dominant
    growl.play(s.notes('Eb2:16 | F2:16 | D2:8 D3~:8 | D3:12 . . . .'), at + 4, 4, { vel: 0.6 });
    growl.auto('cutoff', [[at + 4, 130], [at + 7.75, 420, 'exp'], [at + 8, growl.param('cutoff'), 'step']]);
    growl.auto('lfoRate', [[at + 4, 1], [at + 5, 2, 'step'], [at + 6, 4, 'step'], [at + 7, 8, 'step'], [at + 8, 1, 'step']]);
    growl.auto('glide', [[at + 4, 0], [at + 6, 0.6, 'step'], [at + 8, 0, 'step']]);
    riser.hit(at, '', 1, 0, 31);
    wash.hit(at + 4, '', 1, 0, 15);
    swell.note(at + 7, 'A3', 4, 1);
    music.auto('mix.lp', [[at, 2500], [at + 7.75, 20000, 'exp']]);
  };

  // ── a drop in G minor: half-time drums, the sub and a growl on the roots, the chords, an arpeggio; two eights (a half close, a full one).
  // The lead changes hands at bar 12: a fill, a crash, and the passing car's whoosh across the road (`pass`: -1 from the right to the left,
  // 1 from the left to the right). `stop` (drop 2): the beat and the bass hold their breath for the two beats before it ──
  type Bass = typeof growl;
  const drop = (at: number, d: { first: [Bass, readonly string[]]; second: [Bass, readonly string[]]; kick1: string; pass: 1 | -1; stabsFirst?: boolean; stop?: boolean }): void => {
    const cut = d.stop ? 3.5 : 4; // bars of the second eight before the pass
    boom.hit(at, '', 1);
    crash.hit(at, '', 1);
    crash.hit(at + 8, '', 0.8);
    crash.hit(at + 12, '', 0.8);
    if (d.stop) boom.hit(at + 12, '', 0.8);
    whoosh.hit(at + 11.5, '', 1, 0, 4);
    whoosh.auto('mix.pan', [[at + 11.5, -0.8 * d.pass], [at + 12.5, 0.8 * d.pass]]);
    kick.play(s.hits(d.kick1), at, 8);
    for (const ch of [snare, clap]) ch.play(back, at, 8);
    hat.play(hats8, at, 8, { vel: 0.75 });
    roll.play(fillEnd, at + 7, 1, { vel: 0.75 });
    roll.play(fillEnd, at + 11, 1, { vel: 0.7 });
    roll.play(fillEnd, at + 15, 1, { vel: 0.8 });
    sub.play(s.notes(onBars(PD, ROOT, subDrop)), at, 8);
    d.first[0].play(s.notes(bassBars(PD, d.first[1])), at, 8);
    const subE = s.notes(onBars(PE, ROOT, subDrop));
    const bassE = s.notes(bassBars(PE, d.second[1]));
    for (const [from, bars] of [[0, cut], [4, 4]]) {
      const b = at + 8 + from;
      kick.play(s.hits(KICK_DROP), b, bars);
      for (const ch of [snare, clap]) ch.play(back, b, bars);
      hat.play(hats16, b, bars, { vel: 0.8 });
      shaker.play(shake16, b, bars, { vel: 0.6 });
      sub.play(subE, b, bars, { from: from * 4 });
      d.second[0].play(bassE, b, bars, { from: from * 4 });
    }
    // the classic speed-ups at the ends of the phrases
    for (const g of d.first[0] === d.second[0] ? [d.first[0]] : [d.first[0], d.second[0]]) {
      g.auto('lfoRate', [[at, 1], [at + 3.5, 2, 'step'], [at + 4, 1, 'step'], [at + 7, 2, 'step'], [at + 7.5, 4, 'step'], [at + 8, 1, 'step'],
        [at + 11.5, 2, 'step'], [at + 12, 1, 'step'], [at + 15, 2, 'step'], [at + 15.5, 4, 'step'], [at + 16, 1, 'step']]);
    }
    const stabs = 'x-----x-x---x-x-';
    chords.play(s.notes(onBars(PD, V, d.stabsFirst ? stabs : held)), at, 8);
    chords.play(s.notes(onBars(PE, V, d.stabsFirst ? held : stabs)), at + 8, 8);
    if (d.stabsFirst) arp.play(arpD, at, 8, { vel: 0.7 });
    arp.play(arpE, at + 8, 8, { vel: 0.7 });
  };

  // ── intro: the lap timer ticking, the hook stated by the two cars in turn (red on the left, then blue on the right) ──
  pad.play(s.notes(onBars(PD, V, held)), S.intro, undefined, { vel: 0.8 });
  pad.auto('cutoff', [[0, 500], [8, 1800, 'exp']]);
  tick.play(s.notes(onBars(PD, TICK_HOOK, 'X.x.x.x.x.x.x.x.')), S.intro, undefined, { vel: 0.7 });
  red.play(line([H1, H2, H3, H4]), 0, 4, { vel: 0.85 });
  blue.play(line([H1, H6, H3, H8]), 4, 4, { vel: 0.85 });
  R.to(0, 'soft');
  B.to(0, 'soft');
  kick.play(s.hits('X...............'), 4, 4, { vel: 0.55 });
  shaker.play(shake16, 4, 4, { vel: 0.5 });
  hat.play(hatsOff, 6, 2, { vel: 0.45 });
  sub.play(s.notes(onBars(PD.slice(4), ROOT, held)), 4, 4);
  swell.note(S.verse.bar - 1, 'A3', 4, 0.8);

  // ── verse: the tow. Red sings the long-note theme; blue sits in its slipstream, the same notes one beat behind ──
  kick.play(kickLight, S.verse, undefined, { vel: 0.6 });
  clap.play(back, S.verse, undefined, { vel: 0.55 });
  hat.play(hatsOff, S.verse.bar, 4, { vel: 0.55 });
  hat.play(hats8, S.verse.bar + 4, 4, { vel: 0.45 });
  shaker.play(shake16, S.verse, undefined, { vel: 0.5 });
  sub.play(s.notes(onBars(PV, ROOT, held)), S.verse);
  pad.play(s.notes(onBars(PV, V, held)), S.verse, undefined, { vel: 0.75 });
  tick.play(s.notes(onBars(PV, TICK_TOW, 'X.x.x.x.x.x.x.x.')), S.verse, undefined, { vel: 0.6 });
  red.play(tow, S.verse, undefined, { vel: 0.9, gate: SUNG });
  blue.play(tow, S.verse, undefined, { vel: 0.8, offset: 1 });
  B.to(S.verse.bar, 'softTow');
  roll.play(s.hits('............x.xx'), S.verse.end - 1, 1, { vel: 0.45 });

  // ── build 1: red teases, blue follows ──
  build(S.build.bar, red, blue);
  R.to(S.build.bar, 'chase');
  R.sweep(S.build.bar, S.build.end - 0.25, 1500, 16000);
  B.to(S.build.bar, 'tow');

  // ── drop 1: the pass in the slipstream. Red leads the hook with blue half a bar behind it; in the second eight blue pulls out
  // (louder, brighter, across to its own side) and takes the lead for the last four bars, red dropping into its tow ──
  drop(S.drop.bar, { first: [growl, G_ONE], second: [growl, G_TWO], kick1: KICK_DROP, pass: 1 });
  red.play(line([...HOOK, H1, H2, H3, H4, E1, E2, E15, E16]), S.drop, undefined, { vel: 0.92 });
  blue.play(line([...ECHO, E1, E2, E3, E4, H1, H6, H15, H16]), S.drop, undefined, { vel: 0.92 });
  R.to(S.drop.bar, 'lead');
  B.to(S.drop.bar, 'tow');
  B.to(S.drop.bar + 8, 'lead', 4);
  R.to(S.drop.bar + 12, 'tow');

  // ── break: the tow theme on a bell over the timer; then blue, who is in front now, sings it with red one beat behind ──
  const brk = S.break.bar;
  down.hit(brk, '', 1, 0, 8);
  pad.play(s.notes(onBars(PV, V, held)), brk, 8, { vel: 0.8 });
  pad.play(s.notes(onBars(PV2, V, held)), brk + 8, 8, { vel: 0.8 });
  tick.play(s.notes(onBars(PV, TICK_TOW, 'X.x.x.x.x.x.x.x.')), brk, 16, { vel: 0.65 });
  bell.play(tow, brk, 8, { vel: 0.85 });
  sub.play(s.notes(onBars(PV, ROOT, held)), brk, 8);
  sub.play(s.notes(onBars(PV2, ROOT, held)), brk + 8, 8);
  kick.play(s.hits('X...............'), brk, 4, { vel: 0.55 });
  kick.play(kickLight, brk + 4, 12, { vel: 0.62 });
  hat.play(hatsOff, brk + 4, 4, { vel: 0.5 });
  shaker.play(shake16, brk + 4, 12, { vel: 0.45 });
  clap.play(back, brk + 8, 8, { vel: 0.55 });
  hat.play(hats8, brk + 8, 4, { vel: 0.5 });
  hat.play(hats16, brk + 12, 4, { vel: 0.55 });
  blue.play(tow, brk + 8, 8, { vel: 0.9, gate: SUNG });
  red.play(tow, brk + 8, 8, { vel: 0.8, offset: 1 });
  B.to(brk + 8, 'soft');
  R.to(brk + 8, 'softTow');
  swell.note(S.build2.bar - 1, 'A3', 4, 0.8);

  // ── build 2: blue teases, red follows; the chords strike the gallop ──
  build(S.build2.bar, blue, red, { gallop: true });
  B.to(S.build2.bar, 'chase');
  B.sweep(S.build2.bar, S.build2.end - 0.25, 1500, 16000);
  R.to(S.build2.bar, 'tow');

  // ── drop 2: the pass back. Blue leads over the talking growl with red in its tow; in the second eight red draws alongside (the line
  // under the hook, in step with it) and takes the last four bars ──
  drop(S.drop2.bar, { first: [talk, G_TALK], second: [growl, G_TWO], kick1: KICK_TALK, pass: -1, stabsFirst: true, stop: true });
  blue.play(line([...HOOK, H1, H2, H3, H4, E1, E2, E15, E16]), S.drop2, undefined, { vel: 0.92 });
  red.play(line([...ECHO, N1, N2, N3, N4, H1, H6, H15, H16]), S.drop2, undefined, { vel: 0.92 });
  B.to(S.drop2.bar, 'lead');
  R.to(S.drop2.bar, 'tow');
  R.to(S.drop2.bar + 7, 'duo', 1);
  R.to(S.drop2.bar + 12, 'lead');
  B.to(S.drop2.bar + 12, 'tow');

  // ── the last corner: the tow theme with the two cars side by side at last, in step; then four bars waiting on the dominant of Bb,
  // two long notes a third apart, while everything under them winds up ──
  const cor = S.corner.bar;
  down.hit(cor, '', 1, 0, 8);
  pad.play(s.notes(onBars(PC, V, held)), cor, 7.75, { vel: 0.8 });
  tick.play(s.notes(onBars(PC, TICK_TOW, 'X.x.x.x.x.x.x.x.')), cor, 7.75, { vel: 0.65 });
  sub.play(s.notes(onBars(PC.slice(0, 4), ROOT, held)), cor, 4);
  kick.play(s.hits('X...............'), cor, 4, { vel: 0.6 });
  clap.play(back, cor, 4, { vel: 0.5 });
  hat.play(hatsOff, cor, 4, { vel: 0.5 });
  red.play(s.notes(CORNER_RED), cor, 4, { vel: 0.9, gate: SUNG });
  blue.play(s.notes(CORNER_BLUE), cor, 4, { vel: 0.9, gate: SUNG });
  red.play(s.notes('Bb5:32 C6:28 . . . .'), cor + 4, 4, { vel: 0.9 });
  blue.play(s.notes('G5:32 A5:28 . . . .'), cor + 4, 4, { vel: 0.9 });
  R.to(cor, 'soft');
  B.to(cor, 'soft');
  R.sweep(cor + 4, cor + 7.75, 4500, 18000);
  B.sweep(cor + 4, cor + 7.75, 4500, 18000);
  chords.play(s.notes(onBars(PC.slice(4, 6), V, 'x-x-x-x-x-x-x-x-')), cor + 4, 2, { vel: 0.7 });
  chords.play(s.notes(onBars(PC.slice(6), V, ['xxxxxxxxxxxxxxxx', 'xxxxxxxxxxxx....'])), cor + 6, 2, { vel: 0.7 });
  chords.auto('mix.hp', [[cor + 4, 160], [cor + 7.75, 900, 'exp'], [cor + 8, 140, 'step']]);
  kick.play(kickFour, cor + 4, 2, { vel: 0.7 });
  kick.play(kickEights, cor + 6, 1, { vel: 0.7 });
  kick.auto('mix.hp', [[cor + 4, 20], [cor + 4, 220, 'step'], [cor + 8, 20, 'step']]);
  hat.play(hats8, cor + 4, 2, { vel: 0.55 });
  roll.play(roll8, cor + 4, 2, { vel: 0.65 });
  roll.play(roll16, cor + 6, 1, { vel: 0.65 });
  roll.play(roll32, cor + 7, 1, { vel: 0.65 });
  roll.auto('tune', [[cor + 4, 190], [cor + 7.75, 420, 'exp'], [cor + 8, 200, 'step']]);
  growl.play(s.notes('Eb2:16 | Eb2:16 | F2:8 F3~:8 | F3:12 . . . .'), cor + 4, 4, { vel: 0.6 });
  growl.auto('cutoff', [[cor + 4, 130], [cor + 7.75, 420, 'exp'], [cor + 8, growl.param('cutoff'), 'step']]);
  growl.auto('lfoRate', [[cor + 4, 1], [cor + 5, 2, 'step'], [cor + 6, 4, 'step'], [cor + 7, 8, 'step'], [cor + 8, 1, 'step']]);
  growl.auto('glide', [[cor + 4, 0], [cor + 6, 0.6, 'step'], [cor + 8, 0, 'step']]);
  riser.hit(cor + 4, '', 1, 0, 15);
  wash.hit(cor + 6, '', 1, 0, 7);
  swell.note(cor + 7, 'A3', 4, 1);

  // ── the sprint, in Bb major: the exchange tightens. Four bars each (half time still, the other car in the tow); then double time:
  // two bars each, one bar each, half a bar each; then the hook neck and neck, the two lines changing hands every bar; then four
  // bars in unison, climbing to the line ──
  const sp = S.sprint.bar;
  boom.hit(sp, '', 1);
  crash.hit(sp, '', 1);
  crash.hit(sp + 8, '', 0.9);
  crash.hit(sp + 16, '', 1);
  crash.hit(sp + 20, '', 0.8);
  crash.hit(sp + 24, '', 0.9);
  // (first eight: half time)
  kick.play(s.hits(KICK_DROP), sp, 8);
  for (const ch of [snare, clap]) ch.play(back, sp, 8);
  hat.play(hats16, sp, 8, { vel: 0.8 });
  shaker.play(shake16, sp, 8, { vel: 0.6 });
  roll.play(fillEnd, sp + 7, 1, { vel: 0.8 });
  sub.play(s.notes(onBars(PM, ROOT, subDrop)), sp, 8);
  growl.play(s.notes(bassBars(PM, G_ONE)), sp, 8);
  growl.auto('lfoRate', [[sp, 1], [sp + 3.5, 2, 'step'], [sp + 4, 1, 'step'], [sp + 7, 2, 'step'], [sp + 7.5, 4, 'step'], [sp + 8, 1, 'step']]);
  chords.play(s.notes(onBars(PM, V, 'x-----x-x---x-x-')), sp, 8);
  arp.play(arpM, sp, 8, { vel: 0.72 });
  arp.play(arpM2, sp + 8, 8, { vel: 0.72 });
  arp.play(arpM, sp + 16, 8, { vel: 0.72 });
  red.play(line([H1, H2, H3, H4, E1, E2, E3, E8M]), sp, 8, { vel: 0.92 });
  blue.play(line([E1, E2, E3, E4, H1, H6, H3, H8M]), sp, 8, { vel: 0.92 });
  R.to(sp, 'lead');
  B.to(sp, 'tow');
  B.to(sp + 4, 'lead');
  R.to(sp + 4, 'tow');
  whoosh.hit(sp + 3.5, '', 1, 0, 4);
  whoosh.auto('mix.pan', [[sp + 3.5, -0.8], [sp + 4.5, 0.8]]);
  // (second eight: double time; two bars each, one bar each, half a bar each)
  kick.play(s.hits(KICK_STEP), sp + 8, 16);
  snare2.play(twoFour, sp + 8, 16);
  clap.play(twoFour, sp + 8, 16, { vel: 0.8 });
  hat.play(hatsRun, sp + 8, 16, { vel: 0.6 });
  shaker.play(shake16, sp + 8, 20, { vel: 0.5 });
  roll.play(fillEnd, sp + 15, 1, { vel: 0.8 });
  roll.play(fillEnd, sp + 23, 1, { vel: 0.8 });
  sub.play(s.notes(onBars(PM2, ROOT, subStep)), sp + 8, 8);
  sub.play(s.notes(onBars(PM, ROOT, subStep)), sp + 16, 8);
  run.play(s.notes(bassBars(PM2, G_RUN, ['r:4 . . r:2', 'r:4 . . r:2'])), sp + 8, 8);
  run.play(s.notes(bassBars(PM, G_RUN)), sp + 16, 8);
  chords.play(s.notes(onBars(PM2, V, 'x-x-x-x-x-x-x-x-')), sp + 8, 8, { vel: 0.85 });
  chords.play(s.notes(onBars(PM, V, 'x-x-x-x-x-x-x-x-')), sp + 16, 8, { vel: 0.85 });
  red.play(line([H1, H2, E3, E4, H1, E2, T7R, T8R]), sp + 8, 8, { vel: 0.92 });
  blue.play(line([E1, E2, H3, H4, E1, H6, T7B, T8B]), sp + 8, 8, { vel: 0.92 });
  R.to(sp + 8, 'lead');
  B.to(sp + 8, 'chase');
  B.to(sp + 10, 'lead');
  R.to(sp + 10, 'chase');
  R.to(sp + 12, 'lead');
  B.to(sp + 12, 'chase');
  B.to(sp + 13, 'lead');
  R.to(sp + 13, 'chase');
  R.to(sp + 14, 'lead');
  // (third eight: neck and neck, the hook and the line under it changing hands every bar)
  red.play(line([H1, N2, H3, N4, H1, N6, H3, N8M]), sp + 16, 8, { vel: 0.92 });
  blue.play(line([N1, H2, N3, H4, N1, H6, N3, H8M]), sp + 16, 8, { vel: 0.92 });
  R.to(sp + 16, 'duo');
  B.to(sp + 16, 'duo');
  // (the last four bars: unison; the kick on every beat, the snare rolling up, the cars closing on the middle of the road)
  const fin = sp + 24;
  red.play(line([U1, U2, U3, U4]), fin, 4, { vel: 0.95 });
  blue.play(line([U1, U2, U3, U4]), fin, 4, { vel: 0.95 });
  R.pan(fin, fin + 4, RED_HOME * 0.3);
  B.pan(fin, fin + 4, BLUE_HOME * 0.3);
  kick.play(kickFour, fin, 3);
  kick.play(kickEights, fin + 3, 1);
  snare2.play(twoFour, fin, 2);
  snare2.play(s.hits('X...X...X...X...'), fin + 2, 1);
  clap.play(twoFour, fin, 2, { vel: 0.8 });
  hat.play(hatsRun, fin, 4, { vel: 0.6 });
  roll.play(roll8, fin, 2, { vel: 0.6 });
  roll.play(roll16, fin + 2, 1, { vel: 0.65 });
  roll.play(s.hits('99999999999999999999999999999999', { res: 8 }), fin + 3, 1, { vel: 0.7 });
  roll.auto('tune', [[fin, 190], [fin + 4, 420, 'exp'], [fin + 4, 200, 'step']]);
  sub.play(s.notes('Eb1:8 Eb1:8 | F1:8 F1:8 | G1:8 G1:8 | A1:8 A1:8'), fin, 4);
  run.play(s.notes(bassBars(PF, G_LINE).replace(/G1/g, 'G2').replace(/A1/g, 'A2')), fin, 4);
  run.auto('lfoRate', [[sp + 8, 2], [fin + 2, 4, 'step'], [fin + 4, 2, 'step']]);
  chords.play(s.notes(onBars(PF.slice(0, 2), V, 'x-x-x-x-x-x-x-x-')), fin, 2, { vel: 0.85 });
  chords.play(s.notes(onBars(PF.slice(2), V, 'xxxxxxxxxxxxxxxx')), fin + 2, 2, { vel: 0.8 });
  arp.play(s.notes(arpBars(PF, 'xxxxxxxxxxxxxxxx')), fin, 4, { vel: 0.72 });
  riser.hit(fin, '', 1, 0, 16);
  wash.hit(fin + 2, '', 1, 0, 8);
  swell.note(fin + 3, 'A3', 4, 1);

  // ── the photograph: the line (one hit, both cars on Bb6), the shutter (a click that cuts the echo off, a breath of silence), and
  // the picture: Bb with its sixth and ninth, the G minor chord inside the Bb major one, both cars on the same Bb, held still ──
  const ph = S.photo.bar;
  const PICTURE = ['Bb2', 'F3', 'C4', 'D4', 'G4'];
  boom.hit(ph, '', 1);
  crash.hit(ph, '', 1);
  kick.hit(ph, '', 1);
  snare2.hit(ph, '', 1);
  chords.play(s.notes(`[${PICTURE.join(',')}]!:2 . .`), ph, 0.25);
  red.note(ph, 'Bb6', 0.5, 1);
  blue.note(ph, 'Bb6', 0.5, 1);
  sub.note(ph, 'Bb1', 1, 1);
  shutter.play(s.drums({ slap: '........X.......', tick: '........xX......', curtain: '.........X......' }), ph, 1);
  boom.auto('mix.gain', [[ph + 0.5, -6], [ph + 0.5, -80, 'step']]);
  crash.auto('mix.gain', [[ph + 0.5, -11], [ph + 0.5, -80, 'step']]);
  s.auto('reverb.return', [[ph + 0.5, -9], [ph + 0.5, -60, 'step'], [ph + 1, -9, 'step']]);
  s.auto('delay.return', [[ph + 0.5, -11], [ph + 0.5, -60, 'step'], [ph + 1, -11, 'step']]);
  s.auto('reverb.time', [[ph + 1, 3], [ph + 1, 7, 'step']]);
  pad.play(s.notes(`[${PICTURE.join(',')}]:44`), ph + 1, 2.75, { vel: 0.9 });
  chords.play(s.notes(`[${PICTURE.join(',')}]:40`), ph + 1, 2.5, { vel: 0.75 });
  bell.play(s.notes('[Bb4,F5,Bb5,D6]:32').strum(0.08), ph + 1, 2, { vel: 0.7 });
  sub.note(ph + 1, 'Bb1', 10, 0.7);
  red.note(ph + 1, 'Bb5', 10, 0.7);
  blue.note(ph + 1, 'Bb5', 10, 0.7);
  red.set('vibDepth', 0, ph);
  blue.set('vibDepth', 0, ph);
  blue.set('pwmDepth', 0, ph);

  R.done();
  B.done();

  // ── the sub sits lower outside the drops ──
  sub.auto('mix.gain', [[0, -13], [S.drop.bar, -8, 'step'], [S.break.bar, -13, 'step'], [S.drop2.bar, -8, 'step'], [S.corner.bar, -13, 'step'],
    [S.sprint.bar, -8, 'step'], [S.photo.bar + 1, -11, 'step']]);
  // ── the music bus: half closed at the start, open by the verse; each build closes it and sweeps it open ──
  music.auto('mix.lp', [[0, 4000], [S.intro.end, 12000, 'exp'], [S.verse.end, 20000, 'exp']]);

  s.setReverb({ time: 3, preDelay: 0.025, return: -9, lowCut: 200, highCut: 8000 });
  s.setDelay({ time: '1/8.', feedback: 0.32, return: -11 });
  s.setSidechain({ release: 0.25, curve: 1.4 });
  s.setMaster({ trim: 3.8 });
});
