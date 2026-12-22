// Late Braker: instrumental melodic hardcore for Xeno-Racer Vol. 1, side B. 208 BPM, F# minor. The driver who brakes later than
// everybody else: the end of a long straight, the hairpin coming, past the 100 m board and still flat. Sometimes it is the overtake of
// the race and sometimes it is the gravel. The short, fast, mean one of the album: 2:22, and every section says its thing once.
//
// The idea: everything arrives late, and the bar is always four beats, so the lateness is heard against a kit that never moves its
// backbeat. Six ways of being late, one for each part of the song:
//   the riff     eighths grouped 3+3+3+3+4 over two bars: an open chord and two palm mutes, four times, and the fourth accent lands on
//                the and of 1 of the second bar. Its tune (the hook) is one note to a group: F#, up a fifth to C#, B, A, and round by B
//                and C#; then F#, C#, D, E and the octave F#.
//   the verse    every chord change comes an eighth late: the old chord's palm mutes run past the bar line and the new chord lands open
//                on the and of 1, with the kick, which has left the downbeat (Flat Out pushes its change an eighth early: this is the
//                mirror of it). The lead answers with the late chord and holds its third note across the next bar line.
//   the pre      the braking point moves: the open chord and the lead's next note fall on 1, on the and of 1, on 2, on the and of 2, an
//                eighth later in every bar, while the lead climbs the diminished seventh on the leading tone (B, D, E#, G#). The chorus
//                is due and the band is still on the dominant: it stops on beat 3 of a fifth bar, half a bar late, and two eighths of
//                lead alone go for the gap.
//   the chorus   the tune is in cells of five beats (a long note and three quarters) over bars of four, so the long note comes a beat
//                later in every bar: on 1, on 2, on 3. The band leans on each one (accents, a crash). The second chorus shows how it is
//                made: for four bars the band plays only those three chords and lets them ring.
//   the gravel   after the second chorus the riff never gets to its group of four: eight threes run across three bar lines, up the scale
//                to C#6, and the lead goes off, an octave down in one bar. The braking zone is half time: a heavy guitar plays two
//                chugs and a gap four times and lets a chord ring (3+3+3+3+4 again), on F#, the open E and a D below it, and the two
//                leads play the whole hook at half speed, an octave apart. Then out of the corner: eight bars of solo at full speed.
//   the end      the riff, a beat of nothing where the last chord should be, and the chord on beat 2.
//
// Harmony: riff    F# A E D E | F# A D E F#   (one power chord to a group)
//          verse   F#m | F#m | D | E | F#m | F#m | D | C#   (i, VI, VII, V; each change on the and of 1)
//          pre     B | B | C# | C# | C#, stop   (iv, V; the chorus answers the dominant with D, not with F# minor)
//          chorus  D | E | F#m | F#m | D | E | A | E, then D | E | F#m | F#m | D | E | A | C#   (VI, VII, i; III and the dominant)
//          solo    D | E | F#m | F#m | D | E | C# | C#
// Form (120 bars, 2:22): intro 8 (the riff: kick and snare on its accents, then the beat), verse 16, pre 5, chorus 16, riff 4, verse 8,
// pre 5, chorus 16, overshoot 4, braking zone 8, solo 8, final chorus 16, outro 6.
// CLASH=1 is clean: no clash is meant.
//
// The leads are Home Straight's: the album's `lead-guitar` with strings that ring longer (`decay: 8, bright: 0.85`), which holds the
// nine-eighth notes of the pre-chorus and the C#6 of the chorus. No line of this song repeats a pitch fast: the fast notes of the solo
// are arpeggios, which the high-gain lead plays as distinct steps (checked in the spectrogram of the lead alone, SOLO=lead BARS=90-98).
//
// Probe: ALBUM=1 ONLY=late-braker AUTOTRIM=1 SPEC=1 CLASH=1 npx vitest run tests/probes/album-render.test.ts
import { defineTrack } from '../song';
import type { Pattern } from '../song';

// ── vocabulary (eighth-note grid: 8 steps a bar) ─────────────────────────────────────────────────────────────────────────────
const rep = (tok: string, n: number): string => Array(n).fill(tok).join(' ');
/**
 * Text in which a note may run across a bar line, which is what this song is about: 'F#4:3' is a note of three steps, '.:2' two steps of
 * rest, and the bar lines are put in afterwards, every `per` steps (so the parser still checks the length).
 */
