/**
 * The catalogue of everything a composer can use, as data: factories, parameters (with ranges and units), presets, options,
 * drum / kit parts, effects and the mixer sections. It feeds the README tables (tests/probes/album-docs.test.ts regenerates
 * them, tests/album-engine.test.ts checks that they are up to date) and `describe()` for tooling.
 */
import { ParamSpecs, PresetDef } from './instrument';
import { ACID_PRESETS, ACID_SPECS, DARK_PRESETS, DARK_SPECS, GROWL_PRESETS, GROWL_SPECS, REESE_PRESETS, REESE_SPECS, SUB_PRESETS, SUB_SPECS } from './instruments/bass';
import { CLAP_SPECS, CYMBAL_SPECS, DRUM_PRESETS, HAT_SPECS, KICK_SPECS, PERC_SPECS, SNARE_SPECS, TOM_SPECS } from './instruments/drums';
import { AKIT_PARTS, AKIT_PRESETS, AKIT_SPECS } from './instruments/acoustic-kit';
import { BASSG_PRESETS, BASSG_SPECS, GUITAR_PRESETS, GUITAR_SPECS } from './instruments/guitar';
import { PLUCK_BODIES, PLUCK_PRESETS, PLUCK_SPECS } from './instruments/pluck';
import { PIANO_BOARDS, PIANO_PRESETS, PIANO_SPECS } from './instruments/piano';
import { WORLD_PRESETS, WORLD_SPECS } from './instruments/world-kit';
import { IMPACT_PRESETS, IMPACT_SPECS, RISER_PRESETS, RISER_SPECS, ZAP_PRESETS, ZAP_SPECS } from './instruments/sfx';
import { SYNTH_PRESETS, SYNTH_SPECS } from './instruments/synth';
import { VOICE_PRESETS, VOICE_SPECS } from './instruments/voice';
import { BRASS_PRESETS, BRASS_SPECS } from './instruments/brass';
import { FLUTE_PRESETS, FLUTE_SPECS } from './instruments/flute';
import { AMP_SPECS, CHORUS_SPECS, CRUSH_SPECS, DELAY_SPECS, DRIVE_SPECS, FILTER_SPECS, GATE_SPECS, PHASER_SPECS, PUMP_SPECS, REVERB_FX_SPECS, WIDEN_SPECS } from './fx';
import { DELAY_RETURN_SPECS, DUCK_SPECS, MASTER_SPECS, REVERB_RETURN_SPECS, STRIP_SPECS } from './mixer';

export interface InstrumentDoc {
  /** Song method: `s.<factory>(...)`. */
  factory: string;
  /** Default name of the mixer channel (what automation paths start with); a second instance gets a number: synth2. */
  channel: string;
  /** What you write to play it: hits, notes, drum lanes ... */
  plays: string;
  /** A runnable one- or two-line example (uses `s` and the sections `S`; the tests execute every one). */
  example: string;
  title: string;
  summary: string;
  specs: ParamSpecs;
  /** Structural options (fixed when the instrument is created) and what they mean. */
  options: [name: string, doc: string][];
  presets: Record<string, PresetDef>;
  /** Pattern part names for kits. */
  parts?: readonly string[];
  /** Pattern notation hints specific to this instrument. */
  notes?: string[];
}

const only = (type: string): Record<string, PresetDef> => Object.fromEntries(Object.entries(DRUM_PRESETS).filter(([, p]) => p.type === type));

