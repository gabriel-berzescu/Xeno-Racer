// Demo of the flute (s.flute) for a listener: every preset in the order of the preset table, each on a short phrase that suits it, with two
// beats of silence between them (the reverb rings into the gap). 96 BPM, A minor, 49 s. Alone, but for a quiet drone (A and E) under the
// bansuri and the ney and a light kick under the tin whistle's reel. Not part of the album.
// Probe it:  ALBUM=1 TRACK=sandbox/album/demos/flute-demo.ts AUTOTRIM=1 SPEC=1 npx vitest run tests/probes/album-render.test.ts
//
//   0:00  shakuhachi     an accented D5 (the burst), a scoop into every tongued note, E5~ slurred down from F5, a long D5 whose vibrato
//                        arrives late
//   0:06  bansuri        a raga-like line over the drone: slides up (B4~ C5~) and down (D5~, B4~), a long A4
//   0:13  pan-flute      short, airy notes (staccato), hollow
//   0:19  ney            A phrygian dominant over the drone, slurred step by step (Bb4~, D5~, then down D5~ C#5~ Bb4~)
//   0:25  tin-whistle    a reel in eighths with a light kick; two cuts (G6 into F#6~: a 32nd slurred into the note)
//   0:31  concert-flute  a melody, clear, an even vibrato, one slur (D5~)
//   0:38  ocarina        a child's tune, round, nearly a sine
import { defineTrack } from '../../../src/audio/album/song';

export default defineTrack({ id: 'demo-flute', title: 'Flute Demo', genre: 'Test', bpm: 96, bars: 18, tail: 4 }, (s) => {
  s.key('A', 'minor');
  s.setReverb({ time: 2.6, return: -8 });
  s.setDelay({ time: '1/8', feedback: 0.25, return: -12 });
  s.setMaster({ trim: 6.6 }); // found with the probe's AUTOTRIM=1: integrated -14 LUFS
  // positions in beats (the channels play at bars: beat / 4)
  const at = (beat: number): number => beat / 4;
  const f = (preset: string, mix: Record<string, number> = {}) => s.flute(preset, { name: preset, gain: 0, reverb: 0.25, ...mix });

  f('shakuhachi', { reverb: 0.4 }).play(s.notes('D5! - - - - - - - F5 - - - E5~ - - - | D5 - - - - - - - - - - - . . . .'), at(0), 2);
  f('bansuri', { reverb: 0.3, delay: 0.12 }).play(s.notes('A4 - - - B4~ - C5~ - - - - - E5 - D5~ - | C5 - B4~ - A4 - - - - - - - . . . .'), at(10), 2);
  f('pan-flute', { reverb: 0.3 }).play(s.notes("G5' . A5' . B5 - D6 - E6 - D6 - B5' . A5' . | G5 - - - E5' . G5' . A5 - - - . . . ."), at(20), 2);
  f('ney', { reverb: 0.4 }).play(s.notes('A4 - - - Bb4~ - - - C#5 - - - D5~ - - - | E5 - - - D5~ - C#5~ - Bb4~ - - - A4 - . .'), at(30), 2);
  f('tin-whistle', { reverb: 0.15 }).play(
    s.notes(
      'D6 - F#6 - A6 - F#6 - D6 - F#6 - A6 - B6 - A6 - F#6 - E6 - D6 - E6 - F#6 - E6 - D6 - | ' +
        'A5 - D6 - G6 F#6~ - - E6 - D6 - B5 - A5 - D6 - - - G6 F#6~ - - D6 - - - . . . .',
      { res: 8 },
    ),
    at(40),
    2,
  );
  f('concert-flute').play(s.notes('E5 - - - A5 - - - G5 - F5 - E5 - D5 - | C5 - D5~ - E5 - - - - - - - . . . .'), at(50), 2);
  f('ocarina').play(s.notes('C6 - D6 - E6 - C6 - G6 - - - E6 - - - | F6 - E6 - D6 - B5 - C6 - - - - - . .'), at(60), 2);

  // a quiet drone under the bansuri and the ney, a light kick under the reel
  const drone = s.synth('warm-pad', { gain: -18, reverb: 0.3 });
  drone.play(s.notes('[A2,E3] - - - - - - - - - - - - - - - | - - - - - - - - - - - - . . . .'), at(10), 2);
  drone.play(s.notes('[A2,E3] - - - - - - - - - - - - - - - | - - - - - - - - - - - - . . . .'), at(30), 2);
  const kick = s.kick('punchy-kick', { gain: -14 });
  kick.play(s.hits('x...x...x...x...|x...x...x...x...'), at(40), 2);
});
