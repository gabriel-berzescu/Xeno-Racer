/**
 * Trading Paint: industrial cyberpunk, scrap metal and shouts. Eb minor with the flat second (Fb), 136 BPM, 104 bars, 3:07.
 * Two cars side by side through a corner, doors touching, neither lifting; afterwards each carries a stripe of the other's paint.
 *
 * The two cars are two racks of tuned scrap. The red car is a set of steel pipes on the left (Eb4 to Db5), the blue car a set of anvils
 * on the right, an octave higher (Eb5 to Db6). A pipe or an anvil rings on one note, so each note of the song is one metal kit (six kits,
 * Eb Fb Gb Ab Bb Db: `pipeNote` tunes the pipe, `anvil.tune` the anvil), and each kit holds the red car's pipe and the blue car's anvil
 * on that note. A seventh kit is the scrap around them: the sledgehammer, the thunder sheet, the chain, the clank.
 *
 * The hook is a rhythm of blows, four bars, traded half bar by half bar. Red strikes first, a syncopation, "DANG . . da . DANG" (X..x.x..:
 * Eb Eb Gb); blue answers in straight eighths, "BANG BANG BANG" (Bb Ab Gb, falling to the same Gb). In the second bar red leans on the flat
 * second (Eb Eb Fb) and then the cars touch: both strike Eb together on the and of three and on four, the hammer strikes with them, and
 * the gang shouts "HEY! HEY!" (the Fb falls a semitone into the contact). Bars 3 and 4 again, blue a step higher (Db Bb Ab), red climbing
 * to Bb (Eb Gb Bb), and a contact of three: "HEY! HEY! HEY!". The shouts mark only the contacts: they are the hits, not an answer to a band.
 *
 * Trading. Every time the cars touch hard (a drop, the long scrape) a piece of one riff is left in the other. Stage 0 (intro, body): each
 * car its own figures. Stage 1 (side, build): the last note of every figure is struck by the other car, a stripe of its paint. Stage 2
 * (drop): bars 1 and 3 of the hook wholly by the other car. The long scrape passes the rest over, and from drop 2 on every figure is played
 * by the other car: the anvils on the right play red's syncopation an octave up and the pipes on the left play blue's eighths an octave
 * down, so the hook is the same tune with its colours and its sides exchanged. In the lap both cars play everything, in octaves; the
 * outro is the hook traded, as drop 2 left it. Where the band is dense (side, drops, lap) each car is doubled by a synth of its own
 * colour on its own side (red: `dark-pluck` left, blue: `arp-bright` right), which follows the paint as the metal does.
 *
 * The body is industrial that a crowd can stamp to: a hard kick on every beat (`techno-kick`), a heavy gated snare on two and four, and
 * an EBM bass in sixteenths, the root on every even sixteenth and a walk on the odd ones (over Eb: Eb2 Db2 Bb1 Gb1, and in the hook's
 * second bar a turn on Fb), never the kick in unison with a riff as in Black Ice Circuit.
 *
 * Harmony. The Eb pedal (intro, body, outro); the side and the lap go Cb | Fb | Abm | Ebm (bVI, bII, iv, i: down a flight of stairs
 * through the flat second); the drops Ebm | Fb | Cb | Ebm, so that the hook's Fb bar sits on the Fb chord; the build holds Cb, then Fb,
 * and drops into Ebm (the phrygian cadence); the scrape swings Ebm and Fb. The metal never changes its notes: Eb Gb Bb Ab Db are tones,
 * sixths, sevenths or ninths of every chord here, and the pads are voiced by hand below them (a Cb always under the Bb, an Fb always
 * under the Eb: a major seventh, not a minor ninth).
 *
 * Form (bars): 0 intro (8: the hook alone on the metal over the hammer, then the kick and the bass through a filter), 8 body (16: the
 * band on the pedal, clanks and sixteenth hats from bar 16), 24 side (16: the harmony moves, stage 1; half time for 8 bars, then the
 * backbeat, a clap and an arpeggio), 40 build (8: four bars without the kick, then contacts every half bar, every beat, every eighth,
 * a shout on each), 48 drop (16: stage 2, stabs on the contacts, the crowd joins an octave down from bar 56), 64 scrape (8: the beat
 * stops; the wall: the sheet swells, the chain drags along it from left to right, a whoosh; the cars trade one slow figure a bar while
 * the paint passes over; the hammer brings the throttle back in bars 70-71), 72 drop 2 (16: stage 3), 88 lap (8: both cars, in octaves,
 * on the side's harmony), 96 outro (8: the traded hook, two bars without drums, a last contact of three, one blow on everything at bar
 * 103 and the metal left to ring).
 *
 * The mix. The kick steps up 3 to 4.5 dB at the drops (it is most of the loudness, and the sections before them have less of it); the
 * bass steps up with it. The metal kits sit high (gain -1: each plays only its own note), with a high-pass at 150 Hz so that only the
 * hammer and the sheet reach the low end; pipes and anvils are shortened (`decay` 0.45 and 0.5) so that the figures do not smear, and
 * ring out at full length on the last blow. The shouts are two takes 8 cents apart (gain -2, a presence bell at 2.8 kHz), and a bass
 * take an octave down on the contacts of three.
 *
 * Harmony check. Clean at CLASH=1 and CLASH=2 (the paint synths double the metal there, so the check sees the metal's notes where a pad
 * plays). CLASH=3 adds six false lines, a riser's hit read as a very low note against the bass (bars 6-7, 40-43). Meant and not
 * checked (the metal is percussion): the pipe's Fb over the Eb pedal in the hook's second bar, the flat ninth over the tonic.
 *
 * Probe: ALBUM=1 ONLY=trading-paint SPEC=1 CLASH=1 npx vitest run tests/probes/album-render.test.ts
 */
