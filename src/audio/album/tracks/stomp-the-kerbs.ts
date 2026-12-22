// Stomp the Kerbs: garage punk for Xeno-Racer Vol. 2, side B. A stomper at 160 BPM, G mixolydian with its blue notes (the flat third
// Bb against the major chord, the flat seventh F).
//
// The picture: the kerbs at the corner, red and white, red and white, that rattle the whole car when it rides them, and the crowd on the
// bank above the corner, stamping on the boards of the grandstand in time. The crowd is the band's bass drum: the feet on the boards
// (the crowd kit's `stomp`) take beats 1 and 3, a floor tom on the same beats, the kit's kick only the pushes between them (the and of 2,
// the and of 4), the hands (`clap`) beats 2 and 4 with the snare. Round that beat: a fuzzed bass guitar, two crunchy guitars hard left and
// right, a garage organ (the synth's drawbar organ, driven, through a fast chorus) and the gang on the bank, who shout back.
//
// The riff (the hook, two bars, call and response): the band plays a bar of three notes that anybody could play, G - Bb - C, as power
// chords and on the bass, on beat 1, the and of 2 and beat 3, which are the beats of the feet and the kick; beat 4 is left to the snare
// and the hands. The next bar the band is silent and the crowd shouts the same rhythm back, "HEY! - HEY HO!" (G3 Bb3 C4), and stamps it.
// Its second form (B) turns back down at the end (G Bb C Bb G), and its shout is four: "HEY HEY HEY HO!".
// The verses are a twelve-bar blues made of the riff (G G G G | C C G G | D C G G), the riff and the shout moved to C and D.
// The kerb (red, white, red, white): F and G, a tone apart (bVII and I), alternate as power chords, organ triads and bass, while the feet
// take the red and the hands the white; first in quarters, then eighths, then two bars of rattling sixteenths, the kit's snare in
// sixteenths with them, and off the kerb on beat 4 with one shout, into the chorus on G.
// The chorus tune (organ, 8 bars) uses the riff's own rhythm (a dotted quarter, an eighth, a quarter) and leaves beat 4 to the crowd's
// "HEY!":  D5 . Bb4 C5 | C5 . A4 F4 | G4 . Bb4 C5 D5 | D5 | D5 . Bb4 C5 | C5 . A4 F4 G4 | Bb4 . C5 D5 F5 | G5, over G | F | C | G | G |
// F | C D | G. The blue Bb4 sits over G, the F5 of bar 7 over D; the peak, G5, is saved for the last bar.
// The bank: the band stops, and for eight bars there are only feet, hands and the crowd shouting the riff's rhythm, four times round,
// louder each time (more velocity, the voices' faders up, a second block of the grandstand joining on the last round). Then the band
// comes back in on top of them, the organ in fifths an octave over the riff.
//
// The organ grows through the song: it doubles the riff in the intro and the riff sections (in fifths from the middle of the riff section), answers the crowd with a blues lick (Bb B D G,
// the two thirds) after the shouts in verse 1, plays the riff in fifths in verse 2 and answers with a little kerb (F G F G) on beat 4,
// and plays the riff in fifths an octave higher after the bank. The ending: off the kerb onto a G chord, the organ's G7#9 (G B F Bb: the
// flat third over the major one, the blue note to the end), one last "HEY!", and the grandstand applauding while it rings.
//
// Form (110 bars, 2:45 and the ring-out):
//   intro 8     the feet, then the hands; the left guitar alone plays the riff, the crowd answers; the band joins, then the organ
//   riff 8      the riff with everybody, four times; the second half on the ride, the organ in fifths
//   verse1 12   the twelve-bar riff blues; the organ answers the shouts
//   kerb1 4     red, white: quarters, eighths, two bars of sixteenths, off
//   chorus1 8   the tune
//   riff2 4     the fuzz bass and the organ alone with the riff (the guitars rest)
//   verse2 12   the blues again: the organ in fifths, the ride, the organ's little kerbs
//   kerb2 4
//   chorus2 16  the tune twice; the second time a second block of the grandstand, the hands in eighths, the organ in octaves
//   bank 16     feet, hands and voices alone, four rounds, louder each time; then the band on top, the organ in high fifths
//   kerb3 4
//   chorus3 8   the tune with everybody
//   outro 6     the riff once more, a last kerb, the G7#9, a last "HEY!" and the applause
//
// CLASH=1, CLASH=2 and CLASH=3 are clean (the organ's G7#9 at the end puts B3 under Bb4: a major seventh apart, which the check does not flag).
//
// The new instruments in the mix: the crowd (12 people) is the loudest channel in the rms column, because its stamps are the low end
// (the kit's kick plays only the pushes); a second block of 12 joins for the second half of the song, panned the other way. The gang's
// two takes 8 cents apart at -1.5, brought up a step each round of the bank. The organ moves on its fader: 5, 8 with the tune, 0 under
// the kerb's sixteenths.
//
// Probe: ALBUM=1 ONLY=stomp-the-kerbs AUTOTRIM=1 SPEC=1 CLASH=1 npx vitest run tests/probes/album-render.test.ts
import { defineTrack, fx, midiToName } from '../song';
import type { Pattern } from '../song';

