// SoundToolCreator engine v2: an offline sampler + synth + mixer with per-track effects.
// Every event is explicit (time, source, pitch, level, pan, send); nothing is random, so a render is identical every time.
//   - buses: each track gets its own buffer and FX chain (high/low-pass with automation, drive, sidechain duck, Haas width,
//     stereo width, gain), a reverb send (per note) and a delay send (per bus)
//   - sources: recorded samples (CC0 libraries), designed drum machine voices (909/808 style), a Reese bass, a drawbar
//     organ, a formant "vowel" stab, plus the older thump / bubble / riser / vinyl layers
//   - master: tempo-synced ping-pong delay, convolution reverb, glue compressor, loop wrap, then ffmpeg mastering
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
export const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
export const name = (m) => NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
export function noteName(freq) {
  const m = 69 + 12 * Math.log2(freq / 440), r = Math.round(m);
  return { name: name(r), cents: Math.round((m - r) * 100) };
}
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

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

// read a WAV file directly (16/24/32-bit PCM or 32-bit float), parsing chunks properly (ffmpeg writes a LIST chunk)
export function readWav(file) {
  const b = readFileSync(file);
  if (b.toString("ascii", 0, 4) !== "RIFF" || b.toString("ascii", 8, 12) !== "WAVE") throw new Error(`${file} is not a WAV file`);
  let p = 12, fmt = null, data = null;
  while (p + 8 <= b.length) {
    const id = b.toString("ascii", p, p + 4), sz = b.readUInt32LE(p + 4);
    if (id === "fmt ") fmt = { tag: b.readUInt16LE(p + 8), ch: b.readUInt16LE(p + 10), sr: b.readUInt32LE(p + 12), bits: b.readUInt16LE(p + 22) };
    if (id === "data") { data = { off: p + 8, size: Math.min(sz, b.length - p - 8) }; break; }
    p += 8 + sz + (sz & 1);
  }
  if (!fmt || !data) throw new Error(`${file}: missing fmt or data chunk`);
  const bytes = fmt.bits / 8, frames = Math.floor(data.size / (bytes * fmt.ch));
  const chans = Array.from({ length: fmt.ch }, () => new Float32Array(frames));
  for (let i = 0; i < frames; i++) for (let c = 0; c < fmt.ch; c++) {
    const o = data.off + (i * fmt.ch + c) * bytes;
    chans[c][i] = fmt.tag === 3 ? b.readFloatLE(o) : bytes === 2 ? b.readInt16LE(o) / 32768 : bytes === 3 ? ((b[o] | (b[o + 1] << 8) | (b[o + 2] << 16)) << 8 >> 8) / 8388608 : b.readInt32LE(o) / 2147483648;
  }
  return { sr: fmt.sr, channels: chans, frames, L: chans[0], R: chans[1] ?? chans[0] };
}

export function locate(name, dirs) {
  if (isAbsolute(name) && existsSync(name)) return name;
  const file = /\.(wav|ogg|flac|mp3|aif|aiff)$/i.test(name) ? name : `${name}.wav`;
  for (const d of dirs) if (existsSync(join(d, file))) return join(d, file);
  throw new Error(`sample "${file}" not found in:\n  ${dirs.join("\n  ")}\nFetch it (library_fetch) or fix the file name in the instrument.`);
}

// ---------- deterministic noise ----------
function rng(seed) {
  let s = (seed * 2654435761) >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2147483648 - 1);
}

// ---------- DSP building blocks ----------
// TPT state-variable filter (Andrew Simper): stable under cutoff modulation; mode low | high | band
export function svf(mode = "low", fc = 1000, res = 0) {
  let ic1 = 0, ic2 = 0, g = 0, k = 2 - 2 * clamp(res, 0, 0.98), a1 = 0, a2 = 0, a3 = 0;
  const set = (hz, r = res) => { k = 2 - 2 * clamp(r, 0, 0.98); g = Math.tan((Math.PI * clamp(hz, 10, SR * 0.45)) / SR); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; };
  set(fc);
  const f = (x) => {
    const v3 = x - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
    ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
    return mode === "low" ? v2 : mode === "band" ? v1 : x - k * v1 - v2;
  };
  f.set = set;
  return f;
}
// band-limited sawtooth via polyBLEP; phase in [0,1)
function blepSaw(phase, dt) {
  let v = 2 * phase - 1;
  if (phase < dt) { const t = phase / dt; v -= t + t - t * t - 1; } else if (phase > 1 - dt) { const t = (phase - 1) / dt; v -= t * t + t + t + 1; }
  return v;
}

