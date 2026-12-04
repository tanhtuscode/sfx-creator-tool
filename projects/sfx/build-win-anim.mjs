#!/usr/bin/env node
// Win sequence scored to the "Shape Sorter" win animation (screen recording 20261107-2127-36, 5.42 s, 30 fps).
// Every time below is read from the frames; the sound follows the picture event by event. Recorded instruments only
// (woodwind palette + harp + glockenspiel + pizzicato + light percussion), G major, W2 motif for the WELL DONE moment.
//
//   1.033      purple blob splats in               -> soft low bloom (bassoon + cello pizz + piano)
//   1.10-1.70  letters S H A P E | S O R T+E R, every 0.067 s -> one rising harp + pizzicato/flute note per letter
//   1.633/1.70 heart+ball, star land on the logo   -> glockenspiel twinkles, triangle on the star
//   1.8-2.65   logo holds, fireworks              -> sustained flute G major pad, glock sparkles on the bursts, chimes
//   2.647-3.13 logo fades                          -> W2 oom-pah pickup (flute D-E-F#) with a tambourine roll
//   3.167      WELL DONE + character pop           -> W2's G major hit (loudest moment)
//   3.30-3.40  overshoot and settle                -> pizzicato bounce starting on the overshoot
//   3.867      progress bar slides in              -> small harp flourish
//   4.133-4.533 coins +13 ... +40 (7 ticks)        -> rising glockenspiel ticks, a coin "ding" on +40
//   4.667-4.733 CONTINUE button pops in            -> soft pizzicato + clarinet pop
// Outputs: win_sequence_video.wav (aligned to the video, starts at 0), the same with the video (mp4), a game-ready
// win_sequence.wav that starts at the blob, and four stems at the same balance: logo_reveal, well_done, rewards, button.
//   node projects/sfx/build-win-anim.mjs <video.mp4> [outDir]
import { mkdirSync, rmSync, readdirSync, existsSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { renderProject } from "../../engine/render.mjs";
import { sting, INS } from "./woodwind-palette.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", ".."), VIDEO = process.argv[2], OUT = resolve(process.argv[3] ?? join(ROOT, "deliverables", "sfx", "win_animation"));
mkdirSync(OUT, { recursive: true });
const S = (file, root, cents = 0) => ({ file, root, cents });

// extra recorded instruments for this piece (harp names are real pitch; flute sustains sound an octave above their names)
Object.assign(INS, {
  harp: { type: "sampler", lag: -5, send: 0.3, rel: 0.6, samples: { G3: S("KSHarp_G3_mf", "G3", -1), B3: S("KSHarp_B3_mf", "B3", -6), D4: S("KSHarp_D4_mf", "D4", -16), F4: S("KSHarp_F4_mf", "F4", -7), A4: S("KSHarp_A4_mf", "A4", -14), C5: S("KSHarp_C5_mf", "C5", -5), E5: S("KSHarp_E5_mf", "E5", -5), G5: S("KSHarp_G5_mf", "G5", 6), B5: S("KSHarp_B5_mf", "B5", -14), D6: S("KSHarp_D6_mf", "D6", -6) } },
  fluteSus: { type: "sampler", lag: -60, send: 0.4, att: 0.15, rel: 0.5, samples: { C5: S("LDFlute_susNV_C4_v1_1", "C5", -5), E5: S("LDFlute_susNV_E4_v1_1", "E5", -5), A5: S("LDFlute_susNV_A4_v1_1", "A5", -14) } },
});
INS.perc.sounds.sleigh = { file: "Sleighbells_Hit_rr1_Mid" };
INS.perc.sounds.wood = { file: "wood_click_mp" };

// a layer: { g: group, ins, notes: [[t, note, db, extra]], pan, depth }; times are absolute video seconds
const LAYERS = [];
// group balance against the WELL DONE hit (measured: before this the coins, ding and button sat 13-15 dB under the hit)
const GROUP_DB = { logo: 3, well: 0, rewards: 8, button: 8 };
const L = (g, ins, notes, o = {}) => LAYERS.push({ g, ins, notes: notes.map(([t, note, db = 0, extra = {}]) => ({ t, note, db, ...extra })), ...o, gain: (GROUP_DB[g] ?? 0) + (o.gain ?? 0) });