// ── notes ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const G = 43; // the guitars' roots: G2, C3, D3, F2
const C = 48;
const D = 50;
const F = 41;
const nm = (m: number): string => midiToName(m, true);
/** A power chord on root r: root, fifth, octave. */
const pc = (r: number): string => `[${nm(r)},${nm(r + 7)},${nm(r + 12)}]`;
/** The organ's triad of the kerb: F major (F4 A4 C5) or G major (G4 B4 D5). */
const triad = (r: number): string => (r === F ? '[F4,A4,C5]' : '[G4,B4,D5]');

type Ev = [step: number, token: string, len: number];
/** One 4/4 bar on the sixteenth grid from (step, token, length) events; the rest of the bar is rests. */
function bar16(evs: Ev[]): string {
  const out: string[] = [];
  let i = 0;
  for (const [st, tok, len] of [...evs].sort((a, b) => a[0] - b[0])) {
    while (i < st) {
      out.push('.');
      i++;
    }
    out.push(`${tok}:${len}`);
    i += len;
  }
  while (i < 16) {
    out.push('.');
    i++;
  }
  return out.join(' ');
}

// ── the riff and the shout ────────────────────────────────────────────────────────────────────────────────────────────────────
type Form = 'A' | 'B';
/** The riff: [step, semitones over the root, length in steps, accent]. G Bb C, and in B a turn back down, Bb G. */
const RIFF: Record<Form, [number, number, number, boolean][]> = {
  A: [[0, 0, 4, true], [6, 3, 2, false], [8, 5, 4, true]],
  B: [[0, 0, 4, true], [6, 3, 2, false], [8, 5, 3, true], [11, 3, 1, false], [12, 0, 2, false]],
};
/** The crowd's answer: [step, semitones over the guitar root, length, vowel, accent]. "HEY! - HEY HO!" and "HEY HEY HEY HO!". */
const SHOUT: Record<Form, [number, number, number, string, boolean][]> = {
  A: [[0, 12, 3, 'eh', true], [6, 15, 2, 'eh', false], [8, 17, 4, 'oh', true]],
  B: [[0, 12, 2, 'eh', true], [4, 12, 2, 'eh', false], [8, 15, 2, 'eh', false], [12, 17, 3, 'oh', true]],
};
const acc = (a: boolean): string => (a ? '!' : '');
const riffBar = (r: number, f: Form, voice: (m: number) => string): string => bar16(RIFF[f].map(([st, iv, len, a]) => [st, `${voice(r + iv)}${acc(a)}`, len]));
const shoutBar = (r: number, f: Form): string => bar16(SHOUT[f].map(([st, iv, len, v, a]) => [st, `${nm(r + iv)}{${v}}${acc(a)}`, len]));

// ── the chorus ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
const TUNE = [
  'D5!:6 Bb4:2 C5:4 . . . .',
  'C5!:6 A4:2 F4:4 . . . .',
  'G4!:6 Bb4:2 C5:4 D5:4',
  'D5!:12 . . . .',
  'D5!:6 Bb4:2 C5:4 . . . .',
  'C5!:6 A4:2 F4:4 G4:4',
  'Bb4!:6 C5:2 D5:4 F5:4',
  'G5!:12 . . . .',
];
/** The chords of the chorus, one a bar; bar 7 is C for two beats and D for two. */
const CHORUS_ROOTS: number[][] = [[G], [F], [C], [G], [G], [F], [C, D], [G]];
/** The crowd's shouts in the chorus: on beat 4 of the bars where the tune rests. */
const CHORUS_SHOUT = ['. . . . . . . . . . . . D4{eh}!:2 . .', '. . . . . . . . . . . . C4{eh}!:2 . .', '', '. . . . . . . . . . . . D4{eh}!:2 D4{eh}!:2', '. . . . . . . . . . . . D4{eh}!:2 . .', '', '', '. . . . . . . . . . . . G3{oh}!:4'];

