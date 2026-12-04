#!/usr/bin/env node
// Render a project (.json, this tool's format) or a sound-maker score (.mjs) to WAV + OGG + preview PNG, with metrics.
//   node engine/render.mjs <project.json | score.mjs> [outDir] [--variant name] [--no-preview]
// As a module: renderProject(project, outDir, opts) -> { name, wav, ogg, png, seconds, metrics, warnings, events }
import { mkdirSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { resolve, join, basename, extname } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { createMix, mixdown, writeWav, master, toOgg, preview, LIBS, db } from "./engine.mjs";
import { renderVstTrack, renderSfzTrack, registry } from "./vst.mjs";
import { compile, sampleMap, timing, DEFAULTS } from "./score.mjs";
import { analyzeAudio } from "./analyze.mjs";

const safe = (s) => String(s).replace(/[^\w.-]+/g, "_");
// text table of the mix report: one line per track, then band owners and flags
export function mixTable(m) {
  const rv = (d) => (d == null || d < -60 ? "   dry" : `${String(d).padStart(6)} dB`);
  const lines = m.tracks.map((t) => `  ${String(t.id).padEnd(10)} ${String(t.role ?? "-").padEnd(8)} ${String(t.relDb ?? "-").padStart(6)} dB  depth ${t.depth.toFixed(2)}  reverb ${rv(t.reverbDb)}  ${String(t.mainBand).padEnd(6)}${t.autoGainDb != null ? `  auto ${t.autoGainDb >= 0 ? "+" : ""}${t.autoGainDb} dB` : ""}${t.comp ? `  comp GR ${t.comp.avgGrDb}/${t.comp.maxGrDb} dB` : ""}`);
  lines.push("  band owners: " + Object.entries(m.bands).map(([b, o]) => `${b}=${o.slice(0, 2).map((x) => `${x.id}(${x.shareDb})`).join("+")}`).join("  "));
  if (m.glue) lines.push(`  glue: avg ${m.glue.avgGrDb} dB, max ${m.glue.maxGrDb} dB`);
  for (const f of m.flags) lines.push(`  FLAG ${f}`);
  return lines.join("\n");
}
export function normGain(a, { rmsDb = -16, peakDb = -1 } = {}) {
  let pk = 1e-9, e = 0, n = 0;
  for (let i = 0; i < a.frames; i++) { const l = a.L[i], r = a.R[i]; pk = Math.max(pk, Math.abs(l), Math.abs(r)); const m = (l + r) / 2; if (Math.abs(m) > 1e-4) { e += m * m; n++; } }
  const rms = Math.sqrt(e / Math.max(1, n)) || 1e-9;
  return Math.min(db(rmsDb) / rms, db(peakDb) / pk);
}

// sample search path: the CC0 caches plus the user's local libraries (engine/libraries.json); instrument `file` values may
// be base names (CC0 cache), paths relative to a local root ("guns/ak47/ak47_shoot.ogg"), or absolute paths
export const sampleDirs = () => [...Object.values(LIBS), ...registry().local.map((l) => l.root)];
export function renderProject(p, outDir, { name = null, noPreview = false, dirs = sampleDirs() } = {}) {
  const T = timing(p), tail = p.loop !== false ? (p.loopTail ?? DEFAULTS.loopTail) : 0.5;
  const mix = createMix({ seconds: T.length + tail, dirs, samples: sampleMap(p), bpm: T.bpm });
  const { count, warnings } = compile(p, mix);
  // plugin instruments: render each track's notes through its VST3 and place the audio on the track's bus
  for (const [id, job] of Object.entries(mix.vstNotes ?? {})) {
    try {
      const a = (job.ins.type === "sfz" ? renderSfzTrack : renderVstTrack)(job.ins, job.notes, T.length + tail), b = mix.bus(id);
      // plugin / sfz output levels are arbitrary (sfizz sits 25-40 dB under the synth voices): normalise the rendered track
      // so its RMS while sounding is -16 dBFS (peak capped at -1 dBFS), which is where a sample-based track of hits lands;
      // then `gain` means the same thing for every instrument type. normalize:false keeps the raw level.
      const gl = db((job.ins.gain ?? 0) + (job.track.gain ?? 0)) * (job.ins.normalize === false ? 1 : normGain(a));
      const n = Math.min(a.frames, mix.LEN), send = job.track.send ?? job.ins.send ?? 0.2;
      for (let i = 0; i < n; i++) { b.L[i] += a.L[i] * gl; b.R[i] += a.R[i] * gl; }
      if (send) { b.wetL ??= new Float32Array(mix.LEN); b.wetR ??= new Float32Array(mix.LEN); for (let i = 0; i < n; i++) { b.wetL[i] += a.L[i] * gl * send; b.wetR[i] += a.R[i] * gl * send; } }
    } catch (e) { warnings.push(`track "${id}" (vst): ${e.message}`); }
  }
  const [L, R, report] = mixdown(mix, { reverb: { ...DEFAULTS.reverb, ...p.reverb }, hall: p.hall ?? null, delay: p.delay ?? null, glue: p.glue ?? null, mixer: p.mix ?? {}, length: T.length, fade: p.fade ?? DEFAULTS.fade, loop: p.loop !== false, stepsPerBar: T.spb, normalize: p.normalize !== false });
  mkdirSync(join(outDir, "preview"), { recursive: true });
  const base = safe(name ?? p.name ?? "render"), raw = join(outDir, `${base}.raw.wav`), wav = join(outDir, `${base}.wav`), ogg = join(outDir, `${base}.ogg`), png = join(outDir, "preview", `${base}.png`);
  writeWav(raw, L, R);
  const m = { ...DEFAULTS.master, ...p.master };
  const { gainDb: masterGainDb } = master(raw, wav, m);
  toOgg(wav, ogg, m.ogg ?? 7);
  rmSync(raw);
  if (!noPreview) preview(wav, png);
  const metrics = analyzeAudio(wav, { bpm: T.bpm, bars: p.bars, stepsPerBar: T.spb });
  writeFileSync(join(outDir, `${base}.report.json`), JSON.stringify({ metrics, mix: report, warnings }, null, 1)); // the editor shows it on open
  return { name: base, wav: resolve(wav), ogg: resolve(ogg), png: noPreview ? null : resolve(png), seconds: +T.length.toFixed(3), eventCount: count, masterGainDb, metrics, mix: report, warnings, events: mix.events };
}

// a sound-maker style score module ({ samples, variants, length, loop, reverb, master, prefix }) rendered with this engine
export async function renderScore(scorePath, outDir, { only = null, noPreview = false } = {}) {
  const score = (await import(pathToFileURL(resolve(scorePath)).href)).default, dirs = score.dirs ?? Object.values(LIBS), out = [];
  for (const [vname, fn] of Object.entries(score.variants)) {
    if (only && only !== vname) continue;
    const length = typeof score.length === "object" ? score.length[vname] : score.length, tail = score.loop ? (score.loopTail ?? 4) : 0.5;
    const mix = createMix({ seconds: Math.max(score.seconds ?? 0, length + tail), dirs, samples: score.samples });
    fn(mix);
    const [L, R] = mixdown(mix, { reverb: score.reverb, length, fade: score.fade ?? 0.5, loop: !!score.loop });
    mkdirSync(join(outDir, "preview"), { recursive: true });
    const base = `${score.prefix ?? ""}${vname}`, raw = join(outDir, `${base}.raw.wav`), wav = join(outDir, `${base}.wav`), ogg = join(outDir, `${base}.ogg`), png = join(outDir, "preview", `${vname}.png`);
    writeWav(raw, L, R);
    const m = { ...DEFAULTS.master, ...score.master };
    master(raw, wav, m); toOgg(wav, ogg, m.ogg ?? 7); rmSync(raw);
    if (!noPreview) preview(wav, png);
    out.push({ name: base, wav: resolve(wav), ogg: resolve(ogg), png: noPreview ? null : resolve(png), seconds: length, metrics: analyzeAudio(wav, { bpm: score.bpm ?? null }), warnings: [] });
  }
  return out;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), flag = (k) => { const i = args.indexOf(k); return i < 0 ? null : args.splice(i, 2)[1]; };
  const variant = flag("--variant"), noPreview = args.includes("--no-preview"), [src, outArg] = args.filter((a) => !a.startsWith("--"));
  if (!src) { console.error("usage: node engine/render.mjs <project.json | score.mjs> [outDir] [--variant name] [--no-preview]"); process.exit(1); }
  const outDir = outArg ?? join(resolve(src), "..", "out");
  const results = extname(src) === ".json" ? [renderProject(JSON.parse(readFileSync(src, "utf8")), outDir, { noPreview })] : await renderScore(src, outDir, { only: variant, noPreview });
  for (const r of results) {
    console.table([{ name: r.name, seconds: r.seconds, LUFS: r.metrics.lufs, truePeak: r.metrics.truePeakDbfs, PLR: r.metrics.plr, LRA: r.metrics.loudnessRange, seamOk: r.metrics.seam.ok, warnings: r.warnings.length }]);
    if (r.mix?.tracks?.length) { console.log("mix map (loudness vs the loudest track, front-to-back depth, reverb vs dry, main band):"); console.log(mixTable(r.mix)); }
    console.log(`wav: ${r.wav}\nogg: ${r.ogg}${r.png ? `\npreview: ${r.png}` : ""}`);
    if (r.warnings.length) console.log("warnings:\n  " + r.warnings.join("\n  "));
  }
  void basename;
}