export const CATALOG: InstrumentDoc[] = [
  {
    factory: 'kick',
    channel: 'kick',
    plays: 'hits (`s.hits`)',
    example: 's.kick(\'psy-kick\', { gain: -3 }).play(s.hits(\'X...x...X...x...\'), S.drop);',
    title: 'Kick drum',
    summary: 'Synthesised kick: a sine with a pitch drop, a beater click and saturation. Kicks key the sidechain by default.',
    specs: KICK_SPECS,
    options: [],
    presets: only('kick'),
    notes: ['Write it with `s.hits(...)`: `x` hit, `X` accent, `g` ghost, digits 1-9 velocity.'],
  },
  {
    factory: 'snare',
    channel: 'snare',
    plays: 'hits (`s.hits`)',
    example: 's.snare(\'darksynth-snare\', { reverb: 0.15 }).play(s.hits(\'....X.......X..g\'), S.drop);',
    title: 'Snare drum',
    summary: 'Synthesised snare: tonal body plus band-passed noise and a crack.',
    specs: SNARE_SPECS,
    options: [],
    presets: only('snare'),
    notes: ['`s.hits(...)`; velocity changes the noise brightness as well as the level.'],
  },
  {
    factory: 'clap',
    channel: 'clap',
    plays: 'hits (`s.hits`)',
    example: 's.clap(\'big-clap\').play(s.hits(\'....x.......x...\'), S.drop);',
    title: 'Clap',
    summary: 'Several quick noise bursts and a tail through a band-pass.',
    specs: CLAP_SPECS,
    options: [],
    presets: only('clap'),
  },
  {
    factory: 'hat',
    channel: 'hat',
    plays: 'hits (`s.hits`; `o` = open)',
    example: 's.hat(\'closed-hat\', { pan: 0.2, gain: -6 }).play(s.hits(\'x.x.x.x.x.x.x.xo\'), S.drop); // o = open hat',
    title: 'Hi-hat',
    summary: 'Metallic oscillator cluster plus noise. A hit with the `o` flag is the open hat; a closed hit chokes it.',
    specs: HAT_SPECS,
    options: [],
    presets: only('hat'),
    notes: ['`s.hits("x.x.x.xo")`: `o` = open hat.'],
  },
  {
    factory: 'tom',
    channel: 'tom',
    plays: 'notes (the pitch)',
    example: 's.tom(\'tom-low\').play(s.notes(\'A2 . . . D3 . F3 . A3 . . . . . . .\'), S.drop); // the note is the pitch',
    title: 'Tom (pitched)',
    summary: 'Pitch-dropping tom. Play notes: A2 gives the pitch as set, other notes transpose it.',
    specs: TOM_SPECS,
    options: [],
    presets: only('tom'),
    notes: ['Notes, not hits: `s.notes("A2 . D3 . F3 . A3 .")`.'],
  },
  {
    factory: 'cymbal',
    channel: 'cymbal',
    plays: 'hits; the reverse crash: a note as long as the swell',
    example: 's.cymbal(\'crash\').hit(S.drop.bar, \'\', 1);\ns.cymbal(\'reverse-crash\', { name: \'swell\' }).note(S.drop.bar - 1, \'A3\', 4, 1); // ends exactly where its note ends',
    title: 'Cymbals',
    summary: 'Crash, ride, splash, china and a reverse crash that swells to the end of the note, played back from modal-synthesis buffers.',
    specs: CYMBAL_SPECS,
    options: [],
    presets: only('cymbal'),
    notes: ['The reverse crash ends exactly where its note ends: write a note as long as the build you want (`s.notes("A3:16")` is one bar). The pitch of that note does not matter.'],
  },
  {
    factory: 'perc',
    channel: 'perc',
    plays: 'hits (`s.hits`)',
    example: 's.perc(\'shaker\', { gain: -4 }).play(s.hits(\'x.xxx.xxx.xxx.xx\'), S.drop);',
    title: 'Percussion',
    summary: 'Rim, clave, cowbell, shaker, tambourine, congas, block and finger snap.',
    specs: PERC_SPECS,
    options: [],
    presets: only('perc'),
  },
  {
    factory: 'drumKit',
    channel: 'drums',
    plays: 'drum lanes (`s.drums`)',
    example: 's.drumKit({ kick: \'psy-kick\', snare: \'tight-snare\', hat: { preset: \'closed-hat\', pan: 0.2 } }).play(s.drums({ kick: \'x...x...\', snare: \'....x...\', hat: \'x.x.x.xo\' }), S.drop);',
    title: 'Drum kit (electronic, custom)',
    summary: 'Several electronic drums behind one channel with part names of your choice: `s.drumKit({ kick: "psy-kick", snare: "tight-snare", hat: { preset: "closed-hat", pan: 0.2, gain: -4 } })`. Parameters are addressed as `part.param` (`kick.decay`, `hat.gain`, `snare.pan`). A kit with a kick part keys the sidechain by default, on its kick hits only (not the snare and the hats).',
    specs: {},
    options: [
      ['(part)', 'a preset name or `{ preset, ...overrides, gain: dB, pan: -1..1 }`; part names are free (kick, snare, hatC ...), the pattern lanes use them'],
    ],
    presets: {},
    notes: ['Patterns: `s.drums({ kick: "x...x...", snare: "....x...", hat: "x.x.x.xo" })`.'],
  },
  {
    factory: 'acousticKit',
    channel: 'kit',
    plays: 'drum lanes (`s.drums`)',
    example: 's.acousticKit(\'punk-kit\').play(s.drums({ kick: \'x...x.x.x...x.x.\', snare: \'....x.......x...\', hat: \'x.x.x.x.x.x.x.xo\', crash: \'X...............\' }), S.drop);',
    title: 'Acoustic drum kit',
    summary:
      'A rock / punk kit: kick, snare with rattling wires, rim shot, three toms, hi-hats, two crashes, ride, bell, splash and china, with a small room. Modal synthesis: drum heads are inharmonic decaying modes, harder hits get more high modes and more rattle. It does not key the sidechain unless the mix says `key: true` (then only its kick does).',
    specs: AKIT_SPECS,
    options: [['pan', 'object of part -> pan (-1..1) to move parts in the stereo field (drummer\'s view by default)']],
    presets: AKIT_PRESETS,
    parts: AKIT_PARTS,
    notes: [
      'Lanes: `s.drums({ kick: "x...", snare: "....x...", hat: "x.x.x.xo", crash: "X..." })`; `hat` is the closed hat and `o` opens it, `hatC` / `hatO` / `hatP` address them directly.',
      'Hit characters: `x` normal, `X` accent, `g` ghost note, `r` rim shot (on the snare lane), `f` flam, `m` muted cymbal.',
    ],
  },
  {
    factory: 'synth',
    channel: 'synth',
    plays: 'notes and chords',
    example: 's.synth(\'supersaw-pad\', { reverb: 0.3 }).play(s.chords(\'Am | F | C | G\', { octave: 3, lead: true }), S.drop);',
    title: 'Synth',
    summary:
      'The flexible one: pads, supersaw chords, plucks, arps, leads, FM bells, organs. Up to three oscillator layers (saw, square, pulse, triangle, sine, noise, 2-operator FM) with unison, a 24 dB ladder or 12 dB state-variable filter, amp and filter ADSRs, vibrato, glide, two tempo-locked LFOs and a small modulation matrix.',
    specs: SYNTH_SPECS,
    options: [
      ['layers', "array (1-3) of `{ wave, octave, semi, fine, level, unison (1-9), detune, phase }`; waves: saw square pulse tri sine noise fm; phase: 'random' (default), 'reset' (all voices start together: punchier) or 'free' (carries on: no clicks in mono)"],
      ['mode', "'poly' (chords, default), 'mono' (last note priority, glide) or 'legato' (envelopes only retrigger when no key is held)"],
      ['voices', 'polyphony in poly mode (default 8)'],
      ['filter', "'ladder' (24 dB, default), 'lp' / 'hp' / 'bp' / 'notch' (12 dB) or 'off'"],
      ['mono', 'force a mono (true) or stereo (false) output; default: stereo when any layer has unison > 1'],
      ['mods', 'array of `{ src: lfo1 | lfo2 | env | vel | key | rand, dst: cutoff | res | pitch | amp | pw | fm | drive, amount }` (cutoff in octaves, pitch in semitones)'],
      ['lfo1Shape / lfo2Shape', 'sine tri saw ramp square smooth sh'],
      ['subWave', "'sine' (default) or 'square' (the `sub` parameter's oscillator)"],
      [
        'glideMode',
        "'always' (default) or 'fingered', for a `glide` above 0 in mono and legato modes: 'always' glides into every note whose voice is still sounding, also one that starts in the release of the note before a rest; 'fingered' (the classic mono-synth legato glide) glides only into a note that starts while the note before is still held or touches it (overlapping notes, or a pattern made with `.legato()`), or that is slid with ~, and starts a note after a rest on its own pitch",
      ],
    ],
    presets: SYNTH_PRESETS,
    notes: [
      'Chords: `s.chords("Am | F")`, or notes in brackets `[A2,E3,A3]`. A slide `~` glides from the note right before it in `mode: \'mono\'` and `\'legato\'` (the lead presets); in the polyphonic default every note has its own voice and `~` does nothing.',
      "Glide and slides: in `mode: 'mono'` and `'legato'`, `glide` (seconds) is a portamento into every note whose voice is still sounding, so a lead with a little glide also scoops into a note that starts in the release of the note before a rest. `glideMode: 'fingered'` keeps the glide for notes played legato (a note that starts while the one before is still held, overlapping it or touching it, as in a pattern made with `.legato()`) and for slid notes (`~`, which glide for at least 60 ms), and starts every note after a rest on its own pitch. In `mode: 'legato'` notes that overlap are connected even with `glide: 0`: the envelopes are not retriggered and the pitch jumps, a legato without portamento (there is no `{leg}` articulation: overlap the notes with `.legato(-0.1)`, each note then lasts 0.1 beat into the next, or with `{ gate: 1.2 }` in `play`). Notes that merely touch (`.legato()` with no argument) retrigger the envelopes in `'legato'` mode, because the note before has just been released; `'mono'` mode retriggers them whatever the notes do (a slid note excepted).",
      'Attack click: `click` (0..1) adds a short burst of band-passed noise at the start of every new note, the hammer of a piano or the pick of a pluck. It is added after the filter and outside the amplitude envelope, so a dark patch or a slow attack keeps it. `clickDecay` is the time constant of its exponential envelope (the default 12 ms is gone after about 60 ms), `clickTone` the centre of its band-pass for a middle-C note (2500 Hz; the band is about an octave wide) and `clickKeytrack` how much that centre follows the pitch of the note (0.5: half an octave up for an octave up). It scales with the velocity, is a different burst for every note (seeded: a song always clicks the same way) and is not made again by a tied note (`~` in a mono or legato patch). At 1 it starts about as loud as the start of a plucked note, 0.1 to 0.3 is a subtle hammer, and a pad that swells in wants less. 0, the default, is off and changes nothing.',
    ],
  },
  {
    factory: 'sub',
    channel: 'sub',
    plays: 'notes',
    example: 's.sub(\'sub-sine\', { duck: 0.8 }).play(s.chords(\'Am | F | C | G\').roots({ low: 28 }), S.drop);',
    title: 'Sub bass',
    summary: 'A clean sine / triangle sub with optional harmonics and a pitch drop for 808 booms. Monophonic, with slides.',
    specs: SUB_SPECS,
    options: [],
    presets: SUB_PRESETS,
  },
  {
    factory: 'darkBass',
    channel: 'darkBass',
    plays: 'notes (mono)',
    example: 's.darkBass(\'darksynth-bass\', { duck: 0.8 }).play(s.notes(\'A1 A1 A1 A1 A1 A1 A1 A1 C2 C2 C2 C2 D2 D2 E2! E2\'), S.drop);',
    title: 'Darksynth bass',
    summary: 'Distorted rolling bass: a saw pair and a square into saturation, a resonant ladder filter that pops open on every note, a second saturation and a clean sub. The non-linear stages run at 2x oversampling.',
    specs: DARK_SPECS,
    options: [],
    presets: DARK_PRESETS,
    notes: ['Monophonic. `~` slides into the next note without retriggering the filter.'],
  },
  {
    factory: 'reese',
    channel: 'reese',
    plays: 'notes (mono)',
    example: 's.reese(\'reese\').play(s.notes(\'A1 - - - - - - - E1 - - - - - - -\'), S.drop);',
    title: 'Reese bass',
    summary: 'Detuned saws (three per side) that beat and swirl, a filter, saturation and a clean centred sub. Stereo.',
    specs: REESE_SPECS,
    options: [],
    presets: REESE_PRESETS,
    notes: [
      'For a rolling Goa / psytrance bass use the `rolling-bass` preset on `.xxx.xxx.xxx.xxx` with `duck: 1`: its notes are a sixteenth long. The other presets are made for held notes; on a sixteenth-note line their release (0.15 s) is longer than the step and the notes run into each other.',
      'It is stereo (`width` 0.8): a wide bass under a kick smears the low end, so keep `width` at 0.4 or less for a tight groove (`rolling-bass` does).',
    ],
  },
  {
    factory: 'growl',
    channel: 'growl',
    plays: 'notes (mono); held notes of a beat or more',
    example: 's.growl(\'dubstep-growl\').play(s.notes(\'A1:8 C2:8 | D2:8 A1:8\'), S.drop);\ns.growl({ preset: \'screech\', width: 0.7, pEnv: 12 }, { name: \'screecher\' }).play(s.notes(\'C3:8 E3:8 | G3:8 E3:8\'), S.drop); // wide above 200 Hz, a dive into every note',
    title: 'Growl / wobble bass',
    summary:
      'Dubstep bass: a saw pair and an FM oscillator through a wavefolder and saturation, two vowel (formant) band-pass filters and a 24 dB ladder, all moved by a tempo-synced LFO, plus a clean sub. Non-linear stages at 2x oversampling.',
    specs: GROWL_SPECS,
    options: [
      ['lfoShape', 'sine tri saw ramp square smooth sh'],
      ['lfoSync', "'note' (default: the wobble restarts at every note) or 'beat' (locked to the song's beat grid)"],
    ],
    presets: GROWL_PRESETS,
    notes: [
      'Play held notes of a beat or more. With `lfoSync: \'note\'` (the default) every note restarts the wobble, so a note shorter than one cycle never shows it: at `lfoRate` 1 that means notes shorter than a beat. For a rhythmic line of short notes use `lfoSync: \'beat\'`: the wobble then runs on the beat grid whatever the notes do, and the rests between notes cut it into pieces.',
      'Automate `lfoRate` (0.5 half notes, 1 quarters, 2 eighths, 4 sixteenths) for the classic speed-ups. Changing it while a note sounds bends the wobble\'s speed; the phase does not jump (put the change on a beat if you want it to line up).',
      'A note starts with the wobble at `lfoPhase` of its cycle: with a sine at 0 the filter is half open and opening; `lfoPhase` 0.75 starts closed and opens (the classic "wub" attack), 0.25 starts open and closes.',
      'The growl has a sub of its own (`sub`, 0.5). When you play a separate `s.sub` under it, set `sub: 0` on the growl (and `hp: 60` in its strip) so the two do not add up and beat. Its sweet spot is F1 to A2 (the `screech` preset: C3 to C4).',
      'Stereo: give the growl a `width` (0..1) in its options or preset, and it becomes a stereo source whose mono sum and low end are the growl itself: above `widthFreq` (200 Hz) it gets a decorrelated side signal, L = growl + side and R = growl - side. At width 1 the side is 4.4 dB under the mid above `widthFreq` (a supersaw chord is at about -2 dB), 0.5 is 6 dB less, and below `widthFreq` the side falls away at 48 dB per octave (the correlation below 120 Hz is 1.000). Any value counts, `width: 0` too, which is the mono growl on both sides, bit for bit. A growl built without a width stays mono, exactly as before, and automating `width` on it is an error that says so. Automate `width` from 0 to 1 over a build; a stereo growl costs about 0.6 ms per second more. The strip pans a stereo source with its balance law, so keep a wide growl at the centre.',
      'A pitch dive: `pEnv` (up to 24 semitones either way) starts every new note that far above its pitch (below it, for a negative value) and settles into it within `pEnvTime` seconds, fast at first. The offset falls exponentially in semitones, half of it is gone after a seventh of the time and it is exactly gone when the time is up (a total, like the sidechain\'s `release`, not the time constant of the synth\'s and the sub\'s `pEnvTime`). `pEnv: 12, pEnvTime: 0.08` is the classic dive from an octave up in 80 ms. The growl\'s own sub dives with the rest, so the two never beat; a tied (`~`) note is not dived again, a note after a rest or a plain next note is. 0, the default, is off and changes nothing; automate `pEnv` to open a build with dives.',
    ],
  },
  {
    factory: 'acid',
    channel: 'acid',
    plays: 'notes (mono) with `!` and `~`',
    example: 's.acid(\'acid-303\').play(s.notes(\'A1 . A1 A2! . A1 . A1 C2~ . A1 A1 E2! . G1 A1~\'), S.drop); // ~ glides INTO C2 from the A1 right before it, and into the last A1 from G1',
    title: 'Acid bass (TB-303 style)',
    summary: 'A sawtooth / square into a resonant ladder filter (taken at the 18 dB point) with a decaying envelope, accents and slides, then overdrive.',
    specs: ACID_SPECS,
    options: [],
    presets: ACID_PRESETS,
    notes: [
      '`!` accents a note (louder, bigger sweep, builds up on consecutive accents). Automate `cutoff` upward over a build.',
      '`~` goes on the note you glide **into**, and that note must follow another note directly: `A1 C2~` glides from A1 up to C2 without retriggering (the filter envelope keeps running). After a rest (`A1 . C2~`) there is nothing to glide from: the mark does nothing and the arrangement listing says `slide(not tied)`.',
    ],
  },
  {
    factory: 'riser',
    channel: 'riser',
    plays: 'one hit whose length is the sweep',
    example: 's.riser(\'riser\').hit(S.drop.bar - 4, \'\', 1, 0, 16); // 16 beats: four bars of sweep',
    title: 'Riser / downlifter / whoosh',
    summary: 'Swept noise plus a rising (or falling) pitched tone. The length of the note or hit is the length of the sweep.',
    specs: RISER_SPECS,
    options: [['direction', "'up' (riser), 'down' (downlifter) or 'swell' (whoosh); presets set it"]],
    presets: RISER_PRESETS,
    notes: ['`riser.hit(bar, "", vel, 0, beats)` plays a sweep of `beats` beats; a note pattern works too (`s.notes("A3:16")` = one bar).'],
  },
  {
    factory: 'impact',
    channel: 'impact',
    plays: 'one hit',
    example: 's.impact(\'impact-deep\').hit(S.drop.bar, \'\', 1);',
    title: 'Impact',
    summary: 'A pitch-dropping sub boom, a low thump, a crack and a rumbling tail.',
    specs: IMPACT_SPECS,
    options: [],
    presets: IMPACT_PRESETS,
  },
  {
    factory: 'zap',
    channel: 'zap',
    plays: 'one hit',
    example: 's.zap(\'zap-fm\').hit(S.drop.bar - 0.25, \'\', 1);',
    title: 'Zap / siren',
    summary: 'Falling lasers, FM zaps, long pitch falls and sirens.',
    specs: ZAP_SPECS,
    options: [['wave', "'saw' (default), 'sine' or 'square'"]],
    presets: ZAP_PRESETS,
  },
  {
    factory: 'guitar',
    channel: 'guitar',
    plays: 'notes and chords (power chords, open chords)',
    example: 's.guitar(\'punk-guitar\').play(s.notes(\'[A2,E3,A3]{pm}:2 [A2,E3,A3]{pm}:2 [C3,G3,C4]!:4 [A2,E3,A3]:8\'), S.drop);',
    title: 'Electric guitar',
    summary:
      'Plucked-string waveguides (extended Karplus-Strong with pick position, a pickup comb, damping and palm muting), strummed chords, into an amp (noise gate, tight filter, screamer boost, three asymmetric gain stages at 2x oversampling, tone stack, sagging power amp) and a cabinet. Two takes, double-tracked hard left and right, by default.',
    specs: GUITAR_SPECS,
    options: [
      ['takes', '1 = one guitar (mono), 2 = a double-tracked pair hard left and right (default, stereo)'],
      ['cab', "'4x12' (default), '2x12', '1x12' or 'none'"],
      ['voices', 'strings that can sound at once per take (default 8)'],
      ['pan', 'default channel pan for a single take (the presets punk-guitar-L / -R use -1 / 1)'],
    ],
    presets: GUITAR_PRESETS,
    notes: [
      'Notes are MIDI pitches: a power chord is `[A2,E3,A3]` (or `guitarChord("A5")`), an open chord `guitarChord("Em")`. The strings of a chord start `strum` ms apart, low to high (high to low with `{up}`).',
      'Articulations: `{pm}` palm mute, `{ring}` let ring, `?` dead / ghost note, `!` accent, `~` slide up into the note, `{up}` up-stroke.',
    ],
  },
  {
    factory: 'bassGuitar',
    channel: 'bass',
    plays: 'notes (mono)',
    example: 's.bassGuitar(\'punk-bass\').play(s.notes(\'A1 A1 A1 A1 A1 A1 A1 A1 C2 C2 D2 D2 E2 E2 E2 E2\'), S.drop);',
    title: 'Bass guitar',
    summary: 'A plucked-string model (picked or fingered) through a bass amp with compression, overdrive and an 8x10 cabinet. Effectively monophonic.',
    specs: BASSG_SPECS,
    options: [['cab', "'bass-8x10' (default), 'bass-1x15' or 'none'"]],
    presets: BASSG_PRESETS,
    notes: ['`{pm}` palm mute, `?` ghost note, `~` slide, `{ring}` let ring.'],
  },
  {
    factory: 'voice',
    channel: 'voice',
    plays: 'notes and chords; a vowel per note with `{oo}` `{oh}` `{ah}` `{eh}` `{ee}` `{mm}`',
    example: 's.voice(\'choir-aah\', { reverb: 0.35 }).play(s.chords(\'Am | F\', { octave: 3, lead: true }), S.drop);\ns.voice(\'vocal-chop\', { delay: 0.25 }).play(s.notes(\'C5{ah} . E5{oh} G5{ee} . . C5{ah} . A4{eh} . . . . . . .\'), S.drop); // a syllable per note',
    title: 'Voice',
    summary:
      'Wordless singers: a formant singing synthesiser (vowels, not words). Per singer a band-limited glottal pulse train with vibrato, drift, jitter, shimmer and a scoop, summed per note, a spectral tilt (`tension`), aspiration, an onset (soft, a breath, or a hard burst), and five parallel formant resonators from the standard singing-voice tables for four voice types and five vowels, plus a hum. Choirs of up to eight singers a note, a soloist with glide, vocal chops, gang shouts, a robot, overtone singing.',
    specs: VOICE_SPECS,
    options: [
      ['singers', 'singers per note, 1-8 (default 1): an ensemble, spread by `ensemble` (detune), `spread` (stereo) and `scatter` (late starts)'],
      ['voiceType', "'soprano' (sings C4-C6), 'alto' (F3-F5, the default), 'tenor' (C3-A4) or 'bass' (E2-E4): the formant table, the size of the singers"],
      ['mode', "'poly' (choirs, the default), 'mono' or 'legato' (a soloist: one note at a time, `glide`, a slide `~` ties without a new onset)"],
      ['onset', "'soft' (default: the voicing fades in over 25 ms), 'h' (40-80 ms of breath before the voice) or 'hard' (a short burst through the formants, a \"t\" or \"d\": a short note reads as a syllable)"],
      ['voices', 'polyphony in poly mode (default 8)'],
    ],
    presets: VOICE_PRESETS,
    notes: [
      'Vowels, not words. `vowel` runs 0..4 over oo, oh, ah, eh, ee (back to front: a sweep is one movement of the mouth) and interpolates between them; automate it for a vowel that moves, or give a note its own with `{oo}` `{oh}` `{ah}` `{eh}` `{ee}`, and `{mm}` for a hum (the mouth closed). `C5{ah} . E5{oh} G5{ee}` is how a syllable per note is written. A note has one vowel; `{ah}` on a note that had another replaces it.',
      '`vowelEnv` (vowel steps) and `vowelTime` (s) move the vowel at the start of every note: `vowelEnv: 2` starts two steps towards ee and glides back to the note\'s vowel, the "wah" of a chop (the `vocal-chop` preset: ee to ah in 40 ms). `vowelLfo` (steps) and `vowelRate` (cycles per beat) make a pad talk.',
      '`!` sings louder and more pressed, `?` breathier and quiet. In `mode: \'legato\'` (the `vox-lead`, `vox-breathy` and `whoa` presets) `~` on a note that follows another directly glides into it without a new onset or scoop, and the vowel glides too; in the poly default every note is its own.',
      '`human` (0..1) scales everything random: 0 is a machine (the `robot` preset). Overtone singing: `whistle` 1 puts one very narrow resonance on harmonic `overtone` (4..16) of a drone (the `throat` preset); automate `overtone` in steps (`[[bar, 8, \'step\'], ...]`) to play the whistle tune.',
    ],
  },
  {
    factory: 'brass',
    channel: 'brass',
    plays: 'notes and chords; `{fall}` and `{doit}` at the end of a note',
    example: 's.brass(\'horn-section\', { reverb: 0.15 }).play(s.notes(\'. . A4! . . . A4 . C5{fall} - . . . . . .\'), S.drop); // a riff that ends in a fall\ns.brass(\'muted-trumpet\', { reverb: 0.3, delay: 0.15 }).play(s.notes(\'A4 - - - C5~ - - - E5 - - - D5 - - -\'), S.drop);',
    title: 'Brass',
    summary:
      'Trumpets, trombones, french horns and a tuba, alone and in sections: FM brass in the classic way, a carrier and a modulator at the same frequency (the modulator with a little feedback of its own), the index following the loudness of every note so that a note is brighter exactly when it is louder, with an overshoot at the attack (the "blat"). Per player a lip scoop, a late vibrato, drift, detune, a late start and a place in the stereo field; up to six players a note and octave layers (`octaves: [0, -12]`); then the bell, the register\'s low-pass and a mute (cup, harmon, or a plunger that says "wah").',
    specs: BRASS_SPECS,
    options: [
      ['horn', "'trumpet' (default), 'trombone', 'french' (the french horn) or 'tuba': the bell's resonance, the register's low-pass, the attack when the options give none, the breath"],
      ['players', 'players per note, 1-6 (default 1): a section, spread by `ensemble` (detune), `spread` (stereo) and `scatter` (late starts)'],
      ['octaves', 'semitone offsets every note is layered at, up to four (default `[0]`): `[0, -12]` is trumpets with trombones an octave under them. The layers share the note\'s loudness (with two, each sounds 3 to 4.5 dB under itself alone), a layer below is a little darker, and the harmony check sees every layer'],
      ['mute', "'open' (default), 'cup' (soft, dull), 'harmon' (thin, nasal, close: the noir trumpet) or 'plunger' (with `wah`)"],
      ['mode', "'poly' (sections and chords, the default), 'mono' or 'legato' (a soloist: one note at a time, `glide`, `~` slurs without a new attack)"],
      ['voices', 'polyphony in poly mode (default 8)'],
    ],
    presets: BRASS_PRESETS,
    notes: [
      '`!` an accent, sforzando: louder, much brighter, a harder attack. `?` a ghost, soft and dull. `{stac}` (or `\'`) short: at most 0.1 s. `{fall}` makes a note fall away in pitch at its end as it fades (`fallDepth` semitones, default 7, over `fallTime` s, default 0.25: the horn section\'s fall), `{doit}` the same upwards; the fall sounds after the note\'s written end, in the rest that follows it.',
      'In `mode: \'legato\'` (the `trumpet`, `muted-trumpet`, `trombone`, `french-horn` and `plunger-trumpet` presets) `~` on a note that follows another directly slurs into it: no new attack, no blat, no scoop, a glide of `glide` s (at least 60 ms; the trombone\'s is 0.18 s). In the poly default every note is tongued.',
      '`bright` scales the FM index (0 a sine, 2 blaring); velocity raises both the level and the index, so `@0.4` is soft and dark, `@1` loud and brassy. `human` (0..1) scales everything random; 0 is a machine.',
      'The plunger: `mute: \'plunger\'` with `wah` 0 (closed, dark) to 1 (open). Automate `wah` (set `wahLfo: 0` first), or leave the `plunger-trumpet` preset\'s LFO (a wah every two beats, `wahRate` in cycles per beat).',
    ],
  },
  {
    factory: 'flute',
    channel: 'flute',
    plays: 'one line (`voices` 2-4: chords); `~` slurs, every other note is tongued',
    example: 's.flute(\'bansuri\', { reverb: 0.3, delay: 0.15 }).play(s.notes(\'A4 - - - C5~ - - - E5 - D5~ - C5 - . .\'), S.drop); // the slurs glide, the rest are tongued\ns.flute(\'tin-whistle\', { reverb: 0.15 }).play(s.notes(\'D6 - F#6 - A6 - D7 - E6 D6~ - - B5 - A5 -\', { res: 8 }), S.drop); // eighths at res 8; E6 is a cut, a 32nd slurred into D6',
    title: 'Flute',
    summary:
      'Flutes of several countries: a shakuhachi, a bansuri, a pan flute, a ney, a tin whistle, a concert flute, an ocarina. A tone of eight harmonics (from pure to reedy with `tone`, the even ones weakened by `hollow`) that brightens with the breath pressure, breath noise that follows the pitch, and the chiff of a tongued note: a burst of breath, an overshoot of pitch and brightness, on an accent a moment of the octave. A slur (`~`) glides without any of it.',
    specs: FLUTE_SPECS,
    options: [['voices', '1 (the default): one line, a new note stops the one before and `~` slurs; 2-4: that many pipes, for chords and duets (every note tongued, `~` ignored)']],
    presets: FLUTE_PRESETS,
    notes: [
      'Tonguing and slurs are the flute\'s whole expression. Every note is tongued (its chiff, its `scoop`, and when it follows a sounding note a short dip of the air) unless it carries `~` and follows the note before directly: then it is slurred, gliding to its pitch in `glide` s with no chiff and no new attack (the vibrato goes on). Ornaments (cuts, taps, the bansuri\'s slides) are short grace notes slurred into the main note.',
      '`!` a hard, breathy attack: twice the chiff, a burst of breath, a moment of the overblown octave, a quicker attack. `?` half breath: quieter and purer, with as much breath as a full note. `{stac}` (or `\'`) short: at most 0.1 s, with a release of at most 0.04 s.',
      'Velocity is breath pressure: it raises the level and the brightness together (`@0.4` soft and nearly pure, `@1` bright, near overblowing). `human` (0..1) scales everything random (the vibrato\'s irregularity, a slow drift, the scoops); 0 is a machine.',
      'Mono: the channel strip pans it (`pan` in the mix options).',
    ],
  },
  {
    factory: 'pluck',
    channel: 'pluck',
    plays: 'notes and chords (strummed); the mono presets (sitar, oud) single lines with `~` glides',
    example: 's.pluck(\'koto\', { reverb: 0.2 }).play(s.notes(\'A3 C4 E4 . A4:2 G4 E4 D4:4 [A3,E4]:4\'), S.drop);',
    title: 'Plucked and hammered strings',
    summary:
      'Plucked and hammered strings: sitar, koto, shamisen, oud, bouzouki, mandolin, banjo, harp, nylon and steel-string acoustic guitars, pizzicato strings, santoor and cimbalom. Each note is a course of one to three waveguide strings (the engine\'s string, read as the force on the bridge), plucked or struck, with a buzzing bridge (the sitar\'s jawari), sympathetic strings tuned to the song\'s scale, a body (a few resonances and a short tail) and a thump of the hand or the plectrum.',
    specs: PLUCK_SPECS,
    options: [
      ['course', "strings per note: 'single' (default), 'double' (two in unison, `courseDetune` apart: oud, bouzouki, mandolin), 'octave' (a pair an octave apart; the harmony check hears both), 'triple' (three: santoor, cimbalom, a pizzicato section)"],
      ['strike', "'pluck' (default) or 'hammer' (the dulcimers: a short pulse whose width is the hammer's contact time)"],
      ['body', `'none' (default), ${(Object.keys(PLUCK_BODIES) as (keyof typeof PLUCK_BODIES)[]).filter((b) => b !== 'none').map((b) => `'${b}' (${PLUCK_BODIES[b].doc}: ${PLUCK_BODIES[b].res.map((r) => r[0]).join(', ')} Hz)`).join(', ')}`],
      ['mode', "'poly' (default: chords, every note its own course) or 'mono' (one string re-fretted: a `~` glides along it without a new pluck, for `glide` s)"],
      ['ring', 'true: the end of a note does not damp the string (a harp, a santoor); `{ring}` does it for one note'],
      ['tuning', 'the sympathetic strings\' notes, 1 to 16 (`[\'D3\', \'A3\', ...]` or MIDI numbers); default: 8 notes of the song\'s scale (`s.key`; C major without one) spread over C3 to C5'],
      ['voices', 'courses that can sound at once in poly mode (default 12; the harp preset 16)'],
    ],
    presets: PLUCK_PRESETS,
    notes: [
      'Articulations: `{pm}` damped with the palm (short and dull), `{ring}` rings on after the note, `?` ghost, `!` a hard pluck (louder and brighter), `{up}` an up-strum (high to low), `~`: in mono mode a glide along the string from the note before (no new pluck; it must follow that note directly), in poly mode a scoop up from a semitone below.',
      'A repeated note is the same string plucked again: the old one stops (in 25 ms) and the new one starts, so tremolo is written as repeated notes (`A4 A4 A4 A4`). `bend` (automate it) bends every sounding string; `vibDepth` adds a finger vibrato to held notes.',
    ],
  },
  {
    factory: 'piano',
    channel: 'piano',
    plays: 'notes and chords, 16 keys at once; the sustain pedal as automation of `pedal`',
    example: 's.piano(\'grand\', { reverb: 0.25 }).play(s.notes(\'[A2,E3]:2 A3:2 C4:2 E4:2 [F2,C3]:2 A3:2 C4:2 F4:2 | [C3,G3]:2 G3:2 C4:2 E4:2 [G2,D3]:2 G3:2 B3:2 D4:2\'), S.drop);',
    title: 'Piano',
    summary:
      'A piano with strings and a hammer: a concert grand, an upright, a felt piano, a saloon piano and an electric grand. Every key is two (below C3) or three stiff strings, a cent or two apart and coupled at the bridge (a quick first decay, a long quiet aftersound and slow beating), struck by a felt hammer that gets brighter the harder it is struck; dampers, a sustain pedal with the other strings answering, a soundboard (or pickups) and a stereo picture as the player hears it.',
    specs: PIANO_SPECS,
    options: [
      ['strings', 'strings per key, 1, 2 or 3, for every key (default: two below C3, three from C3 up, a few tenths of a cent to two cents apart: `detune`)'],
      ['board', `what the strings drive: ${(Object.keys(PIANO_BOARDS) as (keyof typeof PIANO_BOARDS)[]).map((b) => `'${b}' (${PIANO_BOARDS[b].doc}: ${PIANO_BOARDS[b].res.map((r) => r[0]).join(', ')} Hz)`).join(', ')}`],
    ],
    presets: PIANO_PRESETS,
    notes: [
      'Velocity is the expression: harder is louder and brighter. `!` a hard strike (a harder felt too), `?` a ghost, `{stac}` short (the key comes up after at most 0.12 s), `{ring}` rings on after the note ends as if the pedal were down for that key alone. `~` means nothing (a piano cannot slide).',
      'The sustain pedal is the parameter `pedal` (0 up, 1 down): automate it with steps, down just after each chord and up just before the next, `pno.auto(\'pedal\', [[8, 1, \'step\'], [9.95, 0, \'step\'], [10, 1, \'step\']])`. A key struck again while it sounds is struck again (the new strike goes on top of the old one), so repeated notes are written as repeated notes.',
    ],
  },
  {
    factory: 'worldKit',
    channel: 'world',
    plays: 'drum lanes (`s.drums`); the preset is the kit and names the parts',
    example: 's.worldKit(\'taiko\', { reverb: 0.25 }).play(s.drums({ odaiko: \'X.......X.....x.\', chu: \'..x.x.x...x.x.x.\', shime: \'x.x.x.x.x.x.x.x.\', ka: \'...x...x...x...r\' }), S.drop);',
    title: 'World percussion',
    summary:
      'Drums and struck things from outside the drum kit, seven kits chosen by the preset: taiko, tabla, darbuka, orchestral (kettledrums, bass drum, tam-tam, crash cymbals, snare), crowd (clapping, stomping, snapping), temple (singing bowl, bell, gong, wooden fish, finger cymbals) and metal (scrap). Every part is a recipe of a few modes, a noise part and a strike: a resonator that rings on and is struck again, brighter the harder it is struck; membranes relax in pitch after the blow, the tabla\'s `ge` is bent up by the heel; the long ringing metal is rendered once per track. It does not key the sidechain unless the mix says `key: true` (then only its low parts do: `odaiko`, `ge`, `doum`, `timpLo`, `granCassa`, `stomp`, `bell`, `sheet`, `hammer`).',
    specs: WORLD_SPECS,
    options: [
      ['<part>.gain, .pan, .tune, .decay', 'parameters of every part (automatable, and usable as options): its level in the kit (dB, -60 .. 12), its position (-1 .. 1), its tuning (semitones, -12 .. 12, on top of its note) and a multiplier of its ring (0.25 .. 2; the parts played from a buffer only get shorter): `odaiko.tune`, `na.gain`, `tamtam.decay`'],
      ['players', 'taiko only: 1 to 4 players (default 1); the others strike every hit 3 to 16 ms after the first, each on their own drum a few cents apart, spread across the stage'],
      ['tune', 'tabla only: the note of the small drum (`na`, `tin`, `tun` and `te` sound it), a name or a MIDI number, C3 .. C5; default the key\'s tonic between G3 and F#4 (C4 without a key)'],
      ['timpLoNote, timpHiNote', 'orchestral only: the kettledrums\' notes, A1 .. C4 and A1 .. E4; default the key\'s tonic between C2 and B2, and the fifth above it'],
      ['people', 'crowd only: 4 to 24 people (default 12): the clap and the snap are that many pairs of hands, the stomp that many pairs of feet'],
      ['bowlNote', 'temple only: the singing bowl\'s note, C3 .. C6; default the key\'s tonic between G3 and F#4'],
      ['pipeNote', 'metal only: the pipe\'s note, C3 .. C7; default the key\'s tonic between G4 and F#5'],
    ],
    presets: WORLD_PRESETS,
    notes: [
      'Parts: taiko `odaiko` `chu` `shime` `ka` `clack`; tabla `ge` `ka` `na` `tin` `tun` `te`; darbuka `doum` `tek` `ka` `slap` `roll`; orchestral `timpLo` `timpHi` `granCassa` `tamtam` `piatti` `snare`; crowd `clap` `stomp` `snap`; temple `bowl` `bell` `gong` `mokugyo` `chime`; metal `anvil` `pipe` `sheet` `chain` `clank` `hammer`. A lane that names a part of another kit is an error that lists the kit\'s parts.',
      'Hit characters: `x` normal, `X` accent, `g` ghost, digits 1-9 velocity; `m` muted (a hand on the head, the gong choked: the part rings a fifth as long, until its next stroke; the crowd\'s hands cupped and together, the chain on a cloth), `f` a flam (a soft grace stroke, then the stroke 20 ms later), `r` the part\'s other stroke: the rim of `odaiko`, `chu` and `shime`, the centre of the kettledrums, a rim shot on the `snare`, `ge` without the heel (no bend).',
      'Velocity is level and brightness: a stroke at 1 is 14 to 21 dB louder than one at 0.3 (33 dB for the crowd\'s hands) and brighter (its spectral centroid over the first 150 ms 1.15 to 5.5 times higher). A note pattern on the kit plays the parts in order from C2 (36 the first part, 37 the second ...).',
    ],
  },
];

