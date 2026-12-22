// Switchback Sutra: Goa trance for Xeno-Racer Vol. 1, side B. 147 BPM, E phrygian: the white notes on E, and nothing else. There is
// no leading tone and no chord progression in the song: a drone, a 303 and a chant.
//
// The idea. Kuroyama Pass seen from above is a line that goes one way, turns, and comes back the way it went. Everything here is made
// that way: a phrase, then the same phrase backwards. The form is the road: twelve hairpins up, a ridge, a tunnel, a fast way down.
//
// The hairpin (the 303, four bars). Two bars out: a chant bar on the pedal (E2, with E3, the flat second F3 and D3 on top), then the
// zigzag, up a third and slide back a step, five times in cells of three sixteenths (G-F, A-G, B-A, C-B, D-C), to the apex E4.
// Then the same two bars backwards, note for note (retro(): a slide belongs to two notes, so "jump up, slide down" comes back as
// "slide up, drop"). The filter opens on the way out and closes on the way back, so every hairpin is one arch of four bars.
//
// The sutra (the hook, eight bars, on the chanter). Four bars out, P, in the rhythm of the mantra, a word a bar:
//   ga-te ga-te       E4 D4 . E4 F4 .
//   pa-ra-ga-te       E4 F4 G4 A4 (held)
//   pa-ra-sam-ga-te   G4 A4 B4 C5 B4
//   bo-dhi sva-ha     B4 A4 . B4 E5!   (the fourth up to the apex, the one leap)
// and the same four bars backwards: E5 B4 . A4 B4 | B4 C5 B4 A4 G4 | A4 G4 F4 E4 | F4 E4 . D4 E4, so the hook ends on the phrygian
// cadence from both sides (F to E, D to E). Going out it sits on the beat; coming back, after the apex, every bar starts an eighth late.
//
// Harmony: the drone moves, nothing else does.
//   - The climb: the roll and the 303's pedal go up the mode a terrace at a time, E F G A (three hairpins on E, two on each of the
//     others), then B C D with one hairpin each: the road steepens, and C - D - E is the cadence onto the ridge. The hairpin is moved
//     along the scale, not transposed (step()), so each terrace is another mode of the same seven notes.
//   - The ridge: E again, the roll back on the low E1, the 303 on the level (chant bars and their way back, no zigzag), the sutra twice.
//   - The tunnel: the drone sinks to F, the flat second, and stays there for sixteen bars. The sutra, an octave down, keeps its own
//     notes, so its last E no longer rests: it is the seventh of the drone until the road comes out on E.
//   - The descent: the bass comes down the whole mode, a bar a step, E2 D2 C2 B1 A1 G1 F1 E1, three times. The chanter sings P upside
//     down (mirror(): E5 F5 . E5 D5 | E5 D5 C5 B4 | C5 B4 A4 G4 A4 | A4 B4 . A4 E4) and then the way back, which falls from E5 to E4
//     too. The 303 plays the zigzag backwards a step lower every bar (two octaves down in eight bars) and the last bar of the
//     hairpin when it is home; the koto falls with it (P upside down at twice the speed, then the spinner's way back).
//   - The halo (the only pad chord) is D, G and A, the three notes of the mode that have no semitone neighbour: it can be held
//     against any line and any bass note.
//
// Form (bars): trailhead 0-8 (the sutra at once, the kick at 4), terraces E 8-20, F 20-28, G 28-36, A 36-44, steep 44-52 (B, C),
// crest 52-56 (D: the way back of the twelfth hairpin hangs without kick and bass), ridge 56-72, tunnel 72-80 and light 80-88 (the
// break: everything behind low-passes and a long reverb, the kick a thud, the mokugyo keeps the pulse; then P twice, rising, as the
// low-passes open), descent 88-112, valley 112-120 (E, the sutra out and back one last time), outro 120-128.
// A layer per terrace: the roll, the 303 and the mokugyo (E), ticks and open hats inside E, clap, shaker and the koto's calls (F), a
// clave every three sixteenths (G), the halo (A), the chanter's "sva-ha" at the end of each hairpin, a step higher each time (B, C, D:
// up to E5, F5 and G5, the chanter's highest note, just before the ridge). A bell at every turn: twelve on the way up, each on the
// root of its terrace.
//
// Harmony check: CLASH=1 and CLASH=2 are clean. The mode has two semitones (E-F and B-C) and every line runs through them, so three
// helpers keep the parts apart instead of leaving passing rubs: safe() gives each terrace's drone the root and fifth only in octaves
// where the hairpin never passes a semitone away (on A that leaves the root alone, on B the third D, on C the fifth G); clear() drops
// a koto note that would rub a sung one (4 to 12 notes a section); aside() moves a note of the 303 a step (three notes in the eight
// bars of the descent: F3 and C3 over the roll's E2 and B1, and B3 under the chanter's held C5). The bell's notes are a sixteenth
// long in the score and ring in the patch's release, so the check does not see a bell still ringing over the next notes of the
// 303: that is meant, a bell rings.
//
// Probe:  ALBUM=1 ONLY=switchback-sutra AUTOTRIM=1 SPEC=1 CLASH=1 npx vitest run tests/probes/album-render.test.ts
import { FLAG, Pattern, defineTrack, fx, type SynthOpts } from '../song';

