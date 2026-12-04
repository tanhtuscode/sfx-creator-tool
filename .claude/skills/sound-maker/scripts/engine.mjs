// sound-maker engine: a small offline sampler and mixer for hand-authored audio.
// A score places every event explicitly (time, sample, pitch, level, pan, reverb send); nothing here is random,
// so a render is identical every time and every change the user asks for maps to one line in the score.
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { join, basename, isAbsolute } from "node:path";
import { homedir } from "node:os";

export const SR = 48000;
export const CACHE = process.env.SOUND_MAKER_CACHE || join(homedir(), ".cache", "sound-maker");
export const LIBS = { vsco: join(CACHE, "samples", "vsco"), vcsl: join(CACHE, "samples", "vcsl") };

// ---------- pitch and level ----------
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function midi(n) {
  if (typeof n === "number") return n;
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(n);
  if (!m) throw new Error(`bad note "${n}" (use e.g. C4, F#5, Bb3)`);
  return 12 * (Number(m[3]) + 1) + PC[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
}
export const hz = (n) => 440 * 2 ** ((midi(n) - 69) / 12);
export const db = (d) => 10 ** (d / 20);
const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
export function noteName(freq) {
  const m = 69 + 12 * Math.log2(freq / 440), r = Math.round(m);
  return { name: NAMES[((r % 12) + 12) % 12] + (Math.floor(r / 12) - 1), cents: Math.round((m - r) * 100) };
}

// ---------- decoding: any audio file -> 48 kHz stereo float, cached ----------
export function decode(file) {
  const key = createHash("sha1").update(file).digest("hex").slice(0, 12);
  const out = join(CACHE, "decoded", `${basename(file).replace(/[^\w.#-]/g, "_")}.${key}.f32`);
  if (!existsSync(out) || statSync(out).mtimeMs < statSync(file).mtimeMs) {
    mkdirSync(join(CACHE, "decoded"), { recursive: true });
    const r = spawnSync("ffmpeg", ["-v", "error", "-y", "-i", file, "-f", "f32le", "-ac", "2", "-ar", String(SR), out]);
    if (r.status !== 0) throw new Error(`ffmpeg could not decode ${file}: ${r.stderr}`);
  }
  const b = readFileSync(out);
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
}

// find "<name>.wav" in the sample folders (a full path also works)
export function locate(name, dirs) {
  if (isAbsolute(name) && existsSync(name)) return name;
  const file = name.endsWith(".wav") ? name : `${name}.wav`;
  for (const d of dirs) if (existsSync(join(d, file))) return join(d, file);
  throw new Error(`sample "${file}" not found in:\n  ${dirs.join("\n  ")}\nFetch it with scripts/fetch.mjs, or fix the name in the score's samples map.`);
}

// ---------- deterministic noise (for designed layers and the reverb tail) ----------
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2147483648 - 1);
}