function flow(text: string, per = 8): string {
  const steps: string[] = [];
  for (const tok of text.trim().split(/\s+/)) {
    const m = /^(.*?)(?::(\d+))?$/.exec(tok);
    if (!m) throw new Error(`flow: bad token "${tok}"`);
    const n = Number(m[2] ?? 1);
    steps.push(m[1]);
    for (let i = 1; i < n; i++) steps.push(m[1] === '.' ? '.' : '-');
  }
  if (steps.length % per) throw new Error(`flow: ${steps.length} steps do not fill bars of ${per}: "${text.slice(0, 60)}..."`);
  const bars: string[] = [];
  for (let i = 0; i < steps.length; i += per) bars.push(steps.slice(i, i + per).join(' '));
  return bars.join(' | ');
}

// power chords; F#^ is the tonic an octave up (the top of a climb), E_ and D_ are the low chords of the breakdown: E on the open strings
// and D below them, the low string let down a tone
const PC: Record<string, string> = {
  'F#': '[F#2,C#3,F#3]', A: '[A2,E3,A3]', B: '[B2,F#3,B3]', 'C#': '[C#3,G#3,C#4]', D: '[D3,A3,D4]', E: '[E3,B3,E4]', 'F#^': '[F#3,C#4,F#4]',
  E_: '[E2,B2,E3]', D_: '[D2,A2,D3]',
};
const LOW: Record<string, string> = { 'F#': 'F#1', A: 'A1', B: 'B1', 'C#': 'C#2', D: 'D2', E: 'E2', 'F#^': 'F#2', E_: 'E1', D_: 'D1' };
const pm = (c: string): string => `${PC[c]}{pm}`;
const bpm = (c: string): string => `${LOW[c]}{pm}`;
/** A group of the riff: the chord open and accented, then palm mutes: `n` eighths in all. */
const grp = (c: string, n = 3): string => `${PC[c]}! ${rep(pm(c), n - 1)}`;
const bgrp = (c: string, n = 3): string => `${LOW[c]}! ${rep(LOW[c], n - 1)}`;
/** A bar of palm mutes. */
const chug = (c: string): string => rep(pm(c), 8);
const bchug = (c: string): string => rep(bpm(c), 8);
/** The late change: the old chord runs an eighth past the bar line, the new one lands open on the and of 1. */
const late = (prev: string, next: string, lift = false): string => `${pm(prev)} ${PC[next]}! ${lift ? `${rep(pm(next), 4)} ${rep(PC[next], 2)}` : rep(pm(next), 6)}`;
const blate = (prev: string, next: string): string => `${bpm(prev)} ${LOW[next]}! ${rep(bpm(next), 6)}`;
/** Open eighths over a chart of one chord a bar, accented on the given eighths (counted from the start of the chart). */
const open = (chart: string[], accents: number[], table = PC): string =>
  chart.map((c, i) => Array.from({ length: 8 }, (_, k) => `${table[c]}${accents.includes(i * 8 + k) ? '!' : ''}`).join(' ')).join(' ');

// ── the riff: eighths grouped 3+3+3+3+4, twice. The fourth accent lands on the and of 1 of the second bar ───────────────────────────────
const RIFF = [grp('F#'), grp('A'), grp('E'), grp('D'), `${PC.E}! ${PC.E} ${PC.E}! ${PC.E}`, grp('F#'), grp('A'), grp('D'), grp('E'), `${PC['F#^']}! ${rep(PC['F#^'], 3)}`];
const RIFF_BASS = [bgrp('F#'), bgrp('A'), bgrp('E'), bgrp('D'), 'E2! E2 E2! E2', bgrp('F#'), bgrp('A'), bgrp('D'), bgrp('E'), bgrp('F#^', 4)];
// its tune, one note to a group: up a fifth, down two steps and round; up a fifth and on up the scale to the octave
const HOOK = 'F#4!:3 C#5:3 B4:3 A4:3 B4:2 C#5:2 F#4!:3 C#5:3 D5:3 E5:3 F#5!:4';

