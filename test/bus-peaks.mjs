// Render a project and print each track's peak and RMS before the sum (so plugin/sfz tracks can be balanced against
// synthesized ones). Usage: node test/bus-peaks.mjs projects/night-bus-v3.json
import { readFileSync } from "node:fs";
import { createMix, mixdown, LIBS } from "../engine/engine.mjs";
import { compile, sampleMap, timing, DEFAULTS } from "../engine/score.mjs";
import { renderVstTrack, renderSfzTrack, registry } from "../engine/vst.mjs";
import { normGain } from "../engine/render.mjs";

const p = JSON.parse(readFileSync(process.argv[2], "utf8")), T = timing(p), tail = p.loop !== false ? (p.loopTail ?? 4) : 0.5;
const mix = createMix({ seconds: T.length + tail, dirs: [...Object.values(LIBS), ...registry().local.map((l) => l.root)], samples: sampleMap(p), bpm: T.bpm });
const { warnings } = compile(p, mix);
for (const [id, job] of Object.entries(mix.vstNotes ?? {})) {
  try { const a = (job.ins.type === "sfz" ? renderSfzTrack : renderVstTrack)(job.ins, job.notes, T.length + tail), b = mix.bus(id); const g = 10 ** (((job.ins.gain ?? 0) + (job.track.gain ?? 0)) / 20) * normGain(a); for (let i = 0; i < Math.min(a.frames, mix.LEN); i++) { b.L[i] += a.L[i] * g; b.R[i] += a.R[i] * g; } } catch (e) { warnings.push(`${id}: ${e.message}`); }
}
const rows = [];
for (const b of mix.buses.values()) { let pk = 0, e = 0, n = 0; for (let i = 0; i < Math.round(T.length * 48000); i++) { const v = (b.L[i] + b.R[i]) / 2; pk = Math.max(pk, Math.abs(b.L[i]), Math.abs(b.R[i])); if (Math.abs(v) > 1e-4) { e += v * v; n++; } } rows.push({ track: b.id, peakDb: +(20 * Math.log10(pk + 1e-9)).toFixed(1), rmsDbWhenPlaying: +(10 * Math.log10(e / Math.max(1, n) + 1e-12)).toFixed(1), activePct: +((100 * n) / (T.length * 48000)).toFixed(0) }); }
console.table(rows.sort((a, b) => b.rmsDbWhenPlaying - a.rmsDbWhenPlaying));
if (warnings.length) console.log("warnings:", warnings);
void mixdown; void DEFAULTS;