import { FLAG, defineTrack, fx, type Pattern } from '../song';

const TRIM = 3;

// ── the harmony: one chord per bar ──
type Chord = 'Ebm' | 'Fb' | 'Cb' | 'Abm';
const rep = <T>(xs: T[], n: number): T[] => Array.from({ length: n }, () => xs).flat();
const LOOP_DROP: Chord[] = ['Ebm', 'Fb', 'Cb', 'Ebm'];
const LOOP_SIDE: Chord[] = ['Cb', 'Fb', 'Abm', 'Ebm'];
const HARMONY: Chord[] = [
  ...rep<Chord>(['Ebm'], 8), // 0 intro
  ...rep<Chord>(['Ebm'], 16), // 8 body
  ...rep(LOOP_SIDE, 4), // 24 side
  'Cb', 'Cb', 'Cb', 'Cb', 'Fb', 'Fb', 'Fb', 'Fb', // 40 build
  ...rep(LOOP_DROP, 4), // 48 drop
  'Ebm', 'Ebm', 'Fb', 'Fb', 'Ebm', 'Ebm', 'Fb', 'Fb', // 64 scrape
  ...rep(LOOP_DROP, 4), // 72 drop 2
  ...rep(LOOP_SIDE, 2), // 88 lap
  ...rep<Chord>(['Ebm'], 8), // 96 outro
];

/** Pad and stab voicings, by hand: every chord's notes lie below the metal's notes a semitone away from them (see the header). */
const VOICE: Record<Chord, number[]> = {
  Ebm: [54, 58, 63], // Gb3 Bb3 Eb4
  Fb: [52, 56, 59], // Fb3 Ab3 Cb4
  Cb: [51, 54, 59], // Eb3 Gb3 Cb4
  Abm: [51, 56, 59], // Eb3 Ab3 Cb4
};
/** The bass: the root on every even sixteenth (P), a walk on the odd ones (U). */
const BASS_P: Record<Chord, number> = { Ebm: 27, Fb: 28, Cb: 35, Abm: 32 }; // Eb1 Fb1 Cb2 Ab1
const BASS_U: Record<Chord, string[]> = {
  Ebm: ['Eb2', 'Db2', 'Bb1', 'Gb1', 'Eb2', 'Db2', 'Bb1', 'Gb1'],
  Fb: ['Fb2', 'Cb2', 'Ab1', 'Cb2', 'Fb2', 'Cb2', 'Ab1', 'Cb2'],
  Cb: ['Cb3', 'Gb2', 'Eb2', 'Gb2', 'Cb3', 'Gb2', 'Eb2', 'Db2'],
  Abm: ['Ab2', 'Gb2', 'Eb2', 'Cb2', 'Ab2', 'Gb2', 'Eb2', 'Db2'],
};
/** Over the tonic, the bar of the hook that leans on the flat second: the walk turns on Fb. */
const BASS_U_B2 = ['Eb2', 'Db2', 'Bb1', 'Gb1', 'Eb2', 'Fb2', 'Eb2', 'Fb1'];

