/**
 * The world percussion (s.worldKit), measured: every part's lowest strong mode and its time to fall 40 dB against its recipe, the tuned
 * parts against their notes, the tabla's bent `ge`, the crowd's clap, the tam-tam's swell and ring, velocity and mutes, the kits' balance
 * and their CPU. The tests (tests/album-worldkit.test.ts) use these functions.
 *   node sandbox/album/run.mjs sandbox/album/lab/worldkit-lab.ts [kit]
 */
import { Transport } from '../../../src/audio/album/instrument';
import { FLAG } from '../../../src/audio/album/instrument';
import { WORLD_KITS, WorldKit } from '../../../src/audio/album/instruments/world-kit';
import type { WorldKitOpts } from '../../../src/audio/album/instruments/world-kit';
import { Key } from '../../../src/audio/album/theory';
import { autocorrPitch, fft } from '../../../src/audio/analysis';
import { LoudnessMeter } from '../../../src/audio/album/measure';

export const SR = 48000;

export interface Played {
  l: Float64Array;
  r: Float64Array;
  m: Float64Array;
  inst: WorldKit;
}

export interface Hit {
  t: number;
  part: string;
  vel?: number;
  flags?: number;
}

/** Plays hits on a kit (`opts` a preset name or options) for `seconds`, in blocks of `block` samples (default 64). */
export function play(opts: WorldKitOpts | string, hits: Hit[], seconds: number, o: { key?: Key | null; seed?: number; block?: number; prepare?: boolean } = {}): Played {
  const ctx = { sr: SR, bpm: 120, barBeats: 4, transport: new Transport(), seed: o.seed ?? 7 };
  const inst = new WorldKit(ctx, opts, () => o.key ?? null);
  if (o.prepare !== false) inst.prepare(new Set(hits.map((h) => h.part)));
  const n = Math.round(seconds * SR);
  const l = new Float64Array(n);
  const r = new Float64Array(n);
  const block = o.block ?? 64;
  const bl = new Float64Array(64);
  const br = new Float64Array(64);
  const evs = [...hits].sort((a, b) => a.t - b.t);
  let e = 0;
  let pos = 0;
  while (pos < n) {
    while (e < evs.length && Math.round(evs[e].t * SR) <= pos) {
      const h = evs[e++];
      inst.hit(h.part, h.vel ?? 0.8, 0, h.flags ?? 0);
    }
    let m = Math.min(block, 64, n - pos);
    if (e < evs.length) m = Math.min(m, Math.max(1, Math.round(evs[e].t * SR) - pos));
    bl.fill(0, 0, m);
    br.fill(0, 0, m);
    inst.process(bl, br, m);
    l.set(bl.subarray(0, m), pos);
    r.set(br.subarray(0, m), pos);
    pos += m;
  }
  const mono = new Float64Array(n);
  for (let i = 0; i < n; i++) mono[i] = (l[i] + r[i]) * 0.5;
  return { l, r, m: mono, inst };
}

/** One stroke on one part, alone (the hit at 0). */
export function stroke(kit: string, part: string, vel = 0.8, flags = 0, seconds?: number, extra: Partial<WorldKitOpts> = {}, key: Key | null = null): Played {
  const probe = new WorldKit({ sr: SR, bpm: 120, barBeats: 4, transport: new Transport(), seed: 7 }, { preset: kit, ...extra }, () => key);
  const t40 = probe.recipe(part).t40;
  return play({ preset: kit, ...extra }, [{ t: 0, part, vel, flags }], seconds ?? Math.min(16, Math.max(0.6, t40 * 1.6 + 0.3)), { key });
}

// ── spectra ──────────────────────────────────────────────────────────────────

/** Power spectrum of x[a, b) with a Hann window, zero-padded to nfft. */
export function spectrum(x: ArrayLike<number>, a: number, b: number, nfft: number): Float64Array {
  const re = new Float64Array(nfft);
  const im = new Float64Array(nfft);
  const len = Math.min(b - a, nfft);
  for (let i = 0; i < len; i++) re[i] = (x[a + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 0.5)) / len));
  fft(re, im);
  const p = new Float64Array(nfft / 2);
  for (let k = 0; k < nfft / 2; k++) p[k] = re[k] * re[k] + im[k] * im[k];
  return p;
}