export interface FxDoc {
  name: string;
  /** A runnable example (uses `s`, `S` and `fx`; the tests execute every one). */
  example: string;
  summary: string;
  specs: ParamSpecs;
  options: [string, string][];
}

export const FX_CATALOG: FxDoc[] = [
  {
    name: 'drive',
    example: 's.darkBass(\'darksynth-bass\', { fx: [fx.drive({ mode: \'tube\', drive: 14 })] }).play(s.notes(\'A1:8 C2:8\'), S.drop);',
    summary: 'Waveshaper with 2x oversampling: soft (tanh), tube (asymmetric), hard clip or wavefolder, with tone and level. `fx.drive({ mode: "tube", drive: 14 })`.',
    specs: DRIVE_SPECS,
    options: [
      ['mode', "'soft' (default), 'tube', 'hard' or 'fold'"],
      ['oversample', 'false turns the 2x oversampling off (cheaper, a bit grittier)'],
    ],
  },
  {
    name: 'chorus',
    example: 's.synth(\'supersaw-pad\', { fx: [fx.chorus({ rate: 0.4, depth: 5 })] }).play(s.chords(\'Am\', { octave: 3 }), S.drop);',
    summary: 'Stereo chorus / flanger: modulated delay taps, a different modulation phase per side. Widens mono sources. `fx.chorus({ rate: 0.4, depth: 5 })`.',
    specs: CHORUS_SPECS,
    options: [['voices', 'delay taps per side (1-4, default 3)']],
  },
  {
    name: 'phaser',
    example: 's.synth(\'warm-pad\', { fx: [fx.phaser({ stages: 6, rate: 0.2 })] }).play(s.chords(\'Am\', { octave: 3 }), S.drop);',
    summary: 'All-pass phaser with feedback, offset sweeps per side. `fx.phaser({ stages: 6, rate: 0.2 })`.',
    specs: PHASER_SPECS,
    options: [['stages', 'all-pass stages per side (2-12, default 6)']],
  },
  {
    name: 'crusher',
    example: 's.synth(\'square-lead\', { fx: [fx.crusher({ bits: 8, rate: 4 })] }).play(s.notes(\'A4:8 E5:8\'), S.drop);',
    summary: 'Bit depth and sample-rate reduction (lo-fi, 8-bit). `fx.crusher({ bits: 8, rate: 4 })`.',
    specs: CRUSH_SPECS,
    options: [],
  },
  {
    name: 'widener',
    example: 's.synth(\'supersaw-pad\', { fx: [fx.widener({ width: 1.5 })] }).play(s.chords(\'Am\', { octave: 3 }), S.drop);',
    summary: 'Mid/side stereo width with a mono-below corner that keeps the lows centred. `fx.widener({ width: 1.5 })`.',
    specs: WIDEN_SPECS,
    options: [],
  },
  {
    name: 'gate',
    example: 's.synth(\'supersaw-pad\', { fx: [fx.gate({ pattern: \'x.xx.x.x\', res: 4 })] }).play(s.chords(\'Am\', { octave: 3 }), S.drop);',
    summary: 'Rhythmic (trance) gate locked to the song position: a step pattern chops the channel. `fx.gate({ pattern: "x.xx.x.x", res: 4 })`.',
    specs: GATE_SPECS,
    options: [
      ['pattern', "required: one character per step: 'x' open, '.' (or '-' or '0') closed, digits 1-9 partial (9 almost open); spaces and | are ignored. The pattern repeats on its own length, counted from the start of the song, so 16 steps at the default resolution is one bar and 8 steps is two beats"],
      ['res', 'steps per beat (4 = sixteenths, the default)'],
    ],
  },
  {
    name: 'pump',
    example: 's.synth(\'supersaw-chord\', { fx: [fx.pump({ pattern: \'x...x...x...x...\', depth: 0.8, release: 0.3 })] }).play(s.chords(\'Am | F\', { octave: 3 }), S.drop);',
    summary:
      'A tempo-locked pump on one channel: a duck with the shape of the sidechain (attack, hold, release, curve) that starts on the steps of a pattern instead of on the kick, so chords can pump on their own rhythm while the sub follows the kick. `fx.pump({ pattern: "x...x...x...x...", depth: 0.8 })`.',
    specs: PUMP_SPECS,
    options: [
      [
        'pattern',
        "one character per step: 'x' (or 'X') a full duck, '.' (or '-' or '0') none, digits 1-9 a duck of that part of the depth (9 = full); spaces and bar lines are ignored. The default is a duck on every beat of a 4/4 bar, 'x...x...x...x...'. Like the gate it repeats on its own length, counted from the start of the song, so 16 steps at the default resolution is one bar, and a pattern written as two bars is 32 steps",
      ],
      ['res', 'steps per beat (4 = sixteenths, the default)'],
    ],
  },
  {
    name: 'filter',
    example: 's.synth(\'saw-lead\', { fx: [fx.filter({ mode: \'lp\', cutoff: 800, lfoRate: 0.5, lfoDepth: 2 })] }).play(s.notes(\'A3:8 E3:8\'), S.drop);',
    summary: 'Low-pass / high-pass / band-pass / notch with a tempo-locked LFO for sweeps and wobbles. `fx.filter({ mode: "lp", cutoff: 800, lfoRate: 0.5, lfoDepth: 2 })`.',
    specs: FILTER_SPECS,
    options: [
      ['mode', "'lp' (default), 'hp', 'bp' or 'notch'"],
      ['shape', "LFO shape: 'sine' (default), 'tri', 'saw', 'ramp' or 'square'"],
    ],
  },
  {
    name: 'delay',
    example: 's.synth(\'pluck\', { fx: [fx.delay({ time: \'1/8.\', feedback: 0.4 })] }).play(s.notes(\'A4 . . . . . . . E5 . . . . . . .\'), S.drop);',
    summary: 'Tempo-synced ping-pong delay as an insert (the song-wide delay is a send: see Sends). `fx.delay({ time: 0.75, feedback: 0.4 })`.',
    specs: DELAY_SPECS,
    options: [['time', "also accepts a note division such as '1/8.' or '1/4t'"]],
  },
  {
    name: 'reverb',
    example: 's.snare(\'darksynth-snare\', { fx: [fx.reverb({ gated: true })] }).play(s.hits(\'....X.......X...\'), S.drop);',
    summary: 'Reverb as an insert, or the 80s gated reverb. `fx.reverb({ gated: true })` on a snare is the classic big snare.',
    specs: REVERB_FX_SPECS,
    options: [['gated', 'true: the tail is cut off by a gate keyed from the dry signal']],
  },
  {
    name: 'amp',
    example: 's.synth(\'saw-lead\', { fx: [fx.amp({ gain: 0.8, cab: \'4x12\' })] }).play(s.notes(\'A3:8 E3:8\'), S.drop);',
    summary: 'The guitar amp and cabinet on any channel (a synth lead, a bass, a drum loop). `fx.amp({ gain: 0.8, cab: "4x12" })`.',
    specs: AMP_SPECS,
    options: [['cab', "'4x12' (default), '2x12', '1x12', 'bass-8x10', 'bass-1x15' or 'none'"]],
  },
];