const TRIM = 2.2; // master trim in dB (AUTOTRIM=1)

/** Bars of note text joined with bar lines. */
const bars = (...b: string[]): string => b.join(' | ');

// ── the mode ────────────────────────────────────────────────────────────────────────────────────────────────────────
// E phrygian is the white notes, so a line can be moved along the scale (a terrace higher) or turned upside down inside it.
const WHITE = [0, 2, 4, 5, 7, 9, 11];
/** The place of a white note on the scale (7 per octave). */
const deg = (n: number): number => {
  const i = WHITE.indexOf(((n % 12) + 12) % 12);
  if (i < 0) throw new Error(`note ${n} is not in the mode`);
  return Math.floor(n / 12) * 7 + i;
};
const fromDeg = (d: number): number => Math.floor(d / 7) * 12 + WHITE[((d % 7) + 7) % 7];
/** The same line `k` steps of the mode higher (lower for a negative k). */
const step = (p: Pattern, k: number): Pattern => p.map((e) => (e.part === '' ? { ...e, n: fromDeg(deg(e.n) + k) } : e));
/** The line upside down inside the mode: the note `a` becomes `b` and `b` becomes `a`. */
const mirror = (p: Pattern, a: number, b: number): Pattern => p.map((e) => ({ ...e, n: fromDeg(deg(a) + deg(b) - deg(e.n)) }));
/**
 * The way back: the line backwards on its step grid. A slide (~) belongs to a pair of notes, so its mark moves to the other note
 * of the pair: `G3! F3~` (jump up, slide back down) returns as `F3 G3!~` (slide up into the accent).
 */
const retro = (p: Pattern): Pattern => {
  const ev = p.events;
  const moved = ev.map((e, i) => {
    const next = ev[i + 1];
    // a slid note becomes the note slid from: it is held for its whole step, so that the slide ties
    return { ...e, d: e.f & FLAG.SLIDE ? Math.max(e.d, p.grid) : e.d, f: next && next.f & FLAG.SLIDE ? e.f | FLAG.SLIDE : e.f & ~FLAG.SLIDE };
  });
  return new Pattern(moved, p.beats, null, p.grid).rev();
};
const rubs = (a: number, b: number): boolean => Math.abs(a - b) === 1 || Math.abs(a - b) === 13;
/** The tones (MIDI) that never sound a minor second or a minor ninth against a note of the given lines: what a drone may hold. */
const safe = (tones: number[], ...lines: Pattern[]): number[] => tones.filter((t) => !lines.some((p) => p.events.some((e) => e.part === '' && rubs(e.n, t))));
/** A counter-line that yields: drops the notes of `p` that would rub a note of `against` sounding at the same time. */
const clear = (p: Pattern, ...against: Pattern[]): Pattern => {
  const others = against.flatMap((q) => q.events.filter((e) => e.part === ''));
  return p.filter((e) => !others.some((o) => o.t < e.t + e.d - 1e-9 && e.t < o.t + o.d - 1e-9 && rubs(o.n, e.n)));
};

/**
 * A line that steps aside: a note that would rub a note of `against` sounding at the same time moves to the nearest note of the mode
 * that rubs nothing (a step up, a step down, then a third), and never onto the pitch of the note it slides to or from.
 */
const aside = (p: Pattern, ...against: Pattern[]): Pattern => {
  const others = against.flatMap((q) => q.events.filter((e) => e.part === ''));
  const ev = p.events;
  return p.map((e, i) => {
    const sounding = others.filter((o) => o.t < e.t + e.d - 1e-9 && e.t < o.t + o.d - 1e-9);
    if (!sounding.some((o) => rubs(o.n, e.n))) return e;
    const prev = ev[i - 1];
    const next = ev[i + 1];
    for (const k of [1, -1, 2, -2]) {
      const n = fromDeg(deg(e.n) + k);
      if (sounding.some((o) => rubs(o.n, n))) continue;
      if (next && next.f & FLAG.SLIDE && next.n === n) continue;
      if (e.f & FLAG.SLIDE && prev && prev.n === n) continue;
      return { ...e, n };
    }
    return e;
  });
};

// ── patches ─────────────────────────────────────────────────────────────────────────────────────────────────────────
/** The chanter: the second 303 of the song, one that can hold a note. A saw and a narrow pulse into a resonant ladder that follows
 * the keyboard, driven, re-struck on every syllable. No supersaw: it is a voice, nasal and dark. */