// ── the bars ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
type Bar =
  | { k: 'feet' | 'hands' | 'kQ' | 'k8' | 'k16' | 'kEnd' | 'end0' | 'end1' }
  | { k: 'call' | 'resp'; r: number; f: Form }
  | { k: 'chorus'; i: number; hot: boolean }
  | { k: 'bankA' | 'bankB'; round: number };
const call = (r: number, f: Form = 'A'): Bar => ({ k: 'call', r, f });
const resp = (r: number, f: Form = 'A'): Bar => ({ k: 'resp', r, f });
const BLUES: Bar[] = [call(G), resp(G), call(G, 'B'), resp(G, 'B'), call(C), resp(C), call(G), resp(G), call(D), call(C), call(G), resp(G, 'B')];
const KERB: Bar[] = [{ k: 'kQ' }, { k: 'k8' }, { k: 'k16' }, { k: 'kEnd' }];
const chorus = (hot: boolean): Bar[] => TUNE.map((_, i) => ({ k: 'chorus', i, hot }));
const RIFF4: Bar[] = [call(G), resp(G), call(G, 'B'), resp(G, 'B')];

export default defineTrack({ id: 'stomp-the-kerbs', title: 'Stomp the Kerbs', genre: 'Punk', bpm: 160, bars: 110, tail: 3.5, album: 2, side: 'B', track: 6 }, (s) => {
  s.key('G', 'mixolydian');
  const S = s.sections({ intro: 8, riff: 8, verse1: 12, kerb1: 4, chorus1: 8, riff2: 4, verse2: 12, kerb2: 4, chorus2: 16, bank: 16, kerb3: 4, chorus3: 8, outro: 6 });
  const plan: Bar[] = [
    { k: 'feet' }, { k: 'hands' }, call(G), resp(G), call(G), resp(G), call(G, 'B'), resp(G, 'B'), // intro
    call(G), resp(G), call(G, 'B'), resp(G, 'B'), call(G), resp(G), call(G, 'B'), resp(G, 'B'), // riff
    ...BLUES, ...KERB, ...chorus(false), ...RIFF4, ...BLUES, ...KERB, ...chorus(false), ...chorus(true),
    ...[0, 1, 2, 3].flatMap((round): Bar[] => [{ k: 'bankA', round }, { k: 'bankB', round }]),
    call(G), resp(G), call(G), resp(G), call(C), resp(C), call(G, 'B'), resp(G, 'B'), // the band back on top of the bank
    ...KERB, ...chorus(true),
    call(G), resp(G, 'B'), { k: 'k16' }, { k: 'k16' }, { k: 'end0' }, { k: 'end1' }, // outro
  ];
  if (plan.length !== 110) throw new Error(`the plan has ${plan.length} bars`);
  const sectionOf = (bar: number): string => Object.entries(S).find(([, x]) => bar >= x.bar && bar < x.end)?.[0] ?? '';

  // ── the band and the bank ───────────────────────────────────────────────────────────────────────────────────────────────────
  const kit = s.acousticKit('garage-kit', { gain: -8, reverb: 0.06 });
  const crowd = s.worldKit({ preset: 'crowd', people: 12, 'clap.pan': -0.25, 'stomp.pan': -0.1 }, { name: 'crowd', gain: -6, reverb: 0.15 });
  const crowd2 = s.worldKit({ preset: 'crowd', people: 12, 'clap.pan': 0.35, 'stomp.pan': 0.2 }, { name: 'crowd2', gain: -8, reverb: 0.2 }); // the far block of the grandstand
  const gtrL = s.guitar({ preset: 'punk-guitar-L', gain: 0.5 }, { name: 'gtrL', gain: -5, hp: 100 });
  const gtrR = s.guitar({ preset: 'punk-guitar-R', gain: 0.52 }, { name: 'gtrR', gain: -5, hp: 100 });
  const bass = s.bassGuitar('dirty-bass', { gain: -5 });
  const organ = s.synth({ preset: 'organ', drive: 6 }, { name: 'organ', gain: 5, pan: 0.1, hp: 150, reverb: 0.12, fx: [fx.chorus({ rate: 6, depth: 1.2, delay: 5, mix: 0.4 })] });
  const shoutL = s.voice('gang-shout', { name: 'shoutL', gain: -1.5, pan: -0.5, reverb: 0.14 });
  const shoutR = s.voice({ preset: 'gang-shout', bend: 0.08 }, { name: 'shoutR', gain: -1.5, pan: 0.5, reverb: 0.14 });
  const gtrs = [gtrL, gtrR];
  const shouts = [shoutL, shoutR];
  kit.groove({ humanize: { time: 5, vel: 0.1 }, push: 4 }); // a loose drummer, a little behind
  bass.groove({ humanize: { time: 3, vel: 0.06 } });
  organ.groove({ humanize: { time: 3, vel: 0.05 } });

  const N = (text: string, gate = 0.9): Pattern => s.notes(text, { gate });
  const Dr = (lanes: Record<string, string>): Pattern => s.drums(lanes);

  // ── drums and feet, by the kind of bar ──────────────────────────────────────────────────────────────────────────────────────
  const GROOVE = { tomLo: '7.......7.......', kick: '......x.......x.', snare: '....X.......X...' };
  const HAT = '7.5.7.5.7.5.7.5.';
  const KIT: Record<string, Record<string, string>> = {
    kQ: { kick: 'X.......X.......', snare: '....X.......X...', crash: 'X...............' },
    k8: { kick: 'x...x...x...x...', snare: '..x...x...x...x.' },
    k16: { kick: 'x...x...x...x...', snare: '8555855585558555' },
    kEnd: { kick: 'x...x...x.......', snare: '855585558555....' },
    end0: { kick: 'X...............', crash: 'X...............', crash2: 'X...............' },
  };
  const FEET: Record<string, Record<string, string>> = {
    feet: { stomp: '6.......6.......' },
    hands: { stomp: '7.......7.......', clap: '....6.......6...' },
    call: { stomp: 'X.......X.......', clap: '....x.......x...' },
    resp: { stomp: 'X.....x.X.......', clap: '....x.......x...' },
    chorus: { stomp: 'X...x...X...x...', clap: '....X.......X...' },
    hot: { stomp: 'X...x...X...x...', clap: '....X.x.....X.x.' },
    kQ: { stomp: 'X.......X.......', clap: '....X.......X...' },
    k8: { stomp: 'X...x...X...x...', clap: '..x...x...x...x.' },
    k16: { stomp: '7.6.7.6.7.6.7.6.', clap: '.6.6.6.6.6.6.6.6' },
    kEnd: { stomp: '7.6.7.6.7.6.X...', clap: '.6.6.6.6.6.6X...' },
    bankA: { stomp: 'X.....X.X.......', clap: '....x.......x...' },
    bankB: { stomp: 'X.......X.......', clap: '....x.......x...' },
    bankLast: { stomp: 'X.......X.......', clap: 'x.x.x.x.x.x.xxxx' },
    end0: { stomp: 'X...............', clap: 'X.......65656565' },
    end1: { clap: '5454434332322121' }, // the applause dies away
  };

  // ── the kerb: F and G, red and white ────────────────────────────────────────────────────────────────────────────────────────
  /** The kerb bar for one voice: `tok(root)` is the chord or note on F or G. */
  const kerbBar = (k: string, tok: (r: number) => string): string => {
    if (k === 'kQ') return bar16([[0, `${tok(F)}!`, 4], [4, `${tok(G)}!`, 4], [8, `${tok(F)}!`, 4], [12, `${tok(G)}!`, 4]]);
    if (k === 'k8') return bar16([0, 2, 4, 6, 8, 10, 12, 14].map((st, j): Ev => [st, `${tok(j % 2 ? G : F)}${j % 2 ? '' : '!'}`, 2]));
    const steps = k === 'kEnd' ? 12 : 16;
    return bar16(Array.from({ length: steps }, (_, st): Ev => [st, `${tok(Math.floor(st / 4) % 2 ? G : F)}${st % 4 ? '' : '!'}`, 1]));
  };

  // ── the arrangement, bar by bar ─────────────────────────────────────────────────────────────────────────────────────────────
  plan.forEach((b, bar) => {
    const sec = sectionOf(bar);
    const ride = sec === 'verse2' || sec === 'bank' || (sec === 'riff' && bar >= S.riff.bar + 4); // the drummer moves to the ride
    const hotCrowd = bar >= S.chorus2.bar + 8 && !(sec === 'bank' && bar < S.bank.bar + 6);
    const feet = (lanes: Record<string, string>, vel = 1): void => {
      crowd.play(Dr(lanes), bar, 1, { vel });
      if (hotCrowd) crowd2.play(Dr(lanes), bar, 1, { vel });
    };
    switch (b.k) {
      case 'feet':
      case 'hands':
        feet(FEET[b.k]);
        if (b.k === 'hands') for (const sh of shouts) sh.play(N('. . . . . . . . . . . . G3{eh}!:3 .'), bar, 1);
        break;
      case 'call': {
        const guitarsIn = sec !== 'riff2' && !(sec === 'intro' && bar < 4);
        if (guitarsIn) for (const gt of gtrs) gt.play(N(riffBar(b.r, b.f, pc)), bar, 1);
        else if (sec === 'intro') gtrL.play(N(riffBar(b.r, b.f, pc)), bar, 1); // the left guitar alone
        if (bar >= 4) bass.play(N(riffBar(b.r - 12, b.f, nm)), bar, 1);
        // the organ: the riff in unison an octave up, in fifths, or in fifths another octave up; silent in verse 1
        const org = sec === 'verse2' || (sec === 'riff' && bar >= S.riff.bar + 4) ? [12, 19] : sec === 'bank' || sec === 'outro' ? [24, 31] : sec === 'verse1' || (sec === 'intro' && bar < 6) ? [] : [12];
        if (org.length) organ.play(N(riffBar(b.r, b.f, (m) => (org.length > 1 ? `[${org.map((o) => nm(m + o)).join(',')}]` : nm(m + org[0]))), 0.85), bar, 1);
        if (bar >= 4) kit.play(Dr({ ...GROOVE, [ride ? 'ride' : 'hat']: HAT }), bar, 1);
        else kit.play(Dr({ hat: HAT }), bar, 1);
        feet(FEET.call);
        break;
      }
      case 'resp': {
        for (const sh of shouts) sh.play(N(shoutBar(b.r, b.f)), bar, 1);
        // the organ answers the shout on beat 4: a blues lick through both thirds (verse 1, after the bank) or a little kerb (verse 2)
        if (b.f === 'A' && (sec === 'verse1' || sec === 'bank')) organ.play(N(bar16([[12, nm(b.r + 27), 1], [13, nm(b.r + 28), 1], [14, nm(b.r + 31), 1], [15, `${nm(b.r + 36)}!`, 1]])), bar, 1);
        if (b.f === 'A' && sec === 'verse2') organ.play(N(bar16([[12, nm(b.r + 34), 1], [13, nm(b.r + 36), 1], [14, nm(b.r + 34), 1], [15, `${nm(b.r + 36)}!`, 1]])), bar, 1);
        const lanes: Record<string, string> = { ...GROOVE, [ride ? 'ride' : 'hat']: HAT };
        if (b.f === 'B') lanes.snare = '....X.......X.67';
        if (bar >= 4) kit.play(Dr(lanes), bar, 1);
        else kit.play(Dr({ hat: HAT }), bar, 1);
        feet(FEET.resp);
        break;
      }
      case 'kQ':
      case 'k8':
      case 'k16':
      case 'kEnd':
        const rattle = b.k === 'k16' || b.k === 'kEnd' ? 0.8 : 1; // the sixteenths a little lighter, so that the chorus lands above them
        for (const gt of gtrs) gt.play(N(kerbBar(b.k, pc), b.k === 'kQ' ? 0.75 : 0.9), bar, 1, { vel: rattle });
        bass.play(N(kerbBar(b.k, (r) => nm(r - 12)), b.k === 'kQ' ? 0.75 : 0.9), bar, 1, { vel: rattle });
        organ.play(N(kerbBar(b.k, triad), b.k === 'kQ' ? 0.7 : 0.85), bar, 1);
        kit.play(Dr(KIT[b.k]), bar, 1);
        feet(FEET[b.k]);
        if (b.k === 'kEnd') for (const sh of shouts) sh.play(N('. . . . . . . . . . . . D4{eh}!:3 .'), bar, 1);
        break;
      case 'chorus': {
        const roots = CHORUS_ROOTS[b.i];
        const half = roots.length === 2;
        const eighths = (tok: (r: number) => string): string =>
          bar16([0, 2, 4, 6, 8, 10, 12, 14].map((st): Ev => {
            const r = half && st >= 8 ? roots[1] : roots[0];
            return [st, `${tok(r)}${st === 0 || (half && st === 8) ? '!' : ''}`, 2];
          }));
        for (const gt of gtrs) gt.play(N(eighths(pc)), bar, 1);
        bass.play(N(eighths((r) => nm(r - 12))), bar, 1);
        const tune = N(TUNE[b.i], 0.95);
        organ.play(tune, bar, 1);
        if (b.hot) organ.play(tune.transpose(-12).vel(0.8), bar, 1); // the organ in octaves
        if (CHORUS_SHOUT[b.i]) for (const sh of shouts) sh.play(N(CHORUS_SHOUT[b.i]), bar, 1);
        kit.play(Dr({ kick: 'X.....x.X.....x.', snare: '....X.......X...', ride: '8.6.8.6.8.6.8.6.' }), bar, 1);
        if (b.i % 4 === 0) kit.hit(bar, b.i === 0 ? 'crash' : 'crash2', b.i === 0 ? 1 : 0.85);
        feet(b.hot ? FEET.hot : FEET.chorus);
        break;
      }
      case 'bankA':
      case 'bankB': {
        // the bank alone: four rounds, louder each time (the faders follow below)
        const vel = 0.75 + 0.085 * b.round;
        if (b.k === 'bankA') for (const sh of shouts) sh.play(N(shoutBar(G, b.round < 2 ? 'A' : 'B')), bar, 1, { vel: Math.min(1, vel + 0.1) });
        feet(b.k === 'bankA' ? FEET.bankA : b.round === 3 ? FEET.bankLast : FEET.bankB, vel);
        if (b.k === 'bankB' && b.round === 3) kit.play(Dr({ snare: '1.2.3.4.56789999' }), bar, 1); // the drummer counts the band back in
        break;
      }
      case 'end0':
        for (const gt of gtrs) gt.play(N(`${pc(G)}!{ring}:16`), bar, 2);
        bass.play(N('G1!{ring}:16'), bar, 2);
        organ.play(s.notes('[G3,B3,F4,Bb4]!:24 . . . . . . . .', { gate: 1 }), bar, 2); // G7#9: the flat third over the major one
        for (const sh of shouts) sh.play(N('[G3,D4]{eh}!:4 . . . . . . . . . . . .'), bar, 1);
        kit.play(Dr(KIT.end0), bar, 1);
        feet(FEET.end0);
        break;
      case 'end1':
        feet(FEET.end1);
        break;
    }
  });
  kit.hit(S.riff.bar, 'crash', 1);
  kit.hit(S.intro.bar + 4, 'crash', 0.9);
  kit.hit(S.bank.bar + 8, 'crash', 1);
  kit.hit(S.bank.bar + 8, 'crash2', 0.9);
  for (const sec of [S.verse1, S.verse2, S.riff2, S.outro]) kit.hit(sec.bar, 'crash', 0.85);

  // ── the bank's rounds: the voices and the feet come up a step each time round ───────────────────────────────────────────────
  const bk = S.bank.bar;
  for (const sh of shouts) sh.auto('mix.gain', [[bk, -6, 'step'], [bk + 2, -4.5, 'step'], [bk + 4, -3, 'step'], [bk + 6, -2, 'step'], [bk + 8, -1.5, 'step']]);
  crowd.auto('mix.gain', [[bk, -4, 'step'], [bk + 2, -3.5, 'step'], [bk + 4, -3, 'step'], [bk + 6, -2.5, 'step'], [bk + 8, -6, 'step']]);
  crowd2.auto('mix.gain', [[bk + 6, -3, 'step'], [bk + 8, -8, 'step']]);
  // the organ: forward when it has the tune, back when it plays the kerb's triads
  const organLane: [number, number, 'step'][] = [];
  for (const sec of [S.kerb1, S.chorus1, S.riff2, S.kerb2, S.chorus2, S.bank, S.kerb3, S.chorus3, S.outro]) {
    organLane.push([sec.bar, sec.name.startsWith('kerb') ? 0 : sec.name.startsWith('chorus') ? 8 : 5, 'step']);
  }
  organ.auto('mix.gain', organLane);

  // ── sends and master ────────────────────────────────────────────────────────────────────────────────────────────────────────
  s.setReverb({ time: 1.3, damp: 0.55, return: -11, lowCut: 200 });
  s.setDelay({ time: '1/8.', feedback: 0.25, return: -14 });
  s.setMaster({ glue: 1, sat: 0.3, ceiling: -1.6, trim: 1.4 });
});
