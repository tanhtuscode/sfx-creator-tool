// Perception for an agent that cannot listen: numbers and pictures from audio files and samples.
//   analyzeAudio(file, { bpm, bars })  -> loudness, per-bar level / band balance / spectral centroid, onsets vs grid, loop seam
//   measurePitch(file)                 -> YIN pitch, onset, length, peak  (winds, strings, brass, keys)
//   measurePeaks(file, lo, hi)         -> strongest spectral peaks        (bells, bars, kalimba, timpani, glasses)
//   measureEnv(file)                   -> level every 50 ms and when it peaks (swells, sweeps, rolls)
import { basename } from "node:path";
import { decode, noteName, readWav, fft, loudness, SR } from "./engine.mjs";

const mono = (file) => { const x = decode(file), n = x.length / 2, m = new Float32Array(n); for (let i = 0; i < n; i++) m[i] = (x[2 * i] + x[2 * i + 1]) / 2; return m; };
const dB = (v) => 20 * Math.log10(v + 1e-9);
const fmtHz = (f) => { const { name, cents } = noteName(f); return `${f.toFixed(1)}Hz ${name} ${cents >= 0 ? "+" : ""}${cents}c`; };
function onsetOf(m) { let peak = 0; for (const v of m) peak = Math.max(peak, Math.abs(v)); let on = 0; while (on < m.length && Math.abs(m[on]) < peak * 0.05) on++; return { peak, on }; }

export function measurePitch(file) {
  const m = mono(file), { peak, on } = onsetOf(m), st = on + Math.round(0.04 * SR), W = Math.round(0.08 * SR);
  const maxT = Math.round(SR / 30), minT = Math.round(SR / 2500), d = new Float32Array(maxT + 1);
  let run = 0, best = -1;
  for (let t = 1; t <= maxT; t++) { let s = 0; for (let i = 0; i < W; i++) { const a = (m[st + i] || 0) - (m[st + i + t] || 0); s += a * a; } run += s; d[t] = (s * t) / (run || 1); }
  for (let t = minT; t < maxT; t++) if (d[t] < 0.15 && d[t] < d[t + 1]) { best = t; break; }
  if (best < 0) { let mn = 1e9; for (let t = minT; t <= maxT; t++) if (d[t] < mn) { mn = d[t]; best = t; } }
  const f = SR / best, { name, cents } = noteName(f);
  return { file: basename(file), seconds: +(m.length / SR).toFixed(2), onsetMs: Math.round((on / SR) * 1000), peak: +peak.toFixed(2), hz: +f.toFixed(1), note: name, cents, text: fmtHz(f) };
}

export function measurePeaks(file, lo = 100, hi = 2000) {
  const m = mono(file), { on } = onsetOf(m), st = on + Math.round(0.08 * SR), W = Math.min(Math.round(0.4 * SR), m.length - st), spec = [];
  for (let f = +lo; f <= +hi; f += f < 200 ? 0.25 : 1) {
    let re = 0, im = 0; const w = (2 * Math.PI * f) / SR;
    for (let i = 0; i < W; i++) { const v = m[st + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / W)); re += v * Math.cos(w * i); im += v * Math.sin(w * i); }
    spec.push([f, Math.hypot(re, im)]);
  }
  const pk = spec.filter((s, i) => i > 0 && i < spec.length - 1 && s[1] > spec[i - 1][1] && s[1] >= spec[i + 1][1]).sort((a, b) => b[1] - a[1]).slice(0, 4);
  return { file: basename(file), peaks: pk.map(([f, a]) => ({ hz: +f.toFixed(1), ...noteName(f), relDb: +(20 * Math.log10(a / pk[0][1])).toFixed(1) })), text: pk.map(([f, a]) => `${fmtHz(f)} ${(20 * Math.log10(a / pk[0][1])).toFixed(0)}dB`).join(" | ") };
}

export function measureEnv(file) {
  const x = decode(file), n = x.length / 2, W = Math.round(0.05 * SR), rms = [];
  for (let s = 0; s + W < n; s += W) { let e = 0; for (let i = s; i < s + W; i++) e += x[2 * i] ** 2 + x[2 * i + 1] ** 2; rms.push(Math.sqrt(e / W / 2)); }
  const pk = Math.max(...rms), on = rms.findIndex((v) => v > pk * 0.1);
  return { file: basename(file), seconds: +(n / SR).toFixed(2), onsetS: +(on * 0.05).toFixed(2), peakS: +(rms.indexOf(pk) * 0.05).toFixed(2), dbPer50ms: rms.slice(0, 60).map((v) => Math.round(dB(v / pk))) };
}

