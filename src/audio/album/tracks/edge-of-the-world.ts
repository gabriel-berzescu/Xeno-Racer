/**
 * Edge of the World: the last song of Vol. 2. Melodic dubstep for choirs, horns and the orchestra's great drums: C lydian, 140 BPM in half
 * time, 106 bars, 3:10. Solstice Ring: canyon country on a ring that goes round its star. The sun stands at the zenith and never sets, and
 * far to the east, low on the sky, there is a thin white line: the wall at the rim, a thousand kilometres high.
 *
 * The line. One note, D, is held from the first bar to the last: sopranos on D5 (two groups that breathe in turn, four bars apart, so it
 * never breaks) and a sine an octave over them. It is the ninth of the tonic. Every chord of the song passes under it and gives it another
 * meaning: the ninth of C, the root of D, the fifth of G, the fourth of A minor, the third of B minor. While it sounds, the tonic chord
 * cannot close: every C of the song is a C with its ninth. D has no neighbour a semitone away in C lydian, so nothing rubs against it.
 *
 * The hook is eight bars of long notes on one cell: a long low note, a leap, a step back.
 *   C4 | G4 - F#4 | E4 | D4 . | C4 | D5 - B4 | A4 | G4 .
 * The ground, a fifth up and the lydian fourth on the way down to the ninth and the root of D; the ground again, and a leap of a ninth, C4 to
 * D5: the wall going up, to the pitch of the line. The ninth is the leap, the colour of every tonic chord, and the line. The climb is the
 * same cell a fourth wide, a step higher each time, and then the ninth again:
 *   D4 | G4 - F#4 | E4 | A4 - G4 | F#4 | B4 - A4 | C4 | D5
 *
 * The harmony never leaves the mode, and it is slow: two bars to a chord.
 *   stillness (PEDAL):  C . D/C . C . D/C G/C     the hook's chords over a ground that does not move
 *   the wall (WALL):    C . D . C/E . D/F# C/G    the same chords; the ground climbs under them by step, C D E F# G
 *   the shade (SHADE):  Am . G/B . C . D C/G      the hook heard from the sixth degree; the ground climbs A B C D
 *   the builds (RISE):  G . Am . Bm . Bm .        V vi vii, and vii waits
 *   the climb (CLIMB):  G . Am . Bm . C .         the six-four of the wall's last bar resolves to V, and the ground goes on: G A B C
 * The wall and the climb together are the whole lydian scale in the bass, under one tune. The eighth bar of the wall is C over G and not a
 * G chord: C D C/E D/F# G is IV V IV V I in G major, and the song would be heard in G. No drop and no ending is reached by a dominant that
 * falls to the tonic: the drops and the last chord are reached from B minor, the bass rising a semitone, and where the bass does fall from G
 * to C, inside the drops, the chord over the G is already C.
 *
 * Form (bars): 0 horizon (8: the line, the ground far below, and nothing between; then one horn, far away, calls the two leaps),
 * 8 canyon (16: altos sing the hook over the still ground, a harp climbs ladders of fifths; the horn joins them), 24 rise (8: the build),
 * 32 wall (16: the drop: four horns sing the hook, the ground climbs; the second time altos and a saw lead sing with them),
 * 48 zenith (16: the shade: the far horn, then the altos, over A minor), 64 rise2 (8), 72 summit (24: the hook twice, sopranos climbing
 * the scale over it the second time, then the climb), 96 edge (10: the last chord).
 *
 * The drums of the drop are a film's more than a club's: a half-time kick and snare, and with them the orchestra. Two kettledrums play the
 * ground: every stroke of the song is collected and given to the drum that has its note, or to the one that has been silent longer, which
 * is retuned just before (a step in `timpLo.tune` or `timpHi.tune`, a few bars after its last stroke), so the drums climb the scale with the
 * bass, two eighths of upbeat before every new note. The gran cassa strikes with the kick where the chord changes; the tam-tam is struck a
 * bar before each drop and swells into it; each build ends on a kettledrum roll and one beat in which only the line is heard. Under it the
 * weight of the genre: a sub (folded into E1 to D2), a dark growl on the note the kettledrums play, wobbling in half notes, saws.
 *
 * The ending does not cadence. The climb reaches C from B minor, the tune leaps the ninth and holds it, and the last chord is C with its
 * ninth (the line) and, two bars in, its lydian fourth (F#4 in the choir); the harp climbs seven fifths from C3 to F#6, which are the seven
 * notes of the mode; the far horn leaps once more. Then everything lets go from the bottom up, and the last thing heard is the line.
 *
 * The mix. Voices and horns are dark (a choir note has more than 20 dB less from 1.2 to 3 kHz than below it): every voice has a bell at 2.8 kHz, the
 * saws play the choir's chords as strings in the quiet sections, the harp is plucked hard, and the master has 2.5 dB of high shelf.
 *
 * Harmony check: CLASH=1, 2 and 3 are clean. What keeps them clean: the chords are voiced under the tune with no G over an F# and no C over
 * a B (the hook's F#4 passes over G3, its B4 over C4: major sevenths); the saws have no octave layer; the harp's ladders leave out the notes
 * that would rub (no B under the shade's C4), and its glissando in the builds is D E F# A B, the notes with no semitone against B minor.
 *
 * Probe: ALBUM=1 ONLY=edge-of-the-world SPEC=1 CLASH=1 npx vitest run tests/probes/album-render.test.ts
 */
import { defineTrack, type Pattern } from '../song';
import type { GrowlOpts, SynthOpts } from '../song';

// ── the tunes (one bar per entry, sixteen steps) ──

