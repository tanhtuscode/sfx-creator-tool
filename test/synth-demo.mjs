// Engine v2 check: 2 bars of the UKG pattern from the Music Workflow Academy short, all synthesized voices + FX,
// rendered straight through the engine (no project file). Prints metrics and writes test/tmp/synth-demo.wav + png.
import { mkdirSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createMix, mixdown, writeWav, master, preview } from "../engine/engine.mjs";
import { analyzeAudio, describe } from "../engine/analyze.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), ".."), out = join(ROOT, "test", "tmp");
mkdirSync(out, { recursive: true });
const BPM = 132, STEP = 60 / BPM / 4, BAR = STEP * 16, SW = 0.58;
const at = (bar, s, ms = 0) => (bar - 1) * BAR + s * STEP + (s % 2 ? (SW - 0.5) * 2 * STEP : 0) + ms / 1000;
const mix = createMix({ seconds: 2 * BAR + 3, bpm: BPM });
mix.bus("drums", { drive: 1.4, gain: 0 });
mix.bus("bass", { lp: 900, duck: { source: "kick", db: 7, attack: 0.004, hold: 0.03, release: 0.16 } });
mix.bus("organ", { hp: 180, duck: { source: "kick", db: 3, release: 0.12 }, haas: 9, delay: 0.35 });
mix.bus("vox", { hp: 250, delay: 0.5, width: 1.3 });
for (const bar of [1, 2]) {
  for (const s of [0, 10]) { mix.drum({ t: at(bar, s), kind: "kick", db: s ? -1.5 : 0, bus: "kick" }); mix.trigger("kick", at(bar, s)); }
  for (const s of [4, 12]) mix.drum({ t: at(bar, s, 3), kind: "clap", db: -6, send: 0.35, bus: "drums" });
  for (const s of [3, 7, 9, 13]) mix.drum({ t: at(bar, s, 2), kind: "rim", db: -14, pan: -0.2, send: 0.25, bus: "drums" });
  for (const s of [2, 6, 10, 14]) mix.drum({ t: at(bar, s, 6), kind: "hatO", db: -15, pan: 0.25, send: 0.1, decay: 0.22, bus: "drums" });
  for (let s = 0; s < 16; s++) mix.drum({ t: at(bar, s, 4), kind: "maracas", db: -22 + (s % 4 === 3 ? 3 : 0), pan: -0.35, bus: "drums" });
  // reese: A1 long, A1 short, then C2 / A1 skips
  mix.reese({ t: at(bar, 0), note: "F1", len: 3 * STEP, db: -8, bus: "bass" }); mix.reese({ t: at(bar, 3), note: "F1", len: STEP, db: -11, bus: "bass" });
  mix.reese({ t: at(bar, 10), note: "F1", len: 2 * STEP, db: -9, bus: "bass" }); mix.reese({ t: at(bar, 13), note: "G#1", len: 3 * STEP, db: -10, bus: "bass" });
  // Fm9 organ stabs on 2, 5, 10, 13
  for (const s of [2, 5, 10, 13]) for (const [i, n] of ["G#3", "C4", "D#4", "G4"].entries()) mix.organ({ t: at(bar, s, 8 + i * 4), note: n, len: 0.16, db: -14 - (i ? 1 : 0), pan: -0.2 + i * 0.13, send: 0.3, bus: "organ" });
  // vowel stabs 1, 4, 11, 14
  for (const [s, n, v] of [[1, "F4", "ah"], [4, "C4", "oo"], [11, "G#4", "eh"], [14, "F4", "oh"]]) mix.vowel({ t: at(bar, s, 10), note: n, len: 0.14, db: -13, vowel: v, pan: s > 8 ? 0.3 : -0.3, send: 0.4, bus: "vox" });
}
const [L, R, report] = mixdown(mix, { reverb: { rt60: 0.9, wet: 0.25, bright: 6500, dark: 1800 }, delay: { steps: 3, feedback: 0.42, db: -14, pingpong: true, send: 0.3 }, glue: { threshold: -16, ratio: 3, attack: 0.01, release: 0.14 }, length: 2 * BAR, loop: true });
const raw = join(out, "synth-demo.raw.wav"), wav = join(out, "synth-demo.wav"), png = join(out, "synth-demo.png");
writeWav(raw, L, R); master(raw, wav, { lufs: -12.5, ceiling: -1, highpass: 28 }); preview(wav, png);
console.log(JSON.stringify(report));
console.log(describe(analyzeAudio(wav, { bpm: BPM, bars: 2, swing: SW })));
console.log(png);