const pow2 = (n: number): number => {
  let p = 1;
  while (p < n) p *= 2;
  return p;
};

/** Parabolic interpolation of a peak on log power: the frequency in Hz. */
function interp(p: Float64Array, k: number, nfft: number): number {
  const a = Math.log(p[k - 1] + 1e-300);
  const b = Math.log(p[k] + 1e-300);
  const c = Math.log(p[k + 1] + 1e-300);
  const d = a - 2 * b + c;
  const off = d < 0 ? (0.5 * (a - c)) / d : 0;
  return ((k + off) * SR) / nfft;
}

/**
 * The lowest strong mode: the lowest spectral peak within 15 dB of the strongest, between 25 Hz and 12 kHz, over the first part of the
 * sound. `band`: for the parts that are a band of noise rather than modes (the crowd's hands), the peak of the spectrum smoothed over a
 * third of an octave.
 */
export function lowestStrong(x: ArrayLike<number>, t0: number, t1: number, smooth = false, repeats = 1, period = 0): number {
  const bandPeak = smooth;
  const a = Math.round(t0 * SR);
  const b = Math.round(t1 * SR);
  const nfft = pow2(Math.max(65536, (b - a) * 4));
  let p = spectrum(x, a, b, nfft);
  // several strokes `period` s apart: their spectra averaged (a band of noise measured on one stroke wanders by a tenth of an octave)
  for (let r = 1; r < repeats; r++) {
    const q = spectrum(x, a + Math.round(r * period * SR), b + Math.round(r * period * SR), nfft);
    for (let k = 0; k < p.length; k++) p[k] += q[k];
  }
  if (smooth) {
    const q = new Float64Array(p.length);
    for (let k = 1; k < p.length; k++) {
      const lo = Math.max(1, Math.floor(k / Math.pow(2, 1 / 6)));
      const hi = Math.min(p.length - 1, Math.ceil(k * Math.pow(2, 1 / 6)));
      let s = 0;
      for (let j = lo; j <= hi; j++) s += p[j];
      q[k] = s / (hi - lo + 1);
    }
    p = q;
  }
  const k0 = Math.ceil((25 * nfft) / SR);
  const k1 = Math.floor((12000 * nfft) / SR);
  let max = 0;
  for (let k = k0; k <= k1; k++) max = Math.max(max, p[k]);
  if (bandPeak) {
    for (let k = k0; k <= k1; k++) if (p[k] === max) return (k * SR) / nfft;
  }
  const thr = max * Math.pow(10, -1.5);
  for (let k = k0; k <= k1; k++) if (p[k] >= thr && p[k] >= p[k - 1] && p[k] >= p[k + 1]) return interp(p, k, nfft);
  return 0;
}

/** The frequency of the peak nearest `near` Hz (within a third of an octave), over x[t0, t1): for tuning to a cent. */
export function peakNear(x: ArrayLike<number>, near: number, t0: number, t1: number): number {
  const a = Math.round(t0 * SR);
  const b = Math.round(t1 * SR);
  const nfft = pow2(Math.max(262144, (b - a) * 4));
  const p = spectrum(x, a, b, nfft);
  const lo = Math.floor((near * Math.pow(2, -1 / 3) * nfft) / SR);
  const hi = Math.ceil((near * Math.pow(2, 1 / 3) * nfft) / SR);
  let best = lo;
  for (let k = lo; k <= hi; k++) if (p[k] > p[best]) best = k;
  return interp(p, best, nfft);
}

export const cents = (f: number, ref: number): number => 1200 * Math.log2(f / ref);

// ── envelopes ────────────────────────────────────────────────────────────────