const CHANTER: SynthOpts = {
  mode: 'legato', voices: 1,
  layers: [{ wave: 'saw', phase: 'free' }, { wave: 'pulse', level: 0.55, phase: 'free' }],
  pw: 0.3, pwmDepth: 0.1, pwmRate: 0.4,
  filter: 'ladder', cutoff: 850, res: 0.62, envAmt: 2.2, fAttack: 0.003, fDecay: 0.32, fSustain: 0.38, fRelease: 0.2, keytrack: 0.7, velFilter: 0.9,
  drive: 9,
  attack: 0.006, decay: 0.5, sustain: 0.8, release: 0.16, glide: 0.035, glideMode: 'fingered',
  vibDepth: 10, vibRate: 5.3, vibDelay: 0.3, level: 8,
};
/** The octave above the chanter in the descent: triangle and sine, no edge. */
const SKY: SynthOpts = {
  mode: 'legato', voices: 1,
  layers: [{ wave: 'tri', phase: 'free' }, { wave: 'sine', level: 0.5, phase: 'free' }],
  filter: 'lp', cutoff: 4500, res: 0.05, keytrack: 0,
  attack: 0.01, decay: 0.4, sustain: 0.85, release: 0.3, vibDepth: 10, vibRate: 5.6, vibDelay: 0.35,
};
/** The koto: a short pluck with a pick click. */
const KOTO: SynthOpts = {
  preset: 'pluck', layers: [{ wave: 'saw', unison: 2, detune: 0.4 }, { wave: 'tri', octave: 1, level: 0.3 }],
  cutoff: 1500, res: 0.25, envAmt: 2.8, fDecay: 0.14, decay: 0.3, release: 0.14, click: 0.3, clickTone: 3200, clickDecay: 0.006,
};
/** The monks: a drone whose resonance is swept through its overtones (the cutoff lane), the way a throat singer does. */
const MONKS: SynthOpts = {
  voices: 4,
  layers: [{ wave: 'saw', unison: 3, detune: 0.6, phase: 'free' }, { wave: 'pulse', level: 0.4, phase: 'free' }],
  pw: 0.28,
  filter: 'ladder', cutoff: 500, res: 0.72, envAmt: 0, keytrack: 0,
  attack: 0.5, decay: 1, sustain: 1, release: 1.4, unisonDetune: 9, spread: 0.7, velAmp: 0.2,
};
/** The halo: the supersaw pad without its sub-octave saws, for the three notes of the mode that have no semitone neighbour. */
const HALO: SynthOpts = { preset: 'supersaw-pad', layers: [{ wave: 'saw', unison: 5 }], cutoff: 1700 };