// ---------- the mix ----------
// samples: { key: [fileName, realRootNote | null, centsOffset] } - roots are the MEASURED real pitch
export function createMix({ seconds = 4, dirs = Object.values(LIBS), samples = {}, bpm = 120 } = {}) {
  const LEN = Math.round(seconds * SR);
  const buses = new Map(), cache = {}, events = [];
  const panGains = (pan) => { const a = ((clamp(pan, -1, 1) + 1) * Math.PI) / 4; return [Math.cos(a) * Math.SQRT2, Math.sin(a) * Math.SQRT2]; };

  // a bus = one track's buffer + FX settings; "main" is the default
  function bus(id = "main", fx = null) {
    let b = buses.get(id);
    if (!b) { b = { id, L: new Float32Array(LEN), R: new Float32Array(LEN), wetL: null, wetR: null, fx: {}, triggers: [] }; buses.set(id, b); }
    if (fx) b.fx = { ...b.fx, ...fx };
    return b;
  }
  const trigger = (id, t) => bus(id).triggers.push(t);
  function add(b, i, l, r, send) {
    if (i < 0 || i >= LEN) return;
    b.L[i] += l; b.R[i] += r;
    if (send) { if (!b.wetL) { b.wetL = new Float32Array(LEN); b.wetR = new Float32Array(LEN); } b.wetL[i] += l * send; b.wetR[i] += r * send; }
  }

  // peak-normalised and trimmed to the attack (10% of peak), so a hit lands exactly on its time
  function sample(key, { trim = true } = {}) {
    const ck = `${key}|${trim}`;
    if (cache[ck]) return cache[ck];
    const spec = samples[key];
    if (!spec) throw new Error(`no sample "${key}" in the samples map`);
    const [file, root, cents = 0] = spec;
    const x = decode(locate(file, dirs));
    let peak = 0;
    for (const v of x) peak = Math.max(peak, Math.abs(v));
    let on = 0;
    if (trim) {
      while (on < x.length / 2 && Math.abs(x[2 * on]) + Math.abs(x[2 * on + 1]) < peak * 0.1) on++;
      on = Math.max(0, on - Math.round(0.002 * SR));
    }
    const d = x.subarray(2 * on).map((v) => v / (peak || 1));
    return (cache[ck] = { d, n: d.length / 2, root: root ? midi(root) + cents / 100 : null });
  }

  // play a sample. note re-pitches from the sample's root; att fades in; len cuts with a rel fade; trim:false keeps a slow swell
  // offset: start this many seconds into the sample (e.g. enter a cymbal swell mid-rise so its peak lands on a hit)
  function play({ t, s, note = null, db: g = 0, pan = 0, send = 0.25, att = 0, len = null, rel = 0.03, trim = true, offset = 0, bus: bid = "main", tag = null }) {
    const smp = sample(s, { trim }), b = bus(bid);
    const ratio = note == null || smp.root == null ? 1 : 2 ** ((midi(note) - smp.root) / 12);
    const [gl, gr] = panGains(pan), amp = db(g), start = Math.round(t * SR), o = Math.max(0, Math.round(offset * SR));
    const outN = Math.floor((smp.n - 4 - o) / ratio), cut = len ? Math.round(len * SR) : outN;
    const fadeIn = Math.round(att * SR), fadeOut = Math.max(1, Math.round(rel * SR)), N = Math.min(outN, cut, LEN - start);
    for (let i = 0; i < N; i++) {
      const p = i * ratio + o, k = Math.floor(p), f = p - k;
      const env = amp * (i < fadeIn ? (i / fadeIn) ** 2 : 1) * (len && i > cut - fadeOut ? ((cut - i) / fadeOut) ** 2 : 1);
      let l = 0, r = 0;
      for (let c = 0; c < 2; c++) {
        const y0 = smp.d[2 * Math.max(0, k - 1) + c], y1 = smp.d[2 * k + c], y2 = smp.d[2 * (k + 1) + c], y3 = smp.d[2 * (k + 2) + c];
        const v = y1 + 0.5 * f * (y2 - y0 + f * (2 * y0 - 5 * y1 + 4 * y2 - y3 + f * (3 * (y1 - y2) + y3 - y0)));
        if (c === 0) l = v * env * gl; else r = v * env * gr;
      }
      add(b, start + i, l, r, send);
    }
    events.push({ t, kind: "sample", s, note, db: g, bus: bid, tag });
  }

  // generic envelope helper for synthesized voices: writes samples from a generator fn(i, sec) -> value
  function voice({ t, n, db: g = 0, pan = 0, send = 0, bus: bid = "main" }, fn) {
    const b = bus(bid), [gl, gr] = panGains(pan), amp = db(g), start = Math.round(t * SR), N = Math.min(n, LEN - start);
    for (let i = 0; i < N; i++) { const v = fn(i, i / SR); if (Array.isArray(v)) add(b, start + i, v[0] * amp * gl, v[1] * amp * gr, send); else add(b, start + i, v * amp * gl, v * amp * gr, send); }
  }

  // designed low thump (kick / sine sub): a sine dropping onto its pitch, soft-clipped
  function thump({ t, note = null, hz: f0 = null, db: g = 0, decay = 0.15, drop = 2.5, drive = 1.6, send = 0, pan = 0, bus: bid = "main", tag = null }) {
    const base = f0 ?? hz(note); let ph = 0;
    voice({ t, n: Math.round(decay * 6 * SR), db: g, pan, send, bus: bid }, (i, sec) => {
      ph += (2 * Math.PI * base * (1 + drop * Math.exp(-sec / 0.014))) / SR;
      return Math.tanh(drive * Math.sin(ph)) * (1 - Math.exp(-sec / 0.002)) * Math.exp(-sec / decay);
    });
    events.push({ t, kind: "thump", hz: base, db: g, bus: bid, tag });
  }

  // drum machine voices (909/808 flavoured, synthesized): kick, snare, clap, hatC, hatO, rim, maracas, shaker, tom, cowbell
  function drum({ t, kind, db: g = 0, pan = 0, send = 0, tune = 1, decay = null, tone = 0.5, bus: bid = "main", tag = null }) {
    const noise = rng(Math.round(t * 1000) + kind.length * 7919);
    let gen, n;
    if (kind === "kick") {
      // 909-style: pitch sweep 200 -> 54 Hz over ~30 ms, body decays in `decay` s, a short click on top; tone = how much click
      const d = decay ?? 0.28, f1 = 54 * tune, f0 = 200 * tune; let ph = 0;
      n = Math.round(d * 5 * SR);
      gen = (i, s) => { ph += (2 * Math.PI * (f1 + (f0 - f1) * Math.exp(-s / 0.03))) / SR; const click = noise() * Math.exp(-s / 0.0012) * (0.3 + tone * 0.7); return Math.tanh(1.7 * (Math.sin(ph) * Math.exp(-s / d) * (1 - Math.exp(-s / 0.0008)) + click)) * 0.9; };
    } else if (kind === "snare") {
      const d = decay ?? 0.16; let p1 = 0, p2 = 0; const hp = svf("high", 1400 + 2000 * tone, 0.1);
      n = Math.round(d * 5 * SR);
      gen = (i, s) => { const pe = 1 + 0.4 * Math.exp(-s / 0.02); p1 += (2 * Math.PI * 185 * tune * pe) / SR; p2 += (2 * Math.PI * 330 * tune * pe) / SR;
        const body = (Math.sin(p1) * 0.7 + Math.sin(p2) * 0.4) * Math.exp(-s / (d * 0.55)), snap = hp(noise()) * Math.exp(-s / d) * (0.6 + tone * 0.5); return Math.tanh(1.3 * (body + snap)) * (1 - Math.exp(-s / 0.0005)); };
    } else if (kind === "clap") {
      const d = decay ?? 0.14; const bp = svf("band", 1100 + 600 * tone, 0.35), hp = svf("high", 500, 0);
      n = Math.round((0.03 + d * 5) * SR);
      gen = (i, s) => { let e = 0; for (const o of [0, 0.0095, 0.019, 0.0285]) if (s >= o && s < o + 0.009) e += Math.exp(-(s - o) / 0.004); if (s >= 0.028) e += 0.9 * Math.exp(-(s - 0.028) / d); return hp(bp(noise()) * 6) * e * 0.9; };
    } else if (kind === "hatC" || kind === "hatO") {
      const d = decay ?? (kind === "hatC" ? 0.05 : 0.38); const ratios = [1, 1.483, 1.8, 2.546, 2.63, 3.897], ph = ratios.map(() => 0), hp = svf("high", 6800 + 2500 * tone, 0.15), bp = svf("band", 9000, 0.1);
      n = Math.round(d * 5 * SR);
      gen = (i, s) => { let v = 0; for (let k = 0; k < 6; k++) { ph[k] += (2 * Math.PI * 320 * tune * ratios[k]) / SR; v += Math.sin(ph[k]) > 0 ? 1 : -1; } const m = hp(v / 6 + noise() * 0.35); const e = Math.exp(-s / d) * (1 - Math.exp(-s / 0.0008)) + (kind === "hatO" ? 0.25 * Math.exp(-s / (d * 2.2)) : 0); return (m * 0.8 + bp(m) * 0.5) * e; };
    } else if (kind === "rim") {
      const d = decay ?? 0.03; let p1 = 0, p2 = 0;
      n = Math.round(d * 6 * SR);
      gen = (i, s) => { p1 += (2 * Math.PI * 1750 * tune) / SR; p2 += (2 * Math.PI * 480 * tune) / SR; return Math.tanh(2.2 * (Math.sin(p1) * Math.exp(-s / (d * 0.4)) * 0.8 + Math.sin(p2) * Math.exp(-s / d) * 0.6 + noise() * Math.exp(-s / 0.0008) * 0.5)); };
    } else if (kind === "maracas" || kind === "shaker") {
      const d = decay ?? (kind === "maracas" ? 0.035 : 0.07), a = kind === "maracas" ? 0.004 : 0.012; const hp = svf("high", 5200 + 3000 * tone, 0.2);
      n = Math.round((a + d * 5) * SR);
      gen = (i, s) => hp(noise()) * (s < a ? s / a : Math.exp(-(s - a) / d)) * 0.8;
    } else if (kind === "tom") {
      const d = decay ?? 0.3, f = 110 * tune; let ph = 0;
      n = Math.round(d * 5 * SR);
      gen = (i, s) => { ph += (2 * Math.PI * f * (1 + 0.5 * Math.exp(-s / 0.04))) / SR; return Math.tanh(1.5 * (Math.sin(ph) * Math.exp(-s / d) + noise() * Math.exp(-s / 0.002) * 0.3)); };
    } else if (kind === "cowbell") {
      const d = decay ?? 0.25; let p1 = 0, p2 = 0; const bp = svf("band", 900 * tune, 0.3);
      n = Math.round(d * 5 * SR);
      gen = (i, s) => { p1 += (2 * Math.PI * 587 * tune) / SR; p2 += (2 * Math.PI * 845 * tune) / SR; return bp(((Math.sin(p1) > 0 ? 1 : -1) + (Math.sin(p2) > 0 ? 1 : -1)) * 0.5) * 3 * Math.exp(-s / d); };
    } else throw new Error(`unknown drum kind "${kind}"`);
    voice({ t, n, db: g, pan, send, bus: bid }, gen);
    events.push({ t, kind: `drum:${kind}`, db: g, bus: bid, tag });
  }

  // Reese bass: two detuned band-limited saws (+ a sine sub) into a resonant low-pass with a cutoff envelope, soft-clipped
  // subOct: the sine sub sits this many octaves below the saws (-1 = classic: saws at 110 Hz, sub at 55 Hz)
  function reese({ t, note, len = 0.5, db: g = 0, pan = 0, send = 0, detune = 18, cutoff = 520, cutoffEnd = 240, res = 0.25, drive = 1.6, sub = -4, subOct = -1, att = 0.004, rel = 0.05, voices = 2, bus: bid = "main", tag = null }) {
    const f = hz(note), lp = svf("low", cutoff, res), dts = [], phs = [], fSub = f * 2 ** subOct;
    for (let v = 0; v < voices; v++) { const c = (v - (voices - 1) / 2) * detune; dts.push((f * 2 ** (c / 1200)) / SR); phs.push(v * 0.37); }
    const subAmp = db(sub); let ps = 0;
    const n = Math.round((len + rel) * SR);
    voice({ t, n, db: g, pan, send, bus: bid }, (i, s) => {
      let v = 0; for (let k = 0; k < voices; k++) { v += blepSaw(phs[k], dts[k]); phs[k] += dts[k]; if (phs[k] >= 1) phs[k] -= 1; }
      ps += (2 * Math.PI * fSub) / SR;
      lp.set(cutoffEnd + (cutoff - cutoffEnd) * Math.exp(-s / Math.max(0.05, len * 0.45)), res);
      const env = (s < att ? s / att : 1) * (s > len ? Math.max(0, 1 - (s - len) / rel) : 1);
      return Math.tanh(drive * (lp(v / voices) + Math.sin(ps) * subAmp)) * env * 0.9;
    });
    events.push({ t, kind: "reese", note, db: g, bus: bid, tag });
  }

  // drawbar organ (M1 / tonewheel flavour): 9 harmonics with drawbar levels 0-8, key click, light vibrato
  function organ({ t, note, len = 0.3, db: g = 0, pan = 0, send = 0.2, drawbars = [8, 7, 8, 6, 0, 4, 0, 0, 2], click = 0.35, vibrato = 0.004, rate = 6.2, att = 0.003, rel = 0.03, bus: bid = "main", tag = null }) {
    const f = hz(note), ratios = [0.5, 1.5, 1, 2, 3, 4, 5, 6, 8], amps = drawbars.map((d) => (d / 8) ** 2), ph = ratios.map(() => 0), noise = rng(Math.round(t * 1000) + 31);
    const n = Math.round((len + rel) * SR);
    voice({ t, n, db: g, pan, send, bus: bid }, (i, s) => {
      const vib = 1 + vibrato * Math.sin(2 * Math.PI * rate * s); let v = 0;
      for (let k = 0; k < 9; k++) { if (!amps[k]) continue; ph[k] += (2 * Math.PI * f * ratios[k] * vib) / SR; v += Math.sin(ph[k]) * amps[k]; }
      const kc = click * noise() * Math.exp(-s / 0.004);
      const env = (s < att ? s / att : 1) * (s > len ? Math.max(0, 1 - (s - len) / rel) : 1);
      return (v * 0.35 + kc) * env;
    });
    events.push({ t, kind: "organ", note, db: g, bus: bid, tag });
  }

  // formant "vowel" stab: detuned saws through three resonant band-passes at vowel formants (ah oo eh ee oh)
  const FORMANTS = { ah: [730, 1090, 2440], oo: [300, 870, 2240], eh: [530, 1840, 2480], ee: [270, 2290, 3010], oh: [570, 840, 2410], uh: [640, 1190, 2390] };
  function vowel({ t, note, len = 0.2, db: g = 0, pan = 0, send = 0.3, vowel: vw = "ah", res = 0.9, att = 0.012, rel = 0.07, glide = 0, bright = 0.4, bus: bid = "main", tag = null }) {
    const f = hz(note), F = FORMANTS[vw] ?? FORMANTS.ah, bps = F.map((fc) => svf("band", fc, res)), gains = [1, 0.55, 0.3], dts = [f / SR, (f * 2 ** (7 / 1200)) / SR, (2 * f) / SR]; let ph = [0, 0.3, 0.6];
    const n = Math.round((len + rel) * SR);
    voice({ t, n, db: g, pan, send, bus: bid }, (i, s) => {
      const gl = glide ? 2 ** ((glide * Math.exp(-s / 0.06)) / 12) : 1; let src = 0;
      for (let k = 0; k < 3; k++) { src += blepSaw(ph[k], dts[k] * gl) * (k === 2 ? bright * 0.5 : 0.5); ph[k] += dts[k] * gl; if (ph[k] >= 1) ph[k] -= 1; }
      let v = 0; for (let k = 0; k < 3; k++) v += bps[k](src) * gains[k];
      const env = (s < att ? (s / att) ** 2 : 1) * (s > len ? Math.max(0, 1 - (s - len) / rel) : 1);
      return Math.tanh(v * 2.5) * env;
    });
    events.push({ t, kind: "vowel", note, db: g, bus: bid, tag });
  }

  // Juno-60 / JX-3P style polysynth voice, parameterised like TAL U-NO-LX presets (0..1 knobs):
  //   DCO: saw + pulse (pwm 0..1, pwmLfo mixes LFO into pulse width) + sub (square an octave down) + noise
  //   HPF (hpf 0..1), resonant 24 dB-ish low-pass (cutoff 0..1 -> 50 Hz..18 kHz, res 0..1) with envelope amount (filterEnv)
  //   ADSR (attack decay sustain release in 0..1 like the panel, mapped to seconds), LFO (rate 0..1 -> 0.1..30 Hz, delay s)
  //   driving pitch vibrato (dcoLfo) and PWM, chorus I/II (two short modulated delays), per-note velocity
  function juno({ t, note, len = 0.4, db: g = 0, pan = 0, send = 0.2, saw = 1, pulse = 1, pwm = 0.23, pwmLfo = 0.4, sub = 0.48, noise = 0, hpf = 0.5, cutoff = 0.6, res = 0.38, filterEnv = 0.19, keyTrack = 0.3,
    attack = 0, decay = 0.66, sustain = 0, release = 0.54, lfoRate = 0.3, lfoDelay = 0.23, dcoLfo = 0.13, chorus = 1, octave = 0, detune = 0, drive = 1.0, bus: bid = "main", tag = null }) {
    const f0 = hz(note) * 2 ** octave * 2 ** (detune / 1200), nz = rng(Math.round(t * 1000) + 77);
    const aS = attack * attack * 3 + 0.001, dS = decay * decay * 6 + 0.01, rS = release * release * 6 + 0.02, lfoHz = 0.1 * (300 ** lfoRate);
    const cutHz = (c) => 50 * (18000 / 50) ** clamp(c, 0, 1), lp1 = svf("low", cutHz(cutoff), res * 0.9), lp2 = svf("low", cutHz(cutoff), res * 0.3), hp = svf("high", 10 * (4000 / 10) ** hpf, 0);
    let ph = 0, phS = 0, lfoPh = 0, env = 0, relStart = null;
    const chL = new Float32Array(2048), chR = new Float32Array(2048); let cp = 0, cph = 0;
    const n = Math.round((len + rS) * SR);
    voice({ t, n, db: g, pan, send, bus: bid }, (i, s) => {
      // envelope (ADSR, gate open until len)
      const gate = s < len;
      if (gate) env = s < aS ? s / aS : sustain + (1 - sustain) * Math.exp(-(s - aS) / dS); else { if (relStart == null) relStart = env; env = relStart * Math.exp(-(s - len) / rS); }
      // LFO with delay
      lfoPh += (2 * Math.PI * lfoHz) / SR; const lfoAmt = Math.min(1, s / Math.max(0.01, lfoDelay)), lfo = Math.sin(lfoPh) * lfoAmt;
      const f = f0 * 2 ** ((dcoLfo * 0.5 * lfo) / 12), dt = f / SR;
      ph += dt; if (ph >= 1) ph -= 1; phS += dt / 2; if (phS >= 1) phS -= 1;
      const width = clamp(0.5 - pwm * 0.45 + pwmLfo * 0.2 * lfo, 0.05, 0.95);
      let v = 0;
      if (saw) v += blepSaw(ph, dt) * saw * 0.5;
      if (pulse) { const ph2 = (ph + 1 - width) % 1; v += (blepSaw(ph, dt) - blepSaw(ph2, dt)) * pulse * 0.5; } // band-limited pulse = difference of two saws
      if (sub) v += (phS < 0.5 ? 1 : -1) * sub * 0.4;
      if (noise) v += nz() * noise * 0.3;
      v = hp(v);
      const fc = cutHz(cutoff + filterEnv * env * 0.8 + keyTrack * (Math.log2(f0 / 261.6) / 6)); lp1.set(fc, res * 0.9); lp2.set(fc, res * 0.3);
      v = Math.tanh(lp2(lp1(v)) * drive * 1.5) * env;
      if (!chorus) return v;
      // chorus I: two modulated delays ~5 ms, 0.5 Hz, spread L/R
      cph += (2 * Math.PI * (chorus === 2 ? 0.8 : 0.5)) / SR; chL[cp] = v;
      const dA = (5 + 2.2 * Math.sin(cph)) * SR / 1000, dB2 = (5 + 2.2 * Math.sin(cph + Math.PI)) * SR / 1000;
      const rd = (d) => { const p = ((cp - d) % 2048 + 2048) % 2048, k = Math.floor(p), fr = p - k; return chL[k] * (1 - fr) + chL[(k + 1) % 2048] * fr; };
      const out = [v * 0.7 + rd(dA) * 0.7, v * 0.7 + rd(dB2) * 0.7]; cp = (cp + 1) % 2048; void chR;
      return out;
    });
    events.push({ t, kind: "juno", note, db: g, bus: bid, tag });
  }

  // arcade / game SFX voice (sfxr family): one oscillator with a pitch sweep, envelope, optional arpeggio jumps, vibrato,
  // duty sweep, a swept filter, bit-crush and sample-rate reduction, retrigger.
  //   wave: sine | triangle | saw | square (pulse, duty 0..1) | noise (pitched sample-and-hold, the retro explosion) | white
  //   f0 -> f1 Hz over the sound (curve exp | lin), arp: [[seconds, ratio], ...] (pitch jumps, e.g. coin B5 -> E6 = [[0.07, 1.335]])
  //   attack / hold / decay seconds; repeat: retrigger period (s) with total (s) length; vibDepth semitones, vibRate Hz
  //   filter: { mode: low | band | high, from, to, res }; hp Hz; bits (2-16) and decimate (1 = off) for lo-fi; drive >= 1
  function blip({ t, db: g = 0, pan = 0, send = 0.15, bus: bid = "main", tag = null, wave = "square", f0 = 440, f1 = null, curve = "exp", attack = 0.002, hold = 0.04, decay = 0.15,
    duty = 0.5, dutyEnd = null, vibDepth = 0, vibRate = 6, arp = null, filter = null, hp = 0, bits = 0, decimate = 1, drive = 1, repeat = 0, total = null, seed = 1 }) {
    const dur = attack + hold + decay, len = total ?? (repeat > 0 ? dur : dur), n = Math.round((len + 0.005) * SR), nz = rng(seed * 7919 + Math.round(t * 1000)), fEnd = f1 ?? f0;
    const flt = filter ? svf(filter.mode ?? "low", filter.from ?? 2000, filter.res ?? 0) : null, hpf = hp ? svf("high", hp, 0) : null, arps = (arp ?? []).slice().sort((a, c) => a[0] - c[0]);
    let ph = 0, sh = 0, shPh = 0, held = 0, dc = 0;
    voice({ t, n, db: g, pan, send, bus: bid }, (i, s) => {
      const r = repeat > 0 ? s % repeat : s, p = Math.min(1, r / Math.max(1e-4, dur));
      if (r >= dur) return 0;
      let f = curve === "lin" ? f0 + (fEnd - f0) * p : f0 * (fEnd / f0) ** p;
      for (const [at, ratio] of arps) if (r >= at) f = (curve === "lin" ? f0 + (fEnd - f0) * p : f0 * (fEnd / f0) ** p) * ratio;
      if (vibDepth) f *= 2 ** ((vibDepth * Math.sin(2 * Math.PI * vibRate * s)) / 12);
      const dt = Math.min(0.45, f / SR); ph = (ph + dt) % 1;
      let v;
      if (wave === "sine") v = Math.sin(2 * Math.PI * ph);
      else if (wave === "triangle") v = 1 - 4 * Math.abs(ph - 0.5);
      else if (wave === "saw") v = blepSaw(ph, dt);
      else if (wave === "noise") { shPh += dt; if (shPh >= 1) { shPh -= 1; sh = nz(); } v = sh; }
      else if (wave === "white") v = nz();
      else { const du = clamp(dutyEnd != null ? duty + (dutyEnd - duty) * p : duty, 0.02, 0.98); v = blepSaw(ph, dt) - blepSaw((ph + 1 - du) % 1, dt); }
      if (flt) { flt.set(filter.to != null ? filter.from * (filter.to / filter.from) ** p : filter.from, filter.res ?? 0); v = flt(v) * (filter.mode === "band" ? 2.2 : 1); }
      if (hpf) v = hpf(v);
      if (bits) { const q = 2 ** (bits - 1); v = Math.round(v * q) / q; }
      if (decimate > 1) { if (dc++ % decimate === 0) held = v; v = held; }
      const env = r < attack ? r / attack : r < attack + hold ? 1 : Math.max(0, 1 - (r - attack - hold) / Math.max(1e-4, decay)) ** 1.6;
      return (drive > 1 ? Math.tanh(v * drive) / Math.tanh(drive) : v) * env * 0.6;
    });
    events.push({ t, kind: `blip:${wave}`, f0, f1: fEnd, db: g, bus: bid, tag });
  }

  // designed bubble "bloop": a sine gliding up into its note with a quick fade
  function bubble({ t, note, db: g = 0, glide = 0.045, decay = 0.07, pan = 0, send = 0.35, bus: bid = "main", tag = null }) {
    const f1 = hz(note), f0 = f1 * 0.45; let ph = 0;
    voice({ t, n: Math.round((glide + decay * 5) * SR), db: g, pan, send, bus: bid }, (i, sec) => {
      const f = sec < glide ? f0 * (f1 / f0) ** (sec / glide) : f1; ph += (2 * Math.PI * f) / SR;
      return (Math.sin(ph) + 0.22 * Math.sin(2 * ph)) * (1 - Math.exp(-sec / 0.003)) * (sec < glide ? 1 : Math.exp(-(sec - glide) / decay));
    });
    events.push({ t, kind: "bubble", note, db: g, bus: bid, tag });
  }

  // designed air riser: noise through a band-pass sweeping (from -> to), swelling into t + dur
  function riser({ t, dur, from = 700, to = 7000, db: g = 0, send = 0.4, seed = 7, pan = 0, bus: bid = "main", tag = null }) {
    const noise = rng(seed), n = Math.round(dur * SR), bp = svf("band", from, 0.6);
    voice({ t, n, db: g, pan, send, bus: bid }, (i) => { const p = i / n; bp.set(from * (to / from) ** p, 0.6); return bp(noise()) * 2.5 * p * p * Math.min(1, (n - i) / (0.008 * SR)); });
    events.push({ t, kind: "riser", dur, db: g, bus: bid, tag });
  }

  // vinyl texture for lo-fi: dark hiss plus sparse crackle (seeded)
  function vinyl({ t = 0, dur, clicks = 5, db: g = -32, hiss = -50, seed = 3, bus: bid = "main" }) {
    const noise = rng(seed), h = db(hiss), c = db(g); let lp = 0, prev = 0, click = 0, clickDecay = 0;
    voice({ t, n: Math.round(dur * SR), db: 0, pan: 0, send: 0, bus: bid }, () => {
      lp += 0.12 * (noise() - lp);
      if (Math.abs(noise()) < clicks / SR) { click = c * (0.25 + 0.75 * Math.abs(noise())) * (noise() > 0 ? 1 : -1); clickDecay = 0.55 + 0.35 * Math.abs(noise()); }
      const raw = click; click *= clickDecay; const hp = raw - prev; prev = raw;
      return lp * h + hp;
    });
  }

  return { LEN, SR, bpm, buses, bus, trigger, play, thump, drum, reese, organ, vowel, juno, blip, bubble, riser, vinyl, sample, events };
}

