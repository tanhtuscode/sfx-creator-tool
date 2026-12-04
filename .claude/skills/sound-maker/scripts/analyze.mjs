#!/usr/bin/env node
// Measure samples before using them: real pitch, where the attack starts, and how the level moves over time.
// Sample file names are often wrong by an octave or tuned off by tens of cents, so measure, then write the
// measured root + cents into the score's samples map.
//
//   node analyze.mjs pitch <wav|dir>...            YIN pitch, onset, length, peak - quick, good for wind/strings/brass/keys
//   node analyze.mjs peaks <loHz> <hiHz> <wav|dir>...  strongest spectral peaks - use for bells, glock, kalimba, timpani,
//                                                   glasses (inharmonic or ringing sounds where YIN guesses wrong)
//   node analyze.mjs env <wav|dir>...              level every 50 ms (dB from peak) and when it peaks - use to time
//                                                   swells, sweeps and rolls so their peak lands on a hit
import { statSync } from "node:fs";
import { basename } from "node:path";
import { decode, noteName, listWavs, SR } from "./engine.mjs";

const [mode, ...rest] = process.argv.slice(2);
const expand = (a) => a.flatMap((p) => (statSync(p).isDirectory() ? listWavs(p) : [p]));
const mono = (file) => { const x = decode(file), n = x.length / 2, m = new Float32Array(n); for (let i = 0; i < n; i++) m[i] = (x[2 * i] + x[2 * i + 1]) / 2; return m; };
const label = (f) => basename(f).replace(/\.wav$/i, "").padEnd(44);
const fmt = (f) => { const { name, cents } = noteName(f); return `${f.toFixed(1)}Hz ${name} ${cents >= 0 ? "+" : ""}${cents}c`; };
function onsetOf(m) { let peak = 0; for (const v of m) peak = Math.max(peak, Math.abs(v)); let on = 0; while (on < m.length && Math.abs(m[on]) < peak * 0.05) on++; return { peak, on }; }

if (mode === "pitch") {
  for (const file of expand(rest)) {
    const m = mono(file), { peak, on } = onsetOf(m), st = on + Math.round(0.04 * SR), W = Math.round(0.08 * SR);
    const maxT = Math.round(SR / 30), minT = Math.round(SR / 2500), d = new Float32Array(maxT + 1);
    let run = 0, best = -1;
    for (let t = 1; t <= maxT; t++) { let s = 0; for (let i = 0; i < W; i++) { const a = (m[st + i] || 0) - (m[st + i + t] || 0); s += a * a; } run += s; d[t] = (s * t) / (run || 1); }
    for (let t = minT; t < maxT; t++) if (d[t] < 0.15 && d[t] < d[t + 1]) { best = t; break; }
    if (best < 0) { let mn = 1e9; for (let t = minT; t <= maxT; t++) if (d[t] < mn) { mn = d[t]; best = t; } }
    console.log(label(file), `len ${(m.length / SR).toFixed(2)}s  onset ${((on / SR) * 1000).toFixed(0)}ms  peak ${peak.toFixed(2)}  pitch ${fmt(SR / best)}`);
  }
} else if (mode === "peaks") {
  const [lo, hi, ...files] = rest;
  for (const file of expand(files)) {
    const m = mono(file), { on } = onsetOf(m), st = on + Math.round(0.08 * SR), W = Math.min(Math.round(0.4 * SR), m.length - st), spec = [];
    for (let f = +lo; f <= +hi; f += f < 200 ? 0.25 : 1) {
      let re = 0, im = 0; const w = (2 * Math.PI * f) / SR;
      for (let i = 0; i < W; i++) { const v = m[st + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / W)); re += v * Math.cos(w * i); im += v * Math.sin(w * i); }
      spec.push([f, Math.hypot(re, im)]);
    }
    const pk = spec.filter((s, i) => i > 0 && i < spec.length - 1 && s[1] > spec[i - 1][1] && s[1] >= spec[i + 1][1]).sort((a, b) => b[1] - a[1]).slice(0, 4);
    console.log(label(file), pk.map(([f, a]) => `${fmt(f)} ${(20 * Math.log10(a / pk[0][1])).toFixed(0)}dB`).join(" | "));
  }
} else if (mode === "env") {
  for (const file of expand(rest)) {
    const x = decode(file), n = x.length / 2, W = Math.round(0.05 * SR), rms = [];
    for (let s = 0; s + W < n; s += W) { let e = 0; for (let i = s; i < s + W; i++) e += x[2 * i] ** 2 + x[2 * i + 1] ** 2; rms.push(Math.sqrt(e / W / 2)); }
    const pk = Math.max(...rms), on = rms.findIndex((v) => v > pk * 0.1);
    console.log(label(file), `len ${(n / SR).toFixed(2)}s  onset@${(on * 0.05).toFixed(2)}s  peak@${(rms.indexOf(pk) * 0.05).toFixed(2)}s  dB/50ms: ${rms.slice(0, 40).map((v) => Math.round(20 * Math.log10(v / pk + 1e-9))).join(",")}`);
  }
} else {
  console.error("usage: node analyze.mjs pitch|peaks <lo> <hi>|env <wav|dir>...");
  process.exit(1);
}