// ---------- rendered-audio analysis ----------
const BANDS = [["sub", 20, 90], ["bass", 90, 250], ["lowMid", 250, 800], ["mid", 800, 2500], ["high", 2500, 8000], ["air", 8000, 20000]];

export function analyzeAudio(file, { bpm = null, bars = null, stepsPerBar = 16, swing = 0.5 } = {}) {
  const w = readWav(file), n = w.frames, sr = w.sr, L = w.L, R = w.R;
  const M = new Float32Array(n); for (let i = 0; i < n; i++) M[i] = (L[i] + R[i]) / 2;
  let peak = 0, e = 0; for (let i = 0; i < n; i++) { peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); e += M[i] * M[i]; }
  const seconds = n / sr, barSec = bpm ? (4 * 60) / bpm : null, nBars = bars ?? (barSec ? Math.round(seconds / barSec) : null);
  const segLen = barSec ? barSec : 1, segs = Math.max(1, Math.round(seconds / segLen));

  // per segment (bar if bpm given, else second): RMS, band balance and spectral centroid from a 4096-point averaged spectrum
  const N = 4096, re = new Float64Array(N), im = new Float64Array(N), win = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
  const perSegment = [];
  for (let s = 0; s < segs; s++) {
    const a = Math.round(s * segLen * sr), b = Math.min(n, Math.round((s + 1) * segLen * sr));
    let se = 0; for (let i = a; i < b; i++) se += M[i] * M[i];
    const mag = new Float64Array(N / 2);
    let frames = 0;
    for (let st = a; st + N <= b; st += N) { for (let i = 0; i < N; i++) { re[i] = M[st + i] * win[i]; im[i] = 0; } fft(re, im, false); for (let k = 0; k < N / 2; k++) mag[k] += Math.hypot(re[k], im[k]); frames++; }
    const bands = {}; let cNum = 0, cDen = 0, total = 0;
    for (let k = 1; k < N / 2; k++) { const f = (k * sr) / N, p = (mag[k] / (frames || 1)) ** 2; total += p; cNum += f * p; cDen += p; }
    for (const [nm, lo, hi] of BANDS) { let p = 0; for (let k = 1; k < N / 2; k++) { const f = (k * sr) / N; if (f >= lo && f < hi) p += (mag[k] / (frames || 1)) ** 2; } bands[nm] = +dB(Math.sqrt(p / (total || 1))).toFixed(1); }
    perSegment.push({ [barSec ? "bar" : "second"]: s + 1, rmsDb: +dB(Math.sqrt(se / Math.max(1, b - a))).toFixed(1), centroidHz: Math.round(cNum / (cDen || 1)), bands });
  }

  // onsets: energy rises on a 5 ms grid; deviation from the nearest step when a tempo is known
  const H = Math.round(0.005 * sr), env = [];
  for (let s = 0; s + H <= n; s += H) { let x = 0; for (let i = s; i < s + H; i++) x += M[i] * M[i]; env.push(Math.sqrt(x / H)); }
  const onsets = [];
  for (let i = 10; i < env.length; i++) {
    const prev = Math.min(...env.slice(i - 10, i - 1)), cur = env[i];
    if (cur > prev * 2.5 && cur > 0.02 && (onsets.length === 0 || i * H / sr - onsets[onsets.length - 1].t > 0.04)) {
      const t = (i * H) / sr, o = { t: +t.toFixed(3), db: +dB(cur).toFixed(1) };
      if (barSec) {
        // nearest grid step with the project's swing applied to odd steps, so a shuffled hat reads as "on its step"
        const step = barSec / stepsPerBar, sw = (swing - 0.5) * 2 * step;
        let k = Math.round(t / step), best = Infinity;
        for (const c of [k - 1, k, k + 1]) { const g = c * step + (c % 2 ? sw : 0), d = Math.abs(t - g); if (d < best) { best = d; k = c; } }
        o.bar = Math.floor(k / stepsPerBar) + 1; o.step = ((k % stepsPerBar) + stepsPerBar) % stepsPerBar; o.offMs = Math.round((t - (k * step + (k % 2 ? sw : 0))) * 1000);
      }
      onsets.push(o);
    }
  }

  // loop seam: level of the last and first second, the sample jump across the seam vs ordinary steps near the start
  const sec = Math.min(sr, n), rms = (a, b) => { let x = 0; for (let i = a; i < b; i++) x += M[i] * M[i]; return dB(Math.sqrt(x / (b - a))); };
  let maxStep = 0; for (let i = 1; i < sec; i++) maxStep = Math.max(maxStep, Math.abs(M[i] - M[i - 1]));
  let lead = 0; while (lead < n && Math.abs(M[lead]) < 0.0005) lead++;
  const seam = { jump: +Math.abs(M[n - 1] - M[0]).toFixed(4), typicalMaxStep: +maxStep.toFixed(4), firstSecondDb: +rms(0, sec).toFixed(1), lastSecondDb: +rms(n - sec, n).toFixed(1), leadingSilenceMs: +((lead / sr) * 1000).toFixed(2) };
  seam.ok = seam.jump <= seam.typicalMaxStep && Math.abs(seam.firstSecondDb - seam.lastSecondDb) < 3 && seam.leadingSilenceMs < 1;

  const lu = loudness(file);
  const levels = perSegment.map((s) => s.rmsDb), med = levels.slice().sort((a, b) => a - b)[Math.floor(levels.length / 2)];
  const quiet = perSegment.filter((s) => s.rmsDb < med - 3).map((s) => s.bar ?? s.second);
  return { file, seconds: +seconds.toFixed(3), sampleRate: sr, bpm, bars: nBars, peakDbfs: +dB(peak).toFixed(2), rmsDb: +dB(Math.sqrt(e / n)).toFixed(1),
    lufs: lu.lufs, loudnessRange: lu.range, truePeakDbfs: lu.peak, plr: +(lu.peak - lu.lufs).toFixed(1), perSegment, medianSegmentDb: +med.toFixed(1), segmentsMoreThan3dbUnderMedian: quiet,
    onsets: onsets.slice(0, 96), onsetCount: onsets.length, seam };
}