/** The hook: the ground (C4), a fifth up and the lydian fourth on the way down; the ground again, and the ninth: the wall, up to the line. */
const HOOK = ['C4:16', 'G4:12 F#4:4', 'E4:16', 'D4:12 . . . .', 'C4:16', 'D5:12 B4:4', 'A4:16', 'G4:12 . . . .'];
/** The vowels of the hook when it is sung: each half opens on "oh" and closes on "oo". */
const HOOK_VOWELS = ['oh', 'ah', 'eh', 'ah', 'oo', 'oh', 'ah', 'eh', 'ah', 'oo'];
/** The climb: the cell of the hook (a long low note, a leap, a step back) a fourth wide, a step higher each time; then the ninth, and it stays. */
const CLIMB_TUNE = ['D4:16', 'G4:12 F#4:4', 'E4:16', 'A4:12 G4:4', 'F#4:16', 'B4:12 A4:4', 'C4:16', 'D5:16'];
/** The builds: the same three cells, and the last note struck again and again under the roll; the last beat is the line's alone. */
const RISE_TUNE = ['D4:16', 'G4:12 F#4:4', 'E4:16', 'A4:12 G4:4', 'F#4:16', 'B4:12 A4:4', 'B4:8 B4:8', 'B4:4 B4:4 B4:4 . . . .'];

// ── the harmony: one chord symbol per bar ──

interface Chord {
  /** The choir's three notes. */
  choir: readonly string[];
  /** The saws: the same chord with its bass note under it. */
  saws: readonly string[];
  /** The ground: the note of the growl, the monks and the kettledrums (C2 to D3: the line that climbs). */
  bass: string;
  /** The sub's note (E1 to D2: folded into the octave a sub lives in). */
  sub: string;
  /** The harp: a bar of eighths, fifths stacked on the chord's root and back. */
  harp: string;
}
const LADDER_C = 'C3 G3 D4 A4 E5 A4 D4 G3';
const LADDER_D = 'D3 A3 E4 B4 F#5 B4 E4 A3';
const LADDER_G = 'G2 D3 A3 E4 B4 E4 A3 D3';
const CHORDS: Record<string, Chord> = {
  C: { choir: ['G3', 'C4', 'E4'], saws: ['C3', 'G3', 'C4', 'E4'], bass: 'C2', sub: 'C2', harp: LADDER_C },
  'C^': { choir: ['G3', 'C4', 'E4'], saws: ['C3', 'G3', 'C4', 'E4'], bass: 'C3', sub: 'C2', harp: LADDER_C }, // the C at the top of a climb
  'D/C': { choir: ['A3', 'D4', 'F#4'], saws: ['C3', 'A3', 'D4', 'F#4'], bass: 'C2', sub: 'C2', harp: LADDER_D },
  'G/C': { choir: ['G3', 'B3', 'D4'], saws: ['C3', 'G3', 'B3', 'D4'], bass: 'C2', sub: 'C2', harp: LADDER_G },
  D: { choir: ['A3', 'D4', 'F#4'], saws: ['D3', 'A3', 'D4', 'F#4'], bass: 'D2', sub: 'D2', harp: LADDER_D },
  'D^': { choir: ['A3', 'D4', 'F#4'], saws: ['D3', 'A3', 'D4', 'F#4'], bass: 'D3', sub: 'D2', harp: LADDER_D },
  'C/E': { choir: ['G3', 'C4', 'E4'], saws: ['E3', 'G3', 'C4', 'E4'], bass: 'E2', sub: 'E1', harp: LADDER_C },
  'D/F#': { choir: ['A3', 'D4', 'F#4'], saws: ['F#3', 'A3', 'D4', 'F#4'], bass: 'F#2', sub: 'F#1', harp: LADDER_D },
  'C/G': { choir: ['G3', 'C4', 'E4'], saws: ['G3', 'C4', 'E4', 'G4'], bass: 'G2', sub: 'G1', harp: LADDER_C }, // the ground reaches G, the chord is home
  G: { choir: ['G3', 'B3', 'D4'], saws: ['D3', 'G3', 'B3', 'D4'], bass: 'G2', sub: 'G1', harp: LADDER_G },
  Am: { choir: ['A3', 'C4', 'E4'], saws: ['E3', 'A3', 'C4', 'E4'], bass: 'A2', sub: 'A1', harp: 'A2 E3 A3 D4 E4 D4 A3 E3' },
  Bm: { choir: ['B3', 'D4', 'F#4'], saws: ['F#3', 'B3', 'D4', 'F#4'], bass: 'B2', sub: 'B1', harp: 'B2 F#3 B3 D4 F#4 D4 B3 F#3' },
  'G/B': { choir: ['G3', 'B3', 'D4'], saws: ['D3', 'G3', 'B3', 'D4'], bass: 'B2', sub: 'B1', harp: LADDER_G },
};
/** Stillness: the chords of the hook over a ground that does not move. */
const PEDAL = ['C', 'C', 'D/C', 'D/C', 'C', 'C', 'D/C', 'G/C'];
/**
 * The wall: the same chords, and the ground climbs under them by step: C D E F# G. The last bar is C over G, not G: with a G chord there
 * the eight bars are IV V IV V I in G major, and the song would be heard in G. Over G the tonic chord is a six-four that the climb resolves.
 */
const WALL = ['C', 'C', 'D', 'D', 'C/E', 'C/E', 'D/F#', 'C/G'];
/** The shade: the hook heard from the sixth degree, the ground climbing A B C D. */
const SHADE = ['Am', 'Am', 'G/B', 'G/B', 'C^', 'C^', 'D^', 'C/G'];
/** The builds: G A B, and B waits. */
const RISE = ['G', 'G', 'Am', 'Am', 'Bm', 'Bm', 'Bm', 'Bm'];
/** The climb: G A B C: with the wall before it, the whole lydian scale under one tune. */
const CLIMB = ['G', 'G', 'Am', 'Am', 'Bm', 'Bm', 'C^', 'C^'];