// ── the chorus: cells of five beats (a long note and three quarters) over bars of four, so that the long note comes a beat later in
// every bar: on 1, on 2, on 3 ────────────────────────────────────────────────────────────────────────────────────────────────────────
const CELLS = [0, 10, 20, 32, 42, 52]; // the eighths of an eight-bar phrase on which a cell starts
const CELL_A = 'A5!:4 F#5:2 D5:2 E5:2 G#5!:4 E5:2 C#5:2 E5:2 F#5!:4 C#5:2 A4:2 C#5:2 E5:2';
const CHORUS_1 = `${CELL_A} A5!:4 F#5:2 D5:2 E5:2 G#5!:4 E5:2 F#5:2 G#5:2 A5!:4 B5:8`;
const CHORUS_2 = `${CELL_A} A5!:4 F#5:2 D5:2 E5:2 B5!:4 G#5:2 A5:2 B5:2 C#6!:12`;
const CHART_1 = ['D', 'E', 'F#^', 'F#', 'D', 'E', 'A', 'E'];
const CHART_2 = ['D', 'E', 'F#^', 'F#', 'D', 'E', 'A', 'C#'];

export default defineTrack({ id: 'late-braker', title: 'Late Braker', genre: 'Punk', bpm: 208, bars: 120, tail: 4, album: 1, side: 'B', track: 6 }, (s) => {
  s.key('F#', 'minor');
  const S = s.sections({ intro: 8, verse1: 16, pre1: 5, chorus1: 16, riff: 4, verse2: 8, pre2: 5, chorus2: 16, over: 4, brake: 8, solo: 8, final: 16, outro: 6 });

  // ── the band ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
  const kit = s.acousticKit('punk-kit', { gain: -7, reverb: 0.05 });
  const gtrL = s.guitar('punk-guitar-L', { name: 'gtrL', gain: -4, hp: 100, eqMid: -1.5, eqMidFreq: 300, eqMidQ: 0.8 });
  const gtrR = s.guitar('punk-guitar-R', { name: 'gtrR', gain: -4, hp: 100, eqMid: -1.5, eqMidFreq: 300, eqMidQ: 0.8 });
  const heavy = s.guitar({ preset: 'metal-guitar', tight: 0.62, bass: 3 }, { name: 'heavy', gain: 1.5, hp: 70 });
  const bass = s.bassGuitar('punk-bass', { gain: -5 });
  const lead = s.guitar({ preset: 'lead-guitar', decay: 8, bright: 0.85 }, { name: 'lead', gain: -6, hp: 160, reverb: 0.14, delay: 0.1 });
  const harm = s.guitar({ preset: 'lead-guitar', decay: 8, bright: 0.85, mid: 1, treble: 2, vibratoRate: 5.1 }, { name: 'harm', gain: -8, pan: 0.3, hp: 160, reverb: 0.16, delay: 0.08 });
  const gtrs = [gtrL, gtrR];
  kit.groove({ humanize: { time: 3, vel: 0.07 } });
  bass.groove({ humanize: { time: 2, vel: 0.05 } });
  lead.groove({ humanize: { time: 4, vel: 0.06 } });
  harm.groove({ humanize: { time: 6, vel: 0.06 } });

  const g = (text: string | string[], gate = 1): Pattern => s.notes(flow(Array.isArray(text) ? text.join(' ') : text), { res: 2, gate });
  const g16 = (text: string, gate = 0.95): Pattern => s.notes(flow(text, 16), { res: 4, gate });
  const D = (lanes: Record<string, string>): Pattern => s.drums(lanes);
  /** Places one bar of drums per entry. */
  const bars = (at: number, list: Pattern[]): void => list.forEach((p, i) => kit.play(p, at + i, 1));
  const crash = (bar: number, v = 1, second = false): void => {
    kit.hit(bar, 'crash', v);
    if (second) kit.hit(bar, 'crash2', v * 0.85);
  };

  // ── intro and riff: the hook ───────────────────────────────────────────────────────────────────────────────────────────────
  const riffGtr = g(RIFF, 0.9);
  const riffBass = g(RIFF_BASS, 0.9);
  const hook = g(HOOK, 0.97);
  const ib = S.intro.bar;
  for (const sec of [S.intro, S.riff]) {
    for (const gt of gtrs) gt.play(riffGtr, sec);
    bass.play(riffBass, sec);
    lead.play(hook, sec);
  }
  harm.play(hook.octave(1), ib + 4, 4, { vel: 0.85 });
  harm.play(hook.octave(1), S.riff, undefined, { vel: 0.85 });

  // ── verses: every chord change comes an eighth late ───────────────────────────────────────────────────────────────────────────
  // F#m, F#m, D, E, F#m, F#m, D, C#. The tune answers the riff: it comes in with the late chord and holds its third note over the
  // next bar line; the second answer is a third higher and ends on E#, the leading tone
  const verseGtr = (first: string, lift: boolean): string[] => [first, chug('F#'), late('F#', 'D'), late('D', 'E'), late('E', 'F#'), chug('F#'), late('F#', 'D'), late('D', 'C#', lift)];
  const verseBass = (first: string): string[] => [first, bchug('F#'), blate('F#', 'D'), blate('D', 'E'), blate('E', 'F#'), bchug('F#'), blate('F#', 'D'), blate('D', 'C#')];
  const onTime = `${PC['F#']}! ${rep(pm('F#'), 7)}`;
  const bOnTime = `F#1! ${rep(bpm('F#'), 7)}`;
  const ANSWER_1 = '. F#5!:3 E5:2 D5:3 E5:5 .:2';
  const ANSWER_2 = '. A5!:3 G#5:2 F#5:3 E#5:5 .:2';
  const verseA = `.:16 ${ANSWER_1} .:16 ${ANSWER_2}`;
  const verseB = `.:3 C#5:2 B4 A4:2 F#4:4 .:4 . F#5!:3 E5:2 D5:3 E5:3 G#5:2 .:2 .:3 C#5:2 E5 C#5:2 B4:2 A4:2 F#4:2 .:2 ${ANSWER_2}`;
  const verseB2 = `.:3 C#5~:2 B4 A4:2 F#4:4 .:4 . F#5!~:3 E5:2 D5:3 E5:3 G#5:2 .:2 .:3 C#5~:2 E5 C#5:2 B4:2 A4:2 F#4:2 .:2 . A5!~:3 G#5:2 F#5:3 E#5:5 .:2`;
  const v1 = S.verse1.bar;
  const v2 = S.verse2.bar;
  gtrL.play(g([...verseGtr(onTime, false), ...verseGtr(late('C#', 'F#'), false)], 0.9), S.verse1);
  gtrR.play(g([...verseGtr(onTime, false), ...verseGtr(late('C#', 'F#'), true)], 0.9), S.verse1);
  bass.play(g([...verseBass(bOnTime), ...verseBass(blate('C#', 'F#'))], 0.9), S.verse1);
  lead.play(g([verseA, verseB], 0.95), S.verse1);
  gtrL.play(g(verseGtr(onTime, false), 0.9), S.verse2);
  gtrR.play(g(verseGtr(onTime, true), 0.9), S.verse2);
  bass.play(g(verseBass(bOnTime), 0.9), S.verse2);
  lead.play(g(verseB2, 0.95), S.verse2);
  harm.play(g('. A4!:3 G#4:2 F#4:3 E#4:5 .:2', 0.95), v2 + 6, 2);

  // ── pre-chorus: the braking point moves an eighth later in every bar, and the stop comes half a bar after the bar line ──────────
  // B, B, C#, C#: the open chord (and the lead's next note) falls on 1, on the and of 1, on 2, on the and of 2; the lead climbs
  // B, D, E#, G#, the diminished seventh on the leading tone; the fifth bar is the stop, on beat 3, and two eighths of lead alone
  const STAB = '[C#3,G#3,C#4,E#4]!';
  const preGtr = g([
    `${PC.B}! ${rep(pm('B'), 7)}`, `${pm('B')} ${PC.B}! ${rep(pm('B'), 6)}`, `${rep(pm('B'), 2)} ${PC['C#']}! ${rep(pm('C#'), 5)}`,
    `${rep(pm('C#'), 3)} ${PC['C#']}! ${rep(PC['C#'], 4)}`, `${rep(PC['C#'], 4)} ${STAB} . . .`,
  ], 0.9);
  const preBass = g([
    `B1! ${rep(bpm('B'), 7)}`, `${bpm('B')} B1! ${rep(bpm('B'), 6)}`, `${rep(bpm('B'), 2)} C#2! ${rep(bpm('C#'), 5)}`,
    `${rep(bpm('C#'), 3)} C#2! ${rep('C#2', 4)}`, `${rep('C#2', 4)} C#2! . . .`,
  ], 0.9);
  const preLead = g('B4!:9 D5!:9 E#5!:9 G#5!:9 B5! . F#5 G#5', 0.97);
  for (const sec of [S.pre1, S.pre2]) {
    for (const gt of gtrs) gt.play(preGtr, sec);
    bass.play(preBass, sec);
    lead.play(preLead, sec);
  }

  // ── choruses: D, E, F#m, F#m, D, E, A, E (then C#): the tune in cells of five beats ──────────────────────────────────────────
  const chorusGtr = g([open(CHART_1, CELLS), open(CHART_2, CELLS)]);
  const bassChart = (chart: string[]): string[] => {
    const out = chart.map((c, i) => Array.from({ length: 8 }, (_, k) => `${LOW[c]}${CELLS.includes(i * 8 + k) ? '!' : ''}`).join(' '));
    out[3] = 'F#1 F#1 F#1 F#1 A1 A1 C#2 C#2'; // up the triad into the D
    out[7] = chart[7] === 'E' ? 'E2 E2 E2 E2 E2 E2 C#2 C#2' : 'C#2 C#2 C#2 C#2 C#2 C#2 E#2 E#2'; // down to the D, or the leading tone into F#
    return out;
  };
  const chorusBass = g([...bassChart(CHART_1), ...bassChart(CHART_2)]);
  const chorusLead = g([CHORUS_1, CHORUS_2], 0.97);
  // the second guitar: the long notes only, an octave below, then the whole tune
  const PILLARS_1 = 'A4!:4 .:6 G#4!:4 .:6 F#4!:4 .:8 A4!:4 .:6 G#4!:4 .:6 A4!:4 B4:8';
  const PILLARS_2 = 'A4!:4 .:6 G#4!:4 .:6 F#4!:4 .:8 A4!:4 .:6 B4!:4 .:6 C#5!:12';
  for (const sec of [S.chorus1, S.final]) {
    for (const gt of gtrs) gt.play(chorusGtr, sec);
    bass.play(chorusBass, sec);
  }
  // the second chorus shows how the tune is made: for four bars the band plays only where a cell starts (on 1, on 2, on 3) and lets the
  // chord ring, so the chords come late with the tune; then flat out
  const c2 = S.chorus2.bar;
  for (const gt of gtrs) {
    gt.play(g(`${PC.D}!{ring}:10 ${PC.E}!{ring}:10 ${PC['F#^']}!{ring}:8 ${PC['F#^']}! ${rep(PC['F#^'], 3)}`), c2, 4);
    gt.play(chorusGtr.slice(16, 64), c2 + 4, 12);
  }
  bass.play(g('D2!{ring}:10 E2!{ring}:10 F#2!{ring}:8 F#1! F#1 C#2 C#2'), c2, 4);
  bass.play(chorusBass.slice(16, 64), c2 + 4, 12);
  lead.play(chorusLead, S.chorus1);
  lead.play(chorusLead, S.chorus2);
  harm.play(g(PILLARS_2, 0.97), S.chorus1.bar + 8, 8);
  harm.play(g(PILLARS_1, 0.97), S.chorus2.bar, 8);
  harm.play(g(CHORUS_2, 0.97).octave(-1), S.chorus2.bar + 8, 8);
  // the last chorus: both guitars sing all of it, and the long notes are scooped
  const scooped = (text: string): string => text.replace(/!:4/g, '!~:4').replace('C#6!:12', 'C#6!~:12');
  const finalLead = g([scooped(CHORUS_1), scooped(CHORUS_2)], 0.97);
  lead.play(finalLead, S.final);
  harm.play(finalLead.octave(-1), S.final);

  // ── the overshoot: the riff does not get to its group of four. Eight threes run over three bar lines, up the scale to C#6, and the
  // lead goes off ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  const ob = S.over.bar;
  const overGtr = g([grp('F#'), grp('A'), grp('D'), grp('E'), grp('F#^'), grp('C#'), grp('D'), grp('E'), `${PC['C#']}!:8`], 0.9);
  for (const gt of gtrs) gt.play(overGtr, S.over);
  bass.play(g([bgrp('F#'), bgrp('A'), bgrp('D'), bgrp('E'), bgrp('F#^'), bgrp('C#'), bgrp('D'), bgrp('E'), 'C#2!:8'], 0.9), S.over);
  lead.play(g('F#4!:3 C#5:3 D5:3 E5:3 F#5!:3 G#5:3 A5:3 B5:3 C#6!:8', 0.97), S.over);
  harm.play(g('.:12 F#4!:3 G#4:3 A4:3 B4:3 C#5!:8', 0.97), S.over);
  // the dive: an octave down over the last bar
  lead.auto('bend', [[ob + 3, 0], [ob + 3.3, 0], [ob + 3.97, -12, 'in'], [S.brake.bar, 0, 'step']]);
  harm.auto('bend', [[ob + 3, 0], [ob + 3.35, 0], [ob + 3.97, -12, 'in'], [S.brake.bar, 0, 'step']]);

  // ── the braking zone: half time, the heavy guitar, and the hook at half speed ───────────────────────────────────────────────────
  // two chugs and a gap, four times, and a chord that rings: 3+3+3+3+4 again; the chords follow the tune a group late
  const bk = S.brake.bar;
  const unit = (a: string, b: string, c: string, d: string, ring: string, table: Record<string, string>): string => {
    const m = (x: string): string => `${table[x]}{pm}`;
    return `${table[a]}!{pm} ${m(a)} . ${m(b)} ${m(b)} . ${m(c)} ${m(c)} . ${m(d)} ${m(d)} . ${table[ring]}!{ring}:4`;
  };
  const launch = (table: Record<string, string>): string => {
    const m = (x: string): string => `${table[x]}{pm}`;
    return `${table.D_}!{pm} ${m('D_')} . ${m('E_')} ${m('E_')} . ${m('E_')} ${m('E_')} ${rep(m('F#'), 4)} ${rep(table['F#'], 4)}`;
  };
  const brakeOf = (table: Record<string, string>): string[] => [unit('F#', 'F#', 'F#', 'F#', 'E_', table), unit('E_', 'F#', 'F#', 'E_', 'A', table), unit('F#', 'F#', 'F#', 'F#', 'D_', table), launch(table)];
  heavy.play(g(brakeOf(PC), 0.9), S.brake);
  bass.play(g(brakeOf(LOW), 0.9), S.brake);
  const slow = g('F#4!:6 C#5:6 B4:6 A4:6 B4:4 C#5:4 F#4!:6 C#5:6 D5:6 E5:6 F#5!:8', 0.98);
  lead.play(slow, S.brake);
  harm.play(slow.octave(-1), S.brake);

  // ── out of the corner: eight bars of solo at full speed over D, E, F#m, F#m, D, E, C#, C# ─────────────────────────────────────────
  const sb = S.solo.bar;
  const SOLO_CHART = ['D', 'E', 'F#^', 'F#', 'D', 'E', 'C#', 'C#'];
  for (const gt of gtrs) gt.play(g(open(SOLO_CHART, [0, 8, 16, 24, 32, 40, 48, 56])), S.solo);
  bass.play(g(open(SOLO_CHART, [0, 8, 16, 24, 32, 40, 48, 56], LOW)), S.solo);
  // arpeggios in threes that change chord an eighth late; a long note and a run; the top; the dominant up and down, and the pickup
  lead.play(g('A5! F#5 D5 A5! F#5 D5 B5! F#5 D5 B5! G#5 E5 C#6! B5 G#5 E5 A5!~:5 G#5 F#5 E5', 0.95), sb, 3);
  lead.play(g16('C#5 E5 F#5 A5 F#5 E5 C#5 E5 F#5 A5 C#6 A5 F#5 A5 C#6 B5', 0.9), sb + 3, 1);
  lead.play(g('D6!:3 C#6:3 A5:2 B5!:3 G#5:3 E5:2', 0.95), sb + 4, 2);
  lead.play(g16('C#5 E#5 G#5 C#6 G#5 E#5 C#5 E#5 G#5 B5 G#5 E#5 G#5 B5 C#6 B5', 0.9), sb + 6, 1);
  lead.play(g('G#5!:2 B5:2 C#6:2 F#5 G#5', 0.95), sb + 7, 1);

  // ── outro: the hook, and the last chord a beat late ───────────────────────────────────────────────────────────────────────────
  const eb = S.outro.bar;
  for (const gt of gtrs) {
    gt.play(riffGtr, eb, 4);
    gt.play(g(`.:2 ${PC['F#']}!{ring}:14`), eb + 4, 2);
  }
  bass.play(riffBass, eb, 4);
  bass.play(g('.:2 F#1!{ring}:14'), eb + 4, 2);
  lead.play(hook, eb, 4);
  harm.play(hook.octave(1), eb, 4, { vel: 0.85 });
  lead.play(g('.:2 F#5!{ring}:14'), eb + 4, 2);
  harm.play(g('.:2 C#5!{ring}:14'), eb + 4, 2);

  // ── drums ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  const HAT8 = '8.5.8.5.8.5.8.5.';
  const BACK = '....X.......X...';
  // the riff alone: kick and snare together on its accents
  const hitA = D({ kick: 'X.....X.....X...', snare: '8.....8.....8...', crash: 'X...............' });
  const hitB = D({ kick: '..X.....X...X...', snare: '..8.....8...8...' });
  const hitEnd = D({ kick: '..X.....X.......', snare: '..8.....6.7.8899' });
  // the riff with the band: the kick on the accents, the backbeat where it always is
  const rA = D({ kick: 'x.....x.....x...', snare: BACK, hat: '8.5.8.O.8.5.8.5.' });
  const rB = D({ kick: '..X.....x...x...', snare: BACK, hat: '8.O.8.5.8.5.8.5.' });
  const rEnd = D({ kick: '..X.....x.......', snare: '....X...xx......', tomHi: '..........xx....', tomMid: '............xx..', tomLo: '..............xX', hat: '8.O.8.5.........' });
  bars(ib, [hitA, hitB, hitA, hitEnd, rA, rB, rA, rEnd]);
  crash(ib + 4, 1, true);
  bars(S.riff.bar, [rA, rB, rA, rEnd]);
  crash(S.riff.bar, 1, true);
  // verses: the d-beat; in the bars of a late change the kick leaves the downbeat and comes with the chord
  const dBeat = D({ kick: 'x.....x...x.....', snare: BACK, hat: HAT8 });
  const dLate = D({ kick: '..X...x...x.....', snare: BACK, hat: '8.O.8.5.8.5.8.5.' });
  const dLateFill = D({ kick: '..X...x...x.....', snare: '....X.......X.xx', hat: '8.O.8.5.8.5.8...' });
  const dLateToms = D({ kick: '..X...x.........', snare: '....X...xx......', tomHi: '..........xx....', tomMid: '............xx..', tomLo: '..............xX', hat: '8.O.8.5.........' });
  const dBuild = D({ kick: '..X...x...x.....', snare: '....X...5.6.7.89', hat: '8.O.8.5.........' });
  const dRide = D({ kick: 'x.....x...x.....', snare: BACK, ride: HAT8 });
  const dLateRide = D({ kick: '..X...x...x.....', snare: BACK, ride: HAT8, hatO: '..8.............' });
  bars(v1, [dBeat, dBeat, dLate, dLateFill, dLate, dBeat, dLate, dLateToms, dLate, dBeat, dLate, dLateFill, dLate, dBeat, dLate, dBuild]);
  crash(v1);
  crash(v1 + 8.125, 0.9);
  bars(v2, [dRide, dRide, dLateRide, dLateRide, dLateRide, dRide, dLateRide, dBuild]);
  crash(v2);
  // pre-chorus: floor tom and snare, a crash wherever the open chord falls, and the stop on beat 3 of the fifth bar
  const TOM8 = '6.5.6.5.6.5.6.5.';
  const p1 = D({ kick: 'X...x...x...x...', snare: BACK, tomLo: TOM8, crash: 'X...............' });
  const p2 = D({ kick: 'x.X.x...x...x...', snare: BACK, tomLo: TOM8, crash2: '..X.............' });
  const p3 = D({ kick: 'x...X...x...x...', snare: '6...X...7...7...', tomLo: TOM8, crash: '....X...........' });
  const p4 = D({ kick: 'x...x.X.x...x...', snare: '6.6.7.X.7.7.8.8.', crash2: '......X.........' });
  const p5 = D({ kick: 'x...x...X.......', snare: '56677889X.......', china: '........m.......', crash: '........m.......' });
  for (const sec of [S.pre1, S.pre2]) bars(sec.bar, [p1, p2, p3, p4, p5]);
  // choruses, solo: the fast beat, the snare on the off-beats; a crash where each cell of the tune starts
  const sk = D({ kick: 'x...x...x...x...', snare: '..X...8...X...8.', ride: '8...7...8...7...' });
  const skFill = D({ kick: 'x...x...x.......', snare: '..X...8...X.5678', ride: '8...7...8.......' });
  const skToms = D({ kick: 'x...x...........', snare: '..X...8.xx......', tomHi: '..........xx....', tomMid: '............xx..', tomLo: '..............xX', ride: '8...7...........' });
  const skC = D({ kick: 'x...x...x...x...', snare: '..X...8...X...8.', crash: '8.......8.......', crash2: '....7.......7...' });
  const skCFill = D({ kick: 'x...x...x.......', snare: '..X...8...X.5678', crash: '8.......8.......', crash2: '....7...........' });
  const bigFill = D({ kick: 'x.......x.......', snare: 'X.x.x.x.6789....', tomHi: '............xx..', tomLo: '..............xX' });
  const cells = (bar: number, v = 0.9): void => {
    for (const [k, part] of [[0, 'crash'], [1.25, 'crash2'], [2.5, 'crash'], [4, 'crash'], [5.25, 'crash2'], [6.5, 'crash']] as [number, string][]) kit.hit(bar + k, part, k % 4 === 0 ? 1 : v);
  };
  bars(S.chorus1.bar, [sk, sk, sk, skFill, sk, sk, sk, skToms, sk, sk, sk, skFill, sk, sk, sk, bigFill]);
  const HATQ = '7.4.7.4.7.4.7.4.';
  bars(S.chorus2.bar, [
    D({ kick: 'X...............', hatC: HATQ }), D({ kick: '....X...........', hatC: HATQ }), D({ kick: '........X.......', hatC: HATQ }), D({ kick: 'x.......x.x.x.x.', snare: '........56677889', hatC: '7.4.7.4.........' }),
    sk, sk, sk, skToms, skC, skC, skC, skCFill, skC, skC, skC, bigFill,
  ]);
  bars(S.final.bar, [skC, skC, skC, skCFill, skC, skC, skC, skToms, skC, skC, skC, skCFill, skC, skC, skC, bigFill]);
  for (const sec of [S.chorus1, S.chorus2, S.final]) {
    cells(sec.bar);
    cells(sec.bar + 8);
    kit.hit(sec.bar, 'crash2', 0.85);
  }
  bars(sb, [skC, sk, sk, skFill, sk, sk, sk, bigFill]);
  crash(sb, 1, true);
  crash(sb + 4, 0.9);
  // the overshoot: the kick stays on the threes, the snare joins them, and the toms tumble under the dive
  bars(ob, [
    D({ kick: 'x.....x.....x...', snare: BACK, hat: '8.5.8.O.8.5.8.5.' }),
    D({ kick: '..x.....x.....x.', snare: BACK, hat: '8.O.8.5.8.5.8.O.' }),
    D({ kick: '....X.....X.....', snare: '....X.....X.6789' }),
    D({ kick: 'X...............', crash: 'X...............', crash2: 'X...............', tomHi: '....6.7.........', tomMid: '........7.8.....', tomLo: '............8899' }),
  ]);
  crash(ob, 1);
  // the braking zone: half time, the kick with the chugs, the snare on 3, the china on the beats
  const bkA = D({ kick: 'X.x...x.x...x.x.', snare: '........X.......', china: '7...6...7...6...' });
  const bkA2 = D({ kick: 'X.x..xx.x..xx.x.', snare: '........X.......', china: '7...6...7...6...' }); // the second half: a sixteenth of kick into every pair of chugs
  const bkB = D({ kick: '..x.x...X.......', snare: '........X.......', china: '7...6...7...6...', crash: '........8.......' });
  const bkLaunch = D({ kick: 'x.x.x.x.x.x.x.x.', snare: '3.4.5.6.66778899' });
  bars(bk, [bkA, bkB, bkA, bkB, bkA2, bkB, bkA2, bkLaunch]);
  crash(bk, 1, true);
  // outro: the riff, and the last hit a beat late
  bars(eb, [rA, rB, rA, rEnd, D({ kick: '....X...........', snare: '....X...........', crash: '....X...........', crash2: '....X...........', china: '....8...........' })]);
  crash(eb, 1, true);

  // ── faders, sends and master ───────────────────────────────────────────────────────────────────────────────────────────────
  for (const gt of gtrs) {
    gt.auto('mix.gain', [
      [v1, -5.5, 'step'], [S.chorus1.bar, -4, 'step'], [v2, -5.5, 'step'], [S.chorus2.bar, -4, 'step'],
    ]);
  }
  // the braking zone: the bass comes up under the heavy guitar, the two leads sit back and share the tune
  bass.auto('mix.gain', [[bk, -3, 'step'], [sb, -5, 'step']]);
  lead.auto('mix.gain', [[bk, -7.5, 'step'], [sb, -6, 'step']]);
  harm.auto('mix.gain', [[bk, -8.5, 'step'], [sb, -8, 'step']]);
  lead.auto('mix.reverb', [[ob + 3, 0.32, 'step'], [bk, 0.2, 'step'], [sb, 0.14, 'step'], [eb + 4, 0.3, 'step']]);
  s.setReverb({ time: 1.3, damp: 0.55, return: -11, lowCut: 200 });
  s.setDelay({ time: '1/8.', feedback: 0.28, return: -14, tone: 3800 });
  s.setMaster({ glue: 1, sat: 0.3, trim: -0.8 }); // AUTOTRIM's value
});