// ── the metal: a rack of tuned scrap, one kit per note; the pipes are the red car (left), the anvils the blue car (right) ──
type Pc = 'Eb' | 'Fb' | 'Gb' | 'Ab' | 'Bb' | 'Db';
const PCS: Pc[] = ['Eb', 'Fb', 'Gb', 'Ab', 'Bb', 'Db'];
const PIPE: Record<Pc, number> = { Eb: 63, Fb: 64, Gb: 66, Ab: 68, Bb: 70, Db: 73 }; // Eb4 .. Db5; the anvils an octave higher
const ANVIL_HZ = 1180;
const anvilTune = (midi: number): number => 12 * Math.log2((440 * 2 ** ((midi - 69) / 12)) / ANVIL_HZ);

type Car = 'pipe' | 'anvil';
type Owner = 'red' | 'blue' | 'contact';
interface Fig {
  owner: Owner;
  notes: [number, Pc, number][]; // step (sixteenths from the half bar), note, velocity
  shout?: string[];
}
// the red car's figure: X..x.x.. (a syncopation); the blue car's: X.x.x... (straight eighths); the contact: both cars, the hammer and the shouts
const R1: Fig = { owner: 'red', notes: [[0, 'Eb', 0.95], [3, 'Eb', 0.7], [5, 'Gb', 0.82]] };
const R2: Fig = { owner: 'red', notes: [[0, 'Eb', 0.95], [3, 'Eb', 0.7], [5, 'Fb', 0.88]] };
const R3: Fig = { owner: 'red', notes: [[0, 'Eb', 0.95], [3, 'Gb', 0.75], [5, 'Bb', 0.92]] };
const B1: Fig = { owner: 'blue', notes: [[0, 'Bb', 0.95], [2, 'Ab', 0.72], [4, 'Gb', 0.82]] };
const B2: Fig = { owner: 'blue', notes: [[0, 'Db', 0.95], [2, 'Bb', 0.72], [4, 'Ab', 0.82]] };
const C2: Fig = { owner: 'contact', notes: [[2, 'Eb', 0.95], [4, 'Eb', 1]], shout: ['Eb4', 'Eb4'] };
const C3: Fig = { owner: 'contact', notes: [[2, 'Eb', 0.95], [4, 'Eb', 0.95], [6, 'Eb', 1]], shout: ['Bb3', 'Bb3', 'Eb4'] };
/** The hook: four bars, eight half bars, red and blue trading blows, then touching. */
const HOOK: Fig[] = [R1, B1, R2, C2, R1, B2, R3, C3];
/** The build's version: no Fb over its Cb. */
const C3B: Fig = { ...C3, shout: ['Cb4', 'Cb4', 'Eb4'] }; // over Cb: no Bb under its Cb
const HOOK_BUILD: Fig[] = [R1, B1, R1, C2, R1, B2, R3, C3B];

/**
 * Who plays a note. Stage 0: each car its own figures. Stage 1: the last note of every figure is played by the other car (a stripe of the
 * other's paint). Stage 2: bars 1 and 3 of the hook wholly by the other car, bars 2 and 4 as in stage 1. Stage 3: all of it by the other car.
 * 'both': every note on both cars (each carries both colours). A contact is always both.
 */
type Stage = 0 | 1 | 2 | 3 | 'both';
const carsFor = (fig: Fig, noteIx: number, hookBar: number, stage: Stage): Car[] => {
  if (fig.owner === 'contact' || stage === 'both') return ['pipe', 'anvil'];
  const own: Car = fig.owner === 'red' ? 'pipe' : 'anvil';
  const other: Car = own === 'pipe' ? 'anvil' : 'pipe';
  const last = noteIx === fig.notes.length - 1;
  if (stage === 0) return [own];
  if (stage === 1) return [last ? other : own];
  if (stage === 2) return [hookBar % 2 === 0 ? other : last ? other : own];
  return [other];
};