// ---------------- logo reveal ----------------
const BLOB = 1.033;
L("logo", "bassoon", [[BLOB, "G3", -8]], { gain: 3 });
L("logo", "cello", [[BLOB + 0.004, "G2", -8]], { gain: 3 });
L("logo", "piano", [[BLOB + 0.006, "G2", -14, { dur: 0.6, rel: 0.4 }]], { depth: 0.3 });
L("logo", "perc", [[BLOB, "tambShake", -22, { pan: 0.25 }]]);
// letters: one note per letter, harp scale G4..B5, pizzicato on SHAPE, flute staccato on SORTER, slight crescendo
const LETTERS = [1.10, 1.167, 1.233, 1.30, 1.367, 1.433, 1.50, 1.567, 1.633, 1.70];
const SCALE = ["G4", "A4", "B4", "C5", "D5", "E5", "F#5", "G5", "A5", "B5"];
L("logo", "harp", LETTERS.map((t, i) => [t, SCALE[i], -12 + i * 0.6, { pan: -0.35 + i * 0.07 }]));
L("logo", "pizz", LETTERS.slice(0, 5).map((t, i) => [t + 0.003, SCALE[i], -14 + i * 0.5]), { pan: -0.2 });
L("logo", "flute", LETTERS.slice(5).map((t, i) => [t + 0.003, SCALE[i + 5], -14 + i * 0.6]), { pan: 0.15 });
// icons: heart + ball together, then the star (logo complete)
L("logo", "glock", [[1.633, "B6", -13, { pan: -0.2 }], [1.66, "D7", -13, { pan: 0.1 }], [1.70, "G7", -10, { pan: 0.25 }]], { depth: 0.1 });
L("logo", "perc", [[1.75, "tri", -18, { pan: 0.25 }], [1.70, "chimes", -20, { pan: 0.3 }]]);
// logo hold: soft sustained flute chord (G major, B4 D5 G5) under the fireworks, glock sparkles on each burst
L("logo", "fluteSus", [[1.80, "B4", -19, { dur: 0.95, rel: 0.4 }], [1.81, "D5", -20, { dur: 0.95, rel: 0.4 }], [1.82, "G5", -19, { dur: 0.95, rel: 0.4 }]], { depth: 0.45 });
const BURSTS = [[1.97, "D7", -0.4], [2.10, "B6", 0.4], [2.27, "G7", -0.3], [2.40, "E7", 0.35], [2.63, "D7", -0.35], [2.77, "B6", 0.3]];
L("logo", "glock", BURSTS.map(([t, n, pan], i) => [t, n, -19 - (i % 2) * 2, { pan }]), { depth: 0.4 });
L("logo", "perc", [[2.10, "sleigh", -24, { pan: 0.4 }], [2.40, "sleigh", -25, { pan: -0.4 }]]);

// ---------------- well done (W2 motif) ----------------
const HIT = 3.167, E8 = 0.13, P0 = HIT - E8 * 4;
L("well", "bassoon", [[P0, "G3", -7], [P0 + E8 * 2, "D3", -7]]);
L("well", "cello", [[P0 + 0.004, "G2", -10], [P0 + E8 * 2 + 0.004, "D3", -10]]);
L("well", "clarinet", [[P0 + E8, "B4", -13], [P0 + E8 * 3, "C5", -12]], { pan: -0.15 });
L("well", "oboe", [[P0 + E8 + 0.004, "D5", -15], [P0 + E8 * 3 + 0.004, "F#4", -14]], { pan: 0.2 });
L("well", "flute", [[P0 + E8 * 1.5, "D5", -10], [P0 + E8 * 2.5, "E5", -8], [P0 + E8 * 3.5, "F#5", -6]], { pan: 0.1 });
L("well", "perc", [[P0 + E8, "shake", -19, { pan: -0.3 }], [P0 + E8 * 3, "shake", -18, { pan: -0.3 }], [P0 + E8 * 3.2, "tambRoll", -21, { pan: 0.3, dur: E8 * 0.8, rel: 0.02 }]]);
// the hit
L("well", "flute", [[HIT, "G5", -2], [HIT + 0.004, "D6", -6]], { pan: 0.15 });
L("well", "oboe", [[HIT + 0.004, "B5", -7]], { pan: 0.25 });
L("well", "clarinet", [[HIT + 0.006, "D5", -5], [HIT + 0.009, "G4", -8]], { pan: -0.15 });
L("well", "bassoon", [[HIT + 0.008, "G3", -3], [HIT + 0.012, "B3", -8]]);
L("well", "pizz", [[HIT + 0.005, "G5", -6], [HIT + 0.009, "D6", -8]], { pan: -0.25 });
L("well", "cello", [[HIT + 0.01, "G2", -4]]);
L("well", "piano", [[HIT + 0.008, "G2", -10, { dur: 1.1, rel: 0.5 }]], { depth: 0.2 });
L("well", "glock", [[HIT + 0.004, "G6", -7, { pan: -0.2 }], [HIT + 0.008, "D7", -8, { pan: 0.2 }], [HIT + 0.012, "G7", -9]], { depth: 0.15 });
L("well", "perc", [[HIT, "crash", -15], [HIT, "tambHit", -11, { pan: 0.3 }], [HIT + 0.002, "tri", -13]]);
// bounce on the overshoot (3.30) and settle, sooner and softer
L("well", "pizz", [[3.30, "D6", -11], [3.45, "D6", -14], [3.56, "D6", -17], [3.64, "D6", -20]], { pan: 0.3 });