/** x band-passed around f (a two-pole band-pass, q 3), to follow one mode. */
export function band(x: ArrayLike<number>, f: number, q = 3): Float64Array {
  const w0 = (2 * Math.PI * Math.min(f, SR * 0.45)) / SR;
  const al = Math.sin(w0) / (2 * q);
  const a0 = 1 + al;
  const b0 = al / a0;
  const a1 = (-2 * Math.cos(w0)) / a0;
  const a2 = (1 - al) / a0;
  const y = new Float64Array(x.length);
  let z1 = 0;
  let z2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i];
    const o = b0 * v + z1;
    z1 = -a1 * o + z2;
    z2 = -b0 * v - a2 * o;
    y[i] = o;
  }
  return y;
}

/** RMS envelope in dB, window `win` s, hop 1 ms. */
export function envelope(x: ArrayLike<number>, win: number): { t: number[]; db: number[] } {
  const w = Math.max(8, Math.round(win * SR));
  const h = Math.round(0.001 * SR);
  const t: number[] = [];
  const d: number[] = [];
  let s = 0;
  for (let i = 0; i < w && i < x.length; i++) s += x[i] * x[i];
  for (let a = 0; a + w <= x.length; a += h) {
    if (a > 0) for (let i = a - h; i < a; i++) s += x[i + w] * x[i + w] - x[i] * x[i];
    t.push((a + w / 2) / SR);
    d.push(10 * Math.log10(Math.max(s / w, 1e-30)));
  }
  return { t, db: d };
}

/**
 * How long x takes to fall 40 dB, from the slope of its envelope (dB per second, a least-squares line through the envelope from where it
 * has fallen 5 dB below its peak to where it is 25 dB below it for good), as reverberation times are measured from T20; the envelope's
 * window is two periods of f (at least 4 ms, or `win`: a long ring that beats is followed over a 25th of its length). Also the time from the peak until it is 40 dB below it for good (`raw`).
 */
export function decay(x: ArrayLike<number>, f: number, win = 0): { peakAt: number; t: number; raw: number } {
  const e = envelope(x, Math.max(0.004, 2 / f, win));
  let pk = -1e9;
  let pi = 0;
  e.db.forEach((v, i) => {
    if (v > pk) {
      pk = v;
      pi = i;
    }
  });
  let a = pi;
  while (a < e.db.length - 1 && e.db[a] > pk - 5) a++;
  let b = a;
  for (let i = a; i < e.db.length; i++) if (e.db[i] > pk - 25) b = i;
  let raw = pi;
  for (let i = pi; i < e.db.length; i++) if (e.db[i] > pk - 40) raw = i;
  let st = 0;
  let sv = 0;
  let stt = 0;
  let stv = 0;
  const m = b - a + 1;
  for (let i = a; i <= b; i++) {
    st += e.t[i];
    sv += e.db[i];
    stt += e.t[i] * e.t[i];
    stv += e.t[i] * e.db[i];
  }
  const slope = m > 2 ? (m * stv - st * sv) / (m * stt - st * st) : -1e9;
  return { peakAt: e.t[pi], t: slope < 0 ? 40 / -slope : Infinity, raw: e.t[raw] - e.t[pi] };
}

/** The band-pass that follows a mode: its ring (q / (pi f)) a fifteenth of the mode's at most, q 1.5 to 10 (noise bands 1.5). */
export const bandQ = (f: number, t40: number, noiseOnly: boolean): number => (noiseOnly ? 1.5 : Math.max(1.5, Math.min(10, (f * t40) / 15)));

/** What a part's recipe says and what its stroke measures: the lowest strong mode and the time its band takes to fall 40 dB. */
export function partReport(kit: string, part: string, extra: Partial<WorldKitOpts> = {}, key: Key | null = null): { wantF: number; f: number; wantT: number; t: number; broadT: number } {
  const p = stroke(kit, part, 0.8, 0, undefined, extra, key);
  const want = p.inst.recipe(part);
  const noiseOnly = (WORLD_KITS[kit].parts[part].strike?.modes.length ?? 1) === 0;
  const win = Math.min(1.5, Math.max(0.06, want.t40 * 0.6));
  // a band of noise: eight strokes half a second apart, their spectra averaged
  const many = noiseOnly ? play({ preset: kit, ...extra }, Array.from({ length: 8 }, (_, i) => ({ t: i * 0.5, part })), 4, { key }).m : p.m;
  const f = lowestStrong(many, 0.002, 0.002 + win, noiseOnly, noiseOnly ? 8 : 1, 0.5);
  const t = decay(band(p.m, f, bandQ(f, want.t40, noiseOnly)), f, want.t40 / 25).t;
  const broadT = decay(p.m, 200).raw;
  return { wantF: want.f, f, wantT: want.t40, t, broadT };
}