// ---------- key and tempo estimation ----------
const KS_MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], KS_MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
const PCN = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
// chroma over the whole file (or a time range) -> best major/minor key by Krumhansl-Schmuckler correlation
// The global tuning offset (cents from A440, e.g. a tape-slowed record at -30 c) is found first from a 10-cent chroma.
export function keyEstimate(file, { from = 0, to = null, tuningCents = null } = {}) {
  const w = readWav(file), sr = w.sr, N = 8192, a = Math.round(from * sr), b = Math.min(w.frames, to ? Math.round(to * sr) : w.frames);
  const re = new Float64Array(N), im = new Float64Array(N), win = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)), fine = new Float64Array(120);
  for (let st = a; st + N <= b; st += N * 2) {
    for (let i = 0; i < N; i++) { re[i] = ((w.L[st + i] + w.R[st + i]) / 2) * win[i]; im[i] = 0; }
    fft(re, im, false);
    for (let k = 2; k < N / 2; k++) { const f = (k * sr) / N; if (f < 60 || f > 2500) continue; const m = Math.hypot(re[k], im[k]); const cents = 1200 * Math.log2(f / 440) + 6900; const bin = ((Math.round(cents / 10) % 120) + 120) % 120; fine[bin] += m * m; }
  }
  // tuning: the 10-cent offset whose semitone-aligned bins hold the most energy
  let tuning = tuningCents;
  if (tuning == null) { let best = -1, bestE = -1; for (let o = -5; o <= 4; o++) { let e = 0; for (let p = 0; p < 12; p++) e += fine[((p * 10 + o) % 120 + 120) % 120]; if (e > bestE) { bestE = e; best = o; } } tuning = best * 10; }
  const chroma = new Float64Array(12);
  for (let bin = 0; bin < 120; bin++) { const pc = ((Math.round((bin - tuning / 10) / 10) % 12) + 12) % 12; chroma[pc] += fine[bin]; }
  const tot = chroma.reduce((s, v) => s + v, 0) || 1, c = Array.from(chroma, (v) => v / tot);
  const corr = (x, y) => { const mx = x.reduce((s, v) => s + v, 0) / 12, my = y.reduce((s, v) => s + v, 0) / 12; let n = 0, dx = 0, dy = 0; for (let i = 0; i < 12; i++) { n += (x[i] - mx) * (y[i] - my); dx += (x[i] - mx) ** 2; dy += (y[i] - my) ** 2; } return n / Math.sqrt(dx * dy || 1); };
  const scores = [];
  for (let r = 0; r < 12; r++) { const rot = (p) => p.map((_, i) => p[((i - r) % 12 + 12) % 12]); scores.push({ key: `${PCN[r]} major`, score: corr(c, rot(KS_MAJOR)) }, { key: `${PCN[r]} minor`, score: corr(c, rot(KS_MINOR)) }); }
  scores.sort((x, y) => y.score - x.score);
  return { best: scores[0].key, confidence: +(scores[0].score - scores[1].score).toFixed(3), tuningCents: tuning, candidates: scores.slice(0, 4).map((s) => ({ key: s.key, score: +s.score.toFixed(3) })), chroma: Object.fromEntries(PCN.map((p, i) => [p, +(c[i] * 100).toFixed(1)])) };
}
// tempo by autocorrelation of the onset-strength envelope within [lo, hi] BPM, with the half/double-time alternatives
export function tempoEstimate(file, { lo = 60, hi = 180 } = {}) {
  const w = readWav(file), sr = w.sr, H = Math.round(0.005 * sr), env = [];
  for (let s = 0; s + H <= w.frames; s += H) { let x = 0; for (let i = s; i < s + H; i++) { const m = (w.L[i] + w.R[i]) / 2; x += m * m; } env.push(Math.sqrt(x / H)); }
  const d = env.map((v, i) => Math.max(0, v - (env[i - 1] ?? v))), mean = d.reduce((a, b) => a + b, 0) / d.length, dd = d.map((v) => v - mean);
  const score = (bpm) => { const lag = Math.round(60 / bpm / 0.005); let c = 0, c2 = 0; for (let i = 0; i + 2 * lag < dd.length; i++) { c += dd[i] * dd[i + lag]; c2 += dd[i] * dd[i + 2 * lag]; } return c + c2; };
  const res = []; for (let bpm = lo; bpm <= hi; bpm += 0.5) res.push({ bpm, s: score(bpm) });
  res.sort((a, b) => b.s - a.s);
  const best = res[0].bpm;
  return { bpm: best, alternatives: [best / 2, best * 2].filter((b) => b >= 40 && b <= 240), top: res.slice(0, 5).map((r) => r.bpm) };
}