// ---------- reverb: generated stereo impulse + FFT convolution ----------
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
export function fft(re, im, inv) {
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

// ---------- the mixer: per-track channel strip, sends, loudness staging and a mix report ----------
// Track fx (channel strip, in this order):
//   hp (Hz), eq: [{ type: "bell"|"lowshelf"|"highshelf"|"highpass"|"lowpass", f, g (dB), q }], depth shelves, lp (Hz) / auto (lp
//   automation [[t, Hz]...]), comp { threshold (dB below this track's peak), ratio, attack, release, knee, makeup, mix (parallel 0..1) },
//   drive (>1), duck { source: trackId, db, attack, hold, release }, haas (ms), width (0 mono .. 2 wide), gain (dB)
// Sends (post-fader, i.e. after the strip and the auto level): per-note `send` -> room reverb; `delay` -> tempo delay; `hall`
//   -> long hall; depth adds hall.
// depth 0..1 places a track front-to-back: high shelf -9 dB*depth at 3.5 kHz, low shelf -3 dB*depth at 180 Hz, -3 dB*depth
//   level, +0.35*depth hall send. Front = dry, bright, loud; back = dark, wet, quieter (the standard depth cues).
// role + trim: with project mix.auto, each track is set to its role's loudness (ROLE_TARGETS, LU relative to the anchor) plus
//   trim, measured with an EBU-style gated, K-weighted loudness of the track itself.
export const ROLE_TARGETS = { kick: 0, bass: -2, sub: -3, snare: -1.5, clap: -1.5, drums: -2, lead: -1, vocal: 0, keys: -6, chords: -7, arp: -9, layer: -9, perc: -11, hats: -11, strings: -12, pad: -13, texture: -15, fx: -14 };
export const MIX_BANDS = [["sub", 20, 90], ["bass", 90, 250], ["lowMid", 250, 800], ["mid", 800, 2500], ["high", 2500, 8000], ["air", 8000, 20000]];

// RBJ cookbook biquad, one channel
export function biquad(type, f, gainDb = 0, q = 0.707) {
  const A = 10 ** (gainDb / 40), w = (2 * Math.PI * clamp(f, 10, SR * 0.45)) / SR, cs = Math.cos(w), sn = Math.sin(w), al = sn / (2 * q);
  let b0, b1, b2, a0, a1, a2;
  if (type === "lowshelf" || type === "highshelf") {
    const sq = 2 * Math.sqrt(A) * al, s = type === "lowshelf" ? 1 : -1;
    b0 = A * ((A + 1) - s * (A - 1) * cs + sq); b1 = 2 * s * A * ((A - 1) - s * (A + 1) * cs); b2 = A * ((A + 1) - s * (A - 1) * cs - sq);
    a0 = (A + 1) + s * (A - 1) * cs + sq; a1 = -2 * s * ((A - 1) + s * (A + 1) * cs); a2 = (A + 1) + s * (A - 1) * cs - sq;
  } else if (type === "highpass") { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = (1 + cs) / 2; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
  else if (type === "lowpass") { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = (1 - cs) / 2; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
  else { b0 = 1 + al * A; b1 = -2 * cs; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * cs; a2 = 1 - al / A; } // bell
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x) => { const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
}

// static tone chain for one channel: hp -> eq bands -> depth shelves -> lp (when not automated)
function toneChain(fx) {
  const st = [];
  if (fx.hp) st.push(svf("high", fx.hp, fx.hpRes ?? 0));
  for (const e of fx.eq ?? []) st.push(biquad(e.type ?? "bell", e.f, e.g ?? 0, e.q ?? (/shelf/.test(e.type ?? "") ? 0.707 : 1)));
  const dep = clamp(fx.depth ?? 0, 0, 1);
  if (dep > 0) { st.push(biquad("highshelf", 3500, -9 * dep, 0.707)); st.push(biquad("lowshelf", 180, -3 * dep, 0.707)); }
  if (fx.lp && !fx.auto) st.push(svf("low", fx.lp, fx.res ?? 0));
  return (x) => { for (const s of st) x = s(x); return x; };
}
function autoLp(fx, L, R, LEN) {
  const fl = svf("low", fx.lp ?? 20000, fx.res ?? 0), fr = svf("low", fx.lp ?? 20000, fx.res ?? 0), auto = fx.auto.slice().sort((a, c) => a[0] - c[0]);
  for (let i = 0; i < LEN; i++) {
    if (i % 32 === 0) {
      const t = i / SR; let hzNow = auto[0][1];
      if (t >= auto[auto.length - 1][0]) hzNow = auto[auto.length - 1][1];
      else for (let k = 0; k < auto.length - 1; k++) if (t >= auto[k][0] && t < auto[k + 1][0]) { const p = (t - auto[k][0]) / (auto[k + 1][0] - auto[k][0]); hzNow = auto[k][1] * (auto[k + 1][1] / auto[k][1]) ** p; break; }
      fl.set(hzNow); fr.set(hzNow);
    }
    L[i] = fl(L[i]); R[i] = fr(R[i]);
  }
}
function duckCurve(fx, buses, LEN) {
  if (!fx.duck?.source || !buses.get(fx.duck.source)) return null;
  const { db: depthDb = 6, attack = 0.004, hold = 0.02, release = 0.18 } = fx.duck, depth = 1 - db(-depthDb), trig = buses.get(fx.duck.source).triggers.slice().sort((a, c) => a - c);
  const gain = new Float32Array(LEN).fill(1), span = Math.round((attack + hold + release * 6) * SR);
  for (const t0 of trig) { const s0 = Math.round(t0 * SR); for (let i = 0; i < span && s0 + i < LEN; i++) { const s = i / SR, e = s < attack ? s / attack : s < attack + hold ? 1 : Math.exp(-(s - attack - hold) / release); gain[s0 + i] = Math.min(gain[s0 + i], 1 - depth * e); } }
  return gain;
}
// feed-forward compressor, threshold in dB relative to refDb (a track's own peak, or 0 dBFS for the master glue); mix < 1 = parallel
export function compress(L, R, LEN, { threshold = -12, ratio = 3, attack = 0.01, release = 0.12, knee = 6, makeup = 0, mix = 1 } = {}, refDb = 0) {
  const thr = refDb + threshold, aA = Math.exp(-1 / (attack * SR)), aR = Math.exp(-1 / (release * SR)), rA = Math.exp(-1 / (0.005 * SR)), mk = db(makeup);
  let env = 0, rms = 0, sumGr = 0, cnt = 0, maxGr = 0;
  for (let i = 0; i < LEN; i++) {
    const x = Math.max(Math.abs(L[i]), Math.abs(R[i])); rms = rA * rms + (1 - rA) * x * x;
    const over = 10 * Math.log10(rms + 1e-12) - thr;
    const t = over <= -knee / 2 ? 0 : over >= knee / 2 ? over * (1 - 1 / ratio) : ((over + knee / 2) ** 2 / (2 * knee)) * (1 - 1 / ratio);
    env = t > env ? aA * env + (1 - aA) * t : aR * env + (1 - aR) * t;
    if (rms > 1e-8) { sumGr += env; cnt++; }
    maxGr = Math.max(maxGr, env);
    const g = (1 - mix) + mix * db(-env) * mk; L[i] *= g; R[i] *= g;
  }
  return { maxGrDb: +maxGr.toFixed(1), avgGrDb: +(sumGr / Math.max(1, cnt)).toFixed(1) };
}
// EBU R128-style integrated loudness of a buffer (K-weighting, 400 ms blocks, absolute -70 and relative -10 gates)
export function gatedLoudness(L, R, LEN) {
  const f1l = biquad("highshelf", 1681, 4, 0.707), f1r = biquad("highshelf", 1681, 4, 0.707), f2l = biquad("highpass", 38, 0, 0.5), f2r = biquad("highpass", 38, 0, 0.5);
  const H = Math.round(0.1 * SR), hops = []; let acc = 0;
  for (let i = 0; i < LEN; i++) { const l = f2l(f1l(L[i])), r = f2r(f1r(R[i])); acc += l * l + r * r; if ((i + 1) % H === 0) { hops.push(acc); acc = 0; } }
  const blocks = []; for (let k = 3; k < hops.length; k++) blocks.push((hops[k] + hops[k - 1] + hops[k - 2] + hops[k - 3]) / (4 * H));
  const lk = (m) => -0.691 + 10 * Math.log10(m + 1e-15), abs = blocks.filter((m) => lk(m) > -70);
  if (!abs.length) return { lufs: -Infinity, activePct: 0 };
  const rel = lk(abs.reduce((s, m) => s + m, 0) / abs.length) - 10, gated = abs.filter((m) => lk(m) > rel);
  return { lufs: lk(gated.reduce((s, m) => s + m, 0) / gated.length), activePct: Math.round((100 * gated.length) / Math.max(1, blocks.length)) };
}
// highest momentary loudness (K-weighted, 400 ms window, 10 ms hop, silence-padded): the level a listener hears at the loudest
// moment, comparable between a 60 ms click and a 2 s explosion (shorter sounds read quieter, as they do to the ear)
export function maxMomentary(L, R, LEN) {
  const f1l = biquad("highshelf", 1681, 4, 0.707), f1r = biquad("highshelf", 1681, 4, 0.707), f2l = biquad("highpass", 38, 0, 0.5), f2r = biquad("highpass", 38, 0, 0.5);
  const H = Math.round(0.01 * SR), W = 40, hops = []; let acc = 0;
  for (let i = 0; i < LEN; i++) { const l = f2l(f1l(L[i])), r = f2r(f1r(R[i])); acc += l * l + r * r; if ((i + 1) % H === 0 || i === LEN - 1) { hops.push(acc); acc = 0; } }
  let best = 0, run = 0;
  for (let k = 0; k < hops.length + W; k++) { run += hops[k] ?? 0; if (k >= W) run -= hops[k - W] ?? 0; best = Math.max(best, run); }
  return -0.691 + 10 * Math.log10(best / (W * H) + 1e-15);
}

// energy per band of a stereo buffer (sum over 4096-point frames)
function bandEnergy(L, R, LEN) {
  const N = 4096, re = new Float64Array(N), im = new Float64Array(N), out = Object.fromEntries(MIX_BANDS.map(([k]) => [k, 0])), win = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
  const kb = []; for (let k = 0; k < N / 2; k++) { const f = (k * SR) / N, b = MIX_BANDS.find(([, lo, hi]) => f >= lo && f < hi); kb.push(b ? b[0] : null); }
  for (let st = 0; st + N <= LEN; st += N) {
    let e = 0; for (let i = 0; i < N; i++) { const m = (L[st + i] + R[st + i]) / 2; re[i] = m * win[i]; im[i] = 0; e += m * m; }
    if (e < 1e-10) continue;
    fft(re, im, false);
    for (let k = 1; k < N / 2; k++) if (kb[k]) out[kb[k]] += re[k] * re[k] + im[k] * im[k];
  }
  return out;
}

// the channel strip; tone filters, duck and gain also run on the track's room-send buffer so the reverb follows the strip
function applyFx(b, buses, LEN) {
  const fx = b.fx ?? {}, L = b.L, R = b.R, out = {};
  const tone = (X, Y) => { const a = toneChain(fx), c = toneChain(fx); for (let i = 0; i < LEN; i++) { X[i] = a(X[i]); Y[i] = c(Y[i]); } if (fx.auto?.length) autoLp(fx, X, Y, LEN); };
  tone(L, R);
  if (b.wetL) tone(b.wetL, b.wetR);
  if (fx.comp) { let pk = 1e-9; for (let i = 0; i < LEN; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); out.comp = compress(L, R, LEN, fx.comp, 20 * Math.log10(pk)); }
  if (fx.drive && fx.drive > 1) { const d = fx.drive, mk = 1 / Math.tanh(d) ** 0.5; for (let i = 0; i < LEN; i++) { L[i] = Math.tanh(L[i] * d) * mk / d ** 0.5; R[i] = Math.tanh(R[i] * d) * mk / d ** 0.5; } }
  const dk = duckCurve(fx, buses, LEN);
  if (dk) for (let i = 0; i < LEN; i++) { L[i] *= dk[i]; R[i] *= dk[i]; if (b.wetL) { b.wetL[i] *= dk[i]; b.wetR[i] *= dk[i]; } }
  // volume automation: vol [[seconds, dB], ...], linear in dB between points, held before the first and after the last,
  // smoothed per sample so ramps have no steps (crescendos, swells, fade-outs)
  if (fx.vol?.length) {
    const v = fx.vol.slice().sort((a, c) => a[0] - c[0]), at = (t) => { if (t <= v[0][0]) return v[0][1]; if (t >= v[v.length - 1][0]) return v[v.length - 1][1]; for (let k = 0; k < v.length - 1; k++) if (t < v[k + 1][0]) return v[k][1] + ((v[k + 1][1] - v[k][1]) * (t - v[k][0])) / (v[k + 1][0] - v[k][0]); return v[v.length - 1][1]; };
    let g = db(at(0)), tg = g;
    for (let i = 0; i < LEN; i++) { if (i % 32 === 0) tg = db(at(i / SR)); g += (tg - g) * 0.05; L[i] *= g; R[i] *= g; if (b.wetL) { b.wetL[i] *= g; b.wetR[i] *= g; } }
  }
  if (fx.haas) { const d = Math.round((fx.haas / 1000) * SR), tmp = new Float32Array(LEN); for (let i = 0; i < LEN; i++) tmp[i] = 0.5 * R[i] + 0.5 * (i >= d ? R[i - d] : 0); R.set(tmp); }
  if (fx.width != null && fx.width !== 1) { const w = fx.width; for (let i = 0; i < LEN; i++) { const m = (L[i] + R[i]) / 2, s = (L[i] - R[i]) / 2; L[i] = m + s * w; R[i] = m - s * w; } }
  const g = db((fx.gain ?? 0) - 3 * clamp(fx.depth ?? 0, 0, 1));
  if (g !== 1) for (let i = 0; i < LEN; i++) { L[i] *= g; R[i] *= g; if (b.wetL) { b.wetL[i] *= g; b.wetR[i] *= g; } }
  return out;
}

// tempo-synced ping-pong delay on a send: { steps: 3 (16ths), feedback: 0.4, db: -12, lp: 3500, hp: 250, pingpong: true }
function delayFx(inL, inR, LEN, { steps = 3, feedback = 0.4, db: g = -12, lp = 3500, hp = 250, pingpong = true, bpm = 120, stepsPerBar = 16 }) {
  const stepSec = (4 * 60) / bpm / stepsPerBar, d = Math.max(1, Math.round(steps * stepSec * SR)), outL = new Float32Array(LEN), outR = new Float32Array(LEN);
  const bufL = new Float32Array(d), bufR = new Float32Array(d), fl = svf("low", lp), fr = svf("low", lp), hl = svf("high", hp), hr = svf("high", hp), amp = db(g);
  let p = 0;
  for (let i = 0; i < LEN; i++) {
    const dl = bufL[p], dr = bufR[p];
    outL[i] = dl * amp; outR[i] = dr * amp;
    const fbL = hl(fl(dl)) * feedback, fbR = hr(fr(dr)) * feedback;
    if (pingpong) { bufL[p] = (inL[i] + inR[i]) * 0.5 + fbR; bufR[p] = fbL; } else { bufL[p] = inL[i] + fbL; bufR[p] = inR[i] + fbR; }
    p = (p + 1) % d;
  }
  return [outL, outR];
}

// strip -> loudness staging -> sum + post-fader sends (room, delay, hall) -> glue -> loop wrap -> peak-normalise.
// Returns [L, R, report]; report.tracks is the mix map (loudness, level vs the loudest, depth, band ownership), report.flags
// names what makes a mix sound flat or crowded.
// normalize: false keeps absolute levels (no peak normalising), so stems rendered from parts of a project stay balanced
export function mixdown(mix, { reverb = {}, hall = null, delay = null, glue = null, mixer = {}, length, fade = 0.5, loop = false, stepsPerBar = 16, normalize = true }) {
  const LEN = mix.LEN, sumL = new Float64Array(LEN), sumR = new Float64Array(LEN), wetL = new Float64Array(LEN), wetR = new Float64Array(LEN), dlyL = new Float32Array(LEN), dlyR = new Float32Array(LEN), hallL = new Float32Array(LEN), hallR = new Float32Array(LEN);
  const report = { buses: {}, tracks: [], bands: {}, flags: [] }, rows = [];
  const targets = { ...ROLE_TARGETS, ...(mixer.targets ?? {}) }, anchor = mixer.anchorLufs ?? -20, roomWet = reverb.wet ?? 0.4, hallWet = hall?.wet ?? 0.5;
  let hallUsed = false;
  for (const b of mix.buses.values()) {
    const fx = b.fx ?? {}, strip = applyFx(b, mix.buses, LEN), pre = gatedLoudness(b.L, b.R, LEN);
    let gainDb = 0;
    if (mixer.auto && isFinite(pre.lufs)) gainDb = clamp(anchor + (targets[fx.role] ?? targets.keys) + (fx.trim ?? 0) - pre.lufs, -60, 60);
    const g = db(gainDb), dep = clamp(fx.depth ?? 0, 0, 1), ds = fx.delay ?? 0, hs = clamp((fx.hall ?? 0) + 0.35 * dep, 0, 1);
    if (hs > 0) hallUsed = true;
    let pk = 0, dryE = 0, roomE = 0;
    for (let i = 0; i < LEN; i++) {
      const l = b.L[i] * g, r = b.R[i] * g; b.L[i] = l; b.R[i] = r;
      sumL[i] += l; sumR[i] += r; dryE += l * l + r * r;
      if (ds) { dlyL[i] += l * ds; dlyR[i] += r * ds; }
      if (hs) { hallL[i] += l * hs; hallR[i] += r * hs; }
      if (b.wetL) { const wl = b.wetL[i] * g, wr = b.wetR[i] * g; wetL[i] += wl; wetR[i] += wr; roomE += wl * wl + wr * wr; }
      pk = Math.max(pk, Math.abs(l), Math.abs(r));
    }
    const peakDb = +(20 * Math.log10(pk + 1e-9)).toFixed(1);
    report.buses[b.id] = { peakDb };
    const reverbE = roomE * roomWet * roomWet + dryE * hs * hs * hallWet * hallWet;
    rows.push({ id: b.id, role: fx.role ?? null, depth: dep, lufs: isFinite(pre.lufs) ? pre.lufs + gainDb : null, autoGainDb: mixer.auto && isFinite(pre.lufs) ? +gainDb.toFixed(1) : null,
      activePct: pre.activePct, reverbDb: dryE ? +(10 * Math.log10((reverbE + 1e-15) / dryE)).toFixed(1) : null, peakDb, comp: strip.comp ?? null, bandE: bandEnergy(b.L, b.R, LEN) });
  }
  if (delay) { const [dl, dr] = delayFx(dlyL, dlyR, LEN, { ...delay, bpm: mix.bpm, stepsPerBar }); for (let i = 0; i < LEN; i++) { sumL[i] += dl[i]; sumR[i] += dr[i]; wetL[i] += dl[i] * (delay.send ?? 0.3); wetR[i] += dr[i] * (delay.send ?? 0.3); } }
  // reverb returns are high-passed (room 150 Hz, hall 300 Hz) so low end stays dry and tight
  const { wet: _w, hp: roomHp = 150, ...ir } = reverb;
  { const a = svf("high", roomHp), c = svf("high", roomHp); for (let i = 0; i < LEN; i++) { wetL[i] = a(wetL[i]); wetR[i] = c(wetR[i]); } }
  const rl = convolve(wetL, impulse({ ...ir, seed: 101 })), rr = convolve(wetR, impulse({ ...ir, seed: 202 }));
  for (let i = 0; i < LEN; i++) { sumL[i] += rl[i] * roomWet; sumR[i] += rr[i] * roomWet; }
  if (hallUsed) {
    const { wet: _hw, hp: hallHp = 300, ...hir } = { rt60: 2.4, bright: 2800, dark: 700, darkTime: 0.5, predelay: 0.035, ...(hall ?? {}) };
    const a = svf("high", hallHp), c = svf("high", hallHp), hl = new Float64Array(LEN), hr = new Float64Array(LEN);
    for (let i = 0; i < LEN; i++) { hl[i] = a(hallL[i]); hr[i] = c(hallR[i]); }
    const ol = convolve(hl, impulse({ ...hir, seed: 303 })), or = convolve(hr, impulse({ ...hir, seed: 404 }));
    for (let i = 0; i < LEN; i++) { sumL[i] += ol[i] * hallWet; sumR[i] += or[i] * hallWet; }
  }
  // the mix map
  const valid = rows.filter((r) => r.lufs != null), loud = Math.max(...valid.map((r) => r.lufs));
  for (const r of rows) {
    r.relDb = r.lufs != null ? +(r.lufs - loud).toFixed(1) : null; r.lufs = r.lufs != null ? +r.lufs.toFixed(1) : null;
    const tot = Object.values(r.bandE).reduce((s, v) => s + v, 0) || 1e-20;
    r.bands = Object.fromEntries(Object.entries(r.bandE).map(([k, v]) => [k, +(10 * Math.log10(v / tot + 1e-12)).toFixed(1)]));
    r.mainBand = Object.entries(r.bandE).sort((a, c) => c[1] - a[1])[0][0];
  }
  for (const [band] of MIX_BANDS) {
    const tot = rows.reduce((s, r) => s + r.bandE[band], 0) || 1e-20;
    report.bands[band] = rows.map((r) => ({ id: r.id, shareDb: +(10 * Math.log10(r.bandE[band] / tot + 1e-12)).toFixed(1) })).filter((x) => x.shareDb > -15).sort((a, c) => c.shareDb - a.shareDb).slice(0, 4);
  }
  const roleOf = (id) => rows.find((r) => r.id === id)?.role, RHYTHM = ["kick", "bass", "sub", "snare", "clap", "drums", "hats", "perc", "layer"];
  // flat balance: too many tracks at the top, or a supporting part (pads, keys, perc, fx...) as loud as the core (kick, bass, snare, lead)
  const CORE = ["kick", "bass", "sub", "snare", "clap", "drums", "lead", "vocal"], top = valid.filter((r) => r.relDb > -3);
  if (top.length >= 5) report.flags.push(`flat balance: ${top.length} tracks (${top.map((r) => r.id).join(", ")}) sit within 3 dB of the loudest, so nothing reads as in front or behind - give tracks roles (mix.auto) or pull supporting parts down 6-12 dB`);
  const loudSupport = valid.filter((r) => r.role && !CORE.includes(r.role) && r.relDb > -4);
  if (loudSupport.length) report.flags.push(`supporting parts as loud as the core: ${loudSupport.map((r) => `${r.id} (${r.role}, ${r.relDb} dB)`).join(", ")} - lower them or push them back with depth`);
  for (const band of ["lowMid", "mid", "high"]) {
    const o = report.bands[band].filter((x) => !["kick", "bass", "sub"].includes(roleOf(x.id)));
    if (o.length >= 2 && o[0].shareDb > -7 && o[0].shareDb - o[1].shareDb < 2) report.flags.push(`masking in ${band}: ${o[0].id} and ${o[1].id} share it almost equally - cut one with an eq bell or push it back with depth`);
  }
  const subOwners = report.bands.sub.filter((x) => x.shareDb > -6); if (subOwners.length > 2) report.flags.push(`crowded sub: ${subOwners.map((x) => x.id).join(", ")} all carry sub energy - high-pass everything but kick and bass`);
  const melodic = valid.filter((r) => !RHYTHM.includes(r.role) && r.role !== "fx");
  if (melodic.length && melodic.every((r) => (r.reverbDb ?? -99) < -14)) report.flags.push("no depth: every melodic track is dry - give pads/keys/strings depth 0.4-0.8 (or a hall send) so they sit behind the lead");
  report.tracks = rows.map(({ bandE, ...r }) => r).sort((a, c) => (c.relDb ?? -99) - (a.relDb ?? -99));
  // normalise the sum to 0 dBFS peak before the glue compressor so its threshold means the same in every project
  let pre = 1e-9;
  for (let i = 0; i < LEN; i++) pre = Math.max(pre, Math.abs(sumL[i]), Math.abs(sumR[i]));
  if (!normalize) pre = 1;
  for (let i = 0; i < LEN; i++) { sumL[i] /= pre; sumR[i] /= pre; }
  if (glue) { report.glue = compress(sumL, sumR, LEN, { ...glue, makeup: 0, mix: 1 }, 0); if (report.glue.avgGrDb > 3) report.flags.push(`glue compressor averages ${report.glue.avgGrDb} dB of reduction: it is flattening the mix - raise its threshold`); }
  const n = Math.min(LEN, Math.round(length * SR)), f = Math.round(fade * SR);
  const L = new Float64Array(n), R = new Float64Array(n);
  for (let i = 0; i < LEN; i++) { if (i >= n && !loop) break; const j = i % n; L[j] += sumL[i]; R[j] += sumR[i]; }
  let peak = 1e-9;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  if (!normalize) peak = 1;
  for (let i = 0; i < n; i++) { const g = (!loop && i > n - f ? 0.5 + 0.5 * Math.cos((Math.PI * (i - n + f)) / f) : 1) / peak; L[i] *= g; R[i] *= g; }
  return [L, R, report];
}

export function writeWav(path, L, R) {
  const n = L.length, b = Buffer.alloc(44 + n * 8);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * 8, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(3, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 8, 28); b.writeUInt16LE(8, 32); b.writeUInt16LE(32, 34); b.write("data", 36); b.writeUInt32LE(n * 8, 40);
  for (let i = 0; i < n; i++) { b.writeFloatLE(L[i], 44 + i * 8); b.writeFloatLE(R[i], 48 + i * 8); }
  writeFileSync(path, b);
}

// ---------- ffmpeg helpers: loudness, mastering, preview image ----------
export const ff = (a) => spawnSync("ffmpeg", ["-hide_banner", "-nostats", ...a], { encoding: "utf8", maxBuffer: 64 << 20 });
export function loudness(file) {
  const r = ff(["-i", file, "-af", "ebur128=peak=true", "-f", "null", "-"]);
  const sum = r.stderr.slice(r.stderr.lastIndexOf("Summary:"));
  return { lufs: Number(/I:\s+(-?[\d.]+) LUFS/.exec(sum)?.[1]), range: Number(/LRA:\s+(-?[\d.]+) LU/.exec(sum)?.[1]), peak: Number(/Peak:\s+(-?[\d.]+) dBFS/.exec(sum)?.[1]) };
}
// loudness-match to the target, gentle high-pass and tone, then a lookahead limiter with its delay compensated (latency=1)
// norm: "integrated" (default, music: integrated LUFS -> lufs) or "momentary" (SFX: loudest 400 ms -> target, see maxMomentary)
// gainDb: a fixed gain instead of measuring (e.g. stems that must keep the level they have in the full render)
export function master(rawWav, outWav, { lufs = -14, ceiling = -1, treble = 0, trebleHz = 6000, highpass = 30, lowpass = 0, bass = 0, bassHz = 100, norm = "integrated", target = -14, gainDb = null } = {}) {
  const gain = gainDb != null ? gainDb : norm === "momentary" ? (() => { const w = readWav(rawWav); return target - maxMomentary(w.L, w.R, w.frames); })() : lufs - loudness(rawWav).lufs;
  const chain = [highpass && `highpass=f=${highpass}`, lowpass && `lowpass=f=${lowpass}`, bass && `bass=g=${bass}:f=${bassHz}:w=0.6`, treble && `treble=g=${treble}:f=${trebleHz}:t=s:w=0.6`,
    // limiter runs at 192 kHz so inter-sample peaks are caught (true-peak style), then back to 48 kHz
    `volume=${gain.toFixed(2)}dB`, `aresample=192000`, `alimiter=limit=${(10 ** (ceiling / 20)).toFixed(3)}:attack=2:release=80:level=false:latency=1`, `aresample=${SR}`].filter(Boolean).join(",");
  const r = ff(["-v", "error", "-y", "-i", rawWav, "-af", chain, "-ar", String(SR), "-c:a", "pcm_s16le", outWav]);
  if (r.status !== 0) throw new Error(r.stderr);
  return { gainDb: +gain.toFixed(2) };
}
export function toOgg(wav, ogg, quality = 7) {
  const r = ff(["-v", "error", "-y", "-i", wav, "-c:a", "libvorbis", "-q:a", String(quality), ogg]);
  if (r.status !== 0) throw new Error(r.stderr);
}
// waveform (top) + log spectrogram (bottom): the picture an agent reads instead of listening
export function preview(wav, png, { width = 1400 } = {}) {
  const r = ff(["-v", "error", "-y", "-i", wav, "-filter_complex",
    `[0]showwavespic=s=${width}x220:filter=peak:colors=0x5b8c2a[w];[0]showspectrumpic=s=${width}x300:legend=0:scale=log:fscale=log:color=intensity[s];[w][s]vstack`,
    "-frames:v", "1", png]);
  if (r.status !== 0) throw new Error(r.stderr);
  return png;
}

export const listWavs = (dir) => readdirSync(dir).filter((f) => f.toLowerCase().endsWith(".wav")).map((f) => join(dir, f));
