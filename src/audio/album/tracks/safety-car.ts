// Safety Car: noir for the album "Xeno-Racer Vol. 2", side A. 86 BPM, B minor. The safety car is out: yellow lights turning on its roof,
// the whole field bunched up behind it at a crawl through the city at night, engines grumbling, tyres going cold, everybody waiting for
// those lights to go out. At its centre a muted trumpet and a piano, a bass that walks and a drummer who plays softly; under them,
// waiting, the darksynth band.
//
// THE IDEA: one long wait and one release. For 44 bars (two minutes) nothing is let go; then the lights go out and the same theme is
// driven at racing speed.
//
// The lamp. Two notes that never change, C#6 on the left on beat 1 and F#6 on the right on beat 3, in every bar from the first to bar 39:
// the yellow light turning. The harmony moves under them and they mean something else over every chord (the ninth and the fifth of B
// minor, the sixth and the ninth of E minor, the root and the eleventh of C#m7b5, the fifth and the root of F#7, the sharp eleventh and the
// seventh of G). At bar 40 the C#6 does not come: in its place a tone falls away from that pitch, and the lamp is not heard again until
// the last bar of the song.
//
// The theme (8 bars; the muted trumpet). One phrase three times, a fourth higher each time: a fifth up to a note that hurts, a step over
// it and back, a fall, and then it stops and waits two beats while the piano answers. The third time it does not stop:
//   Bm(maj7)  . F# C#~~ D C# A#~~~ |        (piano: up B9)     Em9   . B F#~~ G F# D~~~ |        (piano: down A7)
//   C#m7b5    . E G~~ A G E~~      | F#7b9  ~ G~~ F# E D A#    Bm(maj7)  C#~~~ . . .   | G F#7b9  (piano: the first phrase)
// Its notes are the ones that hurt: the major seventh and the ninth of the minor tonic, the flat fifth of the half-diminished two, the
// flat ninth of the dominant leaning on its root. It never ends on B: it hangs on C#, the lamp's own note. The piano shares the tune: it
// answers every phrase, it closes the eight bars with the first phrase itself, and the second time round it begins the theme (in
// octaves) and the trumpet echoes it.
//
// Harmony: i(maj7) (V9 of iv) | iv9 (VII7) | ii half-diminished | V7b9 | i(maj7) | VI V7b9. The piano and the pad play rootless shells
// between G3 and G4 (Bm(maj7) is the augmented triad A# D F#), and the bass walks: four quarters a bar, never an eighth, until in the
// second wait it pulls at its lead twice and is put back. The bridge (weave: the cars swing from side to side to keep their tyres warm)
// goes to the relative major and comes back to a suspended dominant: Gmaj7 . | Em9 A7 | Dmaj9 | Em9 | C#m7b5 | F#7sus | F#7b9; there
// the piano has the tune, a line of thirds that zigzags down and then up, and the trumpet answers; then they change places.
//
// The darksynth band waits under all this: a dark bass doubles the walk with its filter almost shut (an engine idling; in the gaps of
// the tune somebody blips the throttle: the filter opens for a moment), a kick is a slow heartbeat, a pad and a ticking arpeggio come
// with the second wait. The wait swings (0.62); from bar 40 to the last chord nothing does, and the four bars after it swing again.
//
// The release. Green: the theme in its own note values on a section of trumpets, the drums in double time (kick on the beats, snare
// between them), and the walking line at last allowed to run: the same notes, every one four sixteenths on the dark bass. Flat out:
// the theme itself runs, eight bars in four, twice (the hesitant phrase with its rests turns out to be a horn riff). Last lap: the
// theme broad again with a lead an octave over the trumpets and the fast phrases answering on the piano, and this time the line does
// not hang: it comes down E D C# to B, over B minor with a sixth, the major seventh gone.
//
// Form (72 bars, 3:21 and the tail): intro 0-4 (the second half of the theme: the lamp, the walk, a ride, the trumpet from the first
// bar), wait1 4-20 (the theme twice), weave 20-28 (the bridge), wait2 28-36 (the theme, the band awake under it), lightsOut 36-44
// (the dominant: four bars of stabs with the lamp alone between them and the trumpet climbing the chord in fifths; bar 40 the lamp goes
// out, and four bars of the flat ninth, a roll and a silent beat), green 44-52, flatOut 52-60, lastLap 60-68, outro 68-72 (the last
// chord at speed; then the trumpet with the walk says the first phrase once more, and it ends on B; a piano chord left to ring, and
// the lamp twice, far off).
//
// Clashes: CLASH=1 and CLASH=2 are clean. CLASH=3 lists only one thing, 112 times: a G over the F# of a bass (the piano's, the pad's,
// the arpeggio's or the trumpet's G4 or G5 over F#1 or F#2 in the bass, the dark bass or the piano's left hand): the flat ninth of F#7b9,
// which is the chord.
//
// Probe: ALBUM=1 ONLY=safety-car AUTOTRIM=1 SPEC=1 CLASH=1 npx vitest run tests/probes/album-render.test.ts
import { defineTrack, fx, FLAG } from '../song';
import type { Pattern, SynthOpts } from '../song';