// compact text report for an agent
export function describe(a) {
  const lines = [`${basename(a.file)}: ${a.seconds}s @${a.sampleRate}Hz${a.bpm ? `, ${a.bpm} BPM, ${a.bars} bars` : ""}`,
    `loudness: integrated ${a.lufs} LUFS, range ${a.loudnessRange} LU, true peak ${a.truePeakDbfs} dBFS, peak-to-loudness ${a.plr} dB${a.plr < 8 ? " (squashed)" : ""}, rms ${a.rmsDb} dB`,
    `seam: jump ${a.seam.jump} vs typical step ${a.seam.typicalMaxStep}, first/last second ${a.seam.firstSecondDb}/${a.seam.lastSecondDb} dB, leading silence ${a.seam.leadingSilenceMs} ms -> ${a.seam.ok ? "OK" : "CHECK"}`,
    `per-${a.perSegment[0]?.bar ? "bar" : "second"} level (dB) / centroid (Hz) / sub,bass,lowMid,mid,high,air (dB rel):`];
  for (const s of a.perSegment) lines.push(`  ${String(s.bar ?? s.second).padStart(3)}: ${String(s.rmsDb).padStart(6)}  ${String(s.centroidHz).padStart(5)}  ${BANDS.map(([k]) => s.bands[k]).join(",")}`);
  if (a.segmentsMoreThan3dbUnderMedian.length) lines.push(`segments more than 3 dB under the median (${a.medianSegmentDb} dB): ${a.segmentsMoreThan3dbUnderMedian.join(", ")}`);
  lines.push(`onsets: ${a.onsetCount}${a.bpm ? `; first ones (bar:step offMs dB): ${a.onsets.slice(0, 24).map((o) => `${o.bar}:${o.step}${o.offMs >= 0 ? "+" : ""}${o.offMs} ${o.db}`).join(" | ")}` : `; first: ${a.onsets.slice(0, 24).map((o) => o.t).join(", ")}`}`);
  return lines.join("\n");
}
