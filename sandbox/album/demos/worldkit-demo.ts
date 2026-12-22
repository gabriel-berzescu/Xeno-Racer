/**
 * Demo of the world percussion (s.worldKit), for ears: every kit in the order of the preset table, alone, each a phrase that suits it and
 * two beats of silence. 100 BPM (a bar is 2.4 s), A minor (the tabla's small drum and the bowl sound A3, the kettledrums A2 and E3, the
 * pipe A4). The long rings are stopped for the silence with a muted stroke (`m`: a hand on the gong), which is part of what is shown.
 *
 *   0:00.0  taiko       three players: the odaiko on the big beats, chu and shime between, the rim (r) and the clack; a roll to finish
 *   0:06.0  tabla       a kaharwa cycle twice: ge bent up by the heel (the second time once without it, r), na, tin, tun, te, the dead ka
 *   0:12.0  darbuka     a bar of maqsum, a bar of baladi, finger rolls into the doum and a slap
 *   0:18.0  orchestral  timpani on the tonic and fifth, a timpani and snare roll into a hit of everything: the tam-tam swells, then is choked
 *   0:26.4  crowd       "stomp stomp clap" twice, the second time with snaps
 *   0:32.4  temple      the singing bowl and the wooden fish, the small gong, the great bell, the finger cymbals; then hands on the bells
 *   0:40.8  metal       anvil and pipe over a sledgehammer, the thunder sheet, clanks, a dropped chain
 *   0:45.6  end (then the tail)
 *
 *   ALBUM=1 TRACK=sandbox/album/demos/worldkit-demo.ts AUTOTRIM=1 SPEC=1 npx vitest run tests/probes/album-render.test.ts
 */
import { defineTrack } from '../../../src/audio/album/song';

interface Phrase {
  preset: string;
  opts?: Record<string, unknown>;
  bars: number;
  lanes: Record<string, string>;
}

const PHRASES: Phrase[] = [
  {
    preset: 'taiko',
    opts: { players: 3 },
    bars: 2,
    lanes: {
      odaiko: 'X.......X.....x.|X...X...X.X.X...',
      chu: '..x.x.x...x.x.r.|..x.x.x.x.x.x.x.',
      shime: 'x.xxx.xxx.xxx.xx|xxxxxxxxxxxx....',
      ka: '...x...x...x....|...x...x........',
      clack: '............x..x|..............XX',
    },
  },
  {
    preset: 'tabla',
    bars: 2,
    lanes: {
      ge: 'x.x.........x...|x.r.....x...x...',
      ka: '..........x.....|..........x.....',
      na: 'x...x...x.....x.|x...x...x.....x.',
      tin: '......x.....x...|......x.........',
      tun: '................|............x...',
      te: '.x.x...x.x.x...x|.x.x...x.x.x.x.x',
    },
  },
  {
    preset: 'darbuka',
    bars: 2,
    lanes: {
      doum: 'x.......x.......|x.x.....x.......',
      tek: '..x...x.....x...|......x.....x...',
      ka: '.x.x.x.x.x.x.x.x|.x.x.x.x.x.x....',
      slap: '................|..........x.....',
      roll: '..............x.|..............x.',
    },
  },
  {
    preset: 'orchestral',
    bars: 3,
    lanes: {
      timpLo: 'X.......x.......|1234567899999999|X...............',
      timpHi: '....x.......x...|................|................',
      granCassa: 'x...............|................|X...............',
      snare: '................|2233445566778899|X...............',
      piatti: '................|................|X.......m.......',
      tamtam: '................|................|X............m..',
    },
  },
  {
    preset: 'crowd',
    bars: 2,
    lanes: {
      stomp: 'x.x.....x.x.....|x.x.....x.x.....',
      clap: '....x.......x...|....x.......x.X.',
      snap: '................|..x...x...x.....',
    },
  },
  {
    preset: 'temple',
    bars: 3,
    lanes: {
      bowl: 'x...............|................|........m.......',
      mokugyo: 'x...x...x...x...|x.x.x.x.x.x.x.x.|x...x...........',
      gong: '........x.......|........x.......|................',
      bell: '................|x...............|........m.......',
      chime: '............x...|............x...|x.......m.......',
    },
  },
  {
    preset: 'metal',
    bars: 2,
    lanes: {
      hammer: 'x.......x.......|x.......X.......',
      anvil: 'x.....x.....x...|x.....x.....x.x.',
      pipe: '....x.......x...|....x.......x...',
      sheet: 'x...............|................',
      clank: '..x...x...x...x.|..x...x...x.....',
      chain: '................|..........x.....',
    },
  },
];

// every phrase, then two beats (half a bar) of silence
const BARS = PHRASES.reduce((a, p) => a + p.bars + 0.5, 0);

export default defineTrack({ id: 'demo-worldkit', title: 'World percussion demo', genre: 'Test', bpm: 100, bars: Math.ceil(BARS), tail: 4 }, (s) => {
  s.key('A', 'minor');
  s.setMaster({ trim: 4.7 }); // found with the probe's AUTOTRIM=1: integrated about -14 LUFS
  let bar = 0;
  for (const p of PHRASES) {
    const ch = s.worldKit({ preset: p.preset, ...p.opts }, { name: p.preset, gain: 0, reverb: 0.2 });
    ch.play(s.drums(p.lanes), bar, p.bars);
    bar += p.bars + 0.5;
  }
});
