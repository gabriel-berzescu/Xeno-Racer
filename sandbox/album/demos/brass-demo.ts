// Demo of the brass (s.brass) for a listener: every preset in the order of the preset table, each on a short phrase that suits it, with two
// beats of silence between them (the reverb rings into the gap). 120 BPM, A minor, 55 s. Alone, but for a light kick under the two sections
// that play stabs and under the tuba. Not part of the album.
// Probe it:  ALBUM=1 TRACK=sandbox/album/demos/brass-demo.ts AUTOTRIM=1 SPEC=1 npx vitest run tests/probes/album-render.test.ts
//
//   0:00  trumpet           a fanfare, E4 to E5, then a phrase that comes down
//   0:05  trumpet-section   off-beat stabs, accented, each bar ending in a fall, a kick
//   0:10  muted-trumpet     the noir soloist, harmon mute, two slurs (C5~ and D5~: no new attack), reverb and a slap delay
//   0:15  trombone          two long slides up (A3~, G3~), then a low note
//   0:20  trombone-section  low chords: two stabs, then held chords
//   0:25  horn-section      the ska section: trumpets with trombones an octave under, a riff that ends in a fall, a kick
//   0:30  french-horn       one horn, far away: a calm theme with two slurs
//   0:35  horns-epic        four horns in unison: the theme, wide
//   0:40  tuba              oom on the beats for two bars, then a slow bass line, a kick
//   0:47  plunger-trumpet   a line under the plunger's wah (its LFO: a wah every two beats)
import { defineTrack } from '../../../src/audio/album/song';

export default defineTrack({ id: 'demo-brass', title: 'Brass Demo', genre: 'Test', bpm: 120, bars: 26, tail: 3.5 }, (s) => {
  s.key('A', 'minor');
  s.setReverb({ time: 2.2, return: -8 });
  s.setDelay({ time: '1/8', feedback: 0.2, return: -12 });
  s.setMaster({ trim: 7.8 }); // found with the probe's AUTOTRIM=1: integrated -14 LUFS
  // positions in beats (the channels play at bars: beat / 4)
  const at = (beat: number): number => beat / 4;
  const b = (preset: string, mix: Record<string, number> = {}) => s.brass(preset, { name: preset, gain: 0, reverb: 0.2, ...mix });

  b('trumpet').play(s.notes('E4 . E4 E4 A4 - - - C5 - - - A4 - - - | E5 - - - D5 - C5 - A4 - - - - - . .'), at(0), 2);
  b('trumpet-section', { reverb: 0.15 }).play(s.notes('. . A4! . . . A4! . . . C5 . A4{fall} - . . | . . A4! . . . A4! . . . E5! . D5{fall} - . .'), at(10), 2);
  b('muted-trumpet', { reverb: 0.3, delay: 0.15 }).play(s.notes('A4 - - - C5~ - - - E5 - - - - - D5~ - | C5 - - - A4 - - - - - - - . . . .'), at(20), 2);
  b('trombone').play(s.notes('E3 - - - A3~ - - - - - - - G3~ - - - | E3 - - - - - - - . . . . . . . .'), at(30), 2);
  b('trombone-section').play(s.notes("[A2,E3,A3]' . . . [A2,E3,A3]! - . . [F2,C3,F3] - - - - - - - | [G2,D3,G3] - - - - - - - [E2,B2,E3] - - - . . . ."), at(40), 2);
  b('horn-section', { reverb: 0.15 }).play(s.notes('. . A4 . . . A4 . . . C5 . . . A4 . | . . E5! . D5 . C5 . A4 - - - G4{fall} - . .'), at(50), 2);
  b('french-horn', { reverb: 0.35 }).play(s.notes('A3 - - - E4 - - - D4~ - - - C4~ - - - | B3 - - - - - - - - - - - . . . .'), at(60), 2);
  b('horns-epic', { reverb: 0.35 }).play(s.notes('A3 - - - - - E4 - D4 - C4 - D4 - - - | E4 - - - - - - - - - - - . . . .'), at(70), 2);
  b('tuba', { reverb: 0.1 }).play(s.notes('A1 . . . E2 . . . A1 . . . E2 . . . | D2 . . . A1 . . . E2 . . . A1 . . . | A1 - - - - - - - G1 - - - E1 - . .'), at(80), 3);
  b('plunger-trumpet').play(s.notes('E4 - - - G4 - - - A4 - - - G4 - - - | E4 - - - D4 - - - E4 - - - - - . .'), at(94), 2);

  // a light kick under the stabs, the ska section and the oom-pah
  const kick = s.kick('punchy-kick', { gain: -12 });
  kick.play(s.hits('x...x...x...x...|x...x...x...x...'), at(10), 2);
  kick.play(s.hits('x...x...x...x...|x...x...x...x...'), at(50), 2);
  kick.play(s.hits('x.......x.......|x.......x.......'), at(80), 2);
});
