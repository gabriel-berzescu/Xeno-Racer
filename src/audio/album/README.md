# Xeno-Racer album engine: the composer's guide

The album is Xeno-Racer's own race music: instrumental, composed in code, synthesised sample by sample. No samples, no network,
no Web Audio. A track is one TypeScript file in `tracks/` that describes the music with data and a little code; the engine
renders it to stereo audio, deterministically (the same track gives the same samples every time), as a stream (block by block;
any block size gives the same samples), mastered to about -14 LUFS with a true-peak limiter.

Nobody can listen while composing here, so this guide also explains how to check a track with numbers and pictures (section 12).
Read sections 1-6 and 8 before writing; use 7 (the instruments) and 9 (the effects) as a reference, 10 for transitions and 14 for
genre starting points.

1. Quick start. 2. Time, bars and keys. 3. Patterns. 4. Chords, arps and bass lines. 5. Groove. 6. The arrangement and automation.
7. Instruments (overview). 8. The mixer. 9. Effects (overview). 10. Transitions and fills. 11. Your own sounds. 12. Checking your work.
13. CPU budget. 14. Genre starting points. 15. Honest notes on the instruments. 16. Adding the track to the album.
Reference A: every instrument's parameters and presets. Reference B: every effect's parameters.

**The ten things to know**

1. Bars count from 0; lengths and delay times are in beats (quarter notes).
2. A pattern is text on a sixteenth-note grid: `.` rest, `-` hold, `!` accent, `~` slide, `[A2,E3]` chord, `|` bar line (checked: the parser says
   when a bar has the wrong number of steps).
3. `channel.play(pattern, S.drop)` places a pattern and loops it to fill the section. Declare sections with `s.sections({ ... })`: the probe reports
   per section.
4. `s.drums({ kick: 'x...', snare: '....' })` for kits, `s.hits('x...')` for a single drum, `s.notes(...)` / `s.chords(...)` for everything pitched.
5. Every kick keys the sidechain: give basses, pads and chords `duck: 0.7` to `1` in their strip so that the kick punches through.
6. Every preset starts at a similar loudness at `gain: 0`. Set the channel gains (roughly -3 to -14 dB) so that nothing dominates, and set
   `s.setMaster({ trim })` last, until the probe says about -14 LUFS with the true peak at or below -1 dBTP.
7. Any parameter can be automated by name: `bass.ramp('cutoff', 0, 16, 300, 4000, 'exp')`, `bass.lfo('cutoff', { period: '1/8', depth: 1 })`.
8. You cannot listen: render with the probe, read the section table, open the spectrogram.
9. Be deterministic: no `Math.random()`, no clock (use `s.rng`).
10. The project's `npx tsc --noEmit` type-checks track files (vitest does not): run it before you finish. Mind the CPU: dense tracks render at 12-17x
    real time, 10x is the floor.

## 1. Quick start

Create `src/audio/album/tracks/<id>.ts`: the file name is the track id, and `id` in `defineTrack` must be the same. Everything you
need is imported from `../song`. This is the worked example, `sandbox/album/example-track.ts` (a test renders it, so it always works),
shown with the import it needs inside `tracks/`: copy it there and change the `id`.

<!-- gen:example -->
```ts
// The worked example of src/audio/album/README.md (the README embeds this file; tests/album-engine.test.ts renders it).
import { defineTrack, fx, guitarChord } from '../song';

export default defineTrack({ id: 'example', title: 'Worked Example', genre: 'Test', bpm: 126, bars: 24, tail: 3 }, (s) => {
  s.key('A', 'minor');
  const S = s.sections({ intro: 4, groove: 8, drop: 8, outro: 4 });
  const prog = 'Am | F | C | G'; // one chord per bar

  // ── instruments: every factory returns a channel; the second argument is its mixer strip ──
  const kick = s.kick('darksynth-kick', { gain: -3 }); // kicks key the sidechain by default
  const kit = s.drumKit({ snare: 'darksynth-snare', hat: { preset: 'closed-hat', pan: 0.2, gain: -6 }, crash: { preset: 'crash', gain: -8 } }, { gain: -4, reverb: 0.1 });
  const bass = s.darkBass('darksynth-bass', { gain: -6, duck: 0.8 });
  const pad = s.synth('supersaw-pad', { gain: -10, reverb: 0.3, duck: 0.7, fx: [fx.chorus()] });
  const arp = s.synth('dark-pluck', { gain: -9, reverb: 0.15, delay: 0.3 });
  const lead = s.synth('supersaw-lead', { gain: -9, reverb: 0.25, delay: 0.25 });
  const riser = s.riser('riser', { gain: -12 });

  // ── patterns: text on a 16th-note grid (| = bar line, . = rest, - = hold, ! accent, ~ slide) ──
  const four = s.hits('X...X...X...X...');
  const beat = s.drums({ snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.xo', crash: 'X...............' });
  const chords = s.chords(prog, { octave: 3, lead: true }); // voice-led chord notes, one bar each
  const roots = chords.roots({ rhythm: 'x.xxx.xxx.xxx.xx', low: 33 }); // bass on the chord roots
  const hook = s.notes('A4 . . C5 . . E5 - D5~ - E5 - A5 - - - | G5 . . E5 . . D5 . C5 - - - A4 - - -');

  // ── arrangement: place patterns on the bar timeline (a Section works as the position) ──
  pad.play(chords, S.intro.bar, S.intro.bars + S.groove.bars + S.drop.bars + S.outro.bars);
  arp.play(s.arp(chords, { order: 'updown', octaves: 2 }), S.intro.bar, S.intro.bars);
  arp.play(s.arp(chords, { order: 'up', octaves: 2, mask: 'xxx.xxx.xxxxxxx.' }), S.groove.bar, S.groove.bars + S.drop.bars);
  kick.play(four, S.groove.bar, S.groove.bars + S.drop.bars);
  kit.play(beat, S.groove.bar, S.groove.bars + S.drop.bars);
  bass.play(roots, S.groove.bar, S.groove.bars + S.drop.bars);
  lead.play(hook, S.drop.bar, S.drop.bars, { vel: 0.9 });
  riser.hit(S.drop.bar - 2, '', 1, 0, 8); // a riser: the hit length (8 beats) is the sweep length

  // ── automation and mixing: any parameter, by path ──
  arp.ramp('cutoff', S.intro.bar, S.intro.end, 500, arp.param('cutoff'), 'exp'); // filter opens over the intro, to the preset's own cutoff
  bass.lfo('cutoff', { period: '1/2', depth: 0.6, mode: 'exp', from: S.drop.bar, to: S.outro.bar }); // slow tempo-synced wobble
  s.auto('master.trim', [[0, 2.0], [S.outro.bar, 2.0], [S.outro.end, -3]]); // 2 dB brings the probe's reading to about -14 LUFS; -3 fades the outro
  s.setReverb({ time: 2.6, return: -9 });
  s.setDelay({ time: '1/8.', feedback: 0.4 });
  s.setSidechain({ release: 0.2 });

  // guitar chords from a fingering helper, for the outro
  const gtr = s.guitar('crunch-guitar', { gain: -12, reverb: 0.08 });
  gtr.play(s.pattern(4).chord(0, guitarChord('Am'), 4, 0.8).chord(4, guitarChord('F'), 4, 0.8).chord(8, guitarChord('C'), 4, 0.8).chord(12, guitarChord('G'), 4, 0.8).done(), S.outro.bar, S.outro.bars);
});
```
<!-- /gen -->

What happens: `defineTrack(meta, compose)` registers the track (it shows up in `ALBUM` as soon as the file exists, there is no list to
edit); `compose(s)` runs when a renderer is created. Every instrument factory (`s.kick`, `s.synth`, ...) returns a *channel*;
patterns are text on a step grid; `channel.play(pattern, bar, bars)` puts a pattern on the timeline; `auto`, `ramp` and `lfo` move
any parameter over time.

Render it and read the numbers (writes `previews/album/<id>.wav`, 48 kHz 16-bit, plus a report next to it):

```
ALBUM=1 ONLY=my-track AUTOTRIM=1 SPEC=1 npx vitest run tests/probes/album-render.test.ts
```

`AUTOTRIM=1` finds the master trim that gives -14 LUFS and prints the line to write; `SPEC=1` also writes a spectrogram PNG (section 12 explains
the report). Without them the probe just renders and reports. More switches, all in section 12: `CLASH=1` (the harmony check: wrong notes between parts; `CLASH=2`
adds the synths' octave layers, `CLASH=3` also short notes and the same clashes an octave or two wider), `PERBAR=1` (the loudness bar by bar), `BANDS=1` (which channel owns which frequency band),
`SOLO=acid,bass` (render only those channels), `BARS=16-24` (zoom the spectrogram into those bars), `SIDE=1B` (only the songs of one side of
an album) and `MP3=1` (also a numbered MP3 of each song, for listening). `TRACK=path/to/file.ts` (instead of `ONLY`)
probes a track file that is not in the album; it imports the engine by a path that resolves from where it lies (as the files in
`sandbox/album/examples/` do), and the probe writes `previews/album/<id>.*` for it as for any track. That is also how to keep a song in progress
out of the album: write it as `sandbox/album/wip/<id>.ts` (importing the engine as `../../../src/audio/album/song`), probe it with
`TRACK=sandbox/album/wip/<id>.ts`, and move it to `tracks/` (changing the import to `../song`) when it is finished. The CPU time of each of its
channels: `node sandbox/album/run.mjs sandbox/album/lab/profile.ts sandbox/album/wip/<id>.ts` (section 13).

That is Git Bash syntax. In PowerShell the variables are set first and stay set for the rest of the session, so clear them afterwards:

```
$env:ALBUM='1'; $env:ONLY='my-track'; $env:AUTOTRIM='1'; $env:SPEC='1'; npx vitest run tests/probes/album-render.test.ts
Remove-Item Env:ALBUM, Env:ONLY, Env:AUTOTRIM, Env:SPEC
```

Four complete tracks written by following this guide are in `sandbox/album/examples/` (each probes at -14 LUFS; read them next to this guide):
`darksynth.ts` (synths, drums, a snare roll and riser into the drop, a custom patch, a pad high-pass and a wobble), `punk.ts` (acoustic kit, two
single-take guitars hard left and right, bass guitar, a lead, stops before the choruses, amp-gain automation), `goa.ts` (the rolling bass, a 303 line
with slides, a trance-gated pad, a break with a riser, a master fade-out) and `dubstep.ts` (half-time drums, voice-led supersaw chords, a growl over
its own sub, a build with risers, a music-bus filter, two drops and an ending).

Files in this folder: `index.ts` (the contract with the player: `ALBUM`, `createTrackRenderer`), `song.ts` (the composer API: what
you import), `pattern.ts` and `theory.ts` (notation, chords, scales), `instruments/` (the sounds), `fx.ts` (insert effects),
`mixer.ts` (strips, sends, sidechain, master), `engine.ts` (the streaming renderer), `dsp/` (building blocks), `measure.ts`
(loudness), `catalog.ts` (the data behind the tables below), `sound-check.ts` (a track that plays every instrument in turn), `tracks/` (the
album's songs: every file there is in the album; `tracks/sound-check.ts` only re-exports the Sound Check, delete that file to take it out).

## 2. Time, bars and keys

- **Bars are counted from 0** and may be fractional: bar 0 is the first bar, `7.5` is halfway through bar 7. The section helpers
  hand you the numbers (`S.drop.bar`, `S.drop.bars`, `S.drop.end`).
- **Lengths and delay times are in beats** (quarter notes). A 4/4 bar is 4 beats. `meta.signature: [7, 8]` gives 3.5-beat bars.
- `meta.bars` is the length of the arrangement. The track lasts `bars` bars plus `meta.tail` seconds (default 3) for the reverb and
  delay to ring out; the last `meta.fadeOut` seconds (default: the tail, at most 2.5) fade to silence, and the first sample is
  exactly 0. `ALBUM[i].seconds` is computed from the meta without running your code, and the renderer's `frames` is
  `Math.round(seconds * sampleRate)` for any sample rate (44100 and 48000 are tested).
- One tempo per track (`meta.bpm`, quarter notes per minute). Use the half-time *feel* (a snare on beat 3) rather than a tempo
  change for half-time sections.
- Everything random is seeded: `s.rng.next()` gives deterministic numbers (0..1) and `s.rng.fork('name')` an independent stream.
  Never use `Math.random()` or the clock: the same track must render the same samples every time.
- The key is optional but unlocks `s.degrees(...)`, `s.degree(...)`: `s.key('E', 'phrygian dominant')`. Scales: major, minor, dorian,
  phrygian, lydian, mixolydian, locrian, harmonic minor, melodic minor, phrygian dominant, double harmonic, hungarian minor,
  whole tone, pentatonic major, pentatonic minor, blues, chromatic (aliases: ionian, aeolian, natural minor, harmonic, melodic,
  spanish, hijaz, freygish, arabic, byzantine, minor pentatonic, major pentatonic). Call `s.key()` again to modulate: a pattern uses
  the key that was current when you wrote it.
- `compose(s)` runs once when the renderer is built: keep it cheap (plain loops over a few thousand notes are fine).

## 3. Patterns

A pattern is notes and hits positioned in beats, written as text on a **step grid**. The default resolution is 4 steps per beat
(sixteenth notes); pass `{ res: 2 }` for eighths, `{ res: 8 }` for thirty-seconds, `{ res: 3 }` / `{ res: 6 }` for eighth / sixteenth
triplets. Tokens are separated by spaces. `|` marks bar lines: optional, but when present every bar must have exactly the right
number of steps (the parser tells you which bar is off and by how much). A pattern may be any whole number of beats long.

Code blocks marked `ts run` in this guide are executed by the test-suite, so they are known to work.

### Notes: `s.notes(text, opts?)`

| token | meaning |
|---|---|
| `A2` `C#3` `Bb1` | a note: name + octave (middle C is `C4`, A4 = 440 Hz; a bass guitar's low E is `E1`, a guitar's is `E2`) |
| `.` | rest (one step) |
| `-` | hold: extends the previous note by one step (also across a bar line) |
| `[A2,E3,A3]` | a chord (simultaneous notes, no spaces needed inside the brackets). Every modifier below goes after the note or the closing bracket |
| `!` after a note or a chord | accent: velocity 1 and the accent flag (louder; a bigger filter sweep on the acid bass) |
| `?` after a note or a chord | ghost note: quiet; on a guitar a muted scratch (`[E2,B2,E3]?`) |
| `~` | slide **into** this note from the previous one (a legato glide without retrigger). Put it on the note you arrive at, and that note must follow another note **directly**: `A1 C2~` glides from A1 up to C2, but `A1 . C2~` has nothing to glide from and the mark does nothing (the probe's listing counts it as `slide(not tied)` and warns). On a guitar and a bass guitar it is a quick scoop up into the note (from 2 / 1 semitones below, in about 60 / 50 ms) and needs no previous note. A mono or legato synth with a plain `glide` above 0 glides into every note whose voice still sounds, slid or not, also after a rest; `glideMode: 'fingered'` keeps that for notes played legato (see the synth reference) |
| `'` | staccato (40 % of the step) |
| `:N` | length in steps: `A2:4` is the same as `A2 - - -` (the note occupies N steps; `A2:0.5` is half a step) |
| `@N` | velocity: `@80` is MIDI velocity 80 of 127; values up to 1 are fractions (`@0.6`) |
| `{name}` | articulation(s), comma separated: `pm` (palm mute), `ring` (let ring), `up` (up-stroke), `open`, `rim`, `flam`, `ghost`, `accent`, `slide`, `stac`; for the voice a vowel, `oo` `oh` `ah` `eh` `ee` or `mm` (a hum), one per note: `C5{ah}` (a vowel added to a note that has one, with `art` or `.art()`, replaces it); for the brass `fall` and `doit`: the note falls (or rises) away at its end, in the rest after it (`C5{fall} - . .`) |

Modifiers can come in any order: `A2!~:2@100{pm}`. Options: `vel` (default 0.8), `gate` (default 0.9: a note sounds 90 % of its
steps so that consecutive notes re-articulate), `art` (articulation(s) for every note), `res`, `free: true` (allow odd lengths and bars
of different lengths).

```ts run
const riff = s.notes('A1 . A1 A1 . A1 C2 . | A1 . A1 A1 . E2! D2~ -', { res: 2 }); // an eighth-note grid: 8 steps per bar
const wall = s.notes('[E2,B2,E3]{pm} [E2,B2,E3]{pm} [G2,D3,G3]! . [A2,E3,A3]{ring}:4'); // chords, articulations, a 4-step note
bass.play(riff, S.verse);
gtr.play(wall, S.verse);
```

### Drums: `s.drums({ lane: 'text' })` and `s.hits('text')`

One character per step; spaces and `|` are ignored; all lanes must have the same length. Lane names are the part names of the
instrument (`kick`, `snare`, `hat`, `crash` ...: see each drum below). `s.hits(...)` is a single lane for a one-sound instrument (a
kick, a snare, a clap, a riser ...). Both take `{ res }` as `s.notes` does: `s.hits('x.xx.xx.xx.x', { res: 3 })` is a bar of eighth-note
triplets (12 steps), `{ res: 6 }` sixteenth triplets; the delay's `time` takes triplet divisions too (`'1/4t'`, `'1/8t'`).

| char | hit |
|---|---|
| `x` | normal (velocity 0.8) |
| `X` | accent (1.0) |
| `g` | ghost (0.4) |
| `1`-`9` | velocity 1/9 .. 9/9 |
| `o` / `O` | open (the open hat; `O` is an accented one) |
| `r` / `R` | rim shot / cross-stick (snare), accented |
| `f` | flam |
| `m` | muted: a cymbal hit that is choked right away (a hand on the cymbal), a kick with a softer click |
| `.` `-` `_` `0` | rest |

```ts run
const beat = s.drums({ kick: 'X...x...X...x.x.', snare: '....X.......X..g', hat: 'x.x.x.x.x.x.x.xo' });
const roll = s.drums({ snare: '1234567899999999' }); // a roll: velocity 1/9 rising to 9/9
kit.play(beat, S.verse);
kit.play(roll, S.verse.end - 1); // the last bar of the verse
kick.play(s.hits('x..x..x.x..x..x.'), S.drop);
kit.play(s.drums({ kick: s.euclid(5, 16), hat: 'xxxxxxxxxxxxxxxx' }), S.drop); // euclid(5, 16) = 'x..x..x..x..x...'
```

`s.euclid(hits, steps, rotate?)` spreads `hits` as evenly as possible over `steps` (Bjorklund): `(3, 8)` = `x..x..x.`, `(5, 8)` = `x.xx.xx.`,
`(7, 16)` = `x..x.x.x..x.x.x.`; `rotate` moves the pattern later by that many steps.

### Scale degrees: `s.degrees(text, { oct })`

Like `notes` but the tokens are degrees of the current key: `1`..`7` (`8` is the octave), a `b` or `#` prefix (`#7` is the raised seventh
of the harmonic minor), a `+` / `-` suffix to move an octave up or down, and all the modifiers above. `oct` is the octave of the tonic
(default 3).

```ts run
const line = s.degrees('1 . 3 5+ #7 . 5 3', { oct: 3 }); // in A minor: A3 . C4 E5 G#4 . E4 C4 (the degrees follow the key)
lead.play(line, S.drop);
```

### Building patterns in code

```ts run
const fillBar = s.pattern(1); // a one-bar builder: times in beats
fillBar.hit(2, 'snare', 0.8).hit(3, 'snare', 0.9).hit(3.5, 'snare', 1).hit(3.75, 'crash', 1); // beat, part, velocity, flags
kit.play(fillBar.done(), S.drop.end - 1);
const run = s.pattern(1);
for (let i = 0; i < 8; i++) run.note(i * 0.5, s.degree(1 + (i % 4) * 2, 3), 0.45, 0.6 + 0.05 * i); // beat, note, length, velocity, flags
lead.play(run.done(), S.drop.bar + 4);
```

`.note(beat, note, length, vel, flags)` takes a MIDI number or a name; `.chord(beat, notes, length, vel, flags)` several notes at once.

### Transforming patterns

Patterns are immutable values: every transform returns a new pattern. `transpose(n)`, `octave(n)`, `vel(factor | fn)`, `velTo(v)`,
`rotate(beats)`, `rev()`, `repeat(n)`, `then(...)`, `and(...)` (layer), `over(beats)` (loop or trim), `slice(from, to)` (both in beats), `gate(f)`,
`legato(gap?)`, `art('pm')`, `only('kick', ...)`, `without('hat', ...)`, `rename({ hat: 'hatC' })`, `scaleTime(0.5)` (twice as fast),
`filter(fn)`, `map(fn)`, `strum(beats, up?)`, `show()` (prints the notes: section 4). `rev()` mirrors on the step grid: a reversed sixteenth line stays on the grid.
A slide mark stays on its note through `rev()`, so after it the note slides in from the note that used to follow it (`A1 C2~` reversed is `C2~ A1`, a slide
from nothing); `rev({ slides: 'move' })` moves each mark to the other note of its pair and ties the two, so the reversed line slides between the same two
notes the other way (`C2 A1~`). `slice()` and `from` count **beats**, not bars: bars 3-4 of a 4/4 pattern are `slice(8, 16)`, and `slice(2, 4)` is
the second half of its first bar. A slice past the end of a pattern has no notes, and placing a pattern with no notes is an error that names the channel.

```ts run
const up = riff.transpose(5).vel(0.8).rotate(0.5); // the originals stay as they were
const twice = riff.then(up); // back to back
const bones = beat.without('hat').only('kick', 'snare');
bass.play(twice, S.drop);
```

Loops in plain TypeScript are fine: `for (let b = 0; b < 8; b++) ch.play(b % 4 === 3 ? fill : groove, bar + b, 1)`.

## 4. Chords, arps and bass lines

`s.chords(text, opts?)` takes chord symbols: `Am F C G` is one chord per bar; `Am F | C G` puts two chords in each bar (a bar is split
equally between its chords); `Am . . F` continues a chord with `.`; `%` repeats the previous bar. Symbols: `Am`, `F#m7`, `Cmaj7`,
`G7`, `Bdim`, `Dsus4`, `E5` (power chord), `Am9`, `Gadd9`, `D7b9`, `Fmaj7#11`, `C/E` (slash bass), `Bm7b5`, `Caug`, `C6`, `G7sus4`, ...
Options: `octave` (of the root, default 3), `inversion`, `spread` ('close' | 'open' | 'drop2' | 'wide' | 'power'), `bass` (add the bass
note below), `range: [lo, hi]` (shift the voicing into a register), `add: [semitones]`, `lead: true` (smooth voice leading: each chord
picks the inversion nearest to the previous one), `vel`, `gate`, `strum` (beats between the notes).

The result is a pattern whose notes are the chords. It also remembers the chord segments, so `rhythm`, `arp` and `roots` can work on them:

```ts run
const prog = s.chords('Am | F | C | G', { octave: 3, lead: true }); // one chord per bar, smooth voice leading
pad.play(prog, S.verse); // plain sustained chords
stab.play(prog.rhythm('x..x..x.x..x..x.'), S.drop); // the chord re-struck on a rhythm (restarts at each chord)
arp.play(s.arp(prog, { order: 'updown', octaves: 2, res: 4 }), S.drop); // an arpeggio
bass.play(prog.roots({ rhythm: 'x.xxx.xxx.xxx.xx', low: 33 }), S.drop); // the chord roots as a bass line
const rich = s.chords('Am9 | Fmaj7#11 | C/E | G7sus4', { octave: 2, spread: 'open', bass: true, range: [40, 76] });
pad.play(rich, S.outro);
```

`arp` options: `res` (steps per beat, default 4), `order` (`up down updown downup converge diverge random asplayed`, or a list of indices),
`octaves` (default 1), `gate`, `vel`, `mask` (`'xxx.xx..'`: only the x steps play), `accent` (`'x...'`: accent those steps). `rhythm` and `roots`
take the same step characters as drum lanes (`x X g . 1-9`) and `{ res, gate, vel, len }`; a rhythm shorter than the chord loops inside it (an 8-step
rhythm on a 16-step bar plays twice). `roots` also takes `low`: each root goes into the octave that starts at that MIDI note, so `low: 28` gives
roots from E1 to D#2 and `low: 33` from A1 to G#2. Without a `rhythm`, `roots()` plays one long note per chord (90 % of its length); with one, each
hit lasts until the next hit (also x 0.9), or `len` steps when you give it (never past the next hit: `len: 1` keeps a roll's notes inside their sixteenths).
`rhythm()` times its hits the same way: `prog.rhythm('x..x..x.', { len: 1 })` gives short stabs however far apart the hits are.
Other helpers on `s`: `s.note('A2')` (MIDI number), `s.chordNotes('Am7', { octave: 3 })`, `s.degree(5, 3)` (MIDI note of a scale degree),
and `guitarChord('Em')` / `guitarChord('A5')` (playable guitar voicings as MIDI notes).

**Holding a chord over several bars.** A pattern placed over more bars than it lasts loops, and every loop strikes its notes again: a one-bar
chord placed over four bars is struck four times (a pad's attack breathes at every bar line). To hold a chord, make the pattern as long as the
chord: one token per bar and `.` for a bar that goes on with the chord, `s.chords('Cm . Ab .')` is Cm for two bars and Ab for two (four bars in all),
or `s.chords('Cm . . .')` for one chord held four bars.

**Looking at a pattern.** Any pattern can print itself: `process.stdout.write(prog.show() + '\n')` lists every onset with its bar and beat (counted
from 1 inside the pattern), the note names (with flats when a chord symbol has a flat root), the length in beats, the velocity and the
articulations. It is how you check a voicing, the register of `roots`, a transposition or a rhythm without rendering. For
`s.chords('Fm | Db | Ab | Eb', { octave: 3, lead: true })` it prints:

```
Pattern(12 events, 16 beats), 4 bars of 4 beats
bar 1 beat 1      F3 Ab3 C4             len 3.92      vel 0.8
bar 2 beat 1      F3 Ab3 Db4            len 3.92      vel 0.8
bar 3 beat 1      Eb3 Ab3 C4            len 3.92      vel 0.8
bar 4 beat 1      Eb3 G3 Bb3            len 3.92      vel 0.8
```

## 5. Groove

- `s.groove({ swing, unit, push, humanize })` sets the song-wide groove; `ch.groove({...})` overrides parts of it for one channel; a clip can
  override swing and humanize with `play(..., { swing, humanize })`. They apply to the clips placed *after* the call, and a new call to
  `s.groove` (or `ch.groove`) replaces the previous one.
- `swing`: where the second of each pair of subdivisions falls: 0.5 straight, 0.58 light, 0.667 triplet shuffle. `unit` is the
  subdivision that swings, in beats (0.5 = eighths, the default; 0.25 = sixteenths).
- `push` (ms): shifts a whole channel late (+) or early (-): a laid-back snare is `+8`, a driving hat `-4`.
- `humanize: { time: ms, vel: fraction }`: seeded random timing and velocity variation (leave it off for tight electronic parts).
- Per-note feel: velocity (`@`, `!`, `?`, `.vel()`), articulation, and `offset` (beats) in `play` for pickups and flams.

```ts run
s.groove({ swing: 0.58, unit: 0.25 }); // light sixteenth-note swing for everything placed from here on
kit.groove({ push: 4 }); // the kit sits a little behind
gtr.groove({ humanize: { time: 6, vel: 0.1 } }); // a human feel on the guitars
bass.play(riff, S.outro, undefined, { swing: 0.66 }); // this clip shuffles harder
```

## 6. The arrangement and automation

```ts run
lead.play(line, S.drop); // a Section as the position: the whole section; the pattern loops to fill it
lead.play(line, 40, 8); // bar 40, 8 bars (a pattern shorter than that loops, a longer one is cut)
bass.play(riff, 44); // once, rounded up to whole bars
gtr.play(wall, S.drop, undefined, { vel: 0.8, transpose: -2, offset: -0.25, gate: 0.8, from: 1, art: 'pm', humanize: { time: 6, vel: 0.1 } });
bass.note(30, 'A1', 2, 0.9); // one note: bar, note, length in beats, velocity, flags
kit.hit(31, 'crash', 1); // one hit: bar, part, velocity
riser.hit(S.drop.bar - 2, '', 1, 0, 8); // a one-shot with a length: bar, part, velocity, flags, beats (a riser sweeps for that long)
```

`const S = s.sections({ intro: 8, verse: 16, drop: 16, outro: 8 })` declares consecutive sections from bar 0; each has `bar`, `bars`,
`end` and shows up in the probe's report. `play(pattern, at, bars?, opts?)`: `at` (a bar number or a Section) is required, so a misspelt section name
(`S.chrous` is `undefined` in JavaScript) is an error and not bar 0. Options: `vel` (multiplier), `transpose` (semitones), `offset`
(beats, may be negative), `gate` (note-length multiplier), `from` (start inside the pattern, in beats), `art`, `only` (drum parts),
`rename` (drum parts), `humanize`, `swing`. A clip outside the track, or a drum part the instrument does not have, is an error that says
where. Several `play` calls on one channel simply add up. A clip ends where you say: a note still sounding at the end of the clip is
cut there (use fractional bars for stops: `play(p, S.bridge.bar, S.bridge.bars - 0.25)` leaves the last beat silent). A clip always starts
at the **beginning** of its pattern, wherever it is placed: to play bars 5-8 of a long chord pattern at bar 20, either build the pattern for
those bars or pass `from` (in beats: `from: 16`). Placing a 16-bar progression at bar 4 of its section plays its first bar there, not its
fifth: the CLASH=1 check catches the wrong chords this gives.

In `note(bar, note, beats, vel, flags)` and `hit(bar, part, vel, flags, beats)` the `flags` are a bit set of articulations (`FLAG.ACCENT`,
`FLAG.MUTE` = palm mute, `FLAG.RING`, `FLAG.SLIDE`, `FLAG.GHOST`, `FLAG.RIM`, `FLAG.FLAM`, `FLAG.OPEN`, `FLAG.UP`, `FLAG.STACCATO`, exported
from `../song`; combine with `|`), the same things the notation writes as `! ~ ? {pm}` ...; 0 means none. The part name `''` is the sound
of a one-sound instrument (a kick, a riser, an impact).

**Automation** moves any parameter of any instrument, effect, mixer strip, bus, the reverb, the delay, the sidechain and the master:

```ts run
bass.auto('cutoff', [[0, 300], [8, 4000, 'exp'], [16, 300]]); // [bar, value, curve?]: points joined by curves
arp.ramp('cutoff', S.intro.bar, S.intro.end, 500, arp.param('cutoff'), 'exp'); // the same for two points, ending on the preset's own cutoff
bass.set('drive', 20, 32); // 20 from bar 32 on
bass.lfo('cutoff', { period: '1/8', depth: 1.2, mode: 'exp', from: S.drop.bar, to: S.outro.bar }); // a tempo-synced wobble
s.auto('master.trim', [[0, 2], [60, 0]]);
s.auto('reverb.time', [[0, 1.5], [16, 4]]);
pad.auto('mix.gain', [[0, -30], [8, -6]]); // the mixer strip of the channel
pad.auto('fx.chorus.depth', [[0, 1], [16, 6]]); // an insert effect: fx.<name>.<param>
kit.auto('kick.decay', [[0, 0.2], [16, 0.45]]); // a part of an electronic drum kit: <part>.<param>
```

How lanes behave: before its first point a parameter keeps the value it was created with; between points it moves along the curve
into the next point; after the last point it **holds**, so a ramp that ends at 3500 leaves the parameter at 3500 for the rest of the song
(`ch.param('cutoff')` returns the value the instrument starts with, the preset's own, to end a ramp on). Several `auto` calls on one
parameter are consecutive clips: the one that started last wins. Two points may share a bar: the lane arrives at the first value and then jumps to the second
(`[[4, 20], [8, 600, 'exp'], [8, 20, 'step']]` rises to 600 at bar 8 and falls back to 20 right there; the listing shows `8:600(exp) 8:20(step)`). Curves (the move *into* a point): `lin` (default), `exp` (geometric: use it for frequencies), `step` (hold the previous value,
jump at the point), `smooth` (ease in and out), `in` (slow start), `out` (slow end). A point outside the parameter's range is an error (the range is in the message); an LFO that swings past it is clamped while rendering. LFO
options: `period` ('1/8', '1/4.', '1/4t' or a number of beats) or `perBar`, `depth` (parameter units, or octaves with `mode: 'exp'`),
`shape` (sine tri saw ramp square smooth sh), `from` / `to` (bars), `phase` (cycles). LFOs add to whatever the lane or the base value
is. A wrong path is an error that lists what is available and suggests the closest name. Path forms:

| path | what |
|---|---|
| `<channel>.<param>` | an instrument parameter (`bass.cutoff`) |
| `<channel>.<part>.<param>` | a part of an electronic drum kit (`drums.kick.decay`, `drums.hat.gain`) |
| `<channel>.mix.<param>` | the channel strip (`gain`, `pan`, `width`, `hp`, `lp`, `eqLow`, `eqMid`, `eqHigh`, `reverb`, `delay`, `duck` ...) |
| `<channel>.fx.<name>.<param>` | an insert effect (`name` is the effect's kind: `drive`, `chorus`; a second one is `drive2`) |
| `bus.<bus>.mix.<param>` | a bus strip |
| `master.<param>`, `reverb.<param>`, `delay.<param>`, `duck.<param>` | the master chain, the shared sends, the sidechain |

Through a channel handle (`bass.auto('cutoff', ...)`) the channel part of the path is added for you; `s.auto('bass.cutoff', ...)` is the same
thing with the whole path.

## 7. Instruments

Every factory is `s.<factory>(presetOrOptions?, mix?)`: the first argument is a preset name (`s.kick('psy-kick')`) or an options object
(`s.synth({ preset: 'pluck', cutoff: 2400 })`), the second is the mixer strip (section 8). Options are flat: any parameter below sets its
starting value; the other options listed (layers, mode, takes ...) are chosen when the instrument is created. A typo in an option name
(instrument, mixer strip, `play`, effect, pattern text, `groove`, `lfo`) or in a preset name is an error with a suggestion, and so is a value
outside a parameter's range and a word that is not one of the choices (`mode: 'monno'`, `lfoSync: 'bar'`, `fx.filter({ mode: 'lowpass' })`: the message lists
the choices). An error from an instrument, an effect or a strip names the channel it belongs to. Give a channel a `name` in the mix options (`s.synth('pluck', { gain: -6, name: 'arp2' })`) to use it in
automation paths and reports; otherwise it is called after the factory and a second one gets a number (`synth`, `synth2`).

<!-- gen:instruments -->
| factory | channel name | you write | what it is |
|---|---|---|---|
| `s.kick(...)` | `kick` | hits (`s.hits`) | Synthesised kick: a sine with a pitch drop, a beater click and saturation. |
| `s.snare(...)` | `snare` | hits (`s.hits`) | Synthesised snare: tonal body plus band-passed noise and a crack. |
| `s.clap(...)` | `clap` | hits (`s.hits`) | Several quick noise bursts and a tail through a band-pass. |
| `s.hat(...)` | `hat` | hits (`s.hits`; `o` = open) | Metallic oscillator cluster plus noise. |
| `s.tom(...)` | `tom` | notes (the pitch) | Pitch-dropping tom. |
| `s.cymbal(...)` | `cymbal` | hits; the reverse crash: a note as long as the swell | Crash, ride, splash, china and a reverse crash that swells to the end of the note, played back from modal-synthesis buffers. |
| `s.perc(...)` | `perc` | hits (`s.hits`) | Rim, clave, cowbell, shaker, tambourine, congas, block and finger snap. |
| `s.drumKit(...)` | `drums` | drum lanes (`s.drums`) | Several electronic drums behind one channel with part names of your choice: `s.drumKit({ kick: "psy-kick", snare: "tight-snare", hat: { preset: "closed-hat", pan: 0.2, gain: -4 } })`. |
| `s.acousticKit(...)` | `kit` | drum lanes (`s.drums`) | A rock / punk kit: kick, snare with rattling wires, rim shot, three toms, hi-hats, two crashes, ride, bell, splash and china, with a small room. |
| `s.synth(...)` | `synth` | notes and chords | The flexible one: pads, supersaw chords, plucks, arps, leads, FM bells, organs. |
| `s.sub(...)` | `sub` | notes | A clean sine / triangle sub with optional harmonics and a pitch drop for 808 booms. |
| `s.darkBass(...)` | `darkBass` | notes (mono) | Distorted rolling bass: a saw pair and a square into saturation, a resonant ladder filter that pops open on every note, a second saturation and a clean sub. |
| `s.reese(...)` | `reese` | notes (mono) | Detuned saws (three per side) that beat and swirl, a filter, saturation and a clean centred sub. |
| `s.growl(...)` | `growl` | notes (mono); held notes of a beat or more | Dubstep bass: a saw pair and an FM oscillator through a wavefolder and saturation, two vowel (formant) band-pass filters and a 24 dB ladder, all moved by a tempo-synced LFO, plus a clean sub. |
| `s.acid(...)` | `acid` | notes (mono) with `!` and `~` | A sawtooth / square into a resonant ladder filter (taken at the 18 dB point) with a decaying envelope, accents and slides, then overdrive. |
| `s.riser(...)` | `riser` | one hit whose length is the sweep | Swept noise plus a rising (or falling) pitched tone. |
| `s.impact(...)` | `impact` | one hit | A pitch-dropping sub boom, a low thump, a crack and a rumbling tail. |
| `s.zap(...)` | `zap` | one hit | Falling lasers, FM zaps, long pitch falls and sirens. |
| `s.guitar(...)` | `guitar` | notes and chords (power chords, open chords) | Plucked-string waveguides (extended Karplus-Strong with pick position, a pickup comb, damping and palm muting), strummed chords, into an amp (noise gate, tight filter, screamer boost, three asymmetric gain stages at 2x oversampling, tone stack, sagging power amp) and a cabinet. |
| `s.bassGuitar(...)` | `bass` | notes (mono) | A plucked-string model (picked or fingered) through a bass amp with compression, overdrive and an 8x10 cabinet. |
| `s.voice(...)` | `voice` | notes and chords; a vowel per note with `{oo}` `{oh}` `{ah}` `{eh}` `{ee}` `{mm}` | Wordless singers: a formant singing synthesiser (vowels, not words). |
| `s.brass(...)` | `brass` | notes and chords; `{fall}` and `{doit}` at the end of a note | Trumpets, trombones, french horns and a tuba, alone and in sections: FM brass in the classic way, a carrier and a modulator at the same frequency (the modulator with a little feedback of its own), the index following the loudness of every note so that a note is brighter exactly when it is louder, with an overshoot at the attack (the "blat"). |
| `s.flute(...)` | `flute` | one line (`voices` 2-4: chords); `~` slurs, every other note is tongued | Flutes of several countries: a shakuhachi, a bansuri, a pan flute, a ney, a tin whistle, a concert flute, an ocarina. |
| `s.pluck(...)` | `pluck` | notes and chords (strummed); the mono presets (sitar, oud) single lines with `~` glides | Plucked and hammered strings: sitar, koto, shamisen, oud, bouzouki, mandolin, banjo, harp, nylon and steel-string acoustic guitars, pizzicato strings, santoor and cimbalom. |
| `s.piano(...)` | `piano` | notes and chords, 16 keys at once; the sustain pedal as automation of `pedal` | A piano with strings and a hammer: a concert grand, an upright, a felt piano, a saloon piano and an electric grand. |
| `s.worldKit(...)` | `world` | drum lanes (`s.drums`); the preset is the kit and names the parts | Drums and struck things from outside the drum kit, seven kits chosen by the preset: taiko, tabla, darbuka, orchestral (kettledrums, bass drum, tam-tam, crash cymbals, snare), crowd (clapping, stomping, snapping), temple (singing bowl, bell, gong, wooden fish, finger cymbals) and metal (scrap). |
<!-- /gen -->

**Levels.** Every preset is calibrated so that, alone at channel `gain: 0`, it measures about the same loudness as its relatives
(integrated LUFS before the master): kicks -14, snares -16, claps -18, toms and cymbals -18, percussion -20, closed hats -26; chords, pads and
leads -20, plucks and arps -22; dark bass, reese, growl and sub -16, acid -18; impacts -18, risers -24, zaps -22; an acoustic kit -16;
guitars and bass guitars -18; the voice's choirs, soloists and shouts -20 and its chop -22; every brass preset -20; every flute preset -20; the plucked strings -22 (the strummed `steel-acoustic` -20); the piano -20; a world percussion kit -16, playing a typical bar (`sandbox/album/lab/levels.ts` measures them all). The `level` parameter of an instrument is a trim in dB
on top of that. A patch built from scratch is not calibrated and can land a few LU away from the presets (a pulse and FM synth patch measured
3.7 LU above a saw patch on the same notes): measure it with the instrument lab (section 12) and trim it with `level`. Then set the channel gains in
the mix (section 8).

### Writing guitar and bass guitar parts

- **Notes and chords.** A guitar plays MIDI notes (the open strings are E2 A2 D3 G3 B3 E4 = 40 45 50 55 59 64). A chord is a bracket group, `[E2,B2,E3]`;
  its strings start `strum` ms apart (5-10 ms), low to high, like a pick travelling across them; `{up}` on the chord reverses it (to alternate
  strokes, add `{up}` to every other chord). A power chord is root, fifth and octave: `[A2,E3,A3]`; on the low E string the roots E to G# (`[E2,B2,E3]`,
  `[G2,D3,G3]`), on the A string A to D# (`[B2,F#3,B3]`, `[C#3,G#3,C#4]`). `guitarChord('A5')`, `guitarChord('Em')` and `guitarChord('F#m')` return
  playable voicings (power, open and barre shapes; `{ dropD: true }` for drop-D power chords) as MIDI numbers, for `s.pattern().chord(...)`.
- **Articulations.** `{pm}` palm mute: the chug, gone in about 0.2 s (eighth notes in a verse); `{ring}` lets the strings ring after the note ends
  (without it the end of the note damps them): `[A2,E3,A3]!{ring}:16` rings for a bar (16 steps at the default resolution); `?` a dead-note scratch (`[E2,B2,E3]?`); `!` a harder pick; `~` a
  quick scoop up into the note, from two semitones below (one on the bass guitar), and it needs no previous note; `{up}` an up-stroke.
- **Double tracking.** `punk-guitar` is a pair of takes panned hard left and right, each with its own timing and tuning errors: one channel. For
  more control use two channels, `punk-guitar-L` (panned left) and `punk-guitar-R` (right, a slightly brighter tone), playing the same
  pattern; each channel has its own random timing and tuning (seeded by its name), so they do not phase. A pan in the mix options replaces the
  preset's own.
- **Tone.** The amp's `gain` is an instrument parameter from 0 (clean) through 0.3 (crunch) and 0.6 (punk) to 0.85 (metal) and is **not** the
  fader (`mix.gain`, dB): automate it for a build (`guitar.auto('gain', ...)`). `tight` trims the low end before the distortion (more is
  tighter chugs), `mid` pushes or scoops, `cab` picks the cabinet. `crunch-guitar` and `clean-guitar` for open chords, `lead-guitar` for single
  notes, `metal-guitar` for heavy riffs.
- **In the mix.** Give guitars `hp: 90` (the low end belongs to the bass and the kick) and no sidechain; a `mix.hp` automation from 1500 down to
  90 makes an intro that opens up; keep the lead a little lower than the rhythm guitars. The bass guitar plays the roots in eighths
  (`s.chords('E5 B5 C#5 A5').roots({ rhythm: 'xxxxxxxx', res: 2, low: 28 })` is a line of eighth notes on the chord roots, or write `E1 E1 E1 ...`); `{pm}` for a
  tight verse, `!` and `{ring}` for the last note.
- **Fast notes and held notes (measured).** The string model's pick attack is weak: the first 12 ms of a pick are only 0.4 to 0.8 dB above the
  body of the note, so fast repeated notes (tremolo picking) are told apart by the gap at the end of each note (the notation's `gate: 0.9`), not by a
  pick transient. On sixteenths at 184 BPM `lead-guitar` at its own amp gain (0.8) leaves only 1 to 3 dB between the picks (a buzz), `clean-guitar`
  14 dB, the clean preset with amp gain 0.42 about 8.5 dB: for an audible tremolo, less gain or a shorter `gate`. A held note loses, in its first
  second: `lead-guitar` 0.4 dB, the clean preset 17 dB, amp gain 0.42 13 dB, 0.68 5 dB (the amp's compression holds the note up). High lead notes
  die fast: with `lead-guitar` a D6 is 6 dB down at 0.9 s and gone at 1.3 s; `decay: 8, bright: 0.85` holds it to -3 dB at 1.3 s. A double-tracked
  guitar costs about 10 ms per second of audio whatever its `voices` (the cost is the two amps).
- **Limits.** Eight strings can sound at once per take, so a ringing chord is cut when the next ones need its strings. `~` scoops into a note,
  `bend` bends every sounding string (automate it: `gtr.auto('bend', ...)`) and `vibrato` (with `vibratoRate`, `vibratoDelay`) shakes a held note
  (Reference A); there are no hammer-ons, pull-offs or harmonics. The probe's arrangement listing counts the articulation marks of the patterns
  (`gtrL(177: 156 pm, 3 slide, 12 ghost, 3 accent)`); on the basses and the mono synths a slide mark with nothing to glide from is counted apart as
  `slide(not tied)` and explained in a warning line, and a muted channel is marked `[muted]`.

### Writing parts for the voice

- **What it is.** Wordless singers: vowels, not words. `s.voice(...)` is a formant synthesiser (a glottal pulse per singer through the
  resonances of a vocal tract), so it sings "ah", "oo", "ee", hums and shouts "hey", and it cannot say a word. It is closest to real on pads
  (a choir under the music, where nobody listens to one singer) and on short chops (the ear expects a processed voice there), and least on an
  exposed, slow solo, where a listener knows exactly what a human voice does between two notes: give `vox-lead` a delay and reverb, keep it in
  the mix rather than alone on top, and let a hook be short.
- **Registers.** `voiceType` is the size of the singers: `'soprano'` sings C4-C6, `'alto'` F3-F5, `'tenor'` C3-A4, `'bass'` E2-E4. Each
  preset's register is in its row in Reference A (`choir-aah` C3-C5, `choir-high` C4-C6, `monks` E2-E3, `vox-lead` A3-E5, `vocal-chop` C4-C6,
  `gang-shout` A3-E4). Outside it a voice still sounds, but less like a singer of that size; `formantShift` (semitones) changes the size of the
  head without the pitch (+3 to +5 is the pitched-up vocal of a chop, -3 a bigger, darker singer).
- **Chords and choirs.** The presets in `mode: 'poly'` play chords: `s.chords('Am | F', { octave: 3, lead: true })` on `choir-aah` or
  `choir-ooh`, the same an octave up on `choir-high`, roots and fifths on `monks`. `singers` (1-8) is the size of the section for each note;
  `ensemble` (cents), `spread` and `scatter` (ms) make it a section rather than one voice copied. A chord whose notes sing the instrument's own
  vowel shares one vocal tract, so four notes of four singers cost about 8 ms per second of audio (section 13).
- **Vowels.** `vowel` (0..4: oo, oh, ah, eh, ee) is the instrument's vowel; automate it for a choir that opens up (`choir.auto('vowel', ...)`
  from 0 to 2 over a build: "oo" to "ah"). A note can carry its own: `{oo}` `{oh}` `{ah}` `{eh}` `{ee}`, and `{mm}` hums with the mouth
  closed (44 dB less above 1 kHz than "ah"). `C5{ah} . E5{oh} G5{ee}` is how a syllable per note is written, and it is what makes `vocal-chop` and
  `robot` talk. `vowelEnv` and `vowelTime` move the vowel at the start of every note (the chop's "ee" to "ah" in 40 ms), `vowelLfo` and
  `vowelRate` (cycles per beat) make a held chord talk on the beat.
- **Onsets, accents, slides.** `onset: 'soft'` fades the voice in (choirs), `'h'` puts 40-80 ms of breath before it (`vox-lead`), `'hard'` a
  short burst through the formants, a "t" or "d" that makes a short note a syllable (`vocal-chop`, `gang-shout`, `robot`). `!` sings louder and
  more pressed, `?` quiet and breathy. `vox-lead`, `vox-breathy` and `whoa` are `mode: 'legato'`: `~` on a note that follows another directly
  glides into it with no new breath and no scoop (`A4 - - - C5~ - - -`); every other new note scoops up from `scoop` semitones below in 60-120 ms.
  `human: 0` is a machine (`robot`); the presets' `human` of 0.3 to 1 is what makes a section of singers out of the same pulse.
- **Effects and the mix.** A choir wants reverb (a send of 0.3-0.4 on a long hall: `s.setReverb({ time: 3 })`), a chop wants a delay (`delay`
  0.2-0.3 with an eighth or a dotted eighth), a shout wants a room (a short reverb send, 0.1-0.2) and a second take a few cents apart: two
  channels with their own names (each has its own seeded randomness), one with `bend: 0.08` (8 cents), panned apart. Every voice preset is
  stereo except those with one singer (the soloists, `robot`, `throat`), which stand in the centre.
- **Overtone singing.** `throat` is a bass drone with one very narrow resonance on harmonic `overtone` of the note: hold a low note (C2-A2) and
  automate `overtone` in steps (`th.auto('overtone', [[bar, 8, 'step'], [bar + 0.5, 9, 'step'], ...])`): 8, 10 and 12 are the root, the major
  third and the fifth three octaves above the drone, 9 the second between them, 7 and 11 the "blue" harmonics (a flat seventh, a sharp fourth).
  Between whole numbers the whistle sits between two harmonics and fades.

```ts run
const choir = s.voice('choir-aah', { gain: -10, reverb: 0.35 });
choir.play(s.chords('Am | F | C | G', { octave: 3, lead: true }), S.verse);
choir.auto('vowel', [[S.verse.bar, 0], [S.verse.end, 2]]); // the choir opens from "oo" to "ah" over the verse
const chop = s.voice('vocal-chop', { gain: -7, delay: 0.25 });
chop.play(s.notes('C5{ah} . E5{oh} G5{ee} . . C5{ah} . A4{eh} . . . E5{oh} . G5{ee} .'), S.drop); // a syllable per note
const shoutL = s.voice('gang-shout', { name: 'shoutL', gain: -6, pan: -0.5, reverb: 0.15 });
const shoutR = s.voice({ preset: 'gang-shout', bend: 0.08 }, { name: 'shoutR', gain: -6, pan: 0.5, reverb: 0.15 }); // a second take, 8 cents apart
for (const take of [shoutL, shoutR]) take.play(s.notes('. . . . A3! . . . . . . . A3! . . .'), S.drop); // "hey!" on 2 and 4
```

### Writing parts for the brass

- **What it is.** `s.brass(...)` is FM brass: per player a carrier and a modulator at the same frequency whose index follows the loudness of the
  note, so that every note is darker when soft and brighter when loud, with a "blat" at its attack, then a bell, the register's low-pass and a
  mute. It is closest to real in sections, stabs and loud notes, where the ear hears the blat and the brightness that comes with loudness; least
  on a quiet, exposed solo held for a long time (a held note is steady but for its vibrato: give it a phrase that moves, reverb, and a breath).
- **Registers.** Trumpets G3-C6 (sweetest C4-G5), trombones E2-C5, the french horn C3-F5, the tuba F1-F3; each preset's register is in its row
  in Reference A. Above 1.1 kHz (about C#6) the index shrinks with the pitch, so the top notes get rounder, as real ones do.
- **Writing for a horn section.** Unison riffs and octaves more than close chords: `horn-section` is three trumpets with trombones an octave
  under them, one line of notes (`octaves: [0, -12]` layers every note; the harmony check sees both layers). Stabs on the off-beats
  (`. . A4! . . . A4 .`), short notes (`'` or `{stac}`: at most 0.1 s), a fall at the end of a phrase (`C5{fall} - . .`: the fall sounds after the
  note's written end, so leave the rest after it), and rests to breathe: a horn line with no rest for bars sounds like a synth. Chords go to the
  `-section` presets (poly): triads for stabs, roots and fifths for `trombone-section` held under the music, open fifths and octaves for
  `horns-epic`. An oom-pah is the `tuba` short on beats 1 and 3 and a short chord on 2 and 4.
- **Articulations.** `!` a sforzando (louder, much brighter, a harder attack), `?` a ghost (soft and dull), `{stac}` short, `{fall}` and
  `{doit}` (the note falls, or rises, `fallDepth` semitones over `fallTime` s after its end, fading as it goes: 7 and 0.25 by default; a long,
  lazy fall is `fallDepth: 12, fallTime: 0.6`). Velocity changes the colour as much as the level: `@0.4` is soft and dark, `@1` loud and brassy.
  Every new note scoops up into its pitch from `scoop` semitones below in 40-80 ms. The soloists (`trumpet`, `muted-trumpet`, `trombone`,
  `french-horn`, `plunger-trumpet`) are `mode: 'legato'`: `~` on a note that follows another directly slurs into it, with no new attack, blat
  or scoop (`A4 - - - C5~ - - -`; the trombone's slide takes 0.18 s); in the sections (poly) every note is tongued.
- **Mutes.** `mute: 'cup'` is soft and dull (16 dB less above 3 kHz than open), `'harmon'` the thin, nasal, close noir trumpet (90 % of its
  energy between 1.2 and 3 kHz), `'plunger'` a trumpet that says "wah": `wah` 0 is closed and dark, 1 open, and `plunger-trumpet` moves it
  with an LFO (a wah every two beats). To shape every wah by hand set `wahLfo: 0` and automate `wah`.
- **Effects and the mix.** Brass wants a little room and no chorus: a reverb send of 0.15-0.25 on sections, 0.3 and a short delay (0.15) on the
  muted soloist, more (0.35) on the french horns, which sound far away. The section presets already have their players detuned, scattered in time
  and spread in stereo (their mono sum is within about 1 dB of the stereo level), so a chorus on top only makes them a synth. A tuba sits with
  the bass (keep the bass guitar or a sub out of its way, or let the tuba be the bass).

```ts run
const horns = s.brass('horn-section', { gain: -6, reverb: 0.15 });
horns.play(s.notes('. . A4! . . . A4 . . . C5 . A4{fall} - . . | . . E5! . . . D5 . C5 . A4 . G4{doit} - . .'), S.verse); // stabs, a fall, a doit
const noir = s.brass('muted-trumpet', { gain: -7, reverb: 0.3, delay: 0.15 });
noir.play(s.notes('A4 - - - C5~ - - - E5 - - - D5 - - - | C5 - - - - - - - . . . . . . . .'), S.drop); // C5~ slurs from A4
const tuba = s.brass('tuba', { gain: -6 });
tuba.play(s.notes("A1' . . . E2' . . . A1' . . . E2' . . ."), S.drop); // the oom of an oom-pah
const pah = s.brass('trombone-section', { gain: -9, reverb: 0.15 });
pah.play(s.notes(". . . . [A2,E3,A3]' . . . . . . . [A2,E3,A3]' . . ."), S.drop); // and the pah
```

### Writing parts for the flute

- **What it is.** `s.flute(...)` is a tone with shaped noise, not a pipe: eight harmonics that brighten with the breath pressure, breath noise
  band-passed round the note (so it follows the pitch), and the chiff of a tongued note. It is closest to real on what a listener hears as
  breath and articulation: tongued and slurred lines, a shakuhachi's burst, a bansuri's slide, a tin whistle's quick cuts. It is least real on a
  long, quiet, exposed note: there the tone is steady but for its vibrato, where a real flute's tone wavers with the player's breath (give it
  a delay and reverb, and move on).
- **Registers.** `shakuhachi` D4-D6, `bansuri` A3-A5, `pan-flute` G4-G6, `ney` A3-A5, `tin-whistle` D5-D7, `concert-flute` C4-C7, `ocarina`
  C5-C7. Outside them the instrument still plays, but a flute an octave under its register is a sine-like hum, not a low flute.
- **A player breathes.** A flute line needs rests: two to four bars, then at least a beat of rest before the next phrase. A line with no rest for
  eight bars sounds like a synth lead, however good its chiff. Let long notes be long: the vibrato arrives late (`vibDelay`: 0.6 s on the
  shakuhachi) and is the life of a held note.
- **Tonguing and slurs are the whole expression.** Every note is tongued (its chiff; its `scoop` on the shakuhachi and the ney; when it follows
  a sounding note, a short dip of the air, so that repeated notes are heard as two) unless it carries `~` and follows the note before it
  directly: then it is slurred, gliding to its pitch in `glide` s with no chiff and no new attack (`A4 - - - C5~ - - -`). Write slurs in
  groups, the way a player phrases (`E5 - D5~ - C5~ - B4~ -`: one breath, one tongued note and three slurred), and tongue the notes that start
  a phrase or carry a rhythm. The bansuri's and the ney's slides are long (0.25 and 0.3 s to come within a few percent of the interval:
  a slow, singing glide), the tin whistle's a finger change (15 ms). `!` is a hard, breathy attack (the shakuhachi's burst, with a moment of the
  overblown octave), `?` half breath (quiet, pure, airy), `'` short.
- **Ornaments.** A cut (a very short higher note before the main one) or a tap (a lower one) is a grace note slurred into the main note: write
  the line at `{ res: 8 }` (eight steps a beat: a step is a 32nd note) and put the grace note on one step, the main note slurred after it:
  `G6 F#6~ - -` is a cut on F#6. A roll is a cut and a tap: `G6 F#6~ E6~ F#6~`.
- **Where it carries.** `tin-whistle` and `concert-flute` carry over a dense mix: bright, little breath, their energy where the ear is
  keenest. `shakuhachi`, `ney` and `pan-flute` belong in the quiet places (an intro, a breakdown, over a pad or a drone): much of their sound is
  breath, 5 to 6 dB under the tone, which a dense mix covers, and what is left is a thin tone. `ocarina` is a toy, a child's tune over little.
- **Chords and the mix.** `voices: 2` to `4` plays chords and duets (thirds and sixths sound best; every note is tongued and `~` is ignored);
  two flutes a third apart can also be two channels, each with its own line and its own randomness. The flute is mono: place it with `pan`.
  Give it a reverb send of 0.25-0.4 and, for the slow presets, a delay (0.1-0.15); `hp: 200` keeps the room under it clean.

```ts run
const shaku = s.flute('shakuhachi', { gain: -7, reverb: 0.4, delay: 0.1, pan: -0.15 });
shaku.play(s.notes('D5! - - - - - - - F5 - - - E5~ - - - | D5 - - - - - - - - - - - . . . .'), S.verse); // a burst, a slur down, a long note, a breath
const whistle = s.flute('tin-whistle', { gain: -8, reverb: 0.15 });
whistle.play(s.notes('D6 - F#6 - A6 - F#6 - E6 - D6 - G6 F#6~ - - E6 - D6 - A5 - D6 - - - . . . . . .', { res: 8 }), S.drop); // G6 F#6~ is a cut
const duet = s.flute({ preset: 'concert-flute', voices: 2 }, { name: 'duet', gain: -9, reverb: 0.3 });
duet.play(s.notes('[C5,E5] - - - [D5,F5] - - - [E5,G5] - - - - - . .'), S.drop); // thirds on two pipes
```

### Writing parts for the plucked and hammered strings

`s.pluck(preset)` is every string that is plucked or struck and is not the electric guitar. Each note is a course of one to three strings
that starts when the note starts and is damped when it ends (unless the preset rings on: `harp`, `santoor`, or the note has `{ring}`).

| preset | register | write | it cannot |
|---|---|---|---|
| `sitar` | C3 to C5 | one line (mono): long notes, `~` glides along the string (meend), `vibDepth` for a gamak; set `s.key` to the raga's scale, the sympathetic strings follow it | play chords; a glide needs the note before it directly (no rest) |
| `koto` | C3 to C6 | single lines, arpeggios, slow chords (`strum` 25 ms); automate `bend` for the pressed string | ring long in the top octave (a C6 is down 60 dB in about 1.1 s) |
| `shamisen` | C3 to C5 | short, percussive notes, syncopated lines; every note thumps | sustain: it is gone in under a second |
| `oud` | C2 to C4 | one low line (mono), ornaments as quick notes, `~` slides | chords (it is mono); bright high notes |
| `bouzouki` | C3 to C6 | fast tunes in sixteenths, tremolo as repeated notes (`A4 A4 A4 A4`) | a true continuous tremolo: each repeat is a new pluck |
| `mandolin` | G3 to E6 | tremolo as repeated thirty-seconds, chop chords with `{pm}` | low notes (below G3 it is not a mandolin) |
| `banjo` | C3 to C6 | rolls: sixteenths cycling over the notes of a chord | held notes: a C4 is gone in 0.7 s |
| `harp` | C2 to C7 | arpeggios and glissandi (the notes ring on and overlap: that is the harp), each note at its own place, low left to high right | stop a note: write fewer notes, or `ring: false` |
| `nylon` | E2 to E5 | fingerpicked arpeggios, melodies, soft chords | a strummed rock chord (use `steel-acoustic`) |
| `steel-acoustic` | E2 to E5 | strummed open chords (`guitarChord('G')`), `{up}` on every other strum | single-note leads (they are thin) |
| `pizzicato` | C2 to C6 | staccato lines and chords, ostinatos | long notes: 0.35 s at C4 whatever the length written |
| `santoor` | C3 to C6 | fast runs and tremolos of repeated notes; the notes ring on (no dampers) | clean chord changes: the old notes keep ringing |
| `cimbalom` | G2 to C6 | fast runs, rolled chords, a low end under a melody; a note stops when it ends | the santoor's shimmer: it is darker |

- **Notes and chords.** A bracket group is a chord, strummed `strum` ms apart from low to high; `{up}` strums it high to low. In poly mode
  every note has its own course (12 at once, the harp 16); a note that is still sounding when the same note comes again is the same string
  plucked again: the old one stops in 25 ms. In mono mode (`sitar`, `oud`) a new note stops the one before, and a note with `~` that follows
  the one before it directly (no rest) glides there along the string in `glide` seconds, with no new pluck (the end of the first note is
  dropped). In poly mode `~` scoops up into the note from a semitone below.
- **Articulations.** `!` a hard pluck (louder and brighter), `?` a ghost (quiet and damped at once), `{pm}` damped with the palm (gone in
  about 0.12 s, dull: chop chords, a muted banjo or mandolin), `{ring}` rings on after the note ends.
- **Expression.** Velocity changes the loudness and the brightness: at velocity 1 the centroid of a note's first 0.2 s is 1.45 to 3.1 times
  what it is at 0.3. `bend` (semitones, automate it: `koto.auto('bend', [[8, 0], [8.25, 1], [8.75, 1], [9, 0]])`) bends every sounding string;
  `vibDepth` (cents), `vibRate` and `vibDelay` add a finger vibrato to held notes.
- **The sympathetic strings** (`sitar`, or any preset with `sympathetic` above 0) are tuned to 8 notes of the song's scale between C3 and C5
  (the key can be set before or after the channel), or to the option `tuning`. A note sets the strings that share its harmonics ringing:
  after a staccato note the `sitar`'s ring on 16 to 19 dB under it (at `sympathetic` 1, 11 to 12 dB), for `sympDecay` seconds, alternately left
  and right.
- **In the mix.** Plucks are transient: their peaks stand 9 to 20 dB above their loudness, so leave the limiter some room. A little reverb
  (`reverb: 0.15` to `0.3`) suits all of them; `hp: 80` for anything that is not the bass line; the sitar and the oud want space around
  them more than level.

### Writing piano parts

`s.piano(preset)` is a piano with strings and a hammer. A note is a key: struck when the note starts and damped when it ends, unless the
pedal is down, the note has `{ring}`, or the key is C7 or higher (the top octave has no dampers). Sixteen keys sound at once; past that
the quietest fades out in 30 ms.

| preset | register | write | it cannot |
|---|---|---|---|
| `grand` | A0 to C8 (in tune within 0.3 cents from A1 to C7) | hooks and melodies above C4, chords, octaves and fifths in the left hand; the pedal changed at each chord | sound small: for a room, `upright` |
| `upright` | C2 to C7 | a ballad's chords in the middle of the keyboard over a bass line | ring as long (C4 is 60 dB down in 3.4 s with the pedal, the grand's in 5) |
| `felt` | C2 to C7 | slow, soft melodies over open fifths, with the pedal: intros, the place after the race | a hard attack: even `!` stays soft |
| `honky-tonk` | C2 to C7 | stride left hands (a bass note and a chord by turns, in eighths), repeated chords, tunes of repeated notes | sound in tune (its strings are 8 to 14 cents apart); ring long (C4 2.6 s) |
| `electric-grand` | C2 to C7 | 80s ballad chords and a tune that cuts through synths; add `fx: [fx.chorus({ mix: 0.35 })]` | sound like an acoustic piano: it has pickups, not a soundboard |

- **Notes and chords.** A bracket group is a chord, its keys struck together (a piano does not strum; a humanize spreads them a little).
  Keep the left hand thin below C3: octaves and fifths (`[A1,A2]`, `[A2,E3]`); thirds down there are mud. Put the tune above C4. Write each
  hand as its own pattern and play both on one channel, `pno.play(left, S.verse); pno.play(right, S.verse);`: the keys and the pedal are
  shared, as on a piano.
- **The pedal** is the parameter `pedal`: automate it with steps, down at each chord and up just before the next (change it with the harmony;
  a pedal held through a change smears the two chords): `pno.auto('pedal', [[8, 1, 'step'], [8.97, 0, 'step'], [9, 1, 'step'], [9.97, 0, 'step']])`.
  Down, notes ring on after they end and the other strings answer faintly (`resonance`); up, every key that is up is damped at once. `{ring}`
  on a note is the pedal for that key alone.
- **Expression.** Velocity is all a piano has: a harder strike is louder and brighter (at velocity 1 the centroid of a strike's first 100 ms
  is 1.65 to 2.5 times what it is at 0.3, from C2 to C4; 1.2 to 1.4 times at C6, where the hammer is in contact with the string for about a
  period whatever the velocity). `!` a hard strike, `?` a ghost, `{stac}` short (the key comes up after 0.12 s). A piano cannot swell: motion
  comes from repeated notes and broken chords. A key struck again while it sounds is struck again on top of its strings' motion (no restart),
  so repeated notes (`A5 A5 A5 A5`) are clean. `~` means nothing.
- **In the mix.** The strike is the loudest moment: peaks stand 16 to 21 dB above the loudness (the honky-tonk's hard hammers the most), so
  leave the limiter some room. `reverb: 0.2` to `0.3` suits every preset but the electric grand (0.1 and a chorus). Low keys sound to the
  left and high ones to the right, as the player hears them (`width`): a part in the bass leans left; `width: 0` puts it all in the centre.

### Writing parts for the world percussion

`s.worldKit(preset)` is a kit like the acoustic kit, written in drum lanes; the preset chooses the kit and so the part names. Every part
is a drum, a gong or a stick that rings on: a stroke while it rings is a stroke on top of its ringing (not a restart), so fast repeated
strokes are clean and a part can be left to ring into the next bar.

| kit | parts (the low end in bold) | write | it cannot |
|---|---|---|---|
| `taiko` | **`odaiko`** (55 Hz, rings 2.6 s), `chu` (118 Hz), `shime` (420 Hz, short), `ka` (the rim), `clack` (two sticks) | the odaiko on the big beats, chu and shime between, `r` for the rim of a drum, `players: 3` for an ensemble | sound small: even one player is a big drum in a hall |
| `tabla` | **`ge`** (bent up from 86 to 113 Hz), `ka` (its dead slap), `na`, `tin`, `tun`, `te` (the small drum on `tune`) | cycles of 8 or 16 steps; `dha` is `ge` with `na`, `dhin` is `ge` with `tin` | a melody: the small drum has one note (`tune`) |
| `darbuka` | **`doum`** (95 Hz), `tek` (the ringing edge), `ka` (the other hand, softer), `slap`, `roll` (three taps) | the maqsum, the baladi, `ka` filling the off-beats, a `roll` into a doum | low notes other than the doum |
| `orchestral` | **`timpLo`**, `timpHi` (the key's tonic and fifth), **`granCassa`** (46 Hz, rings 2.8 s), `tamtam` (swells, rings 10 s), `piatti`, `snare` | timpani rolls as rising digits (`'123456789999'`), a hit of everything on a downbeat, the tam-tam a bar before a drop, `m` to choke it | a drum-kit groove: it is a section that marks the big moments |
| `crowd` | **`stomp`** (feet on boards, 68 Hz), `clap`, `snap` (`people`, 12 by default) | "stomp stomp clap" (`stomp: 'x.x.....'`, `clap: '....x...'`), claps on 2 and 4 | tight sixteenths: a crowd is 30 ms wide |
| `temple` | `bowl` (on `bowlNote`, rings 9 s), **`bell`** (a 98 Hz hum, rings 11 s), `gong` (420 Hz, its pitch rising), `mokugyo`, `chime` | a bowl or a bell every bar or two, the wooden fish on the beat, the chime on a phrase's last beat | fast rhythms on the bowl and the bell: they pile up |
| `metal` | `anvil` (1180 Hz), `pipe` (on `pipeNote`), **`sheet`** (a 52 Hz roar), `chain`, `clank`, **`hammer`** (78 Hz boom) | anvil and pipe as a melody of two clangs, clanks on the off-beats, the hammer as the beat, the sheet or the chain once in a while | a groove without space: the anvil and the pipe ring 2.6 and 3.2 s |

```ts run
const taiko = s.worldKit({ preset: 'taiko', players: 3 }, { reverb: 0.25 });
taiko.play(s.drums({ odaiko: 'X.......X.....x.', chu: '..x.x.x...x.x.r.', shime: 'x.xxx.xxx.xxx.xx', ka: '...x...x...x....' }), S.drop); // r: the chu's rim
const tabla = s.worldKit('tabla', { reverb: 0.15 });
tabla.play(s.drums({ ge: 'x.x.........x...', ka: '..........x.....', na: 'x...x...x.....x.', tin: '......x.....x...', te: '.x.x...x.x.x...x' }), S.verse); // kaharwa
const darbuka = s.worldKit('darbuka', { reverb: 0.15 });
darbuka.play(s.drums({ doum: 'x.......x.......', tek: '..x...x.....x...', ka: '.x.x.x.x.x.x.x.x', roll: '..............x.' }), S.verse); // maqsum
const orch = s.worldKit('orchestral', { reverb: 0.3 });
orch.play(s.drums({ timpLo: '1234567899999999|X...............', granCassa: '................|X...............', tamtam: '................|X.............m.' }), S.drop.end - 2); // a roll into a hit
const crowd = s.worldKit({ preset: 'crowd', people: 16 });
crowd.play(s.drums({ stomp: 'x.x.....x.x.....', clap: '....x.......x...' }), S.outro); // stomp stomp clap
```

- **The low end.** The parts in bold carry it: `odaiko`, `ge`, `doum`, `timpLo`, `granCassa`, `stomp`, the `bell`'s hum, the `sheet` and the
  `hammer`. Keep the kick out of their way: no kick on their beats (or no kick at all under a taiko or a stomp section), or `hp: 120` on the
  world kit when a kick and a sub own the bottom. A kit keys the sidechain only with `key: true` in its mix, and then only these parts do.
- **Balance inside a kit**, as a player plays it (the loudest 400 ms of one stroke at velocity 0.8, against the kit's first part): taiko:
  chu -2, shime -6, ka -10, clack -11; tabla: na -3, tun -3, tin -6, ka -8, te -10; darbuka: tek -2, slap -3, roll -4, ka -7; orchestral:
  timpHi -1, piatti -1, granCassa -2, tamtam -3, snare -6; crowd: stomp +1, snap -7; temple: bell +1, gong -1, chime -5, mokugyo -6;
  metal: hammer +2, pipe 0, sheet -1, clank -3, chain -4. Move a part with `<part>.gain` (`na.gain: -3`), never with velocity alone.
- **Hit characters.** `x`, `X` (accent), `g` (ghost), `1`-`9` velocity; `m` a muted stroke (the hand stays on the head, the gong is choked: the
  part rings a fifth as long until its next stroke, and what was ringing dies with it); `f` a flam (a soft grace stroke, then the stroke 20 ms
  later: write it where the grace goes); `r` the part's other stroke: the rim of `odaiko`, `chu` and `shime`, the centre of a kettledrum (dull
  and short), a rim shot on the `snare`, `ge` without the heel. `ka` (tabla) stops a ringing `ge`, `te` stops `na`, `tin` and `tun`, a `slap`
  stops the darbuka's ringing strokes.
- **Expression.** Velocity is level and brightness: a stroke at 1 is 14 to 21 dB louder than at 0.3 and its first 150 ms are brighter (the
  centroid 1.15 to 5.5 times higher): a softer stroke is a longer contact, and the upper modes wake only on hard strokes. Accents (`X`) on
  the big beats, ghosts (`g`) between: that is most of what makes a hand drum sound played.
- **Tuning.** `tune` (tabla), `timpLoNote`, `timpHiNote`, `bowlNote` and `pipeNote` follow the song's key by default (the key can be set before
  or after the channel), or take a note. `<part>.tune` moves any part by semitones on top of its note, and it can be automated while the part
  rings: `orch.auto('timpLo.tune', [[16, 0], [17, 5]])` is a pedal timpani's glissando.
- **Ensembles.** `players` (taiko, 1 to 4) doubles every stroke a few ms later on drums a few cents apart, across the stage: a kumi-daiko
  group. `people` (crowd, 4 to 24) is the size of the grandstand; a muted clap is a tight, cupped one.
- **In the mix.** Give every kit a reverb send (`reverb: 0.15` to `0.3`; the taiko and the orchestral kit want the hall). Their peaks stand
  12 dB and more above their loudness: leave the limiter room. The long rings (`tamtam`, `bowl`, `bell`, `piatti`, `sheet`) run on into the
  next section: end them with an `m` where the music stops.

The parameter tables and the presets of every instrument are in **Reference A** at the end of this guide; the presets are named for what they are for, so read the preset table of an instrument before you tweak parameters.

## 8. The mixer

Every channel is an instrument, then its insert effects, an optional compressor, filters and EQ, a fader, a pan and the sends. The second
argument of every factory is the strip:

```ts run
const pad2 = s.synth('supersaw-pad', {
  name: 'pad2', // used in automation paths and reports
  gain: -8, pan: 0.2, width: 1.2, // dB, -1..1, stereo width
  hp: 120, lp: 12000, eqMid: -2, eqMidFreq: 700, // filters and a 3-band EQ (all automatable)
  reverb: 0.3, delay: 0.1, // sends to the shared reverb and delay (0..1)
  duck: 0.7, // how much the kick ducks this channel (the sidechain)
  fx: [fx.chorus(), fx.drive({ drive: 6 })], // inserts, in order (section 9)
  comp: { threshold: -18, ratio: 3, attack: 0.01, release: 0.15, makeup: 2 }, // a compressor after the inserts
});
pad2.play(s.chords('Am', { octave: 3 }), S.outro);
```

`bus: 'music'` routes a channel to a bus made with `s.bus('music', { ...strip options })` instead of straight to the master; `key: true` makes
a channel's hits trigger the sidechain (kicks do by default); `mute: true` silences it while you work.

**Two different `gain`s.** `gain` in the mix options and `ch.auto('mix.gain', ...)` is the fader in dB. A guitar (and `fx.amp`) also has an
instrument parameter called `gain`, the amp's drive from 0 (clean) to 1 (high gain): `guitar.auto('gain', ...)` moves the amp,
`guitar.auto('mix.gain', ...)` the fader. A value outside a parameter's range, in an option or in an automation point, is an error that
names the range (`-6` for an amp's `gain` says so), not a silent clamp; while the song renders, LFOs may swing past the range and are
clamped.

**Starting gains.** The channel `gain`s (dB) the four example tracks and the Sound Check use; each balanced in the probe, so they are a sound first
mix for the same roles (then adjust with the probe's channel column and set the master trim last):

| part | gain | part | gain |
|---|---|---|---|
| kick | -3 | acid (`goa-acid`) | -9 |
| snare / clap | -4 to -5 / -8 to -9 | pads | -10 to -12 |
| closed hats | -7 to -8 (off-beat open hats -10) | supersaw chords (`supersaw-chord`) | -7 |
| shaker / tambourine | -13 / -10 | plucks, arps, e-piano | -6 to -9 |
| crash / reverse crash | -6 to -12 | leads | -4 to -9 |
| acoustic kit | -7 | risers, whooshes | -14 (a long build) to -9 (a short one) |
| sub | -8 | impacts | -4 to -8 |
| dark bass / rolling bass | -10 / -6 | rhythm guitars | -4 each |
| growl (with `sub: 0`, over a sub at -8) | -3 | bass guitar / lead guitar | -5 / -7 |
| plucked strings, a lead (sitar, oud, koto) | -5 to -7 | plucked strings under the mix (harp, nylon, santoor, strums) | -8 to -11 |
| piano, the lead or the only harmony (a ballad) | -4 to -6 | piano chords under a lead or with pads | -8 to -11 |
| world percussion as the beat (taiko, tabla, darbuka, crowd) | -7 (as the acoustic kit) | world percussion as colour over another kit (temple, metal, an orchestral hit) | -10 to -14 |

The voice is newer than these tracks and has not been balanced in a song yet; start it by its role: a choir like a pad (-10 to -12, under the
music), a soloist like a lead (-6 to -8), `vocal-chop` like a pluck (-7), each take of a gang shout a little under the rhythm guitars (-6), and
check it in the probe's channel column.

The brass is newer still and has not been balanced in a song either; start it by its role: a horn section or trumpet stabs like a lead (-6 to
-8; in punk a little under the rhythm guitars, -6), the muted soloist like a lead (-7), french horns like a pad (-8 to -10), the tuba like a
bass (-6), and check it in the probe's channel column.

The flute is newer still: a lead (-6 to -8). `tin-whistle` and `concert-flute` over a dense mix about -7, `shakuhachi`, `ney` and
`pan-flute` in a quiet place -6 to -8 (their breath counts in their loudness, so they read louder than they cut), `ocarina` -8; check it in the
probe's channel column.

Bright, busy parts (hats, shakers, tambourines, cymbals) are the usual cause of an overbright mix: the `high` and `air` columns of the probe
show it (section 12).

<!-- gen:mixer:strip -->
Automation path: `<channel>.mix.<param>`, e.g. `bass.mix.gain`.

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `gain` | 0 | -80 .. 24 | dB | Channel fader. |
| `pan` | 0 | -1 .. 1 |  | Stereo position (-1 left, 0 centre, 1 right). Constant-power for mono sources, balance for stereo ones. |
| `width` | 1 | 0 .. 2.5 |  | Stereo width of the channel (stereo sources only): 0 mono, 1 unchanged, 2 very wide. |
| `hp` | 20 | 10 .. 4000 | Hz | High-pass filter (12 dB/oct). 20 = off. |
| `lp` | 20000 | 200 .. 20000 | Hz | Low-pass filter (12 dB/oct). 20000 = off. |
| `eqLow` | 0 | -18 .. 18 | dB | Low shelf gain. |
| `eqLowFreq` | 110 | 30 .. 400 | Hz | Low shelf corner. |
| `eqMid` | 0 | -18 .. 18 | dB | Mid bell gain. |
| `eqMidFreq` | 1000 | 150 .. 8000 | Hz | Mid bell centre. |
| `eqMidQ` | 1 | 0.2 .. 8 |  | Mid bell width (higher = narrower). |
| `eqHigh` | 0 | -18 .. 18 | dB | High shelf gain. |
| `eqHighFreq` | 7500 | 2000 .. 16000 | Hz | High shelf corner. |
| `reverb` | 0 | 0 .. 2 |  | Send to the shared reverb (0..1; 0.2 is a typical amount). |
| `delay` | 0 | 0 .. 2 |  | Send to the shared tempo-synced delay (0..1). |
| `duck` | 0 | 0 .. 1 |  | How much the sidechain (the kick) ducks this channel: 0 none, 1 fully at each kick. |
<!-- /gen -->

**Sends.** One shared reverb and one shared tempo-synced ping-pong delay serve the whole song: set them once and open them per channel with
`reverb` / `delay`. Both can be automated (`reverb.time`, `delay.feedback`, `delay.return` ...) and ducked.

```ts run
s.setReverb({ time: 2.4, damp: 0.5, return: -9 });
s.setDelay({ time: '1/8.', feedback: 0.4, return: -10 }); // time: a note division ('1/8.', '1/4t') or beats
```

<!-- gen:mixer:reverb -->
Automation path: `reverb.<param>`.

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `time` | 2.4 | 0.1 .. 15 | s | Reverb time (RT60). |
| `damp` | 0.5 | 0 .. 1 |  | How much faster the highs decay than the lows. |
| `size` | 1 | 0.3 .. 3 |  | Room size (scales the delay lengths). |
| `preDelay` | 0.012 | 0 .. 0.3 | s | Pre-delay before the reverb starts. |
| `early` | 0.35 | 0 .. 1 |  | Level of the early reflections. |
| `mod` | 0.5 | 0 .. 1 |  | Modulation of the lines (keeps long tails smooth). |
| `lowCut` | 130 | 20 .. 1000 | Hz | High-pass on the wet signal (keeps the bass clean). |
| `highCut` | 9000 | 1000 .. 20000 | Hz | Low-pass on the wet signal. |
| `width` | 1 | 0 .. 1.5 |  | Stereo width of the wet signal. |
| `return` | -8 | -60 .. 12 | dB | Level of the reverb return into the mix. |
| `duck` | 0 | 0 .. 1 |  | Ducks the reverb return with the sidechain (clears space at each kick). |
<!-- /gen -->

<!-- gen:mixer:delay -->
Automation path: `delay.<param>`.

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `time` | 0.75 | 0.0625 .. 4 | beats | Delay time in beats (0.75 = dotted eighth, 0.5 = eighth, 1 = quarter). |
| `feedback` | 0.4 | 0 .. 0.95 |  | Repeats. |
| `pingpong` | 0.8 | 0 .. 1 |  | Left/right alternation of the repeats. |
| `tone` | 4200 | 500 .. 16000 | Hz | Low-pass in the loop (darker repeats). |
| `lowCut` | 160 | 20 .. 1500 | Hz | High-pass in the loop. |
| `drive` | 0.15 | 0 .. 1 |  | Soft saturation in the loop. |
| `mod` | 0.15 | 0 .. 1 |  | Slow pitch wobble of the repeats. |
| `return` | -9 | -60 .. 12 | dB | Level of the delay return into the mix. |
| `duck` | 0 | 0 .. 1 |  | Ducks the delay return with the sidechain. |
<!-- /gen -->

**Sidechain.** Channels with `key: true` (every kick, by default) trigger a ducking envelope at each hit, scaled by velocity; every strip, the
reverb and the delay can follow it with `duck` (0..1). A drum kit with a kick part keys it with its kick hits only; an acoustic kit does
not key it unless you ask for `key: true` (then only its kick does). `release` is the whole recovery, not a time constant: the ducked channel is
exactly back at full level that long after the hold. With the default `curve` and full depth it is back to -3 dB after a fifth of it, to about -1 dB
after a third and within 0.4 dB after half. At 140 BPM a sixteenth lasts 0.107 s, an eighth 0.214 s and a beat 0.43 s: `release: 0.1` lets a
rolling bass breathe between the kicks of a Goa track, 0.2 (the default) pumps on eighths, 0.3 to 0.4 on beats.

```ts run
s.setSidechain({ release: 0.2, curve: 1.4, attack: 0.004, hold: 0.02, depth: 1 }); // curve above 1 pumps: slow start, quick finish
```

<!-- gen:mixer:duck -->
Automation path: `duck.<param>`.

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `depth` | 1 | 0 .. 1 |  | Strength of the sidechain at velocity 1 (multiplied by each channel's `duck` amount). |
| `attack` | 0.004 | 0.0005 .. 0.05 | s | How fast the ducked channels drop at each kick. |
| `hold` | 0.02 | 0 .. 0.3 | s | Time the ducking is held at full depth. |
| `release` | 0.2 | 0.02 .. 1.5 | s | Recovery time: this long after the hold the ducked channel is back at full level exactly (a total, not a time constant). With the default curve and full depth it is back to -3 dB after a fifth of it, to about -1 dB after a third. |
| `curve` | 1 | 0.3 .. 4 |  | 1 = exponential recovery; above 1 the recovery starts slower and finishes quicker (pumping), below 1 the opposite. |
<!-- /gen -->

**Pump or duck?** The sidechain is one envelope for the whole song, started by the kick: every channel with `duck` dips together, on the kick's
hits. `fx.pump` (section 9, Reference B) is the same envelope started by a pattern of its own and applied to one channel. Use `duck` for the parts
that follow the kick (the sub, the bass, the growl); use `pump` for a part that should breathe on a rhythm that is not the kick's, such as future-bass
chords pumping on every beat while the kick plays the downbeat and its syncopations. `pump` takes the sidechain's `attack`, `hold`, `release` and
`curve` with the same meanings (a setting that works in `s.setSidechain({ ... })` works in `fx.pump({ ... })`: the gain follows the same curve to
within 1e-12), and its `depth` plays the part of the strip's `duck` (0 is off, an exact pass-through, and a change acts at once, also in the middle of
a duck). A channel can have both, and the two ducks multiply. The pump is locked to the song's beat grid: it does not drift, does not care how the song
is cut into segments and lands on the same frame as a kick written on the same step.

```ts run
// chords that pump on every beat on their own, while the kick and the sub keep the global sidechain
const pumped = s.synth('supersaw-chord', { name: 'pumped', gain: -9, fx: [fx.pump({ pattern: 'x...x...x...x...', depth: 0.8, release: 0.3, curve: 1.4 })] });
pumped.play(s.chords('Am | F', { octave: 3 }), S.drop);
pumped.ramp('fx.pump.depth', S.drop.bar, S.drop.bar + 4, 0, 0.8); // the pump grows in over the first four bars
```

**Master.** Trim, a tone shelf pair, a glue compressor, soft saturation, mono-bass and a look-ahead true-peak limiter (ceiling -1.4 dB,
inter-sample peaks detected on a 4x oversampled signal). **The trim is how you set the loudness of the whole track**: render, read the
probe's integrated LUFS and change the trim until it says about -14 (within 0.5 LU), with the true peak at or below -1 dBTP. Do it last,
after the mix is done.

```ts run
s.setMaster({ trim: 2.5, glue: 1, sat: 0.3 });
```

<!-- gen:mixer:master -->
Automation path: `master.<param>`.

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `trim` | 0 | -40 .. 40 | dB | Gain into the master chain: the knob that sets the loudness of the whole track (calibrate it so the probe reports about -14 LUFS). |
| `lowShelf` | 1 | -12 .. 12 | dB | Low shelf at 80 Hz. |
| `highShelf` | 0 | -12 .. 12 | dB | High shelf at 9 kHz. |
| `glue` | 1 | 0 .. 1 |  | Amount of the glue compressor (0 = bypass). |
| `glueThreshold` | -14 | -40 .. 0 | dB | Glue compressor threshold. |
| `glueRatio` | 1.8 | 1 .. 8 |  | Glue compressor ratio. |
| `glueAttack` | 0.03 | 0.001 .. 0.2 | s | Glue compressor attack. |
| `glueRelease` | 0.18 | 0.02 .. 1 | s | Glue compressor release. |
| `sat` | 0.25 | 0 .. 1 |  | Soft saturation of the master (0 = clean). |
| `monoBelow` | 90 | 20 .. 300 | Hz | Stereo information below this frequency is folded to mono. |
| `ceiling` | -1.4 | -6 .. -0.3 | dB | Limiter ceiling (true peak). -1.4 keeps the 16-bit WAV and any later resampling under -1 dBTP. |
| `release` | 0.09 | 0.01 .. 0.5 | s | Limiter release. |
<!-- /gen -->

**Buses.** A bus is processed after all its channels and before the master; it has the same strip as a channel (insert effects,
compressor, EQ, filters, gain), reachable in automation as `bus.<name>.mix.<param>`. A bus filter sweep over the whole drum bus or the
whole music bus is a classic transition (section 10).

```ts run
const music = s.bus('music', { hp: 30, comp: { threshold: -16, ratio: 2 } });
s.synth('string-pad', { name: 'strings', bus: 'music', gain: -10 }).play(s.chords('F', { octave: 3 }), S.outro);
music.auto('mix.lp', [[40, 20000], [47, 600, 'exp']]); // closes the music bus over the last bars before bar 47
```

## 9. Effects

Insert effects are recipes created with `fx.<name>(options)` and listed in a strip's `fx` array. They run in order, before the compressor
and EQ. Their parameters are automatable as `<channel>.fx.<name>.<param>`; a second effect of the same kind is called `drive2` (or
pass `name`).

The parameter tables of every effect are in **Reference B** at the end of this guide. In short: `fx.drive` (saturation: soft, tube, hard clip or wavefolder), `fx.chorus` (chorus / flanger), `fx.phaser`, `fx.crusher` (bit and sample-rate reduction), `fx.widener` (stereo width with the lows kept centred), `fx.gate` (a rhythmic trance gate locked to the song), `fx.pump` (a tempo-locked duck on one channel, with the shape of the sidechain: section 8), `fx.filter` (low-pass, high-pass, band-pass or notch with a tempo-locked LFO), `fx.delay` (ping-pong delay as an insert), `fx.reverb` (also the 80s gated reverb) and `fx.amp` (the guitar amp and cabinet on any channel).

## 10. Transitions and fills

What makes a drop land is made of a few small pieces. All of these run as written (given the channels of the worked example):

```ts run
// 1. a snare roll over the last two bars before the drop: eighths, then sixteenths with rising velocity
kit.play(s.drums({ snare: '1.2.3.4.5.6.7.8. | 1234567899999999' }), S.drop.bar - 2);
// 2. a riser under it (the hit length is the sweep length) and a reverse crash that ends exactly on the drop
riser.hit(S.drop.bar - 4, '', 1, 0, 16);
s.cymbal('reverse-crash', { name: 'swell' }).note(S.drop.bar - 1, 'A3', 4, 1);
// 3. an impact and a crash on the first beat of the drop
s.impact('impact-deep', { name: 'boom' }).hit(S.drop.bar, '', 1);
kit.hit(S.drop.bar, 'crash', 1);
// 4. a filter sweep on a whole bus that opens at the drop
const drumBus = s.bus('drums', {});
s.synth('noise-pad', { name: 'texture', bus: 'drums', gain: -14 }).play(s.chords('Am', { octave: 3 }), S.drop.bar - 4, 4);
drumBus.auto('mix.lp', [[S.drop.bar - 4, 400], [S.drop.bar, 20000, 'exp']]);
// 5. stop the pad a beat early so that the drop hits a silence: bars may be fractional
pad.play(s.chords('Am | F', { octave: 3 }), S.verse.end - 2, 1.75);
// 6. a delay throw on the last beat of a phrase, and a pitch dive
lead.set('mix.delay', 0.7, S.drop.end - 0.25);
lead.set('mix.delay', 0.1, S.drop.end);
lead.ramp('bend', S.drop.end - 1, S.drop.end, 0, -12, 'in');
// 7. a rhythmic gate chops a pad into a trance-gate pattern
s.synth('supersaw-pad', { name: 'gated', gain: -12, fx: [fx.gate({ pattern: 'x.xx.x.xx.x.xx.x' })] }).play(s.chords('Am | F', { octave: 3 }), S.drop);
// 8. an ending without an outro section: stop the last clips two beats early (a fractional bar), put a last chord and a boom on those two
// beats, and let the reverb and delay tails ring out (the track's `tail`, 3 s by default, then the fade-out)
lead.play(line, S.outro.bar, S.outro.bars - 0.5);
pad.play(s.chords('Am', { octave: 3 }), S.outro.end - 0.5, 0.5);
s.impact('impact', { name: 'boom3', gain: -6, reverb: 0.3 }).hit(S.outro.end - 0.5, '', 0.8);
```

More ideas: automate a high-pass on the pads (`pad.auto('mix.hp', ...)`) up to 800 Hz before the drop to thin the breakdown out; open the
`reverb` send of the snare for one hit; automate a growl's `lfoRate` from 1 to 2 to 4 over the last bars of a build; switch the drum
pattern to half time (kick on 1, snare on 3) for the breakdown; end a section with one beat of silence (leave the last beat out of every
pattern) before a crash.

## 11. Your own sounds

**A patch from the building blocks** needs no engine changes: a synth is layers + filter + envelopes + modulation. A patch is an ordinary
object: keep it in a constant, spread it, change one thing. Type the constant (`import type { SynthOpts } from '../song'`): without the
type, TypeScript widens `wave: 'saw'` to `string` and `tsc` rejects the object (the option types `SynthOpts`, `GrowlOpts`, `GuitarOpts`,
`BassGuitarOpts`, `AcousticKitOpts`, `RiserOpts`, `DrumOpts` and `KitPartSpec` are exported).

```ts run
const myPad: SynthOpts = {
  layers: [{ wave: 'saw', unison: 5, detune: 1 }, { wave: 'tri', octave: -1, level: 0.5 }],
  filter: 'lp', cutoff: 900, res: 0.2, envAmt: 1.5, fAttack: 0.6, fDecay: 1.5, fSustain: 0.4,
  attack: 0.5, release: 1.2, unisonDetune: 16, spread: 1,
  mods: [{ src: 'lfo1', dst: 'cutoff', amount: 0.8 }], lfo1Rate: 0.25, // a slow filter breath, tempo-locked
};
s.synth(myPad, { name: 'my-pad', gain: -6, reverb: 0.3 }).play(s.chords('Am', { octave: 3 }), S.outro);
s.synth({ ...myPad, cutoff: 500 }, { name: 'dark-pad' }); // a variation
s.synth({ preset: 'supersaw-pad', cutoff: 1200 }, { name: 'pad-1200' }); // start from a preset, change what you like
```

The preset tables are exported from `../song`: `SYNTH_PRESETS`, `DRUM_PRESETS` (every kick, snare, clap, hat, tom, cymbal and percussion
preset), `DARK_PRESETS`, `REESE_PRESETS`, `GROWL_PRESETS`, `ACID_PRESETS`, `SUB_PRESETS`, `RISER_PRESETS`, `IMPACT_PRESETS`, `ZAP_PRESETS`,
`AKIT_PRESETS`, `GUITAR_PRESETS` and `BASSG_PRESETS`. A preset's `opts` holds only what it changes from the defaults (Reference A lists
them per preset) and is typed loosely: copy values from there, and read a parameter with `ch.param('cutoff')` instead of from the table.

**A new instrument or effect** implements the `Instrument` / `Effect` interfaces (note on and off, `process` that *adds* into the
buffers, parameters) and is added with `s.add(name, (ctx) => new Mine(ctx), mix)` / `customFx(kind, name, make)`. Extend `ParamBase`
for parameters (specs with default, range, unit, doc: the same table that drives automation and validation), and use the DSP blocks
from `dsp`: band-limited oscillators (`sawBL`, `pulseBL`, `triBL`, `addSaw` ...), filters (`Svf`, `Ladder`, `Biquad`, `OnePole`), envelopes and
LFOs (`Adsr`, `Lfo`), delay lines and oversamplers, `Reverb`, `Compressor`, `KsString` (the guitar string), `GuitarAmp`, `Cabinet`, noise
and random generators (`Noise`, `Rng`) and the maths (`mtof`, `dbToLin`, `tanh3`, ...), all exported from `../song`. This file is
`sandbox/album/custom-instrument.ts`, rendered by a test:

<!-- gen:file:custom -->
```ts
// The custom instrument and effect of src/audio/album/README.md (the README embeds this file; tests/album-engine.test.ts renders it).
import { ParamBase, customFx, defineTrack, dsp, type Ctx, type Effect, type Instrument, type ParamSpecs } from '../song';

// ── an instrument: a mono band-limited saw through a resonant filter and an ADSR ─────────────────────────────────
const BUZZ_SPECS = {
  cutoff: { default: 1200, min: 50, max: 12000, unit: 'Hz', curve: 'exp', doc: 'Filter cutoff.' },
  res: { default: 1.2, min: 0.5, max: 12, doc: 'Filter resonance (Q).' },
  release: { default: 0.15, min: 0.01, max: 3, unit: 's', doc: 'Release time.' },
} satisfies ParamSpecs; // name, default, range, unit, doc: what automation, validation and the README tables are made from

class Buzz extends ParamBase<typeof BUZZ_SPECS> implements Instrument {
  readonly stereo = false; // a mono source writes only `l`; the channel strip pans it
  private readonly sr: number;
  private readonly env = new dsp.Adsr();
  private readonly filter = new dsp.Svf();
  private phase = 0;
  private dt = 0; // phase step per sample
  private gain = 0;
  constructor(ctx: Ctx, opts: Partial<Record<keyof typeof BUZZ_SPECS, number>> = {}) {
    super('Buzz', BUZZ_SPECS, opts); // the options are the starting values of the parameters
    this.sr = ctx.sr;
  }
  noteOn(note: number, vel: number): void {
    this.dt = dsp.mtof(note) / this.sr;
    this.gain = 0.15 + 0.5 * vel;
    this.env.set(0.003, 0.3, 0.6, this.params.release, this.sr);
    this.env.gateOn();
  }
  noteOff(): void {
    this.env.gateOff();
  }
  hit(): void {} // this is not a drum
  active(): boolean {
    return this.env.active; // idle instruments are skipped: say when the sound has really ended
  }
  process(l: Float64Array, _r: Float64Array, n: number): void {
    if (!this.env.active) return;
    this.filter.set(this.params.cutoff, this.params.res, this.sr); // read the (automated) parameters once per call
    let ph = this.phase;
    for (let i = 0; i < n; i++) {
      ph += this.dt;
      if (ph >= 1) ph -= 1;
      l[i] += this.filter.step(dsp.sawBL(ph, this.dt)) * this.env.next() * this.gain; // add into the buffer, never overwrite
    }
    this.phase = ph;
  }
}

// ── an effect: a tempo-locked tremolo ─────────────────────────────────────────────────────────────────────────
const TREMOLO_SPECS = {
  depth: { default: 0.7, min: 0, max: 1, doc: 'How far the level dips.' },
  rate: { default: 2, min: 0.0625, max: 32, unit: 'cycles/beat', doc: 'Speed, locked to the tempo (2 = eighth notes).' },
} satisfies ParamSpecs;

class Tremolo extends ParamBase<typeof TREMOLO_SPECS> implements Effect {
  readonly mono = true; // the same gain on both sides: a mono channel stays mono through it
  private readonly framesPerBeat: number;
  constructor(private readonly ctx: Ctx, opts: Partial<Record<keyof typeof TREMOLO_SPECS, number>> = {}) {
    super('Tremolo', TREMOLO_SPECS, opts);
    this.framesPerBeat = (ctx.sr * 60) / ctx.bpm;
  }
  processMono(x: Float64Array, n: number): void {
    const beat = this.ctx.transport.beat; // song position of x[0], so the tremolo never drifts from the beat
    const { depth, rate } = this.params;
    for (let i = 0; i < n; i++) x[i] *= 1 - depth * 0.5 * (1 - Math.cos(dsp.TAU * (beat + i / this.framesPerBeat) * rate));
  }
  process(l: Float64Array, r: Float64Array, n: number): void {
    this.processMono(l, n);
    this.processMono(r, n);
  }
  active(): boolean {
    return false; // no tail
  }
}

export default defineTrack({ id: 'custom', title: 'Custom Instrument', genre: 'Test', bpm: 120, bars: 4, tail: 1 }, (s) => {
  s.key('A', 'minor');
  // s.add(name, make, mix): the new instrument is an ordinary channel from here on
  const buzz = s.add('buzz', (ctx) => new Buzz(ctx, { cutoff: 900 }), { gain: -6, reverb: 0.1, fx: [customFx('tremolo', 'tremolo', (ctx) => new Tremolo(ctx))] });
  buzz.play(s.notes('A1 . A1 A1 . A1 C2 . | A1 . A1 A1 . E2! D2 - | A1 . A1 A1 . A1 C2 . | G1 . G1 G1 . B1 D2 -', { res: 2 }), 0, 4);
  buzz.ramp('cutoff', 0, 4, 400, 4000, 'exp'); // your parameters are automatable like the built-in ones
  buzz.auto('fx.tremolo.depth', [[0, 0], [2, 0], [3, 0.9]]); // so are the parameters of your effect
});
```
<!-- /gen -->

Rules for your own DSP: add into the buffers (never overwrite); keep per-sample work cheap and allocation-free; return `false` from
`active()` when the sound has really ended (idle instruments are skipped, which is what keeps long arrangements cheap); use
`MonoTracker` (exported) for last-note priority and real slides in a monophonic instrument, and then declare `readonly slides = 'tie' as const` on the
class: the song then ties a slid note to the note before it (also when humanize moves its start a few milliseconds) and the probe's listing warns about
slide marks that cannot tie; read tempo and position from `ctx.bpm` and `ctx.transport.beat` to stay locked to the song; use `ctx.seed` for anything
random.

## 12. Checking your work without listening

**The render probe** is your ears. `ALBUM=1 ONLY=<id> npx vitest run tests/probes/album-render.test.ts` renders the track (10-20 s for a
full-length track), writes `previews/album/<id>.wav` and `<id>.report.txt` (and, with `SPEC=1`, `<id>.spec.png`) and prints the report. This
is the Sound Check's, shortened (your numbers will differ):

```
=== sound-check "Sound Check" (Test, 140 BPM) ===
  length 70.36 s (ALBUM says 70.36 s), built in 109 ms, rendered in 2.15 s = 32.7x real time
  integrated -14.00 LUFS (target -14; ...), short-term max -10.9 LUFS, true peak -1.24 dBTP, sample peak -2.27 dBFS
  DC 2.6e-4 / 2.6e-4   rms -16.4 dBFS   first/last sample 0.00000 / 0.00000

  arrangement (bars, section, channels that play notes or hits in it):
     14-15  sub            sub(2) boom(1)
     15-17  dark-bass      main-kick(8: 8 accent) dark(32: 1 accent)
     17-19  supersaw       supersaw(18)
     19-21  pluck-arp      arp(16) trance-pluck(13)

  automation (path: bar:value points, (curve) into a point; lfo settings):
    acid.cutoff: 8:260 10:1500(exp)
    growl.lfoRate: 10:1 11:1(step) 11.5:2(step) 11.75:4(step)

  section              LUFS   TP dBTP  width dB    sub  bass lowmid   mid upmid  pres  high   air   channels (rms dBFS over the whole section)
  sub                  -13.4     -5.2     -32.2    -15   -15   -30   -48   -76   -91  -100  -107   sub -16, boom -22, reese -43
  dark-bass            -11.3     -4.2     -53.8    -17   -15   -18   -26   -34   -45   -55   -61   main-kick -14, dark -17, boom -46
  supersaw             -17.9     -9.9      -2.6    -51   -64   -25   -28   -33   -38   -43   -56   supersaw -24, main-kick -51, dark -57
  pluck-arp            -18.6     -4.9      -8.6    -51   -33   -25   -27   -32   -37   -42   -53   arp -26, trance-pluck -28, supersaw -52
```

How to read it:

- **Arrangement and automation** are listings of what you wrote, as the engine registered it: a channel missing from a section means no
  `play` reached it; a lane on the wrong path or in the wrong bars shows here (no audio needed). A note is counted in the section it was written
  in, so a humanised or pushed note that lands a few milliseconds before a section line still counts in its own section. Each lane is `bar:value`, with the curve
  into a point in brackets.
- **LUFS** is the integrated loudness of the section (BS.1770, gated), **TP** its true peak, **width** the side energy against the mid in dB
  (0 = as wide as it gets, below -20 = nearly mono: right for drums and bass).
- **Bands** are the power of the mono mix in eight bands, in dB re full scale: the mean square of the part of the signal that lies in the band, so
  the eight add up to the mix's own power (a full-scale sine reads -3 dB, and a mix at -18 dBFS rms has its loudest bands around -22): `sub`
  20-60 Hz, `bass` 60-150, `lowmid` 150-400, `mid` 400-1200, `upmid` 1.2-3 kHz, `pres` 3-6 kHz, `high` 6-12 kHz, `air` above 12 kHz. Read a row
  left to right for the balance: from `mid` upwards it should fall away; a `pres`, `high` or `air` more than 3-4 dB above `upmid` is bright and
  harsh (hats, shakers, tambourines, cymbals and bright leads are the usual cause), a `sub` far above `bass` is boomy. Read a column top to
  bottom for how the sections differ. To find out *which channel* a band comes from, use `BANDS=1` (next).
- **`CLASH=1`: the harmony check.** Numbers and pictures cannot tell a right note from a wrong one; the score can. `CLASH=1` lists every place
  where two pitched notes sound together a minor second or a minor ninth apart (C5 over a B4, a Db5 over the C of a C chord: the intervals that
  sound like a mistake) and, below C3, a major second (two bass notes a tone apart are mud), grouped by bar with the channels and the notes:
  `bar 39 (beat 3): lead F5 / saws E4, minor 9th (4 sixteenths)`. It reads the score, not the audio (notes from start to end, not their release
  tails; drums, muted channels and ghost notes are left out, and a one-voice instrument, a mono or legato synth or a bass, is never compared with
  itself: its notes overlapping for a moment are a slur), so it is instant. A clash can be meant (a passing note, an appoggiatura that
  resolves on the next sixteenth); one that lasts several sixteenths on a strong beat usually is not. Run it after every change of notes or
  voicings; `song.clashes()` returns the same text in code. `no clashes` is the goal for a lead over its chords. `CLASH=2` also checks the
  synths' octave layers above the written note (`supersaw-chord` sounds every note an octave up too) against the other parts: a harmony line a
  semitone under the chords' upper octave shows up there. A major-seventh chord in `supersaw-chord` is the usual case: in close position its
  octave layer puts the root a semitone over the seventh (Cmaj7: the layer's C5 over the B4), and an arpeggio that crosses the octave does the same;
  voice the chord without its root (the bass has it) or spread it (`spread: 'open'`). `CLASH=3` checks everything `CLASH=2` does, and also looks on a
  thirty-second grid (a note too short to be caught by it is looked at once, in its middle) and lists the same clashes one and two octaves wider
  (25 and 37 semitones: `minor 9th and an octave`, `minor 9th and two octaves`); the bass rule stays a tone below C3. In code:
  `song.clashes({ layers: true, fine: true, wide: true })`.

  What the check does not see. `CLASH=1` and `CLASH=2` sample the score on sixteenths (a little after each), so a note shorter than a sixteenth
  that falls between two samples is never compared: fast runs, 32nd rolls, grace notes (`CLASH=3` sees them). They flag distances of exactly 1 and
  13 semitones, so the same clash two or three octaves wide passes (`CLASH=3`). `CLASH=2` counts only the octave layers of a synth whose
  `level` is at least 0.3 of its loudest layer's. The check reads the score, not the audio: a short note that rings on in its release (a bell, a pluck with a long release, a guitar
  with `{ring}`) is compared only while it is written, not with what follows it while it rings; and a mono voice played with `gate` above 1 has
  its written tail compared with the other channels, although the voice itself has moved on to the next note.
- **`BANDS=1`: which channel owns a band.** The probe renders every channel that sounds alone (with the master's glue and saturation off, so that
  the numbers add up the way the mix's do; one extra render per channel, a few seconds each) and prints, for every section, the band levels of
  each channel under the mix's own row. A `.` means more than 25 dB under the mix in that band. In the Goa example's groove section:

```
  section / channel       sub  bass lowmid   mid upmid  pres  high   air
  groove                  -20   -19   -21   -26   -33   -39   -35   -34   (the mix)
    kick                  -20   -18   -20   -26   -33   -42   -49   -54
    bass                  -21   -25   -28   -32   -39   -55     .     .
    shaker                  .     .     .     .     .   -47   -36   -34
    ohat                    .     .     .     .   -54   -43   -37   -36
```

  The kick carries the sub and the bass bands, the bass and the acid the lowmid and mid, and the shaker and the hat are the whole of `high` and
  `air`: if those two columns stand out, they are what to lower.
- **`PERBAR=1`: the loudness bar by bar.** A table with one line per bar: the section it is in, its integrated loudness (gated, from the 400 ms
  blocks that lie inside the bar) and its loudest 400 ms block (the momentary maximum), with a row of `#` (one per LU above -30) to read by eye. It
  finds what the section table averages away: the quiet bar inside a loud section, a build that grows louder than its drop, the bar where a
  fade starts. A bar shorter than 0.4 s (above 600 BPM) is read from the one block that starts in it.
- **`SOLO=acid,bass`: listen to some channels only.** The probe renders only those channels (the files get a `.solo-acid+bass` suffix and the
  loudness gates are skipped), so the tables and the spectrogram show just them. In code: `s.solo('acid')`, `s.solo(handle)` or a list
  (`s.solo(['acid', 'bass'])`; `s.solo(null)` hears everything again). `mute: true` or `ch.mute()` takes a channel out the other way round; the
  arrangement listing marks a muted channel `[muted]`.
- **`BARS=16-24`: zoom the spectrogram.** The picture shows only those bars (as wide as ever, so the detail grows with the zoom, and the faint
  lines then mark every bar). A growl's wobble, an acid line's cutoff arcs or a trance gate only show up zoomed, and alone:
  `SOLO=growl SPEC=1 BARS=8-12`.
- **`SIDE=1B`: one side of an album.** The album number, then the side letter (`1A`, `1B`, `2A`, `2B`): the probe renders only the songs of
  that side (like `ONLY`, for several songs), and works together with the other switches.
- **`MP3=1`: the album as MP3s.** After each song's WAV, the probe encodes it with `ffmpeg` (it must be on PATH; LAME VBR at `-q:a 0`) to
  `previews/album/vol<album>-side-<a|b>/<NN> <Title> (<Genre>).mp3`, where `NN` is the song's place in the side's running order (`00` for a
  song not placed yet, section 16): `ALBUM=1 SIDE=1A MP3=1` makes side A of Vol. 1 in order. A file of the same song under another number is
  removed first, so a new running order leaves no duplicates. Without ffmpeg, or when it fails, the report says so in one line and the probe
  carries on. It works with `ONLY`, `SIDE` and plain `ALBUM=1`, not with `TRACK` (a file that is not on the album) or `SOLO`.
- **Channels** are the rms of each channel over the whole section (post fader, before the master, left and right averaged, dBFS), loudest first, so
  a part that plays one bar of eight reads 9 dB lower, a channel that is silent in a section does not appear, and a `master.trim` fade shows only in the
  LUFS column. A preset alone at `gain: 0`
  reads 0 to 4 dB below its calibrated LUFS (section 7: rms is not K-weighted, and a bass weighs less), and the master compresses the sum,
  so use the column to compare channels with each other: anything more than about 12 dB under the loudest melodic channel will hardly be heard.
- **Loudness.** The target is -14 LUFS integrated with the true peak at or below -1 dBTP. The probe asserts it (-15.5 .. -12.5 passes), together
  with finite output, no DC and a silent first and last sample, so a track that misses the target fails with a message that says by how much.
  **`AUTOTRIM=1` finds the master trim for you**: it renders up to five times and prints `s.setMaster({ trim: 3.7 })` (or, when
  `master.trim` is automated, the dB to add to each value); a plain "trim by X dB" estimate would undershoot, because the master compresses.
- **A bigger drop.** A drop should be 1.5-3 LU louder than the section before it, but loudness is mostly kick and bass, and the master glue
  and limiter flatten what you add: more parts in the drop barely move the number. Take level out of the section *before* the drop instead:
  half-time drums or no kick for a few bars, `set('mix.gain', ...)` 3-6 dB lower on the bass and the hats until the drop, a high-pass
  on the pad (`pad.auto('mix.hp', ...)`), a quieter pad. A break without a kick at all may land 4 LU or more under the drop: that is fine.
  What makes a *build* loud is its risers, noise washes and snare rolls (a first draft of the dubstep example had its riser at -6 and the
  build came out louder than the drop): lower them first (a riser at -14, a wash at -15, the roll at velocity 0.7).
- **Pitch moves the number.** The same bass line reads about half an LU louder a sixth higher (K-weighting favours the higher notes), so a
  section whose bass sits high can read louder than a drop on the low tonic without being any fuller. Compare sections on the same root, or
  allow for it.
- **The render speed** in the report's first line depends on what else the machine is doing: it read about 30 % under the lab's `profile.ts` while
  other renders ran. For the CPU budget (section 13) use `profile.ts` on a quiet machine.
- **Printing from a track or a test:** use `process.stdout.write('...\n')`; `console.log` output can be swallowed by the test reporter.

**Scripts.** To look at a track without rendering it, or to run your own analysis, write a script and run it with
`node sandbox/album/run.mjs path/to/script.ts` (any TypeScript file: its imports are bundled; print with `process.stdout.write`). A track module
is imported by path; `defineTrack(...)` returns a `TrackDef`, `build(sampleRate)` composes it into a `Song`, and the song has `describe()`,
`describeAutomation()` and `toRenderer()`:

<!-- gen:file:script -->
```ts
// A script that builds a track, prints its arrangement and automation without rendering anything, then renders it block by block (the way
// the player does) and measures it. Run any script like this one with:  node sandbox/album/run.mjs sandbox/album/lab/script-example.ts
import soundCheck from '../../../src/audio/album/sound-check'; // a track module: import it by path (the album's index.ts needs Vite)
import { measure } from '../../../src/audio/album/measure';

const sr = 48000;
const song = soundCheck.build(sr); // defineTrack(...) returns a TrackDef: build(sampleRate) composes the track and returns the Song
process.stdout.write(`${song.describe()}\n\n${song.describeAutomation()}\n\n`); // the arrangement (note counts, articulations) and the automation lanes

const r = song.toRenderer(); // the streaming renderer of the player: r.frames and r.render(l, r, n)
const L = new Float32Array(r.frames);
const R = new Float32Array(r.frames);
const bl = new Float32Array(4096);
const br = new Float32Array(4096);
for (let pos = 0; pos < r.frames; ) {
  const n = r.render(bl, br, Math.min(4096, r.frames - pos)); // any block size gives the same samples
  L.set(bl.subarray(0, n), pos);
  R.set(br.subarray(0, n), pos);
  pos += n;
}
const m = measure(L, R, sr); // integrated LUFS, true peak, DC ...
process.stdout.write(`${(r.frames / sr).toFixed(1)} s, ${m.lufs.toFixed(2)} LUFS, true peak ${m.truePeakDb.toFixed(2)} dBTP\n`); // console.log may be swallowed by vitest
```
<!-- /gen -->

**The spectrogram** (`SPEC=1`) is one picture of the whole track: time runs left to right (a coloured strip on top marks the sections, bright
vertical lines their starts, faint ones every four bars), frequency runs bottom to top on a log scale from 30 Hz to 16 kHz (faint horizontal
lines at 50, 100, 200, 500 Hz, 1, 2, 5, 10 kHz, brighter at 100 Hz, 1 kHz and 10 kHz), brightness is level, tilted by 4.5 dB per octave so
that bass and treble show on one scale. An AI agent can open the PNG directly. Kicks are short arcs falling to the bottom, bass lines
bright horizontal bars at the bottom, snares and hats vertical stripes, builds rising diagonals, filter sweeps moving bright regions, a held
pad a band of horizontal lines; a drop should be a fuller picture than the break before it. (The change of texture at about 700 Hz is
where two analysis windows meet.)

**The instrument lab** renders one instrument alone, without the master chain, and prints peak, rms, LUFS, spectral centroid, decay time
and band energies; it writes `.cache/album-lab/out/<factory>-<preset>.wav`, `.spec.png` (the probe's picture: log frequency) and `.wave.png` (the waveform of the first 0.6 s):

```
node sandbox/album/run.mjs sandbox/album/lab/instrument-lab.ts darkBass darksynth-bass --pat "A1 . A1 A1 . A1 C2 . | A1 . A1 A1 . E2 D2 -" --bpm 128 --bars 2
node sandbox/album/run.mjs sandbox/album/lab/instrument-lab.ts acousticKit punk-kit --bpm 180 --lanes "kick:x...x.x.x...x.x.,snare:....x.......x..."
node sandbox/album/run.mjs sandbox/album/lab/instrument-lab.ts synth supersaw-pad --pat "[A2,E3,A3,C4]:16" --set cutoff=900
```

Other tools in `sandbox/album/lab/`: `guitar-lab.ts` (tuning, spectrum against a reference curve, envelopes and harmonics of the guitar),
`levels.ts` (the loudness of every preset), `profile.ts` (CPU time per channel of a track: `node sandbox/album/run.mjs sandbox/album/lab/profile.ts <track>`,
where the track is a file such as `sandbox/album/wip/my-track.ts`, the id of an album song, or the Sound Check by default; section 13), `bench.ts` (CPU cost of the engine's parts),
`fuzz.ts` and `fuzz-mix.ts` (every parameter of every instrument, effect and mixer section at its extremes: nothing may blow up),
`fuzz-pattern.ts` (random notation and transforms: nothing may hang), `qa.ts` (every preset: clicks at note ends, silent tails, DC, velocity
response, stereo balance), `drum-report.ts` (numbers for every electronic drum), `evidence.ts` (the measurements quoted in section 15),
`speed.ts` (the render speed of a dense 3.5-minute track), `hash-album.ts` (the SHA-256 of the audio of every track of the album and of the Sound Check:
run it with `--save before.json` before a change to the engine and with `--check before.json` after it; with every new feature off, no hash may move)
`pump-lab.ts` (how close `fx.pump` is to the sidechain, where its ducks land, what it costs), `growl-dive-lab.ts` (the growl's pitch envelope against the integral of the intended
frequency), `growl-width-lab.ts` (the decorrelators compared, and the growl's width band by band: side-to-mid, correlation, cost), `click-lab.ts` (the synth's attack click: its centre, decay, level against the body, cost) and `golden-renders.ts` (plays scripted notes through
one instrument the way the engine does, and hashes the growl and the synth: the tests keep them bit-identical while the newer options are off).

**Tests**: `npx vitest run tests/album-engine.test.ts` (about 15 s) checks determinism, block-size independence, the master of the Sound
Check (peak, loudness, DC, clean start and end), the pitch of the instruments, the kick on the beat grid, the notation, the mixer, the
metadata of every track of the album and that the first seconds of each render cleanly, and that this README is up to date and its code
runs and type-checks. It does **not** measure the loudness of your track: the probe does (above). After changing a parameter, a preset, an
example or the README, regenerate the tables and `sandbox/album/readme-snippets.ts` with `DOCS=1 npx vitest run tests/probes/album-docs.test.ts`.

**A checklist before you call a track done:** every section declared and named; each section's loudness and channel table makes sense;
kick and sub not fighting (duck the sub and the bass with `duck`, or keep their notes off the kick); trim set for -14 LUFS; true peak
<= -1 dBTP; the first and last seconds sound intended (an intro and an outro composed, not cut); something changes every 4-8 bars; the
engine test file is green; `npx tsc --noEmit` is clean (vitest does not type-check); the render is well above real time (section 13).

## 13. CPU budget

The renderer runs in a worker during a race: the target is a dense 3.5-minute track in under 20 s on one core (10x real time). Measured
with `sandbox/album/lab/bench.ts` on the development machine (12th gen Intel Core i5-12600HX, node 24, 48 kHz): milliseconds of CPU per
second of audio.

| part | ms per second |
|---|---|
| shared reverb / ping-pong delay / master chain | 5 / 2 / 2 |
| supersaw pad or chord, 4 notes held | 7.5-8.5 (each extra unison voice per note costs about 0.15) |
| warm pad, fm e-piano (4 notes) | 6 / 5 |
| supersaw lead (mono) | 3.6 |
| dark-pluck arpeggio in sixteenths | 10 |
| dark bass / growl / acid / reese (held note) | 4.6 / 8 / 4 / 3 |
| guitar pair (2 takes, power chords in eighths) / one take | 13 / 7 |
| bass guitar (eighths) | 4 |
| acoustic kit, busy punk bar (the room alone is 5.5) | 13 |
| electronic drum kit, busy bar | 3-4 |
| chorus / drive insert | 1.6 / 1.5 |
| pump insert (`curve` 1 / a bent `curve`, ducking half of the time) | 0.3 / 1.0 |
| growl with a `width` (the stereo side, on top of the 8) | +0.6 |
| voice: `choir-aah`, 4 notes held (16 singers) / `monks`, 3 notes (18 singers) / `gang-shout`, 2 notes (12 singers) | 7.5-8.5 / 7 / 5.5 |
| voice: `vox-lead` / `throat` / `vocal-chop` in sixteenths at 150 BPM | 2 / 3.5 / 6 |
| brass: `trumpet-section`, a 3-note chord (9 players) / `horn-section`, 3 notes with the octave (18 players) / `horns-epic`, 2 notes (8 players) | 5.5-6 / 10 / 5 |
| brass: `muted-trumpet` / `plunger-trumpet` with its wah / any other soloist | 1.5-1.8 / 1.9 / 1.1-1.5 |
| flute: one line, any preset / `voices: 4`, a 4-note chord | 1-1.5 / 4 |
| plucked strings: a harp arpeggio of eight ringing notes / the sitar with its sympathetic strings | 4.2 / 3.9 (a ringing string 0.3, a body 1.3, the eight sympathetic strings 1.3) |
| piano: a four-note chord held / ten notes with the pedal down | 5.9 / 11.2 (a sounding key about 1, the soundboard 1.9, the pedal's undamped strings 1.9) |
| world percussion, a busy bar of a kit (its typical bar, every part struck at least once a bar) | 1.3 to 2.5 (the orchestral kit with its tam-tam and cymbals struck every bar 5; the taiko with four players 6); the buffers of the long metal are built once per track, for the parts the track uses (the tam-tam 0.3 s, the others 20 to 100 ms) |

A mix of 12 busy channels costs 70-90 ms per second (11-14x real time); the sound check, which plays one instrument at a time, renders at
about 33x. Idle channels cost nothing (instruments that are silent are skipped), so arrangements that bring instruments in and out are
cheap. The costly levers: unison voices (`unison`), polyphony (`voices`, long `release` on chords), arpeggios of overlapping plucks,
stereo ladder filters (`filter: 'lp'`, the 12 dB state-variable filter, is cheaper for pads), guitar takes (`takes: 1`; a double-tracked guitar
costs about 10 ms per second of audio whatever its `voices`: the cost is its two amps) and the acoustic kit's room (`room: 0.15` costs the same as
`room: 0.8`; only 0 turns it off). On the voice a singer costs about 0.2 ms per second and a note about 1 ms (its source filters); a note with a
vowel of its own (a `{ah}` articulation, `vowelEnv`, the legato soloists) has its own vocal tract, about 1 ms more, while the notes of a chord on the
instrument's vowel share one. On the brass a player costs about 0.45 ms per second and a note about 0.4 ms more (its envelope and breath); the bell, the low-pass and the mute run once for the whole instrument, so a chord costs its players and little else. On the flute a pipe costs about 1 ms per second while it sounds (its tone about 0.7, its breath 0.3; the ocarina, with no breath, 0.8). To see where your own track's time goes, profile it channel by channel (best of three renders, in ms per second
of audio and as a multiple of real time): `node sandbox/album/run.mjs sandbox/album/lab/profile.ts src/audio/album/tracks/<id>.ts` (or a file in
`sandbox/album/wip/`, or just the id of an album song).

## 14. Genre starting points

Starting points, not rules. Gains are in dB on top of the calibrated levels (the table of starting gains is in section 8); the snippets are patterns of the shapes meant, adapt keys. Each genre has a complete track in `sandbox/album/examples/`.

**Darksynth / cyberpunk (95-130 BPM).** Kick `darksynth-kick`, snare `darksynth-snare` with `fx: [fx.reverb({ gated: true })]` (the 80s gated
snare), layered with `big-clap`; `closed-hat` on sixteenths with `o` on the last step. Bass: `darkBass` on sixteenths with a few `!` accents
and `~` slides, plus a `sub` doubling the roots, both with `duck: 0.8`. Arps: `synth('dark-pluck')` over `s.arp(chords, { order: 'updown',
octaves: 2 })` into a dotted-eighth delay; pads `supersaw-pad`; the hook on `supersaw-lead` (delay 0.3, reverb 0.25); `brass-stab` hits;
for a half-time section put the snare only on beat 3 and use `dark-sustain` bass with long notes. Minor keys (E, F#, A, C#); the harmonic
minor's raised seventh (`#7`, or the V chord `B7` in E minor) adds tension. Builds: section 10. Voices: `choir-ooh` low under the pads makes
them darker and human; `robot` with a vowel per note (`A3{oo} C4{ah} E4{ee}`) is a machine motif that belongs to the genre; `vox-breathy` through
a dotted-eighth delay for a melancholy hook; `monks` drones under a half-time section. Brass: the `muted-trumpet` is the noir city's soloist, slow and sparse over a pad with reverb 0.3 and a slap delay; `horns-epic` swells (long notes, `attack` 0.3) under a build; `trombone-section` low stabs doubled by the dark bass. Flute: the `shakuhachi` is the cry over the neon city, in the intro or a breakdown over a pad, slow, with long notes and reverb 0.4; a `concert-flute` hook doubled an octave over a synth lead cuts through a dense mix.

**Goa trance (140-148 BPM).** Kick `psy-kick` four on the floor (`s.hits('X...X...X...X...')`). The rolling off-beat bass is
`s.synth('psy-bass', { gain: -6, duck: 1 })` playing `prog.roots({ rhythm: '.xxx.xxx.xxx.xxx', len: 1, low: 28 })`, the three sixteenths after each
kick: its saw restarts on every note, so every sixteenth hits the same (Third Eye Highway's roll, sd 0.03 dB from note to note), it is mono, and
`len: 1` keeps each note inside its sixteenth so that the third one does not ring into the kick. (`s.reese('rolling-bass')` is the older recipe:
its free-running detuned saws make the notes wander over about 8 dB; `sandbox/album/lab/goa-roll.ts` measures both.) Set `s.setSidechain({ release: 0.1 })`: the duck is gone 0.1 s after its hold, so the first off-beat
sixteenth (0.106 s after the kick at 142 BPM) is within 0.1 dB of full level (with the default 0.2 it is still 0.8 dB down). Acid: `acid('goa-acid')` sixteen-step lines (gain -9) with `!` accents and `~` slides on the
notes you glide into (`'F#2 . F#3! F#2 G2 A2~ ...'`: `G2 A2~` glides, `. A2~` would not), and `ramp('cutoff', ...)` over the groove (300 to 2000 Hz,
then 900 to 2400 in the drop). Arps and leads: `trance-pluck` (-7) over `s.arp(chords, { order: 'up', octaves: 2, res: 4 })`, `trance-lead` (-6)
with long legato phrases; open hats on the off-beat eighths (`'..o...o...o...o.'` on a `hat`, -10), `shaker` (-13) and `tambourine` (-10)
sixteenths, a `crash` on the first bar of a section; pads (-12) through `fx.gate({ pattern: 'x.xx.x.xx.x.xx.x' })`, with `fx.gate.depth` at 0.4 in
the break and 1 in the drop. Hats, shakers and tambourines are what makes a Goa mix bright: if `high` and `air` stand out in the probe, `BANDS=1`
shows which of them to lower. Keys: `s.key('F#', 'phrygian')`, `'E', 'phrygian'`, `'harmonic minor'` or `'phrygian dominant'` (the lowered second
gives the exotic colour); a long build with a `riser` over the whole break (16 beats), a `reverse-crash` that ends on the drop, and a break without
the kick for 4-16 bars. Voices: a `monks` or `throat` drone on the root in the break (`throat` with `overtone` stepped through 8 10 12 9 is a whistle tune over it, and the
harmonic series is the genre's own scale), `chop-pad` with `vowelLfo: 1, vowelRate: 0.5` for pads that talk on the beat, `choir-high` in the
euphoric breakdown. The brass has little place in Goa; a `french-horn` theme or a `horns-epic` swell can be the cinematic moment of a breakdown. The flute has a place in Goa's world-music side: a `bansuri` or a `ney` line in `phrygian dominant` over the breakdown's pad (slurs, a delay 0.2), or a short `pan-flute` motif in the intro. A complete, balanced track: `sandbox/album/examples/goa.ts`.

**Melodic dubstep (140-150 BPM, half time).** Kick `punchy-kick` or `808-kick` on beat 1 plus syncopations that stay off the snare
(`X.........x.....`): in half time the snare owns beat 3, so a kick there would sit under it; `trap-snare` and `clap` only on beat 3 of each bar
(`'........X.......'`); rolling `closed-hat` sixteenths with ghost hits (`'x.xgx.xgx.xgx.xg'`, -8). Emotional minor progressions:
`s.chords('Fm | Db | Ab | Eb', { octave: 3, lead: true })` in `supersaw-chord` (-7, `duck` 0.9; held, or re-struck with
`.rhythm('x..x..x...x..x..')`: a rhythm shorter than the chord loops inside it), `fm-epiano` or `pluck` arps. The drop: `s.growl('dubstep-growl')`
(-3) on held notes of one or two beats (`'F1:6 . . F1:4 F2:4'`); give the growl `sub: 0` and `hp: 60` in its strip when the bottom is a separate
`s.sub('sub-sine')` (-8) on `prog.roots({ low: 28 })` (otherwise two subs add up and beat); automate `lfoRate` 1 -> 2 -> 4 at the end of each
phrase; for short, rhythmic growl notes use `lfoSync: 'beat'`, which keeps the wobble on the beat grid whatever the notes do. `supersaw-lead`
melodies (-6). Transitions: `s.riser('riser')` under the whole build (-14), `s.riser('noise-wash')` (-15) and `s.riser('whoosh')` (-14) are presets of
the same factory, a snare roll with rising velocity (at 0.7 of full), `s.impact('impact')` on the first beat of the drop. The loudness of a build
comes from exactly these, so set them first (a riser at -6 made a build louder than its own drop) and let `chords.auto('mix.hp', ...)` and a
closing filter on a `music` bus take the rest out of it. Sidechain strongly: `duck` 0.8-1 on chords, 0.7 on the growl, 0.9 on the sub,
`s.setSidechain({ release: 0.25, curve: 1.4 })`. Future-bass chords that pump on a rhythm of their own, not the kick's, take `fx: [fx.pump({ pattern: 'x...x...x...x...', depth: 0.8, release: 0.3, curve: 1.4 })]`
in their strip, with a light `duck` or none: they duck on every beat (`'x.x.x.x.x.x.x.x.'` ducks on every eighth, and a bar line makes a longer pattern:
`'x...x...x...x... | x...x...x..x..x.'`), while the sub and the growl keep their `duck` and follow the kick. Ramp `fx.pump.depth` up from 0 to open a build into
the pump. A melodic growl is wide above its lows: `s.growl({ preset: 'screech', width: 0.7 })` leaves the sub and everything under 200 Hz in the middle and
puts a decorrelated copy of the rest to the sides (the mono sum is the same growl), and `pEnv: 12, pEnvTime: 0.08` dives into every note from an octave up.
The `yoi` preset is dark (almost nothing above 1.2 kHz): a talking growl that should be heard in the upper mids wants `vowel` near 1 and `cutoff`
near 800 (`s.growl({ preset: 'yoi', vowel: 1, cutoff: 800 })`).
The vocal chop is the genre's hook: `vocal-chop` in sixteenths and eighths from C4 to C6 with a syllable per note (`C5{ah} . E5{oh} G5{ee}`) and a
delay, `chop-pad` for future-bass chords that pump (with `fx.pump`), `choir-aah` under the drop's supersaws, `vox-lead` for the breakdown's
wordless hook. `horns-epic` states the theme in the intro or over the drop's chords (C3-F5, open fifths), and `trumpet-section` stabs with a fall (`{fall}`) are the hybrid-trap drop's brass hits. A `bansuri` or `shakuhachi` melody over the intro's chords, with a long delay, is the "eastern" colour of melodic dubstep; keep it out of the drop, where `concert-flute` (or `tin-whistle`) doubling the lead an octave up carries better. A complete, balanced track: `sandbox/album/examples/dubstep.ts`.

**Punk (170-200 BPM).** `acousticKit('punk-kit')`. A verse beat (the skate beat): kick `x.......x.x.....`, snare on 2 and 4 `....x.......x...`, closed
hat eighths `x.x.x.x.x.x.x.x.`; a chorus beat: kick on every beat `x...x...x...x...`, snare on the off-beat eighths `..x...x...x...x.` (or on 2
and 4), ride or hat eighths, a `crash` on the first beat of each chorus; a fill: `tomHi: '..........xx....'`, `tomMid: '............xx..'`,
`tomLo: '..............xX'` on the last bar; a stop: everything but a kick and a snare hit on the last beat (`kick: 'x.......X.......'`). Guitars and
bass: see "Writing guitar and bass guitar parts" in section 7. Keep the arrangement short and fast: intro, verse, chorus, verse, chorus, bridge,
final chorus (a key change up a whole tone is a classic), stops and a ringing last chord. Starting gains that balance in the probe: kit -7,
each guitar -4, bass guitar -5, lead -7 (a hard-panned single take reads 3 dB lower in the channel column than the same part centred, so compare
the two guitars with each other). Loud and dense: `s.setMaster({ glue: 1, sat: 0.3 })`, trim with `AUTOTRIM=1`. Gang vocals: `gang-shout` "hey!" on beats 2 and 4
of a chorus or at a stop (two takes, section 7), `whoa` for the "whoa-oh" singalong over the chorus chords (A3-E4, `~` between its notes). Ska punk's horns: `horn-section` (-6) on the off-beat stabs of the verse and in unison riffs with the guitars in the chorus, falls at the end of a phrase, and `trombone` slides (`~`) between them; for a Balkan brass-band bridge, `tuba` oom-pah under fast `trumpet-section` lines in `phrygian dominant` or `harmonic minor`. Celtic punk: a `tin-whistle` reel in eighths, with cuts, in unison with the lead guitar in the chorus and alone at a stop (gain -7, a little reverb).

**The plucked and hammered strings in the four genres.** *Cyberpunk:* a `koto` or `shamisen` line over the darksynth bass gives the neon-city
colour (short notes, `bend` on the long ones, a delay send); a `harp` arpeggio through the delay is the calm before a drop. *Goa trance:* the
`sitar` is the genre's own lead: a slow phrase in `s.key('E', 'phrygian dominant')` (the sympathetic strings then ring in that scale) with `~`
glides, over the rolling bass, and `santoor` runs of sixteenths in the breaks. *Melodic dubstep:* `harp` or `nylon` arpeggios in the intro and the
break, a `pizzicato` ostinato under a build, the `koto` doubling a supersaw hook an octave up. *Punk:* the `steel-acoustic` strums an acoustic
intro or bridge (`guitarChord` shapes, `{up}` on every other chord); `mandolin` tremolo or `banjo` rolls for a folk-punk section.

**The piano in the four genres.** *Cyberpunk:* the `electric-grand` with a chorus insert states a hook over the darksynth bass (the 80s
colour of the genre); a `felt` phrase with the pedal is the rain after the race. *Goa trance:* not the genre's own instrument, but a `grand`
breakdown of broken chords in sixteenths, the pedal held through each bar, before the rolling bass comes back. *Melodic dubstep:* the
`grand` is at home: the chords and the hook of the intro and the break, the pedal at each chord, then the same hook on a supersaw at the
drop; `felt` for the most intimate intro. *Punk:* the `honky-tonk` for a pub-rock or ska-punk section (a stride left hand, repeated chords
in eighths) under the guitars; an `upright` for a ballad bridge.

**The world percussion in the four genres.** *Cyberpunk:* the `metal` kit is the industrial layer over the darksynth kick (clanks on the
off-beats, the anvil and the pipe as a two-note figure, the sledgehammer on the downbeats of a breakdown, the thunder sheet into a drop); the
`taiko` for a chase, its odaiko in the kick's place; the temple's `bell` and `bowl` for a neon-temple intro. *Goa trance:* the `tabla` and the
`darbuka` are the genre's own colour: a tabla cycle or a maqsum over the rolling bass in the breakdown (keep the kick off the `ge` and the
`doum`, or drop the kick there), `chime` and `bowl` in the ambient intro (`bowlNote` on the tonic). *Melodic dubstep:* the `orchestral` kit
marks the big moments: a timpani roll into the drop, the `tamtam` struck a bar before it (it swells into the downbeat), the `granCassa` and
the `piatti` on the drop's first beat; the `taiko` with `players: 3` for an epic half-time drop; the crowd's "stomp stomp clap" for a build.
*Punk:* the `crowd` for a gang intro or a stop (stomps and claps over the guitars' silence), the `metal` kit's clanks in a breakdown; the
taiko for a tribal bridge.

## 15. Honest notes on the instruments

Nobody could listen while this was built: everything was verified with measurements (spectra, tuning, envelopes, levels, tests), not by
ear. The physics and the usual studio practice were followed, but treat the sounds as well-engineered starting points whose character
needs a human ear to confirm. The numbers below come from `sandbox/album/lab/` (`evidence.ts`, `drum-report.ts`, `guitar-lab.ts`,
`qa.ts`); run them to reproduce.

- **Electronic drums.** Kicks, snares and claps follow the classic synthesis recipes (a pitch-dropped sine with click and saturation; tonal
  body plus noise; staggered noise bursts) and are the most reliable sounds in the engine. Measured: the kicks start at 140-310 Hz (the 808 at
  82 Hz) and fall to 46-60 Hz (the 808 rings for 1.1 s to -40 dB, the techno and darksynth kicks are down in 0.65 s); the snares centre at 5-7 kHz
  (`heavy-snare`: 1.7 kHz, body-heavy) with a 190 ms (darksynth) or 80 ms (tight) tail; claps centre at 2.5-3 kHz; closed hats centre at
  9-11 kHz and are gone in 20-40 ms. Cymbals are modal (dozens of damped inharmonic partials with beating twins plus a noise band, built once per track); the
  crash rings 2.4 s to -40 dB, the ride 2.1 s, the splash 0.9 s. Whether they sound like cymbals rather than "metallic and a bit tonal"
  is exactly what could not be heard.
- **Acoustic kit.** Drum heads are modal (membrane mode ratios, pitch relaxation); the snare has a wire-rattle model whose level follows the
  head; the room is a small reverb. It has the right structure (attack, body, rattle, room, velocity-dependent timbre), which should be
  enough for fast punk where the kit sits under guitars, but it is a synthesised kit, not the micro-detail of a sampled one.
- **Synths.** Band-limited oscillators (four-sample PolyBLEP, not oversampled), the usual supersaw detune pattern (the classic seven-saw spread),
  ladder and state-variable filters. Measured aliasing (energy off the harmonic series against the signal): saw -52 dB at 110 Hz, -45 dB at
  440 Hz, -43 dB at 1 kHz, -36 dB at 2 kHz, -39 dB at 4 kHz; triangle far lower. That is inaudible inside a mix or behind a low-pass filter,
  and may show as a faint inharmonic haze on a bright, loud solo lead in the top octaves with the filter wide open: keep such leads dark or put
  them through `fx.filter`. To make a part darker, use the strip's `lp` (or `fx.filter`), not the synth's `cutoff`: with key tracking and a filter
  envelope, lowering `cutoff` hardly darkens a high lead (5200 to 520 Hz moved one patch's centroid only from 1604 to 1011 Hz), and with resonance it
  can even make it louder. One
  supersaw note measures 59 % of its energy within +-20 cents of the pitch and a side/mid ratio of -2 dB (very wide). FM bells and
  e-pianos are simple two-operator FM. The attack click (`sandbox/album/lab/click-lab.ts`) starts on the sample of its note, falls 20 dB in
  ln(10) x `clickDecay` (28 ms for the default), is centred within 90 cents of `clickTone` (the geometric mean of its half-power points: its band-pass
  is about an octave wide, too flat on top to give a sharper peak), starts within 4 dB of the body of a plucked note at `click` 1, adds 67 dB to the
  rms above 2 kHz of a pluck whose filter is closed to 150 Hz, and costs 0.2 ms per second on a sixteenth-note arpeggio.
- **Bass instruments.** Sub, darksynth bass, reese, growl and acid are built from the usual recipes (saturation at 2x oversampling, vowel
  band-passes and a wavefolder for the growl, a 24 dB ladder tapped at 18 dB for the acid). Measured: the growl's centroid swings 280 to
  720 Hz at the LFO rate (about 2.1-2.3 cycles per second for quarter notes at 140 BPM; the `screech` preset reaches 1.6 kHz; with the growl's own sub off,
  as in the dubstep example, 176 to 840 Hz with a period of exactly one beat); an accented
  `acid-303` note is 3.4 dB louder and 5-6 dB brighter in the first 30 ms; a slid acid note glides 55 -> 82 Hz in about 50 ms with no gap in the level, where a
  retriggered note shows a 6 dB hole; the reese's level swirls by 8 dB over a held note. The exact taste of a 303 or of a modern growl
  is approximate. The growl's stereo width (`sandbox/album/lab/growl-width-lab.ts`, five growls of five presets): at `width` 1 the side is 4.4 dB under the mid
  from 400 Hz up (4.8 dB for everything above 200 Hz, 15 dB at 120-200 Hz, 47 dB below 120 Hz), the correlation of left and right is 0.47 in the highs and
  1.000 below 120 Hz (0.9993 at the worst, in the band of 90-120 Hz), the mono sum equals the mono growl to 1e-16, and each side is 2.1 dB higher in
  peak and 0.6 dB in rms than the mono growl. Left and right are not the same tone: every harmonic of a side differs from the mono growl by 3 dB (standard
  deviation), up to 14 dB, which is the comb filtering that any sum of a signal and a decorrelated copy has, and which gives the width its character.
  Four decorrelators were compared (a slowly modulated delay of 7-10 ms, chains of second-order and of Schroeder all-passes, a sparse random FIR):
  the stereo numbers of the first three agree to a tenth of a dB (the random FIR ripples by 2-4 dB from band to band, and costs three times as much), and the chain of four Schroeder sections is the cheapest and has no moving comb. The pitch dive follows its curve
  to within 10 cents per cycle for dives of 5 ms to 1 s.
- **Guitar.** The least certain instrument and the most worked on. Strings are waveguides (pick position, pickup comb, loop damping, palm
  mute, strum timing, double-tracking with independent timing and tuning errors); the amp is three asymmetric gain stages at 2x
  oversampling with coupling filters, a tone stack, sag and a gate; the cabinet is a chain of filters. Measured: in tune to within a few
  cents; a distorted note has a harmonic series falling steadily (h2 as strong as h1, h5 20 dB down, h13-h20 24-38 dB down) with both even
  and odd harmonics; a palm-muted chord falls 37 dB in 160 ms and 50 dB in about 220 ms; an open chord loses only 1-2 dB over its first half
  second (the amp's compression); the spectrum of a chugging riff sits within about 3 dB of a typical recorded-rhythm-guitar curve from 800 Hz to
  6 kHz, runs 3-7 dB heavy between 150 and 630 Hz, and falls away faster than that curve above 6 kHz (`punk-guitar` and `punk-guitar-L` are the
  darkest of the presets, `metal-guitar` the brightest). That curve is my own rough reference, not a measured corpus. So it is
  clearly a distorted guitar in every measurement, but a recorded rhythm guitar has micro-timing, pick noise, string buzz and
  amp-and-speaker interaction that are only approximated: next to a real one it will sound like a good simulation. Clean and crunch tones
  are less convincing than high-gain ones, because the string model's attack is the weak point (section 7 has the numbers: a pick is less than 1 dB
  above the body of its note). Since the punk track (Flat Out): palm mutes
  darken after their pick click as a palm does (`muteDark`: 60-100 ms after the pick a muted chord's centroid is 239 Hz against 652 Hz for an
  open one), held notes take a finger vibrato (`vibrato`, `vibratoRate`, `vibratoDelay`; `lead-guitar` swings 5-39 cents at 5.6 Hz), `bend` bends
  every sounding string (automate it), `pickVar` varies the pick from note to note, a new chord damps one left ringing, and the 4x12 cabinet
  sits within about 2 dB of the reference curve from 125 Hz to 8 kHz. Still missing: hammer-ons, pull-offs and harmonics.
- **Bass guitar.** The same string model through a bass amp that keeps the lows under 220 Hz clean and drives the band above with a mid push
  (`punk-bass` has 9 dB more energy above 400 Hz than before: the growl that cuts through guitars); picked punk tones are better than
  fingerstyle, which stays clean.
- **Acoustic kit, since Flat Out.** A beater click on the kick (3-6 kHz in its first 8 ms up 10 dB), a stick crack on the snare with far
  less hiss above 12 kHz, a stick attack on the toms. Every guitar and bass preset is calibrated to -18 LUFS, every kit to -16.
- **Risers, impacts, zaps.** Simple and effective; the impact's character depends heavily on the reverb send.
- **Mastering.** Real BS.1770 loudness and inter-sample peak detection, but a single simple limiter: dense, heavily limited material can
  pump. Lower the trim and the master saturation rather than pushing.
- **Limits of the engine.** One tempo and one time signature per track; mono basses cannot play chords (last note wins); drum hits have no
  sample-style velocity layers (velocity changes level and some brightness; the acoustic kit changes the most); only 44100 and 48000 Hz are tested.
- **Voice.** A formant synthesiser in the CHANT tradition: per singer a band-limited glottal pulse train with a spectral tilt (not a glottal
  flow model), aspiration noise gated by the glottal cycle, and five parallel resonators from the standard singing-voice table (Peterson and
  Barney, Sundberg; the table of the Csound manual) for four voice types and five vowels, plus a hum of my own (a low first formant, everything
  above it 45 dB or more down). Three things differ from the textbook, each for a measured reason: the formants are summed with one sign, as
  in FOF synthesis (alternating signs, Klatt's choice, put false peaks between the formants: the tenor's "oo" measured its F2 at 2.7 kHz); the
  first formant is a resonant low-pass, flat below its peak as a real tract is (as a band-pass it left the fundamental of a bass 30 dB under
  the formants); and the tract is tuned as singers tune it, the first formant kept at least 10 % above a fundamental that rises past it and the
  bandwidths widened by a quarter of f0 (without it a soprano's high "ee" lost its first formant and 15 dB, and loudness swung 8 dB from note
  to note). Measured (`sandbox/album/lab/voice-lab.ts`): the first three peaks of a held note's spectral envelope sit within 7.1 % of the
  table for every voice type and vowel (within 4 % but for the soprano's and the bass's "ee", whose low F1 the source's tilt pulls down at the
  41 Hz the envelope is measured at); a vowel articulation puts F1 and F2 within 3 % of its row; `{mm}` has 44 dB less above 1 kHz than `{ah}`;
  the pitch is exact (0.01 cents, C2 to C6, every voice type) and the detuned singers of a choir centre on the note within 5 cents; the
  loudness stays within about 3 dB from C2 to C6 and across the vowels (and rises about 1.5 dB per octave, as singers do). `vowel` automated
  from 0 to 4 inside one note keeps its sample steps within 1.13 times those of the vowels it passes and adds no highs (the resonators'
  coefficients ramp sample by sample while they move: stepped every 16 samples, a quick vowel change put a zipper 14 dB above any held vowel
  over 8 kHz); `vowelEnv` reaches its vowel exactly at `vowelTime`. A `choir-aah` chord has a side-to-mid ratio of -5.3 dB (the choirs -5 to
  -7.5) and its mono sum is 1.1 dB under its stereo level (at most 1.3 for every preset); `vocal-chop` sixteenths at 150 BPM fall 24-31 dB
  before the next note; a legato slide dips 1.9 dB and reaches the new pitch within 20 cents in 50 ms, with no breath; the `throat` whistle
  stands 11-18 dB over its neighbouring harmonics and 7.7 dB or more over anything else above 300 Hz, about 20 dB over the drone's
  fundamental. The hard onset's burst is as loud as the vowel after it and 6-10 dB brighter above 3 kHz; the `h` onset adds 19 dB above 3 kHz
  in a note's first 30 ms. Where an ear should check first: the soloist (`vox-lead`: its vibrato and scoop are regular curves and its source is
  a pulse train, so a slow exposed line is where it will sound synthetic first), the hard onset (a "t" or a click?), the `throat` whistle
  against a real sygyt, and the drive of `gang-shout`. There are no consonants but the onsets, no sibilants and no words.
- **Brass.** FM brass in the classic way (Chowning's: a carrier and a modulator at the same frequency, the index following the amplitude
  envelope, an overshoot of the index at the attack), a fixed bell resonance, a low-pass per horn and three mutes as filters. Two things
  differ from the textbook, each for a measured reason: plain 1:1 FM is not monotonic (its fundamental cancels near an index of 2: the
  centroid goes 1.4, 2.2, 1.9, 2.3 harmonics at an index of 1, 2, 3, 4), so the modulator has feedback of its own, the DX way, read from a
  table (the solution of m = sin(t + 0.75 m)), which brightens steadily from 1.1 to 4 harmonics over an index of 0.5 to 2.3 with a smooth,
  falling spectrum; and the index bends softly towards 2.4, where this FM is at its brightest (above it, it darkens again). Three players of
  equal loudness on one pitch beat hard (with a symmetric detune the fundamental alone swings 7 to 9.5 dB), so every player's modulator has
  a phase of its own against its carrier: the same spectrum within about 1 dB a harmonic, but harmonics that no longer peak together.
  Measured (`sandbox/album/lab/brass-lab.ts`): the pitch is exact (0.06 cents at worst over every preset's register) and a detuned section
  centres on the note within 5 cents; brightness follows loudness, the centroid of a held note at velocity 1 against 0.3 is x1.9 for the
  trumpet and the trombone, x1.6 for the french horn and the tuba (x1.4 for the trumpet section, whose bright 1.1 is already near the top);
  the blat puts a trumpet's centroid at 1.5 times its settled value 31 ms into the note (a trombone's at 56 ms, a french horn's at 90); an
  accent is 3 dB louder and 1.5 times brighter, a ghost 5 dB quieter and darker. The harmon mute keeps 90 % of a trumpet's energy between
  1.2 and 3 kHz, the cup 16 dB less above 3 kHz than open, and the plunger's centroid moves 1.35 octaves from closed to open. A `{fall}` drops
  5.4 semitones and 21-24 dB over the last 0.2 s of the sounding note and is silent 0.25 s after the note's end; a `{doit}` rises the same. A
  legato slur dips 0.2 dB and has no blat (its centroid after the join stays at the settled value, against 1.5 times for the same note tongued);
  a slurred trumpet note is within 20 cents of its pitch in 60 ms, the trombone's slide in 190 ms. A section on a held unison beats as several players: its typical swing
  (the 10th to the 90th percentile of the level in 40 ms windows) is 3.3-3.9 dB, the median over 12 seeds (1.2 to 7 for single seeds), but its
  peak to trough is 5.2-6.3 dB at the median and up to 11.6 dB for an unlucky seed: two or three times in a long held chord the players line up
  and the level dips. Its mono sum is 0.5-1 dB under its stereo level. With `octaves: [0, -12]` each layer sounds 3 to 4.5 dB under itself alone
  (the layers share the note's loudness). Every preset is calibrated to -20 LUFS. Where an ear should check first: the `muted-trumpet` (a
  steady pulse through a narrow resonance: velocity changes its brightness by only 6 % and its level by 7 dB, its held note moves 1.2 dB with
  its vibrato and nothing else, so a long, quiet, exposed note is where it will sound synthetic first), the sections' beating on long held
  chords, the blat (a brassy bite, or a click?), and the `plunger-trumpet` (a talking trumpet, or a filter sweep?). There are no lip trills, no
  growls and no multiphonics, and the tone has no tonguing noise but the breath.
- **Flute.** A tone with shaped noise, not a pipe: eight harmonics falling `a` dB each (28 dB at `tone` 0, 4 at 1; at `hollow` 1 every even
  harmonic 20 dB under the odd one above it), breath pressure moving `a` (velocity 40 dB a harmonic per unit, the envelope 12, the tremolo 40,
  the chiff 8), and noise through three band-passes (Q 5) at the fundamental and the next two harmonics plus a one-pole high-pass at 4 kHz. There
  is no jet, no bore and no feedback between them, so nothing in it can overblow by itself, crack, or move from one register to another the way a
  pipe does; the overblown octave of an accent is a bump on the second harmonic. Three things were added to the design for a measured reason: the
  chiff grows with `breath` (x(1 + breath): without it the pan flute's and the ney's bursts measured 9 to 10 dB over their breathy sustains,
  under the 10 the design asks) and lasts longer on a slow attack (a time constant of 8 ms plus 0.4 times the attack); from silence the tone
  speaks after its chiff (up to 25 ms, 20 ms at `chiff` 1), as a flue pipe does; and a tongued note that follows a sounding one dips the air 9 dB
  for 8 ms, so that repeated notes are heard as two. Measured (`sandbox/album/lab/flute-lab.ts`): the pitch is exact (0.21 cents at worst over
  every preset's register); the first six harmonics of a held note at velocity 0.8 match the preset's table within 0.01 dB (the table is exact,
  it is what the tone is made from), and `hollow` 1 puts the even ones 20 dB under their neighbours; the breath's strongest sixth-octave band
  sits at the fundamental (within 0.05 octaves) for notes an octave apart, the breath 5 to 6 dB under the tone for the shakuhachi, the pan flute
  and the ney, 13 for the bansuri, 17 for the concert flute, 25 for the tin whistle. A tongued note's noise-to-tone ratio in its first 60 ms is
  11 to 22 dB over its sustain's (the ney's first note and the pan flute the least), a slurred note's within 1 dB of it, and a slur's level dips
  at most 0.3 dB; a slur up a minor third comes within 20 cents in 10 ms (tin whistle) to 270 ms (ney). The shakuhachi's scoop starts a semitone
  low and is on its note after 0.13 s. Velocity 1 against 0.3 raises the centroid 0.34 to 0.73 octaves on every preset but the ocarina, which
  stays a sine at any velocity (0.00). An accent's second harmonic rises 10 dB in its first 70 ms. Every preset is calibrated to -20 LUFS; the
  breathy presets peak 13-14 dB over their loudness (the chiff and the breath are noise), the others 9-10 (the ocarina, a sine, none). Where an
  ear should check first: the shakuhachi (is its burst a muraiki or a puff of static? is its breath, 6 dB under the tone, a breathy flute or a
  flute in a hiss?), the ney (the same question, and is its reedy tone a ney or an oboe?), the tongue's dip on fast repeated notes, and a long
  exposed note on any preset, where the steady tone gives it away first.
- **Plucked and hammered strings.** Each string is the guitar's waveguide (KsString), with four changes, each found by measuring
  (`sandbox/album/lab/pluck-lab.ts` prints every number here). The string is read as the force on the bridge (the difference of its
  displacement, scaled so that the fundamental keeps its level): the displacement's spectrum falls 12 dB per octave, so its centroid sat on the
  fundamental whatever the pluck did, and velocity changed the centroid by 1-9 % only. Its shape is loaded into the delay line as its past
  instead of being fed in over the first period: fed in, the shape's two ends met a fraction of a sample apart at the start of the second pass
  and left a spike that went round with the string (a click in every period of the first tens of ms, 6-15 dB above the note's highs). A
  damping glides into the loop gain over 2 ms instead of switching it (the switch is a step, and QA heard it as a click at every note end).
  And a string ends when its level follower falls below -100 dB, not after one quiet block (a struck low string is a pulse with silence
  between its passes, and the block rule cut it after 0.14 s). Measured: every preset is within 1.5 cents over its register (the shamisen,
  with its buzz, within 3.5; pizzicato, whose three players start apart, within 1.3; the buzz at 1 within 2.5; a double course 10 cents wide within 1.1, measured by
  autocorrelation, whose period is the strings' average); the ring time at C4 is within 13 % of each preset's `decay` (the sitar 13 % short,
  the cimbalom 11 %, the others within 9 %; measured on the played strings, with the course's detune at 0, since detuned strings beat), and
  an octave up rings 0.66-0.69 times as long (the design: 0.71); a slide in mono mode rises 1.2-1.8 dB where a new pluck rises 6-26 dB, and arrives within 2 cents;
  `bend` moves the pitch to within 0.1 cent of what is asked. CPU (`bench.ts`): a harp arpeggio of eight ringing notes 4.2 ms per second of
  audio, the sitar with its sympathetic strings 3.9 (a ringing string 0.3, the body 1.3, the eight sympathetic strings 1.3).
- **The sitar's buzz.** The jawari is a read of the force on the bridge through a delay that moves with the string's own displacement
  (a phase modulation of the wave by itself), outside the loop: inside it, as in the classic sitar models, it pulled the pitch flat by up to
  16 cents at C3 (second order in its depth), and no fixed correction held 5 cents over the register; outside, a periodic wave warped by a
  function of itself keeps its period, so the tuning is exact by construction (measured within 2.5 cents). It warps the force, not the
  displacement: warping the displacement and taking the force from it turned every jump of the read into a spike (five times the note's
  peak at a hard pluck); a warp of the force only reads values the force has had. At `buzz` 1 the centroid from 0.3 s on is 2.6-3.1 times
  that without (the koto and the sitar at C4, the sitar at C3); it sweeps down as the note dies (sitar C4: 2.3 kHz at 0.1 s, 1.5 kHz at 0.6,
  1.2 kHz at 1 s, 0.5 kHz at 1.5). The note as heard rings 8-22 % longer than without. The energy between the harmonics (more than a tenth of
  the fundamental from each) rises from -63..-78 to -44..-60 dB of the note; the lines themselves are smeared by the sweep. The shamisen's
  0.6 is a light sawari on the attack: its first 0.3 s are twice as bright as without, and it is gone with the note's swing after
  that. **An ear should check the sitar first**: whether the buzz is a jawari or a fuzz, and whether the sweep is the right speed.
- **Bodies.** A body is three or four peaking resonances (frequencies in Reference A, under `body`) and a short diffuse tail (four delay
  lines). Heard (a run over C2-C6 struck by the hardest hammer, with the body against without, smoothed over a sixth of an octave), every
  resonance peaks within 7.4 % of its frequency. Whether the gourd, the skin and the bowl sound like those things, and not like an equaliser,
  is for an ear.
- **The attack, the engine's weak point on the guitar.** Measured as on the guitar (the first 12 ms against 20-60 ms): the presets as they
  are, -4.3 dB (pizzicato, whose players start apart) to +4.7 dB in all, and up to +7.5 dB above 2 kHz (the guitar: under 1 dB). Hardness
  mends it: the nylon at hardness 0 has +0.9 dB above 2 kHz, at 1 +9.2 dB (the release of the string is a ramp of 3 ms for a soft
  fingertip, 0.2 ms for a plectrum). The thump adds +0.8 dB in all and +4.4 dB above 2 kHz on the nylon at 1. So a hard pick and a thump give
  a clear onset; the soft presets (`nylon`, `harp`, `oud`) are soft by design. A tremolo of repeated notes is heard as repeated plucks.
- **Velocity, sympathetic strings.** The centroid of a note's first 0.2 s at velocity 1 is 1.45 (`harp`) to 3.1 (`steel-acoustic`) times
  that at 0.3. After a staccato note the sitar's sympathetic strings (0.5) ring 16-19 dB under the note (at 1, 11-12 dB), with 97-100 % of
  their energy within 25 cents of a harmonic of a tuned string. The pizzicato section is three strings a few cents and ms apart, not three recorded players: an ear should hear
  whether it is a section or a chorus effect. The harp's notes ring on by design, and QA reports its low notes as a left-heavy balance.
- **Piano.** Each key is two strings below C3 and three from C3 up: the engine's waveguide loop, as the guitar's, with three changes, each
  measured (`sandbox/album/lab/piano-lab.ts` prints every number here). *Stiffness:* four first-order all-passes in each string's loop, their
  coefficient solved per key so that the 8th partial lands where a concert grand's inharmonicity puts it: on the grand 6.6 cents sharp at A1,
  18.1 at A3 and 124.6 at A5 (the stiff-string formula: 6.7, 18.1, 124.8), while the fundamental stays in tune (within 0.3 cents from A1 to
  C7 on the grand, 0.6 on the upright, 2.0 on the honky-tonk, whose strings sit either side of the note; C8 is 4.2 cents flat, where the
  period leaves the stiffness no room). *Coupling:* every pass, each string gives a share of the sum of its key's strings to the bridge, so
  the strings moving together (what the hammer excites) die fast and the strings moving against each other keep their energy: at C4 the grand
  falls 23 dB/s in its first half second and 7.6 dB/s from 1.5 s on, and its envelope swings 6.5 dB with the beating of its strings (one
  string alone: 9.7 and 7.7 dB/s, a 1 dB swing). The aftersound comes in about 30 dB under the strike. With the prompt sound at a fifth of
  the aftersound's ring time it came in 35 to 50 dB under it (the slow modes reach the bridge only through the mistuning, in its second order,
  as Weinreich showed), so the prompt sound is 0.4 of the aftersound's ring time up to C4 and nearer to it higher up, where a real piano's
  two decays fade too. *The hammer* is a pulse fed into the loop from rest (a raised cosine to a power: narrower and more peaked when struck
  harder, as felt stiffens), not a shape loaded as the string's past: a key struck again gets the new pulse on top of its strings' motion.
  Measured: with the pedal down the grand's C2 is 60 dB down in 11.7 s, C4 in 5.0 s, C6 in 2.5 s; a damper takes a note 63 to 80 dB down in
  0.25 s (C7 and up have no dampers); at the default strike position the 8th partial is 44 to 61 dB under its neighbours from C2 to C5;
  after a damper, a re-strike (pedal up or down) or a stolen voice nothing is sharper (the largest second difference) than a strike on a
  silent key or the note already sounding (0.8 to 1.3 times). Every preset is within 1 LU of -20 LUFS; on the grand the first half second
  of a note at velocity 0.8 is within 4.2 dB from C1 to C7 (an F#7 is 3.5 dB under the quietest of those).
- **The piano's attack, against the guitar's weak pluck.** Measured as on the guitar (the first 12 ms against 20-60 ms): 1.5 dB in all and
  1.7 dB above 2 kHz on the grand at C4 (2.1 and 1.9 at velocity 1), the honky-tonk 3.3 and 3.8 (4.0 and 5.5), the felt 1.2 and 0.7 (soft by
  design); the guitar: under 1 dB. Clearer than the guitar's, but a real piano's first milliseconds (the hammer's thud in the soundboard, the
  partials that die in the first 100 ms) are only roughly there: the knock is a burst of filtered noise, and the soundboard is five broad
  resonances and a short tail, not a soundboard's hundreds of modes. **An ear should check first:** the grand's strike in the middle of the
  keyboard (a piano, or a struck string); whether the aftersound and the beating sound like a piano or like a chorus; the honky-tonk's detune
  (8 to 14 cents: a saloon, or broken). The pedal's wash (twelve undamped strings, G3 to F#4, adding 1 to 5 dB to a chord's tail at
  `resonance` 1) is faint by design: whether it is heard at all is for an ear. QA reports its low test phrase as left-heavy: low keys sound
  to the left by design.
- **World percussion.** Modal recipes, not recordings: every part is a few modes (a frequency, a time to fall 40 dB, a level), a band of
  noise and a click, driven by a force pulse as long as the contact (a raised cosine, 0.1 ms for the finger cymbals to 9 ms for the bass
  drum, longer when struck softer); membranes start sharp and relax (at full velocity the kettledrums by 0.35 semitone, the taiko by 0.6
  to 1.2, with time constants of 20 to 60 ms); the tabla's `ge` is bent up by 4.3 semitones in 0.15 s (86 Hz over its first 30 ms, 111 Hz
  at 0.15 s). What is heard is each mode's velocity (the pressure follows it), which has no net offset where a struck mode's displacement
  has one. The long metal is rendered once per track from its recipe (the tam-tam's four low modes and 110 partials that swell after the
  stroke, 0.3 s to build at 48 kHz; the bowl, the bell, the sheet and the cymbals 20 to 100 ms). Measured
  (`sandbox/album/lab/worldkit-lab.ts` prints every number here): all 36 parts have their lowest strong mode within 0.1 % of the recipe
  (the noise bands of the crowd and the chain within 4 and 7 %) and its time to fall 40 dB within 5 % (the crowd's clap as a whole 5.2 %
  short; the bowl and the bell, whose low modes beat, 3.5 and 4.4 % long); the tuned parts are within 0.3 cents of their notes; the crowd's
  clap has 12 to 14 onsets within 40 ms at 12 people (4 to 8 at 4, 21 to 24 at 24), never twice the same; the tam-tam is loudest 0.61 s
  after the stroke and rings 10.7 s to -40 dB; a stroke at velocity 1 is 14 to 21 dB louder than at 0.3 (the crowd's hands 31 to 33) and
  its centroid 1.15 to 5.5 times higher; a muted stroke rings 3.3 to 7.4 times shorter. Every kit's typical bar is within 0.2 LU of -16
  LUFS. **Trust most** the membranes and the struck bars (taiko, the kettledrums, `granCassa`, `doum`, the pipe, the anvil): few modes,
  well-known ratios, the numbers exact. **An ear should check first:** the crowd (twelve noise bursts through twelve band-passes: a
  grandstand, or rain on a roof?); the tam-tam, the thunder sheet and the crash cymbals (clouds of partials: a gong, or a synthesizer's idea
  of one?); the tabla's `na` and `ge` (the harmonic dayan and the heel's bend are the tabla's soul and the hardest to fake); the chain (26
  clicks of one link). The brightness of a stroke changes with velocity by design: whether the softest strokes are too dull is also for an
  ear.

## 16. Adding the track to the album

A song in progress does not have to be on the album: every file in `tracks/` is, at once, in the game and in `ALBUM`. Write it as
`sandbox/album/wip/<id>.ts` with the engine imported by a relative path (`import { defineTrack } from '../../../src/audio/album/song';`), probe it
with `ALBUM=1 TRACK=sandbox/album/wip/<id>.ts npx vitest run tests/probes/album-render.test.ts` (every switch of section 12 works with it, except
`MP3`), profile it with `node sandbox/album/run.mjs sandbox/album/lab/profile.ts sandbox/album/wip/<id>.ts`, and move it to `tracks/<id>.ts`
(the import becomes `'../song'`) when it is finished. Then:

1. The file `tracks/<id>.ts` must `export default defineTrack({ id, title, genre, bpm, bars, ... }, compose)` with `id` equal to the file name
   (lowercase, digits, hyphens) and `genre` one of `Cyberpunk`, `Goa trance`, `Melodic dubstep`, `Punk` (`Test` for tests). The track appears
   in `ALBUM` automatically (the registry globs `tracks/*.ts`).
2. Say where it goes with three more fields of the meta: `album` (`1` = Vol. 1, `2` = Vol. 2; default 1), `side` (`'A'` or `'B'`; default
   `'A'`) and `track` (its place in the side's running order, from 1; leave it out while the song is not placed yet), for example
   `{ id: 'my-track', ..., album: 1, side: 'B', track: 3 }`. The "now playing" card prints the song's own album ("Xeno-Racer Vol. 1", from
   `ALBUM_NAMES`); `ALBUM` is ordered by album, then side, then the placed songs by `track`, then the songs not placed yet by genre and file
   name; and the probe's `MP3=1` (section 12) numbers the MP3s by `track` (`00` when not placed). `defineTrack` throws for an album other
   than 1 or 2, a side other than A or B, and a `track` that is not a whole number from 1; the engine test fails when two songs of one side
   have the same `track`.
3. `ALBUM[i].seconds` is `bars * barLength + tail`; the renderer's `frames` always agrees with it. Aim for 3:00-3:45 (at 128 BPM in 4/4,
   96-112 bars).
4. Run the probe (`ALBUM=1 ONLY=<id> AUTOTRIM=1 SPEC=1 npx vitest run tests/probes/album-render.test.ts`), write the trim it prints, check the
   section table and the spectrogram. The probe is the album's mastering gate: it fails a track that is not finite, whose true peak is above
   -1 dBTP, whose loudness is outside -15.5 .. -12.5 LUFS, that has DC or that does not start and end in silence.
5. Run `npx vitest run tests/album-engine.test.ts`: it checks every track's metadata at both sample rates and that its first seconds render
   cleanly (full-length mastering is the probe's job: `ALBUM=1 npx vitest run tests/probes/album-render.test.ts` renders and gates every track).
6. Run `npx tsc --noEmit`: vitest transpiles without type-checking, so a type error in a track file only shows up there (and `npm run build` runs it first, so a type error breaks the build).

The contract with the player (`index.ts`) never changes: `ALBUM` (every song with its album, side and place), `createTrackRenderer(id, sampleRate)` returning
`{ frames, render(l, r, n) }`. A renderer is streaming and deterministic, and is safe to run in a Web Worker.

## Reference A. Instruments: parameters and presets

### Kick

<!-- gen:instrument:kick -->
Synthesised kick: a sine with a pitch drop, a beater click and saturation. Kicks key the sidechain by default.

Example (`S.drop` is a section declared with `s.sections({ ... })`):

```ts
s.kick('psy-kick', { gain: -3 }).play(s.hits('X...x...X...x...'), S.drop);
```

- Write it with `s.hits(...)`: `x` hit, `X` accent, `g` ghost, digits 1-9 velocity.

Parameters (all automatable; also usable as options):

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `level` | 0 | -30 .. 12 | dB | Trim in dB on top of the preset's calibrated loudness (0 = as calibrated; the fader is the channel's `gain` in the mix). |
| `pitch` | 52 | 28 .. 130 | Hz | The note the kick settles on (its fundamental): 45-60 Hz for dark, heavy kicks, up to 80 for tight ones. |
| `sweep` | 2.3 | 0 .. 4.5 | octaves | How far above `pitch` the kick starts. 1 = soft 808, 2-3 = punchy, 3.5+ = psytrance zap. |
| `sweepTime` | 0.038 | 0.004 .. 0.25 | s | Time constant of the pitch drop. Short = clicky/zappy, long = booming. |
| `punch` | 0.4 | 0 .. 1 |  | Extra fast pitch snap and level in the first 8 ms: the chest thump. |
| `decay` | 0.36 | 0.05 .. 1.8 | s | Amplitude decay (time to -60 dB). Shorter than the beat spacing keeps the bass clear. |
| `hold` | 0 | 0 .. 0.4 | s | Time the level is held before it decays (808 booms). |
| `click` | 0.35 | 0 .. 1 |  | Level of the beater click. |
| `clickTone` | 3200 | 800 .. 9000 | Hz | Pitch of the click: low = thud, high = tick. |
| `drive` | 10 | 0 .. 36 | dB | Saturation: harmonics, loudness and aggression. |
| `tone` | 9000 | 400 .. 18000 | Hz | Low-pass: lower values make a rounder kick. |
| `tail` | 0.15 | 0 .. 1 |  | Level of a longer pure sub tone under the body. |
| `velocity` | 0.6 | 0 .. 1 |  | How much velocity changes the level and the click (0 = every hit equally loud). |

Presets:

| preset | what it is for | its settings (the rest are the defaults) |
|---|---|---|
| `darksynth-kick` | Big, punchy 80s-style synthwave kick with a bright click and a long weighty tail. 90-130 BPM. | pitch 50, sweep 2.4, sweepTime 0.04, punch 0.5, decay 0.42, click 0.5, clickTone 3500, drive 14, tone 8000, tail 0.25 |
| `techno-kick` | Hard, saturated four-on-the-floor kick with a medium tail. 120-140 BPM. | pitch 54, sweep 2, sweepTime 0.03, punch 0.3, decay 0.5, click 0.3, clickTone 2800, drive 20, tone 7000, tail 0.1 |
| `psy-kick` | Goa / psytrance kick: very fast pitch zap, tight tail so the off-beat bass fits, strong click. 138-150 BPM. | pitch 47, sweep 3.2, sweepTime 0.02, punch 0.75, decay 0.21, click 0.65, clickTone 4500, drive 22, tone 9500, tail 0.04 |
| `punchy-kick` | Tight modern kick for dubstep / EDM: short, round, clean low end. | pitch 55, sweep 2.1, sweepTime 0.03, punch 0.45, decay 0.3, click 0.35, clickTone 3000, drive 8, tone 6500, tail 0.12 |
| `hard-kick` | Extremely distorted gabber-style kick. | pitch 60, sweep 2.6, sweepTime 0.03, punch 0.8, decay 0.45, click 0.5, clickTone 2600, drive 32, tone 6000, tail 0 |
| `808-kick` | Long sine boom with a soft click: half-time drops and sub-heavy bass music. | pitch 46, sweep 1, sweepTime 0.06, punch 0.2, decay 0.95, hold 0.05, click 0.1, clickTone 1800, drive 3, tone 3000, tail 0.4 |
| `club-kick` | Clean, deep house-style kick. | pitch 52, sweep 1.8, sweepTime 0.035, punch 0.35, decay 0.34, click 0.25, clickTone 2600, drive 5, tone 6000, tail 0.1 |
<!-- /gen -->

### Snare

<!-- gen:instrument:snare -->
Synthesised snare: tonal body plus band-passed noise and a crack.

Example (`S.drop` is a section declared with `s.sections({ ... })`):

```ts
s.snare('darksynth-snare', { reverb: 0.15 }).play(s.hits('....X.......X..g'), S.drop);
```

- `s.hits(...)`; velocity changes the noise brightness as well as the level.

Parameters (all automatable; also usable as options):

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `level` | 0 | -30 .. 12 | dB | Trim in dB on top of the preset's calibrated loudness (0 = as calibrated; the fader is the channel's `gain` in the mix). |
| `tune` | 190 | 100 .. 420 | Hz | Pitch of the drum body. |
| `body` | 0.7 | 0 .. 1.5 |  | Level of the tonal body (the "thump"). |
| `bodyDecay` | 0.11 | 0.02 .. 0.6 | s | Decay of the body. |
| `noise` | 0.85 | 0 .. 1.5 |  | Level of the noise (the snare wires). |
| `noiseDecay` | 0.2 | 0.03 .. 1.2 | s | Decay of the noise. Long = big gated-reverb snare. |
| `noiseTone` | 4300 | 1200 .. 10000 | Hz | Centre of the noise band: lower = fatter, higher = crisper. |
| `noiseQ` | 0.9 | 0.3 .. 5 |  | Narrowness of the noise band. |
| `snap` | 0.5 | 0 .. 1.5 |  | The first crack: a very short loud burst of noise. |
| `tail` | 0 | 0 .. 1 |  | Adds a slow noise tail behind the hit (a poor man's reverb). |
| `drive` | 6 | 0 .. 30 | dB | Saturation. |
| `velocity` | 0.7 | 0 .. 1 |  | How much velocity changes level and brightness. |

Presets:

| preset | what it is for | its settings (the rest are the defaults) |
|---|---|---|
| `darksynth-snare` | Big 80s snare: fat body, long noise decay (pair it with fx.reverb({ gated: true }) for the full gated-reverb sound). | tune 185, body 0.75, bodyDecay 0.13, noise 0.9, noiseDecay 0.28, noiseTone 3800, snap 0.7, tail 0.25, drive 9 |
| `tight-snare` | Short, punchy snare for fast music. | tune 200, body 0.6, bodyDecay 0.08, noise 0.85, noiseDecay 0.13, noiseTone 4800, snap 0.5, tail 0, drive 6 |
| `trap-snare` | Crisp, high snare for half-time dubstep drops. | tune 230, body 0.55, bodyDecay 0.09, noise 1, noiseDecay 0.2, noiseTone 5500, snap 0.9, tail 0.1, drive 8 |
| `heavy-snare` | Low, heavy snare with a lot of body. | tune 150, body 1, bodyDecay 0.18, noise 0.8, noiseDecay 0.25, noiseTone 3300, snap 0.6, tail 0.3, drive 12 |
<!-- /gen -->

### Clap

<!-- gen:instrument:clap -->
Several quick noise bursts and a tail through a band-pass.

Example (`S.drop` is a section declared with `s.sections({ ... })`):

```ts
s.clap('big-clap').play(s.hits('....x.......x...'), S.drop);
```

Parameters (all automatable; also usable as options):

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `level` | 0 | -30 .. 12 | dB | Trim in dB on top of the preset's calibrated loudness (0 = as calibrated; the fader is the channel's `gain` in the mix). |
| `tone` | 1500 | 600 .. 4000 | Hz | Centre of the noise band. |
| `q` | 1.2 | 0.4 .. 5 |  | Narrowness of the band. |
| `decay` | 0.16 | 0.04 .. 0.8 | s | Length of the final tail. |
| `bursts` | 4 | 1 .. 7 |  | Number of quick bursts before the tail (the "hands"). |
| `spread` | 9 | 3 .. 25 | ms | Time between the bursts. |
| `drive` | 4 | 0 .. 24 | dB | Saturation. |
| `velocity` | 0.6 | 0 .. 1 |  | How much velocity changes the level. |

Presets:

| preset | what it is for | its settings (the rest are the defaults) |
|---|---|---|
| `clap` | Classic synth clap. | tone 1500, decay 0.16, bursts 4, spread 9, drive 4 |
| `big-clap` | Wide, long clap: layer under a snare. | tone 1300, q 0.9, decay 0.28, bursts 5, spread 11, drive 6 |
| `tight-clap` | Short clap for fast tempos. | tone 1800, decay 0.09, bursts 3, spread 7, drive 4 |
<!-- /gen -->

### Hi-hat

<!-- gen:instrument:hat -->
Metallic oscillator cluster plus noise. A hit with the `o` flag is the open hat; a closed hit chokes it.

Example (`S.drop` is a section declared with `s.sections({ ... })`):

```ts
s.hat('closed-hat', { pan: 0.2, gain: -6 }).play(s.hits('x.x.x.x.x.x.x.xo'), S.drop); // o = open hat
```

- `s.hits("x.x.x.xo")`: `o` = open hat.

Parameters (all automatable; also usable as options):

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `level` | 0 | -30 .. 12 | dB | Trim in dB on top of the preset's calibrated loudness (0 = as calibrated; the fader is the channel's `gain` in the mix). |
| `pitch` | 1 | 0.5 .. 2 |  | Tunes the metallic cluster (1 = classic). |
| `decay` | 0.05 | 0.01 .. 0.5 | s | Closed hat length. |
| `openDecay` | 0.38 | 0.08 .. 1.6 | s | Open hat length (hits with the o flag). |
| `tone` | 7000 | 2500 .. 12000 | Hz | High-pass: lower = fuller, higher = thinner and brighter. |
| `bright` | 15000 | 6000 .. 20000 | Hz | Low-pass on top. |
| `noise` | 0.35 | 0 .. 1 |  | Mix of white noise into the metallic sound (sizzle). |
| `velocity` | 0.7 | 0 .. 1 |  | How much velocity changes level and brightness. |

Presets:

| preset | what it is for | its settings (the rest are the defaults) |
|---|---|---|
| `closed-hat` | Crisp closed hi-hat (use the o flag in a pattern for the open one). | decay 0.05, openDecay 0.38, tone 7000, noise 0.35 |
| `tight-hat` | Very short, bright hat for 16th-note patterns. | decay 0.03, openDecay 0.25, tone 8000, noise 0.3, bright 17000 |
| `dark-hat` | Fuller, darker hat for synthwave. | decay 0.06, openDecay 0.45, tone 5500, noise 0.45, bright 12000, pitch 0.85 |
<!-- /gen -->

### Tom

<!-- gen:instrument:tom -->
Pitch-dropping tom. Play notes: A2 gives the pitch as set, other notes transpose it.

Example (`S.drop` is a section declared with `s.sections({ ... })`):

```ts
s.tom('tom-low').play(s.notes('A2 . . . D3 . F3 . A3 . . . . . . .'), S.drop); // the note is the pitch
```

- Notes, not hits: `s.notes("A2 . D3 . F3 . A3 .")`.

Parameters (all automatable; also usable as options):

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `level` | 0 | -30 .. 12 | dB | Trim in dB on top of the preset's calibrated loudness (0 = as calibrated; the fader is the channel's `gain` in the mix). |
| `pitch` | 110 | 50 .. 400 | Hz | Fundamental of the tom. A note given by the pattern transposes it (A2 = as set, one octave up = double). |
| `drop` | 0.5 | 0 .. 2 | octaves | How far above the pitch the tom starts (the dive). |
| `dropTime` | 0.06 | 0.01 .. 0.3 | s | Time constant of the dive. |
| `decay` | 0.34 | 0.05 .. 1.5 | s | Decay. |
| `click` | 0.4 | 0 .. 1 |  | Stick attack. |
| `overtone` | 0.3 | 0 .. 1 |  | Level of the inharmonic overtones (membrane modes). |
| `drive` | 3 | 0 .. 24 | dB | Saturation. |
| `velocity` | 0.7 | 0 .. 1 |  | How much velocity changes the level. |

Presets:

| preset | what it is for | its settings (the rest are the defaults) |
|---|---|---|
| `synth-tom` | Electronic tom with a long dive (pitched: play notes). | pitch 110, drop 0.9, dropTime 0.08, decay 0.4, click 0.3, overtone 0.15, drive 4 |
| `tom-low` | Low tom. | pitch 85, drop 0.5, decay 0.45, click 0.4, overtone 0.3 |
| `tom-mid` | Mid tom. | pitch 125, drop 0.5, decay 0.38, click 0.4, overtone 0.3 |
| `tom-high` | High tom. | pitch 180, drop 0.45, decay 0.3, click 0.45, overtone 0.3 |
<!-- /gen -->

### Cymbals

<!-- gen:instrument:cymbal -->
Crash, ride, splash, china and a reverse crash that swells to the end of the note, played back from modal-synthesis buffers.

Example (`S.drop` is a section declared with `s.sections({ ... })`):

```ts
s.cymbal('crash').hit(S.drop.bar, '', 1);
s.cymbal('reverse-crash', { name: 'swell' }).note(S.drop.bar - 1, 'A3', 4, 1); // ends exactly where its note ends
```

- The reverse crash ends exactly where its note ends: write a note as long as the build you want (`s.notes("A3:16")` is one bar). The pitch of that note does not matter.

Parameters (all automatable; also usable as options):

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `level` | 0 | -30 .. 12 | dB | Trim in dB on top of the preset's calibrated loudness (0 = as calibrated; the fader is the channel's `gain` in the mix). |
| `decay` | 1 | 0.2 .. 1 |  | Shortens the ring-out (1 = natural length, 0.3 = choked quickly). |
| `tone` | 0 | -1 .. 1 |  | Brightness shift: negative = darker, positive = brighter. |
| `velocity` | 0.8 | 0 .. 1 |  | How much velocity changes level and brightness. |

Presets:

| preset | what it is for | its settings (the rest are the defaults) |
|---|---|---|
| `crash` | Crash cymbal (about 2.8 s). | recipe crash |
| `crash-dark` | Darker crash. | recipe crash-dark |
| `splash` | Short splash. | recipe splash |
| `china` | Trashy china. | recipe china |
| `ride` | Ride with a clear ping. | recipe ride |
| `ride-bell` | Ride bell. | recipe ride-bell |
| `reverse-crash` | Reversed crash that swells up and ends exactly when the note ends: place a note of the length you want (e.g. 4 beats) so that it finishes on the downbeat. | recipe crash, reverse true |
<!-- /gen -->

### Percussion

<!-- gen:instrument:perc -->
Rim, clave, cowbell, shaker, tambourine, congas, block and finger snap.

Example (`S.drop` is a section declared with `s.sections({ ... })`):

```ts
s.perc('shaker', { gain: -4 }).play(s.hits('x.xxx.xxx.xxx.xx'), S.drop);
```

Parameters (all automatable; also usable as options):

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `level` | 0 | -30 .. 12 | dB | Trim in dB on top of the preset's calibrated loudness (0 = as calibrated; the fader is the channel's `gain` in the mix). |
| `tune` | 1 | 0.4 .. 2.5 |  | Pitch multiplier of the percussion sound. |
| `decay` | 1 | 0.2 .. 4 |  | Length multiplier of the sound. |
| `tone` | 1 | 0.4 .. 2.5 |  | Brightness multiplier of the filtering. |
| `velocity` | 0.7 | 0 .. 1 |  | How much velocity changes the level. |

Presets:

| preset | what it is for | its settings (the rest are the defaults) |
|---|---|---|
| `rim` | Rim shot. | kind rim |
| `clave` | Clave. | kind clave |
| `cowbell` | 808 cowbell. | kind cowbell |
| `shaker` | Shaker. | kind shaker |
| `tambourine` | Tambourine. | kind tambourine |
| `conga` | Low conga (pitched: play notes around C4). | kind conga |
| `conga-hi` | High conga. | kind conga-hi |
| `block` | Wood block. | kind block |
| `snap` | Finger snap. | kind snap |
<!-- /gen -->

### Electronic drum kit

<!-- gen:instrument:drumKit -->
Several electronic drums behind one channel with part names of your choice: `s.drumKit({ kick: "psy-kick", snare: "tight-snare", hat: { preset: "closed-hat", pan: 0.2, gain: -4 } })`. Parameters are addressed as `part.param` (`kick.decay`, `hat.gain`, `snare.pan`). A kit with a kick part keys the sidechain by default, on its kick hits only (not the snare and the hats).

Example (`S.drop` is a section declared with `s.sections({ ... })`):

```ts
s.drumKit({ kick: 'psy-kick', snare: 'tight-snare', hat: { preset: 'closed-hat', pan: 0.2 } }).play(s.drums({ kick: 'x...x...', snare: '....x...', hat: 'x.x.x.xo' }), S.drop);
```

- Patterns: `s.drums({ kick: "x...x...", snare: "....x...", hat: "x.x.x.xo" })`.

| option | meaning |
|---|---|
| `(part)` | a preset name or `{ preset, ...overrides, gain: dB, pan: -1..1 }`; part names are free (kick, snare, hatC ...), the pattern lanes use them |
<!-- /gen -->

### Acoustic drum kit

<!-- gen:instrument:acousticKit -->
A rock / punk kit: kick, snare with rattling wires, rim shot, three toms, hi-hats, two crashes, ride, bell, splash and china, with a small room. Modal synthesis: drum heads are inharmonic decaying modes, harder hits get more high modes and more rattle. It does not key the sidechain unless the mix says `key: true` (then only its kick does).

Parts: `kick`, `snare`, `rim`, `hat`, `hatC`, `hatO`, `hatP`, `tomHi`, `tomMid`, `tomLo`, `crash`, `crash2`, `ride`, `bell`, `splash`, `china`.

Example (`S.drop` is a section declared with `s.sections({ ... })`):

```ts
s.acousticKit('punk-kit').play(s.drums({ kick: 'x...x.x.x...x.x.', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.xo', crash: 'X...............' }), S.drop);
```

- Lanes: `s.drums({ kick: "x...", snare: "....x...", hat: "x.x.x.xo", crash: "X..." })`; `hat` is the closed hat and `o` opens it, `hatC` / `hatO` / `hatP` address them directly.
- Hit characters: `x` normal, `X` accent, `g` ghost note, `r` rim shot (on the snare lane), `f` flam, `m` muted cymbal.

| option | meaning |
|---|---|
| `pan` | object of part -> pan (-1..1) to move parts in the stereo field (drummer's view by default) |

Parameters (all automatable; also usable as options):

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `level` | 0 | -30 .. 12 | dB | Trim in dB on top of the preset's calibrated loudness (0 = as calibrated; the fader is the channel's `gain` in the mix). |
| `kickTune` | 62 | 38 .. 110 | Hz | Kick drum fundamental. |
| `kickDecay` | 0.2 | 0.05 .. 0.7 | s | Kick ring time. |
| `kickClick` | 0.6 | 0 .. 1.5 |  | Beater click (punk kicks want a lot). |
| `kickGain` | 0 | -30 .. 12 | dB | Kick level inside the kit. |
| `snareTune` | 205 | 140 .. 340 | Hz | Snare head pitch. |
| `snareDecay` | 0.16 | 0.04 .. 0.6 | s | Snare ring time (head and wires). |
| `snareWires` | 0.8 | 0 .. 1.6 |  | Level of the snare wires (the rattle). |
| `snareSnap` | 0.5 | 0 .. 1.5 |  | Stick attack on the snare. |
| `snareGain` | 0 | -30 .. 12 | dB | Snare level inside the kit. |
| `tomTune` | 1 | 0.6 .. 1.7 |  | Pitch multiplier of the three toms. |
| `tomDecay` | 1 | 0.4 .. 2.2 |  | Ring-time multiplier of the toms. |
| `tomGain` | 0 | -30 .. 12 | dB | Tom level inside the kit. |
| `hatGain` | 0 | -30 .. 12 | dB | Hi-hat level inside the kit. |
| `hatTone` | 0 | -1 .. 1 |  | Hi-hat brightness shift. |
| `hatDecay` | 1 | 0.2 .. 1 |  | Open hat ring (1 = natural, lower = more damped). |
| `cymbalGain` | 0 | -30 .. 12 | dB | Crash / ride / splash / china level inside the kit. |
| `cymbalDecay` | 1 | 0.25 .. 1 |  | Cymbal ring (1 = natural, lower = quicker choke). |
| `room` | 0.35 | 0 .. 1.5 |  | Level of the room ambience. |
| `roomTime` | 0.45 | 0.1 .. 2 | s | Length of the room ambience. |
| `tight` | 0 | 0 .. 1 |  | Dampens all the drums (tape on the heads): shorter ring, drier sound. |

Presets:

| preset | what it is for | its settings (the rest are the defaults) |
|---|---|---|
| `rock-kit` | A natural, medium-sized rock kit with a lively room. |  |
| `punk-kit` | Tight, loud, clicky punk kit: high-tuned snare with plenty of rattle, short kick with a strong beater, bright hats, a small room. | kickTune 68, kickDecay 0.16, kickClick 0.95, snareTune 225, snareDecay 0.13, snareWires 1, snareSnap 0.8, tomTune 1.1, room 0.3, roomTime 0.35, hatTone 0.2, tight 0.15 |
| `dry-kit` | Close-miked, dry and tight (no room): easy to fit in a dense mix. | room 0.05, tight 0.5, kickDecay 0.14, snareDecay 0.11, kickClick 0.7 |
| `big-room-kit` | Large, open kit with a long room: epic punk / rock choruses. | kickTune 58, kickDecay 0.26, snareTune 195, snareDecay 0.2, room 0.8, roomTime 1.1, tomDecay 1.3 |
| `garage-kit` | Loose, lo-fi garage kit: low-tuned, rattly, boxy room. | kickTune 56, kickDecay 0.18, snareTune 180, snareDecay 0.2, snareWires 1.2, room 0.55, roomTime 0.3, hatTone -0.3, tomTune 0.85 |
<!-- /gen -->

### Synth

<!-- gen:instrument:synth -->
The flexible one: pads, supersaw chords, plucks, arps, leads, FM bells, organs. Up to three oscillator layers (saw, square, pulse, triangle, sine, noise, 2-operator FM) with unison, a 24 dB ladder or 12 dB state-variable filter, amp and filter ADSRs, vibrato, glide, two tempo-locked LFOs and a small modulation matrix.

Example (`S.drop` is a section declared with `s.sections({ ... })`):

```ts
s.synth('supersaw-pad', { reverb: 0.3 }).play(s.chords('Am | F | C | G', { octave: 3, lead: true }), S.drop);
```

- Chords: `s.chords("Am | F")`, or notes in brackets `[A2,E3,A3]`. A slide `~` glides from the note right before it in `mode: 'mono'` and `'legato'` (the lead presets); in the polyphonic default every note has its own voice and `~` does nothing.
- Glide and slides: in `mode: 'mono'` and `'legato'`, `glide` (seconds) is a portamento into every note whose voice is still sounding, so a lead with a little glide also scoops into a note that starts in the release of the note before a rest. `glideMode: 'fingered'` keeps the glide for notes played legato (a note that starts while the one before is still held, overlapping it or touching it, as in a pattern made with `.legato()`) and for slid notes (`~`, which glide for at least 60 ms), and starts every note after a rest on its own pitch. In `mode: 'legato'` notes that overlap are connected even with `glide: 0`: the envelopes are not retriggered and the pitch jumps, a legato without portamento (there is no `{leg}` articulation: overlap the notes with `.legato(-0.1)`, each note then lasts 0.1 beat into the next, or with `{ gate: 1.2 }` in `play`). Notes that merely touch (`.legato()` with no argument) retrigger the envelopes in `'legato'` mode, because the note before has just been released; `'mono'` mode retriggers them whatever the notes do (a slid note excepted).
- Attack click: `click` (0..1) adds a short burst of band-passed noise at the start of every new note, the hammer of a piano or the pick of a pluck. It is added after the filter and outside the amplitude envelope, so a dark patch or a slow attack keeps it. `clickDecay` is the time constant of its exponential envelope (the default 12 ms is gone after about 60 ms), `clickTone` the centre of its band-pass for a middle-C note (2500 Hz; the band is about an octave wide) and `clickKeytrack` how much that centre follows the pitch of the note (0.5: half an octave up for an octave up). It scales with the velocity, is a different burst for every note (seeded: a song always clicks the same way) and is not made again by a tied note (`~` in a mono or legato patch). At 1 it starts about as loud as the start of a plucked note, 0.1 to 0.3 is a subtle hammer, and a pad that swells in wants less. 0, the default, is off and changes nothing.

| option | meaning |
|---|---|
| `layers` | array (1-3) of `{ wave, octave, semi, fine, level, unison (1-9), detune, phase }`; waves: saw square pulse tri sine noise fm; phase: 'random' (default), 'reset' (all voices start together: punchier) or 'free' (carries on: no clicks in mono) |
| `mode` | 'poly' (chords, default), 'mono' (last note priority, glide) or 'legato' (envelopes only retrigger when no key is held) |
| `voices` | polyphony in poly mode (default 8) |
| `filter` | 'ladder' (24 dB, default), 'lp' / 'hp' / 'bp' / 'notch' (12 dB) or 'off' |
| `mono` | force a mono (true) or stereo (false) output; default: stereo when any layer has unison > 1 |
| `mods` | array of `{ src: lfo1 / lfo2 / env / vel / key / rand, dst: cutoff / res / pitch / amp / pw / fm / drive, amount }` (cutoff in octaves, pitch in semitones) |
| `lfo1Shape / lfo2Shape` | sine tri saw ramp square smooth sh |
| `subWave` | 'sine' (default) or 'square' (the `sub` parameter's oscillator) |
| `glideMode` | 'always' (default) or 'fingered', for a `glide` above 0 in mono and legato modes: 'always' glides into every note whose voice is still sounding, also one that starts in the release of the note before a rest; 'fingered' (the classic mono-synth legato glide) glides only into a note that starts while the note before is still held or touches it (overlapping notes, or a pattern made with `.legato()`), or that is slid with ~, and starts a note after a rest on its own pitch |

Parameters (all automatable; also usable as options):

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `level` | 0 | -40 .. 24 | dB | Trim in dB on top of the preset's calibrated loudness (0 = as calibrated; the fader is the channel's `gain` in the mix). |
| `cutoff` | 6000 | 30 .. 20000 | Hz | Filter cutoff (before envelope, key tracking and modulation). |
| `res` | 0.15 | 0 .. 1 |  | Filter resonance (0.7+ rings, 0.95+ self-oscillates on the ladder). |
| `envAmt` | 0 | -6 .. 6 | octaves | How far the filter envelope opens (+) or closes (-) the cutoff, in octaves. |
| `keytrack` | 0.3 | 0 .. 1 |  | How much the cutoff follows the pitch of the note (1 = fully). |
| `velFilter` | 0.5 | 0 .. 4 | octaves | Extra cutoff opening at full velocity, in octaves. |
| `drive` | 0 | 0 .. 30 | dB | Saturation before the filter. |
| `attack` | 0.005 | 0.0005 .. 8 | s | Amplitude attack. |
| `decay` | 0.3 | 0.01 .. 8 | s | Amplitude decay to the sustain level. |
| `sustain` | 0.8 | 0 .. 1 |  | Amplitude sustain level (0 = a pluck that dies away on its own). |
| `release` | 0.25 | 0.005 .. 10 | s | Amplitude release after the note ends. |
| `fAttack` | 0.002 | 0.0005 .. 8 | s | Filter envelope attack. |
| `fDecay` | 0.35 | 0.01 .. 8 | s | Filter envelope decay. |
| `fSustain` | 0.3 | 0 .. 1 |  | Filter envelope sustain level. |
| `fRelease` | 0.3 | 0.005 .. 10 | s | Filter envelope release. |
| `unisonDetune` | 14 | 0 .. 100 | cents | Detune spread of the unison voices (each layer scales it by its own `detune`). |
| `spread` | 0.8 | 0 .. 1 |  | Stereo spread of the unison voices. |
| `pw` | 0.5 | 0.05 .. 0.95 |  | Pulse width of pulse-wave layers. |
| `pwmDepth` | 0 | 0 .. 0.45 |  | Pulse-width modulation depth (slow movement of the pulse width). |
| `pwmRate` | 0.5 | 0.02 .. 8 | Hz | Speed of the pulse-width modulation. |
| `sub` | 0 | 0 .. 1 |  | Level of a sine sub oscillator one octave below the first layer. |
| `noise` | 0 | 0 .. 1 |  | Level of white noise mixed into the oscillators. |
| `click` | 0 | 0 .. 1 |  | Attack noise: a short burst of band-passed noise at the start of every new note (the hammer of a piano, the pick of a pluck). It is added after the filter and outside the amplitude envelope, so a dark patch or a slow attack keeps it, and it scales with the velocity of the note. 1 is a click as loud as the body of the note. 0 = off. |
| `clickDecay` | 0.012 | 0.002 .. 0.15 | s | How fast the click dies away: the time constant of its exponential envelope (8.7 dB down after this long, 26 dB after three times, 43 dB after five). |
| `clickTone` | 2500 | 200 .. 12000 | Hz | Centre frequency of the band-pass the click goes through, for a middle-C note (see `clickKeytrack`). |
| `clickKeytrack` | 0.5 | 0 .. 1 |  | How much the centre of the click follows the pitch of the note: 1 = an octave up in the note is an octave up in the click, 0 = the click always sits at `clickTone`. |
| `glide` | 0 | 0 .. 2 | s | Portamento time in mono / legato modes (a slide-flagged note always glides, at least 60 ms). It glides into every note whose voice is still sounding, also one that starts in the release of the note before a rest; with the option `glideMode` set to fingered it glides only into a note that starts while the last one is held or touches it. |
| `vibDepth` | 0 | 0 .. 100 | cents | Vibrato depth (fades in after vibDelay). |
| `vibRate` | 5.5 | 0.5 .. 12 | Hz | Vibrato speed. |
| `vibDelay` | 0.25 | 0 .. 3 | s | Time before the vibrato starts. |
| `pEnv` | 0 | -48 .. 48 | semitones | Pitch envelope: every note starts this far above (+) or below (-) its pitch and slides in. |
| `pEnvTime` | 0.08 | 0.005 .. 2 | s | Time constant of the pitch envelope. |
| `bend` | 0 | -24 .. 24 | semitones | Pitch bend of the whole instrument (automate it for dives and rises). |
| `fmIndex` | 2 | 0 .. 16 |  | FM layers: modulation index (brightness). |
| `fmRatio` | 2 | 0.25 .. 16 |  | FM layers: modulator frequency as a ratio of the carrier (integers = harmonic, others = bell-like). |
| `fmDecay` | 0.4 | 0.01 .. 6 | s | FM layers: how fast the index falls after the attack (the "pluck" of an FM tone). |
| `fmSustain` | 0.2 | 0 .. 1 |  | FM layers: the fraction of the index that stays. |
| `fmFeedback` | 0 | 0 .. 1 |  | FM layers: feedback of the modulator (brighter, grittier). |
| `lfo1Rate` | 1 | 0.0625 .. 32 | cycles/beat | Speed of LFO 1, locked to the tempo (0.25 = one cycle per 4/4 bar, 2 = eighth notes). |
| `lfo1Depth` | 1 | 0 .. 1 |  | Master depth of LFO 1: it scales every `mods` entry that uses it (0 = off). |
| `lfo2Rate` | 0.25 | 0.0625 .. 32 | cycles/beat | Speed of LFO 2, locked to the tempo. |
| `lfo2Depth` | 1 | 0 .. 1 |  | Master depth of LFO 2. |
| `velAmp` | 0.6 | 0 .. 1 |  | How much velocity changes the loudness. |

Presets:

| preset | what it is for | its settings (the rest are the defaults) |
|---|---|---|
| `default` | A plain filtered saw: the starting point for your own patch. | layers saw, cutoff 5000, attack 0.005, decay 0.3, sustain 0.8, release 0.25 |
| `supersaw-pad` | Huge slow pad: six detuned saws and three more an octave down, soft attack, long release, gentle filter movement. Put fx.chorus() and some reverb on it. | filter lp, layers sawx6 + sawx3(-1 oct), unisonDetune 20, spread 1, cutoff 1800, res 0.1, envAmt 1.2, fAttack 0.8, fDecay 1.5, fSustain 0.5, attack 0.7, decay 1, sustain 0.9, release 1.6, keytrack 0.5 |
| `supersaw-chord` | Bright EDM / dubstep / trance supersaw chords: six saws detuned 24 cents and two more an octave up, quick attack, open filter. Melodic-dubstep staple. | filter lp, layers sawx6 + sawx2(+1 oct), unisonDetune 24, spread 1, cutoff 6500, res 0.1, envAmt 0.8, fDecay 0.6, fSustain 0.5, attack 0.008, decay 0.5, sustain 0.85, release 0.35, keytrack 0.6, drive 3, voices 10 |
| `supersaw-lead` | Soaring mono lead: seven saws and a square an octave down, glide, delayed vibrato. Needs a delay and reverb. | mode legato, voices 1, layers sawx7 + square(-1 oct), unisonDetune 16, spread 0.7, cutoff 7000, res 0.15, envAmt 0.6, fDecay 0.4, fSustain 0.6, attack 0.012, decay 0.3, sustain 0.9, release 0.3, glide 0.05, vibDepth 18, vibDelay 0.3, keytrack 0.7 |
| `saw-lead` | Classic synthwave lead: two detuned saws + a square octave down, resonant filter, a little glide. | mode legato, voices 1, mono false, layers sawx2 + square(-1 oct), unisonDetune 10, spread 0.5, cutoff 4200, res 0.3, envAmt 1.5, fDecay 0.5, fSustain 0.4, attack 0.006, decay 0.3, sustain 0.85, release 0.2, glide 0.04, vibDepth 10, vibDelay 0.25, keytrack 0.6 |
| `square-lead` | Hollow PWM lead (chiptune / 80s). | mode legato, voices 1, layers pulsex2, unisonDetune 8, spread 0.6, pw 0.35, pwmDepth 0.2, pwmRate 0.6, cutoff 3800, res 0.2, envAmt 1, fDecay 0.3, fSustain 0.6, attack 0.005, decay 0.2, sustain 0.9, release 0.15, glide 0.02 |
| `trance-lead` | Bright, resonant Goa / trance lead with a pluck at the start of each note and a long ring. | mode legato, voices 1, layers sawx5 + sawx3(+1 oct), unisonDetune 12, spread 0.7, cutoff 3200, res 0.35, envAmt 2.6, fDecay 0.28, fSustain 0.35, attack 0.004, decay 0.4, sustain 0.8, release 0.45, glide 0.03, keytrack 0.8 |
| `pluck` | Bright plucked synth: short, snappy, with a filter snap. For arps and melodies. | layers sawx2 + square(+1 oct), unisonDetune 8, spread 0.6, cutoff 1800, res 0.2, envAmt 3, fDecay 0.25, fSustain 0, attack 0.002, decay 0.35, sustain 0, release 0.15, keytrack 0.7, voices 10 |
| `dark-pluck` | Darksynth arp pluck: gritty saw + square, mid-heavy, quick filter snap. 16th-note arpeggios. | layers sawx2 + square(-1 oct), unisonDetune 10, spread 0.5, cutoff 1100, res 0.28, envAmt 3.2, fDecay 0.2, fSustain 0, attack 0.002, decay 0.28, sustain 0, release 0.1, keytrack 0.6, drive 4, voices 8 |
| `trance-pluck` | Psychedelic Goa arpeggio pluck: resonant, short, very bright snap. | layers sawx2 + saw(+1 oct), unisonDetune 6, spread 0.5, cutoff 1400, res 0.5, envAmt 3.6, fDecay 0.18, fSustain 0, attack 0.001, decay 0.22, sustain 0, release 0.08, keytrack 0.8, voices 8 |
| `arp-bright` | Short, bright, plinky arp voice for melodic music. | layers sawx3, unisonDetune 9, spread 0.8, cutoff 3500, res 0.15, envAmt 2, fDecay 0.18, fSustain 0.1, attack 0.002, decay 0.2, sustain 0.05, release 0.12, keytrack 0.8, voices 8 |
| `warm-pad` | Soft analog-style pad: detuned saws and triangle, dark filter, slow. | filter lp, layers sawx3 + tri(-1 oct), unisonDetune 14, spread 0.9, cutoff 1100, res 0.12, envAmt 0.8, fAttack 1.2, fDecay 2, fSustain 0.6, attack 0.9, decay 1, sustain 0.9, release 1.8, keytrack 0.4 |
| `string-pad` | String ensemble pad: lots of saws, slow bow. Add fx.chorus(). | filter lp, layers sawx5, unisonDetune 10, spread 1, cutoff 3200, res 0.05, envAmt 0.4, fAttack 0.5, fDecay 1.2, fSustain 0.7, attack 0.45, decay 0.6, sustain 0.95, release 0.9, keytrack 0.5, vibDepth 5, vibDelay 0.8 |
| `brass-stab` | Synthwave brass stab: saw stack with a filter swell on each hit. | filter lp, layers sawx4 + saw(-1 oct), unisonDetune 12, spread 0.7, cutoff 900, res 0.12, envAmt 2.8, fAttack 0.05, fDecay 0.4, fSustain 0.35, attack 0.02, decay 0.3, sustain 0.7, release 0.18, keytrack 0.6, voices 8, drive 2 |
| `organ` | Drawbar-style organ (sine layers at 8', 4' and 2 2/3'). | layers sine + sine(+1 oct) + sine(+1 oct), filter off, attack 0.008, decay 0.1, sustain 1, release 0.08, velAmp 0.2, mono true |
| `fm-bell` | DX-style bell: inharmonic FM ratio, index that dies away. | layers fm, fmRatio 3.5, fmIndex 4.5, fmDecay 1.2, fmSustain 0.05, filter off, attack 0.002, decay 2.2, sustain 0, release 0.8, mono true, voices 8 |
| `fm-epiano` | Electric piano (Rhodes-ish): FM with a tine overtone and a quickly falling index. | layers fm + sine, fmRatio 1, fmIndex 2.4, fmDecay 0.45, fmSustain 0.12, fmFeedback 0.1, filter off, attack 0.003, decay 1.4, sustain 0.25, release 0.4, mono true, voices 10 |
| `fm-bass-pluck` | Punchy FM pluck for melodic lines (works one or two octaves below middle C). | layers fm, fmRatio 1, fmIndex 3.2, fmDecay 0.12, fmSustain 0.1, filter off, attack 0.002, decay 0.3, sustain 0.4, release 0.15, mono true, voices 6, drive 3 |
| `psy-bass` | Goa / psytrance off-beat roll: one saw restarted on every note (each sixteenth hits the same), a ladder that snaps shut, mono. Play the three sixteenths after each kick: chords.roots({ rhythm: ".xxx", len: 1, low: 28 }). | mode mono, voices 1, mono true, layers saw, filter ladder, cutoff 600, res 0.35, envAmt 2.4, fAttack 0.0005, fDecay 0.09, fSustain 0.2, fRelease 0.01, keytrack 0, velFilter 0.2, attack 0.0008, decay 0.1, sustain 0.6, release 0.006, velAmp 0.15, drive 5 |
| `noise-pad` | Airy noise texture with a filter that follows the pitch (wind, breath). | layers noise, filter bp, cutoff 1500, res 0.55, keytrack 1, attack 1, decay 1, sustain 0.8, release 1.5, mono false, spread 1, unisonDetune 0 |
<!-- /gen -->

### Sub bass

<!-- gen:instrument:sub -->
A clean sine / triangle sub with optional harmonics and a pitch drop for 808 booms. Monophonic, with slides.

Example (`S.drop` is a section declared with `s.sections({ ... })`):

```ts
s.sub('sub-sine', { duck: 0.8 }).play(s.chords('Am | F | C | G').roots({ low: 28 }), S.drop);
```

Parameters (all automatable; also usable as options):

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `level` | 0 | -40 .. 12 | dB | Trim in dB on top of the preset's calibrated loudness (0 = as calibrated; the fader is the channel's `gain` in the mix). |
| `shape` | 0 | 0 .. 1 |  | 0 = pure sine, 1 = triangle (a little more body). |
| `harmonics` | 0.25 | 0 .. 1 |  | Saturation that adds 2nd/3rd harmonics so the bass is audible on small speakers. |
| `tone` | 900 | 80 .. 4000 | Hz | Low-pass on top of the harmonics. |
| `attack` | 0.004 | 0.0005 .. 1 | s | Attack time. |
| `decay` | 5 | 0.05 .. 8 | s | Decay time towards the sustain level. |
| `sustain` | 1 | 0 .. 1 |  | Sustain level (0 with a short decay gives a 808-style boom). |
| `release` | 0.1 | 0.005 .. 3 | s | Release time. |
| `glide` | 0 | 0 .. 1 | s | Portamento between successive notes. |
| `pEnv` | 0 | -24 .. 24 | semitones | Pitch drop at the start of every note (808 boom: 12). |
| `pEnvTime` | 0.05 | 0.005 .. 0.5 | s | Time constant of the pitch drop. |
| `velocity` | 0.4 | 0 .. 1 |  | How much velocity changes the level. |

Presets:

| preset | what it is for | its settings (the rest are the defaults) |
|---|---|---|
| `sub-sine` | Pure, clean sine sub with a touch of harmonics. The default low end. | shape 0, harmonics 0.2 |
| `sub-saturated` | Sub with strong harmonics: stays audible on laptop speakers and phones. | shape 0.3, harmonics 0.7, tone 1500 |
| `sub-tri` | Triangle sub: a rounder, fuller low end. | shape 1, harmonics 0.15 |
| `808-sub` | 808-style boom: pitch drop at the start and a long decay (set a note length of 1-2 beats). | shape 0, harmonics 0.35, pEnv 10, pEnvTime 0.05, decay 1.2, sustain 0, release 0.3, attack 0.002 |
<!-- /gen -->

### Darksynth bass

<!-- gen:instrument:darkBass -->
Distorted rolling bass: a saw pair and a square into saturation, a resonant ladder filter that pops open on every note, a second saturation and a clean sub. The non-linear stages run at 2x oversampling.

Example (`S.drop` is a section declared with `s.sections({ ... })`):

```ts
s.darkBass('darksynth-bass', { duck: 0.8 }).play(s.notes('A1 A1 A1 A1 A1 A1 A1 A1 C2 C2 C2 C2 D2 D2 E2! E2'), S.drop);
```

- Monophonic. `~` slides into the next note without retriggering the filter.

Parameters (all automatable; also usable as options):

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `level` | 0 | -40 .. 12 | dB | Trim in dB on top of the preset's calibrated loudness (0 = as calibrated; the fader is the channel's `gain` in the mix). |
| `cutoff` | 700 | 40 .. 9000 | Hz | Filter cutoff before the envelope opens it. |
| `res` | 0.25 | 0 .. 1 |  | Filter resonance. |
| `envAmt` | 3.2 | -4 .. 6 | octaves | How far the filter envelope opens the cutoff on every note (the "pluck" of a rolling bass). |
| `envDecay` | 0.22 | 0.02 .. 3 | s | How fast the filter closes again. |
| `envSustain` | 0.15 | 0 .. 1 |  | Filter envelope sustain level. |
| `drive` | 16 | 0 .. 42 | dB | Saturation before the filter: the growl. |
| `clip` | 8 | 0 .. 36 | dB | Saturation after the filter: weight and aggression. |
| `bias` | 0.12 | -0.6 .. 0.6 |  | Asymmetry of the saturation (even harmonics, a thicker sound). |
| `detune` | 9 | 0 .. 40 | cents | Detune between the two saws. |
| `saw` | 1 | 0 .. 1 |  | Level of the saw pair. |
| `square` | 0.5 | 0 .. 1 |  | Level of the square wave (a hollow body under the saws). |
| `pw` | 0.5 | 0.05 .. 0.95 |  | Pulse width of the square. |
| `sub` | 0.5 | 0 .. 1 |  | Level of a clean sine sub (not distorted). |
| `keytrack` | 0.3 | 0 .. 1 |  | How much the cutoff follows the pitch. |
| `glide` | 0 | 0 .. 1 | s | Portamento between successive notes (slide-flagged notes always glide). |
| `attack` | 0.002 | 0.0005 .. 1 | s | Amplitude attack. |
| `decay` | 0.6 | 0.02 .. 6 | s | Amplitude decay to the sustain level. |
| `sustain` | 1 | 0 .. 1 |  | Amplitude sustain level. |
| `release` | 0.06 | 0.005 .. 2 | s | Amplitude release. |
| `tone` | 7500 | 500 .. 18000 | Hz | Low-pass at the end of the chain. |
| `velocity` | 0.5 | 0 .. 1 |  | How much velocity changes the level. |
| `velFilter` | 0.6 | 0 .. 3 | octaves | Extra filter opening at full velocity. |

Presets:

| preset | what it is for | its settings (the rest are the defaults) |
|---|---|---|
| `darksynth-bass` | The rolling, distorted 16th-note bass of Carpenter Brut / Perturbator: saw pair + square, heavy drive, a filter that pops open on every note. |  |
| `dark-growl` | Meaner and more open: more drive, more resonance, slower filter. | drive 24, clip 12, res 0.4, envAmt 2.6, envDecay 0.32, cutoff 600, bias 0.2 |
| `dark-sustain` | A held, buzzing bass for half-time sections: the filter stays mostly open. | cutoff 900, envAmt 1.2, envDecay 0.5, envSustain 0.5, drive 18, release 0.12, decay 2 |
| `dark-pluck` | Short, tight bass notes with a very quick filter snap. | envAmt 3.8, envDecay 0.1, envSustain 0, decay 0.2, sustain 0.2, release 0.04, cutoff 500, drive 14 |
| `dark-clean` | Cleaner, warmer (less distortion): for verses and intros. | drive 6, clip 3, bias 0.05, cutoff 500, envAmt 2, res 0.15, square 0.3 |
<!-- /gen -->

### Reese bass

<!-- gen:instrument:reese -->
Detuned saws (three per side) that beat and swirl, a filter, saturation and a clean centred sub. Stereo.

Example (`S.drop` is a section declared with `s.sections({ ... })`):

```ts
s.reese('reese').play(s.notes('A1 - - - - - - - E1 - - - - - - -'), S.drop);
```

- For a rolling Goa / psytrance bass use the `rolling-bass` preset on `.xxx.xxx.xxx.xxx` with `duck: 1`: its notes are a sixteenth long. The other presets are made for held notes; on a sixteenth-note line their release (0.15 s) is longer than the step and the notes run into each other.
- It is stereo (`width` 0.8): a wide bass under a kick smears the low end, so keep `width` at 0.4 or less for a tight groove (`rolling-bass` does).

Parameters (all automatable; also usable as options):

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `level` | 0 | -40 .. 12 | dB | Trim in dB on top of the preset's calibrated loudness (0 = as calibrated; the fader is the channel's `gain` in the mix). |
| `detune` | 18 | 1 .. 60 | cents | Detune of the saws (the beating that makes the reese). |
| `drift` | 0.5 | 0 .. 1 |  | Slow movement of the detune (the phase-shifting "swirl"). |
| `driftRate` | 0.22 | 0.02 .. 4 | Hz | Speed of the swirl. |
| `cutoff` | 900 | 80 .. 8000 | Hz | Filter cutoff. |
| `res` | 0.22 | 0 .. 0.9 |  | Filter resonance. |
| `envAmt` | 1.2 | -4 .. 6 | octaves | Filter envelope amount. |
| `envDecay` | 0.5 | 0.02 .. 4 | s | Filter envelope decay. |
| `envSustain` | 0.5 | 0 .. 1 |  | Filter envelope sustain. |
| `drive` | 9 | 0 .. 36 | dB | Saturation after the filter. |
| `width` | 0.8 | 0 .. 1 |  | Stereo width of the saws (the sub stays centred). |
| `sub` | 0.6 | 0 .. 1 |  | Clean sine sub level. |
| `glide` | 0.03 | 0 .. 1 | s | Portamento (slide-flagged notes glide at least 60 ms). |
| `attack` | 0.01 | 0.0005 .. 2 | s | Attack. |
| `decay` | 1 | 0.02 .. 6 | s | Decay. |
| `sustain` | 1 | 0 .. 1 |  | Sustain. |
| `release` | 0.15 | 0.005 .. 3 | s | Release. |
| `tone` | 9000 | 500 .. 18000 | Hz | Low-pass at the end. |
| `velocity` | 0.4 | 0 .. 1 |  | How much velocity changes the level. |

Presets:

| preset | what it is for | its settings (the rest are the defaults) |
|---|---|---|
| `reese` | Classic reese: three detuned saws per side that beat and swirl, dark filter, a clean sub underneath. Melodic dubstep / DnB bass. |  |
| `reese-wide` | Wider, brighter reese for drops: more detune and drift, more drive. | detune 28, drift 0.8, width 1, cutoff 1500, drive 14, res 0.3 |
| `reese-dark` | Dark, menacing, slow: low cutoff, little movement. | detune 12, drift 0.3, cutoff 500, envAmt 0.6, drive 7 |
| `reese-neuro` | Aggressive neuro bass: heavy drive, resonant filter. | detune 22, drift 0.9, driftRate 0.6, cutoff 1100, res 0.5, drive 22, envAmt 2, envDecay 0.25 |
| `rolling-bass` | Goa / psytrance off-beat bass: short plucky notes (the filter snaps open and shut in 80 ms, release 40 ms) so that a sixteenth-note line stays separate, and narrow so that it sits tight under the kick. Play it on the three sixteenths after each kick (`.xxx.xxx.xxx.xxx`) with `duck: 1`. | cutoff 700, width 0.4, envAmt 2, envDecay 0.08, decay 0.15, sustain 0.4, release 0.04 |
<!-- /gen -->

### Growl bass

<!-- gen:instrument:growl -->
Dubstep bass: a saw pair and an FM oscillator through a wavefolder and saturation, two vowel (formant) band-pass filters and a 24 dB ladder, all moved by a tempo-synced LFO, plus a clean sub. Non-linear stages at 2x oversampling.

Example (`S.drop` is a section declared with `s.sections({ ... })`):

```ts
s.growl('dubstep-growl').play(s.notes('A1:8 C2:8 | D2:8 A1:8'), S.drop);
s.growl({ preset: 'screech', width: 0.7, pEnv: 12 }, { name: 'screecher' }).play(s.notes('C3:8 E3:8 | G3:8 E3:8'), S.drop); // wide above 200 Hz, a dive into every note
```

- Play held notes of a beat or more. With `lfoSync: 'note'` (the default) every note restarts the wobble, so a note shorter than one cycle never shows it: at `lfoRate` 1 that means notes shorter than a beat. For a rhythmic line of short notes use `lfoSync: 'beat'`: the wobble then runs on the beat grid whatever the notes do, and the rests between notes cut it into pieces.
- Automate `lfoRate` (0.5 half notes, 1 quarters, 2 eighths, 4 sixteenths) for the classic speed-ups. Changing it while a note sounds bends the wobble's speed; the phase does not jump (put the change on a beat if you want it to line up).
- A note starts with the wobble at `lfoPhase` of its cycle: with a sine at 0 the filter is half open and opening; `lfoPhase` 0.75 starts closed and opens (the classic "wub" attack), 0.25 starts open and closes.
- The growl has a sub of its own (`sub`, 0.5). When you play a separate `s.sub` under it, set `sub: 0` on the growl (and `hp: 60` in its strip) so the two do not add up and beat. Its sweet spot is F1 to A2 (the `screech` preset: C3 to C4).
- Stereo: give the growl a `width` (0..1) in its options or preset, and it becomes a stereo source whose mono sum and low end are the growl itself: above `widthFreq` (200 Hz) it gets a decorrelated side signal, L = growl + side and R = growl - side. At width 1 the side is 4.4 dB under the mid above `widthFreq` (a supersaw chord is at about -2 dB), 0.5 is 6 dB less, and below `widthFreq` the side falls away at 48 dB per octave (the correlation below 120 Hz is 1.000). Any value counts, `width: 0` too, which is the mono growl on both sides, bit for bit. A growl built without a width stays mono, exactly as before, and automating `width` on it is an error that says so. Automate `width` from 0 to 1 over a build; a stereo growl costs about 0.6 ms per second more. The strip pans a stereo source with its balance law, so keep a wide growl at the centre.
- A pitch dive: `pEnv` (up to 24 semitones either way) starts every new note that far above its pitch (below it, for a negative value) and settles into it within `pEnvTime` seconds, fast at first. The offset falls exponentially in semitones, half of it is gone after a seventh of the time and it is exactly gone when the time is up (a total, like the sidechain's `release`, not the time constant of the synth's and the sub's `pEnvTime`). `pEnv: 12, pEnvTime: 0.08` is the classic dive from an octave up in 80 ms. The growl's own sub dives with the rest, so the two never beat; a tied (`~`) note is not dived again, a note after a rest or a plain next note is. 0, the default, is off and changes nothing; automate `pEnv` to open a build with dives.

| option | meaning |
|---|---|
| `lfoShape` | sine tri saw ramp square smooth sh |
| `lfoSync` | 'note' (default: the wobble restarts at every note) or 'beat' (locked to the song's beat grid) |

Parameters (all automatable; also usable as options):

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `level` | 0 | -40 .. 12 | dB | Trim in dB on top of the preset's calibrated loudness (0 = as calibrated; the fader is the channel's `gain` in the mix). |
| `cutoff` | 500 | 40 .. 9000 | Hz | Filter cutoff at the closed end of the wobble. |
| `res` | 0.4 | 0 .. 1 |  | Filter resonance. |
| `lfoRate` | 1 | 0.125 .. 16 | cycles/beat | Wobble speed, locked to the tempo: 0.5 = half notes, 1 = quarter notes, 2 = eighths, 3 = eighth triplets, 4 = sixteenths. Changing it while a note sounds bends the speed; the wobble does not jump. |
| `lfoPhase` | 0 | 0 .. 1 | cycles | Where in its cycle the wobble is when a note starts (lfoSync "note") or on the beat (lfoSync "beat"). A sine at 0 starts half open and opens; 0.25 starts fully open and closes; 0.5 starts half open and closes; 0.75 starts closed and opens (saw: starts closed at 0, ramp and square: open). |
| `lfoDepth` | 2.6 | 0 .. 6 | octaves | How far the wobble opens the filter above `cutoff`. |
| `lfoFm` | 1.5 | 0 .. 10 |  | How much the wobble moves the FM index (the "yoi" in the tone). |
| `lfoVowel` | 0.6 | 0 .. 3 |  | How far the wobble moves through the vowels (formant filter). |
| `vowel` | 0 | 0 .. 4 |  | Vowel position of the formant filter: 0 A, 1 E, 2 I, 3 O, 4 U. |
| `formant` | 0.5 | 0 .. 1 |  | Mix of the formant (vowel) filter. |
| `fmMix` | 0.5 | 0 .. 1 |  | Mix of the FM oscillator against the saws. |
| `fmRatio` | 1 | 0.25 .. 8 |  | FM modulator ratio (1 / 2 / 3 harmonic, 1.5 / 2.5 gnarlier). |
| `fmIndex` | 3 | 0 .. 12 |  | FM index (base brightness). |
| `drive` | 14 | 0 .. 40 | dB | Saturation before the filters. |
| `fold` | 0.25 | 0 .. 1 |  | Wavefolder amount (harsh, metallic overtones). |
| `clip` | 6 | 0 .. 30 | dB | Saturation after the filters. |
| `comb` | 0 | 0 .. 0.95 |  | Comb filter feedback (robotic, hollow resonance tuned to the note). |
| `sub` | 0.5 | 0 .. 1 |  | Level of a clean sine sub under the growl. |
| `detune` | 12 | 0 .. 40 | cents | Detune between the two saws. |
| `envAmt` | 0 | -4 .. 6 | octaves | Extra filter opening at the start of each note. |
| `envDecay` | 0.15 | 0.02 .. 3 | s | Decay of that opening. |
| `glide` | 0 | 0 .. 1 | s | Portamento. |
| `pEnv` | 0 | -24 .. 24 | semitones | Pitch dive: every new note starts this far above (+) or below (-) its pitch and settles into it within `pEnvTime`, fast at first (the classic dive into the note). A tied (~) note is not re-enveloped; the growl's own sub dives with it. 0 = off. |
| `pEnvTime` | 0.08 | 0.005 .. 1 | s | How long the dive takes: the offset falls exponentially in semitones (half of it is gone after a seventh of this time, 92 % after half of it) and is exactly gone when the time is up. A total, not a time constant like the synth's `pEnvTime`. |
| `attack` | 0.003 | 0.0005 .. 1 | s | Attack. |
| `decay` | 1 | 0.02 .. 6 | s | Decay. |
| `sustain` | 1 | 0 .. 1 |  | Sustain. |
| `release` | 0.08 | 0.005 .. 3 | s | Release. |
| `tone` | 9000 | 500 .. 18000 | Hz | Low-pass at the end. |
| `velocity` | 0.4 | 0 .. 1 |  | How much velocity changes the level. |
| `width` | 0 | 0 .. 1 |  | Stereo width: above `widthFreq` the growl gets a decorrelated side signal, L = growl + side and R = growl - side, so the mono sum is the growl itself. 0 = both sides the same as the mono growl, 1 = the side is 4.4 dB under the mid above `widthFreq` (about as wide as a mono source gets without sounding detached). Setting `width` in the options or the preset (any value, 0 too) makes the growl a stereo source; without it the growl is mono and this parameter does nothing (automating it is an error that says so). |
| `widthFreq` | 200 | 60 .. 1000 | Hz | Below this frequency the growl stays mono: the side signal starts here (a Linkwitz-Riley 8th-order high-pass: -6 dB at this frequency, 48 dB per octave below it). |

Presets:

| preset | what it is for | its settings (the rest are the defaults) |
|---|---|---|
| `dubstep-growl` | The classic growl: saw + FM, vowel formants morphing with a quarter-note wobble, heavy distortion. Use on held bass notes of 1-2 beats in half-time drops. |  |
| `wub` | Simple big "wub": saw pair, no formants, an eighth-note wobble on the filter (the cleanest, most predictable bass). | fmMix 0.15, formant 0, lfoRate 2, lfoDepth 3.2, lfoFm 0.5, lfoVowel 0, drive 10, fold 0.1, res 0.5, cutoff 260 |
| `yoi` | Talking "yoi-yoi" growl: vowels sweep strongly, slower wobble. | formant 0.85, lfoVowel 2.4, lfoRate 0.5, lfoDepth 1.2, vowel 0.3, fmMix 0.4, drive 16, res 0.35, cutoff 700 |
| `riddim` | Riddim: square-wave gating wobble at triplet speed, folded and brutal. | lfoRate 3, lfoDepth 3.6, fold 0.5, drive 20, formant 0.3, lfoVowel 0.5, fmMix 0.3, res 0.45, cutoff 220 |
| `neuro` | Neuro-style: fast sample-and-hold movement, resonant and metallic (comb on). | lfoRate 4, lfoDepth 2, lfoFm 3.5, lfoVowel 1.5, comb 0.5, fmMix 0.6, fmRatio 1.5, drive 24, fold 0.35, res 0.55, cutoff 600, clip 10 |
| `screech` | High, bright, screaming FM lead-bass for melodic dubstep fills (play it around C3-C4). | cutoff 2600, lfoDepth 1.5, lfoRate 1, fmMix 0.85, fmIndex 5, lfoFm 4, fmRatio 2, formant 0.6, vowel 1.5, lfoVowel 1, drive 18, fold 0.3, sub 0.15, res 0.5 |
<!-- /gen -->

### Acid bass

<!-- gen:instrument:acid -->
A sawtooth / square into a resonant ladder filter (taken at the 18 dB point) with a decaying envelope, accents and slides, then overdrive.

Example (`S.drop` is a section declared with `s.sections({ ... })`):

```ts
s.acid('acid-303').play(s.notes('A1 . A1 A2! . A1 . A1 C2~ . A1 A1 E2! . G1 A1~'), S.drop); // ~ glides INTO C2 from the A1 right before it, and into the last A1 from G1
```

- `!` accents a note (louder, bigger sweep, builds up on consecutive accents). Automate `cutoff` upward over a build.
- `~` goes on the note you glide **into**, and that note must follow another note directly: `A1 C2~` glides from A1 up to C2 without retriggering (the filter envelope keeps running). After a rest (`A1 . C2~`) there is nothing to glide from: the mark does nothing and the arrangement listing says `slide(not tied)`.

Parameters (all automatable; also usable as options):

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `level` | 0 | -40 .. 12 | dB | Trim in dB on top of the preset's calibrated loudness (0 = as calibrated; the fader is the channel's `gain` in the mix). |
| `cutoff` | 380 | 60 .. 6000 | Hz | Base cutoff: where the filter sits when closed. Sweep it up over a build-up. |
| `res` | 0.78 | 0 .. 1 |  | Resonance: the squelch (0.9+ nearly self-oscillates). |
| `envMod` | 0.65 | 0 .. 1 |  | How far every note opens the filter (0.5 gentle, 1 = wide open). |
| `decay` | 0.28 | 0.05 .. 2 | s | How fast the filter closes after each note (short = plucky, long = open and wailing). |
| `accent` | 0.75 | 0 .. 1 |  | Strength of accented notes (!): louder, a bigger filter sweep, shorter decay; consecutive accents build up. |
| `slide` | 0.06 | 0.01 .. 0.5 | s | Glide time of slid notes (~). |
| `square` | 0 | 0 .. 1 |  | Waveform: 0 = sawtooth, 1 = square (hollow). |
| `drive` | 7 | 0 .. 36 | dB | Overdrive after the filter (the dirty acid sound). |
| `tone` | 7000 | 800 .. 18000 | Hz | Low-pass after the overdrive. |
| `tune` | 0 | -100 .. 100 | cents | Fine tuning. |
| `release` | 0.02 | 0.005 .. 1 | s | Amplitude release at the end of a note. |

Presets:

| preset | what it is for | its settings (the rest are the defaults) |
|---|---|---|
| `acid-303` | The TB-303: sawtooth into a resonant ladder, filter envelope, accents (!) and slides (~). Write 16-step lines with ! and ~ for the squelch. |  |
| `goa-acid` | Goa / psytrance acid: high resonance, fast filter decay, strong accents, driven. For 16th-note lines at 140-148 BPM. | cutoff 420, res 0.86, envMod 0.8, decay 0.19, accent 0.9, drive 11, slide 0.05 |
| `acid-soft` | Gentle acid: less resonance, longer decay, lightly driven (verses, intros, slow builds). | cutoff 520, res 0.5, envMod 0.45, decay 0.45, accent 0.5, drive 3 |
| `acid-square` | Hollow, squarer acid. | square 1, cutoff 460, res 0.7, envMod 0.6, decay 0.3, drive 6 |
| `acid-screamer` | Wide-open screaming acid for peaks: very high resonance and a big envelope. | cutoff 600, res 0.93, envMod 1, decay 0.22, accent 1, drive 16 |
<!-- /gen -->

### Riser

<!-- gen:instrument:riser -->
Swept noise plus a rising (or falling) pitched tone. The length of the note or hit is the length of the sweep.

Example (`S.drop` is a section declared with `s.sections({ ... })`):

```ts
s.riser('riser').hit(S.drop.bar - 4, '', 1, 0, 16); // 16 beats: four bars of sweep
```

- `riser.hit(bar, "", vel, 0, beats)` plays a sweep of `beats` beats; a note pattern works too (`s.notes("A3:16")` = one bar).

| option | meaning |
|---|---|
| `direction` | 'up' (riser), 'down' (downlifter) or 'swell' (whoosh); presets set it |

Parameters (all automatable; also usable as options):

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `level` | 0 | -40 .. 12 | dB | Trim in dB on top of the preset's calibrated loudness (0 = as calibrated; the fader is the channel's `gain` in the mix). |
| `startHz` | 220 | 40 .. 12000 | Hz | Centre of the noise band at the start of the sweep. |
| `endHz` | 9000 | 100 .. 18000 | Hz | Centre of the noise band at the end of the sweep. |
| `q` | 1.6 | 0.4 .. 10 |  | Narrowness of the noise band (higher = more whistle-like). |
| `noise` | 0.9 | 0 .. 1.5 |  | Level of the swept noise. |
| `tone` | 0.35 | 0 .. 1.5 |  | Level of the pitched sweep (a saw stack rising with the noise). |
| `toneStart` | 110 | 30 .. 4000 | Hz | Pitch of the tone at the start. |
| `toneEnd` | 1760 | 60 .. 8000 | Hz | Pitch of the tone at the end. |
| `detune` | 18 | 0 .. 60 | cents | Detune of the tone voices (thickness). |
| `width` | 1 | 0 .. 1 |  | Stereo width of the noise. |
| `curve` | 2 | 0.5 .. 5 |  | Shape of the build: 1 linear, 2 accelerating, higher = most of the rise at the very end. |
| `swell` | 2.2 | 0.5 .. 5 |  | Shape of the loudness build (higher = quieter for longer, then a rush). |
| `tail` | 30 | 2 .. 400 | ms | Fade-out at the end of the sweep (short = cut on the downbeat). |
| `drive` | 3 | 0 .. 24 | dB | Saturation. |

Presets:

| preset | what it is for | its settings (the rest are the defaults) |
|---|---|---|
| `riser` | Classic build-up: swept noise plus a rising tone. The note length is the length of the build (4-16 beats). | direction up |
| `riser-bright` | Higher, whistling riser (narrow band, high start). | direction up, startHz 700, endHz 14000, q 4, toneStart 440, toneEnd 3520, tone 0.5 |
| `riser-dark` | Low, rumbling build with a growing tone: darksynth. | direction up, startHz 90, endHz 4000, q 1.2, toneStart 55, toneEnd 880, tone 0.5, drive 8 |
| `downlifter` | Falling sweep that fades away: for after a drop or into a break. | direction down, startHz 120, endHz 9000, tone 0.3 |
| `whoosh` | Swell up and back down (transitions between sections). | direction swell, startHz 200, endHz 7000, tone 0.1, q 1.2 |
| `noise-wash` | Pure noise swell (no tone): drum-roll style build or a big breath. | direction up, tone 0, q 0.8, startHz 300, endHz 12000 |
<!-- /gen -->

### Impact

<!-- gen:instrument:impact -->
A pitch-dropping sub boom, a low thump, a crack and a rumbling tail.

Example (`S.drop` is a section declared with `s.sections({ ... })`):

```ts
s.impact('impact-deep').hit(S.drop.bar, '', 1);
```

Parameters (all automatable; also usable as options):

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `level` | 0 | -40 .. 12 | dB | Trim in dB on top of the preset's calibrated loudness (0 = as calibrated; the fader is the channel's `gain` in the mix). |
| `subHz` | 36 | 20 .. 100 | Hz | The pitch the sub boom settles on. |
| `drop` | 1.3 | 0 .. 3 | octaves | How far above `subHz` the boom starts. |
| `decay` | 2.2 | 0.2 .. 6 | s | Length of the boom. |
| `thump` | 0.8 | 0 .. 1.5 |  | Level of the low noise thump. |
| `crack` | 0.5 | 0 .. 1.5 |  | Level of the high crack at the start. |
| `rumble` | 0.5 | 0 .. 1 |  | Level of the slow, wide rumble tail. |
| `drive` | 8 | 0 .. 30 | dB | Saturation. |

Presets:

| preset | what it is for | its settings (the rest are the defaults) |
|---|---|---|
| `impact` | Big cinematic impact: pitch-dropping sub boom, low thump, crack and a rumbling tail. Land it on the first beat of a drop. |  |
| `impact-short` | Tighter impact for fast music. | decay 1.1, drop 1, thump 0.9, rumble 0.25 |
| `impact-deep` | Very low and long, mostly sub. | subHz 30, decay 3.2, drop 1.6, crack 0.2, rumble 0.7 |
| `boom` | Dry boom with no tail: for accents. | decay 0.7, rumble 0, crack 0.3, thump 1 |
<!-- /gen -->

### Zap

<!-- gen:instrument:zap -->
Falling lasers, FM zaps, long pitch falls and sirens.

Example (`S.drop` is a section declared with `s.sections({ ... })`):

```ts
s.zap('zap-fm').hit(S.drop.bar - 0.25, '', 1);
```

| option | meaning |
|---|---|
| `wave` | 'saw' (default), 'sine' or 'square' |

Parameters (all automatable; also usable as options):

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `level` | 0 | -40 .. 12 | dB | Trim in dB on top of the preset's calibrated loudness (0 = as calibrated; the fader is the channel's `gain` in the mix). |
| `startHz` | 4000 | 50 .. 12000 | Hz | Pitch at the start. |
| `endHz` | 80 | 20 .. 8000 | Hz | Pitch at the end. |
| `time` | 0.18 | 0.02 .. 3 | s | Time constant of the pitch move. |
| `decay` | 0.35 | 0.04 .. 4 | s | Amplitude decay. |
| `fm` | 0 | 0 .. 12 |  | FM amount (metallic / alien). |
| `sirenRate` | 0 | 0 .. 8 | Hz | Siren: pitch wobble speed (0 = off). |
| `sirenDepth` | 0 | 0 .. 24 | semitones | Siren: pitch wobble depth. |
| `drive` | 4 | 0 .. 30 | dB | Saturation. |

Presets:

| preset | what it is for | its settings (the rest are the defaults) |
|---|---|---|
| `zap` | Laser zap: a fast falling saw. | wave saw |
| `zap-fm` | Alien FM zap. | wave sine, fm 6, startHz 2400, endHz 120, time 0.25, decay 0.5 |
| `siren` | Wailing siren (long notes): a held pitch with a slow wobble. | wave saw, startHz 700, endHz 700, sirenRate 0.7, sirenDepth 7, decay 4, time 0.05, drive 8 |
| `pitch-fall` | A long falling tone (tape-stop feel). | wave sine, startHz 1200, endHz 40, time 0.8, decay 1.4, drive 2 |
<!-- /gen -->

### Electric guitar

<!-- gen:instrument:guitar -->
Plucked-string waveguides (extended Karplus-Strong with pick position, a pickup comb, damping and palm muting), strummed chords, into an amp (noise gate, tight filter, screamer boost, three asymmetric gain stages at 2x oversampling, tone stack, sagging power amp) and a cabinet. Two takes, double-tracked hard left and right, by default.

Example (`S.drop` is a section declared with `s.sections({ ... })`):

```ts
s.guitar('punk-guitar').play(s.notes('[A2,E3,A3]{pm}:2 [A2,E3,A3]{pm}:2 [C3,G3,C4]!:4 [A2,E3,A3]:8'), S.drop);
```

- Notes are MIDI pitches: a power chord is `[A2,E3,A3]` (or `guitarChord("A5")`), an open chord `guitarChord("Em")`. The strings of a chord start `strum` ms apart, low to high (high to low with `{up}`).
- Articulations: `{pm}` palm mute, `{ring}` let ring, `?` dead / ghost note, `!` accent, `~` slide up into the note, `{up}` up-stroke.

| option | meaning |
|---|---|
| `takes` | 1 = one guitar (mono), 2 = a double-tracked pair hard left and right (default, stereo) |
| `cab` | '4x12' (default), '2x12', '1x12' or 'none' |
| `voices` | strings that can sound at once per take (default 8) |
| `pan` | default channel pan for a single take (the presets punk-guitar-L / -R use -1 / 1) |

Parameters (all automatable; also usable as options):

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `level` | 0 | -30 .. 12 | dB | Trim in dB on top of the preset's calibrated loudness (0 = as calibrated; the fader is the channel's `gain` in the mix). |
| `gain` | 0.65 | 0 .. 1 |  | Amp gain: 0 clean, 0.3 crunch, 0.6 punk / hard rock, 0.85 high-gain metal. |
| `tight` | 0.5 | 0 .. 1 |  | How much low end is cut before the distortion (tighter, more focused chugs). |
| `bass` | 0 | -12 .. 12 | dB | Tone stack: bass. |
| `mid` | 1 | -12 .. 12 | dB | Tone stack: mids (negative = scooped metal tone, positive = honky rock). |
| `treble` | -0.5 | -12 .. 12 | dB | Tone stack: treble. |
| `presence` | -1.5 | -12 .. 12 | dB | Tone stack: presence (the fizz and air on top). |
| `boost` | 0.4 | 0 .. 1 |  | Screamer-style mid boost in front of the amp: focus and push. |
| `sag` | 0.4 | 0 .. 1 |  | Power-amp sag: compression and softness on loud notes. |
| `gate` | -62 | -90 .. -30 | dB | Noise-gate threshold (-90 = off): cuts the hiss-like tail of a note that is fading out. |
| `cabBright` | 0 | -1 .. 1 |  | Cabinet brightness (mic nearer the centre of the speaker cone = brighter). |
| `decay` | 2.6 | 0.3 .. 8 | s | How long an open string rings (time to -60 dB). |
| `bright` | 0.55 | 0 .. 1 |  | Brightness of the strings: how well the high harmonics survive. |
| `pickPos` | 0.17 | 0.05 .. 0.5 |  | Where the string is picked (near the bridge = thinner and brighter). |
| `pickHard` | 0.65 | 0 .. 1 |  | Pick hardness (attack brightness). |
| `pickup` | 0.14 | 0 .. 0.35 |  | Pickup position from the bridge (0 = off; neck pickups are further). |
| `strum` | 7 | 0 .. 40 | ms | Time between the strings of a strummed chord. |
| `timing` | 4 | 0 .. 30 | ms | Random timing error of each take (the looseness of a human double-track). |
| `detune` | 3 | 0 .. 20 | cents | Random tuning error of each take. |
| `muteDecay` | 0.16 | 0.04 .. 0.6 | s | Ring time of palm-muted notes. |
| `muteDark` | 0.86 | 0 .. 0.97 |  | How dark a palm-muted note gets after its pick click (the palm kills the high harmonics first): 0 = only shorter, 0.9 = a deep chug. |
| `releaseDamp` | 0.04 | 0.01 .. 0.5 | s | How quickly the strings are silenced at the end of a note (unless {ring}). |
| `attackBend` | 0.12 | 0 .. 1 | semitones | Sharpness of a hard-picked string at the very start (it settles within 40 ms). |
| `vibrato` | 0 | 0 .. 1.5 | semitones | Finger vibrato on held notes: how far the pitch swings up and back (0 = none; 0.3-0.5 for a singing lead). |
| `vibratoRate` | 5.6 | 1 .. 10 | Hz | Speed of the vibrato. |
| `vibratoDelay` | 0.2 | 0 .. 1.5 | s | How long a note sounds before the vibrato starts (then it fades in over 0.25 s): short notes stay straight. |
| `bend` | 0 | -12 .. 12 | semitones | String bend of every sounding string (automate it: `lead.auto('bend', ...)` bends a held note up and back). |
| `pickVar` | 0.1 | 0 .. 0.4 |  | Random variation of the pick position and hardness from note to note (a human hand never picks twice the same). |
| `velocity` | 0.7 | 0 .. 1 |  | How much velocity changes the picking strength and brightness. |
| `width` | 1 | 0 .. 1 |  | Stereo width of a double-tracked pair (1 = hard left and right, 0 = both in the centre). |

Presets:

| preset | what it is for | its settings (the rest are the defaults) |
|---|---|---|
| `punk-guitar` | Double-tracked punk rhythm guitar (hard left and right): a Marshall-style crunch with plenty of mids, tight palm mutes. Use power chords like [A2,E3,A3] and {pm} for the chugging verses. | takes 2, gain 0.62, tight 0.5, bass 1.5, mid 0.5, treble 2, presence 2, boost 0.45, strum 5, timing 5 |
| `punk-guitar-L` | Single punk guitar panned hard LEFT (use with punk-guitar-R playing the same part for a manual double-track, or a different part for harmony). | takes 1, pan -1, gain 0.62, tight 0.5, bass 1.5, mid 0.5, treble 2, presence 2, boost 0.45, strum 5, timing 6, detune 4 |
| `punk-guitar-R` | Single punk guitar panned hard RIGHT (slightly different tone from -L for a realistic double-track). | takes 1, pan 1, gain 0.66, tight 0.45, bass 1, mid 1, treble 2.5, presence 2.5, boost 0.4, strum 5, timing 6, detune 4, cabBright 0.2 |
| `power-chord-wall` | Bigger and thicker for choruses: more gain, more low end, longer strum. | takes 2, gain 0.72, tight 0.4, bass 3, mid 0, treble 2, presence 2, boost 0.5, sag 0.5, strum 7 |
| `crunch-guitar` | Open, ringing crunch (lighter gain): strummed open chords like E, A, D, Em, Am. | takes 2, gain 0.42, tight 0.3, bass 1, mid 1, treble 3.5, presence 3, cabBright 0.8, boost 0.2, sag 0.5, strum 9, decay 3.2, bright 0.65 |
| `clean-guitar` | Clean, chiming electric guitar (intros, quiet parts). | takes 1, gain 0.05, tight 0.2, bass 0, mid 0, treble 3, presence 3, boost 0, sag 0.1, gate -80, strum 10, decay 3.5, bright 0.7, cab 2x12 |
| `lead-guitar` | Singing lead: higher gain with a mid push, single mono take, finger vibrato on held notes (play single notes; slides ~ and an automated bend add expression). | takes 1, gain 0.8, tight 0.35, bass -1, mid 2, treble 1, presence 1, boost 0.7, sag 0.4, strum 0, decay 4, bright 0.6, pickPos 0.22, pickup 0.2, vibrato 0.4, vibratoRate 5.6, vibratoDelay 0.2 |
| `metal-guitar` | High-gain scooped tone with very tight palm mutes (for heavier moments). | takes 2, gain 0.88, tight 0.75, bass 2, mid -3, treble 3, presence 3, boost 0.65, sag 0.3, strum 4 |
<!-- /gen -->

### Bass guitar

<!-- gen:instrument:bassGuitar -->
A plucked-string model (picked or fingered) through a bass amp with compression, overdrive and an 8x10 cabinet. Effectively monophonic.

Example (`S.drop` is a section declared with `s.sections({ ... })`):

```ts
s.bassGuitar('punk-bass').play(s.notes('A1 A1 A1 A1 A1 A1 A1 A1 C2 C2 D2 D2 E2 E2 E2 E2'), S.drop);
```

- `{pm}` palm mute, `?` ghost note, `~` slide, `{ring}` let ring.

| option | meaning |
|---|---|
| `cab` | 'bass-8x10' (default), 'bass-1x15' or 'none' |

Parameters (all automatable; also usable as options):

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `level` | 0 | -30 .. 12 | dB | Trim in dB on top of the preset's calibrated loudness (0 = as calibrated; the fader is the channel's `gain` in the mix). |
| `decay` | 2.4 | 0.3 .. 6 | s | How long an open string rings. |
| `bright` | 0.5 | 0 .. 1 |  | Brightness of the strings (round vs clanky). |
| `pickPos` | 0.2 | 0.08 .. 0.5 |  | Where the string is plucked (near the bridge = more attack). |
| `pickHard` | 0.55 | 0 .. 1 |  | Pick / finger hardness (attack brightness). |
| `pickup` | 0.2 | 0 .. 0.4 |  | Pickup position (0 = off). |
| `drive` | 0.35 | 0 .. 1 |  | Overdrive in the bass amp. |
| `comp` | 0.45 | 0 .. 1 |  | Compression in the bass amp. |
| `bass` | 2 | -12 .. 12 | dB | Tone: bass. |
| `mid` | 0 | -12 .. 12 | dB | Tone: mids. |
| `treble` | 2 | -12 .. 12 | dB | Tone: treble. |
| `muteDecay` | 0.2 | 0.05 .. 0.8 | s | Ring time of palm-muted notes. |
| `releaseDamp` | 0.06 | 0.01 .. 0.6 | s | How quickly the string is silenced at the end of a note (unless {ring}). |
| `attackBend` | 0.08 | 0 .. 0.6 | semitones | Pitch sharpness of a hard pluck at the very start. |
| `velocity` | 0.6 | 0 .. 1 |  | How much velocity changes the pluck. |

Presets:

| preset | what it is for | its settings (the rest are the defaults) |
|---|---|---|
| `punk-bass` | Picked, bright, driven punk bass: roots in eighth notes (with {pm} for the muted verses). | bright 0.65, pickHard 0.75, pickPos 0.17, drive 0.4, comp 0.5, bass 2, treble 2.5 |
| `rock-bass` | Round, growly rock bass with a little drive. | bright 0.5, pickHard 0.5, drive 0.28, comp 0.4, mid 1.5 |
| `finger-bass` | Warm fingerstyle bass, clean and round. | bright 0.3, pickHard 0.2, pickPos 0.3, drive 0.05, comp 0.35, bass 3, treble 0, decay 3 |
| `dirty-bass` | Fuzzy, overdriven bass for garage and noisy parts. | bright 0.6, pickHard 0.7, drive 0.75, comp 0.5, mid 2, treble 1 |
<!-- /gen -->

### Voice

<!-- gen:instrument:voice -->
Wordless singers: a formant singing synthesiser (vowels, not words). Per singer a band-limited glottal pulse train with vibrato, drift, jitter, shimmer and a scoop, summed per note, a spectral tilt (`tension`), aspiration, an onset (soft, a breath, or a hard burst), and five parallel formant resonators from the standard singing-voice tables for four voice types and five vowels, plus a hum. Choirs of up to eight singers a note, a soloist with glide, vocal chops, gang shouts, a robot, overtone singing.

Example (`S.drop` is a section declared with `s.sections({ ... })`):

```ts
s.voice('choir-aah', { reverb: 0.35 }).play(s.chords('Am | F', { octave: 3, lead: true }), S.drop);
s.voice('vocal-chop', { delay: 0.25 }).play(s.notes('C5{ah} . E5{oh} G5{ee} . . C5{ah} . A4{eh} . . . . . . .'), S.drop); // a syllable per note
```

- Vowels, not words. `vowel` runs 0..4 over oo, oh, ah, eh, ee (back to front: a sweep is one movement of the mouth) and interpolates between them; automate it for a vowel that moves, or give a note its own with `{oo}` `{oh}` `{ah}` `{eh}` `{ee}`, and `{mm}` for a hum (the mouth closed). `C5{ah} . E5{oh} G5{ee}` is how a syllable per note is written. A note has one vowel; `{ah}` on a note that had another replaces it.
- `vowelEnv` (vowel steps) and `vowelTime` (s) move the vowel at the start of every note: `vowelEnv: 2` starts two steps towards ee and glides back to the note's vowel, the "wah" of a chop (the `vocal-chop` preset: ee to ah in 40 ms). `vowelLfo` (steps) and `vowelRate` (cycles per beat) make a pad talk.
- `!` sings louder and more pressed, `?` breathier and quiet. In `mode: 'legato'` (the `vox-lead`, `vox-breathy` and `whoa` presets) `~` on a note that follows another directly glides into it without a new onset or scoop, and the vowel glides too; in the poly default every note is its own.
- `human` (0..1) scales everything random: 0 is a machine (the `robot` preset). Overtone singing: `whistle` 1 puts one very narrow resonance on harmonic `overtone` (4..16) of a drone (the `throat` preset); automate `overtone` in steps (`[[bar, 8, 'step'], ...]`) to play the whistle tune.

| option | meaning |
|---|---|
| `singers` | singers per note, 1-8 (default 1): an ensemble, spread by `ensemble` (detune), `spread` (stereo) and `scatter` (late starts) |
| `voiceType` | 'soprano' (sings C4-C6), 'alto' (F3-F5, the default), 'tenor' (C3-A4) or 'bass' (E2-E4): the formant table, the size of the singers |
| `mode` | 'poly' (choirs, the default), 'mono' or 'legato' (a soloist: one note at a time, `glide`, a slide `~` ties without a new onset) |
| `onset` | 'soft' (default: the voicing fades in over 25 ms), 'h' (40-80 ms of breath before the voice) or 'hard' (a short burst through the formants, a "t" or "d": a short note reads as a syllable) |
| `voices` | polyphony in poly mode (default 8) |

Parameters (all automatable; also usable as options):

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `level` | 0 | -40 .. 24 | dB | Trim in dB on top of the preset's calibrated loudness (0 = as calibrated; the fader is the channel's `gain` in the mix). |
| `vowel` | 2 | 0 .. 4 |  | The vowel: 0 oo, 1 oh, 2 ah, 3 eh, 4 ee (back to front, so that a sweep is one movement of the mouth); values in between interpolate between neighbours. Automatable without clicks. A vowel articulation on a note (`{ee}`) overrides it for that note. |
| `formantShift` | 0 | -12 .. 12 | semitones | Moves all formants together: the size of the head (+ smaller and brighter, the pitched-up vocal of a chop; - bigger and darker). |
| `tension` | 0.5 | 0 .. 1 |  | The voice from lax and breathy (0: a wide glottal pulse, a steep spectral tilt, more aspiration) to pressed and bright (1: a narrow pulse, a flat tilt). |
| `breath` | 0.15 | 0 .. 1 |  | Aspiration: noise, strongest while the glottis is open, high-passed, through the formants. |
| `human` | 0.6 | 0 .. 1 |  | Scales everything random: the singers' different vibrato rates and phases, the slow pitch drift, the cycle-to-cycle jitter and shimmer, the late starts (`scatter`), the spread of the scoops. 0 is a machine. |
| `ensemble` | 12 | 0 .. 60 | cents | Detune of the singers of a note: the outermost are this many cents sharp and flat. |
| `spread` | 0.7 | 0 .. 1 |  | Stereo spread of the singers of a note (0 all in the centre, 1 the outermost hard left and right). |
| `scatter` | 15 | 0 .. 80 | ms | In an ensemble every singer but the first starts up to this much late (scaled by `human`). |
| `vibDepth` | 20 | 0 .. 100 | cents | Vibrato depth (fades in after `vibDelay`). |
| `vibRate` | 5.5 | 0.5 .. 12 | Hz | Vibrato speed (each singer a little different, by `human`). |
| `vibDelay` | 0.3 | 0 .. 3 | s | Time before the vibrato starts; it then fades in over 0.3 s. |
| `scoop` | 0.4 | 0 .. 5 | semitones | Every new note scoops up into its pitch from this far below, in 60 to 120 ms (a tied note glides instead). |
| `vowelEnv` | 0 | -4 .. 4 |  | Vowel movement at the start of every note: how many vowel steps away from its vowel the note starts (+ towards ee, - towards oo); it glides to its vowel in `vowelTime`. The "wah" of a chop. |
| `vowelTime` | 0.08 | 0.005 .. 2 | s | How long the vowel movement of `vowelEnv` takes (and the glide between the vowels of tied notes). |
| `vowelLfo` | 0 | 0 .. 2 |  | Depth of a vowel LFO in vowel steps: a pad that talks. |
| `vowelRate` | 0.25 | 0.0625 .. 8 | cycles/beat | Speed of the vowel LFO, locked to the tempo (0.25 = one cycle per 4/4 bar). |
| `onsetLevel` | 1 | 0 .. 2 |  | Level of the onset (the breath of an `h` onset, the burst of a `hard` one). |
| `attack` | 0.05 | 0.001 .. 8 | s | Amplitude attack. |
| `decay` | 0.3 | 0.01 .. 8 | s | Amplitude decay to the sustain level. |
| `sustain` | 0.9 | 0 .. 1 |  | Amplitude sustain level (0 = a short note that dies away on its own: a chop). |
| `release` | 0.3 | 0.01 .. 10 | s | Amplitude release after the note ends. |
| `glide` | 0 | 0 .. 2 | s | Portamento time in mono / legato modes (a slid note always glides, at least 60 ms). |
| `drive` | 0 | 0 .. 30 | dB | Saturation after the formants (shouts). |
| `bend` | 0 | -24 .. 24 | semitones | Pitch bend of the whole instrument. |
| `overtone` | 8 | 4 .. 16 |  | Overtone singing: the harmonic number the whistle resonance sits on (automate it with steps to play the whistle tune; between whole numbers it sits between two harmonics and fades). |
| `whistle` | 0 | 0 .. 1 |  | Overtone singing: the level of one very narrow, strong resonance at harmonic `overtone` (0 = off; the `throat` preset sets 1). |
| `velAmp` | 0.5 | 0 .. 1 |  | How much velocity changes the loudness. |

Presets:

| preset | what it is for | its settings (the rest are the defaults) |
|---|---|---|
| `choir-aah` | Mixed choir pad on "ah": four singers a note, slow attack, wide. Chords from C3 to C5; give it reverb. | singers 4, voiceType alto, vowel 2, attack 0.6, decay 1, sustain 0.9, release 1.2, ensemble 14, spread 0.9, scatter 20, vibDepth 18, vibRate 5.2, vibDelay 0.5, tension 0.45, breath 0.2, human 0.7, scoop 0.2 |
| `choir-ooh` | The soft, dark choir: "oo" leaning towards "oh", more breath, a slower attack. Chords from C3 to C5, under everything. | singers 4, voiceType alto, vowel 0.4, attack 0.9, decay 1, sustain 0.9, release 1.5, ensemble 12, spread 0.9, scatter 25, vibDepth 14, vibRate 5, vibDelay 0.6, tension 0.3, breath 0.35, human 0.7, scoop 0.15 |
| `choir-high` | Sopranos on "ah", pure, little vibrato: the angelic layer above a pad. Chords and lines from C4 to C6. | singers 4, voiceType soprano, vowel 2, attack 0.5, decay 1, sustain 0.9, release 1.2, ensemble 8, spread 0.8, scatter 15, vibDepth 7, vibRate 5.5, vibDelay 0.7, tension 0.5, breath 0.15, human 0.5, scoop 0.1 |
| `monks` | Six basses on "oh" towards "oo", almost no vibrato, a long attack: drones and slow lines from E2 to E3. | singers 6, voiceType bass, vowel 0.7, attack 1.2, decay 1, sustain 0.95, release 1.5, ensemble 8, spread 0.7, scatter 30, vibDepth 3, vibRate 4.5, vibDelay 1, tension 0.4, breath 0.12, human 0.6, scoop 0.1 |
| `vox-lead` | A soloist: one singer, legato with a glide, a vibrato that arrives late, a scoop into every new note, "ah", a breath before the voice. The wordless singer of a hook, A3 to E5. | singers 1, mode legato, onset h, voiceType alto, vowel 2, glide 0.07, attack 0.03, decay 0.4, sustain 0.9, release 0.25, vibDepth 30, vibRate 5.6, vibDelay 0.35, scoop 0.7, tension 0.55, breath 0.12, human 0.6 |
| `vox-breathy` | The same singer close and quiet: "oo", much breath, a lax voice. Intimate lines, A3 to E5. | singers 1, mode legato, onset h, voiceType alto, vowel 0, glide 0.08, attack 0.05, decay 0.4, sustain 0.9, release 0.3, vibDepth 16, vibRate 5.2, vibDelay 0.4, scoop 0.5, tension 0.15, breath 0.65, human 0.6 |
| `vocal-chop` | The vocal chop of melodic dubstep and future bass: short, two singers, the vowel snapping from "ee" to "ah" in 40 ms, a hard onset, formants up 3 semitones. Sixteenths and eighths from C4 to C6, a vowel per note (`C5{ah} E5{oh}`). | singers 2, voiceType soprano, vowel 2, vowelEnv 2, vowelTime 0.04, onset hard, formantShift 3, attack 0.003, decay 0.22, sustain 0, release 0.06, ensemble 6, spread 0.4, scatter 4, vibDepth 0, scoop 0, tension 0.6, breath 0.12, human 0.3 |
| `chop-pad` | Chopped chords: three singers on "eh", a quick attack and a short release, formants up 5 semitones: airy and bright. Rhythmic chords (eighths, off-beats) from C4 to C5. | singers 3, voiceType alto, vowel 3, formantShift 5, attack 0.01, decay 0.3, sustain 0.8, release 0.12, ensemble 10, spread 0.8, scatter 6, vibDepth 0, scoop 0, tension 0.55, breath 0.25, human 0.4 |
| `gang-shout` | Punk gang vocals, "hey!": six tenors, wide detune and late starts, pressed, driven, "eh", short. Single shouted notes from A3 to E4. | singers 6, voiceType tenor, vowel 3, onset hard, attack 0.005, decay 0.18, sustain 0.6, release 0.1, ensemble 25, spread 1, scatter 35, vibDepth 0, scoop 1, tension 0.9, breath 0.2, drive 12, human 1 |
| `whoa` | The gang holding a note, "whoa-oh": five tenors on "oh", a quick attack, slides between notes. Lines from A3 to E4. | singers 5, mode legato, voiceType tenor, vowel 1, attack 0.04, decay 0.3, sustain 0.9, release 0.3, glide 0.08, ensemble 18, spread 1, scatter 25, vibDepth 12, vibRate 5.5, vibDelay 0.3, scoop 0.8, tension 0.75, breath 0.15, drive 6, human 0.9 |
| `robot` | A machine singing: no randomness, no vibrato, pressed and buzzy. Give it a vowel per note and it talks (`C4{oo} E4{ah} G4{ee}`). C3 to C5. | singers 1, voiceType tenor, vowel 2, onset hard, human 0, vibDepth 0, scoop 0, tension 1, breath 0, attack 0.005, decay 0.2, sustain 0.9, release 0.08 |
| `throat` | Overtone singing: a bass drone (C2 to A2) with one very narrow, strong resonance at harmonic `overtone`; automate `overtone` in steps to play the whistle tune. | singers 1, voiceType bass, vowel 1, whistle 1, overtone 8, attack 0.3, decay 1, sustain 0.95, release 0.8, vibDepth 0, scoop 0, tension 0.8, breath 0.05, human 0.3 |
<!-- /gen -->

### Brass

<!-- gen:instrument:brass -->
Trumpets, trombones, french horns and a tuba, alone and in sections: FM brass in the classic way, a carrier and a modulator at the same frequency (the modulator with a little feedback of its own), the index following the loudness of every note so that a note is brighter exactly when it is louder, with an overshoot at the attack (the "blat"). Per player a lip scoop, a late vibrato, drift, detune, a late start and a place in the stereo field; up to six players a note and octave layers (`octaves: [0, -12]`); then the bell, the register's low-pass and a mute (cup, harmon, or a plunger that says "wah").

Example (`S.drop` is a section declared with `s.sections({ ... })`):

```ts
s.brass('horn-section', { reverb: 0.15 }).play(s.notes('. . A4! . . . A4 . C5{fall} - . . . . . .'), S.drop); // a riff that ends in a fall
s.brass('muted-trumpet', { reverb: 0.3, delay: 0.15 }).play(s.notes('A4 - - - C5~ - - - E5 - - - D5 - - -'), S.drop);
```

- `!` an accent, sforzando: louder, much brighter, a harder attack. `?` a ghost, soft and dull. `{stac}` (or `'`) short: at most 0.1 s. `{fall}` makes a note fall away in pitch at its end as it fades (`fallDepth` semitones, default 7, over `fallTime` s, default 0.25: the horn section's fall), `{doit}` the same upwards; the fall sounds after the note's written end, in the rest that follows it.
- In `mode: 'legato'` (the `trumpet`, `muted-trumpet`, `trombone`, `french-horn` and `plunger-trumpet` presets) `~` on a note that follows another directly slurs into it: no new attack, no blat, no scoop, a glide of `glide` s (at least 60 ms; the trombone's is 0.18 s). In the poly default every note is tongued.
- `bright` scales the FM index (0 a sine, 2 blaring); velocity raises both the level and the index, so `@0.4` is soft and dark, `@1` loud and brassy. `human` (0..1) scales everything random; 0 is a machine.
- The plunger: `mute: 'plunger'` with `wah` 0 (closed, dark) to 1 (open). Automate `wah` (set `wahLfo: 0` first), or leave the `plunger-trumpet` preset's LFO (a wah every two beats, `wahRate` in cycles per beat).

| option | meaning |
|---|---|
| `horn` | 'trumpet' (default), 'trombone', 'french' (the french horn) or 'tuba': the bell's resonance, the register's low-pass, the attack when the options give none, the breath |
| `players` | players per note, 1-6 (default 1): a section, spread by `ensemble` (detune), `spread` (stereo) and `scatter` (late starts) |
| `octaves` | semitone offsets every note is layered at, up to four (default `[0]`): `[0, -12]` is trumpets with trombones an octave under them. The layers share the note's loudness (with two, each sounds 3 to 4.5 dB under itself alone), a layer below is a little darker, and the harmony check sees every layer |
| `mute` | 'open' (default), 'cup' (soft, dull), 'harmon' (thin, nasal, close: the noir trumpet) or 'plunger' (with `wah`) |
| `mode` | 'poly' (sections and chords, the default), 'mono' or 'legato' (a soloist: one note at a time, `glide`, `~` slurs without a new attack) |
| `voices` | polyphony in poly mode (default 8) |

Parameters (all automatable; also usable as options):

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `level` | 0 | -40 .. 24 | dB | Trim in dB on top of the preset's calibrated loudness (0 = as calibrated; the fader is the channel's `gain` in the mix). |
| `bright` | 1 | 0 .. 2 |  | Brightness: scales the FM index (0 a pure sine, 1 the horn as built, 2 blaring). The index also follows the loudness of every note, so a note is always brighter at its loudest. |
| `blat` | 1 | 0 .. 3 |  | The "blat": the overshoot of the index at the attack of every new note (not of a slurred one): 0 none, 1 the horn as built, 3 a rasping attack. |
| `breath` | 0.2 | 0 .. 1 |  | Breath noise, strongest at the attack, through the bell (each horn has its own amount: the trumpet the most, the french horn the least). |
| `human` | 0.5 | 0 .. 1 |  | Scales everything random: the players' different vibrato rates and phases, the slow drift, their detune around the ensemble pattern, their brightness, the late starts (`scatter`), the spread of the scoops. 0 is a machine. |
| `ensemble` | 8 | 0 .. 40 | cents | Detune of the players of a note: the outermost are this many cents sharp and flat. |
| `spread` | 0.6 | 0 .. 1 |  | Stereo spread of the players of a note (0 all in the centre, 1 the outermost hard left and right). |
| `scatter` | 12 | 0 .. 60 | ms | In a section every player but the first starts up to this much late (scaled by `human`). |
| `vibDepth` | 12 | 0 .. 100 | cents | Vibrato depth (it arrives late: it fades in over 0.3 s after `vibDelay`). |
| `vibRate` | 5.5 | 0.5 .. 12 | Hz | Vibrato speed (each player a little different, by `human`). |
| `vibDelay` | 0.4 | 0 .. 3 | s | Time before the vibrato starts. |
| `scoop` | 0.4 | 0 .. 5 | semitones | Every new note scoops up into its pitch from this far below, in 40 to 80 ms: the lips finding the note (a slurred note glides instead). |
| `attack` | 0.03 | 0.002 .. 4 | s | Amplitude attack (a swelling curve, not a straight line). Without it in the options, the horn's own: trumpet 0.03, trombone 0.05, french 0.08, tuba 0.04. |
| `decay` | 0.25 | 0.01 .. 8 | s | Amplitude decay to the sustain level. |
| `sustain` | 0.8 | 0 .. 1 |  | Amplitude sustain level (the index follows it: a note that decays also darkens). |
| `release` | 0.12 | 0.01 .. 8 | s | Amplitude release after the note ends. |
| `glide` | 0 | 0 .. 2 | s | Portamento time in mono / legato modes (a slurred note `~` always glides, at least 60 ms; a trombone's slide is long). |
| `fallDepth` | 7 | 0 .. 24 | semitones | How far a `{fall}` falls (and a `{doit}` rises) at the end of its note. |
| `fallTime` | 0.25 | 0.03 .. 2 | s | How long a `{fall}` or `{doit}` takes: the note glides away and fades out over this time after its end. |
| `bend` | 0 | -24 .. 24 | semitones | Pitch bend of the whole instrument. |
| `wah` | 0.5 | 0 .. 1 |  | The plunger (with `mute: 'plunger'` only): 0 closed (dark, quiet), 1 open. Automate it for a trumpet that says "wah"; with `wahLfo` above 0 an LFO moves it too. |
| `wahLfo` | 0 | 0 .. 1 |  | Depth of the plunger's LFO: it moves `wah` up and down by this much (0 = off: set it to 0 when you automate `wah` by hand). |
| `wahRate` | 0.5 | 0.0625 .. 8 | cycles/beat | Speed of the plunger's LFO, locked to the tempo (0.5 = one wah every two beats). |

Presets:

| preset | what it is for | its settings (the rest are the defaults) |
|---|---|---|
| `trumpet` | A solo trumpet, bright and direct: tunes and fanfares, G3 to C6. Legato: `~` slurs a note into the next without a new attack. | horn trumpet, players 1, mode legato, bright 1, blat 1, attack 0.025, decay 0.25, sustain 0.8, release 0.1, vibDepth 14, vibRate 5.5, vibDelay 0.35, scoop 0.4, breath 0.15, human 0.5 |
| `trumpet-section` | Three trumpets in unison: stabs, riffs, falls (`{fall}`). Chords too. G3 to C6. | horn trumpet, players 3, bright 1.1, blat 1.2, attack 0.02, decay 0.2, sustain 0.75, release 0.1, ensemble 9, spread 0.6, scatter 12, vibDepth 8, vibRate 5.5, vibDelay 0.5, scoop 0.5, breath 0.15, human 0.6 |
| `muted-trumpet` | A harmon mute: soft, breathy, close, a slow late vibrato, mono legato: the noir soloist. A3 to A5. | horn trumpet, mute harmon, players 1, mode legato, glide 0.05, bright 0.8, blat 0.5, attack 0.04, decay 0.3, sustain 0.85, release 0.15, vibDepth 18, vibRate 4.8, vibDelay 0.6, scoop 0.6, breath 0.5, human 0.5 |
| `trombone` | A solo trombone: darker, a slower attack, long slides (`~`). E2 to C5. | horn trombone, players 1, mode legato, glide 0.18, bright 0.9, blat 0.9, attack 0.05, decay 0.3, sustain 0.85, release 0.15, vibDepth 10, vibRate 5, vibDelay 0.5, scoop 0.5, breath 0.2, human 0.5 |
| `trombone-section` | Three trombones: low stabs and held chords. E2 to G4. | horn trombone, players 3, bright 0.95, blat 1, attack 0.04, decay 0.3, sustain 0.8, release 0.15, ensemble 8, spread 0.6, scatter 15, vibDepth 6, vibRate 5, vibDelay 0.6, scoop 0.5, breath 0.2, human 0.6 |
| `horn-section` | The ska and soul section: three trumpets with trombones an octave under them (`octaves: [0, -12]`): riffs, stabs with falls. Write it G3 to G5. | horn trumpet, players 3, octaves (2), bright 1.1, blat 1.2, attack 0.02, decay 0.2, sustain 0.75, release 0.1, ensemble 9, spread 0.7, scatter 12, vibDepth 6, vibRate 5.5, vibDelay 0.5, scoop 0.5, breath 0.15, human 0.6 |
| `french-horn` | One french horn: mellow, a slow attack, far away: a calm theme. C3 to F5. | horn french, players 1, mode legato, glide 0.06, bright 1, blat 0.5, attack 0.09, decay 0.4, sustain 0.9, release 0.35, vibDepth 5, vibRate 5, vibDelay 0.8, scoop 0.3, breath 0.2, human 0.5 |
| `horns-epic` | Four french horns in unison, wide: the theme over a storm. Lines and open fifths, C3 to F5. | horn french, players 4, bright 1.1, blat 0.8, attack 0.12, decay 0.5, sustain 0.9, release 0.6, ensemble 10, spread 1, scatter 20, vibDepth 5, vibRate 5, vibDelay 0.8, scoop 0.3, breath 0.2, human 0.6 |
| `tuba` | A tuba: low, round and short: the oom of an oom-pah (short notes on the beat), and slow bass lines. F1 to F3, one note at a time. | horn tuba, players 1, mode mono, bright 1, blat 0.8, attack 0.03, decay 0.25, sustain 0.6, release 0.1, vibDepth 0, scoop 0.3, breath 0.2, human 0.5 |
| `plunger-trumpet` | A trumpet with a plunger: automate `wah` (0 closed, 1 open; set `wahLfo: 0` first), or leave its slow default LFO (a wah every two beats), for a talking, comic line. G3 to C6. | horn trumpet, mute plunger, players 1, mode legato, wah 0.5, wahLfo 0.5, wahRate 0.5, bright 1, blat 1, attack 0.03, decay 0.25, sustain 0.8, release 0.1, vibDepth 10, vibRate 5.5, vibDelay 0.4, scoop 0.6, breath 0.15, human 0.5 |
<!-- /gen -->

### Flute

<!-- gen:instrument:flute -->
Flutes of several countries: a shakuhachi, a bansuri, a pan flute, a ney, a tin whistle, a concert flute, an ocarina. A tone of eight harmonics (from pure to reedy with `tone`, the even ones weakened by `hollow`) that brightens with the breath pressure, breath noise that follows the pitch, and the chiff of a tongued note: a burst of breath, an overshoot of pitch and brightness, on an accent a moment of the octave. A slur (`~`) glides without any of it.

Example (`S.drop` is a section declared with `s.sections({ ... })`):

```ts
s.flute('bansuri', { reverb: 0.3, delay: 0.15 }).play(s.notes('A4 - - - C5~ - - - E5 - D5~ - C5 - . .'), S.drop); // the slurs glide, the rest are tongued
s.flute('tin-whistle', { reverb: 0.15 }).play(s.notes('D6 - F#6 - A6 - D7 - E6 D6~ - - B5 - A5 -', { res: 8 }), S.drop); // eighths at res 8; E6 is a cut, a 32nd slurred into D6
```

- Tonguing and slurs are the flute's whole expression. Every note is tongued (its chiff, its `scoop`, and when it follows a sounding note a short dip of the air) unless it carries `~` and follows the note before directly: then it is slurred, gliding to its pitch in `glide` s with no chiff and no new attack (the vibrato goes on). Ornaments (cuts, taps, the bansuri's slides) are short grace notes slurred into the main note.
- `!` a hard, breathy attack: twice the chiff, a burst of breath, a moment of the overblown octave, a quicker attack. `?` half breath: quieter and purer, with as much breath as a full note. `{stac}` (or `'`) short: at most 0.1 s, with a release of at most 0.04 s.
- Velocity is breath pressure: it raises the level and the brightness together (`@0.4` soft and nearly pure, `@1` bright, near overblowing). `human` (0..1) scales everything random (the vibrato's irregularity, a slow drift, the scoops); 0 is a machine.
- Mono: the channel strip pans it (`pan` in the mix options).

| option | meaning |
|---|---|
| `voices` | 1 (the default): one line, a new note stops the one before and `~` slurs; 2-4: that many pipes, for chords and duets (every note tongued, `~` ignored) |

Parameters (all automatable; also usable as options):

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `level` | 0 | -40 .. 24 | dB | Trim in dB on top of the preset's calibrated loudness (0 = as calibrated; the fader is the channel's `gain` in the mix). |
| `tone` | 0.6 | 0 .. 1 |  | The tone from pure (0: nearly a sine, the ocarina) to reedy (1: the ney): how fast the harmonics fall, 28 dB a harmonic at 0, 4 at 1, at velocity 0.8. Breath pressure (velocity, the envelope, the vibrato) moves it. |
| `hollow` | 0 | 0 .. 1 |  | Weakens the even harmonics: a stopped pipe (the pan flute). At 1 every even harmonic is 20 dB under the odd one above it. |
| `breath` | 0.2 | 0 .. 1 |  | Breath noise: band-passed round the fundamental and its next two harmonics (it follows the pitch), and a little open air above 4 kHz. Strongest at the start of a tongued note. 1 is about 4 dB under the tone. |
| `chiff` | 0.4 | 0 .. 1 |  | The chiff of a tongued note: a burst of breath noise in its first 20 to 60 ms, a brief overshoot of pitch (up to 25 cents) and brightness, and on an accent a moment of the octave (overblowing). The burst grows with `breath`; from silence the tone speaks up to 20 ms after it. A slurred note has none. |
| `attack` | 0.04 | 0.002 .. 2 | s | The breath's attack: level and brightness rise together (a smooth curve, from a pure tone to the full one). |
| `release` | 0.12 | 0.01 .. 4 | s | The breath's release after the note ends (the tone darkens as it fades). |
| `vibDepth` | 15 | 0 .. 100 | cents | Breath vibrato depth, with a matching small tremolo (20 cents moves the level 6 %, and the brightness with it). It fades in over 0.4 s after `vibDelay`. |
| `vibRate` | 5 | 0.5 .. 10 | Hz | Vibrato speed (a little irregular, by `human`). |
| `vibDelay` | 0.3 | 0 .. 3 | s | Time from a tongued note's start before the vibrato fades in (a slur does not restart it). |
| `scoop` | 0 | 0 .. 5 | semitones | Every tongued note begins this far below its pitch and rises into it over 80 to 200 ms (the shakuhachi's scoop; a slurred note glides instead). |
| `glide` | 0.06 | 0.005 .. 1.5 | s | How long a slur (`~`) takes to glide to its pitch (to within about 5 % of the interval): long for the bansuri's and the ney's slides, short for a finger change. |
| `bend` | 0 | -24 .. 24 | semitones | Pitch bend of the whole instrument (automatable). |
| `human` | 0.5 | 0 .. 1 |  | Scales everything random: the vibrato's irregular rate and depth, a slow drift of pitch (up to 4 cents), the spread of the scoops. 0 is a machine. |

Presets:

| preset | what it is for | its settings (the rest are the defaults) |
|---|---|---|
| `shakuhachi` | Much breath, a strong chiff, a scoop from a semitone below, a deep slow vibrato that arrives late: the lonely cry. Slow phrases with rests, D4 to D6; `!` for its burst. | tone 0.65, hollow 0.15, breath 0.7, chiff 0.75, attack 0.05, release 0.2, vibDepth 35, vibRate 4.2, vibDelay 0.6, scoop 1, glide 0.12, human 0.6 |
| `bansuri` | Warm and round, a little breath, long slides (`~`), a gentle vibrato: the lead of a raga. A3 to A5. | tone 0.6, hollow 0.1, breath 0.3, chiff 0.35, attack 0.06, release 0.2, vibDepth 18, vibRate 5, vibDelay 0.4, scoop 0, glide 0.25, human 0.5 |
| `pan-flute` | Hollow (a stopped pipe: weak even harmonics), very breathy, a soft chiff, no slides: short, airy notes. G4 to G6. | tone 0.7, hollow 0.85, breath 0.65, chiff 0.6, attack 0.04, release 0.15, vibDepth 8, vibRate 5.5, vibDelay 0.3, scoop 0, glide 0.04, human 0.5 |
| `ney` | Reedy and very breathy, between a note and the air round it, long slides (`~`): the Middle East (`phrygian dominant`, `harmonic minor`). A3 to A5. | tone 0.9, hollow 0, breath 0.85, chiff 0.5, attack 0.08, release 0.25, vibDepth 22, vibRate 5, vibDelay 0.5, scoop 0.3, glide 0.3, human 0.6 |
| `tin-whistle` | Pure and bright, quick, almost no breath, a crisp chiff: jigs and reels, ornaments as very short slurred grace notes. D5 to D7; carries over a dense mix. | tone 0.6, hollow 0, breath 0.08, chiff 0.7, attack 0.012, release 0.06, vibDepth 10, vibRate 6, vibDelay 0.35, scoop 0, glide 0.015, human 0.4 |
| `concert-flute` | Balanced: a clear tone, light breath, an even vibrato. Melodies C4 to C7; the one that carries over a dense mix. | tone 0.7, hollow 0, breath 0.2, chiff 0.4, attack 0.04, release 0.15, vibDepth 16, vibRate 5.2, vibDelay 0.15, scoop 0, glide 0.06, human 0.4 |
| `ocarina` | Nearly a sine, round, no breath, a soft start: a toy, a child's tune. C5 to C7. | tone 0.05, hollow 0.5, breath 0, chiff 0.1, attack 0.06, release 0.12, vibDepth 6, vibRate 5, vibDelay 0.4, scoop 0, glide 0.05, human 0.3 |
<!-- /gen -->

### Plucked and hammered strings

<!-- gen:instrument:pluck -->
Plucked and hammered strings: sitar, koto, shamisen, oud, bouzouki, mandolin, banjo, harp, nylon and steel-string acoustic guitars, pizzicato strings, santoor and cimbalom. Each note is a course of one to three waveguide strings (the engine's string, read as the force on the bridge), plucked or struck, with a buzzing bridge (the sitar's jawari), sympathetic strings tuned to the song's scale, a body (a few resonances and a short tail) and a thump of the hand or the plectrum.

Example (`S.drop` is a section declared with `s.sections({ ... })`):

```ts
s.pluck('koto', { reverb: 0.2 }).play(s.notes('A3 C4 E4 . A4:2 G4 E4 D4:4 [A3,E4]:4'), S.drop);
```

- Articulations: `{pm}` damped with the palm (short and dull), `{ring}` rings on after the note, `?` ghost, `!` a hard pluck (louder and brighter), `{up}` an up-strum (high to low), `~`: in mono mode a glide along the string from the note before (no new pluck; it must follow that note directly), in poly mode a scoop up from a semitone below.
- A repeated note is the same string plucked again: the old one stops (in 25 ms) and the new one starts, so tremolo is written as repeated notes (`A4 A4 A4 A4`). `bend` (automate it) bends every sounding string; `vibDepth` adds a finger vibrato to held notes.

| option | meaning |
|---|---|
| `course` | strings per note: 'single' (default), 'double' (two in unison, `courseDetune` apart: oud, bouzouki, mandolin), 'octave' (a pair an octave apart; the harmony check hears both), 'triple' (three: santoor, cimbalom, a pizzicato section) |
| `strike` | 'pluck' (default) or 'hammer' (the dulcimers: a short pulse whose width is the hammer's contact time) |
| `body` | 'none' (default), 'gourd' (the sitar's gourd (tumba): 140, 330, 760, 1900 Hz), 'box' (a long hollow table (koto): 125, 270, 520, 980 Hz), 'skin' (a membrane (banjo, shamisen): a strong low-mid resonance, a quick dry twang: 300, 700, 1500, 3200 Hz), 'bowl' (a round-backed bowl (oud, bouzouki, mandolin): 115, 260, 480, 1150 Hz), 'guitar' (a guitar: the air resonance near 100 Hz and the top plate near 200: 100, 200, 400, 2400 Hz), 'harp' (a harp's soundboard, open: 170, 480, 1200 Hz) |
| `mode` | 'poly' (default: chords, every note its own course) or 'mono' (one string re-fretted: a `~` glides along it without a new pluck, for `glide` s) |
| `ring` | true: the end of a note does not damp the string (a harp, a santoor); `{ring}` does it for one note |
| `tuning` | the sympathetic strings' notes, 1 to 16 (`['D3', 'A3', ...]` or MIDI numbers); default: 8 notes of the song's scale (`s.key`; C major without one) spread over C3 to C5 |
| `voices` | courses that can sound at once in poly mode (default 12; the harp preset 16) |

Parameters (all automatable; also usable as options):

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `level` | 0 | -30 .. 12 | dB | Trim in dB on top of the preset's calibrated loudness (0 = as calibrated; the fader is the channel's `gain` in the mix). |
| `decay` | 2.5 | 0.1 .. 20 | s | Ring time at middle C (C4): seconds for a held note to fall 60 dB. Higher notes die sooner (an octave up rings 0.71 times as long), lower ones longer. |
| `brightness` | 0.5 | 0 .. 1 |  | How well the string keeps its high harmonics as it rings (the loop's damping of the highs): 0 dull gut, 1 bright steel. |
| `hardness` | 0.5 | 0 .. 1 |  | How hard the pluck is, at full velocity: a soft fingertip (0.2-0.4), a harpist's or a guitarist's finger (0.4-0.75), a nail or a plectrum (0.75-1); for a hammer, felt (low) to bare wood (high). With the velocity it sets how far up the harmonics the pluck reaches, and how sharp its start is. |
| `position` | 0.2 | 0.05 .. 0.5 |  | Where the string is plucked or struck, as a fraction of its length from the bridge: near the bridge (0.05-0.12) thin and bright, 0.5 round and hollow. |
| `thump` | 0 | 0 .. 1 |  | The sound of the plectrum or the hand on the instrument's skin or table at every pluck (through the body). |
| `buzz` | 0 | 0 .. 1 |  | The flat bridge of a sitar (jawari): a sustained bright buzz with a formant that sweeps down as the note dies. 0.5-0.7 for a shamisen's sawari, 0.8-1 for a sitar. |
| `sympathetic` | 0 | 0 .. 1 |  | How strongly the played strings set the unplayed sympathetic strings ringing (tuned by the option `tuning`; wide in the stereo field). |
| `sympDecay` | 3 | 0.3 .. 12 | s | Ring time of the sympathetic strings. |
| `bodyLevel` | 0.6 | 0 .. 1 |  | How much of the body (its resonances and its short tail) is heard: 0 the bare strings. |
| `courseDetune` | 4 | 0 .. 30 | cents | Distance in cents between the strings of a double or triple course, centred on the note (the shimmer of an oud or a mandolin). |
| `courseTime` | 0 | 0 .. 40 | ms | Time between the strings of a course (the players of a pizzicato section; 0 = together). |
| `strum` | 10 | 0 .. 80 | ms | Time between the notes of a chord, low to high (high to low with `{up}`). |
| `glide` | 0.12 | 0.01 .. 2 | s | Time of a `~` slide: in mono mode the glide along the string, in poly mode the scoop from a semitone below. |
| `bend` | 0 | -12 .. 12 | semitones | Bend of every sounding string (the koto's pressed string): automate it, `koto.auto('bend', ...)`. |
| `vibDepth` | 0 | 0 .. 100 | cents | Finger vibrato on held notes: how far the pitch swings up and back (0 = none). |
| `vibRate` | 5 | 1 .. 10 | Hz | Speed of the vibrato. |
| `vibDelay` | 0.25 | 0 .. 2 | s | How long a note sounds before the vibrato starts (then it fades in over 0.25 s). |
| `releaseDamp` | 0.08 | 0.01 .. 1 | s | How quickly a string is silenced at the end of its note (unless `ring` or `{ring}`). |
| `muteDecay` | 0.12 | 0.03 .. 0.6 | s | Ring time of a note damped with the palm (`{pm}`). |
| `velocity` | 0.7 | 0 .. 1 |  | How much velocity changes the pluck: louder and brighter. |
| `spread` | 0 | 0 .. 1 |  | Each note at its own place in the stereo field, low notes left and high notes right (the harp): 0 = all in the centre. |
| `pickVar` | 0.08 | 0 .. 0.4 |  | Random variation of the pluck position and hardness from note to note (a hand never plucks twice the same). |

Presets:

| preset | what it is for | its settings (the rest are the defaults) |
|---|---|---|
| `sitar` | The lead of a raga, C3 to C5: one buzzing string (the jawari bridge), a gourd and eight sympathetic strings tuned to the song's scale. Mono: single lines, `~` glides along the string (meend). | mode mono, body gourd, buzz 0.9, sympathetic 0.5, sympDecay 3, decay 3.5, brightness 0.75, hardness 0.85, position 0.12, thump 0.15, bodyLevel 0.6, glide 0.18 |
| `koto` | Koto, C3 to C6: a bright plectrum near the bridge, a long hollow box; bend a held note with `bend` (the pressed string). Single lines, arpeggios, slow chords. | body box, decay 2.2, brightness 0.6, hardness 0.8, position 0.08, thump 0.2, bodyLevel 0.6, strum 25, glide 0.15 |
| `shamisen` | Shamisen, C3 to C5: dry and percussive, a skin body, a little buzz (sawari) and a strong thump of the plectrum on the skin at every note. | body skin, buzz 0.6, thump 0.8, decay 0.9, brightness 0.55, hardness 0.9, position 0.1, bodyLevel 0.75 |
| `oud` | Oud, C2 to C4: double courses, a bowl, warm and short. Mono: a low, dark tune; `~` slides along the string. | velocity 0.85, mode mono, course double, courseDetune 5, body bowl, decay 1.2, brightness 0.4, hardness 0.65, position 0.18, thump 0.25, bodyLevel 0.65, glide 0.15 |
| `bouzouki` | Bouzouki, C3 to C6: double steel courses, bright, a bowl. Fast tunes, and tremolo written as repeated sixteenths or thirty-seconds. | course double, courseDetune 5, body bowl, decay 1.6, brightness 0.8, hardness 0.85, position 0.12, thump 0.15, bodyLevel 0.5, strum 8 |
| `mandolin` | Mandolin, G3 to E6: double courses, a small bright body, short. Tremolo (repeated notes) and chop chords ({pm}). | velocity 1, course double, courseDetune 4, body bowl, decay 0.9, brightness 0.85, hardness 0.9, position 0.15, thump 0.2, bodyLevel 0.45, strum 6 |
| `banjo` | Banjo, C3 to C6: a skin, very bright, very short. Rolls in sixteenths (three-finger patterns over a chord). | body skin, decay 0.7, brightness 0.85, hardness 0.85, position 0.08, thump 0.35, bodyLevel 0.8, strum 6 |
| `harp` | Concert harp, C2 to C7: a fingertip at a third of the string, long ring (the notes ring on after they end), each note at its own place in the stereo field. Arpeggios and glissandi. | velocity 1, ring true, voices 16, body harp, decay 4, brightness 0.55, hardness 0.75, position 0.33, spread 0.8, bodyLevel 0.5, strum 30 |
| `nylon` | Classical (nylon-string) guitar, E2 to E5: a fingertip, a guitar body, warm. Fingerpicked arpeggios, melodies, soft chords. | body guitar, decay 2.5, brightness 0.4, hardness 0.4, position 0.2, bodyLevel 0.6, strum 15 |
| `steel-acoustic` | Strummed steel-string acoustic guitar, E2 to E5: a plectrum, a guitar body, strum 12 ms. Open chords (guitarChord('G'), {up} on the up-strokes). | velocity 0.85, body guitar, decay 2.8, brightness 0.75, hardness 0.8, position 0.15, strum 12, bodyLevel 0.55, thump 0.1 |
| `pizzicato` | A string section plucked (pizzicato), C2 to C6: three players a few ms apart, short (0.35 s at C4), woody. Staccato lines and chords. | velocity 0.95, course triple, courseDetune 6, courseTime 10, body box, decay 0.35, brightness 0.35, hardness 0.6, position 0.3, bodyLevel 0.6, pickVar 0.2, strum 4 |
| `santoor` | Santoor, C3 to C6: hammered, three strings a note, bright and shimmering, a medium ring (no dampers: notes ring on). Fast runs and tremolo. | strike hammer, course triple, courseDetune 6, ring true, body box, decay 1.5, brightness 0.8, hardness 0.75, position 0.12, bodyLevel 0.45 |
| `cimbalom` | Cimbalom, the big hammered dulcimer of the Balkans, G2 to C6: darker and longer than the santoor, a strong low end; the damper stops a note at its end. | strike hammer, course triple, courseDetune 4, body box, decay 3.5, brightness 0.55, hardness 0.55, position 0.15, bodyLevel 0.6, releaseDamp 0.15 |
<!-- /gen -->

### Piano

<!-- gen:instrument:piano -->
A piano with strings and a hammer: a concert grand, an upright, a felt piano, a saloon piano and an electric grand. Every key is two (below C3) or three stiff strings, a cent or two apart and coupled at the bridge (a quick first decay, a long quiet aftersound and slow beating), struck by a felt hammer that gets brighter the harder it is struck; dampers, a sustain pedal with the other strings answering, a soundboard (or pickups) and a stereo picture as the player hears it.

Example (`S.drop` is a section declared with `s.sections({ ... })`):

```ts
s.piano('grand', { reverb: 0.25 }).play(s.notes('[A2,E3]:2 A3:2 C4:2 E4:2 [F2,C3]:2 A3:2 C4:2 F4:2 | [C3,G3]:2 G3:2 C4:2 E4:2 [G2,D3]:2 G3:2 B3:2 D4:2'), S.drop);
```

- Velocity is the expression: harder is louder and brighter. `!` a hard strike (a harder felt too), `?` a ghost, `{stac}` short (the key comes up after at most 0.12 s), `{ring}` rings on after the note ends as if the pedal were down for that key alone. `~` means nothing (a piano cannot slide).
- The sustain pedal is the parameter `pedal` (0 up, 1 down): automate it with steps, down just after each chord and up just before the next, `pno.auto('pedal', [[8, 1, 'step'], [9.95, 0, 'step'], [10, 1, 'step']])`. A key struck again while it sounds is struck again (the new strike goes on top of the old one), so repeated notes are written as repeated notes.

| option | meaning |
|---|---|
| `strings` | strings per key, 1, 2 or 3, for every key (default: two below C3, three from C3 up, a few tenths of a cent to two cents apart: `detune`) |
| `board` | what the strings drive: 'grand' (a concert grand's soundboard: broad, open: 95, 210, 470, 1050, 2500 Hz), 'upright' (an upright's: narrower peaks, boxy, the top rolled off: 140, 320, 700, 1600, 4200 Hz), 'pickups' (pickups under the strings: no soundboard, a firm low end and a bright presence, even over the keyboard: 110, 1100, 3200 Hz) |

Parameters (all automatable; also usable as options):

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `level` | 0 | -30 .. 12 | dB | Trim in dB on top of the preset's calibrated loudness (0 = as calibrated; the fader is the channel's `gain` in the mix). |
| `decay` | 9 | 0.5 .. 30 | s | Ring time of the aftersound at middle C (C4), the slow second decay of a held note. A note falls faster at first (the prompt sound), so it is 60 dB down in about half of this. Lower keys ring longer (an octave down 1.5 times), higher ones shorter. |
| `damp` | 0.1 | 0.02 .. 2 | s | How quickly a damper stops the strings when a key is let go with the pedal up (s to -60 dB). The top octave (C7 and up) has no dampers. |
| `pedal` | 0 | 0 .. 1 |  | The sustain pedal: 0 up, 1 down (from 0.5 it counts as down). Down, notes ring on after they end and the undamped strings answer (`resonance`). Automate it: a step down at each chord, up just before the next. |
| `resonance` | 0.5 | 0 .. 1 |  | With the pedal down, how strongly the other strings answer what is played (a faint wash at the notes' octaves and fifths). |
| `hardness` | 0.5 | 0 .. 1 |  | The hammers' felt: 0 soft and dull (a long contact), 1 hard and bright. With the velocity it sets how bright a strike is. |
| `position` | 0.125 | 0.05 .. 0.5 |  | Where the hammer strikes, as a fraction of the string's length: at an eighth (the default) the partials near the eighth are missing, as on a real piano. |
| `knock` | 0.2 | 0 .. 1 |  | The hammer's knock at every strike (the felt on the string and the key on its bed). |
| `stiffness` | 0.5 | 0 .. 1 |  | How stiff the strings are: their upper partials run sharp (0.5 a concert grand, 1 twice that: short strings; 0 harmonic). The fundamental stays in tune. |
| `detune` | 1.2 | 0 .. 30 | cents | How far apart the strings of a key are tuned (the outer two; every key has its own spread, 0.7 to 1.3 times this): a few tenths of a cent to two cents give the slow beating of a tuned piano, 8 to 14 a saloon piano. |
| `brightness` | 0.6 | 0 .. 1 |  | How well the strings keep their high partials as they ring: 0 dull, 1 bright. |
| `body` | 0.7 | 0 .. 1 |  | How much of the soundboard (its resonances and its short tail), or of the pickups' colour on the electric grand, is heard: 0 the bare strings. |
| `width` | 0.6 | 0 .. 1 |  | Stereo picture as the player hears it: low keys to the left, high to the right (0 = all in the centre). |
| `velocity` | 0.85 | 0 .. 1 |  | How much velocity changes the strike: louder and brighter. |

Presets:

| preset | what it is for | its settings (the rest are the defaults) |
|---|---|---|
| `grand` | A concert grand, A0 to C8: full, long and clear. Hooks and melodies above C4, chords, a left hand of octaves and fifths; the pedal changed at each chord. | board grand, decay 9, hardness 0.5, brightness 0.6, stiffness 0.5, detune 1.2, knock 0.2, body 0.7, width 0.6, resonance 0.5 |
| `upright` | An upright, C2 to C7: shorter strings, softer hammers, a boxy body, a touch out of tune: a room, not a hall. Ballads, chords in the middle of the keyboard. | board upright, decay 6.5, hardness 0.4, brightness 0.5, stiffness 0.8, detune 3, knock 0.3, body 0.8, width 0.4, resonance 0.4 |
| `felt` | A felt piano, C2 to C7: a strip of felt between hammers and strings, very soft and close, almost no attack, a quiet knock in every note. Intros, slow melodies, the place after the race. | board upright, decay 7, hardness 0, velocity 0.75, brightness 0.35, stiffness 0.6, detune 1.5, knock 0.6, body 0.6, width 0.3, resonance 0.6, damp 0.25 |
| `honky-tonk` | A saloon piano, C2 to C7: three strings a key well apart (8 to 14 cents), hard hammers, a short ring. Fast, bright and funny: stride left hands, repeated chords. | strings 3, board upright, decay 5, hardness 0.75, velocity 1, brightness 0.7, stiffness 0.8, detune 11, knock 0.3, body 0.5, width 0.4, resonance 0.3 |
| `electric-grand` | An electric grand, C2 to C7: the strings heard through pickups, no soundboard: bright, even and long; it cuts through synths. An 80s ballad (a chorus insert is the composer's choice). | board pickups, decay 12, hardness 0.7, brightness 0.65, stiffness 0.7, detune 2, knock 0.1, body 1, width 0.5, resonance 0.2 |
<!-- /gen -->

### World percussion

<!-- gen:instrument:worldKit -->
Drums and struck things from outside the drum kit, seven kits chosen by the preset: taiko, tabla, darbuka, orchestral (kettledrums, bass drum, tam-tam, crash cymbals, snare), crowd (clapping, stomping, snapping), temple (singing bowl, bell, gong, wooden fish, finger cymbals) and metal (scrap). Every part is a recipe of a few modes, a noise part and a strike: a resonator that rings on and is struck again, brighter the harder it is struck; membranes relax in pitch after the blow, the tabla's `ge` is bent up by the heel; the long ringing metal is rendered once per track. It does not key the sidechain unless the mix says `key: true` (then only its low parts do: `odaiko`, `ge`, `doum`, `timpLo`, `granCassa`, `stomp`, `bell`, `sheet`, `hammer`).

Example (`S.drop` is a section declared with `s.sections({ ... })`):

```ts
s.worldKit('taiko', { reverb: 0.25 }).play(s.drums({ odaiko: 'X.......X.....x.', chu: '..x.x.x...x.x.x.', shime: 'x.x.x.x.x.x.x.x.', ka: '...x...x...x...r' }), S.drop);
```

- Parts: taiko `odaiko` `chu` `shime` `ka` `clack`; tabla `ge` `ka` `na` `tin` `tun` `te`; darbuka `doum` `tek` `ka` `slap` `roll`; orchestral `timpLo` `timpHi` `granCassa` `tamtam` `piatti` `snare`; crowd `clap` `stomp` `snap`; temple `bowl` `bell` `gong` `mokugyo` `chime`; metal `anvil` `pipe` `sheet` `chain` `clank` `hammer`. A lane that names a part of another kit is an error that lists the kit's parts.
- Hit characters: `x` normal, `X` accent, `g` ghost, digits 1-9 velocity; `m` muted (a hand on the head, the gong choked: the part rings a fifth as long, until its next stroke; the crowd's hands cupped and together, the chain on a cloth), `f` a flam (a soft grace stroke, then the stroke 20 ms later), `r` the part's other stroke: the rim of `odaiko`, `chu` and `shime`, the centre of the kettledrums, a rim shot on the `snare`, `ge` without the heel (no bend).
- Velocity is level and brightness: a stroke at 1 is 14 to 21 dB louder than one at 0.3 (33 dB for the crowd's hands) and brighter (its spectral centroid over the first 150 ms 1.15 to 5.5 times higher). A note pattern on the kit plays the parts in order from C2 (36 the first part, 37 the second ...).

| option | meaning |
|---|---|
| `<part>.gain, .pan, .tune, .decay` | parameters of every part (automatable, and usable as options): its level in the kit (dB, -60 .. 12), its position (-1 .. 1), its tuning (semitones, -12 .. 12, on top of its note) and a multiplier of its ring (0.25 .. 2; the parts played from a buffer only get shorter): `odaiko.tune`, `na.gain`, `tamtam.decay` |
| `players` | taiko only: 1 to 4 players (default 1); the others strike every hit 3 to 16 ms after the first, each on their own drum a few cents apart, spread across the stage |
| `tune` | tabla only: the note of the small drum (`na`, `tin`, `tun` and `te` sound it), a name or a MIDI number, C3 .. C5; default the key's tonic between G3 and F#4 (C4 without a key) |
| `timpLoNote, timpHiNote` | orchestral only: the kettledrums' notes, A1 .. C4 and A1 .. E4; default the key's tonic between C2 and B2, and the fifth above it |
| `people` | crowd only: 4 to 24 people (default 12): the clap and the snap are that many pairs of hands, the stomp that many pairs of feet |
| `bowlNote` | temple only: the singing bowl's note, C3 .. C6; default the key's tonic between G3 and F#4 |
| `pipeNote` | metal only: the pipe's note, C3 .. C7; default the key's tonic between G4 and F#5 |

Parameters (all automatable; also usable as options):

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `level` | 0 | -30 .. 12 | dB | Trim in dB on top of the preset's calibrated loudness (0 = as calibrated; the fader is the channel's `gain` in the mix). |
| `tone` | 0 | -1 .. 1 |  | Brightness of every part: negative is softer sticks and hands (longer contact), positive harder. |

Presets:

| preset | what it is for | its settings (the rest are the defaults) |
|---|---|---|
| `taiko` | Taiko: odaiko (the great drum, 55 Hz), chu, shime (small and high), ka (the rim), clack (two sticks). Write the odaiko on the big beats; `players: 3` for an ensemble. |  |
| `tabla` | Tabla: ge (the bass drum, bent up by the heel), ka (its dead slap), na, tin, tun (the small drum, tuned to `tune`: the key's tonic near C4), te (a dead tap). Cycles of 8 or 16 steps. |  |
| `darbuka` | Darbuka: doum (the deep centre), tek (the ringing edge), ka (the left hand), slap, roll (three quick taps). The maqsum and the baladi. |  |
| `orchestral` | Orchestral percussion: timpLo, timpHi (the kettledrums, the key's tonic and fifth below C3), granCassa, tamtam (swells, rings 10 s), piatti, snare. Builds, impacts and the end of a race. |  |
| `crowd` | A grandstand: clap (about twelve people within 30 ms), stomp (feet on wooden boards), snap. Set `people` (4 to 24); "stomp stomp clap". |  |
| `temple` | A temple: bowl (a singing bowl tuned by `bowlNote`), bell (a great hanging bell), gong (a small flat gong), mokugyo (the wooden fish), chime (finger cymbals). Intros, rests and endings. |  |
| `metal` | Scrap metal: anvil, pipe (tuned by `pipeNote`), sheet (a thunder sheet), chain, clank, hammer (a sledgehammer on a plate). Industrial cyberpunk. |  |
<!-- /gen -->

## Reference B. Insert effects: parameters

### drive

<!-- gen:fx:drive -->
Waveshaper with 2x oversampling: soft (tanh), tube (asymmetric), hard clip or wavefolder, with tone and level. `fx.drive({ mode: "tube", drive: 14 })`.

Example:

```ts
s.darkBass('darksynth-bass', { fx: [fx.drive({ mode: 'tube', drive: 14 })] }).play(s.notes('A1:8 C2:8'), S.drop);
```

| option | meaning |
|---|---|
| `mode` | 'soft' (default), 'tube', 'hard' or 'fold' |
| `oversample` | false turns the 2x oversampling off (cheaper, a bit grittier) |

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `drive` | 12 | 0 .. 48 | dB | Gain into the shaper: more drive, more harmonics and compression. |
| `bias` | 0 | -1 .. 1 |  | DC offset into the shaper: adds even harmonics (asymmetric clipping). |
| `tone` | 9000 | 200 .. 20000 | Hz | Low-pass after the shaper (tames the fizz). |
| `level` | 0 | -30 .. 12 | dB | Output trim after the shaper. |
| `mix` | 1 | 0 .. 1 |  | Dry/wet. |
<!-- /gen -->

### chorus

<!-- gen:fx:chorus -->
Stereo chorus / flanger: modulated delay taps, a different modulation phase per side. Widens mono sources. `fx.chorus({ rate: 0.4, depth: 5 })`.

Example:

```ts
s.synth('supersaw-pad', { fx: [fx.chorus({ rate: 0.4, depth: 5 })] }).play(s.chords('Am', { octave: 3 }), S.drop);
```

| option | meaning |
|---|---|
| `voices` | delay taps per side (1-4, default 3) |

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `rate` | 0.6 | 0.02 .. 10 | Hz | LFO speed. |
| `depth` | 3.5 | 0 .. 15 | ms | Modulation depth of the delay taps. |
| `delay` | 14 | 1 .. 40 | ms | Centre delay (short = flanger, 12-25 = chorus). |
| `feedback` | 0 | -0.9 .. 0.9 |  | Feedback (with a short delay this is a flanger). |
| `mix` | 0.5 | 0 .. 1 |  | Wet level (the dry signal always stays at full level). |
| `spread` | 1 | 0 .. 1 |  | Stereo spread of the voices. |
<!-- /gen -->

### phaser

<!-- gen:fx:phaser -->
All-pass phaser with feedback, offset sweeps per side. `fx.phaser({ stages: 6, rate: 0.2 })`.

Example:

```ts
s.synth('warm-pad', { fx: [fx.phaser({ stages: 6, rate: 0.2 })] }).play(s.chords('Am', { octave: 3 }), S.drop);
```

| option | meaning |
|---|---|
| `stages` | all-pass stages per side (2-12, default 6) |

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `rate` | 0.3 | 0.02 .. 8 | Hz | Sweep speed. |
| `depth` | 0.8 | 0 .. 1 |  | Sweep range in octaves/4. |
| `centre` | 900 | 100 .. 6000 | Hz | Centre frequency of the sweep. |
| `feedback` | 0.5 | -0.95 .. 0.95 |  | Resonance of the notches. |
| `mix` | 0.5 | 0 .. 1 |  | Wet level (equal parts of dry and wet = deepest notches). |
<!-- /gen -->

### crusher

<!-- gen:fx:crusher -->
Bit depth and sample-rate reduction (lo-fi, 8-bit). `fx.crusher({ bits: 8, rate: 4 })`.

Example:

```ts
s.synth('square-lead', { fx: [fx.crusher({ bits: 8, rate: 4 })] }).play(s.notes('A4:8 E5:8'), S.drop);
```

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `bits` | 8 | 1 .. 16 |  | Bit depth (quantisation). |
| `rate` | 4 | 1 .. 64 |  | Sample-rate reduction factor (1 = off). |
| `mix` | 1 | 0 .. 1 |  | Dry/wet. |
<!-- /gen -->

### widener

<!-- gen:fx:widener -->
Mid/side stereo width with a mono-below corner that keeps the lows centred. `fx.widener({ width: 1.5 })`.

Example:

```ts
s.synth('supersaw-pad', { fx: [fx.widener({ width: 1.5 })] }).play(s.chords('Am', { octave: 3 }), S.drop);
```

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `width` | 1.3 | 0 .. 2.5 |  | Side level: 0 = mono, 1 = unchanged, 2 = very wide. |
| `monoBelow` | 140 | 20 .. 600 | Hz | Below this frequency the side signal is removed (keeps the lows centred). |
<!-- /gen -->

### gate

<!-- gen:fx:gate -->
Rhythmic (trance) gate locked to the song position: a step pattern chops the channel. `fx.gate({ pattern: "x.xx.x.x", res: 4 })`.

Example:

```ts
s.synth('supersaw-pad', { fx: [fx.gate({ pattern: 'x.xx.x.x', res: 4 })] }).play(s.chords('Am', { octave: 3 }), S.drop);
```

| option | meaning |
|---|---|
| `pattern` | required: one character per step: 'x' open, '.' (or '-' or '0') closed, digits 1-9 partial (9 almost open); spaces and / are ignored. The pattern repeats on its own length, counted from the start of the song, so 16 steps at the default resolution is one bar and 8 steps is two beats |
| `res` | steps per beat (4 = sixteenths, the default) |

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `depth` | 1 | 0 .. 1 |  | How far the gate closes (1 = silent between hits). |
| `attack` | 2 | 0.2 .. 50 | ms | Opening time. |
| `release` | 25 | 0.5 .. 400 | ms | Closing time. |
<!-- /gen -->

### pump

<!-- gen:fx:pump -->
A tempo-locked pump on one channel: a duck with the shape of the sidechain (attack, hold, release, curve) that starts on the steps of a pattern instead of on the kick, so chords can pump on their own rhythm while the sub follows the kick. `fx.pump({ pattern: "x...x...x...x...", depth: 0.8 })`.

Example:

```ts
s.synth('supersaw-chord', { fx: [fx.pump({ pattern: 'x...x...x...x...', depth: 0.8, release: 0.3 })] }).play(s.chords('Am | F', { octave: 3 }), S.drop);
```

| option | meaning |
|---|---|
| `pattern` | one character per step: 'x' (or 'X') a full duck, '.' (or '-' or '0') none, digits 1-9 a duck of that part of the depth (9 = full); spaces and bar lines are ignored. The default is a duck on every beat of a 4/4 bar, 'x...x...x...x...'. Like the gate it repeats on its own length, counted from the start of the song, so 16 steps at the default resolution is one bar, and a pattern written as two bars is 32 steps |
| `res` | steps per beat (4 = sixteenths, the default) |

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `depth` | 0.8 | 0 .. 1 |  | How far the channel ducks at each step of the pattern: 1 = silent at the bottom of the duck, 0 = off (an exact pass-through). It acts at once, also in the middle of a duck, like the strip's `duck`. |
| `attack` | 0.004 | 0.0005 .. 0.05 | s | How fast the channel drops at each step of the pattern (the sidechain's `attack`). |
| `hold` | 0.02 | 0 .. 0.3 | s | Time the duck is held at full depth. |
| `release` | 0.2 | 0.02 .. 1.5 | s | Recovery time: this long after the hold the channel is back at full level exactly (a total, not a time constant). With the default curve and full depth it is back to -3 dB after a fifth of it, to about -1 dB after a third. |
| `curve` | 1 | 0.3 .. 4 |  | 1 = exponential recovery; above 1 the recovery starts slower and finishes quicker (pumping), below 1 the opposite. |
<!-- /gen -->

### filter

<!-- gen:fx:filter -->
Low-pass / high-pass / band-pass / notch with a tempo-locked LFO for sweeps and wobbles. `fx.filter({ mode: "lp", cutoff: 800, lfoRate: 0.5, lfoDepth: 2 })`.

Example:

```ts
s.synth('saw-lead', { fx: [fx.filter({ mode: 'lp', cutoff: 800, lfoRate: 0.5, lfoDepth: 2 })] }).play(s.notes('A3:8 E3:8'), S.drop);
```

| option | meaning |
|---|---|
| `mode` | 'lp' (default), 'hp', 'bp' or 'notch' |
| `shape` | LFO shape: 'sine' (default), 'tri', 'saw', 'ramp' or 'square' |

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `cutoff` | 1200 | 20 .. 20000 | Hz | Centre / corner frequency. |
| `res` | 0.8 | 0.3 .. 20 |  | Resonance as Q (0.7 = flat, 4 = pronounced, 12 = whistling). |
| `lfoRate` | 0 | 0 .. 16 | cycles/beat | LFO speed, locked to the song tempo (0 = off). 0.25 = one cycle per bar in 4/4. |
| `lfoDepth` | 1 | 0 .. 6 | octaves | LFO swing of the cutoff, in octaves each way. |
| `lfoPhase` | 0 | 0 .. 1 |  | LFO phase offset (0..1 of a cycle). |
| `mix` | 1 | 0 .. 1 |  | Dry/wet. |
<!-- /gen -->

### delay

<!-- gen:fx:delay -->
Tempo-synced ping-pong delay as an insert (the song-wide delay is a send: see Sends). `fx.delay({ time: 0.75, feedback: 0.4 })`.

Example:

```ts
s.synth('pluck', { fx: [fx.delay({ time: '1/8.', feedback: 0.4 })] }).play(s.notes('A4 . . . . . . . E5 . . . . . . .'), S.drop);
```

| option | meaning |
|---|---|
| `time` | also accepts a note division such as '1/8.' or '1/4t' |

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `time` | 0.75 | 0.0625 .. 4 | beats | Delay time in beats (0.75 = dotted eighth, 0.5 = eighth, 0.25 = sixteenth, 1 = quarter). |
| `feedback` | 0.4 | 0 .. 0.95 |  | How much of the output returns to the input. |
| `pingpong` | 0.8 | 0 .. 1 |  | Amount of left/right alternation (0 = plain stereo echo). |
| `tone` | 4200 | 500 .. 16000 | Hz | Low-pass in the feedback loop (darker repeats). |
| `lowCut` | 160 | 20 .. 1500 | Hz | High-pass in the feedback loop (thinner repeats). |
| `drive` | 0.15 | 0 .. 1 |  | Soft saturation in the loop (tape-like warmth). |
| `mod` | 0.15 | 0 .. 1 |  | Slow pitch wobble of the repeats. |
| `mix` | 1 | 0 .. 1 |  | Wet level (as an insert; as the song-wide send it is the return level). |
<!-- /gen -->

### reverb

<!-- gen:fx:reverb -->
Reverb as an insert, or the 80s gated reverb. `fx.reverb({ gated: true })` on a snare is the classic big snare.

Example:

```ts
s.snare('darksynth-snare', { fx: [fx.reverb({ gated: true })] }).play(s.hits('....X.......X...'), S.drop);
```

| option | meaning |
|---|---|
| `gated` | true: the tail is cut off by a gate keyed from the dry signal |

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `time` | 1.6 | 0.1 .. 12 | s | Reverb time (RT60). |
| `damp` | 0.5 | 0 .. 1 |  | High-frequency damping. |
| `size` | 1 | 0.3 .. 3 |  | Room size. |
| `preDelay` | 0.012 | 0 .. 0.3 | s | Pre-delay. |
| `mix` | 0.3 | 0 .. 1 |  | Wet level (dry stays at full level). |
| `hold` | 140 | 10 .. 1000 | ms | Gated mode: how long the gate stays open after the dry signal. |
| `close` | 70 | 5 .. 500 | ms | Gated mode: closing time. |
| `threshold` | -34 | -80 .. 0 | dB | Gated mode: the dry level that opens the gate. |
<!-- /gen -->

### amp

<!-- gen:fx:amp -->
The guitar amp and cabinet on any channel (a synth lead, a bass, a drum loop). `fx.amp({ gain: 0.8, cab: "4x12" })`.

Example:

```ts
s.synth('saw-lead', { fx: [fx.amp({ gain: 0.8, cab: '4x12' })] }).play(s.notes('A3:8 E3:8'), S.drop);
```

| option | meaning |
|---|---|
| `cab` | '4x12' (default), '2x12', '1x12', 'bass-8x10', 'bass-1x15' or 'none' |

| parameter | default | range | unit | what it does |
|---|---|---|---|---|
| `gain` | 0.65 | 0 .. 1 |  | Amp gain: 0 clean, 0.3 crunch, 0.6 punk / hard rock, 0.85 high-gain. |
| `tight` | 0.5 | 0 .. 1 |  | How much low end is cut before the distortion. |
| `bass` | 0 | -12 .. 12 | dB | Tone stack: bass. |
| `mid` | 1 | -12 .. 12 | dB | Tone stack: mids. |
| `treble` | -0.5 | -12 .. 12 | dB | Tone stack: treble. |
| `presence` | -1.5 | -12 .. 12 | dB | Tone stack: presence. |
| `boost` | 0.4 | 0 .. 1 |  | Screamer-style mid boost in front of the amp. |
| `sag` | 0.4 | 0 .. 1 |  | Power-amp sag (compression on loud notes). |
| `gate` | -62 | -90 .. -30 | dB | Noise-gate threshold (-90 = off). |
| `cabBright` | 0 | -1 .. 1 |  | Cabinet brightness. |
| `level` | -12 | -40 .. 12 | dB | Output level (the amp is loud: the default leaves room in the mix). |
| `mix` | 1 | 0 .. 1 |  | Dry/wet. |
<!-- /gen -->
