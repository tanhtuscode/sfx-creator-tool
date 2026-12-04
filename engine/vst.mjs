// Plugin and SFZ instruments: notes are rendered offline by an external host and the audio is placed on the track's bus.
//   { type: "vst", plugin: "<.vst3 or .dll>", host: "auto|pedalboard|dawdreamer", preset, params, lag, gain, pan, send }
//   { type: "sfz", sfz: "<path to .sfz>", lag, gain, pan, send }      (sfizz_render CLI; no host needed)
// Hosts: pedalboard (Python, VST3/AU), dawdreamer (Python, VST2 .dll and VST3), sfizz_render.exe (CLI).
import { spawnSync } from "node:child_process";
import { writeFileSync, existsSync, mkdirSync, rmSync, readdirSync, readFileSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { readWav, midi, SR } from "./engine.mjs";
import { writeMidi } from "./midi.mjs";

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(HERE, "..");
import { registry, expandHome } from "./library.mjs";
export { registry };

// set STC_PYTHON to a python with pedalboard / dawdreamer installed if it is not the one on PATH
const CANDIDATES = [process.env.STC_PYTHON, "python3", "python", "py"].filter(Boolean);
export function pythonExe(custom) { for (const c of [custom, ...CANDIDATES].filter(Boolean)) { if (c.includes("/") || c.includes("\\")) { if (existsSync(c)) return c; } else { const r = spawnSync(c, ["--version"], { encoding: "utf8" }); if (r.status === 0) return c; } } return null; }

// plugins found: the registry plus anything in the project plugins folder and the standard VST3 / VST2 folders
export function listPlugins() {
  const reg = registry(), out = reg.plugins.map((p) => ({ ...p, installed: existsSync(p.path) }));
  const scan = [join(ROOT, "plugins"), "C:/Program Files/Common Files/VST3", "C:/Program Files/VSTPlugins", "C:/Program Files/Steinberg/VstPlugins", "C:/Program Files/Common Files/VST2",
    join(process.env.LOCALAPPDATA ?? "", "Programs/Common/VST3"), "/Library/Audio/Plug-Ins/VST3", join(process.env.HOME ?? "", "Library/Audio/Plug-Ins/VST3")];
  const known = new Set(out.map((p) => resolve(p.path).toLowerCase()));
  for (const d of scan) {
    if (!existsSync(d)) continue;
    const walk = (dir, depth) => { for (const f of readdirSync(dir, { withFileTypes: true })) { const p = join(dir, f.name); if (/\.vst3$/i.test(f.name) || (/\.dll$/i.test(f.name) && !/vst3/i.test(dir))) { if (!known.has(resolve(p).toLowerCase())) { known.add(resolve(p).toLowerCase()); out.push({ id: f.name.replace(/\.(vst3|dll)$/i, ""), name: f.name, path: p, host: /\.vst3$/i.test(f.name) ? "pedalboard" : "dawdreamer", installed: true, discovered: true }); } } else if (f.isDirectory() && depth < 2 && !/\.vst3$/i.test(f.name)) walk(p, depth + 1); } };
    try { walk(d, 0); } catch {}
  }
  return out;
}

function runJob(py, job) {
  const work = join(tmpdir(), "stc-vst"); mkdirSync(work, { recursive: true });
  const jobFile = join(work, `job-${Date.now()}-${Math.random().toString(36).slice(2)}.json`);
  writeFileSync(jobFile, JSON.stringify(job));
  const r = spawnSync(py, ["-I", join(HERE, "vst-render.py"), jobFile], { encoding: "utf8", maxBuffer: 16 << 20, timeout: 900000 });
  rmSync(jobFile, { force: true });
  const line = (r.stdout ?? "").trim().split("\n").pop() ?? "";
  let res; try { res = JSON.parse(line); } catch { throw new Error(`plugin render failed: ${(r.stderr || r.stdout || "no output").slice(-800)}`); }
  if (!res.ok) throw new Error(`plugin render (${res.host}): ${res.error}`);
  return res;
}

// notes: [{ t (s), note ("C4"|midi), len (s), vel (0-127), ch }] -> { L, R, frames }
export function renderVstTrack(ins, notes, seconds) {
  const py = pythonExe(ins.python);
  if (!py) throw new Error("no python found for plugin rendering (install Python 3.10+ and: python -m pip install pedalboard mido numpy dawdreamer scipy)");
  const plugin = ins.plugin && !existsSync(ins.plugin) && registry().plugins.find((p) => p.id === ins.plugin)?.path || ins.plugin;
  if (!plugin || !existsSync(plugin)) throw new Error(`plugin not found: ${ins.plugin} (see plugins_list)`);
  const work = join(tmpdir(), "stc-vst"); mkdirSync(work, { recursive: true });
  const out = join(work, `out-${Date.now()}-${Math.random().toString(36).slice(2)}.wav`);
  const res = runJob(py, { plugin, host: ins.host ?? "auto", preset: ins.preset ?? null, params: ins.params ?? {}, sampleRate: SR, seconds, out,
    notes: notes.map((n) => ({ midi: midi(n.note), t: n.t, len: n.len, vel: n.vel ?? 100, ch: n.ch ?? 0 })) });
  const w = readWav(out); rmSync(out, { force: true });
  return { L: w.L, R: w.R, frames: w.frames, params: res.params, host: res.host };
}

// SFZ instruments through sfizz_render: sfz + midi -> wav
export function sfizzExe(custom) { for (const c of [custom, process.env.STC_SFIZZ, join(ROOT, "plugins", "sfizz", "sfizz_render.exe"), "sfizz_render"].filter(Boolean)) { if (c.includes("/") || c.includes("\\")) { if (existsSync(c)) return c; } else { const r = spawnSync(c, ["--help"], { encoding: "utf8" }); if (r.status === 0) return c; } } return null; }
export function renderSfzTrack(ins, notes, seconds) {
  const exe = sfizzExe(ins.sfizz);
  if (!exe) throw new Error("sfizz_render not found (expected plugins/sfizz/sfizz_render.exe)");
  const sfz = expandHome(ins.sfz);
  if (!sfz || !existsSync(sfz)) throw new Error(`sfz file not found: ${ins.sfz}`);
  const work = join(tmpdir(), "stc-vst"); mkdirSync(work, { recursive: true });
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2)}`, mid = join(work, `in-${stamp}.mid`), out = join(work, `out-${stamp}.wav`);
  // a final silent note keeps the render running until `seconds` so tails are not cut
  writeMidi(mid, [...notes, { t: Math.max(0, seconds - 0.05), note: 0, len: 0.01, vel: 1, ch: 15 }]);
  const r = spawnSync(exe, ["--sfz", sfz, "--midi", mid, "--wav", out, "--samplerate", String(SR), "--quality", String(ins.quality ?? 2), ...(ins.oversampling ? ["--oversampling", String(ins.oversampling)] : [])], { encoding: "utf8", timeout: 900000 });
  rmSync(mid, { force: true });
  if (r.status !== 0 || !existsSync(out)) throw new Error(`sfizz_render failed: ${(r.stderr || r.stdout || "").slice(-600)}`);
  const w = readWav(out); rmSync(out, { force: true });
  return { L: w.L, R: w.R, frames: w.frames, host: "sfizz" };
}
