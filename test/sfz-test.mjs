// For the user to run (the agent's sandbox cannot execute downloaded binaries):
//   node test/sfz-test.mjs
// Renders a 2-bar phrase with the built SFZ instruments (VCSL vibraphone, VSCO trumpet staccato) through sfizz_render,
// then a Dexed line through pedalboard if the plugin loads. Writes test/tmp/sfz-test.wav (+ dexed-test.wav) and prints metrics.
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";
import { existsSync } from "node:fs";
import { newProject } from "../engine/score.mjs";
import { renderProject } from "../engine/render.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), ".."), out = join(ROOT, "test", "tmp"), sfzRoot = join(homedir(), ".cache", "sound-maker", "sfz");
const p = newProject({ name: "sfz test", bpm: 100, bars: 2, swing: 0.5, key: "C" });
p.instruments = {
  vibes: { type: "sfz", sfz: join(sfzRoot, "vcsl", "VCSL_Vibraphone_Soft.sfz"), gain: -6, send: 0.35 },
  trumpet: { type: "sfz", sfz: join(sfzRoot, "vsco", "VSCO_Trumpet_Stac.sfz"), gain: -8, send: 0.3, lag: 10 },
};
p.tracks = [
  { id: "vibes", instrument: "vibes", notes: [[1, 0, "C4", 4, 70], [1, 4, "E4", 4, 80], [1, 8, "G4", 4, 95], [1, 12, "B4", 4, 110], [2, 0, "C5", 8, 120], [2, 8, "G4", 8, 60]].map(([bar, step, note, len, vel]) => ({ bar, step, note, len, vel })) },
  { id: "trumpet", instrument: "trumpet", notes: [[2, 0, "C5", 1, 90], [2, 2, "C5", 1, 100], [2, 4, "G5", 2, 115], [2, 12, "E5", 1, 80], [2, 14, "C5", 2, 105]].map(([bar, step, note, len, vel]) => ({ bar, step, note, len, vel })) },
];
const r = renderProject(p, out, { name: "sfz-test" });
console.log("sfz render:", r.warnings.length ? r.warnings : "OK", `${r.metrics.lufs} LUFS, peak ${r.metrics.truePeakDbfs}, onsets ${r.metrics.onsetCount}`, "\n ", r.wav);

const dexed = join(ROOT, "plugins", "Dexed.vst3", "Contents", "x86_64-win", "Dexed.vst3");
if (existsSync(dexed)) {
  const q = newProject({ name: "dexed test", bpm: 100, bars: 1 });
  q.instruments = { keys: { type: "vst", plugin: dexed, host: "pedalboard", gain: -6 } };
  q.tracks = [{ id: "keys", instrument: "keys", notes: [{ bar: 1, step: 0, note: "C4", len: 4 }, { bar: 1, step: 4, note: "E4", len: 4 }, { bar: 1, step: 8, note: "G4", len: 8 }] }];
  const d = renderProject(q, out, { name: "dexed-test" });
  console.log("dexed render:", d.warnings.length ? d.warnings : "OK", `${d.metrics.lufs} LUFS`, "\n ", d.wav);
  if (d.warnings.length) { q.instruments.keys = { type: "vst", plugin: join(ROOT, "plugins", "Dexed.vst3"), host: "dawdreamer", gain: -6 }; const e = renderProject(q, out, { name: "dexed-test-dd" }); console.log("dexed via dawdreamer:", e.warnings.length ? e.warnings : "OK"); }
}