export interface MixerDoc {
  id: string;
  title: string;
  path: string;
  specs: ParamSpecs;
}

export const MIXER_CATALOG: MixerDoc[] = [
  { id: 'strip', title: 'Channel strip', path: '`<channel>.mix.<param>`, e.g. `bass.mix.gain`', specs: STRIP_SPECS },
  { id: 'master', title: 'Master', path: '`master.<param>`', specs: MASTER_SPECS },
  { id: 'reverb', title: 'Shared reverb', path: '`reverb.<param>`', specs: REVERB_RETURN_SPECS },
  { id: 'delay', title: 'Shared delay', path: '`delay.<param>`', specs: DELAY_RETURN_SPECS },
  { id: 'duck', title: 'Sidechain', path: '`duck.<param>`', specs: DUCK_SPECS },
];

// ── markdown helpers ─────────────────────────────────────────────────────────

const fmt = (x: number): string => (Number.isInteger(x) ? String(x) : String(Number(x.toPrecision(4))));

/** Markdown table of a parameter set: name, default, range, unit, what it does. */
export function specTable(specs: ParamSpecs): string {
  const rows = Object.entries(specs).map(([k, v]) => `| \`${k}\` | ${fmt(v.default)} | ${fmt(v.min)} .. ${fmt(v.max)} | ${v.unit ?? ''} | ${v.doc.replace(/\|/g, '/')} |`);
  return ['| parameter | default | range | unit | what it does |', '|---|---|---|---|---|', ...rows].join('\n');
}