export default defineTrack({ id: 'switchback-sutra', title: 'Switchback Sutra', genre: 'Goa trance', bpm: 147, bars: 128, tail: 5, album: 1, side: 'B', track: 3 }, (s) => {
  s.key('E', 'phrygian');
  const S = s.sections({ trailhead: 8, terraceE: 12, terraceF: 8, terraceG: 8, terraceA: 8, steep: 8, crest: 4, ridge: 16, tunnel: 8, light: 8, descent: 24, valley: 8, outro: 8 });
  const N = (name: string): number => s.note(name);

  // ── instruments ───────────────────────────────────────────────────────────────────────────────────────────────────
  const kick = s.kick('psy-kick', { gain: -3 });
  const bass = s.synth('psy-bass', { name: 'bass', gain: -6, duck: 1 });
  const acid = s.acid('goa-acid', { name: 'acid', gain: -9, pan: -0.1, delay: 0.12, hp: 70, duck: 0.25, fx: [fx.drive({ mode: 'tube', drive: 6, mix: 0.5 })] });
  const lead = s.synth(CHANTER, { name: 'lead', gain: -1.5, pan: 0.06, delay: 0.3, reverb: 0.22, fx: [fx.chorus({ rate: 0.25, depth: 2.5, mix: 0.25 })] });
  const sky = s.synth(SKY, { name: 'sky', gain: -12, delay: 0.3, reverb: 0.4, pan: -0.1 });
  const koto = s.synth(KOTO, { name: 'koto', gain: -4, pan: 0.25, delay: 0.32, reverb: 0.2, duck: 0.3 });
  const monks = s.synth(MONKS, { name: 'monks', gain: -9, duck: 0.6, reverb: 0.35, hp: 120, fx: [fx.phaser({ rate: 0.08, depth: 0.6, centre: 900, feedback: 0.4, mix: 0.35 })] });
  const halo = s.synth(HALO, { name: 'halo', gain: -8.5, duck: 0.7, reverb: 0.35, hp: 220, fx: [fx.gate({ pattern: 'xx.xx.xx.xx.xx.x' }), fx.chorus({ rate: 0.3, depth: 4 })] });
  const bell = s.synth({ preset: 'fm-bell', release: 2.4 }, { name: 'bell', gain: -5, delay: 0.4, reverb: 0.5, pan: 0.2 });
  const wood = s.perc({ preset: 'block', tune: 0.8 }, { name: 'wood', gain: -11, pan: -0.25, reverb: 0.18, delay: 0.1 }); // the mokugyo
  const chat = s.hat('tight-hat', { name: 'chat', gain: -13, pan: 0.22 });
  const ohat = s.hat('closed-hat', { name: 'ohat', gain: -11, pan: -0.18 });
  const clap = s.clap('clap', { gain: -9, reverb: 0.12, pan: 0.05 });
  const snare = s.snare('tight-snare', { name: 'snare', gain: -10, reverb: 0.1 });
  const shaker = s.perc('shaker', { name: 'shaker', gain: -16, pan: 0.32 });
  const clave = s.perc('clave', { name: 'clave', gain: -17, pan: -0.35, reverb: 0.1 });
  const crash = s.cymbal('crash', { gain: -10, reverb: 0.2 });
  const swell = s.cymbal('reverse-crash', { name: 'swell', gain: -12 });
  const riser = s.riser('riser-dark', { gain: -17 });
  const wash = s.riser('noise-wash', { name: 'wash', gain: -19 });
  const down = s.riser('downlifter', { name: 'down', gain: -13, reverb: 0.4 });
  const boom = s.impact('impact', { name: 'boom', gain: -7, reverb: 0.25 });
  const air = s.synth('noise-pad', { name: 'air', gain: -20, lp: 1200, duck: 0.8, reverb: 0.3 }); // the roar inside the tunnel

  // ── the sutra: the hook. Four bars out (P) and the same four bars backwards: an eight-bar palindrome.
  // The rhythm is the mantra's, one bar per word: ga-te ga-te | pa-ra-ga-te | pa-ra-sam-ga-te | bo-dhi sva-ha.
  const P = s.notes(bars(
    'E4 - - D4 - - . . E4 - - F4 - - . .',
    'E4 - - F4 - - G4 - A4 - - - - - . .',
    'G4 - - A4 - - B4 - C5 - - B4 - - . .',
    'B4 - - A4 - - . . B4 - - - E5! - - -',
  ));
  const back = P.rev();
  const sutra = P.then(back);
  // the descent: P upside down (it falls from E5 to E4), then the way back (which falls from E5 to E4 too)
  const fall = mirror(P, N('E4'), N('E5')).then(back);
  const call = P.slice(0, 8).octave(1); // ga-te ga-te pa-ra-ga-te, for the koto
  const svaha = P.slice(12, 16); // bo-dhi sva-ha: the fourth up to the apex

  // ── the hairpin: the 303's four bars. Two bars out (a chant bar on the pedal, then the zigzag: up a third and slide back a step,
  // five times, three sixteenths each, to the apex), and the same two bars backwards.
  const aA = 'E2 . E2 E3! . E2 F3! E3~ E2 . E2 D3! . E2 E3! .';
  const aB = 'E2 . E2 E3! . E2 G3! F3~ E3~ . E2 D3! . E2 E3! .';
  const aC = 'E2 E3! E2 E2 E3! E2 F3! E3~ E2 E3! E2 D3! E2 E2 E3! E2';
  const zig = 'E2 G3! F3~ E2 A3! G3~ E2 B3! A3~ E2 C4! B3~ E2 D4! C4~ E4!';
  const hairpin = (a: string): Pattern => {
    const out = s.notes(bars(a, zig));
    return out.then(retro(out));
  };
  /** The road on the level: a chant bar and its way back, no zigzag. */
  const level = (a: string): Pattern => {
    const out = s.notes(a);
    return out.then(retro(out));
  };
  // the way down: the zigzag backwards with the pedal an octave up, one bar; each bar of the descent plays it a step lower
  const zag = s.notes('E4! C4 D4!~ E3 B3 C4!~ E3 A3 B3!~ E3 G3 A3!~ E3 F3 G3!~ E3');
  const home = retro(s.notes(aA));

  // ── the koto's spinner: the zigzag in sixteenths, a bar up and the same bar back
  const zz = s.notes('E5 G5 F5 A5 G5 B5 A5 C6 B5 D6 C6 E6 D6 F6 E6 G6');
  const spin = zz.then(zz.rev());

  // ── bass: the off-beat roll
  const rollOn = (x: string): Pattern => s.notes(`. ${x} ${x} ${x} `.repeat(4).trim());
  const rollE = rollOn('E1');

  // ── drums
  const four = s.hits('X...X...X...X...');
  const backbeat = s.hits('....X.......X...');
  const offHat = s.hits('..o...o...o...o.');
  const tick = s.hits('.x.g.x.g.x.g.x.g');
  const shake = s.hits('xgxgxgxgxgxgxgxg');
  const three = s.hits('x..x..x..x..x..x'); // the clave: the zigzag's three sixteenths against the four of the beat
  const tres = s.hits('x..x..x.x..x..x.'); // the mokugyo in the grooves
  const pulse = s.hits('x...x...x...x...'); // and where it keeps the pulse alone
  const fillA = s.hits('............x.xX');
  const fillB = s.hits('x.x.x.x.xxxxXXXX');
  const roll2 = s.hits(bars('4.4.5.5.6.6.7.7.', '6666777788889999'));

  // ── drones: one chord held for a number of bars
  const hold = (chord: string, nBars: number): Pattern => s.notes(`${chord}:${16 * nBars}`, { gate: 1 });
  // the halo's chord is D, G and A: the three notes of the mode without a semitone neighbour, so it can be held against any line
  const HALOS = ['[A3,D4,G4]', '[D4,G4,A4]', '[G4,A4,D5]'];

  // ── arrangement ──────────────────────────────────────────────────────────────────────────────────────────────────

  // trailhead: a bell, the monks, the mokugyo, and the whole sutra at once; the kick and the roll from bar 4
  bell.note(0, 'E3', 0.25, 1);
  bell.note(0, 'E5', 0.25, 0.7);
  monks.play(hold('[E2,B2]', 8), S.trailhead);
  wood.play(pulse, S.trailhead.bar, 4);
  wood.play(tres, S.trailhead.bar + 4, 4);
  lead.play(sutra, S.trailhead);
  kick.play(four, S.trailhead.bar + 4, 4);
  bass.play(rollE, S.trailhead.bar + 4, 4);
  acid.play(s.notes('E2 . E2 E2! . E2 E2! E2 E2 . E2 E2! . E2 E2! .'), S.trailhead.bar + 4, 4); // one note, far away
  chat.play(tick, S.trailhead.bar + 6, 2);
  riser.hit(S.trailhead.bar + 6, '', 0.8, 0, 8);
  swell.note(S.trailhead.end - 1, 'A3', 4, 0.9);

  // the climb: twelve hairpins, four bars each, on seven terraces (E F G A, then B C D one hairpin each: the road steepens)
  const CLIMB: Array<[number, string[]]> = [[0, [aA, aA, aB]], [1, [aA, aB]], [2, [aB, aC]], [3, [aB, aC]], [4, [aC]], [5, [aC]], [6, [aC]]];
  const turns: number[] = []; // the first bar of every hairpin
  {
    let b = S.terraceE.bar;
    for (const [k, list] of CLIMB) {
      for (const a of list) {
        const line = step(hairpin(a), k);
        acid.play(line, b, 4);
        bass.play(step(rollE, k), b, b + 4 === S.crest.end ? 2 : 4);
        bell.note(b + 2, fromDeg(deg(N('E5')) + k), 0.25, 0.7 + 0.02 * turns.length); // a bell at every turn
        const others: Pattern[] = [];
        if (b >= S.terraceF.bar + 4) {
          const kotoLine = step(call, k); // the koto calls the sutra's first words from every terrace
          koto.play(kotoLine, b, 2);
          others.push(kotoLine);
        }
        if (k >= 4) {
          // the steep part: the chanter answers each hairpin with the sutra's last word, a step higher each time
          const word = s.silence(3).then(step(svaha, k - 4));
          lead.play(word, b, 4);
          others.push(word);
        }
        // the drone of the terrace: its root and fifth (a third on B, whose fifth is diminished), where they rub nothing
        const root = fromDeg(deg(N('E3')) + k);
        const fifth = k === 4 ? root + 3 : root + 7;
        const cands = [root, fifth, root + 12, fifth + 12, root - 12, fifth - 12];
        const tones = safe(cands, line, ...others).slice(0, 2);
        if (tones.length) monks.play(s.pattern(4).chord(0, tones, 16, 0.8).done(), b, 4);
        turns.push(b);
        b += 4;
      }
    }
  }
  kick.play(four, S.terraceE.bar, S.crest.end - S.terraceE.bar - 2); // the way back of the last hairpin hangs in the air: no kick, no bass
  wood.play(tres, S.terraceE.bar, S.crest.end - S.terraceE.bar);
  chat.play(tick, S.terraceE.bar + 4, S.crest.end - S.terraceE.bar - 4);
  ohat.play(offHat, S.terraceE.bar + 8, S.crest.end - S.terraceE.bar - 8);
  clap.play(backbeat, S.terraceF.bar, S.crest.end - S.terraceF.bar - 2);
  shaker.play(shake, S.terraceF.bar + 4, S.crest.end - S.terraceF.bar - 4);
  clave.play(three, S.terraceG.bar, S.crest.end - S.terraceG.bar);
  halo.play(hold(HALOS[0], 20), S.terraceA.bar, 20); // the halo rises under the last terraces
  for (const b of [S.terraceE.bar, S.terraceF.bar, S.terraceG.bar, S.terraceA.bar, S.steep.bar]) crash.hit(b, '', 0.9);
  for (const b of [S.terraceF.bar - 1, S.terraceG.bar - 1, S.terraceA.bar - 1, S.steep.bar - 1, S.steep.bar + 3, S.crest.bar - 1]) snare.play(fillA, b, 1);
  snare.play(roll2, S.crest.end - 2, 2, { vel: 0.6 });
  riser.hit(S.steep.bar + 4, '', 1, 0, 32);
  crash.hit(S.crest.bar, '', 0.8);
  wash.hit(S.crest.end - 2, '', 1, 0, 8);
  swell.note(S.crest.end - 1, 'A3', 4, 1);

  // the ridge: the road runs level (the 303 leaves the zigzag out) and the sutra is out in the open, twice
  boom.hit(S.ridge.bar, '', 1);
  crash.hit(S.ridge.bar, '', 1);
  bell.note(S.ridge.bar + 4, 'E5', 0.25, 0.8);
  bell.note(S.ridge.bar + 12, 'E5', 0.25, 0.8);
  crash.hit(S.ridge.bar + 8, '', 0.9);
  bell.note(S.ridge.bar, 'E3', 0.25, 1);
  kick.play(four, S.ridge);
  bass.play(rollE, S.ridge);
  [aA, aB, aA, aB, aC, aB, aC, aC].forEach((a, i) => acid.play(level(a), S.ridge.bar + 2 * i, 2));
  lead.play(sutra, S.ridge.bar, 8);
  lead.play(sutra, S.ridge.bar + 8, 8);
  koto.play(clear(spin.repeat(4), sutra), S.ridge.bar + 8, 8);
  halo.play(hold(HALOS[0], 8), S.ridge.bar, 8);
  halo.play(hold(HALOS[1], 8), S.ridge.bar + 8, 8);
  clave.play(three, S.ridge);
  wood.play(tres, S.ridge);
  chat.play(tick, S.ridge);
  ohat.play(offHat, S.ridge);
  clap.play(backbeat, S.ridge);
  shaker.play(shake, S.ridge);
  snare.play(fillA, S.ridge.bar + 7, 1);

  // the tunnel: everything behind a low-pass and a long reverb, the kick a thud, the mokugyo keeps the pulse; the drone sinks to F
  // (the flat second), so the sutra, sung an octave down, no longer rests on its own last note
  const rollF = rollOn('F1');
  down.hit(S.tunnel.bar, '', 1, 0, 8);
  boom.hit(S.tunnel.bar, '', 0.8);
  kick.play(four, S.tunnel.bar, S.tunnel.bars + S.light.bars - 1);
  bass.play(rollF, S.tunnel.bar, S.tunnel.bars + S.light.bars - 0.5);
  monks.play(hold('[F2,C3]', 16), S.tunnel.bar, 16);
  air.play(hold('F2', 16), S.tunnel.bar, 16);
  wood.play(pulse, S.tunnel.bar, S.tunnel.bars + S.light.bars - 2);
  lead.play(sutra.octave(-1), S.tunnel);
  acid.play(s.notes('F2 . F2 F2! . F2 F2! F2 F2 . F2 F2! . F2 F2! .'), S.tunnel.bar + 4, 8); // one note, far away
  // the light at the end: the way out twice, an octave down and then where it belongs; the low-pass opens
  lead.play(P.octave(-1), S.light.bar, 4);
  lead.play(P, S.light.bar + 4, 4);
  acid.play(s.notes('F2 . F2 F3! . F2 F3! F2 F2 . F2 F3! . F2 F3! .'), S.light.bar + 4, 4);
  koto.play(clear(zz.repeat(4), P), S.light.bar + 4, 4); // the spinner's way up, four times: running to the light
  chat.play(tick, S.light.bar + 4, 4);
  shaker.play(shake, S.light.bar + 4, 4);
  snare.play(roll2, S.light.end - 2, 2, { vel: 0.75 });
  riser.hit(S.light.bar, '', 1, 0, 32);
  wash.hit(S.light.end - 2, '', 1, 0, 8);
  swell.note(S.light.end - 1, 'A3', 4, 1);

  // the descent: the bass comes down the whole mode, a bar a step (E D C B A G F E), three times; the sutra falls (P upside down, then
  // the way back), the 303 plays the zigzag backwards a step lower every bar and the last bar of the hairpin when it is home
  boom.hit(S.descent.bar, '', 1);
  const fallSky = fall.octave(1);
  // the koto's cascades: P upside down at twice the speed, from E6 to E5 and on from E5 to E4, four bars; and the spinner's way back
  const fallP = fall.slice(0, 16);
  const cascade = fallP.octave(1).scaleTime(0.5).then(fallP.scaleTime(0.5));
  const zzBack = zz.rev();
  const eight = [0, 1, 2, 3, 4, 5, 6, 7];
  const ground = Pattern.concat(eight.map((k) => step(rollOn('E2'), -k)));
  const zags = aside(Pattern.concat(eight.map((k) => (k === 7 ? home : step(zag, -k)))), ground, fall, fallSky);
  const zzFall = Pattern.concat(eight.map((k) => step(zzBack, -k))); // falling sixteenths, a step lower every bar
  for (let c = 0; c < 3; c++) {
    const b0 = S.descent.bar + 8 * c;
    crash.hit(b0, '', 1);
    bass.play(ground, b0, 8);
    acid.play(zags, b0, 8);
    lead.play(fall, b0, 8);
    halo.play(hold(HALOS[c], 8), b0, 8);
    if (c >= 1) sky.play(fallSky, b0, 8);
    if (c === 1) koto.play(clear(cascade.repeat(2), fall, fallSky, zags), b0, 8);
    if (c === 2) koto.play(clear(zzFall, fall, fallSky, zags), b0, 8);
    bell.note(b0 + 4, 'E5', 0.25, 0.8); // the turn: the chanter leaps back up to E5
    snare.play(c === 2 ? fillB : fillA, b0 + 7, 1);
  }
  bell.note(S.descent.bar, 'E3', 0.25, 1);
  kick.play(four, S.descent);
  wood.play(tres, S.descent);
  chat.play(tick, S.descent);
  ohat.play(offHat, S.descent);
  clap.play(backbeat, S.descent);
  shaker.play(shake, S.descent);
  clave.play(three, S.descent);

  // the valley: home. The drone is E again and the sutra goes out and back one last time
  boom.hit(S.valley.bar, '', 0.9);
  bell.note(S.valley.bar, 'E3', 0.25, 1);
  bell.note(S.valley.bar + 4, 'E5', 0.25, 0.8);
  crash.hit(S.valley.bar, '', 1);
  kick.play(four, S.valley);
  bass.play(rollE, S.valley);
  [aC, aB, aC, aA].forEach((a, i) => acid.play(level(a), S.valley.bar + 2 * i, 2));
  lead.play(sutra, S.valley);
  sky.play(sutra.octave(1), S.valley);
  koto.play(clear(spin.repeat(4), sutra, sutra.octave(1)), S.valley);
  halo.play(hold(HALOS[1], 8), S.valley);
  clave.play(three, S.valley);
  wood.play(tres, S.valley);
  chat.play(tick, S.valley);
  ohat.play(offHat, S.valley);
  clap.play(backbeat, S.valley);
  shaker.play(shake, S.valley);
  snare.play(fillA, S.valley.end - 1, 1);

  // outro: the last hairpin, the layers leave, a bell and the monks' fifth
  crash.hit(S.outro.bar, '', 0.9);
  lead.note(S.outro.bar, 'E4', 6, 0.9);
  kick.play(four, S.outro.bar, 7);
  kick.play(s.hits('X...............'), S.outro.end - 1, 1);
  bass.play(rollE, S.outro.bar, 7);
  acid.play(hairpin(aA), S.outro.bar, 4);
  acid.play(level(aA), S.outro.bar + 4, 2);
  acid.play(s.notes(aA), S.outro.bar + 6, 1);
  wood.play(tres, S.outro.bar, 4);
  wood.play(pulse, S.outro.bar + 4, 3);
  chat.play(tick, S.outro.bar, 4);
  ohat.play(offHat, S.outro.bar, 4);
  clap.play(backbeat, S.outro.bar, 4);
  bell.note(S.outro.bar + 2, 'E5', 0.25, 0.8);
  koto.play(call, S.outro.bar + 4, 2, { vel: 0.8 });
  bell.note(S.outro.end - 1, 'E3', 4, 1);
  bell.note(S.outro.end - 1, 'E5', 4, 0.8);
  monks.play(hold('[E2,B2]', 1), S.outro.end - 1, 1);
  lead.note(S.outro.end - 1, 'E4', 4, 0.8);
  boom.hit(S.outro.end - 1, '', 0.7);

  // ── automation ───────────────────────────────────────────────────────────────────────────────────────────────────
  // the 303's filter draws the road: at every hairpin it opens on the way out and closes on the way back, a little higher each time
  const geo = (from: number, to: number, i: number, n: number): number => from * Math.pow(to / from, i / (n - 1));
  const cut: Array<[number, number, ('exp' | 'step')?]> = [[S.trailhead.bar + 4, 200], [S.trailhead.end, 420, 'exp']];
  const sweep: Array<[number, number, ('exp' | 'step')?]> = [[0, 400], [4, 1100, 'exp'], [8, 400, 'exp']];
  turns.forEach((b, i) => {
    cut.push([b, geo(380, 1000, i, 12), i === 0 ? 'step' : 'exp'], [b + 2, geo(900, 3000, i, 12), 'exp']);
    sweep.push([b, geo(350, 600, i, 12), 'exp'], [b + 2, geo(900, 2400, i, 12), 'exp']);
  });
  cut.push([S.ridge.bar, 1000, 'exp'], [S.ridge.bar, 800, 'step'], [S.ridge.end, 1200, 'exp']);
  cut.push([S.tunnel.bar + 4, 180, 'step'], [S.light.bar, 300, 'exp'], [S.light.end, 1600, 'exp']);
  for (let c = 0; c < 3; c++) cut.push([S.descent.bar + 8 * c, c === 2 ? 2600 : 2200, 'step'], [S.descent.bar + 8 * c + 8, c === 2 ? 1300 : 1000, 'exp']);
  cut.push([S.valley.bar, 1500, 'step'], [S.valley.end, 1800, 'exp'], [S.outro.bar, 1400, 'step'], [S.outro.end - 1, 250, 'exp']);
  acid.auto('cutoff', cut);
  acid.auto('res', [[S.terraceE.bar, 0.84], [S.crest.end, 0.9], [S.ridge.bar, 0.82, 'step'], [S.tunnel.bar, 0.9, 'step'], [S.outro.bar, 0.9], [S.outro.end, 0.8]]);
  acid.auto('decay', [[S.terraceE.bar, 0.15], [S.crest.end, 0.24], [S.ridge.bar, 0.17, 'step'], [S.tunnel.bar, 0.22, 'step'], [S.descent.bar, 0.2, 'step'], [S.outro.end, 0.15]]);
  acid.auto('mix.gain', [[S.trailhead.bar + 4, -15], [S.trailhead.end, -10, 'smooth'], [S.terraceE.bar, -9, 'step'], [S.ridge.bar, -12.5, 'step'], [S.tunnel.bar, -12, 'step'], [S.light.end, -9], [S.descent.bar, -11.5, 'step'], [S.valley.bar, -12.5, 'step'], [S.outro.bar, -9, 'step']]);
  // the monks' overtone sweep follows the same road
  sweep.push([S.ridge.bar, 500, 'exp'], [S.tunnel.bar, 300, 'step'], [S.light.bar, 500, 'exp'], [S.light.end, 2200, 'exp'], [S.outro.end - 1, 500, 'step'], [S.outro.end, 1400, 'exp']);
  monks.auto('cutoff', sweep);
  // the tunnel: low-passes close at its mouth and open towards the light; the reverb grows long and dark
  kick.auto('mix.lp', [[S.tunnel.bar, 20000], [S.tunnel.bar, 220, 'step'], [S.light.bar, 260], [S.light.end - 1, 2500, 'exp'], [S.light.end, 20000, 'step']]);
  kick.auto('mix.gain', [[S.terraceE.bar, -4], [S.terraceA.bar, -3.5], [S.steep.bar, -4], [S.crest.bar, -4], [S.crest.bar, -4.5, 'step'], [S.ridge.bar, -3, 'step'], [S.tunnel.bar, -3], [S.tunnel.bar, -7, 'step'], [S.light.bar, -7], [S.light.end, -4], [S.descent.bar, -3, 'step']]);
  bass.auto('mix.gain', [[S.terraceE.bar, -8], [S.terraceA.bar, -6.5], [S.steep.bar, -7.5], [S.crest.bar, -8], [S.ridge.bar, -5.5, 'step'], [S.tunnel.bar, -5.5], [S.tunnel.bar, -9, 'step'], [S.light.bar, -9], [S.light.end, -6], [S.descent.bar, -5.5, 'step'], [S.outro.bar, -5.5], [S.outro.bar, -6, 'step']]);
  koto.auto('mix.gain', [[S.ridge.bar, -4], [S.ridge.bar, -9, 'step'], [S.light.bar + 4, -16, 'step'], [S.light.end, -8], [S.descent.bar, -6, 'step'], [S.valley.bar, -8, 'step'], [S.outro.bar, -5, 'step']]); // the calls in front, the spinner behind
  bass.auto('mix.lp', [[S.tunnel.bar, 20000], [S.tunnel.bar, 260, 'step'], [S.light.bar, 300], [S.light.end - 0.5, 4000, 'exp'], [S.light.end, 20000, 'step']]);
  lead.auto('mix.lp', [[S.tunnel.bar, 20000], [S.tunnel.bar, 900, 'step'], [S.light.bar, 1100], [S.light.end, 9000, 'exp'], [S.light.end, 20000, 'step']]);
  lead.auto('mix.reverb', [[S.tunnel.bar, 0.22], [S.tunnel.bar, 0.6, 'step'], [S.light.end, 0.3], [S.descent.bar, 0.22, 'step']]);
  wood.auto('mix.reverb', [[S.tunnel.bar, 0.18], [S.tunnel.bar, 0.6, 'step'], [S.descent.bar, 0.18, 'step']]);
  shaker.auto('mix.gain', [[S.light.bar + 4, -30], [S.light.end, -16, 'in'], [S.descent.bar, -16, 'step']]); // the top end returns with the light, not at a switch
  chat.auto('mix.gain', [[S.light.bar + 4, -26], [S.light.end, -13, 'in'], [S.descent.bar, -13, 'step']]);
  wood.auto('mix.gain', [[S.trailhead.bar, -10], [S.terraceE.bar, -13, 'step'], [S.tunnel.bar, -10, 'step'], [S.descent.bar, -13, 'step'], [S.outro.bar + 4, -11, 'step']]);
  wood.auto('mix.delay', [[S.tunnel.bar, 0.1], [S.tunnel.bar, 0.5, 'step'], [S.descent.bar, 0.1, 'step']]);
  s.auto('reverb.time', [[S.tunnel.bar, 3], [S.tunnel.bar, 7, 'step'], [S.light.end - 1, 5], [S.descent.bar, 3, 'step']]);
  s.auto('reverb.highCut', [[S.tunnel.bar, 9000], [S.tunnel.bar, 3200, 'step'], [S.light.end, 8000, 'exp'], [S.descent.bar, 9000, 'step']]);
  // the trailhead: the chanter and the roll arrive from a distance
  lead.auto('cutoff', [[S.trailhead.bar, 480], [S.trailhead.end, 850, 'exp']]);
  bass.auto('mix.hp', [[S.trailhead.bar + 4, 400], [S.trailhead.end, 90, 'exp'], [S.trailhead.end, 20, 'step'], [S.crest.bar, 20], [S.crest.bar, 50, 'step'], [S.crest.bar + 2, 260, 'exp'], [S.ridge.bar, 20, 'step']]);
  monks.auto('mix.gain', [[S.trailhead.bar, -6], [S.terraceE.bar, -7, 'step'], [S.tunnel.bar, -4, 'step'], [S.descent.bar, -7, 'step'], [S.outro.end - 1, -5, 'step']]);
  halo.auto('mix.gain', [[S.terraceA.bar, -18], [S.crest.end, -11], [S.ridge.bar, -8.5, 'step']]);
  halo.auto('fx.gate.depth', [[S.terraceA.bar, 0.6], [S.ridge.bar, 0.8, 'step'], [S.descent.bar, 1, 'step']]);

  // ── mix ──────────────────────────────────────────────────────────────────────────────────────────────────────────
  s.setReverb({ time: 3, return: -9, lowCut: 200 });
  s.setDelay({ time: '1/8.', feedback: 0.38, return: -9 });
  s.setSidechain({ release: 0.1 });
  s.setMaster({ trim: TRIM });
});