// ── patches ──

/** The white of the line: a sine two octaves over middle D with a breath of its octave, slow to come and slow to go. */
const GLASS: SynthOpts = {
  layers: [
    { wave: 'sine', level: 1 },
    { wave: 'sine', octave: 1, level: 0.25 },
    { wave: 'tri', unison: 2, detune: 1, level: 0.12 },
  ],
  filter: 'off', attack: 1.4, decay: 1, sustain: 1, release: 2.8, vibDepth: 4, vibRate: 4.6, vibDelay: 1.2, unisonDetune: 7, spread: 0.9, velAmp: 0.2,
};
/** The saws of the drops: seven wide saws to a note and no octave layer (the octave over a chord's G or C would rub against the hook's F# and B). */
const SAWS: SynthOpts = { preset: 'supersaw-chord', layers: [{ wave: 'saw', unison: 7, detune: 1 }], unisonDetune: 24, cutoff: 6500, drive: 3, attack: 0.02, release: 0.5 };
/** The ground: a dark growl on "O", a slow wobble, each note opening a little as it starts; its sub is the sub channel's. */
const GROUND: GrowlOpts = {
  preset: 'dubstep-growl', sub: 0, cutoff: 300, res: 0.4, lfoRate: 0.5, lfoPhase: 0.75, lfoDepth: 2.5, lfoFm: 1.6, lfoVowel: 0.8, vowel: 3, formant: 0.6,
  fmMix: 0.5, fmIndex: 3, drive: 16, fold: 0.22, clip: 7, tone: 7000, envAmt: 1.2, envDecay: 0.2, release: 0.08, width: 0.5,
};