const TRIM = 0; // master trim in dB (AUTOTRIM)

const join = (bars: readonly string[]): string => bars.join(' | ');
const REST = '. . . . . . . . . . . . . . . .';
/** Every note of a text doubled at the octave below: a pianist's octaves. */
const oct = (text: string): string => text.replace(/([A-G][#b]?)(\d)(\S*)/g, (_m, n: string, o: string, mods: string) => `[${n}${Number(o) - 1},${n}${o}]${mods}`);
/** The same text for a section of trumpets: no slurs (every note is tongued). */
const tongued = (text: string): string => text.replace(/~/g, '');

// ── the theme (the muted trumpet's octave; sixteenth-note grid, one bar per string) ──────────────────────────────────────
const P1 = '. . F#4 - C#5~ - - - D5 - C#5~ - A#4 - - -'; // Bm(maj7): up a fifth to the ninth, lean on the third, fall to the major seventh
const HOLD = '- - - - . . . . . . . . . . . .'; // the last note for one more beat, then the wait
const P2 = '. . B4 - F#5~ - - - G5 - F#5~ - D5 - - -'; // Em9: the same a fourth higher
const P3 = '. . E5 - G5~ - - - A5 - G5~ - E5 - - -'; // C#m7b5: a fourth higher again, the peak
const P4 = '- - G5 - - - F#5~ - E5 - D5 - A#4 - - -'; // F#7b9: the flat ninth leans on the root, and the line comes down
const P5 = 'C#5~ - - - - - . . . . . . . . . .'; // Bm(maj7): and hangs on the ninth, the lamp's own note
// the piano's answers
const A1 = '. . . . . . . . D#5 - F#5 - A5 - C#6 -'; // B9: up the dominant of the fourth degree
const A2 = '. . . . . . . . F#5 - E5 - C#5 - B4 -'; // A7: and down
const A3 = '. . F#5 - C#6 - - - D6 - C#6 - A#5 - - -'; // G | F#7b9: the first phrase itself, as the turnaround
/** The first phrase an octave up, in octaves: the piano begins the theme the second time. */
const P1_PIANO = oct('. . F#5 - C#6 - - - D6 - C#6 - A#5 - - -');

// ── harmony: two chords a bar (a half bar each) ──────────────────────────────────────────────────────────────────────────
const HARM_I = ['C#o', 'C#o', 'F#7', 'F#7', 'Bm', 'Bm', 'G', 'F#7'];
const HARM_A = ['Bm', 'Bm', 'Bm', 'B9', 'Em', 'Em', 'Em', 'A7', 'C#o', 'C#o', 'F#7', 'F#7', 'Bm', 'Bm', 'G', 'F#7'];
const HARM_B = ['G', 'G', 'G', 'G', 'Em', 'A7', 'D', 'D', 'Em', 'Em', 'C#o', 'C#o', 'F#sus', 'F#sus', 'F#7s', 'F#7s'];
const HARM_L = HARM_A.map((c, i) => (i === 12 || i === 13 ? 'Bm6' : c === 'G' ? 'Gt' : c)); // the last lap: the tonic arrives, and the G chord is a plain triad under the tune's G

/** The piano's and the pad's voicings: rootless shells between G3 and G4 (the bass has the roots). */
const V: Record<string, string[]> = {
  Bm: ['A#3', 'D4', 'F#4'], // the minor chord with its major seventh: an augmented triad over the bass's B
  Bm6: ['G#3', 'D4', 'F#4'],
  B9: ['A3', 'D#4', 'F#4'],
  Em: ['G3', 'B3', 'D4'],
  A7: ['G3', 'C#4', 'E4'],
  'C#o': ['B3', 'E4', 'G4'],
  'F#7': ['A#3', 'E4', 'G4'], // third, seventh, flat ninth
  'F#sus': ['B3', 'E4', 'F#4'],
  'F#7s': ['C#4', 'E4', 'G4'], // after the suspension: the trumpet resolves into the third, so the piano leaves it out
  G: ['B3', 'D4', 'F#4'],
  Gt: ['B3', 'D4', 'G4'],
  D: ['F#3', 'A3', 'C#4', 'E4'],
};
/** The arpeggio's four notes of each chord, under the tune. */
const ARPV: Record<string, string[]> = {
  Bm: ['A#3', 'D4', 'F#4', 'A#4'], Bm6: ['B3', 'D4', 'F#4', 'G#4'], B9: ['A3', 'D#4', 'F#4', 'A4'], Em: ['G3', 'B3', 'D4', 'E4'], A7: ['G3', 'A3', 'C#4', 'E4'],
  'C#o': ['B3', 'C#4', 'E4', 'G4'], 'F#7': ['A#3', 'E4', 'G4', 'A#4'], 'F#7lo': ['A#3', 'C#4', 'E4', 'A#4'], G: ['G3', 'B3', 'D4', 'F#4'], Gt: ['G3', 'B3', 'D4', 'G4'],
};

// ── the walking bass: four quarters a bar ('-' holds; a bar of eight is in eighths) ──────────────────────────────────────
const WALK_I = [['C#3', 'B2', 'G2', 'E2'], ['F#2', 'E2', 'D2', 'C#2'], ['B1', 'D2', 'E2', 'F#2'], ['G2', 'D2', 'F#2', 'A#1']];
const WALK_A = [
  ['B1', 'D2', 'F#2', 'G#2'], ['A#2', 'B2', 'A2', 'F#2'], ['E2', 'G2', 'B2', 'D3'], ['E3', 'B2', 'A2', 'B2'],
  ['C#3', 'B2', 'G2', 'E2'], ['F#2', 'E2', 'D2', 'C#2'], ['B1', 'D2', 'E2', 'F#2'], ['G2', 'D2', 'F#2', 'A#1'],
];
const WALK_B = [
  ['G2', 'B2', 'D3', 'B2'], ['G2', 'A2', 'B2', 'D3'], ['E3', 'D3', 'C#3', 'A2'], ['D2', 'F#2', 'A2', 'F#2'],
  ['E2', 'G2', 'B2', 'D3'], ['C#3', 'B2', 'G2', 'E2'], ['F#2', 'C#2', 'F#2', 'E2'], ['F#2', 'E2', 'D2', 'C#2'],
];
// the second wait: the bass pulls at its lead twice (eighths), and is put back
const WALK_A2 = WALK_A.map((bar, i) => (i === 3 ? ['E3', '-', 'B2', '-', 'A2', 'B2', 'A2', 'B2'] : i === 7 ? ['G2', '-', 'D2', '-', 'F#2', 'A#2', 'C#3', 'E3'] : bar));
const WALK_L = WALK_A.map((bar, i) => (i === 6 ? ['B1', 'D2', 'F#2', 'G#2'] : bar)); // the last lap: the tonic bar walks up the melodic minor

/** The lamp: a soft tine, two notes that never change. */
const LAMP: SynthOpts = { preset: 'fm-epiano', fmIndex: 1.8, decay: 1.7, sustain: 0.1, release: 1.3 };

export default defineTrack({ id: 'safety-car', title: 'Safety Car', genre: 'Cyberpunk', bpm: 86, bars: 72, tail: 5, album: 2, side: 'A', track: 8 }, (s) => {
  s.key('B', 'minor');
  const S = s.sections({ intro: 4, wait1: 16, weave: 8, wait2: 8, lightsOut: 8, green: 8, flatOut: 8, lastLap: 8, outro: 4 });
  const SWING = { swing: 0.62, unit: 0.5 };
  s.groove(SWING); // the wait swings; the release is straight

  // ── instruments ──
  // the noir band
  const tpt = s.brass({ preset: 'muted-trumpet', vibDelay: 0.35, vibDepth: 22 }, { name: 'tpt', gain: -0.5, pan: -0.08, reverb: 0.32, eqMid: 3, eqMidFreq: 700, eqMidQ: 0.7, fx: [fx.delay({ time: 0.25, feedback: 0.12, mix: 0.2, pingpong: 0.5 })] });
  tpt.groove({ push: 10, humanize: { time: 6, vel: 0.04 } });
  const pno = s.piano({ preset: 'grand', hardness: 0.42, brightness: 0.55 }, { name: 'pno', gain: 4, pan: 0.08, reverb: 0.25, hp: 60 });
  pno.groove({ humanize: { time: 5, vel: 0.05 } });
  const bass = s.bassGuitar({ preset: 'rock-bass', pickHard: 0.4, bright: 0.45 }, { name: 'bass', gain: -3 });
  bass.groove({ humanize: { time: 4, vel: 0.06 } });
  const kit = s.acousticKit({ preset: 'rock-kit', kickClick: 0.25, snareWires: 0.6, room: 0.4 }, { name: 'kit', gain: -5, reverb: 0.1 });
  kit.groove({ humanize: { time: 4, vel: 0.08 } });
  const lampL = s.synth(LAMP, { name: 'lampL', gain: -3, pan: -0.6, reverb: 0.35 });
  const lampR = s.synth(LAMP, { name: 'lampR', gain: -3, pan: 0.6, reverb: 0.35 });
  // the darksynth band, waiting
  const engine = s.darkBass({ preset: 'darksynth-bass', cutoff: 140, envAmt: 1 }, { name: 'engine', gain: -14, duck: 0.7 });
  const pad = s.synth('supersaw-pad', { name: 'pad', gain: -13, reverb: 0.3, duck: 0.6, hp: 160, fx: [fx.chorus()] });
  const arp = s.synth('dark-pluck', { name: 'arp', gain: -14, reverb: 0.15, delay: 0.3, duck: 0.4, pan: 0.2 });
  const kick = s.kick('darksynth-kick', { gain: -4 });
  const snare = s.snare('darksynth-snare', { gain: -3, eqHigh: -2, reverb: 0.12, fx: [fx.reverb({ gated: true })] });
  const clap = s.clap('big-clap', { gain: -9, reverb: 0.1 });
  const hat = s.hat('dark-hat', { gain: -3, pan: 0.15 });
  const tom = s.tom('synth-tom', { gain: -7, reverb: 0.15 });
  const crash = s.cymbal('crash-dark', { name: 'crash', gain: -10, reverb: 0.15 });
  const swell = s.cymbal('reverse-crash', { name: 'swell', gain: -12 });
  const tpts = s.brass('trumpet-section', { name: 'tpts', gain: 3.5, hp: 200, reverb: 0.2, delay: 0.08 });
  const lead = s.synth('supersaw-lead', { name: 'lead', gain: -8, reverb: 0.25, delay: 0.2 });
  const riser = s.riser('riser-dark', { gain: -16 });
  const boom = s.impact('impact', { name: 'boom', gain: -6, reverb: 0.25 });
  const down = s.zap({ preset: 'pitch-fall', startHz: 1109, endHz: 55, time: 1.3, decay: 2 }, { name: 'down', gain: -8, pan: -0.6, reverb: 0.4 }); // the lamp's C#6, falling away

  // ── builders ──
  /** A walking line: one note a beat (or two, in a bar of eight). */
  const walk = (bars: readonly (readonly string[])[], vel = 0.8, len = 0.92): Pattern => {
    const b = s.pattern(bars.length);
    bars.forEach((bar, i) => {
      const unit = 4 / bar.length;
      bar.forEach((n, q) => {
        if (n === '-') return;
        let held = 1;
        while (bar[q + held] === '-') held++;
        b.note(i * 4 + q * unit, n, unit * held * len, vel * (q % (bar.length / 2) === 0 ? 1 : 0.9));
      });
    });
    return b.done();
  };
  /** The walk let go: every walking note as `per` sixteenths (4: the walk at its own pace, 2: twice as fast), an octave pop on the low notes. */
  const run = (bars: readonly (readonly string[])[], per: 2 | 4): Pattern => {
    const notes = bars.flat();
    const b = s.pattern((notes.length * per) / 16);
    notes.forEach((n, i) => {
      const m = s.note(n);
      for (let k = 0; k < per; k++) {
        const pop = per === 4 && k === 2 && m <= 40;
        b.note((i * per + k) * 0.25, pop ? m + 12 : m, 0.22, k === 0 ? 1 : pop ? 0.9 : 0.72, k === 0 ? FLAG.ACCENT : 0);
      }
    });
    return b.done();
  };
  /** The piano's chords in the wait. `two`: with each flash of the lamp; `charleston`: beat 1 and the "and" of 2; `four`: every beat. */
  const comp = (slots: readonly string[], style: 'two' | 'charleston' | 'four', vel = 0.5): Pattern => {
    const b = s.pattern(slots.length / 2);
    for (let i = 0; i < slots.length / 2; i++) {
      const [h1, h2] = [slots[2 * i], slots[2 * i + 1]];
      const t = i * 4;
      if (style === 'four') for (let q = 0; q < 4; q++) b.chord(t + q, V[q < 2 ? h1 : h2], 0.8, vel * (q % 2 === 0 ? 1 : 0.85));
      else if (style === 'two') b.chord(t, V[h1], 1.7, vel).chord(t + 2, V[h2], 1.5, vel * (h1 === h2 ? 0.8 : 0.95));
      else {
        b.chord(t, V[h1], 1.2, vel);
        if (h1 === h2) b.chord(t + 1.5, V[h1], 1.2, vel * 0.85);
        else b.chord(t + 2, V[h2], 1.5, vel * 0.95);
      }
    }
    return b.done();
  };
  /** Held chords: `slotLen` beats a slot; equal neighbours are one chord. */
  const held = (slots: readonly string[], slotLen: number, vel = 0.7): Pattern => {
    const b = s.pattern((slots.length * slotLen) / 4);
    for (let i = 0; i < slots.length; ) {
      let n = 1;
      while (slots[i + n] === slots[i]) n++;
      b.chord(i * slotLen, V[slots[i]], n * slotLen * 0.97, vel);
      i += n;
    }
    return b.done();
  };
  /** Short chords on a 16-step rhythm that repeats every bar. */
  const stabs = (slots: readonly string[], slotLen: number, rhythm: string, vel = 0.8, len = 0.22): Pattern => {
    const bars = (slots.length * slotLen) / 4;
    const b = s.pattern(bars);
    for (let i = 0; i < bars * 16; i++) {
      const c = rhythm[i % 16];
      if (c !== 'x' && c !== 'X') continue;
      b.chord(i * 0.25, V[slots[Math.floor((i * 0.25) / slotLen)]], len, vel * (c === 'X' ? 1 : 0.8));
    }
    return b.done();
  };
  /** The arpeggio: the chord's four notes up and down, `res` notes a beat. */
  const arpOf = (slots: readonly string[], slotLen: number, res: 2 | 4, vel = 0.7): Pattern => {
    const bars = (slots.length * slotLen) / 4;
    const b = s.pattern(bars);
    const order = [0, 1, 2, 3, 2, 1];
    for (let i = 0; i < bars * 4 * res; i++) {
      const t = i / res;
      b.note(t, ARPV[slots[Math.floor(t / slotLen)]][order[i % 6]], 0.8 / res, vel * (i % res === 0 ? 1 : 0.8));
    }
    return b.done();
  };
  /** The muted trumpet's line: a little louder as it climbs (F#4 to A5), so that the peak of a phrase is its loudest note. */
  const sung = (bars: readonly string[]): Pattern => s.notes(join(bars)).vel((e) => 0.74 + 0.014 * (e.n - 66));
  const pedals: [number, number][] = [];
  /** The piano's pedal, changed with every half bar. */
  const pedal = (at: number, bars: number): void => {
    for (let b = at; b < at + bars; b++) pedals.push([b + 0.01, b + 0.46], [b + 0.51, b + 0.96]);
  };

  // ══ the lamp: C#6 on the left on beat 1, F#6 on the right on beat 3, from the first bar until the lights go out ══
  const OUT = S.lightsOut.bar + 4; // bar 40
  for (let b = 0; b < OUT; b++) {
    lampL.note(b, 'C#6', 0.5, 0.8);
    lampR.note(b + 0.5, 'F#6', 0.5, 0.8);
  }

  // ══ intro: the second half of the theme. The lamp, the walk, a ride; the trumpet's third phrase from the first bar, and the piano with the first ══
  bass.play(walk(WALK_I), S.intro);
  kit.play(s.drums({ ride: '6...5.3.6...5.3.', hatP: '....4.......4...' }), S.intro);
  pno.play(comp(HARM_I, 'two', 0.6), S.intro);
  pno.play(s.notes(join([REST, REST, REST, A3]), { vel: 0.72 }), S.intro);
  pedal(S.intro.bar, 4);
  tpt.play(sung([P3, P4, P5, REST]), S.intro);

  // ══ wait 1: the theme twice. First the trumpet, the piano answering; then the piano begins and the trumpet takes it back ══
  const W1 = S.wait1.bar;
  bass.play(walk([...WALK_A, ...WALK_A]), S.wait1);
  kit.play(s.drums({ ride: '6...5.3.6...5.3.', hatP: '....4.......4...' }), W1, 8);
  kit.play(s.drums({ ride: '6...5.3.6...5.3.', hatP: '....4.......4...', rim: '............5...' }), W1 + 8, 8);
  pno.play(comp(HARM_A, 'two', 0.6), W1, 8);
  pno.play(comp(HARM_A, 'charleston', 0.6), W1 + 8, 8);
  pedal(W1, 16);
  tpt.play(sung([P1, HOLD, P2, HOLD, P3, P4, P5, REST]), W1, 8);
  pno.play(s.notes(join([REST, A1, REST, A2, REST, REST, REST, A3]), { vel: 0.72 }), W1, 8);
  // the second time
  pno.play(s.notes(join([P1_PIANO, `- - - - ${A1.slice(8)}`, REST, A2, REST, REST, REST, A3]), { vel: 0.7 }), W1 + 8, 8);
  tpt.play(sung([REST, '. . D5 - C#5~ - A#4 - . . . . . . . .', P2, HOLD, P3, P4, P5, P1]), W1 + 8, 8);
  engine.play(walk([...WALK_A], 0.8, 0.97), W1 + 8, 8);
  kick.play(s.hits('5...............'), W1 + 8, 8);

  // ══ weave: the bridge, to the relative major and back. The piano leads, the trumpet answers; then they change places ══
  const WV = S.weave.bar;
  bass.play(walk(WALK_B), S.weave);
  engine.play(walk(WALK_B, 0.8, 0.97), S.weave);
  kit.play(s.drums({ hat: '7.4.7.4.7.4.7.4.', rim: '....6.......6...' }), S.weave);
  kick.play(s.hits('5...............'), S.weave);
  pno.play(comp(HARM_B, 'two', 0.58), S.weave);
  pedal(WV, 8);
  pad.play(held(HARM_B, 2, 0.6), S.weave);
  pno.play(
    s.notes(
      join([
        '. . . . F#5 - D5 - E5 - C#5 - D5 - B4 -', // G: down in thirds, side to side
        'A4 - - - - - . . . . . . . . . .',
        '. . . . E5 - G5 - F#5 - A5 - G5 - B5 -', // Em9 A7: and up
        'A5 - - - - - . . . . . . . . . .', // D
        REST,
        '. . . . . . . . E5 - G5 - B5 - E6 -', // C#m7b5
        REST,
        '. . . . . . . . C#5 - E5 - G5 - A#5 -', // F#7b9
      ]),
      { vel: 0.78 },
    ),
    S.weave,
  );
  tpt.play(
    sung([
      REST,
      '. . . . . . . . B4 - D5~ - F#5 - - -',
      REST,
      '. . . . . . . . F#5 - E5~ - C#5 - - -',
      '. . . . G5 - E5~ - F#5 - D5~ - E5 - B4~ -', // Em9: the trumpet weaves
      'G4 - - - - - . . . . . . . . . .', // C#m7b5: and lands on the flat fifth
      '. . F#4 - C#5~ - - - D5 - C#5~ - B4 - - -', // F#7sus: the first phrase, asked of the dominant
      'A#4~ - - - - - - - . . . . . . . .', // F#7b9
    ]),
    S.weave,
  );

  // ══ wait 2: the theme again, and the band under it is awake: a pad, a ticking arpeggio, the engine, a second heartbeat ══
  const W2 = S.wait2.bar;
  bass.play(walk(WALK_A2), S.wait2);
  engine.play(walk(WALK_A2, 0.85, 0.97), S.wait2);
  kit.play(s.drums({ ride: '7...6.4.7...6.4.', hatP: '....5.......5...', rim: '............5...', snare: '......2.......2.' }), S.wait2);
  kick.play(s.hits('6.......4.......'), S.wait2);
  pno.play(comp(HARM_A, 'four', 0.55), S.wait2);
  pedal(W2, 8);
  pad.play(held(HARM_A, 2, 0.7), S.wait2);
  arp.play(arpOf(HARM_A, 2, 2, 0.6), S.wait2);
  tpt.play(sung([P1.replace('. . F#4', 'F#4 - F#4'), HOLD, P2.replace('. . B4', 'B4 - B4'), HOLD, P3, P4, P5, P1]), S.wait2); // impatient: the first note twice
  pno.play(s.notes(join([REST, oct(A1), REST, oct(A2), REST, REST, REST, oct(A3)]), { vel: 0.72 }), S.wait2);

  // ══ lights out: the dominant, and the field bunched up. Four bars of stabs with the lamp alone between them; then the lamp is gone ══
  const LO = S.lightsOut.bar;
  const STAB = ['F#1', 'F#2', ...V['F#7']];
  const stabAt: [number, number][] = [[0, 0.8], [1, 0.8], [1.375, 0.7], [2, 0.85], [3, 0.85], [3.375, 0.75]]; // [bar, velocity]: bars 36 to 39, swung
  for (const [t, v] of stabAt) {
    pno.play(s.pattern(1).chord(0, STAB, 0.4, v).done(), LO + t, 1);
    kick.hit(LO + t, '', v);
  }
  bass.play(s.notes('F#1 - - - F#2 - - - F#2 - - - F#2 - - -', { vel: 0.75 }), LO, 4);
  engine.play(s.notes('F#1 - - - F#1 - - - F#1 - - - F#1 - - -', { vel: 0.8 }), LO, 4);
  kit.play(s.drums({ ride: '6...6...6...6...', hatP: '....5.......5...' }), LO, 4);
  arp.play(arpOf(['F#7lo', 'F#7lo'], 2, 2, 0.6), LO, 4);
  tpt.play(
    sung([
      '. . . . . . F#4 - C#5~ - - - . . . .', // the fifth of the first phrase, climbing the dominant chord
      '. . . . . . . . . . A#4 - E5~ - - -',
      '. . . . . . C#5 - G5~ - - - . . . .',
      '. . . . . . . . . . E5 - A5~ - - -',
    ]),
    LO,
    4,
  );

  // from here on nothing swings: the machines take over
  s.groove({ swing: 0.5 });
  tpt.groove({ push: 0, humanize: { time: 4, vel: 0.03 } });
  down.hit(OUT, '', 1);
  tpt.play(
    sung([
      '. . . . G5 - - - F#5~ - - - . . . .', // the flat ninth, again and again
      'G5 - - - F#5~ - - - G5 - - - F#5~ - - -',
      'G5 - F#5~ - G5 - F#5~ - G5 - F#5~ - G5 - F#5~ -',
      'G5 - F#5~ - G5 - F#5~ - A5 - - - . . . .',
    ]),
    OUT,
    4,
  );
  {
    const p = s.pattern(4);
    const beats = [0, 2, 4, 5, 6, 7, 8, 8.5, 9, 9.5, 10, 10.5, 11, 11.5, 12, 12.5, 13, 13.5, 14, 14.5];
    beats.forEach((t, i) => p.chord(t, STAB, t < 8 ? 0.4 : 0.22, 0.5 + (0.12 * i) / beats.length));
    pno.play(p.done(), OUT, 4);
    const k = s.pattern(4);
    for (const t of [0, 2, 4, 5, 6, 7, 8, 9, 10, 11]) k.hit(t, '', t < 8 ? 0.7 : 0.6); // and no kick in the last bar: the roll alone
    kick.play(k.done(), OUT, 4);
  }
  bass.play(s.notes('F#1 - F#2 - F#1 - F#2 - F#1 - F#2 - F#1 - F#2 -', { vel: 0.8 }), OUT, 2);
  engine.play(s.notes('F#1 - F#1 - F#1 - F#1 - F#1 - F#1 - F#1 - F#1 -', { vel: 0.85 }), OUT, 2);
  engine.play(s.notes('F#1 F#1 F#1 F#1 F#1 F#1 F#1 F#1 F#1 F#1 F#1 F#1 F#1 F#1 F#1 F#1', { vel: 0.9 }), OUT + 2, 1.75);
  arp.play(arpOf(['F#7lo', 'F#7lo'], 2, 4, 0.7), OUT, 3.75);
  pad.play(held(Array<string>(8).fill('F#7'), 2, 0.7), OUT, 3.75);
  kit.play(s.drums({ ride: '6...6...6...6...', hatP: '....5.......5...' }), OUT, 2);
  kit.play(s.drums({ snare: '1.2.3.4.5.6.7.8. | 234567899999....' }), OUT + 2, 2, { vel: 0.6 });
  riser.hit(OUT, '', 1, 0, 15);
  swell.note(S.green.bar - 1, 'A3', 4, 1);

  // ══ green: the same theme, and everything under it runs ══
  const kRock = s.hits('X...x...X...x...');
  const kDnb = s.hits('X....x..X....x..');
  const kLast = s.hits('X...x..xX...x.x.');
  const snTwo = s.hits('..x...X...x...X.');
  const clTwo = s.hits('......x.......x.');
  const hats = s.hits('XxxxXxxxXxxxXxxo');
  const fill = s.notes('. . . . . . . . F#3 . F#3 . D3 . D3 B2');
  /** One eight of the release: the drums, the pad, the arpeggio, the engine running. */
  const band = (at: number, slots: readonly string[], slotLen: number, walkBars: readonly (readonly string[])[], per: 2 | 4, k: Pattern): void => {
    boom.hit(at, '', 1);
    crash.hit(at, '', 1);
    crash.hit(at + 4, '', 0.7);
    kick.play(k, at, 8);
    snare.play(snTwo, at, 8);
    clap.play(clTwo, at, 8);
    hat.play(hats, at, 8);
    tom.play(fill, at + 7);
    pad.play(held(slots, slotLen, 0.8), at, 8);
    arp.play(arpOf(slots, slotLen, 4, 0.8), at, 8);
    engine.play(run(walkBars, per), at, 8);
  };
  const SEC = [tongued(P1).replace('A#4 - - -', 'A#4{fall} - - -').replace('C#5 - - -', 'C#5! - - -'), HOLD, tongued(P2).replace('D5 - - -', 'D5{fall} - - -').replace('F#5 - - -', 'F#5! - - -'), HOLD, tongued(P3).replace('G5 - - -', 'G5! - - -').replace('A5 -', 'A5! -'), tongued(P4).replace('G5 - - -', 'G5! - - -'), 'C#5{fall} - - - - - . . . . . . . . . .', REST];
  const ANS = [REST, oct(A1), REST, oct(A2), REST, REST, REST, oct(A3)];

  const G = S.green.bar;
  band(G, HARM_A, 2, WALK_A, 4, kRock);
  tpts.play(s.notes(join(SEC), { vel: 0.9 }), S.green);
  pno.play(s.notes(join(ANS), { vel: 0.95 }), S.green);
  pno.play(stabs(HARM_A, 2, 'X.....x.X.....x.', 0.8), S.green);
  lead.play(s.notes(join([REST, A1, REST, A2, REST, REST, REST, A3]), { vel: 0.85 }), S.green); // the answers have a synth on them now

  // ══ flat out: the theme itself runs: eight bars in four, twice ══
  const F = S.flatOut.bar;
  const fastTune = s.notes(join(SEC), { vel: 0.9 }).scaleTime(0.5);
  const fastAns = s.notes(join(ANS), { vel: 0.95 }).scaleTime(0.5);
  band(F, [...HARM_A, ...HARM_A], 1, [...WALK_A, ...WALK_A], 2, kDnb);
  tpts.play(fastTune, F, 8);
  pno.play(fastAns, F, 8);
  pno.play(stabs([...HARM_A, ...HARM_A], 1, 'X...x...X...x...', 0.75), S.flatOut);
  lead.play(s.notes(join(SEC.map(tongued).map((b) => b.replace(/\{fall\}/g, ''))), { vel: 0.85 }).scaleTime(0.5), F + 4, 4);

  // ══ last lap: the theme broad again, the lead an octave over the trumpets, the fast phrases in the gaps; and the tonic ══
  const L = S.lastLap.bar;
  band(L, HARM_L, 2, WALK_L, 4, kLast);
  const LAST = [SEC[0], HOLD, SEC[2], HOLD, SEC[4], '- - G5! - - - F#5 - E5 - D5 - C#5 - - -', 'B4! - - - - - - - . . . . . . . .', '. E5 G5 - A5 G5 E5 - - G5 - F#5 E5 D5 C#5 -'];
  tpts.play(s.notes(join(LAST), { vel: 0.95 }), S.lastLap);
  lead.play(s.notes(join(LAST.map((b) => b.replace(/\{fall\}/g, ''))), { vel: 0.85 }), S.lastLap, undefined, { transpose: 12 });
  pno.play(
    s.notes(
      join([
        REST,
        oct('. F#5 C#6 - D6 C#6 A#5 - . . . . D#5 F#5 A5 C#6'),
        REST,
        oct('. B4 F#5 - G5 F#5 D5 - . . . . F#5 E5 C#5 B4'),
        REST,
        REST,
        oct('. . . . . F#5 C#6 - D6 C#6 B5 - . . . .'), // the first phrase, and it ends on B
        oct('. E6 G6 - A6 G6 E6 - - G6 - F#6 E6 D6 C#6 -'), // with the trumpets and the lead: everybody
      ]),
      { vel: 0.95 },
    ),
    S.lastLap,
  );
  pno.play(stabs(HARM_L, 2, 'X.....x.X.....x.', 0.8), S.lastLap);

  // ══ outro: the line is crossed at speed; then the trumpet, alone with the walk, says the first phrase once more, and it comes home ══
  const O = S.outro.bar;
  boom.hit(O, '', 1);
  crash.hit(O, '', 1);
  kick.hit(O, '', 1);
  snare.hit(O, '', 1);
  tpts.play(s.notes('[B4,F#5,B5]!{fall} - - - - - . . . . . . . . . .'), O, 1);
  lead.note(O, 'B5', 1.5, 0.9);
  pad.play(s.pattern(2).chord(0, [...V.Bm6, 'B4'], 7.5, 0.8).done(), O, 2);
  engine.note(O, 'B1', 7, 0.9);
  pno.play(s.pattern(1).chord(0, ['B1', 'B2', ...V.Bm6, 'B4'], 3.5, 1).done(), O, 1);
  pedals.push([O + 0.01, O + 0.9]);
  s.groove(SWING);
  tpt.groove({ push: 10, humanize: { time: 6, vel: 0.04 } });
  bass.play(walk([['B1', 'D2', 'F#2', 'G#2'], ['B2', 'F#2', 'B1', '-']]), O + 1, 2);
  kit.play(s.drums({ ride: '6...5.3.6...5.3.', hatP: '....4.......4...' }), O + 1, 1.5);
  pno.play(s.pattern(1).chord(0, V.Bm6, 1.7, 0.5).done(), O + 1, 1);
  pedals.push([O + 1.01, O + 1.9]);
  tpt.play(sung(['. . F#4 - C#5~ - - - D5 - C#5~ - B4 - - -', '- - - - . . . . . . . . . . . .']), O + 1, 2);
  {
    const fin = s.pattern(2);
    ['B1', 'F#2', 'G#3', 'D4', 'F#4', 'C#5'].forEach((n, j) => fin.note(j * 0.12, n, 7.5, j === 5 ? 0.66 : 0.55));
    pno.play(fin.done(), O + 2, 2);
    pedals.push([O + 2.005, Infinity]);
  }
  kit.hit(O + 2, 'ride', 0.5);
  lampL.note(O + 3, 'C#6', 0.5, 0.6);
  lampR.note(O + 3.5, 'F#6', 0.5, 0.55);

  // ── the pedal: one lane, in order ──
  pedals.sort((a, b) => a[0] - b[0]);
  pno.auto('pedal', pedals.flatMap(([d, u]) => (Number.isFinite(u) ? [[d, 1, 'step'], [u, 0, 'step']] : [[d, 1, 'step']]) as [number, number, 'step'][]));

  // ── automation ──
  pno.auto('mix.gain', [[0, 4], [G, 4], [G, -3.5, 'step'], [O + 1, -3.5], [O + 1, 4, 'step']]); // the lead's partner in the wait, under the trumpets in the release
  pno.auto('hardness', [[0, 0.42], [OUT, 0.42], [G, 0.75, 'lin'], [O + 1, 0.75], [O + 1, 0.45, 'step']]);
  // the engine: under the walk, nearly closed; it opens a little with every section, and in the gaps somebody blips the throttle
  {
    const idle = (bar: number): number => (bar < WV ? 130 : bar < W2 ? 160 : bar < LO ? 200 : 240);
    const pts: [number, number, 'exp' | 'step'][] = [[W1 + 8, 130, 'step'], [WV, 160, 'step'], [W2, 200, 'step'], [LO, 240, 'step']];
    for (const t of [W1 + 11.25, W1 + 14.5, WV + 1.25, WV + 3.25, WV + 7.5, W2 + 1.25, W2 + 3.25, W2 + 6.5, LO + 0.75, LO + 2.75]) pts.push([t, idle(t), 'step'], [t + 0.07, t < LO ? 900 : 1200, 'exp'], [t + 0.4, idle(t), 'exp']);
    pts.sort((a, b) => a[0] - b[0]);
    engine.auto('cutoff', [...pts, [OUT, 260, 'step'], [G - 0.25, 900, 'exp'], [G, 700, 'step'], [O, 700, 'step'], [O + 2, 120, 'exp']]);
  }
  engine.auto('mix.gain', [[W1 + 8, -15], [WV, -14], [W2, -12], [LO, -11], [OUT, -11], [G - 0.25, -14], [G, -6, 'step'], [O, -6], [O + 2, -20]]);
  engine.auto('envAmt', [[0, 1], [G, 3.2, 'step'], [O, 1, 'step']]);
  pad.auto('mix.gain', [[WV, -13], [W2, -10], [G - 0.25, -10], [G, -6, 'step']]);
  pad.auto('cutoff', [[WV, 700], [W2, 900], [OUT, 900], [G - 0.25, 2400, 'exp'], [G, 2600, 'step'], [O, 2600], [O + 2, 500, 'exp']]);
  arp.auto('mix.gain', [[W2, -6], [OUT, -7], [G - 0.25, -10], [G, -4, 'step']]);
  arp.auto('cutoff', [[W2, 600], [OUT, 700], [G - 0.25, 1400, 'exp'], [G, 1100, 'step']]);

  // ── mix ──
  s.setReverb({ time: 2.6, return: -9 });
  s.setDelay({ time: '1/8.', feedback: 0.35 });
  s.setSidechain({ release: 0.22, curve: 1.4 });
  s.setMaster({ trim: TRIM });
});
