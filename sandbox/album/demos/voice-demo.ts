// Demo of the voice (s.voice) for a listener: every preset in the order of the preset table, each on a short phrase that suits it, with two
// beats of silence between them (the reverb of a choir rings into its gap). 120 BPM, A minor, 59 s. Alone, but for a light kick under the
// chop and the shout. Not part of the album.
// Probe it:  ALBUM=1 TRACK=sandbox/album/demos/voice-demo.ts AUTOTRIM=1 SPEC=1 npx vitest run tests/probes/album-render.test.ts
//
//   0:00  choir-aah     Am, F: a mixed choir on "ah", four singers a note
//   0:05  choir-ooh     Dm, Am: the soft dark choir on "oo"
//   0:10  choir-high    three soprano chords, A4 to A5
//   0:14  monks         two low fifths, A2 and G2: six basses on "oh"
//   0:19  vox-lead      a wordless hook, A4 to E5, with two legato slides (no breath on the slid notes)
//   0:24  vox-breathy   the same singer, close, on "oo"
//   0:28  vocal-chop    two bars of sixteenth syllables (ah, oh, ee, eh), dotted-eighth delay, a kick
//   0:33  chop-pad      chopped chords on the off-beats
//   0:37  gang-shout    "hey!" three times, two takes 8 cents apart, a kick
//   0:41  whoa          "whoa-oh": a held note and a slide
//   0:46  robot         a machine saying a vowel per note
//   0:50  throat        a drone on A2 with the whistle tune stepped through the harmonics 8 10 12 10 9 8 6 8
import { defineTrack } from '../../../src/audio/album/song';

export default defineTrack({ id: 'demo-voice', title: 'Voice Demo', genre: 'Test', bpm: 120, bars: 28, tail: 3.5 }, (s) => {
  s.key('A', 'minor');
  s.setReverb({ time: 3, return: -8 });
  s.setDelay({ time: '1/8.', feedback: 0.35, return: -10 });
  s.setMaster({ trim: 8.5 }); // found with the probe's AUTOTRIM=1: integrated -14 LUFS
  // positions in beats (the channels play at bars: beat / 4)
  const at = (beat: number): number => beat / 4;
  const v = (preset: string, mix: Record<string, number> = {}) => s.voice(preset, { name: preset, gain: 0, reverb: 0.2, ...mix });

  v('choir-aah', { reverb: 0.35 }).play(s.chords('Am | F', { octave: 3, lead: true }), at(0), 2);
  v('choir-ooh', { reverb: 0.35 }).play(s.chords('Dm | Am', { octave: 3, lead: true }), at(10), 2);
  v('choir-high', { reverb: 0.35 }).play(s.notes('[A4,C5,E5] - - - - - - - [B4,D5,G5] - - - - - - - [C5,E5,A5] - - - - - . .', { free: true }), at(20), 1.5);
  v('monks', { reverb: 0.35 }).play(s.notes('[A2,E3] - - - - - - - - - - - - - - - | [G2,D3] - - - - - - - - - - - - - . .'), at(28), 2);
  v('vox-lead', { reverb: 0.25, delay: 0.25 }).play(s.notes('A4 - - - C5~ - - - E5 - - - - - D5~ - | C5 - - - A4 - - - - - - - . . . .'), at(38), 2);
  v('vox-breathy', { reverb: 0.3, delay: 0.2 }).play(s.notes('E4 - - - - - G4 - A4 - - - - - - - - - - - . . . .', { free: true }), at(48), 1.5);
  v('vocal-chop', { delay: 0.3, reverb: 0.15 }).play(
    s.notes('C5{ah} . E5{oh} G5{ee} . . C5{ah} . A4{eh} . . . E5{oh} . G5{ee} . | A5{ah} . G5{oh} E5{ee} . . C5{ah} . D5{eh} . E5{oh} . C5{ah} . . .'),
    at(56),
    2,
  );
  v('chop-pad').play(s.notes('. . [A3,C4,E4] . . . [A3,C4,E4] . . . [F3,A3,C4] . . . [F3,A3,C4] . | . . [G3,B3,D4] . . . [G3,B3,D4] . . . . . . . . .', { free: true }), at(66), 1.5);
  const shoutL = v('gang-shout', { pan: -0.5, reverb: 0.12 });
  const shoutR = s.voice({ preset: 'gang-shout', bend: 0.08 }, { name: 'gang-shout-2', gain: 0, pan: 0.5, reverb: 0.12 }); // a second take, 8 cents apart
  for (const take of [shoutL, shoutR]) take.play(s.notes('. . . . A3! . . . . . . . A3! . . . . . . . E4! . . .', { free: true }), at(74), 1.5);
  v('whoa', { reverb: 0.2 }).play(s.notes('A3 - - - - - - - C4~ - - - - - - - | E4 - - - - - - - D4~ - - - - - . .'), at(82), 2);
  v('robot', { reverb: 0.1, delay: 0.15 }).play(s.notes('A3{oo} - C4{ah} - E4{ee} - A4{oh} - G4{eh} - E4{ah} - C4{mm} - - - . . . . . . . .', { free: true }), at(92), 1.5);
  const throat = v('throat', { reverb: 0.3, gain: -2 });
  throat.play(s.notes('A2:46 . .', { free: true }), at(100), 3);
  const tune = [8, 10, 12, 10, 9, 8, 6, 8];
  throat.auto('overtone', tune.map((h, i) => [at(102 + i * 1.25), h, 'step'] as [number, number, 'step']));

  // a light kick under the chop (half time) and under the shout (four to the bar)
  const kick = s.kick('punchy-kick', { gain: -10 });
  kick.play(s.hits('X.........x.....|X.........x.....'), at(56), 2);
  kick.play(s.hits('x...x...x...x...|x...x...x...x...'), at(74), 1.5);
});
