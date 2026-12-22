/**
 * Demo of the piano (s.piano), for ears: every preset in the order of the preset table, alone, each a phrase that suits it and two beats of
 * silence. 72 BPM, A minor. The grand and the felt change the pedal with each chord (down at the chord, up just before the next, and up
 * for the silence); the others play with the pedal up, so their dampers are heard. Each preset is one channel playing two patterns, the
 * left hand and the right, as a pianist does.
 *
 *   0:00.0  grand           Am F C E: left-hand octaves under a tune, the pedal changed at each chord
 *   0:13.3  upright         a ballad's chords in the middle of the keyboard over a bass line, pedal up
 *   0:23.3  felt            a slow, soft tune over open fifths, with the pedal
 *   0:33.3  honky-tonk      a stride left hand, then a tune of repeated notes over it
 *   0:43.3  electric-grand  an 80s ballad: chords and a tune, through a chorus insert
 *   0:53.3  end (then the tail)
 *
 *   ALBUM=1 TRACK=sandbox/album/demos/piano-demo.ts AUTOTRIM=1 SPEC=1 npx vitest run tests/probes/album-render.test.ts
 */
import { defineTrack, fx } from '../../../src/audio/album/song';

interface Phrase {
  preset: string;
  bars: number;
  left: string;
  right: string;
  /** Bars (from the phrase's start) where the pedal goes down; it comes up 0.03 bar before the next, and at the silence. */
  pedal?: number[];
}

const PHRASES: Phrase[] = [
  {
    preset: 'grand',
    bars: 4,
    left: '[A1,A2]:16 | [F1,F2]:16 | [C2,C3]:16 | [E2,B2,E3]:8 . . . . . . . .',
    right: 'E4 . A4 . C5:4 B4:2 A4:2 E4:4 | F4 . A4 . C5:4 D5:2 C5:2 A4:4 | G4 . C5 . E5:4 G5:2 E5:2 C5:4 | B4:2 G#4:2 E4:4 . . . . . . . .',
    pedal: [0, 1, 2, 3],
  },
  {
    preset: 'upright',
    bars: 3,
    left: 'A2:8 G2:8 | F2:8 E2:8 | A2:8 . . . . . . . .',
    right: '[A3,C4,E4]:4 [A3,C4,E4]:4 [G3,B3,D4]:4 [G3,B3,D4]:4 | [F3,A3,C4]:4 [F3,A3,C4]:4 [E3,G#3,B3]:8 | [A3,C4,E4]:8 . . . . . . . .',
  },
  {
    preset: 'felt',
    bars: 3,
    left: '[A2,E3]:16 | [C3,G3]:16 | [A2,E3]:8 . . . . . . . .',
    right: 'E4:4 A4:4 C5:6 B4:2 | A4:4 E4:4 G4:8 | A4:8 . . . . . . . .',
    pedal: [0, 1, 2],
  },
  {
    preset: 'honky-tonk',
    bars: 3,
    left: 'A2:2 [C4,E4,A4]:2 E2:2 [C4,E4,A4]:2 A2:2 [C4,E4,A4]:2 E2:2 [C4,E4,A4]:2 | D2:2 [D4,F4,A4]:2 A2:2 [D4,F4,A4]:2 E2:2 [D4,E4,G#4]:2 B2:2 [D4,E4,G#4]:2 | A2:2 [C4,E4,A4]:2 E2:2 [C4,E4,A4]!:2 . . . . . . . .',
    right: '. . . . . . . . . . . . . . . . | A5 A5 A5 A5 F5 F5 A5 A5 B5 B5 G#5 G#5 E5:2 B5:2 | A5!:4 . . . . . . . . . . . .',
  },
  {
    preset: 'electric-grand',
    bars: 3,
    left: '[A2,E3]:16 | [F2,C3]:8 [G2,D3]:8 | [A2,E3]:8 . . . . . . . .',
    right: '[C4,E4,A4]:4 [C4,E4,A4]:4 E5:4 D5:4 | [C4,F4,A4]:4 C5:4 [B3,D4,G4]:4 B4:4 | [C4,E4,A4]:8 . . . . . . . .',
  },
];

const BARS = PHRASES.reduce((n, p) => n + p.bars, 0);

export default defineTrack({ id: 'demo-piano', title: 'Piano Demo', genre: 'Test', bpm: 72, bars: BARS, tail: 3 }, (s) => {
  s.key('A', 'minor');
  s.setReverb({ time: 2.4, return: -10 });
  s.setMaster({ trim: 7.0 }); // found with the probe's AUTOTRIM=1: -14 LUFS
  let bar = 0;
  for (const p of PHRASES) {
    const ch = s.piano(p.preset, { name: p.preset, gain: 0, reverb: 0.25, fx: p.preset === 'electric-grand' ? [fx.chorus({ mix: 0.35 })] : [] });
    ch.play(s.notes(p.left), bar, p.bars);
    ch.play(s.notes(p.right), bar, p.bars);
    if (p.pedal) {
      const pts: [number, number, 'step'][] = [];
      p.pedal.forEach((b, i) => {
        const up = i + 1 < p.pedal!.length ? p.pedal![i + 1] - 0.03 : p.bars - 0.5;
        pts.push([bar + b, 1, 'step'], [bar + up, 0, 'step']);
      });
      ch.auto('pedal', pts);
    }
    bar += p.bars;
  }
});
