/**
 * The voice's measurements: formant peaks against the table, per-note vowels and the hum, tuning, vowel automation and the vowel envelope,
 * a choir chord's width and mono safety, chop separation, legato slides, the throat whistle, the cost.
 *   node sandbox/album/run.mjs sandbox/album/lab/voice-lab.ts [section]
 * Sections: formants vowels tuning sweep choir chop slide throat onset cpu (default: all). The helpers are exported for tests/album-voice.test.ts.
 */
import { FLAG, Transport } from '../../../src/audio/album/instrument';
import type { Ctx } from '../../../src/audio/album/instrument';
import { FORMANT_TABLE, VOICE_PRESETS, VOICE_TYPES, VOWELS, Voice } from '../../../src/audio/album/instruments/voice';
import type { VoiceOpts, VoiceType } from '../../../src/audio/album/instruments/voice';
import { fft, welch } from '../../../src/audio/analysis';

/** |X|^2 of a buffer that is already windowed (no window of its own). */
function powerSpectrumFlat(buf: Float64Array, nfft: number): Float64Array {
  const re = Float64Array.from(buf);
  const im = new Float64Array(nfft);
  fft(re, im);
  const o = new Float64Array(nfft / 2 + 1);
  for (let i = 0; i < o.length; i++) o[i] = re[i] * re[i] + im[i] * im[i];
  return o;
}

export const SR = 48000;

export function voiceCtx(sr = SR, bpm = 120, seed = 12345): Ctx {
  return { sr, bpm, barBeats: 4, transport: new Transport(), seed };
}

export interface VEvent {
  /** seconds */
  t: number;
  kind: 'on' | 'off';
  note: number;
  vel?: number;
  flags?: number;
}

/**
 * Plays events into a voice in blocks of at most `block` frames (cut at events) and returns both channels. `auto(t)` is called before each
 * block with its start time and may set parameters (automation).
 */
export function play(v: Voice, ctx: Ctx, events: VEvent[], seconds: number, block = 64, auto?: (t: number, v: Voice) => void): { l: Float64Array; r: Float64Array } {
  const sr = ctx.sr;
  const fpb = (sr * 60) / ctx.bpm;
  const total = Math.round(seconds * sr);
  const l = new Float64Array(total);
  const r = new Float64Array(total);
  const evs = events.map((e, i) => ({ e, f: Math.round(e.t * sr), i })).sort((a, b) => a.f - b.f || (a.e.kind === 'off' ? 0 : 1) - (b.e.kind === 'off' ? 0 : 1) || a.i - b.i);
  let k = 0;
  for (let pos = 0; pos < total; ) {
    while (k < evs.length && evs[k].f <= pos) {
      const { e } = evs[k++];
      if (e.kind === 'on') v.noteOn(e.note, e.vel ?? 0.8, sr, e.flags ?? 0);
      else v.noteOff(e.note);
    }
    let end = Math.min(pos + block, total);
    if (k < evs.length && evs[k].f < end) end = evs[k].f;
    ctx.transport.beat = pos / fpb;
    ctx.transport.frame = pos;
    if (auto) auto(pos / sr, v);
    v.process(l.subarray(pos, end), r.subarray(pos, end), end - pos);
    pos = end;
  }
  return { l, r };
}

/** A held note from 0 to `dur` seconds. */
export const held = (note: number, dur: number, flags = 0, vel = 0.8): VEvent[] => [
  { t: 0, kind: 'on', note, flags, vel },
  { t: dur, kind: 'off', note },
];

/** Options that take every random and moving part out (for formant and tuning measurements). */
export const STILL: VoiceOpts = { singers: 1, human: 0, vibDepth: 0, scoop: 0, breath: 0, vowelLfo: 0 };

/**
 * The spectral envelope sampled at the harmonics of f0 in x[start, end): the level in dB of each harmonic 1..K up to `fMax`, taken as the
 * peak of a Welch spectrum within a quarter of f0 of it.
 */
export function harmonicEnvelope(x: ArrayLike<number>, f0: number, start: number, end: number, fMax = 5500, sr = SR): { f: number[]; db: number[] } {
  const nfft = 16384;
  const psd = welch(x as Float64Array, nfft, start, end);
  const df = sr / nfft;
  const f: number[] = [];
  const db: number[] = [];
  for (let k = 1; k * f0 <= fMax; k++) {
    const lo = Math.max(1, Math.floor((k * f0 - f0 / 4) / df));
    const hi = Math.ceil((k * f0 + f0 / 4) / df);
    let m = 0;
    for (let i = lo; i <= hi && i < psd.length; i++) m = Math.max(m, psd[i]);
    f.push(k * f0);
    db.push(10 * Math.log10(m + 1e-30));
  }
  return { f, db };
}