/** The settings a preset changes from the instrument's defaults, as short text (the calibration trim `level` is left out). */
export function presetSettings(opts: Record<string, unknown>): string {
  const parts: string[] = [];
  for (const [k, v] of Object.entries(opts)) {
    if (k === 'level') continue;
    if (k === 'layers' && Array.isArray(v)) {
      parts.push(`layers ${v.map((l: { wave?: string; unison?: number; octave?: number }) => `${l.wave ?? '?'}${l.unison && l.unison > 1 ? `x${l.unison}` : ''}${l.octave ? `(${l.octave > 0 ? '+' : ''}${l.octave} oct)` : ''}`).join(' + ')}`);
    } else if (Array.isArray(v)) parts.push(`${k} (${v.length})`);
    else if (v !== null && typeof v === 'object') parts.push(`${k} {...}`);
    else parts.push(`${k} ${typeof v === 'number' ? fmt(v) : String(v)}`);
  }
  return parts.join(', ');
}

export function presetTable(presets: Record<string, PresetDef>): string {
  const rows = Object.entries(presets).map(([k, v]) => `| \`${k}\` | ${v.doc.replace(/\|/g, '/')} | ${presetSettings(v.opts).replace(/\|/g, '/')} |`);
  return ['| preset | what it is for | its settings (the rest are the defaults) |', '|---|---|---|', ...rows].join('\n');
}