// ---------------- rewards: bar + coin count ----------------
L("rewards", "harp", [[3.867, "D5", -15], [3.90, "G5", -14], [3.933, "B5", -13]], { pan: -0.2, gain: -1 });
const COINS = [4.133, 4.20, 4.267, 4.333, 4.40, 4.467], COIN_NOTES = ["G6", "A6", "B6", "D7", "E7", "F#7"];
L("rewards", "glock", COINS.map((t, i) => [t, COIN_NOTES[i], -17 + i * 0.8, { pan: 0.15 }]), { depth: 0.1 });
L("rewards", "pizz", COINS.map((t, i) => [t + 0.003, ["G5", "A5", "B5", "D6", "D6", "D6"][i], -20 + i * 0.5]), { pan: -0.15 });
// +40 lands: the coin ding
L("rewards", "glock", [[4.533, "G7", -8, { pan: 0.1 }], [4.548, "D7", -12]]);
L("rewards", "harp", [[4.536, "G5", -10]]);
L("rewards", "perc", [[4.533, "tri", -14]]);

// ---------------- button ----------------
L("button", "pizz", [[4.70, "G5", -12]], { pan: 0.05 });
L("button", "clarinet", [[4.703, "G4", -15]]);
L("button", "perc", [[4.70, "wood", -22]]);

// ---------------- render ----------------
const VIDEO_LEN = 5.42;
function project(name, layers, { shift = 0, seconds, gainDb = null }) {
  const p = sting(name, { seconds, target: -13, notes: "scored to the win animation", layers: layers.map((l) => ({ ...l, notes: l.notes.map((n) => ({ ...n, t: Math.max(0, n.t - shift) })) })) });
  p.normalize = false; // absolute levels so stems match the full render
  p.fade = 0.35;
  if (gainDb != null) p.master = { ...p.master, gainDb };
  return p;
}
const ff = (a) => spawnSync("ffmpeg", ["-hide_banner", "-v", "error", "-y", ...a], { encoding: "utf8" });
const rows = [];
const full = renderProject(project("win_sequence_video", LAYERS, { seconds: VIDEO_LEN }), OUT, { name: "win_sequence_video" });
rows.push({ file: "win_sequence_video", seconds: VIDEO_LEN, masterGainDb: +full.masterGainDb.toFixed(2), truePeak: full.metrics.truePeakDbfs, warnings: full.warnings.length });
if (full.warnings.length) console.log(full.warnings);
const G = full.masterGainDb, START = BLOB - 0.06; // game version starts just before the blob (woodwind lead-in)
const parts = [["win_sequence", null, START, VIDEO_LEN - START], ["stem_logo_reveal", "logo", START, 2.9 - START + 1.0], ["stem_well_done", "well", P0 - 0.07, 1.55], ["stem_rewards", "rewards", 3.867 - 0.03, 1.4], ["stem_button", "button", 4.70 - 0.03, 0.9]];
for (const [name, g, shift, seconds] of parts) {
  const r = renderProject(project(name, g ? LAYERS.filter((l) => l.g === g) : LAYERS, { shift, seconds, gainDb: G }), OUT, { name });
  rows.push({ file: name, seconds: +seconds.toFixed(2), masterGainDb: G.toFixed(2), truePeak: r.metrics.truePeakDbfs, warnings: r.warnings.length });
}
for (const f of readdirSync(OUT)) if (f.endsWith(".report.json")) rmSync(join(OUT, f));
console.table(rows);
if (VIDEO && existsSync(VIDEO)) {
  const mp4 = join(OUT, "win_animation_with_sound.mp4");
  const r = ff(["-i", VIDEO, "-i", join(OUT, "win_sequence_video.wav"), "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", mp4]);
  console.log(r.status === 0 ? `video with sound: ${mp4}` : r.stderr);
}