/** The local maxima of a harmonic envelope (at least `prom` dB above the lower of the two valleys around it), refined by a parabola. */
export function envelopePeaks(env: { f: number[]; db: number[] }, prom = 1): number[] {
  const { f, db } = env;
  const out: number[] = [];
  for (let i = 1; i < db.length - 1; i++) {
    if (!(db[i] > db[i - 1] && db[i] >= db[i + 1])) continue;
    let lv = db[i];
    for (let j = i - 1; j >= 0 && db[j] <= lv + 1e-9; j--) lv = db[j];
    let rv = db[i];
    for (let j = i + 1; j < db.length && db[j] <= rv + 1e-9; j++) rv = db[j];
    if (db[i] - Math.max(lv, rv) < prom) continue;
    const a = db[i - 1];
    const b = db[i];
    const c = db[i + 1];
    const den = a - 2 * b + c;
    const off = den !== 0 ? (0.5 * (a - c)) / den : 0;
    out.push(f[i] + off * (f[1] - f[0]));
  }
  return out;
}

/** The fundamental frequency at which the formant envelope is measured: low, so that the harmonics sample the envelope densely. */
export const ENV_NOTE = 28; // E1, 41.2 Hz

/** Renders a still note of a voice type and vowel (0..4 on the axis, or a per-note vowel 1..6 by flag) and returns its formant peaks. */
export function measureFormants(voiceType: VoiceType, vowel: number, perNote = 0, note = ENV_NOTE): { peaks: number[]; env: { f: number[]; db: number[] } } {
  const ctx = voiceCtx();
  const v = new Voice(ctx, { ...STILL, voiceType, vowel, attack: 0.02, release: 0.1 });
  const flags = perNote ? perNote << 10 : 0;
  const { l } = play(v, ctx, held(note, 1.6, flags), 1.7);
  const f0 = 440 * Math.pow(2, (note - 69) / 12);
  const env = harmonicEnvelope(l, f0, Math.round(0.4 * SR), Math.round(1.55 * SR));
  return { peaks: envelopePeaks(env), env };
}

/** Energy (dB) of x[start, end) between lo and hi Hz. */
export function bandDb(x: ArrayLike<number>, lo: number, hi: number, start: number, end: number, sr = SR): number {
  const nfft = 8192;
  let psd: Float64Array;
  if (end - start >= nfft) psd = welch(x as Float64Array, nfft, start, end);
  else {
    // a short window: Hann over its own length, zero-padded (a Welch frame would read past its end)
    const n = end - start;
    const buf = new Float64Array(nfft);
    let w2 = 0;
    for (let i = 0; i < n; i++) {
      const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 0.5)) / n);
      buf[i] = x[start + i] * w;
      w2 += w * w;
    }
    psd = powerSpectrumFlat(buf, nfft).map((v) => v / w2);
  }
  const df = sr / nfft;
  let s = 0;
  for (let i = Math.ceil(lo / df); i <= Math.floor(hi / df) && i < psd.length; i++) s += psd[i];
  return 10 * Math.log10(s + 1e-30);
}