/** A tuned part's pitch in cents from its note (the frequency of its lowest mode, measured after the strike's bend). */
export function tuningOf(kit: string, part: string, extra: Partial<WorldKitOpts> = {}, key: Key | null = null): { want: number; got: number; cents: number } {
  const p = stroke(kit, part, 0.8, 0, undefined, extra, key);
  const want = p.inst.recipe(part).f;
  const t40 = p.inst.recipe(part).t40;
  const got = peakNear(p.m, want, 0.12, 0.12 + Math.min(1.5, Math.max(0.3, t40 * 0.7)));
  return { want, got, cents: cents(got, want) };
}

/** Frequency of x over time from its positive zero crossings after a low-pass (for the tabla's ge): [t, Hz][] */
export function pitchTrack(x: ArrayLike<number>, fMax: number, until: number): [number, number][] {
  // two one-pole low-passes at fMax: the fundamental alone
  const k = 1 - Math.exp((-2 * Math.PI * fMax) / SR);
  let a = 0;
  let b = 0;
  const y = new Float64Array(Math.round(until * SR));
  for (let i = 0; i < y.length; i++) {
    a += k * ((x[i] ?? 0) - a);
    b += k * (a - b);
    y[i] = b;
  }
  const cross: number[] = [];
  for (let i = 1; i < y.length; i++) if (y[i - 1] < 0 && y[i] >= 0) cross.push(i - 1 + -y[i - 1] / (y[i] - y[i - 1]));
  const out: [number, number][] = [];
  for (let i = 1; i < cross.length; i++) out.push([(cross[i] + cross[i - 1]) / 2 / SR, SR / (cross[i] - cross[i - 1])]);
  return out;
}

/** The tabla's ge: its pitch over the first 30 ms after the strike (4 to 34 ms) and around 0.15 s (135 to 165 ms), and the rise in semitones. */
export function geRise(flags = 0): { start: number; at150: number; semis: number } {
  const p = stroke('tabla', 'ge', 0.8, flags, 0.4);
  const n = Math.round(0.03 * SR);
  const start = autocorrPitch(p.m, SR, Math.round(0.004 * SR), n, 60, 200).freq;
  const at150 = autocorrPitch(p.m, SR, Math.round(0.135 * SR), n, 60, 200).freq;
  return { start, at150, semis: 12 * Math.log2(at150 / start) };
}

/** Onsets in x: peaks of the energy above 4 kHz (0.25 ms frames) that rise 6 dB over the frame 1 ms before and stand within 30 dB of the loudest. */
export function onsets(x: ArrayLike<number>, from: number, to: number): number[] {
  // a high-pass (three one-pole stages): the clicks of the hands
  const k = 1 - Math.exp((-2 * Math.PI * 4000) / SR);
  let a = 0;
  let b = 0;
  let c = 0;
  const i0 = Math.round(from * SR);
  const i1 = Math.round(to * SR);
  const h = new Float64Array(i1 - i0);
  for (let i = 0; i < i1; i++) {
    const v = x[i] ?? 0;
    a += k * (v - a);
    const y1 = v - a;
    b += k * (y1 - b);
    const y2 = y1 - b;
    c += k * (y2 - c);
    if (i >= i0) h[i - i0] = y2 - c;
  }
  const fr = Math.round(0.00025 * SR);
  const e: number[] = [];
  for (let s = 0; s + fr <= h.length; s += fr) {
    let q = 0;
    for (let i = s; i < s + fr; i++) q += h[i] * h[i];
    e.push(10 * Math.log10(q / fr + 1e-30));
  }
  const max = Math.max(...e);
  const out: number[] = [];
  for (let i = 4; i < e.length - 1; i++) {
    if (e[i] < max - 30 || e[i] < e[i - 1] || e[i] < e[i + 1]) continue;
    if (e[i] - Math.min(e[i - 4], e[i - 3]) < 6) continue;
    if (out.length && i * fr / SR + from - out[out.length - 1] < 0.0008) continue;
    out.push(from + (i * fr) / SR);
  }
  return out;
}

