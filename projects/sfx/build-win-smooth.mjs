#!/usr/bin/env node
// Smooth version of the win animation score (user: "sounds good, but needs a smooth curve-up feel, not staging").
// Same moments as build-win-anim.mjs, but connected into one continuous rise:
//   - a sustained string bed (violins, violas, cellos) enters on the blob and crescendos without a break into WELL DONE,
//     harmony G -> C/G -> D7 -> G, top voice climbing D-E-F#-G
//   - an unbroken harp glissando sweeps across the letters instead of one pluck per letter
//   - real swells that peak exactly on the hit: suspended-cymbal soft-mallet roll (entered mid-rise), ascending wind chimes,
//     timpani roll on D (dominant) with a volume crescendo, soft bass-drum crescendo roll
//   - the W2 motif D-E-F# -> G played legato on sustained flutes, and a fast harp sweep thrown into the hit
//   - after the hit everything decays smoothly; the coin count rides a second small string swell into the +40 ding
// Recorded instruments only. node projects/sfx/build-win-smooth.mjs <video.mp4> [outDir]
import { mkdirSync, rmSync, readdirSync, existsSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";
import { spawnSync } from "node:child_process";
import { renderProject } from "../../engine/render.mjs";
import { sting, INS } from "./woodwind-palette.mjs";

const ARGS = process.argv.slice(2).filter((a) => !a.startsWith("--")), CONTRIB = process.argv.includes("--contrib");
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", ".."), VIDEO = ARGS[0], OUT = resolve(ARGS[1] ?? join(ROOT, "deliverables", "sfx", "win_animation_smooth"));
mkdirSync(OUT, { recursive: true });
const S = (file, root, cents = 0) => ({ file, root, cents });
const VLN = join(homedir(), ".cache", "sound-maker", "sfz", "vsco", "Strings", "Violin Section", "susVib");

// sustained strings (all names one octave below the sounding pitch; roots measured), harp, sustained flute, swells
Object.assign(INS, {
  violins: { type: "sampler", lag: -60, send: 0.35, att: 0.18, rel: 0.45, samples: { "F#4": S(join(VLN, "VlnEns_susVib_F#3_v2.wav"), "F#4", -4), A4: S(join(VLN, "VlnEns_susVib_A3_v2.wav"), "A4", -14), C5: S(join(VLN, "VlnEns_susVib_C4_v2.wav"), "C5", -5),
    E5: S(join(VLN, "VlnEns_susVib_E4_v2.wav"), "E5", -5), G5: S(join(VLN, "VlnEns_susVib_G4_v2.wav"), "G5", 6), B5: S(join(VLN, "VlnEns_susVib_B4_v2.wav"), "B5", -14), D6: S(join(VLN, "VlnEns_susVib_D5_v2.wav"), "D6", -6) } },
  violas: { type: "sampler", lag: -30, send: 0.35, att: 0.15, rel: 0.45, samples: { G3: S("ViolaEns_susvib_G2_v2_1", "G3", -15), B3: S("ViolaEns_susvib_B2_v2_1", "B3", -6), D4: S("ViolaEns_susvib_D3_v2_1", "D4", 5), C5: S("ViolaEns_susvib_C4_v2_1", "C5", -5), E5: S("ViolaEns_susvib_E4_v2_1", "E5", -28) } },
  cellos: { type: "sampler", lag: -15, send: 0.3, att: 0.12, rel: 0.5, samples: { G2: S("susvib_G1_v3_1", "G2", -11), B2: S("susvib_B1_v3_1", "B2", -19), D3: S("susvib_D2_v3_1", "D3", -1), A3: S("susvib_A2_v3_1", "A3", -6), C4: S("susvib_C3_v3_1", "C4", -5), G4: S("susvib_G3_v3_1", "G4", -22) } },
  harp: { type: "sampler", lag: -5, send: 0.35, rel: 0.7, samples: { G3: S("KSHarp_G3_mf", "G3", -1), B3: S("KSHarp_B3_mf", "B3", -6), D4: S("KSHarp_D4_mf", "D4", -16), F4: S("KSHarp_F4_mf", "F4", -7), A4: S("KSHarp_A4_mf", "A4", -14), C5: S("KSHarp_C5_mf", "C5", -5), E5: S("KSHarp_E5_mf", "E5", -5), G5: S("KSHarp_G5_mf", "G5", 6), B5: S("KSHarp_B5_mf", "B5", -14), D6: S("KSHarp_D6_mf", "D6", -6) } },
  fluteSus: { type: "sampler", lag: -60, send: 0.4, att: 0.06, rel: 0.25, samples: { C5: S("LDFlute_susNV_C4_v1_1", "C5", -5), E5: S("LDFlute_susNV_E4_v1_1", "E5", -5), A5: S("LDFlute_susNV_A4_v1_1", "A5", -14) } },
  timpani: { type: "sampler", send: 0.3, rel: 0.15, samples: { D3: S("Timpani3_Roll_v3_rr1_Sum", "D3", -34) } },
  swells: { type: "kit", send: 0.35, sounds: { cymbal: { file: "susp_hit_softmall_roll2_cresc", trim: false }, chimesUp: { file: "windchimes_asc1" }, drumRoll: { file: "bassdrum_cresc_short", trim: false } } },
});

const LAYERS = [];
const L = (g, ins, notes, o = {}) => LAYERS.push({ g, ins, notes: notes.map(([t, note, db = 0, extra = {}]) => ({ t, note, db, ...extra })), ...o });
const BLOB = 1.033, HIT = 3.167;

// ================= build: blob -> WELL DONE, one continuous rise =================
// string bed, legato chords overlapping by ~0.15 s; one volume curve rising from the blob to the hit
// the bed carries the curve: it has to sit above the decaying harp and keep rising (levels set from contribution curves)
const BED_VOL = [[BLOB, -19], [1.5, -16], [1.9, -12], [2.3, -9.5], [2.7, -7.5], [3.05, -5], [HIT - 0.02, -3], [HIT + 0.08, -40]];
L("build", "cellos", [[BLOB, "G2", 0, { dur: 1.95 }], [2.40, "D3", 0, { dur: HIT - 2.40 + 0.5 }]], { fx: { vol: BED_VOL, hp: 50 } });
L("build", "violas", [[BLOB + 0.01, "B3", -2, { dur: 1.35 }], [1.75, "C4", -3, { dur: HIT - 1.75 + 0.5 }]], { fx: { vol: BED_VOL, hp: 120 }, pan: -0.2, depth: 0.2 });
L("build", "violins", [[BLOB + 0.02, "D5", -1, { dur: 1.35 }], [1.75, "E5", 0, { dur: 1.2 }], [2.38, "F#5", 1, { dur: HIT - 2.38 + 0.5 }]], { fx: { vol: BED_VOL, hp: 200 }, pan: 0.2, depth: 0.15 });
L("build", "violins", [[1.75, "C5", -4, { dur: HIT - 1.75 + 0.5 }]], { fx: { vol: BED_VOL, hp: 200 }, pan: -0.25, depth: 0.25 });
// blob: soft low bloom inside the bed
L("build", "harp", [[BLOB, "G3", -17], [BLOB + 0.02, "D4", -19]], { pan: -0.2 });
// letters: one unbroken glissando G4 -> D6 across 1.10-1.70, swelling and sweeping left to right
const GLISS = ["G4", "A4", "B4", "C5", "D5", "E5", "F#5", "G5", "A5", "B5", "C6", "D6"];
L("build", "harp", GLISS.map((n, i) => [1.10 + i * 0.05, n, -24 + i * 0.6, { pan: -0.5 + i * 0.09 }]));
// icons land: three soft glock twinkles ringing over the bed
L("build", "glock", [[1.633, "B6", -20, { pan: -0.2 }], [1.70, "D7", -19, { pan: 0.1 }], [1.767, "G7", -18, { pan: 0.3 }]], { depth: 0.3 });
// swells that peak exactly on the hit
L("build", "swells", [[1.10, "cymbal", -9, { offset: 1.233, dur: HIT - 1.10 + 0.03, rel: 0.12 }]], { depth: 0.2 }); // file peak at 3.30 s -> lands on HIT
L("build", "swells", [[HIT - 0.85, "chimesUp", -15, { dur: 0.93, rel: 0.3, pan: 0.35 }]], { depth: 0.35 });
L("build", "swells", [[1.85, "drumRoll", -13, { offset: 6.0 - (HIT - 1.85), dur: HIT - 1.85 + 0.02, rel: 0.06 }]]); // file peak at 6.0 s -> HIT
L("build", "timpani", [[2.40, "D3", 0, { dur: HIT - 2.40 + 0.02, rel: 0.06 }]], { fx: { vol: [[2.40, -34], [2.8, -24], [HIT - 0.03, -12]] } });
// the W2 motif, legato: D5 -> E5 -> F#5 on sustained flutes, overlapping, then G5 on the hit
L("build", "fluteSus", [[2.62, "D5", -11, { dur: 0.2 }], [2.78, "E5", -9, { dur: 0.2 }], [2.94, "F#5", -7, { dur: 0.24 }]], { pan: 0.1, depth: 0.1 });
// a fast harp sweep thrown into the hit
const SWEEP = ["D5", "E5", "F#5", "G5", "A5", "B5", "C6", "D6"];
L("build", "harp", SWEEP.map((n, i) => [HIT - 0.2 + i * 0.025, n, -15 + i * 0.8, { pan: -0.3 + i * 0.08 }]));

// ================= hit: WELL DONE (W2's chord), strings arrive full and then decay smoothly =================
const HIT_VOL = [[HIT, -6], [3.5, -11], [4.1, -18], [5.4, -32]];
L("hit", "flute", [[HIT, "G5", -2], [HIT + 0.004, "D6", -6]], { pan: 0.15 });
L("hit", "oboe", [[HIT + 0.004, "B5", -7]], { pan: 0.25 });
L("hit", "clarinet", [[HIT + 0.006, "D5", -5], [HIT + 0.009, "G4", -8]], { pan: -0.15 });
L("hit", "bassoon", [[HIT + 0.008, "G3", -3], [HIT + 0.012, "B3", -8]]);
L("hit", "pizz", [[HIT + 0.005, "G5", -7], [HIT + 0.009, "D6", -9]], { pan: -0.25 });
L("hit", "cello", [[HIT + 0.01, "G2", -4]]);
L("hit", "piano", [[HIT + 0.008, "G2", -10, { dur: 1.4, rel: 0.6 }]], { depth: 0.2 });
L("hit", "glock", [[HIT + 0.004, "G6", -7, { pan: -0.2 }], [HIT + 0.008, "D7", -8, { pan: 0.2 }], [HIT + 0.012, "G7", -9]], { depth: 0.15 });
L("hit", "harp", [[HIT + 0.01, "G3", -8], [HIT + 0.02, "D4", -10], [HIT + 0.03, "B3", -11]], { pan: -0.2 });
L("hit", "perc", [[HIT, "crash", -13], [HIT, "tambHit", -12, { pan: 0.3 }], [HIT + 0.002, "tri", -13]]);
L("hit", "cellos", [[HIT, "G2", 0, { dur: 2.2 }]], { fx: { vol: HIT_VOL, hp: 50 } });
L("hit", "violas", [[HIT, "D4", -2, { dur: 2.2 }]], { fx: { vol: HIT_VOL, hp: 120 }, pan: -0.2, depth: 0.2 });
L("hit", "violins", [[HIT, "G5", 0, { dur: 2.2 }], [HIT + 0.01, "B5", -3, { dur: 2.2 }]], { fx: { vol: HIT_VOL, hp: 200 }, pan: 0.2, depth: 0.2 });
// overshoot and settle: a soft harp fall instead of separate bounces
L("hit", "harp", [[3.30, "D6", -16], [3.34, "B5", -17], [3.38, "G5", -18], [3.42, "D5", -19]], { pan: 0.3, depth: 0.2 });

// ================= rewards: bar + coins ride a second small swell into the ding =================
L("rewards", "violins", [[3.85, "D6", -4, { dur: 0.75, att: 0.3 }], [3.86, "B5", -6, { dur: 0.75, att: 0.3 }]], { fx: { vol: [[3.85, -30], [4.2, -20], [4.52, -13], [4.62, -24], [5.0, -34]], hp: 300 }, depth: 0.3 });
L("rewards", "harp", [[3.867, "D5", -16], [3.90, "G5", -15], [3.933, "B5", -14]], { pan: -0.2 });
const COINS = [4.133, 4.20, 4.267, 4.333, 4.40, 4.467], COIN_NOTES = ["G6", "A6", "B6", "C7", "D7", "E7"];
L("rewards", "glock", COINS.map((t, i) => [t, COIN_NOTES[i], -16 + i * 0.9, { pan: -0.2 + i * 0.07 }]), { depth: 0.15 });
L("rewards", "harp", [[4.133, "G5", -17], [4.20, "A5", -16], [4.267, "B5", -15], [4.333, "C6", -14], [4.40, "D6", -13]], { pan: 0.2 });
L("rewards", "glock", [[4.533, "G7", -7, { pan: 0.1 }], [4.548, "D7", -11]]);
L("rewards", "harp", [[4.536, "G5", -9], [4.54, "D5", -12]]);
L("rewards", "perc", [[4.533, "tri", -12]]);

// ================= button =================
L("button", "pizz", [[4.70, "G5", -11]], { pan: 0.05 });
L("button", "perc", [[4.70, "wood", -21]]);

// ================= render =================
const VIDEO_LEN = 5.42, GROUP_DB = { build: 3, hit: 0, rewards: 7, button: 8 };
for (const l of LAYERS) l.gain = (GROUP_DB[l.g] ?? 0) + (l.gain ?? 0);
INS.perc.sounds.wood = INS.perc.sounds.wood ?? { file: "wood_click_mp" };
function project(name, layers, { shift = 0, seconds, gainDb = null }) {
  const sh = (t) => t - shift;
  const p = sting(name, { seconds, target: -13, notes: "smooth win score", layers: layers.map((l) => ({ ...l, fx: l.fx?.vol ? { ...l.fx, vol: l.fx.vol.map(([t, d]) => [sh(t), d]) } : l.fx, notes: l.notes.map((n) => ({ ...n, t: Math.max(0, sh(n.t)) })) })) });
  p.normalize = false; p.fade = 0.4;
  p.reverb = { rt60: 1.1, wet: 0.26, bright: 5500, dark: 1500, darkTime: 0.35, predelay: 0.014, hp: 180 };
  p.hall = { rt60: 2.4, wet: 0.45, bright: 2800, dark: 800, darkTime: 0.5, predelay: 0.035, hp: 300 };
  if (gainDb != null) p.master = { ...p.master, gainDb };
  return p;
}
const ff = (a) => spawnSync("ffmpeg", ["-hide_banner", "-v", "error", "-y", ...a], { encoding: "utf8" });
// --contrib: print each build layer's loudness over time (solo, same scale) plus the total, then stop
if (CONTRIB) {
  const { contributionCurves } = await import("../../engine/contrib.mjs");
  const build = LAYERS.filter((l) => l.g === "build"), p = project("contrib", build, { seconds: 3.4 });
  const c = contributionCurves(p, { from: 1.1, to: 3.1, step: 0.1, window: 0.3, gainDb: -10 });
  const fmt = (arr) => arr.map(([, v]) => (v < -60 ? "   . " : v.toFixed(0).padStart(5))).join("");
  console.log("time       " + c.total.map(([t]) => t.toFixed(1).padStart(5)).join(""));
  console.log("TOTAL      " + fmt(c.total));
  p.tracks.forEach((t, i) => console.log(`${(build[i].ins + i).padEnd(11)}${fmt(c.tracks[t.id])}`));
  process.exit(0);
}
const rows = [];
const full = renderProject(project("win_smooth_video", LAYERS, { seconds: VIDEO_LEN }), OUT, { name: "win_smooth_video" });
rows.push({ file: "win_smooth_video", seconds: VIDEO_LEN, truePeak: full.metrics.truePeakDbfs, warnings: full.warnings.length });
if (full.warnings.length) console.log(full.warnings);
const G = full.masterGainDb, START = BLOB - 0.07;
for (const [name, g, shift, seconds] of [["win_smooth", null, START, VIDEO_LEN - START], ["stem_build", "build", START, HIT - START + 0.15], ["stem_hit", "hit", HIT - 0.02, 2.2], ["stem_rewards", "rewards", 3.85 - 0.06, 1.3], ["stem_button", "button", 4.70 - 0.03, 0.8]]) {
  const r = renderProject(project(name, g ? LAYERS.filter((l) => l.g === g) : LAYERS, { shift, seconds, gainDb: G }), OUT, { name });
  rows.push({ file: name, seconds: +seconds.toFixed(2), truePeak: r.metrics.truePeakDbfs, warnings: r.warnings.length });
}
for (const f of readdirSync(OUT)) if (f.endsWith(".report.json")) rmSync(join(OUT, f));
console.table(rows);
if (VIDEO && existsSync(VIDEO)) {
  const mp4 = join(OUT, "win_animation_smooth.mp4");
  const r = ff(["-i", VIDEO, "-i", join(OUT, "win_smooth_video.wav"), "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", mp4]);
  console.log(r.status === 0 ? `video with sound: ${mp4}` : r.stderr);
}