export default defineTrack({ id: 'edge-of-the-world', title: 'Edge of the World', genre: 'Melodic dubstep', bpm: 140, bars: 106, tail: 8, album: 2, side: 'B', track: 10 }, (s) => {
  s.key('C', 'lydian');
  const S = s.sections({ horizon: 8, canyon: 16, rise: 8, wall: 16, zenith: 16, rise2: 8, summit: 24, edge: 10 });

  // ── the mix ──
  s.setReverb({ time: 4.2, damp: 0.45, preDelay: 0.03, return: -9, lowCut: 220, highCut: 8000, width: 1.2 }); // a hall the size of a canyon
  s.setDelay({ time: 1.5, feedback: 0.3, return: -11, tone: 3500 }); // a dotted quarter: the far horn's echo
  s.setSidechain({ release: 0.3, curve: 1.4 });
  s.setMaster({ trim: 3.6, highShelf: 2.5 });

  // the drums: a half-time kit, and the orchestra's percussion on two channels (the kettledrums, and everything else)
  const kick = s.kick({ preset: 'punchy-kick', pitch: 50, decay: 0.42, tail: 0.22, drive: 10 }, { gain: -4 });
  const snare = s.snare({ preset: 'heavy-snare', noiseDecay: 0.26 }, { gain: -5, reverb: 0.3 });
  const clap = s.clap('big-clap', { gain: -11, reverb: 0.3, pan: 0.08 });
  const hat = s.hat('closed-hat', { gain: -7, pan: 0.15 });
  const timp = s.worldKit({ preset: 'orchestral', timpLoNote: 'C2', timpHiNote: 'G2' }, { name: 'timp', gain: -4, reverb: 0.3, hp: 50, duck: 0.3 });
  const orch = s.worldKit({ preset: 'orchestral', 'tamtam.decay': 0.6, 'granCassa.decay': 0.6 }, { name: 'orch', gain: -7, reverb: 0.3 });
  const swell = s.cymbal('reverse-crash', { name: 'swell', gain: -13 });
  const boom = s.impact('impact-deep', { name: 'boom', gain: -7, reverb: 0.3 });
  const riser = s.riser('riser-dark', { name: 'riser', gain: -18 });
  const down = s.riser('downlifter', { name: 'down', gain: -16, reverb: 0.3 });

  // the ground
  const sub = s.sub('sub-sine', { gain: -8, duck: 0.9 });
  const growl = s.growl(GROUND, { name: 'growl', gain: -5, duck: 0.7, hp: 60 });
  const saws = s.synth(SAWS, { name: 'saws', gain: -5.5, duck: 0.8, reverb: 0.25, hp: 140, width: 1.2 });
  const lead = s.synth({ preset: 'supersaw-lead', glideMode: 'fingered' }, { name: 'lead', gain: -10, reverb: 0.3, delay: 0.15, duck: 0.25 });
  const harp = s.pluck({ preset: 'harp', brightness: 0.75, hardness: 0.9 }, { name: 'harp', gain: -6, reverb: 0.3, hp: 80 }); // a harder finger: the ladders are the light in the quiet places

  // the voices. A formant voice has little above 1.2 kHz: a bell at 2.8 kHz and a shelf give the vowels back (as in Twelve Cylinders)
  const FORMANT = { eqMid: 6, eqMidFreq: 2800, eqMidQ: 0.8, eqHigh: 4, eqHighFreq: 5500 } as const;
  const line = s.voice({ preset: 'choir-high', attack: 0.6, release: 1.8, vibDepth: 5, tension: 0.7 }, { name: 'line', gain: -9, reverb: 0.45, ...FORMANT });
  const glass = s.synth(GLASS, { name: 'glass', gain: -22, reverb: 0.5 });
  const choir = s.voice({ preset: 'choir-aah', attack: 0.4, release: 0.9 }, { name: 'choir', gain: -9, reverb: 0.35, duck: 0.3, ...FORMANT });
  const monks = s.voice({ preset: 'monks', attack: 0.35, release: 0.8 }, { name: 'monks', gain: -9, reverb: 0.3, duck: 0.3, eqMid: 4, eqMidFreq: 2600, eqMidQ: 0.8 });
  const anthem = s.voice({ preset: 'choir-aah', singers: 6, attack: 0.12, release: 0.5, ensemble: 14, tension: 0.8, scoop: 0.3, formantShift: 1.5 }, { name: 'anthem', gain: -6, reverb: 0.3, ...FORMANT });
  const angels = s.voice({ preset: 'choir-high', attack: 0.3, release: 1, tension: 0.7 }, { name: 'angels', gain: -7, reverb: 0.4, ...FORMANT });
  // the horns: four in unison for the theme, and one far away
  const horns = s.brass('horns-epic', { name: 'horns', gain: -3, reverb: 0.3, hp: 120 });
  const far = s.brass({ preset: 'french-horn', bright: 1.3 }, { name: 'far', gain: -4, reverb: 0.45, delay: 0.18 });

  // ── helpers ──
  const rows = (r: readonly string[]): string => r.join(' | ');
  const chord = (name: string): Chord => {
    const c = CHORDS[name];
    if (!c) throw new Error(`edge-of-the-world: the chord "${name}" is not in the table`);
    return c;
  };
  /** One strike for every run of bars on one chord symbol, let go `gap` beats before the next. */
  const held = (names: readonly string[], pick: (c: Chord) => readonly string[], vel = 0.8, gap = 0.3): Pattern => {
    const b = s.pattern(names.length);
    for (let i = 0; i < names.length; ) {
      let n = 1;
      while (i + n < names.length && names[i + n] === names[i]) n++;
      b.chord(i * 4, [...pick(chord(names[i]))], n * 4 - gap, vel);
      i += n;
    }
    return b.done();
  };
  /** The chords struck on a rhythm, the same in every bar (x strikes, - holds, . rests). */
  const struck = (names: readonly string[], pick: (c: Chord) => readonly string[], rhythm: string, vel = 0.8): Pattern => {
    const b = s.pattern(names.length);
    names.forEach((name, bar) => {
      for (let i = 0; i < 16; i++) {
        if (rhythm[i] !== 'x') continue;
        let n = 1;
        while (i + n < 16 && rhythm[i + n] === '-') n++;
        b.chord(bar * 4 + i / 4, [...pick(chord(name))], n / 4 - 0.06, vel);
      }
    });
    return b.done();
  };
  /** The harp's ladders, a bar of eighths to a chord (or the ladder twice in sixteenths). */
  const ladders = (names: readonly string[], twice = false): Pattern =>
    s.notes(rows(names.map((n) => (twice ? `${chord(n).harp} ${chord(n).harp}` : chord(n).harp))), { res: twice ? 4 : 2 });
  /** The growl: per bar a letter. h: held three beats and a push into the next bar; t: two beats, the rest is the theme's; a: two beats and an answer up the fifth and the octave; w: the whole bar. */
  const ground = (names: readonly string[], kinds: string): Pattern => {
    const b = s.pattern(names.length);
    names.forEach((name, i) => {
      const r = s.note(chord(name).bass);
      const t = i * 4;
      const k = kinds[i];
      if (k === 'h') b.note(t, r, 2.9, 0.9).note(t + 3.5, r, 0.45, 0.8);
      else if (k === 't') b.note(t, r, 1.9, 0.9);
      else if (k === 'a') b.note(t, r, 1.9, 0.9).note(t + 2.5, r, 0.45, 0.8).note(t + 3, r + 7, 0.45, 0.85).note(t + 3.5, r + 12, 0.45, 0.9);
      else if (k === 'w') b.note(t, r, 3.9, 0.9);
    });
    return b.done();
  };
  /** A tune with a vowel on every note, in order. */
  const sung = (tune: readonly string[], vowels: readonly string[]): Pattern => {
    let i = 0;
    const text = rows(tune).replace(/[A-G]#?\d/g, (n) => `${n}{${vowels[i++ % vowels.length]}}`);
    return s.notes(text);
  };

  // the kettledrums: every stroke is collected here and given to one of the two drums at the end (a timpanist retunes the drum that is free)
  const strokes: { bar: number; n: number; v: number }[] = [];
  /** A stroke on the chord's bass note, with two eighths of upbeat on the same drum. */
  const timpTo = (bar: number, name: string, v = 0.9, pickups = true): void => {
    const n = s.note(chord(name).bass);
    if (pickups) strokes.push({ bar: bar - 0.25, n, v: v * 0.55 }, { bar: bar - 0.125, n, v: v * 0.7 });
    strokes.push({ bar, n, v });
  };
  /** A roll in sixteenth triplets (14 strokes a second). */
  const timpRoll = (from: number, to: number, name: string, v0: number, v1: number): void => {
    const n = s.note(chord(name).bass);
    const count = Math.round((to - from) * 24);
    for (let i = 0; i < count; i++) strokes.push({ bar: from + i / 24, n, v: v0 + ((v1 - v0) * i) / Math.max(1, count - 1) });
  };

  // ── the tunes as patterns ──
  const hook = s.notes(rows(HOOK));
  const hookHorns = s.notes(rows(HOOK.map((r) => r.replace(/^(G4|D5)/, '$1!')))); // the top of each leap is accented
  const hookFar = s.notes(rows(HOOK.map((r) => r.replace(/ (F#4|B4)/, ' $1~')))); // one horn slurs the step back
  const hookSung = sung(HOOK, HOOK_VOWELS);
  const climbTune = s.notes(rows(CLIMB_TUNE));
  const climbHorns = s.notes(rows(CLIMB_TUNE.map((r) => r.replace(/^(G4|A4|B4|D5)/, '$1!'))));
  const climbSung = sung(CLIMB_TUNE, ['oh', 'ah', 'eh']);
  const riseTune = s.notes(rows(RISE_TUNE));
  const riseSung = sung(RISE_TUNE.slice(0, 6), ['oh', 'ah', 'eh']);

  // ── the line: D5, from the first bar to the last. Two groups of sopranos breathe in turn, four bars apart, so it never breaks ──
  const END = s.bars - 0.5;
  for (let b = 0; b < END; b += 4) {
    const len = Math.min(8.25, END - b);
    line.note(b, 'D5', len * 4, 0.8);
    glass.note(b, 'D6', len * 4, 0.7);
  }

  // ── horizon (0-8): the line, the ground far below, and at first nothing between; one horn, far away, calls the hook's two leaps ──
  const H = S.horizon;
  orch.hit(H.bar, 'tamtam', 0.55);
  orch.hit(H.bar, 'granCassa', 0.6);
  monks.note(H.bar, 'C2', 31.5, 0.7);
  monks.note(H.bar, 'G2', 31.5, 0.7);
  sub.note(H.bar, 'C2', 31.5, 0.7);
  far.play(s.notes('C4:16 | G4:12 F#4~:4 | E4:16 | D4:12 . . . . | C4:16 | D5:16'), H.bar + 1, 6);
  choir.play(held(['D/C', 'D/C', 'C', 'C', 'C'], (c) => c.choir, 0.6), H.bar + 3, 5);
  harp.play(ladders(['D/C']), H.bar + 4, 1, { vel: 0.6 });
  harp.play(s.notes('C3 G3 D4 A4 E5 B5 F#6 .', { res: 2 }), H.bar + 7, 1, { vel: 0.8 }); // the whole ladder: seven fifths are the lydian scale
  timpRoll(H.bar + 7, H.end, 'C', 0.2, 0.6);

  // ── canyon (8-24): the hook, sung, over the ground that does not move; the beat comes in, slow ──
  const C = S.canyon;
  for (const [k, at] of [C.bar, C.bar + 8].entries()) {
    choir.play(held(PEDAL, (c) => c.choir, 0.75), at, 8);
    saws.play(held(PEDAL, (c) => c.saws, 0.6), at, 8); // the saws as strings: a slow bow, half closed
    harp.play(ladders(PEDAL), at, 8, { vel: 0.8 });
    monks.note(at, 'C2', 31.5, 0.75);
    monks.note(at, 'G2', 31.5, 0.75);
    sub.note(at, 'C2', 31.7, 0.8);
    anthem.play(hookSung, at, 8, { vel: k ? 0.85 : 0.75 });
    timpTo(at, 'C', 0.7, false);
    timpTo(at + 4, 'C', 0.6);
    orch.hit(at, 'granCassa', 0.6);
  }
  far.play(hookFar, C.bar + 8, 8, { vel: 0.85 }); // the horn joins the singers
  kick.play(s.hits('X...............'), C.bar, 8, { vel: 0.75 });
  kick.play(s.hits('X.........x.....'), C.bar + 8, 8, { vel: 0.8 });
  snare.play(s.hits('........x.......'), C.bar + 8, 8, { vel: 0.55 });
  hat.play(s.hits('x.x.x.x.x.x.x.x.'), C.bar + 8, 8, { vel: 0.65 });
  orch.hit(C.bar + 8, 'piatti', 0.35);

  // ── a build: the three cells climb over G, A minor, B minor; the kettledrums roll; then one beat for the line alone ──
  const build = (at: number, big: boolean): void => {
    const stop = 7.75;
    choir.play(held(RISE, (c) => c.choir, 0.8), at, stop);
    monks.play(held(RISE, (c) => [c.bass], 0.8), at, stop);
    saws.play(held(RISE, (c) => c.saws, 0.7), at, stop);
    saws.auto('cutoff', [[at, 900], [at + stop, 4500, 'exp'], [at + 8, saws.param('cutoff'), 'step']]);
    saws.auto('mix.hp', [[at, 140], [at + stop, 600, 'exp'], [at + 8, 140, 'step']]);
    horns.play(riseTune, at, stop, { vel: big ? 1 : 0.9 });
    anthem.play(riseSung, at, 6, { vel: 0.85 }); // the altos sing the three cells and leave the last two bars to the horns and the roll
    if (big) {
      lead.play(riseTune, at, stop, { transpose: 12, vel: 0.8 });
      lead.auto('cutoff', [[at, 1200], [at + stop, 6000, 'exp'], [at + 8, lead.param('cutoff'), 'step']]);
    }
    harp.play(ladders(RISE.slice(0, 4)), at, 4, { vel: 0.75 });
    harp.play(ladders(RISE.slice(4, 7), true), at + 4, 3, { vel: 0.7 });
    // a glissando on the last beat but one: D E F# A B, the notes that have no semitone against B minor
    const gliss = s.pattern(1);
    ['D4', 'E4', 'F#4', 'A4', 'B4', 'D5', 'E5', 'F#5'].forEach((n, i) => gliss.note(2 + i / 8, n, 0.12, 0.5 + i * 0.05));
    harp.play(gliss.done(), at + 7, 1);
    kick.play(s.hits('X...............'), at, 4, { vel: 0.7 });
    snare.play(s.hits('........x.......'), at, 4, { vel: 0.5 });
    hat.play(s.hits('x.x.x.x.x.x.x.x.'), at, 6, { vel: 0.5 });
    timpTo(at, 'G', 0.7);
    timpTo(at + 2, 'Am', 0.75);
    timpTo(at + 4, 'Bm', 0.8);
    for (let i = 1; i < 8; i++) strokes.push({ bar: at + 4 + i / 4, n: s.note('B2'), v: 0.4 + i * 0.04 }); // quarters on B
    timpRoll(at + 6, at + stop, 'Bm', 0.25, 0.7);
    orch.play(s.drums({ snare: '1.2.3.4.5.6.7.8.|223344556677....' }), at + 6, 2, { vel: big ? 0.55 : 0.45 });
    orch.hit(at + 7, 'tamtam', big ? 0.65 : 0.55); // struck a bar early: it swells into the drop
    riser.hit(at + 4, '', big ? 1 : 0.8, 0, 15);
    swell.note(at + 6.75, 'A3', 4, 0.8);
  };

  // ── a pass of the drop: eight bars of the hook over the wall ──
  const pass = (at: number, o: { first?: boolean; stabs?: boolean; kicks: string; hats: string; hatVel: number; kinds: string; altos: boolean; lead: 0 | 1 | 2; angels: boolean }): void => {
    choir.play(held(WALL, (c) => c.choir), at, 8);
    saws.play(o.stabs ? struck(WALL, (c) => c.saws, 'x-----x-----x---') : held(WALL, (c) => c.saws), at, 8); // held, or three slow strikes to the bar
    monks.play(held(WALL, (c) => [c.bass]), at, 8);
    sub.play(held(WALL, (c) => [c.sub], 0.9, 0.15), at, 8);
    growl.play(ground(WALL, o.kinds), at, 8);
    growl.auto('lfoRate', [[at, 0.5], [at + 3.5, 1, 'step'], [at + 3.75, 2, 'step'], [at + 4, 0.5, 'step'], [at + 7.5, 1, 'step'], [at + 7.75, 2, 'step'], [at + 8, 0.5, 'step']]);
    harp.play(ladders(WALL), at, 8, { vel: 0.75 });
    horns.play(hookHorns, at, 8);
    if (o.altos) anthem.play(hookSung, at, 8);
    if (o.lead) lead.play(hook, at, 8, { transpose: o.lead === 2 ? 12 : 0 });
    if (o.angels) angels.play(s.notes('E5:30 . . F#5:30 . . G5:30 . . A5:15 . B5:14 . .'), at, 8);
    kick.play(s.hits(o.kicks), at, 8);
    snare.play(s.hits('........X.......'), at, 8);
    clap.play(s.hits('........X.......'), at, 8);
    orch.play(s.drums({ snare: '........x.......' }), at, 8, { vel: 0.7 });
    hat.play(s.hits(o.hats), at, 8, { vel: o.hatVel });
    snare.play(s.hits('............x.xX'), at + 7, 1, { vel: 0.7 });
    WALL.forEach((name, i) => {
      if (i > 0 && WALL[i - 1] === name) return;
      timpTo(at + i, name, i === 0 ? 1 : 0.85, !(i === 0 && o.first)); // no upbeat in the beat of silence before a drop
      orch.hit(at + i, 'granCassa', i === 0 ? 1 : 0.8);
    });
    orch.hit(at, 'piatti', 0.9);
  };
  const KICK_A = 'X.........x.....|X.....x.........';
  const KICK_B = 'X.....x...x.....|X.........x...x.';

  build(S.rise.bar, false);

  // ── wall (32-48): the drop. The ground climbs; four horns sing the hook; the second time the altos and a saw lead sing with them ──
  const W = S.wall;
  boom.hit(W.bar, '', 1);
  pass(W.bar, { first: true, kicks: KICK_A, hats: 'x.x.x.x.x.x.x.x.', hatVel: 0.6, kinds: 'hthahtha', altos: false, lead: 0, angels: false });
  pass(W.bar + 8, { kicks: KICK_A, hats: 'x.xgx.xgx.xgx.xg', hatVel: 0.7, kinds: 'hthahtha', altos: true, lead: 1, angels: false });

  // ── zenith (48-64): the shade. The hook from the sixth degree: the far horn, then the altos; the ground climbs A B C D, quietly ──
  const Z = S.zenith;
  down.hit(Z.bar, '', 1, 0, 8);
  orch.hit(Z.bar, 'granCassa', 0.8);
  orch.hit(Z.bar, 'tamtam', 0.5);
  choir.play(held(SHADE, (c) => c.choir, 0.7), Z.bar, 16);
  saws.play(held(SHADE, (c) => c.saws, 0.6), Z.bar, 16);
  monks.play(held(SHADE, (c) => [c.bass], 0.75), Z.bar, 16);
  harp.play(ladders(SHADE), Z.bar, 16, { vel: 0.8 });
  far.play(hookFar, Z.bar, 8, { vel: 0.9 });
  anthem.play(hookSung, Z.bar + 8, 8, { vel: 0.85 });
  horns.play(hook, Z.bar + 8, 8, { vel: 0.7 });
  sub.play(held(SHADE, (c) => [c.sub], 0.8, 0.15), Z.bar + 8, 8);
  kick.play(s.hits('X...............'), Z.bar + 8, 4, { vel: 0.75 });
  kick.play(s.hits('X.........x.....'), Z.bar + 12, 4, { vel: 0.8 });
  snare.play(s.hits('........x.......'), Z.bar + 12, 4, { vel: 0.55 });
  hat.play(s.hits('x.x.x.x.x.x.x.x.'), Z.bar + 12, 4, { vel: 0.5 });
  SHADE.forEach((name, i) => {
    if (i > 0 && SHADE[i - 1] === name) return;
    if (i > 0) timpTo(Z.bar + i, name, 0.45, false);
    timpTo(Z.bar + 8 + i, name, 0.65, i > 0);
  });

  build(S.rise2.bar, true);

  // ── summit (72-96): the hook twice more (sopranos over it the second time, the lead an octave up), then the climb: the ground goes on
  //    past G for the first time under full power, A, B, C, and the tune ends on the ninth ──
  const U = S.summit;
  boom.hit(U.bar, '', 1);
  pass(U.bar, { first: true, kicks: KICK_A, hats: 'x.xgx.xgx.xgx.xg', hatVel: 0.7, kinds: 'hthahtha', altos: true, lead: 1, angels: false });
  pass(U.bar + 8, { stabs: true, kicks: KICK_B, hats: 'x.xgx.xgx.xgx.xg', hatVel: 0.75, kinds: 'hthahtha', altos: true, lead: 2, angels: true });
  {
    const at = U.bar + 16;
    choir.play(held(CLIMB, (c) => c.choir), at, 8);
    saws.play(held(CLIMB, (c) => c.saws), at, 8);
    monks.play(held(CLIMB, (c) => [c.bass]), at, 8);
    sub.play(held(CLIMB, (c) => [c.sub], 0.9, 0.15), at, 8);
    growl.play(ground(CLIMB, 'hahahaww'), at, 8);
    harp.play(ladders(CLIMB), at, 8, { vel: 0.75 });
    horns.play(climbHorns, at, 7);
    anthem.play(climbSung, at, 7);
    lead.play(climbTune, at, 7, { transpose: 12 });
    angels.play(s.notes('B5:30 . . C6:30 . . B5:30 . . C6:15 .'), at, 7);
    // the ninth: everyone who has the tune leaps to D and holds it over the bar line, into the last chord
    horns.note(at + 7, 'D5', 6, 1);
    anthem.note(at + 7, 'D5', 6, 0.9);
    lead.note(at + 7, 'D6', 6, 0.8);
    angels.note(at + 7, 'D6', 6, 0.85);
    kick.play(s.hits(KICK_B), at, 7);
    kick.play(s.hits('X...X...X...X...'), at + 7, 1); // four blows under the held note
    snare.play(s.hits('........X.......'), at, 7);
    clap.play(s.hits('........X.......'), at, 7);
    orch.play(s.drums({ snare: '........x.......' }), at, 6, { vel: 0.7 });
    orch.play(s.drums({ snare: '1.2.3.4.5.6.7.8.|2233445566778899' }), at + 6, 2, { vel: 0.7 });
    hat.play(s.hits('x.xgx.xgx.xgx.xg'), at, 7, { vel: 0.75 });
    CLIMB.forEach((name, i) => {
      if (i > 0 && CLIMB[i - 1] === name) return;
      timpTo(at + i, name, 0.95);
      orch.hit(at + i, 'granCassa', 0.9);
    });
    orch.hit(at, 'piatti', 0.9);
    orch.hit(at + 6, 'piatti', 0.8);
    orch.hit(at + 7, 'granCassa', 0.8);
    orch.hit(at + 7.5, 'granCassa', 0.9);
    timpRoll(at + 7, at + 8, 'C^', 0.4, 1);
    swell.note(at + 7, 'A3', 4, 1);
  }

  // ── edge (96-106): the last chord. C with its ninth (the line) and, two bars in, its lydian fourth; the harp climbs the ladder of
  //    fifths to F#; the far horn leaps once more; then everything lets go from the bottom up, and the line is alone ──
  const E = S.edge;
  boom.hit(E.bar, '', 1);
  kick.hit(E.bar, '', 1);
  orch.hit(E.bar, 'granCassa', 1);
  orch.hit(E.bar, 'piatti', 1);
  orch.hit(E.bar, 'tamtam', 1);
  timpTo(E.bar, 'C', 1, false);
  kick.hit(E.bar + 2, '', 0.7);
  orch.hit(E.bar + 2, 'granCassa', 0.7);
  timpTo(E.bar + 2, 'C', 0.55, false);
  orch.hit(E.bar + 4, 'granCassa', 0.5);
  timpTo(E.bar + 4, 'C', 0.35, false);
  saws.play(s.notes('[C3,G3,D4,E4]:64'), E.bar, 4);
  sub.note(E.bar, 'C2', 16, 0.9);
  growl.note(E.bar, 'C2', 8, 0.9);
  monks.note(E.bar, 'C2', 24, 0.8);
  monks.note(E.bar, 'G2', 24, 0.8);
  choir.play(s.notes('[G3,C4,E4]:104'), E.bar, 6.5);
  choir.note(E.bar + 2, 'F#4', 20, 0.75); // the lydian fourth comes into the chord
  harp.play(ladders(['C', 'C']), E.bar, 2, { vel: 0.8 });
  const sevenFifths = s.notes('C3 . G3 . D4 . A4 . | E5 . B5 . F#6 . . .', { res: 2 });
  harp.play(sevenFifths, E.bar + 2, 2, { vel: 0.85 });
  far.play(s.notes('C4:16 | D5:14 . .'), E.bar + 4, 2, { vel: 0.85 });
  harp.play(sevenFifths, E.bar + 6, 2, { vel: 0.65 });

  // ── the kettledrums: two drums; a stroke goes to the drum that has its note, or to the one that has been silent longer, retuned ──
  {
    const drums = [
      { part: 'timpLo', base: s.note('C2'), note: s.note('C2'), last: -99, pts: [] as [number, number, 'step'][] },
      { part: 'timpHi', base: s.note('G2'), note: s.note('G2'), last: -99, pts: [] as [number, number, 'step'][] },
    ];
    strokes.sort((a, b) => a.bar - b.bar);
    for (const st of strokes) {
      const can = drums.filter((x) => Math.abs(st.n - x.base) <= 12); // a drum's head tunes an octave either way
      const d = can.find((x) => x.note === st.n) ?? can.sort((a, b) => a.last - b.last)[0];
      if (d.note !== st.n) {
        d.pts.push([Math.max(0, st.bar - 1 / 64), st.n - d.base, 'step']);
        d.note = st.n;
      }
      timp.hit(st.bar, d.part, Math.min(1, st.v));
      d.last = st.bar;
    }
    for (const d of drums) if (d.pts.length) timp.auto(`${d.part}.tune`, d.pts);
  }

  // ── automation ──
  // the line: a far "oo" that opens to "ah" with the drops, and is louder where there is more under it
  line.auto('vowel', [[0, 0.3], [C.bar, 0.8], [W.bar - 0.25, 1.2], [W.bar, 2, 'step'], [Z.bar, 0.8, 'step'], [U.bar - 0.25, 1.2], [U.bar, 2, 'step'], [E.bar + 4, 2], [E.end, 0.4]]);
  line.auto('mix.gain', [[0, -11], [W.bar - 0.25, -11], [W.bar, -7, 'step'], [Z.bar, -11, 'step'], [U.bar - 0.25, -11], [U.bar, -7, 'step'], [E.bar + 4, -8], [E.end, -6]]);
  glass.auto('mix.gain', [[0, -22], [W.bar, -19, 'step'], [Z.bar, -22, 'step'], [U.bar, -19, 'step'], [E.bar + 4, -20]]);
  // the choir: "oo" in the stillness, "ah" in the drops, and it opens through each build
  choir.auto('vowel', [[0, 0.5], [S.rise.bar, 0.6], [W.bar - 0.25, 2], [Z.bar, 0.7, 'step'], [S.rise2.bar, 0.8], [U.bar - 0.25, 2], [E.bar + 3, 2], [E.end - 3, 0.5]]);
  choir.auto('mix.gain', [[0, -12], [C.bar, -11], [S.rise.bar, -11], [W.bar - 0.25, -8.5], [W.bar, -8, 'step'], [Z.bar, -11, 'step'], [S.rise2.bar, -10], [U.bar - 0.25, -8.5], [U.bar, -8, 'step'], [E.bar + 2, -8], [E.end - 3, -16]]);
  monks.auto('mix.gain', [[0, -10], [W.bar, -8, 'step'], [Z.bar, -9, 'step'], [U.bar, -8, 'step'], [E.bar + 2, -9], [E.bar + 6, -18]]);
  // the altos: behind the far horn in the stillness, with the horns in the drops
  anthem.auto('mix.gain', [[0, -6], [C.bar + 8, -7, 'step'], [S.rise.bar, -8, 'step'], [W.bar, -6, 'step'], [Z.bar, -6, 'step'], [S.rise2.bar, -8, 'step'], [U.bar, -6, 'step']]);
  // the horns: they swell in the builds and in the shade, and speak in the drops
  for (const [bar, loud] of [[S.rise.bar, false], [W.bar, true], [Z.bar, false], [U.bar, true]] as const) {
    horns.set('attack', loud ? 0.1 : 0.3, bar);
    horns.set('bright', loud ? 1.6 : 1.1, bar);
  }
  horns.auto('mix.gain', [[0, -9], [S.rise.bar, -9], [W.bar - 0.25, -4], [W.bar, -2, 'step'], [Z.bar, -9, 'step'], [S.rise2.bar, -8], [U.bar - 0.25, -4], [U.bar, -2, 'step']]);
  // the lead: under the horns in unison, beside them an octave up
  lead.auto('mix.gain', [[0, -8], [S.rise2.bar, -15, 'step'], [U.bar, -8, 'step'], [U.bar + 8, -6, 'step']]);
  // the low end: the sub is a far ground until the wall
  sub.auto('mix.gain', [[0, -15], [W.bar, -8, 'step'], [Z.bar, -13, 'step'], [U.bar, -8, 'step'], [E.bar + 1, -8], [E.bar + 4, -20]]);
  growl.auto('mix.gain', [[E.bar, -5], [E.bar + 2, -16]]);
  growl.auto('cutoff', [[E.bar, 300], [E.bar + 2, 120, 'exp']]);
  // the saws: strings in the stillness (a slow attack, the filter half closed), a wall in the drops
  for (const [bar, wall] of [[0, false], [S.rise.bar, false], [W.bar, true], [Z.bar, false], [U.bar, true]] as const) saws.set('attack', wall ? 0.02 : 0.5, bar);
  saws.set('cutoff', 2200, 0);
  saws.set('cutoff', 2200, Z.bar);
  saws.auto('mix.duck', [[0, 0.3], [W.bar, 0.8, 'step'], [Z.bar, 0.3, 'step'], [U.bar, 0.8, 'step']]); // strings do not pump
  saws.auto('mix.gain', [[0, -15], [S.rise.bar, -11], [W.bar - 0.25, -7], [W.bar, -5.5, 'step'], [Z.bar, -15, 'step'], [S.rise2.bar, -11], [U.bar - 0.25, -7], [U.bar, -5.5, 'step'], [E.bar, -5.5], [E.bar + 4, -20]]);
  saws.auto('cutoff', [[E.bar, saws.param('cutoff')], [E.bar + 4, 500, 'exp']]);
  // the harp is close in the stillness and far in the drops
  harp.auto('mix.gain', [[0, -4], [S.rise.bar, -6, 'step'], [W.bar, -8, 'step'], [Z.bar, -4, 'step'], [S.rise2.bar, -6, 'step'], [U.bar, -8, 'step'], [E.bar, -4, 'step']]);
  // the kick is a heartbeat in the stillness and a kick in the drops
  kick.auto('mix.gain', [[0, -9], [W.bar, -4, 'step'], [Z.bar, -9, 'step'], [U.bar, -4, 'step']]);
});
