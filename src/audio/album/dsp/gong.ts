/**
 * Long ringing struck metal (a tam-tam, a singing bowl, a temple bell, a thunder sheet, a pair of crash cymbals) rendered once into two
 * mono buffers, the way dsp/cymbal.ts renders cymbals: a "body" layer with the low modes, which every strike sounds, and a "bright" layer
 * with the upper modes, a cloud of dense partials and the strike noise, which the player mixes in by velocity (a soft stroke barely wakes
 * the upper modes). Every mode can be a doublet (two unequal modes a few tenths of a hertz to a few hertz apart, the stronger at its
 * frequency: the slow beating of a bowl or a bell) and can swell (its envelope is (1 - e^(-t/swell)) e^(-t/tau): the tam-tam, whose
 * energy climbs into the upper partials after the stroke). Deterministic: the cloud comes from a seeded generator.
 */
import { Noise, Rng, TAU } from './core';
import { Biquad } from './filters';

/** A mode: frequency (Hz), time to fall 40 dB (s), level, beating (Hz between the two halves of a doublet; 0 = a single mode), swell time (s; 0 = none). */
export type GongMode = readonly [hz: number, t40: number, level: number, beat: number, swell: number];

export interface GongSpec {
  seed: number;
  /** Length in seconds (the last 10 % is faded out). */
  seconds: number;
  /** Contact time of the strike (ms): every mode rises over it (a raised cosine), so the onset is never a step. */
  contact: number;
  /** The low modes: the body layer. */
  body: readonly GongMode[];
  /** The upper modes: the bright layer. */
  upper?: readonly GongMode[];
  /** A cloud of `n` partials log-spread between fLo and fHi (the bright layer); the time to fall 40 dB is t40 * (1000 / f) ^ alpha. */
  cloud?: { n: number; fLo: number; fHi: number; t40: number; alpha: number; level: number; tilt: number; swell: number; swellExp: number };
  /** Band-passed noise in the bright layer (the roar of a thunder sheet, the wash of a cymbal, the knock of a log). */
  noise?: { hz: number; q: number; t40: number; level: number; swell: number };
}

export interface GongBuffer {
  body: Float32Array;
  bright: Float32Array;
  sr: number;
}

const LN100 = Math.log(100);

/** Adds one (possibly swelling) damped sinusoid into `buf`, with a raised-cosine onset of `onset` samples. */
function addMode(buf: Float64Array, sr: number, hz: number, t40: number, amp: number, swell: number, phase: number, onset: number): void {
  if (hz <= 0 || hz >= sr * 0.45 || amp === 0) return;
  const n = buf.length;
  const w = (TAU * hz) / sr;
  const tau = t40 / LN100;
  // y = A sin(w t + phase) e^(-t/tau): a two-pole recurrence; a swell subtracts the same sinusoid decaying at 1/tau + 1/swell
  const run = (decay: number, a: number): void => {
    const r = Math.exp(-1 / (decay * sr));
    const c = 2 * r * Math.cos(w);
    const rr = r * r;
    let y1 = a * Math.sin(phase);
    let y2 = (a * Math.sin(phase - w)) / r;
    // past 14 time constants the mode is 120 dB down: stop there
    const end = Math.min(n, Math.ceil(decay * sr * 14));
    for (let i = 0; i < end; i++) {
      const y = c * y1 - rr * y2;
      y2 = y1;
      y1 = y;
      // y2 is now the sample for i (the recurrence runs one ahead)
      const v = y2;
      buf[i] += i < onset ? v * 0.5 * (1 - Math.cos((Math.PI * i) / onset)) : v;
    }
  };
  run(tau, amp);
  if (swell > 0) run(1 / (1 / tau + 1 / swell), -amp);
}