/** Spectral centroid (Hz) of x[t0, t1). */
export function centroidOf(x: ArrayLike<number>, t0: number, t1: number): number {
  const a = Math.round(t0 * SR);
  const b = Math.round(t1 * SR);
  const nfft = pow2(Math.max(8192, b - a));
  const p = spectrum(x, a, b, nfft);
  let s = 0;
  let w = 0;
  for (let k = 1; k < p.length; k++) {
    const f = (k * SR) / nfft;
    if (f < 20 || f > 16000) continue;
    s += p[k];
    w += p[k] * f;
  }
  return w / Math.max(s, 1e-30);
}

/** A part at velocity 1 against 0.3: level (dB, the energy of the first window) and brightness (centroid ratio) of the stroke. */
export function velocityCheck(kit: string, part: string): { db: number; bright: number } {
  const hi = stroke(kit, part, 1, 0, 1.6);
  const lo = stroke(kit, part, 0.3, 0, 1.6);
  const t40 = hi.inst.recipe(part).t40;
  const win = Math.min(0.15, Math.max(0.05, t40 * 0.5));
  const en = (x: Float64Array): number => {
    let s = 0;
    for (let i = 0; i < Math.round(win * SR); i++) s += x[i] * x[i];
    return s;
  };
  return { db: 10 * Math.log10(en(hi.m) / en(lo.m)), bright: centroidOf(hi.m, 0, win) / centroidOf(lo.m, 0, win) };
}

/** A muted stroke's ring against a normal one (the band of its lowest strong mode, from its peak until 40 dB below for good): how many times shorter. */
export function muteCheck(kit: string, part: string): { open: number; muted: number; ratio: number } {
  const open = partReport(kit, part);
  const m = stroke(kit, part, 0.8, FLAG.MUTE);
  const noiseOnly = (WORLD_KITS[kit].parts[part].strike?.modes.length ?? 1) === 0;
  const muted = decay(band(m.m, open.f, bandQ(open.f, open.wantT, noiseOnly)), open.f).raw;
  const openRaw = decay(band(stroke(kit, part).m, open.f, bandQ(open.f, open.wantT, noiseOnly)), open.f).raw;
  return { open: openRaw, muted, ratio: openRaw / Math.max(muted, 1e-6) };
}

/** The tam-tam: when its loudest moment comes (RMS over 50 ms) and how long it rings (the whole sound, 40 dB down). */
export function tamtam(): { loudestAt: number; rings: number } {
  const p = stroke('orchestral', 'tamtam', 0.8, 0, 14);
  const e = envelope(p.m, 0.05);
  let pk = -1e9;
  let at = 0;
  e.db.forEach((v, i) => {
    if (v > pk) {
      pk = v;
      at = e.t[i];
    }
  });
  return { loudestAt: at, rings: decay(p.m, 100).raw };
}

/** The loudest momentary loudness (LUFS, 400 ms) of one stroke: how the parts of a kit are balanced. */
export function strokeLoudness(kit: string, part: string, vel = 0.8): number {
  const p = stroke(kit, part, vel, 0, 1.2);
  const meter = new LoudnessMeter(SR);
  meter.push(p.l, p.r, p.l.length);
  return LoudnessMeter.toLufs(Math.max(...meter.blocks));
}