export default defineTrack({ id: 'trading-paint', title: 'Trading Paint', genre: 'Cyberpunk', bpm: 136, bars: 104, tail: 4, album: 2, side: 'B', track: 4 }, (s) => {
  s.key('Eb', 'minor');
  const S = s.sections({ intro: 8, body: 16, side: 16, build: 8, drop: 16, scrape: 8, drop2: 16, lap: 8, outro: 8 });
  if (HARMONY.length !== s.bars) throw new Error(`trading-paint: ${HARMONY.length} chords for ${s.bars} bars`);
  const N = s.bars;

  // ── the mix ──
  s.setReverb({ time: 1.8, damp: 0.55, return: -10, lowCut: 220, width: 1.2 }); // a warehouse
  s.setDelay({ time: '1/8.', feedback: 0.3, return: -13, tone: 3400 });
  s.setSidechain({ release: 0.12, curve: 1.4 });
  s.setMaster({ trim: TRIM });

  s.bus('music', {});
  const low = s.bus('low', {});

  const rack = {} as Record<Pc, ReturnType<typeof s.worldKit>>;
  for (const pc of PCS) {
    rack[pc] = s.worldKit(
      { preset: 'metal', pipeNote: PIPE[pc], 'anvil.tune': anvilTune(PIPE[pc] + 12), 'pipe.pan': -0.6, 'anvil.pan': 0.6, 'pipe.decay': 0.45, 'anvil.decay': 0.5 },
      { name: `m${pc}`, gain: -1, reverb: 0.18, delay: 0.04, hp: 150 },
    );
  }
  const scrap = s.worldKit({ preset: 'metal', 'hammer.gain': -2, 'clank.pan': 0.25, 'chain.pan': -0.2 }, { name: 'scrap', gain: -8, reverb: 0.2, hp: 45 });

  const kick = s.kick('techno-kick', { gain: -3 });
  const snare = s.snare('heavy-snare', { gain: -8, reverb: 0.06, fx: [fx.reverb({ gated: true, mix: 0.45, time: 1.6 })] });
  const clap = s.clap('big-clap', { gain: -13, reverb: 0.12 });
  const hat = s.hat('closed-hat', { gain: -13, pan: 0.15 });
  const crash = s.cymbal('crash', { gain: -13, reverb: 0.1, pan: -0.15 });
  const swell = s.cymbal('reverse-crash', { name: 'swell', gain: -14 });

  const bass = s.darkBass({ preset: 'darksynth-bass', drive: 20 }, { name: 'bass', gain: -8, duck: 0.8, bus: 'low' });
  const sub = s.sub('sub-sine', { gain: -12, duck: 0.9, bus: 'low' });
  const pad = s.synth('supersaw-pad', { name: 'pad', gain: -15, width: 1.4, reverb: 0.25, duck: 0.7, hp: 180, bus: 'music' });
  const stab = s.synth({ preset: 'brass-stab', drive: 9 }, { name: 'stab', gain: -9, reverb: 0.12, duck: 0.2, width: 1.2, bus: 'music' });
  const arp = s.synth('dark-pluck', { name: 'arp', gain: -13, reverb: 0.15, delay: 0.25, duck: 0.4, bus: 'music' });
  // the paint: each car's colour in the band, on its side, doubling its metal where the mix is dense
  const redPaint = s.synth('dark-pluck', { name: 'red', gain: -8, pan: -0.6, reverb: 0.12, delay: 0.08, duck: 0.2, bus: 'music' });
  const bluePaint = s.synth('arp-bright', { name: 'blue', gain: -10, pan: 0.6, reverb: 0.12, delay: 0.08, duck: 0.2, bus: 'music' });

  const shoutL = s.voice('gang-shout', { name: 'shoutL', gain: -2, pan: -0.5, reverb: 0.15, eqMid: 3, eqMidFreq: 2800, eqMidQ: 0.8 });
  const shoutLow = s.voice({ preset: 'gang-shout', voiceType: 'bass', bend: -0.05 }, { name: 'shoutLow', gain: -5, reverb: 0.15, eqMid: 3, eqMidFreq: 2800, eqMidQ: 0.8 }); // the crowd joins, an octave down
  const shoutR = s.voice({ preset: 'gang-shout', bend: 0.08 }, { name: 'shoutR', gain: -2, pan: 0.5, reverb: 0.15, eqMid: 3, eqMidFreq: 2800, eqMidQ: 0.8 });

  const riser = s.riser('riser-dark', { gain: -18 });
  const screech = s.riser('whoosh', { name: 'screech', gain: -18, hp: 1200, reverb: 0.3 }); // the long scrape along the wall
  const boom = s.impact('impact-deep', { name: 'boom', gain: -9, reverb: 0.3 });

  // ── builders: whole-song patterns, filled section by section, placed once at the end ──
  const metal = Object.fromEntries(PCS.map((pc) => [pc, s.pattern(N)])) as Record<Pc, ReturnType<typeof s.pattern>>;
  const scrapP = s.pattern(N);
  const shoutP = s.pattern(N);
  const shoutLowP = s.pattern(N);
  const bassP = s.pattern(N);
  const stabP = s.pattern(N);
  const redP = s.pattern(N);
  const blueP = s.pattern(N);
  const beat = (bar: number, step = 0): number => bar * 4 + step / 4;

  /** The hook over [bar, bar + bars), from the start of its 4-bar cycle. */
  const hook = (bar: number, bars: number, stage: Stage, o: { vel?: number; shouts?: boolean; hammer?: boolean; stabs?: boolean; paint?: number; low?: boolean; figs?: Fig[] } = {}): void => {
    const vel = o.vel ?? 1;
    const figs = o.figs ?? HOOK;
    for (let b = bar; b < bar + bars; b++) {
      const hb = (b - bar) % 4;
      for (let half = 0; half < 2; half++) {
        const fig = figs[hb * 2 + half];
        fig.notes.forEach(([step, pc, v], i) => {
          const at = beat(b, half * 8 + step);
          for (const car of carsFor(fig, i, hb, stage)) {
            metal[pc].hit(at, car, v * vel);
            if (o.paint) (car === 'pipe' ? redP : blueP).note(at, PIPE[pc] + (car === 'anvil' ? 12 : 0), 0.4, v * o.paint);
          }
          if (fig.owner === 'contact') {
            if (o.hammer !== false) scrapP.hit(at, 'hammer', 0.85 * vel);
            if (o.shouts !== false) shoutP.note(at, fig.shout![i], 0.4, i === fig.notes.length - 1 ? 1 : 0.85, i === fig.notes.length - 1 ? FLAG.ACCENT : 0);
            if (o.low && fig === C3) shoutLowP.note(at, s.note(fig.shout![i]) - 12, 0.4, i === fig.notes.length - 1 ? 1 : 0.85, i === fig.notes.length - 1 ? FLAG.ACCENT : 0);
            if (o.stabs) stabP.chord(at, VOICE[HARMONY[b]], 0.3, 0.85);
          }
        });
      }
    }
  };

  /** The bass in sixteenths over [bar, bar + bars): `mode` 16 (root and walk), 8 (roots in eighths), or 'hold'. */
  const bassLine = (bar: number, bars: number, mode: 16 | 8 = 16, b2 = false, vel = 0.8): void => {
    for (let b = bar; b < bar + bars; b++) {
      const ch = HARMONY[b];
      const P = BASS_P[ch];
      const U = b2 && ch === 'Ebm' && (b - bar) % 4 === 1 ? BASS_U_B2 : BASS_U[ch];
      for (let i = 0; i < 16; i++) {
        if (mode === 8 && i % 2 === 1) continue;
        const n = i % 2 === 0 ? P : s.note(U[(i - 1) / 2]);
        const v = i % 4 === 0 ? vel : i % 2 === 0 ? vel * 0.85 : vel * 0.78;
        bassP.note(beat(b, i), n, 0.2, v);
      }
    }
  };

  /** Chords held over runs of the same chord. */
  const padOver = (bar: number, bars: number, vel = 0.7): Pattern => {
    const p = s.pattern(bars);
    let b = bar;
    while (b < bar + bars) {
      let n = 1;
      while (b + n < bar + bars && HARMONY[b + n] === HARMONY[b]) n++;
      p.chord((b - bar) * 4, VOICE[HARMONY[b]], n * 4 - 0.1, vel);
      b += n;
    }
    return p.done();
  };
  /** An arpeggio over the hand voicings: up and down, sixteenths. */
  const arpOver = (bar: number, bars: number, vel = 0.7): Pattern => {
    const p = s.pattern(bars);
    const order = [0, 1, 2, 1];
    for (let b = bar; b < bar + bars; b++) {
      const v = VOICE[HARMONY[b]];
      for (let i = 0; i < 16; i++) p.note((b - bar) * 4 + i / 4, v[order[i % 4]], 0.22, i % 4 === 0 ? vel : vel * 0.75);
    }
    return p.done();
  };

  const FOUR = s.hits('X...x...x...x...');
  const BACK = s.hits('....X.......X...');
  const THREE = s.hits('........X.......');
  const HATS8 = s.hits('x.x.x.x.x.x.x.x.');
  const HATS16 = s.hits('x3x3x3x3x3x3x3x3');

  // ── intro (0-8): the hook alone on the metal, the hammer as the beat; then the kick and the bass behind a filter ──
  const I = S.intro;
  hook(I.bar, I.bars, 0, { vel: 0.9 });
  scrapP.hit(beat(I.bar), 'sheet', 0.6);
  for (let b = I.bar; b < I.bar + 4; b++) for (const st of [0, 4, 8, 12]) scrapP.hit(beat(b, st), 'hammer', st === 0 ? 0.8 : 0.6);
  kick.play(FOUR, I.bar + 4, 4);
  bassLine(I.bar + 4, 4, 16, true, 0.75);
  low.auto('mix.lp', [[I.bar + 4, 300], [I.end - 0.25, 2500, 'exp'], [I.end, 20000, 'step']]);
  hat.play(HATS8, I.bar + 6, 2, { vel: 0.7 });
  riser.hit(I.bar + 6, '', 0.8, 0, 8);
  swell.note(I.end - 1, 'A3', 4, 0.9);

  // ── body (8-24): the band on the Eb pedal; each car its own figures ──
  const B = S.body;
  crash.hit(B.bar, '', 1);
  scrapP.hit(beat(B.bar), 'sheet', 0.8);
  hook(B.bar, B.bars, 0);
  kick.play(FOUR, B.bar, 8, { vel: 0.75 });
  kick.play(FOUR, B.bar + 8, 8, { vel: 0.85 });
  snare.play(BACK, B, undefined, { vel: 0.8 });
  hat.play(HATS8, B.bar, 8);
  bass.auto('mix.gain', [[B.bar, -12.5], [B.bar + 8, -11, 'step'], [S.drop.bar, -7.5, 'step']]);
  bass.auto('cutoff', [[B.bar, 450], [B.bar + 8, 700, 'exp']]);
  hat.play(HATS16, B.bar + 8, 8, { vel: 0.7 });
  bassLine(B.bar, B.bars, 16, true);
  scrapP.hit(beat(B.bar + 7, 14), 'chain', 0.7);
  for (let b = B.bar + 8; b < B.end; b++) for (const st of [2, 6]) scrapP.hit(beat(b, st), 'clank', 0.45);
  crash.hit(B.bar + 8, '', 0.8);

  // ── side (24-40): the harmony moves (Cb Fb Abm Ebm); a stripe of paint on each car; half time, then the arp ──
  const D0 = S.side;
  crash.hit(D0.bar, '', 0.9);
  hook(D0.bar, D0.bars, 1, { paint: 0.55 });
  kick.play(s.hits('X.......x.......'), D0.bar, 8);
  kick.play(FOUR, D0.bar + 8, 8, { vel: 0.85 });
  snare.play(THREE, D0.bar, 8);
  snare.play(BACK, D0.bar + 8, 8);
  clap.play(BACK, D0.bar + 8, 8);
  hat.play(HATS8, D0.bar, 8);
  hat.play(HATS16, D0.bar + 8, 8, { vel: 0.85 });
  bassLine(D0.bar, D0.bars);
  pad.play(padOver(D0.bar, D0.bars), D0);
  arp.play(arpOver(D0.bar + 8, 8), D0.bar + 8, 8);
  scrapP.hit(beat(D0.end - 1, 14), 'chain', 0.7);

  // ── build (40-48): Cb, then Fb (the flat second) into the drop; the cars touch more and more often ──
  const U = S.build;
  hook(U.bar, 4, 1, { figs: HOOK_BUILD, vel: 0.85 });
  kick.play(s.hits('X...............'), U.bar, 4);
  kick.play(FOUR, U.bar + 4, 2, { vel: 0.8 });
  kick.play(FOUR, U.bar + 6, 1, { vel: 0.8 });
  kick.play(s.hits('x.x.x.x.........'), U.bar + 7, 1, { vel: 0.75 });
  snare.play(THREE, U.bar, 4, { vel: 0.8 });
  snare.play(s.hits('1.2.3.4.5.6.7.8.|1234567899999999'), U.bar + 6, 1.75, { vel: 0.65 });
  hat.play(HATS8, U.bar, 4, { vel: 0.8 });
  hat.play(HATS16, U.bar + 4, 2);
  bassLine(U.bar, 4, 16, false, 0.75);
  bassLine(U.bar + 4, 4, 8, false, 0.8);
  pad.play(padOver(U.bar, U.bars), U.bar, U.bars - 0.25);
  pad.ramp('mix.hp', U.bar + 4, U.end, 180, 900, 'exp');
  // contacts: every half bar, then every beat, then eighths; a shout on each, the hammer with it
  const contact = (bar: number, step: number, shout: string, vel = 1): void => {
    const at = beat(bar, step);
    metal.Eb.hit(at, 'pipe', vel);
    metal.Eb.hit(at, 'anvil', vel);
    scrapP.hit(at, 'hammer', 0.8 * vel);
    shoutP.note(at, shout, 0.4, vel);
  };
  for (let b = U.bar + 4; b < U.bar + 6; b++) for (const [st, sh] of [[2, 'Cb4'], [4, 'Eb4'], [10, 'Cb4'], [12, 'Eb4']] as const) contact(b, st, sh, 0.7);
  for (const st of [0, 4, 8, 12]) contact(U.bar + 6, st, st === 12 ? 'Eb4' : 'Cb4', 0.6);
  for (const st of [0, 2, 4, 6]) contact(U.bar + 7, st, st === 6 ? 'Eb4' : 'Cb4', 0.75);
  riser.hit(U.bar, '', 1, 0, 31);
  swell.note(U.end - 1, 'A3', 4, 1);

  // ── drop (48-64): Ebm Fb Cb Ebm; a whole bar of each car's paint on the other; stabs on the contacts ──
  const D = S.drop;
  boom.hit(D.bar, '', 1);
  crash.hit(D.bar, '', 1);
  scrapP.hit(beat(D.bar), 'sheet', 1);
  hook(D.bar, 8, 2, { stabs: true, paint: 0.8 });
  hook(D.bar + 8, 8, 2, { stabs: true, paint: 0.8, low: true });
  arp.play(arpOver(D.bar + 8, 8, 0.6), D.bar + 8, 8);
  kick.play(FOUR, D);
  snare.play(BACK, D);
  clap.play(BACK, D);
  hat.play(HATS16, D);
  bassLine(D.bar, D.bars);
  sub.play(s.notes('Eb1:16 | Fb1:16 | Cb1:16 | Eb1:16'), D);
  pad.set('mix.hp', 180, D.bar);
  pad.play(padOver(D.bar, D.bars), D);
  for (let b = D.bar; b < D.end; b++) for (const st of [2, 6, 14]) scrapP.hit(beat(b, st), 'clank', 0.4);
  crash.hit(D.bar + 8, '', 0.9);
  scrapP.hit(beat(D.bar + 8), 'sheet', 0.8);

  // ── scrape (64-72): the beat stops; the wall: the sheet swells, the chain drags along it; the cars still trade, slowly; then back on the throttle ──
  const K = S.scrape;
  scrapP.hit(beat(K.bar), 'sheet', 1);
  boom.hit(K.bar, '', 0.8);
  const sheetSwell = ['X...............', '................', '5...............', '........5.......', '6.......6.......', '7...7...7...7...', '7.7.7.7.8.8.8.8.', '8888999999999999'];
  sheetSwell.forEach((row, i) => [...row].forEach((c, st) => c !== '.' && scrapP.hit(beat(K.bar + i, st), 'sheet', c === 'X' ? 1 : Number(c) / 9)));
  for (let b = K.bar; b < K.bar + 6; b++) for (let st = 0; st < 16; st++) scrapP.hit(beat(b, st), 'chain', (0.18 + 0.1 * ((st * 7 + b * 3) % 5) / 4) * (0.7 + 0.05 * (b - K.bar)));
  scrap.auto('chain.pan', [[K.bar, -0.8], [K.bar + 3, 0.8], [K.bar + 6, -0.6]]);
  // the cars: one figure a bar, quiet, the paint passing over as they scrape (stage 2, then 3)
  const slow: [Fig, Stage][] = [[R1, 2], [B1, 2], [R2, 2], [B2, 2], [R1, 3], [B1, 3]];
  slow.forEach(([fig, st], i) => fig.notes.forEach(([step, pc, v], j) => {
    for (const car of carsFor(fig, j, 0, st)) metal[pc].hit(beat(K.bar + i, step * 2), car, v * 0.75);
  }));
  pad.play(padOver(K.bar, 6, 0.8), K.bar, 6);
  pad.auto('mix.gain', [[K.bar, -11], [K.bar + 6, -15, 'step']]);
  pad.auto('mix.hp', [[K.bar, 400], [K.bar + 6, 180, 'exp']]);
  bassP.note(beat(K.bar), 27, 7.8, 0.9);
  bassP.note(beat(K.bar + 2), 28, 7.8, 0.9);
  bassP.note(beat(K.bar + 4), 27, 7.8, 0.9);
  screech.hit(K.bar + 1, '', 0.8, 0, 18);
  for (let b = K.bar + 1; b < K.bar + 6; b++) scrapP.hit(beat(b), 'hammer', 0.6);
  // back on the throttle (70-72): the hammer, faster and faster; the kick comes back; two shouts
  scrapP.hit(beat(K.bar + 6), 'hammer', 0.7);
  for (const st of [8, 12]) scrapP.hit(beat(K.bar + 6, st), 'hammer', 0.75);
  for (const st of [0, 4, 8, 10, 12, 13, 14, 15]) scrapP.hit(beat(K.bar + 7, st), 'hammer', 0.45 + st * 0.02);
  kick.play(s.hits('x...x...x...x...|x...x...x.x.x.x.'), K.bar + 6, 2);
  bassLine(K.bar + 6, 2, 8, false, 0.7);
  snare.play(s.hits('................|1234567899999999'), K.bar + 6, 2, { vel: 0.45 });
  riser.hit(K.bar + 6, '', 1, 0, 8);
  contact(K.end - 1, 12, 'Cb4', 0.75);
  contact(K.end - 1, 14, 'Eb4', 0.85);

  // ── drop 2 (72-88): all the paint traded: the red car plays the blue riff and the blue car the red ──
  const D2 = S.drop2;
  boom.hit(D2.bar, '', 1);
  crash.hit(D2.bar, '', 1);
  scrapP.hit(beat(D2.bar), 'sheet', 1);
  hook(D2.bar, D2.bars, 3, { stabs: true, paint: 0.8, low: true });
  kick.play(FOUR, D2);
  snare.play(BACK, D2);
  clap.play(BACK, D2);
  hat.play(HATS16, D2);
  bassLine(D2.bar, D2.bars);
  sub.play(s.notes('Eb1:16 | Fb1:16 | Cb1:16 | Eb1:16'), D2);
  pad.play(padOver(D2.bar, D2.bars), D2);
  arp.play(arpOver(D2.bar + 8, 8, 0.6), D2.bar + 8, 8);
  for (let b = D2.bar; b < D2.end; b++) for (const st of [2, 6, 14]) scrapP.hit(beat(b, st), 'clank', 0.4);
  crash.hit(D2.bar + 8, '', 0.9);
  scrapP.hit(beat(D2.bar + 8), 'sheet', 0.8);

  // ── lap (88-96): Cb Fb Abm Ebm again; each car now carries both colours: the hook on both, in octaves ──
  const L = S.lap;
  crash.hit(L.bar, '', 1);
  scrapP.hit(beat(L.bar), 'sheet', 0.9);
  hook(L.bar, L.bars, 'both', { stabs: true, paint: 0.7, low: true });
  kick.play(FOUR, L);
  snare.play(BACK, L);
  clap.play(BACK, L);
  hat.play(HATS16, L);
  bassLine(L.bar, L.bars);
  pad.play(padOver(L.bar, L.bars), L);
  for (let b = L.bar; b < L.end; b++) for (const st of [2, 6, 14]) scrapP.hit(beat(b, st), 'clank', 0.4);

  // ── outro (96-104): the hook traded, as drop 2 left it, then without the drums, a last contact and one blow on everything ──
  const O = S.outro;
  crash.hit(O.bar, '', 0.9);
  hook(O.bar, 6, 3);
  kick.play(FOUR, O.bar, 4);
  snare.play(BACK, O.bar, 4);
  hat.play(HATS8, O.bar, 4);
  bassLine(O.bar, 6, 16, true);
  const last = O.end - 2; // bar 102: a contact of three, then bar 103 beat 1
  hook(last, 1, 3, { figs: [R3, C3] });
  const end = O.end - 1;
  metal.Eb.hit(beat(end), 'pipe', 1);
  metal.Eb.hit(beat(end), 'anvil', 1);
  scrapP.hit(beat(end), 'hammer', 1);
  scrapP.hit(beat(end), 'sheet', 1);
  shoutP.note(beat(end), 'Eb4', 0.6, 1, FLAG.ACCENT);
  stabP.chord(beat(end), VOICE.Ebm, 1, 1);
  bassP.note(beat(end), 27, 3, 1);
  kick.hit(end, '', 1);
  crash.hit(end, '', 1);
  boom.hit(end, '', 1);
  for (const pc of PCS) {
    rack[pc].set('pipe.decay', 1, end);
    rack[pc].set('anvil.decay', 1, end);
  }

  // the kick steps up to its full level at the drops: the sections before them have less of it
  kick.auto('mix.gain', [[0, -7.5], [B.bar + 8, -6.5, 'step'], [D0.bar, -6, 'step'], [U.bar, -6.5, 'step'], [D.bar, -3, 'step'], [O.bar, -4.5, 'step']]);

  // ── place the builders ──
  for (const pc of PCS) rack[pc].play(metal[pc].done(), 0, N);
  scrap.play(scrapP.done(), 0, N);
  const shouts = shoutP.done();
  shoutL.play(shouts, 0, N);
  shoutR.play(shouts, 0, N);
  shoutLow.play(shoutLowP.done(), 0, N);
  bass.play(bassP.done(), 0, N);
  stab.play(stabP.done(), 0, N);
  redPaint.play(redP.done(), 0, N);
  bluePaint.play(blueP.done(), 0, N);
});