/** Renders the two layers of a gong-like sound. Cost grows with the number of modes x seconds (a 13 s tam-tam about 0.3 s at 48 kHz). */
export function renderGong(sr: number, spec: GongSpec): GongBuffer {
  const n = Math.round(spec.seconds * sr);
  const body = new Float64Array(n);
  const bright = new Float64Array(n);
  const rng = new Rng(spec.seed);
  const onset = Math.max(2, Math.round((spec.contact / 1000) * sr));
  const modes = (buf: Float64Array, list: readonly GongMode[]): void => {
    for (const [hz, t40, level, beat, swell] of list) {
      const ph = rng.next() * TAU;
      if (beat > 0) {
        // the two halves of a doublet are unequal (an object is never perfectly round): the beating dips, it does not vanish; the
        // stronger half sounds the mode's frequency (the pitch that is heard), the weaker one is `beat` Hz above it
        addMode(buf, sr, hz, t40, level * 0.6, swell, ph, onset);
        addMode(buf, sr, hz + beat, t40, level * 0.4, swell, ph, onset);
      } else addMode(buf, sr, hz, t40, level, swell, ph, onset);
    }
  };
  modes(body, spec.body);
  if (spec.upper) modes(bright, spec.upper);
  const c = spec.cloud;
  if (c) {
    const lo = Math.log(c.fLo);
    const hi = Math.log(c.fHi);
    for (let k = 0; k < c.n; k++) {
      // stratified log spacing with jitter: dense but never two partials on top of each other
      const f = Math.exp(lo + ((hi - lo) * (k + 0.15 + 0.7 * rng.next())) / c.n);
      const t40 = c.t40 * Math.pow(1000 / f, c.alpha) * (0.75 + 0.5 * rng.next());
      const amp = c.level * (0.4 + 0.6 * rng.next()) * Math.pow(f / c.fLo, c.tilt / 6.02);
      const swell = c.swell > 0 ? c.swell * Math.pow(f / c.fLo, c.swellExp) * (0.7 + 0.6 * rng.next()) : 0;
      addMode(bright, sr, f, t40, amp, swell, rng.next() * TAU, onset);
    }
  }
  const nz = spec.noise;
  if (nz) {
    const src = new Noise(spec.seed * 31 + 7);
    const bp = new Biquad().bandpass(nz.hz, nz.q, sr);
    const k = Math.exp(-LN100 / (nz.t40 * sr));
    const ks = nz.swell > 0 ? Math.exp(-1 / (nz.swell * sr)) : 0;
    let e = 1;
    let s = 1;
    for (let i = 0; i < n; i++) {
      const env = nz.swell > 0 ? e * (1 - s) : e;
      const rise = i < onset ? 0.5 * (1 - Math.cos((Math.PI * i) / onset)) : 1;
      bright[i] += bp.process(src.next()) * env * rise * nz.level;
      e *= k;
      s *= ks;
    }
  }
  // a DC blocker (12 Hz) on both layers: low modes struck from rest ring around a net displacement
  const R = Math.exp((-TAU * 12) / sr);
  for (const buf of [body, bright]) {
    let x1 = 0;
    let y1 = 0;
    for (let i = 0; i < n; i++) {
      const y = buf[i] - x1 + R * y1;
      x1 = buf[i];
      y1 = y;
      buf[i] = y;
    }
  }
  // fade out the last 10 %, then normalise both layers together (the body alone peaks at 0.9 at most)
  const fadeStart = Math.floor(n * 0.9);
  for (let i = fadeStart; i < n; i++) {
    const g = 0.5 + 0.5 * Math.cos((Math.PI * (i - fadeStart)) / (n - fadeStart));
    body[i] *= g;
    bright[i] *= g;
  }
  let peak = 1e-9;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(body[i] + bright[i]), Math.abs(body[i]));
  const g = 0.9 / peak;
  const out = { body: new Float32Array(n), bright: new Float32Array(n), sr };
  for (let i = 0; i < n; i++) {
    out.body[i] = body[i] * g;
    out.bright[i] = bright[i] * g;
  }
  return out;
}