export function optionTable(options: [string, string][]): string {
  const rows = options.map(([k, v]) => `| \`${k}\` | ${v.replace(/\|/g, '/')} |`);
  return ['| option | meaning |', '|---|---|', ...rows].join('\n');
}

/** The generated README section of one instrument (heading excluded). */
export function instrumentSection(d: InstrumentDoc): string {
  const out: string[] = [d.summary, ''];
  if (d.parts) out.push(`Parts: ${d.parts.map((p) => `\`${p}\``).join(', ')}.`, '');
  out.push('Example (`S.drop` is a section declared with `s.sections({ ... })`):', '', '```ts', d.example, '```', '');
  if (d.notes) out.push(...d.notes.map((n) => `- ${n}`), '');
  if (d.options.length) out.push(optionTable(d.options), '');
  if (Object.keys(d.specs).length) out.push('Parameters (all automatable; also usable as options):', '', specTable(d.specs), '');
  if (Object.keys(d.presets).length) out.push('Presets:', '', presetTable(d.presets), '');
  return out.join('\n').trimEnd();
}

export function describe(): { instruments: string[]; mixer: string[] } {
  return { instruments: CATALOG.map((c) => c.factory), mixer: MIXER_CATALOG.map((m) => m.id) };
}

// ── README generation ────────────────────────────────────────────────────────

/** The sources the README embeds: `example` is the worked example track, `custom` the custom instrument and effect. */
export type ReadmeSources = Record<string, string>;

/** The first sentence of a summary (up to a full stop followed by a space or the end), with its full stop. */
export function firstSentence(text: string): string {
  const m = /^[\s\S]*?[.!?](?=\s|$)/.exec(text);
  return m ? m[0] : text;
}

/** The generated section for one `<!-- gen:kind:id -->` marker. */
function generated(kind: string, id: string | undefined, sources: ReadmeSources): string {
  switch (kind) {
    case 'instrument': {
      const d = CATALOG.find((c) => c.factory === id);
      if (!d) throw new Error(`README marker: no instrument "${id}"`);
      return instrumentSection(d);
    }
    case 'fx': {
      const d = FX_CATALOG.find((c) => c.name === id);
      if (!d) throw new Error(`README marker: no effect "${id}"`);
      return [d.summary, '', 'Example:', '', '```ts', d.example, '```', '', ...(d.options.length ? [optionTable(d.options), ''] : []), specTable(d.specs)].join('\n');
    }
    case 'mixer': {
      const d = MIXER_CATALOG.find((c) => c.id === id);
      if (!d) throw new Error(`README marker: no mixer section "${id}"`);
      return [`Automation path: ${d.path}.`, '', specTable(d.specs)].join('\n');
    }
    case 'instruments':
      return ['| factory | channel name | you write | what it is |', '|---|---|---|---|', ...CATALOG.map((c) => `| \`s.${c.factory}(...)\` | \`${c.channel}\` | ${c.plays} | ${firstSentence(c.summary).replace(/\|/g, '/')} |`)].join('\n');
    case 'example':
    case 'file': {
      const key = kind === 'example' ? 'example' : (id ?? '');
      const src = sources[key];
      if (src === undefined) throw new Error(`README marker: no source file "${key}" (known: ${Object.keys(sources).join(', ')})`);
      return ['```ts', src.trimEnd(), '```'].join('\n');
    }
    default:
      throw new Error(`README marker: unknown kind "${kind}"`);
  }
}

/** Regenerates every `<!-- gen:... -->` block of the README from the catalogue and the embedded source files. */
export function fillReadme(readme: string, sources: ReadmeSources): string {
  return readme.replace(/<!-- gen:([a-z]+)(?::([A-Za-z0-9_-]+))? -->[\s\S]*?<!-- \/gen -->/g, (_m, kind: string, id: string | undefined) => {
    return `<!-- gen:${kind}${id ? `:${id}` : ''} -->\n${generated(kind, id, sources)}\n<!-- /gen -->`;
  });
}