// ---------- the mix ----------
// samples: { key: [fileName, realRootNote | null, centsOffset] } - roots are the MEASURED real pitch (see references/)
export function createMix({ seconds = 4, dirs = Object.values(LIBS), samples = {} } = {}) {
  const LEN = Math.round(seconds * SR);
  const dry = [new Float64Array(LEN), new Float64Array(LEN)], wet = [new Float64Array(LEN), new Float64Array(LEN)];
  const cache = {}, tmpL = new Float64Array(LEN), tmpR = new Float64Array(LEN);
  const panGains = (pan) => { const a = ((pan + 1) * Math.PI) / 4; return [Math.cos(a) * Math.SQRT2, Math.sin(a) * Math.SQRT2]; };
  const add = (i, l, r, send) => { if (i < 0 || i >= LEN) return; dry[0][i] += l; dry[1][i] += r; wet[0][i] += l * send; wet[1][i] += r * send; };

  // peak-normalised and trimmed to the attack (10% of peak), so a hit lands exactly on its time
  function sample(key, { trim = true } = {}) {
    const ck = `${key}|${trim}`;
    if (cache[ck]) return cache[ck];
    const spec = samples[key];
    if (!spec) throw new Error(`no sample "${key}" in the score's samples map`);
    const [file, root, cents = 0] = spec;
    const x = decode(locate(file, dirs));
    let peak = 0;
    for (const v of x) peak = Math.max(peak, Math.abs(v));
    let on = 0;
    if (trim) {
      while (on < x.length / 2 && Math.abs(x[2 * on]) + Math.abs(x[2 * on + 1]) < peak * 0.1) on++;
      on = Math.max(0, on - Math.round(0.002 * SR));
    }
    const d = x.subarray(2 * on).map((v) => v / peak);
    return (cache[ck] = { d, n: d.length / 2, root: root ? midi(root) + cents / 100 : null });
  }

  // play a sample. note re-pitches from the sample's root (keep within about +-3 semitones for natural timbre);
  // att fades in over att s; len cuts at len s with a rel-second fade; trim:false keeps a sample's own slow swell
  function play({ t, s, note = null, db: g = 0, pan = 0, send = 0.25, att = 0, len = null, rel = 0.03, trim = true }) {
    const smp = sample(s, { trim });
    const ratio = note == null || smp.root == null ? 1 : 2 ** ((midi(note) - smp.root) / 12);
    const [gl, gr] = panGains(pan), amp = db(g), start = Math.round(t * SR);
    const outN = Math.floor((smp.n - 4) / ratio), cut = len ? Math.round(len * SR) : outN;
    const fadeIn = Math.round(att * SR), fadeOut = Math.max(1, Math.round(rel * SR)), N = Math.min(outN, cut, LEN - start);
    for (let i = 0; i < N; i++) {
      const p = i * ratio, k = Math.floor(p), f = p - k;
      const env = amp * (i < fadeIn ? (i / fadeIn) ** 2 : 1) * (len && i > cut - fadeOut ? ((cut - i) / fadeOut) ** 2 : 1);
      for (let c = 0; c < 2; c++) {
        const y0 = smp.d[2 * Math.max(0, k - 1) + c], y1 = smp.d[2 * k + c], y2 = smp.d[2 * (k + 1) + c], y3 = smp.d[2 * (k + 2) + c];
        const v = y1 + 0.5 * f * (y2 - y0 + f * (2 * y0 - 5 * y1 + 4 * y2 - y3 + f * (3 * (y1 - y2) + y3 - y0)));
        if (c === 0) tmpL[i] = v * env * gl; else tmpR[i] = v * env * gr;
      }
    }
    for (let i = 0; i < N; i++) add(start + i, tmpL[i], tmpR[i], send);
  }

  // designed low thump: a sine dropping onto its pitch, soft-clipped so phone speakers (no real bass) still feel it
  function thump({ t, note = null, hz: f0 = null, db: g = 0, decay = 0.15, drop = 2.5, drive = 1.6, send = 0 }) {
    const base = f0 ?? hz(note), amp = db(g), start = Math.round(t * SR);
    let ph = 0;
    for (let i = 0; i < Math.round(decay * 6 * SR); i++) {
      const sec = i / SR;
      ph += (2 * Math.PI * base * (1 + drop * Math.exp(-sec / 0.014))) / SR;
      const v = Math.tanh(drive * Math.sin(ph)) * (1 - Math.exp(-sec / 0.002)) * Math.exp(-sec / decay) * amp;
      add(start + i, v, v, send);
    }
  }

  // designed bubble "bloop": a sine gliding up into its note with a quick fade
  function bubble({ t, note, db: g = 0, glide = 0.045, decay = 0.07, pan = 0, send = 0.35 }) {
    const f1 = hz(note), f0 = f1 * 0.45, amp = db(g), [gl, gr] = panGains(pan), start = Math.round(t * SR);
    let ph = 0;
    for (let i = 0; i < Math.round((glide + decay * 5) * SR); i++) {
      const sec = i / SR, f = sec < glide ? f0 * (f1 / f0) ** (sec / glide) : f1;
      ph += (2 * Math.PI * f) / SR;
      const e = (1 - Math.exp(-sec / 0.003)) * (sec < glide ? 1 : Math.exp(-(sec - glide) / decay)) * amp;
      const v = (Math.sin(ph) + 0.22 * Math.sin(2 * ph)) * e;
      add(start + i, v * gl, v * gr, send);
    }
  }

  // designed air riser: noise through a band-pass sweeping up, swelling into whatever comes at t + dur
  function riser({ t, dur, from = 700, to = 7000, db: g = 0, send = 0.4, seed = 7 }) {
    const noise = rng(seed), amp = db(g), start = Math.round(t * SR), n = Math.round(dur * SR);
    let lo = 0, bp = 0;
    for (let i = 0; i < n; i++) {
      const p = i / n, fc = from * (to / from) ** p, F = 2 * Math.sin((Math.PI * fc) / SR);
      const hp = noise() - lo - 0.8 * bp; bp += F * hp; lo += F * bp;
      const v = bp * p * p * amp * Math.min(1, (n - i) / (0.008 * SR));
      add(start + i, v, v * 0.9, send);
    }
  }

  // vinyl texture for lo-fi: a low, dark hiss plus sparse crackle clicks of varying size (seeded, so every render matches)
  function vinyl({ t = 0, dur, clicks = 5, db: g = -32, hiss = -50, seed = 3 }) {
    const noise = rng(seed), start = Math.round(t * SR), n = Math.round(dur * SR), h = db(hiss), c = db(g);
    let lp = 0, hp = 0, prev = 0, click = 0, clickDecay = 0;
    for (let i = 0; i < n; i++) {
      lp += 0.12 * (noise() - lp);
      if (Math.abs(noise()) < clicks / SR) { click = c * (0.25 + 0.75 * Math.abs(noise())) * (noise() > 0 ? 1 : -1); clickDecay = 0.55 + 0.35 * Math.abs(noise()); }
      const raw = click; click *= clickDecay;
      hp = raw - prev; prev = raw;
      const v = lp * h + hp;
      add(start + i, v, v * 0.95 + lp * h * 0.05, 0);
    }
  }

  return { LEN, dry, wet, play, thump, bubble, riser, vinyl, sample };
}