/** The pitch of x[start, start + n) in Hz: the strongest harmonic below 3 kHz, located with a parabola, divided by its number. */
export function measurePitch(x: ArrayLike<number>, f0Guess: number, start: number, n: number, sr = SR): number {
  // the n samples windowed by hand and zero-padded to a long FFT (a fine grid for the parabola)
  const nfft = 65536;
  const buf = new Float64Array(nfft);
  for (let i = 0; i < n; i++) buf[i] = x[start + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
  const q = powerSpectrumFlat(buf, nfft);
  const df = sr / nfft;
  let best = Math.max(2, Math.floor((f0Guess * 0.6) / df));
  const top = Math.min(q.length - 2, Math.ceil(Math.min(3000, f0Guess * 12.5) / df));
  for (let i = best; i <= top; i++) if (q[i] > q[best]) best = i;
  // the peak must be near a harmonic of the guess
  const a = Math.log(q[best - 1] + 1e-30);
  const b = Math.log(q[best] + 1e-30);
  const c = Math.log(q[best + 1] + 1e-30);
  const off = (0.5 * (a - c)) / (a - 2 * b + c);
  const fPk = (best + off) * df;
  const k = Math.max(1, Math.round(fPk / f0Guess));
  return fPk / k;
}

export const cents = (f: number, ref: number): number => 1200 * Math.log2(f / ref);
export const mtof = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

/** Largest sample-to-sample step of x[start, end). */
export function maxStep(x: ArrayLike<number>, start: number, end: number): number {
  let m = 0;
  for (let i = start + 1; i < end; i++) m = Math.max(m, Math.abs(x[i] - x[i - 1]));
  return m;
}

/** rms in dB of x[start, end). */
export function rmsDb(x: ArrayLike<number>, start: number, end: number): number {
  let s = 0;
  for (let i = start; i < end; i++) s += x[i] * x[i];
  return 10 * Math.log10(s / Math.max(1, end - start) + 1e-30);
}

/** Stereo figures of x[start, end): the side-to-mid ratio, and how far the mono sum (L + R) / 2 is under the stereo level. */
export function width(l: ArrayLike<number>, r: ArrayLike<number>, start: number, end: number): { sideToMidDb: number; monoLossDb: number; corr: number } {
  let mm = 0;
  let ss = 0;
  let ll = 0;
  let rr = 0;
  let lr = 0;
  for (let i = start; i < end; i++) {
    const m = (l[i] + r[i]) * 0.5;
    const s = (l[i] - r[i]) * 0.5;
    mm += m * m;
    ss += s * s;
    ll += l[i] * l[i];
    rr += r[i] * r[i];
    lr += l[i] * r[i];
  }
  return { sideToMidDb: 10 * Math.log10(ss / mm), monoLossDb: 10 * Math.log10((ll + rr) / 2 / mm), corr: lr / Math.sqrt(ll * rr) };
}

/** The phrase each preset is calibrated on (levels.ts, at 120 BPM, four bars) and the loudness its role asks for (LUFS). */
export const VOICE_PHRASE: Record<string, [string, number]> = {
  'choir-aah': ['[C3,G3,C4,E4] - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . . ', -20],
  'choir-ooh': ['[C3,G3,C4,E4] - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . . ', -20],
  'choir-high': ['[C5,E5,G5] - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . . ', -20],
  monks: ['[E2,B2,E3] - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . . ', -20],
  'vox-lead': ['A4 - - - C5 - - - E5 - - - D5 - - -', -20],
  'vox-breathy': ['A4 - - - C5 - - - E5 - - - D5 - - -', -20],
  'vocal-chop': ['C5{ah} E5{oh} G5{ee} C6{ah} G5{eh} E5{oh} C5{ah} G4{ee} C5{ah} E5{oh} G5{ee} C6{ah} G5{eh} E5{oh} C5{ah} G4{ee}', -22],
  'chop-pad': ['[C4,E4,G4] - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . . ', -20],
  'gang-shout': ['A3 - . . A3 - . . E4 - . . D4 - . .', -20],
  whoa: ['A3 - - - C4 - - - E4 - - - D4 - - -', -20],
  robot: ['C4{oo} - - - E4{ah} - - - G4{ee} - - - E4{oh} - - -', -20],
  throat: ['E2 - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . . ', -20],
};

// ── the measurements ─────────────────────────────────────────────────────────

/** 1. The first three peaks of each voice type's and vowel's envelope against the table: the worst error in %. */
export function formantReport(): { rows: string[]; worst: number } {
  const rows: string[] = [];
  let worst = 0;
  for (const vt of VOICE_TYPES) {
    for (let vi = 0; vi < 5; vi++) {
      const { peaks } = measureFormants(vt, vi);
      const want = FORMANT_TABLE[vt][vi].f.slice(0, 3);
      const errs = want.map((w, k) => (peaks[k] !== undefined ? (100 * (peaks[k] - w)) / w : 999));
      const w = Math.max(...errs.map(Math.abs));
      worst = Math.max(worst, w);
      rows.push(
        `${vt.padEnd(8)} ${VOWELS[vi].padEnd(3)} table ${want.map((x) => String(x).padStart(5)).join(' ')}   measured ${peaks.slice(0, 3).map((x) => x.toFixed(0).padStart(5)).join(' ')}   error ${errs.map((e) => `${e >= 0 ? '+' : ''}${e.toFixed(1)}%`.padStart(7)).join(' ')}`,
      );
    }
  }
  return { rows, worst };
}

/** 2. Per-note vowels: the measured F1 and F2 of an alto note with each vowel articulation, and the hum against "ah" above 1 kHz. */
export function vowelReport(voiceType: VoiceType = 'alto'): { rows: string[]; mmDrop: number; worst: number } {
  const rows: string[] = [];
  let worst = 0;
  for (let vi = 0; vi < 5; vi++) {
    // the instrument's vowel is set far from the articulation's, so that the measurement shows the note's own
    const { peaks } = (() => {
      const ctx = voiceCtx();
      const v = new Voice(ctx, { ...STILL, voiceType, vowel: vi < 2 ? 4 : 0 });
      const { l } = play(v, ctx, held(ENV_NOTE, 1.6, (vi + 1) << 10), 1.7);
      return { peaks: envelopePeaks(harmonicEnvelope(l, mtof(ENV_NOTE), Math.round(0.4 * SR), Math.round(1.55 * SR))) };
    })();
    const want = FORMANT_TABLE[voiceType][vi].f.slice(0, 2);
    const errs = want.map((w, k) => (100 * ((peaks[k] ?? 0) - w)) / w);
    worst = Math.max(worst, ...errs.map(Math.abs));
    rows.push(`{${VOWELS[vi]}} F1 ${(peaks[0] ?? 0).toFixed(0).padStart(5)} (table ${want[0]})  F2 ${(peaks[1] ?? 0).toFixed(0).padStart(5)} (table ${want[1]})`);
  }
  // the hum: energy above 1 kHz against "ah", on a note in the alto's register (A3)
  const energy = (flag: number): { hi: number; all: number } => {
    const ctx = voiceCtx();
    const v = new Voice(ctx, { ...STILL, voiceType, breath: 0.15 });
    const { l } = play(v, ctx, held(57, 1.2, flag << 10), 1.3);
    return { hi: bandDb(l, 1000, 8000, Math.round(0.3 * SR), Math.round(1.1 * SR)), all: bandDb(l, 50, 8000, Math.round(0.3 * SR), Math.round(1.1 * SR)) };
  };
  const ah = energy(3);
  const mm = energy(6);
  const mmDrop = ah.hi - mm.hi;
  rows.push(`{mm} against {ah} above 1 kHz: ${mmDrop.toFixed(1)} dB less (overall ${(ah.all - mm.all).toFixed(1)} dB less)`);
  return { rows, mmDrop, worst };
}

/** 3. Tuning, human 0 and no vibrato: cents off at every C and A from C2 to C6, for each voice type. */
export function tuningReport(): { rows: string[]; worst: number } {
  const rows: string[] = [];
  let worst = 0;
  for (const vt of VOICE_TYPES) {
    const cs: string[] = [];
    for (let m = 36; m <= 84; m += 3) {
      const ctx = voiceCtx();
      const v = new Voice(ctx, { ...STILL, voiceType: vt });
      const { l } = play(v, ctx, held(m, 1.2), 1.25);
      const f = measurePitch(l, mtof(m), Math.round(0.3 * SR), Math.round(0.8 * SR));
      const c = cents(f, mtof(m));
      worst = Math.max(worst, Math.abs(c));
      cs.push(c.toFixed(1));
    }
    rows.push(`${vt.padEnd(8)} C2..C6 in minor thirds: ${cs.join(' ')}`);
  }
  return { rows, worst };
}

/** 4a. `vowel` automated from 0 to 4 inside one note (linear over 0.4 s, and as a step): the largest sample step against steady vowels. */
export function sweepReport(): { rows: string[]; ratioLinear: number; ratioStep: number } {
  const run = (auto?: (t: number, v: Voice) => void, vowel = 0): Float64Array => {
    const ctx = voiceCtx();
    const v = new Voice(ctx, { ...STILL, voiceType: 'alto', vowel });
    return play(v, ctx, held(57, 1.5), 1.6, 64, auto).l;
  };
  const a = Math.round(0.4 * SR);
  const b = Math.round(1.3 * SR);
  const steady = Math.max(...[0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4].map((vw) => maxStep(run(undefined, vw), a, b))); // every vowel the sweep passes, held
  const lin = run((t, v) => v.setParam('vowel', Math.min(4, Math.max(0, ((t - 0.5) / 0.4) * 4))));
  const step = run((t, v) => v.setParam('vowel', t < 0.7 ? 0 : 4));
  const sLin = maxStep(lin, a, b);
  const sStep = maxStep(step, a, b);
  return {
    rows: [
      `largest sample step: steady vowels ${steady.toExponential(2)}, vowel ramped 0 -> 4 in 0.4 s ${sLin.toExponential(2)} (x${(sLin / steady).toFixed(2)}), vowel stepped 0 -> 4 ${sStep.toExponential(2)} (x${(sStep / steady).toFixed(2)})`,
    ],
    ratioLinear: sLin / steady,
    ratioStep: sStep / steady,
  };
}

/** 4b. `vowelEnv`: the vowel position over the first notes of a note (vowelEnv 2, vowelTime 40 ms, target ah). */
export function vowelEnvTrace(vowelTime = 0.04, vowelEnv = 2): { t: number; pos: number }[] {
  const ctx = voiceCtx();
  const v = new Voice(ctx, { ...STILL, voiceType: 'soprano', vowel: 2, vowelEnv, vowelTime });
  const out: { t: number; pos: number }[] = [];
  play(v, ctx, held(72, 0.3), 0.3, 64, (t, vv) => {
    const st = vv.vowelState();
    if (st.length && t > 0) out.push({ t, pos: st[0].pos }); // read before each block: the first block has not been rendered yet at t = 0
  });
  return out;
}

/** 5. A choir chord: side-to-mid, the mono sum against the stereo level, the correlation. */
export function choirReport(preset = 'choir-aah', notes = [48, 55, 60, 64]): { row: string; sideToMidDb: number; monoLossDb: number } {
  const ctx = voiceCtx();
  const v = new Voice(ctx, preset);
  const evs: VEvent[] = notes.flatMap((n) => held(n, 3));
  const { l, r } = play(v, ctx, evs, 3.2);
  const w = width(l, r, Math.round(1 * SR), Math.round(3 * SR));
  return {
    row: `${preset} chord ${notes.join(',')}: side/mid ${w.sideToMidDb.toFixed(1)} dB, mono sum ${w.monoLossDb.toFixed(2)} dB under the stereo level, L/R correlation ${w.corr.toFixed(2)}`,
    ...w,
  };
}

/** 6. vocal-chop sixteenths at 150 BPM: for each note, how far the level has fallen just before the next starts (dB under its peak). */
export function chopReport(preset = 'vocal-chop', bpm = 150): { row: string; minDrop: number } {
  const ctx = voiceCtx(SR, bpm);
  const v = new Voice(ctx, preset);
  const step = 60 / bpm / 4;
  const seq = [72, 76, 79, 76, 72, 74, 76, 79];
  const evs: VEvent[] = [];
  seq.forEach((n, i) => {
    evs.push({ t: i * step, kind: 'on', note: n, flags: ((i % 5) + 1) << 10 });
    evs.push({ t: i * step + step * 0.9, kind: 'off', note: n });
  });
  const { l, r } = play(v, ctx, evs, seq.length * step + 0.3);
  const mono = Float64Array.from(l, (x, i) => (x + r[i]) * 0.5);
  let minDrop = Infinity;
  const drops: string[] = [];
  for (let i = 0; i < seq.length - 1; i++) {
    const a = Math.round(i * step * SR);
    const b = Math.round((i + 1) * step * SR);
    let pk = -Infinity;
    for (let j = a; j < b - 480; j += 48) pk = Math.max(pk, rmsDb(mono, j, j + 240));
    const last = rmsDb(mono, b - 240, b);
    drops.push((pk - last).toFixed(1));
    minDrop = Math.min(minDrop, pk - last);
  }
  return { row: `${preset} sixteenths at ${bpm} BPM: level just before the next note, dB under the note's peak: ${drops.join(' ')}`, minDrop };
}

/** 7. A legato slide (vox-lead, A4 then C5~ tied): the level across the join, the onset noise, the pitch on the way. */
export function slideReport(): { rows: string[]; dipDb: number; hfRiseDb: number; glideMs: number } {
  const run = (tie: boolean): Float64Array => {
    const ctx = voiceCtx();
    const v = new Voice(ctx, { preset: 'vox-lead', human: 0, vibDepth: 0, scoop: 0 });
    const evs: VEvent[] = [
      { t: 0, kind: 'on', note: 69 },
      // a tie as the engine plays it: the note-off of the note slid from is dropped (Song.tieSlides)
      ...(tie ? [] : [{ t: 0.6, kind: 'off' as const, note: 69 }]),
      { t: tie ? 0.6 : 0.65, kind: 'on', note: 72, flags: tie ? FLAG.SLIDE : 0 },
      { t: 1.2, kind: 'off', note: 72 },
    ];
    const { l, r } = play(v, ctx, evs, 1.5);
    return Float64Array.from(l, (x, i) => (x + r[i]) * 0.5);
  };
  const tied = run(true);
  const join = Math.round(0.6 * SR);
  const before = rmsDb(tied, join - 4800, join);
  let lowest = Infinity;
  for (let j = join; j < join + 0.15 * SR; j += 240) lowest = Math.min(lowest, rmsDb(tied, j, j + 480));
  const hfBefore = bandDb(tied, 4000, 12000, join - 4800, join);
  const hfAfter = bandDb(tied, 4000, 12000, join, join + 4800);
  // the pitch across the join, every 10 ms
  const pts: number[] = [];
  let reached = -1;
  for (let k = 0; k < 20; k++) {
    const s = join + Math.round(k * 0.01 * SR);
    const f = measurePitch(tied, 470, s, 1920);
    pts.push(f);
    if (reached < 0 && Math.abs(cents(f, mtof(72))) < 20) reached = k * 10;
  }
  return {
    rows: [
      `tied slide A4 -> C5: level 100 ms before the join ${before.toFixed(1)} dB, lowest 10 ms after it ${lowest.toFixed(1)} dB (dip ${(before - lowest).toFixed(1)} dB); energy above 4 kHz ${(hfAfter - hfBefore).toFixed(1)} dB after against before`,
      `pitch every 10 ms from the join (Hz): ${pts.map((x) => x.toFixed(0)).join(' ')}; within 20 cents of C5 after ${reached} ms`,
    ],
    dipDb: before - lowest,
    hfRiseDb: hfAfter - hfBefore,
    glideMs: reached,
  };
}

/** The throat preset: the whistle harmonic against its neighbours and against everything else above 300 Hz. */
export function throatReport(overtones = [6, 8, 9, 10, 12, 16], note = 40): { rows: string[]; worstNeighbour: number; worstOther: number } {
  const rows: string[] = [];
  let worstNeighbour = Infinity;
  let worstOther = Infinity;
  for (const ot of overtones) {
    const ctx = voiceCtx();
    const v = new Voice(ctx, { preset: 'throat', overtone: ot, human: 0 });
    const { l } = play(v, ctx, held(note, 1.6), 1.7);
    const f0 = mtof(note);
    const env = harmonicEnvelope(l, f0, Math.round(0.6 * SR), Math.round(1.55 * SR), 4000);
    const w = env.db[ot - 1];
    const nb = Math.max(env.db[ot - 2], env.db[ot]);
    let other = -Infinity;
    env.f.forEach((f, i) => {
      if (f > 300 && i !== ot - 1) other = Math.max(other, env.db[i]);
    });
    worstNeighbour = Math.min(worstNeighbour, w - nb);
    worstOther = Math.min(worstOther, w - other);
    rows.push(`overtone ${String(ot).padStart(2)} (${(ot * f0).toFixed(0)} Hz over ${f0.toFixed(1)} Hz): ${(w - nb).toFixed(1)} dB over its neighbours, ${(w - other).toFixed(1)} dB over anything else above 300 Hz, ${(w - env.db[0]).toFixed(1)} dB against the fundamental`);
  }
  return { rows, worstNeighbour, worstOther };
}

/** The onsets: the energy above 3 kHz in the first 30 ms of a note against the 30 ms after 200 ms, for soft, h and hard. */
export function onsetReport(): string[] {
  const rows: string[] = [];
  for (const onset of ['soft', 'h', 'hard'] as const) {
    const ctx = voiceCtx();
    const v = new Voice(ctx, { ...STILL, onset, attack: 0.005, breath: 0.1 });
    const { l } = play(v, ctx, held(57, 0.6), 0.7);
    const e0 = bandDb(l, 3000, 12000, 0, Math.round(0.03 * SR));
    const e1 = bandDb(l, 3000, 12000, Math.round(0.2 * SR), Math.round(0.23 * SR));
    const v0 = rmsDb(l, 0, Math.round(0.03 * SR));
    const v1 = rmsDb(l, Math.round(0.2 * SR), Math.round(0.23 * SR));
    rows.push(`onset ${onset.padEnd(4)}: first 30 ms against the note at 200 ms: above 3 kHz ${(e0 - e1 >= 0 ? '+' : '') + (e0 - e1).toFixed(1)} dB, overall ${(v0 - v1 >= 0 ? '+' : '') + (v0 - v1).toFixed(1)} dB`);
  }
  return rows;
}

/** 8. CPU: ms per second of audio (best of three). */
export function cpu(preset: string, notes: number[], seconds = 6): number {
  let best = Infinity;
  for (let k = 0; k < 3; k++) {
    const ctx = voiceCtx();
    const v = new Voice(ctx, preset);
    const l = new Float64Array(64);
    const r = new Float64Array(64);
    for (const n of notes) v.noteOn(n, 0.8, 0, 0);
    for (let i = 0; i < 300; i++) v.process(l, r, 64);
    const blocks = Math.round((seconds * SR) / 64);
    const t0 = performance.now();
    for (let i = 0; i < blocks; i++) {
      ctx.transport.beat += 64 / 24000;
      v.process(l, r, 64);
    }
    best = Math.min(best, (performance.now() - t0) / seconds);
  }
  return best;
}

// ── main ─────────────────────────────────────────────────────────────────────

const isMain = typeof process !== 'undefined' && /voice-lab/.test(process.argv[1] ?? '');
if (isMain) {
  const only = process.argv[2] ?? '';
  const want = (s: string): boolean => !only || only === s;
  if (want('formants')) {
    const f = formantReport();
    console.log(`1. formants: the first three peaks of a still note at ${mtof(ENV_NOTE).toFixed(1)} Hz against the table (worst ${f.worst.toFixed(1)} %)`);
    for (const r of f.rows) console.log('   ' + r);
  }
  if (want('vowels')) {
    const v = vowelReport();
    console.log(`2. per-note vowels (alto; worst F1/F2 error ${v.worst.toFixed(1)} %)`);
    for (const r of v.rows) console.log('   ' + r);
  }
  if (want('tuning')) {
    const t = tuningReport();
    console.log(`3. tuning, human 0, no vibrato (worst ${t.worst.toFixed(2)} cents)`);
    for (const r of t.rows) console.log('   ' + r);
  }
  if (want('sweep')) {
    const s = sweepReport();
    console.log('4. vowel automation');
    for (const r of s.rows) console.log('   ' + r);
    const tr = vowelEnvTrace();
    console.log(`   vowelEnv 2, vowelTime 40 ms (ee -> ah): position at ${tr.filter((_, i) => i % 6 === 0).map((p) => `${(p.t * 1000).toFixed(0)} ms ${p.pos.toFixed(2)}`).join(', ')}`);
  }
  if (want('choir')) {
    console.log('5. choir chords');
    for (const [p, n] of [['choir-aah', [48, 55, 60, 64]], ['choir-ooh', [48, 55, 60, 64]], ['choir-high', [72, 76, 79]], ['monks', [40, 47, 52]], ['gang-shout', [57, 64]], ['chop-pad', [60, 64, 67]]] as [string, number[]][]) console.log('   ' + choirReport(p, n).row);
  }
  if (want('chop')) {
    console.log('6. chops');
    console.log('   ' + chopReport().row);
  }
  if (want('slide')) {
    console.log('7. legato slide');
    for (const r of slideReport().rows) console.log('   ' + r);
  }
  if (want('throat')) {
    const t = throatReport();
    console.log('   throat (the whistle), over E2');
    for (const r of t.rows) console.log('   ' + r);
  }
  if (want('onset')) {
    console.log('   onsets');
    for (const r of onsetReport()) console.log('   ' + r);
  }
  if (want('cpu')) {
    console.log('8. CPU (ms per second of audio, best of three)');
    console.log(`   choir-aah, 4 notes held: ${cpu('choir-aah', [48, 55, 60, 64]).toFixed(2)}`);
    console.log(`   vox-lead, one note: ${cpu('vox-lead', [69]).toFixed(2)}`);
    for (const p of Object.keys(VOICE_PRESETS)) console.log(`   ${p.padEnd(12)} 3 notes held: ${cpu(p, [57, 60, 64]).toFixed(2)}`);
  }
}