/** A typical bar of every kit, 16 steps (the levels lab and the Sound Check use these). */
export const TYPICAL: Record<string, Record<string, string>> = {
  taiko: { odaiko: 'X.......X.....x.', chu: '..x.x.x...x.x.x.', shime: 'x.x.x.x.x.x.x.x.', ka: '...x...x...x...x', clack: '' },
  tabla: { ge: 'x.x.........x...', ka: '..........x.....', na: 'x...x...x.....x.', tin: '......x.....x...', tun: '', te: '.x.x...x.x.x...x' },
  darbuka: { doum: 'x.......x.......', tek: '..x...x.....x...', ka: '.x.x.x.x.x.x.x.x', slap: '', roll: '..............x.' },
  orchestral: { timpLo: 'X.......x.......', timpHi: '....x.......x...', granCassa: 'x...............', tamtam: '', piatti: '', snare: '..x...x...x...xx' },
  crowd: { stomp: 'x.x.....x.x.....', clap: '....x.......x...', snap: '' },
  temple: { bowl: 'x...............', bell: '', gong: '........x.......', mokugyo: 'x...x...x...x...', chime: '............x...' },
  metal: { anvil: 'x.....x.....x...', pipe: '....x.......x...', sheet: '', chain: '', clank: '..x...x...x...x.', hammer: 'x.......x.......' },
};

/** CPU (ms per second of audio) of a kit playing its typical bar at 120 BPM, with every part also struck once a bar (`busy`). */
export function cpu(kit: string, extra: Partial<WorldKitOpts> = {}, seconds = 8): number {
  const step = 60 / 120 / 4;
  const lanes = TYPICAL[kit];
  const hits: Hit[] = [];
  const bars = Math.ceil(seconds / (16 * step));
  for (let b = 0; b < bars; b++) {
    for (const [part, lane] of Object.entries(lanes)) {
      for (let i = 0; i < 16; i++) {
        const c = lane[i] ?? '.';
        if (c !== '.' && c !== undefined) hits.push({ t: (b * 16 + i) * step, part, vel: c === 'X' ? 1 : 0.8, flags: c === 'X' ? FLAG.ACCENT : 0 });
      }
      if (!lane.includes('x') && !lane.includes('X')) hits.push({ t: (b * 16 + 15) * step, part, vel: 0.7 });
    }
  }
  // a warm-up that also builds the buffers of the long ringing parts (they are built once per track, not per second)
  play({ preset: kit, ...extra }, hits, 0.5);
  const t0 = performance.now();
  play({ preset: kit, ...extra }, hits.filter((h) => h.t < seconds), seconds);
  return (performance.now() - t0) / seconds;
}

// ── the report ───────────────────────────────────────────────────────────────