// ---------- reverb: generated stereo impulse + FFT convolution ----------
// bright/dark: the tail's low-pass starts at bright+dark Hz and settles to dark Hz over darkTime s (darker = warmer, calmer)
export function impulse({ rt60 = 1.2, bright = 6000, dark = 1400, darkTime = 0.4, predelay = 0.015, early = true, seed = 101 } = {}) {
  const noise = rng(seed), n = Math.round((rt60 + 0.3) * SR), ir = new Float64Array(n), pre = Math.round(predelay * SR);
  let lp = 0;
  for (let i = pre; i < n; i++) {
    const s = (i - pre) / SR, fc = bright * Math.exp(-s / darkTime) + dark, a = 1 - Math.exp((-2 * Math.PI * fc) / SR);
    lp += a * (noise() - lp);
    ir[i] = lp * 10 ** ((-3 * s) / rt60);
  }
  if (early) for (const [ms, g] of [[9, 0.4], [15, -0.3], [23, 0.22], [34, -0.15], [47, 0.1]]) ir[Math.round((ms / 1000) * SR)] += g;
  let e = 0;
  for (const v of ir) e += v * v;
  return ir.map((v) => v / Math.sqrt(e));
}
function fft(re, im, inv) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const a = ((inv ? 2 : -2) * Math.PI) / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ur = re[i + k], ui = im[i + k], xr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, xi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ur + xr; im[i + k] = ui + xi; re[i + k + len / 2] = ur - xr; im[i + k + len / 2] = ui - xi;
        [cr, ci] = [cr * wr - ci * wi, cr * wi + ci * wr];
      }
    }
  }
  if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
export function convolve(x, h) {
  let n = 1;
  while (n < x.length + h.length) n <<= 1;
  const ar = new Float64Array(n), ai = new Float64Array(n), br = new Float64Array(n), bi = new Float64Array(n);
  ar.set(x); br.set(h);
  fft(ar, ai, false); fft(br, bi, false);
  for (let i = 0; i < n; i++) { const r = ar[i] * br[i] - ai[i] * bi[i]; ai[i] = ar[i] * bi[i] + ai[i] * br[i]; ar[i] = r; }
  fft(ar, ai, true);
  return ar.subarray(0, x.length);
}

// dry + reverb, peak-normalised, cut to length with a cosine fade over the last `fade` seconds.
// loop: true instead wraps everything that rings past `length` (note tails, reverb) back onto the start and does not fade,
// so the file loops seamlessly - write the music so its last bar leads harmonically into its first.
export function mixdown(mix, { reverb = {}, length, fade = 0.5, loop = false }) {
  const { wet: wetLevel = 0.4, ...ir } = reverb;
  const wl = convolve(mix.wet[0], impulse({ ...ir, seed: 101 })), wr = convolve(mix.wet[1], impulse({ ...ir, seed: 202 }));
  const n = Math.min(mix.LEN, Math.round(length * SR)), f = Math.round(fade * SR);
  const L = new Float64Array(n), R = new Float64Array(n);
  for (let i = 0; i < mix.LEN; i++) {
    if (i >= n && !loop) break;
    const j = i % n;
    L[j] += mix.dry[0][i] + wl[i] * wetLevel; R[j] += mix.dry[1][i] + wr[i] * wetLevel;
  }
  let peak = 1e-9;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  for (let i = 0; i < n; i++) { const g = (!loop && i > n - f ? 0.5 + 0.5 * Math.cos((Math.PI * (i - n + f)) / f) : 1) / peak; L[i] *= g; R[i] *= g; }
  return [L, R];
}

export function writeWav(path, L, R) {
  const n = L.length, b = Buffer.alloc(44 + n * 8);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * 8, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(3, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 8, 28); b.writeUInt16LE(8, 32); b.writeUInt16LE(32, 34); b.write("data", 36); b.writeUInt32LE(n * 8, 40);
  for (let i = 0; i < n; i++) { b.writeFloatLE(L[i], 44 + i * 8); b.writeFloatLE(R[i], 48 + i * 8); }
  writeFileSync(path, b);
}

export const listWavs = (dir) => readdirSync(dir).filter((f) => f.toLowerCase().endsWith(".wav")).map((f) => join(dir, f));
