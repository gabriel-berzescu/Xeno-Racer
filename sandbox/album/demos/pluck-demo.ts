/**
 * Demo of the plucked and hammered strings (s.pluck), for ears: every preset in the order of the preset table, alone, each a phrase of six
 * beats that suits it and two beats of silence (the harp and the santoor ring into theirs: that is what they do). 84 BPM, D minor; the
 * eastern presets play in D phrygian dominant (D Eb F# G A Bb C), and the sitar's sympathetic strings are tuned to it.
 *
 *   0:00.0  sitar           a slow phrase with glides along the string (meend)
 *   0:05.7  koto            a line and a chord; the long E4 is bent up a semitone (the pressed string)
 *   0:11.4  shamisen        a dry, percussive line
 *   0:17.1  oud             a low tune with slides
 *   0:22.9  bouzouki        tremolo as repeated sixteenths, then a run down
 *   0:28.6  mandolin        tremolo, then chop chords ({pm})
 *   0:34.3  banjo           rolls over Dm and C
 *   0:40.0  harp            a glissando up and a rolled chord, ringing
 *   0:45.7  nylon           fingerpicked arpeggios
 *   0:51.4  steel-acoustic  strummed Dm C Bb A, up-strokes on {up}
 *   0:57.1  pizzicato       an ostinato
 *   1:02.9  santoor         a fast run and a tremolo
 *   1:08.6  cimbalom        broken chords from the low end
 *   1:14.3  end (then the tail)
 *
 *   ALBUM=1 TRACK=sandbox/album/demos/pluck-demo.ts AUTOTRIM=1 SPEC=1 npx vitest run tests/probes/album-render.test.ts
 */
import { defineTrack } from '../../../src/audio/album/song';

const PHRASES: [preset: string, notes: string][] = [
  ['sitar', 'D4:4 Eb4~:2 F#4:2 G4:4 A4~:4 | G4:2 F#4~:2 Eb4:2 D4:2 . . . . . . . .'],
  ['koto', 'D4 F4 A4 D5:2 C5 A4 . G4 A4 F4:4 . . | E4:4 [D4,A4]:4 . . . . . . . .'],
  ['shamisen', 'D4 . D4 F4 . A4 G4 . F4 . D4 D4 . C4 D4 . | A3:2 . A3 D4:2 . . . . . . . . . .'],
  ['oud', 'D3:2 Eb3 F#3 G3:2 F#3~:2 Eb3:2 D3:2 C3 D3 Eb3 . | D3:4 A2~:2 D3:2 . . . . . . . .'],
  ['bouzouki', 'A4 A4 A4 A4 Bb4 Bb4 Bb4 Bb4 A4 G4 F#4 G4 A4 A4 A4 A4 | D5 C5 Bb4 A4 G4 F#4 Eb4 D4 . . . . . . . .'],
  ['mandolin', 'F5 F5 F5 F5 E5 E5 E5 E5 D5 D5 D5 D5 A4 A4 A4 A4 | [D4,A4,D5,F5]{pm} . [D4,A4,D5,F5]{pm} . [C4,G4,C5,E5]:2 . . . . . . . . . .'],
  ['banjo', 'D4 A4 F5 D4 A4 F5 D4 A4 C4 G4 E5 C4 G4 E5 C4 G4 | D4 A4 F5 D4 A4 F5 D4 A4 . . . . . . . .'],
  ['harp', 'D3 A3 D4 F4 A4 D5 F5 A5 D6 . . . . . . . | [D3,A3,F4,D5]:4 . . . . . . . . . . . .'],
  ['nylon', 'D3 A3 D4 F4 A3 D4 F4 A4 C3 G3 C4 E4 G3 C4 E4 G4 | Bb2 F3 Bb3 D4 A2 E3 A3 C#4:2 . . . . . . .'],
  ['steel-acoustic', '[D3,A3,D4,F4]:2 [D3,A3,D4,F4]{up}:2 . [D3,A3,D4,F4]{up} [D3,A3,D4,F4]:2 [C3,G3,C4,E4]:2 [C3,G3,C4,E4]{up}:2 [C3,G3,C4,E4]:4 | [Bb2,F3,Bb3,D4]:2 [Bb2,F3,Bb3,D4]{up}:2 [A2,E3,A3,C#4,E4]:4 . . . . . . . .'],
  ['pizzicato', 'D3 . A3 . D4 . A3 . F3 . C4 . F4 . C4 . | Bb2 . F3 . A2 . E3 . . . . . . . . .'],
  ['santoor', 'D5 Eb5 F#5 G5 A5 G5 F#5 Eb5 D5 Eb5 F#5 G5 A5 Bb5 A5 G5 | F#5 F#5 F#5 F#5 Eb5 Eb5 D5:2 . . . . . . . .'],
  ['cimbalom', 'D3 A3 D4 F4 A4 F4 D4 A3 G2 D3 G3 Bb3 D4 Bb3 G3 D3 | A2 E3 A3 C#4 E4:4 . . . . . . . .'],
];

export default defineTrack({ id: 'demo-pluck', title: 'Plucked Strings Demo', genre: 'Test', bpm: 84, bars: 2 * PHRASES.length, tail: 3 }, (s) => {
  s.key('D', 'minor');
  s.setReverb({ time: 2.2, return: -10 });
  s.setMaster({ trim: 11.7 }); // found with the probe's AUTOTRIM=1: -14 LUFS
  PHRASES.forEach(([preset, notes], i) => {
    const opts = preset === 'sitar' ? { preset, tuning: ['D3', 'Eb3', 'F#3', 'G3', 'A3', 'Bb3', 'C4', 'D4'] } : preset;
    const ch = s.pluck(opts, { name: preset, gain: 0, reverb: preset === 'harp' || preset === 'santoor' ? 0.25 : 0.15 });
    ch.play(s.notes(notes), 2 * i, 2);
    // the koto's pressed string: the E4 at the start of its second bar bends up a semitone and back
    if (preset === 'koto') ch.auto('bend', [[2 * i + 1, 0], [2 * i + 1.06, 1], [2 * i + 1.18, 1], [2 * i + 1.24, 0]]);
  });
});
