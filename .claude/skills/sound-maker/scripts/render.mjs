#!/usr/bin/env node
// Render every variant of a score, master it, and draw a preview image to check by eye (Claude cannot listen).
// Usage: node render.mjs <score.mjs> <outDir> [--only <variant>] [--samples <dir>[,<dir>...]] [--no-preview]
// Needs node 18+ and ffmpeg on PATH.
import { mkdirSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";
import { createMix, mixdown, writeWav, LIBS } from "./engine.mjs";

const args = process.argv.slice(2);
const flag = (k) => { const i = args.indexOf(k); return i < 0 ? null : args.splice(i, 2)[1]; };
const only = flag("--only"), samplesFlag = flag("--samples"), noPreview = args.includes("--no-preview");
const [scorePath, outDir] = args.filter((a) => !a.startsWith("--"));
if (!scorePath || !outDir) { console.error("usage: node render.mjs <score.mjs> <outDir> [--only <variant>] [--samples dir,dir] [--no-preview]"); process.exit(1); }

const score = (await import(pathToFileURL(resolve(scorePath)).href)).default;
const dirs = samplesFlag ? samplesFlag.split(",") : score.dirs ?? Object.values(LIBS);
const master = { lufs: -15, ceiling: -1, treble: 0, trebleHz: 6000, highpass: 30, ogg: 7, ...score.master };
const prefix = score.prefix ?? "";
mkdirSync(join(outDir, "preview"), { recursive: true });

const ff = (a) => spawnSync("ffmpeg", ["-hide_banner", "-nostats", ...a], { encoding: "utf8", maxBuffer: 64 << 20 });
function loudness(file) {
  const r = ff(["-i", file, "-af", "ebur128=peak=true", "-f", "null", "-"]);
  const sum = r.stderr.slice(r.stderr.lastIndexOf("Summary:"));
  return { lufs: Number(/I:\s+(-?[\d.]+) LUFS/.exec(sum)?.[1]), peak: Number(/Peak:\s+(-?[\d.]+) dBFS/.exec(sum)?.[1]) };
}

const rows = [];
for (const [name, fn] of Object.entries(score.variants)) {
  if (only && only !== name) continue;
  const length = typeof score.length === "object" ? score.length[name] : score.length;
  const tail = score.loop ? (score.loopTail ?? 4) : 0.5;
  const mix = createMix({ seconds: Math.max(score.seconds ?? 0, length + tail), dirs, samples: score.samples });
  fn(mix);
  const [L, R] = mixdown(mix, { reverb: score.reverb, length, fade: score.fade ?? 0.5, loop: !!score.loop });
  const raw = join(outDir, `${name}.raw.wav`), wav = join(outDir, `${prefix}${name}.wav`), ogg = join(outDir, `${prefix}${name}.ogg`);
  writeWav(raw, L, R);

  // master: loudness-match to the target, gentle high-pass and tone, then a soft limiter for the peak ceiling
  const gain = master.lufs - loudness(raw).lufs;
  const chain = [master.highpass && `highpass=f=${master.highpass}`, master.lowpass && `lowpass=f=${master.lowpass}`, master.treble && `treble=g=${master.treble}:f=${master.trebleHz}:t=s:w=0.6`,
    `volume=${gain.toFixed(2)}dB`, `alimiter=limit=${(10 ** (master.ceiling / 20)).toFixed(3)}:attack=2:release=80:level=false`].filter(Boolean).join(",");
  let r = ff(["-v", "error", "-y", "-i", raw, "-af", chain, "-ar", "48000", "-c:a", "pcm_s16le", wav]);
  if (r.status !== 0) throw new Error(r.stderr);
  r = ff(["-v", "error", "-y", "-i", wav, "-c:a", "libvorbis", "-q:a", String(master.ogg), ogg]);
  if (r.status !== 0) throw new Error(r.stderr);
  rmSync(raw);

  let png = "";
  if (!noPreview) {
    png = join(outDir, "preview", `${name}.png`);
    ff(["-v", "error", "-y", "-i", wav, "-filter_complex",
      "[0]showwavespic=s=1400x220:filter=peak:colors=0x5b8c2a[w];[0]showspectrumpic=s=1400x300:legend=0:scale=log:fscale=log:color=intensity[s];[w][s]vstack",
      "-frames:v", "1", png]);
  }
  const m = loudness(wav);
  rows.push({ variant: name, seconds: length.toFixed(2), LUFS: m.lufs, peak_dBFS: m.peak, wav, png });
}
console.table(rows.map(({ variant, seconds, LUFS, peak_dBFS }) => ({ variant, seconds, LUFS, peak_dBFS })));
for (const r of rows) console.log(`${r.variant}\n  wav: ${resolve(r.wav)}${r.png ? `\n  preview: ${resolve(r.png)}` : ""}`);