if (typeof process !== 'undefined' && process.argv[1]?.includes('worldkit-lab')) {
  const only = process.argv[2];
  const f1 = (x: number): string => x.toFixed(x >= 100 ? 0 : x >= 10 ? 1 : 2);
  console.log('Every part: the lowest strong mode and the time its band takes to fall 40 dB, against the recipe (velocity 0.8)');
  console.log('kit         part        recipe Hz   got Hz    err %   recipe t40  got t40   err %   broadband t40');
  for (const [kit, def] of Object.entries(WORLD_KITS)) {
    if (only && kit !== only) continue;
    for (const part of Object.keys(def.parts)) {
      const r = partReport(kit, part);
      console.log(
        `${kit.padEnd(12)}${part.padEnd(12)}${f1(r.wantF).padStart(9)} ${f1(r.f).padStart(9)} ${(((r.f / r.wantF) - 1) * 100).toFixed(1).padStart(7)} ${f1(r.wantT).padStart(10)} ${f1(r.t).padStart(9)} ${(((r.t / r.wantT) - 1) * 100).toFixed(1).padStart(7)} ${f1(r.broadT).padStart(10)}`,
      );
    }
  }
  if (!only || only === 'tabla' || only === 'orchestral' || only === 'temple' || only === 'metal') {
    console.log('\nTuned parts, in cents from their notes (key A minor; then the option moved)');
    const am = new Key('A', 'minor');
    const cases: [string, string, Partial<WorldKitOpts>][] = [
      ['tabla', 'na', {}], ['tabla', 'tin', {}], ['tabla', 'tun', {}], ['tabla', 'tun', { tune: 'D4' }],
      ['orchestral', 'timpLo', {}], ['orchestral', 'timpHi', {}], ['orchestral', 'timpLo', { timpLoNote: 'D2' }],
      ['temple', 'bowl', {}], ['temple', 'bowl', { bowlNote: 'E4' }], ['metal', 'pipe', {}], ['metal', 'pipe', { pipeNote: 'C5' }],
    ];
    for (const [kit, part, ex] of cases) {
      const t = tuningOf(kit, part, ex, am);
      console.log(`${kit.padEnd(12)}${part.padEnd(8)}${JSON.stringify(ex).padEnd(24)} want ${t.want.toFixed(2).padStart(8)} Hz  got ${t.got.toFixed(2).padStart(8)} Hz  ${t.cents.toFixed(2).padStart(6)} cents`);
    }
  }
  if (!only || only === 'tabla') {
    const g = geRise();
    const gr = geRise(FLAG.RIM);
    console.log(`\nTabla ge: ${g.start.toFixed(1)} Hz over its first 30 ms, ${g.at150.toFixed(1)} Hz at 0.15 s: up ${g.semis.toFixed(2)} semitones (with r, no heel: ${gr.semis.toFixed(2)})`);
  }
  if (!only || only === 'crowd') {
    console.log('\nCrowd clap: onsets within 40 ms of the first (people 12, then 4 and 24); three hits of one render, then the first hit again');
    for (const people of [12, 4, 24]) {
      const p = play({ preset: 'crowd', people }, [{ t: 0, part: 'clap' }, { t: 0.5, part: 'clap' }, { t: 1, part: 'clap' }], 1.5);
      const counts = [0, 0.5, 1].map((t) => onsets(p.m, t, t + 0.045));
      console.log(`people ${String(people).padStart(2)}: ${counts.map((c) => `${c.length} onsets (${c.map((x) => ((x - c[0]) * 1000).toFixed(1)).join(' ')} ms)`).join(' | ')}`);
    }
  }
  if (!only || only === 'orchestral') {
    const t = tamtam();
    console.log(`\nTam-tam: loudest ${t.loudestAt.toFixed(2)} s after the stroke, rings ${t.rings.toFixed(1)} s (40 dB down)`);
  }
  console.log('\nVelocity 1 against 0.3 (level of the first window, centroid ratio; a fifth of an octave = 1.149), and a muted stroke');
  for (const [kit, def] of Object.entries(WORLD_KITS)) {
    if (only && kit !== only) continue;
    for (const part of Object.keys(def.parts)) {
      const v = velocityCheck(kit, part);
      const m = muteCheck(kit, part);
      console.log(`${kit.padEnd(12)}${part.padEnd(12)} +${v.db.toFixed(1).padStart(5)} dB  x${v.bright.toFixed(2)}   muted ${f1(m.muted)} s of ${f1(m.open)} s: ${m.ratio.toFixed(1)}x shorter`);
    }
  }
  console.log('\nBalance: the loudest 400 ms of one stroke at velocity 0.8 (LUFS), against the kit\'s first part');
  for (const [kit, def] of Object.entries(WORLD_KITS)) {
    if (only && kit !== only) continue;
    const names = Object.keys(def.parts);
    const ref = strokeLoudness(kit, names[0]);
    console.log(`${kit.padEnd(12)}${names.map((p) => `${p} ${(strokeLoudness(kit, p) - ref).toFixed(1)}`).join('  ')}   (${names[0]} ${ref.toFixed(1)} LUFS)`);
  }
  console.log('\nCPU: a typical bar at 120 BPM with every part struck at least once a bar (ms per second of audio)');
  for (const kit of Object.keys(WORLD_KITS)) {
    if (only && kit !== only) continue;
    console.log(`${kit.padEnd(12)}${cpu(kit).toFixed(2).padStart(6)}${kit === 'taiko' ? `   players 4: ${cpu(kit, { players: 4 }).toFixed(2)}` : kit === 'crowd' ? `   people 24: ${cpu(kit, { people: 24 }).toFixed(2)}` : ''}`);
  }
}
