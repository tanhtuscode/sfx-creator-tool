#!/usr/bin/env node
// Energetic version of the win animation score (user: "the build-up feels too slow, not fit for a fast, energetic
// 'just won something' feel"). Still one rising curve with no dips, but driven by speed instead of a slow swell:
//   - everything sits on the animation's own grid: the letters arrive every 1/15 s, so one tick = 1/15 s
//     (a fast sixteenth-note feel); the blob is tick -1, the letters ticks 0-9, WELL DONE tick 31
//   - letters: harp + pizzicato run, flute joins on SORTER (the part the user liked)
//   - logo complete (tick 10) is a bright first peak, then a 1.4 s celebration drive: a running flute/piccolo arpeggio
//     climbing higher every beat, quick oom-pah (cello pizz + bassoon on the beat, clarinet/oboe off the beat),
//     tambourine sixteenths, violin tremolo G -> C -> D7 getting louder, a real snare roll in 32nds and a cymbal swell
//     in the last moments, all landing on WELL DONE (W2's G major hit)
//   - after the hit a quick harp sparkle and a short, snappy decay; coins and button as before but brisker
// Recorded instruments only. node projects/sfx/build-win-energetic.mjs <video.mp4> [outDir] [--contrib]
import { mkdirSync, rmSync, readdirSync, existsSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { renderProject } from "../../engine/render.mjs";
import { sting, INS } from "./woodwind-palette.mjs";

const ARGS = process.argv.slice(2).filter((a) => !a.startsWith("--")), CONTRIB = process.argv.includes("--contrib");
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", ".."), VIDEO = ARGS[0], OUT = resolve(ARGS[1] ?? join(ROOT, "deliverables", "sfx", "win_animation_energetic"));
mkdirSync(OUT, { recursive: true });
const S = (file, root, cents = 0) => ({ file, root, cents });

Object.assign(INS, {
  harp: { type: "sampler", lag: -5, send: 0.3, rel: 0.5, samples: { G3: S("KSHarp_G3_mf", "G3", -1), B3: S("KSHarp_B3_mf", "B3", -6), D4: S("KSHarp_D4_mf", "D4", -16), F4: S("KSHarp_F4_mf", "F4", -7), A4: S("KSHarp_A4_mf", "A4", -14), C5: S("KSHarp_C5_mf", "C5", -5), E5: S("KSHarp_E5_mf", "E5", -5), G5: S("KSHarp_G5_mf", "G5", 6), B5: S("KSHarp_B5_mf", "B5", -14), D6: S("KSHarp_D6_mf", "D6", -6) } },
  trem: { type: "sampler", lag: -15, send: 0.3, att: 0.03, rel: 0.12, samples: { A4: S("VlnEns_Trem_A3_v2", "A4", 1), C5: S("VlnEns_Trem_C4_v2", "C5", 14), E5: S("VlnEns_Trem_E4_v2", "E5", -5), G5: S("VlnEns_Trem_G4_v2", "G5", 6), B5: S("VlnEns_Trem_B4_v2", "B5", -14), D6: S("VlnEns_Trem_D5_v2", "D6", -6) } },
  timpani: { type: "sampler", send: 0.3, rel: 0.08, samples: { D3: S("Timpani3_Roll_v3_rr1_Sum", "D3", -34) } },
  snare: { type: "kit", send: 0.25, sounds: { s2: { file: "Snare2_HitNS_v2_rr1_Mid" }, s2b: { file: "Snare2_HitNS_v2_rr2_Mid" }, s4: { file: "Snare2_HitNS_v4_rr1_Mid" }, s5: { file: "Snare2_HitNS_v5_rr1_Mid" },
    s5b: { file: "Snare2_HitNS_v5_rr2_Mid" }, s6: { file: "Snare2_HitNS_v6_rr1_Mid" }, s6b: { file: "Snare2_HitNS_v6_rr2_Mid" }, sn7: { file: "Snare2_HitSN_v7_rr1_Mid" }, sn9: { file: "Snare2_HitSN_v9_rr1_Mid" } } },
  // recorded firework (user SFX pack): the 2nd burst of this file starts at 1.045 s and is pure pop + crackle (the 1st has a whistle tone)
  firework: { type: "sampler", trim: false, send: 0.35, rel: 0.35, samples: { C4: S("Firework (3).ogg", "C4", 0) } },
  swells: { type: "kit", send: 0.35, sounds: { cymbal: { file: "susp_hit_softmall_roll2_cresc", trim: false } } },
});
INS.perc.sounds.wood = { file: "wood_click_mp" };

const TICK = 1 / 15, T = (k) => 1.10 + k * TICK, BLOB = T(-1), HIT = T(31);
const LAYERS = [];
const L = (g, ins, notes, o = {}) => LAYERS.push({ g, ins, notes: notes.map(([t, note, db = 0, extra = {}]) => ({ t, note, db, ...extra })), ...o });

// ================= build =================
// blob: a bright little pop, not a slow bloom
L("build", "cello", [[BLOB, "G2", -9]]);
L("build", "harp", [[BLOB, "G3", -10], [BLOB + 0.012, "D4", -12]], { pan: -0.2 });
L("build", "perc", [[BLOB, "tambHit", -15, { pan: 0.3 }]]);
// soft fireworks at the start: a burst on the blob (left), a smaller, slightly higher one under the letters (right)
const FW = 1.045;
L("build", "firework", [[BLOB - 0.008, "C4", -16, { offset: FW, dur: 1.0 }], [T(4), "D#4", -21, { offset: FW, dur: 0.8 }]].map(([t, n, d, x], i) => [t, n, d, { ...x, pan: i ? 0.45 : -0.35 }]), { fx: { lp: 5500, hp: 120 }, depth: 0.35, gain: 21 });
// letters, ticks 0-9: harp + pizz run, flute joins on SORTER, getting louder
const RUN = ["G4", "A4", "B4", "C5", "D5", "E5", "F#5", "G5", "A5", "B5"];
L("build", "harp", RUN.map((n, k) => [T(k), n, -12.5 + k * 0.15, { pan: -0.4 + k * 0.08 }]));
L("build", "pizz", RUN.map((n, k) => [T(k) + 0.003, n, -15 + k * 0.5]), { pan: -0.15 });
L("build", "flute", RUN.slice(5).map((n, k) => [T(k + 5) + 0.003, n, -14 + k * 0.6]), { pan: 0.15 });
L("build", "perc", RUN.map((_, k) => [T(k), "tambShake", -27 + k * 0.4, { pan: 0.35 }]));
// icons + logo complete (tick 10): bright first peak
L("build", "glock", [[T(8), "B6", -14, { pan: -0.2 }], [T(9), "D7", -13, { pan: 0.1 }], [T(10), "G7", -11, { pan: 0.25 }]], { depth: 0.1 });
L("build", "pizz", [[T(10), "G5", -12], [T(10) + 0.004, "D6", -14]], { pan: -0.2 });
L("build", "flute", [[T(10), "G5", -13]], { pan: 0.15 });
L("build", "cello", [[T(10) + 0.004, "G2", -10]]);
L("build", "perc", [[T(10), "tambHit", -13, { pan: 0.3 }], [T(10) + 0.002, "tri", -15]]);
// celebration drive, ticks 10-30 (1.4 s): chords G (10-17) -> C (18-23) -> D7 (24-30)
const trem = (k0, k1, notes, db) => notes.map((n, i) => [T(k0) + i * 0.006, n, db, { dur: T(k1) - T(k0) + 0.06 }]);
L("build", "trem", [...trem(10, 18, ["B4", "D5", "G5"], -2), ...trem(18, 24, ["C5", "E5", "G5"], -1), ...trem(24, 31, ["A4", "C5", "F#5"], 0)],
  { fx: { vol: [[T(10), -12.5], [T(14), -11.5], [T(18), -11.5], [T(24), -10], [HIT - 0.03, -6], [HIT + 0.03, -40]], hp: 250 }, depth: 0.15 });
// quick oom-pah: bass on each beat (4 ticks), chord off the beat
const BASS = [[10, "G2"], [14, "D3"], [18, "C3"], [22, "G2"], [26, "D3"], [28, "D3"]];
L("build", "cello", BASS.map(([k, n], i) => [T(k), n, -8 + i * 0.3]));
L("build", "bassoon", BASS.map(([k, n], i) => [T(k), n.replace("2", "3").replace("D3", "D3"), -12 + i * 0.4]));
const PAH = [[12, ["B4", "D5"]], [16, ["B4", "D5"]], [20, ["C5", "E5"]], [24, ["C5", "F#4"]], [28, ["A4", "C5"]], [30, ["A4", "C5"]]];
L("build", "clarinet", PAH.map(([k, ns], i) => [T(k), ns[0], -14 + i * 0.5]), { pan: -0.2 });
L("build", "oboe", PAH.map(([k, ns], i) => [T(k) + 0.003, ns[1], -16 + i * 0.5]), { pan: 0.2 });
// the rocket: one note per tick, a running arpeggio that climbs every beat (flute up to D6, piccolo above)
const ROCKET = [[11, "B4"], [12, "D5"], [13, "G5"], [14, "D5"], [15, "G5"], [16, "B5"], [17, "G5"],
  [18, "E5"], [19, "G5"], [20, "C6"], [21, "G5"], [22, "C6"], [23, "E6"],
  [24, "F#5"], [25, "A5"], [26, "C6"], [27, "D6"], [28, "F#6"], [29, "A6"], [30, "C7"]];
const hiPic = (n) => ["E6", "F#6", "A6", "C7"].includes(n);
L("build", "flute", ROCKET.filter(([, n]) => !hiPic(n)).map(([k, n]) => [T(k), n, -11 + (k - 11) * 0.25]), { pan: 0.1 });
L("build", "piccolo", ROCKET.filter(([, n]) => hiPic(n)).map(([k, n]) => [T(k), n, -14 + (k - 11) * 0.35]), { pan: 0.2 });
L("build", "pizz", ROCKET.filter(([k]) => k % 2 === 0).map(([k, n]) => [T(k) + 0.004, hiPic(n) ? "D6" : n, -19 + (k - 11) * 0.4]), { pan: -0.25 });
L("build", "glock", [[T(14), "D7", -19], [T(18), "E7", -18], [T(22), "G7", -17], [T(26), "F#7", -16]], { depth: 0.3, pan: 0.3 });
// tambourine sixteenths, accented on the beat, getting louder
L("build", "perc", Array.from({ length: 21 }, (_, i) => i + 10).map((k) => [T(k), "tambShake", -24 + (k - 10) * 0.3 + (k % 4 === 2 ? 3 : 0), { pan: 0.35 }]));
// snare roll in 32nds over the last 7 ticks, velocity layers climbing
const SN = ["s2", "s2b", "s4", "s2", "s4", "s5", "s4", "s5b", "s5", "s6", "s5b", "s6b", "s6", "sn7"];
L("build", "snare", SN.map((s, i) => [T(24) + i * TICK / 2, s, -24 + i * 1.0, { pan: 0.05 }]));
// cymbal swell entered for its last 0.8 s so it peaks on the hit; timpani roll on D under the last beat
L("build", "swells", [[HIT - 0.8, "cymbal", -10, { offset: 3.30 - 0.8, dur: 0.83, rel: 0.1 }]], { depth: 0.15 });
L("build", "timpani", [[T(24), "D3", 0, { dur: HIT - T(24) + 0.02 }]], { fx: { vol: [[T(24), -30], [HIT - 0.03, -14]] } });

// ================= hit: WELL DONE =================
L("hit", "flute", [[HIT, "G5", -2], [HIT + 0.004, "D6", -6]], { pan: 0.15 });
L("hit", "piccolo", [[HIT + 0.002, "G6", -6]], { pan: 0.2 });
L("hit", "oboe", [[HIT + 0.004, "B5", -7]], { pan: 0.25 });
L("hit", "clarinet", [[HIT + 0.006, "D5", -5], [HIT + 0.009, "G4", -8]], { pan: -0.15 });
L("hit", "bassoon", [[HIT + 0.008, "G3", -3], [HIT + 0.012, "B3", -8]]);
L("hit", "pizz", [[HIT + 0.005, "G5", -6], [HIT + 0.009, "D6", -8]], { pan: -0.25 });
L("hit", "cello", [[HIT + 0.01, "G2", -3]]);
L("hit", "piano", [[HIT + 0.008, "G2", -10, { dur: 0.9, rel: 0.5 }]], { depth: 0.2 });
L("hit", "glock", [[HIT + 0.004, "G6", -7, { pan: -0.2 }], [HIT + 0.008, "D7", -8, { pan: 0.2 }], [HIT + 0.012, "G7", -9]], { depth: 0.15 });
L("hit", "trem", [[HIT, "G5", -1, { dur: 0.6 }], [HIT + 0.006, "B5", -3, { dur: 0.6 }], [HIT + 0.01, "D6", -4, { dur: 0.6 }]], { fx: { vol: [[HIT, -6], [HIT + 0.25, -12], [HIT + 0.6, -30]], hp: 250 }, depth: 0.15 });
L("hit", "perc", [[HIT, "crash", -12], [HIT, "tambHit", -10, { pan: 0.3 }], [HIT + 0.002, "tri", -12]]);
L("hit", "snare", [[HIT, "sn9", -12]]);
// overshoot sparkle: a quick harp fall in 32nds
L("hit", "harp", [[3.30, "D6", -14], [3.333, "B5", -15], [3.367, "G5", -16], [3.40, "D5", -17], [3.433, "G4", -18]], { pan: 0.3, depth: 0.15 });

// ================= rewards: bar + coins rise into the ding (brisk) =================
L("rewards", "harp", [[3.867, "D5", -15], [3.90, "G5", -14], [3.933, "B5", -13]], { pan: -0.2 });
L("rewards", "trem", [[4.10, "B5", -4, { dur: 0.45 }], [4.106, "D6", -6, { dur: 0.45 }]], { fx: { vol: [[4.10, -26], [4.52, -12], [4.6, -30]], hp: 300 }, depth: 0.2 });
const COINS = [4.133, 4.20, 4.267, 4.333, 4.40, 4.467], COIN_NOTES = ["G6", "A6", "B6", "C7", "D7", "E7"];
L("rewards", "glock", COINS.map((t, i) => [t, COIN_NOTES[i], -15 + i * 0.9, { pan: -0.2 + i * 0.07 }]), { depth: 0.1 });
L("rewards", "pizz", COINS.map((t, i) => [t + 0.003, ["G5", "A5", "B5", "C6", "D6", "D6"][i], -18 + i * 0.6]), { pan: 0.2 });
L("rewards", "perc", COINS.map((t, i) => [t, "tambShake", -24 + i * 0.6, { pan: 0.35 }]));
L("rewards", "glock", [[4.533, "G7", -7, { pan: 0.1 }], [4.548, "D7", -11]]);
L("rewards", "harp", [[4.536, "G5", -9], [4.54, "D5", -12]]);
L("rewards", "perc", [[4.533, "tri", -12], [4.533, "tambHit", -16, { pan: 0.3 }]]);

// ================= button =================
L("button", "pizz", [[4.70, "G5", -11]], { pan: 0.05 });
L("button", "perc", [[4.70, "wood", -21]]);

// ================= render =================
const VIDEO_LEN = 5.42, GROUP_DB = { build: 1, hit: 0, rewards: 6, button: 8 };
for (const l of LAYERS) l.gain = (GROUP_DB[l.g] ?? 0) + (l.gain ?? 0);
function project(name, layers, { shift = 0, seconds, gainDb = null }) {
  const sh = (t) => t - shift;
  const p = sting(name, { seconds, target: -13, notes: "energetic win score", layers: layers.map((l) => ({ ...l, fx: l.fx?.vol ? { ...l.fx, vol: l.fx.vol.map(([t, d]) => [sh(t), d]) } : l.fx, notes: l.notes.map((n) => ({ ...n, t: Math.max(0, sh(n.t)) })) })) });
  p.normalize = false; p.fade = 0.35;
  p.reverb = { rt60: 0.85, wet: 0.22, bright: 6000, dark: 1800, darkTime: 0.3, predelay: 0.01, hp: 180 };
  if (gainDb != null) p.master = { ...p.master, gainDb };
  return p;
}
if (CONTRIB) {
  const { contributionCurves } = await import("../../engine/contrib.mjs");
  const build = LAYERS.filter((l) => l.g === "build"), p = project("contrib", build, { seconds: 3.4 });
  const c = contributionCurves(p, { from: 1.1, to: 3.1, step: 0.1, window: 0.3, gainDb: -10 });
  const fmt = (arr, d = 0) => arr.map(([, v]) => (v < -60 ? "     . " : v.toFixed(d).padStart(6))).join("");
  console.log("time       " + c.total.map(([t]) => t.toFixed(1).padStart(6)).join(""));
  console.log("TOTAL      " + fmt(c.total, 1));
  p.tracks.forEach((t, i) => console.log(`${(build[i].ins + i).padEnd(11)}${fmt(c.tracks[t.id])}`));
  process.exit(0);
}
const ff = (a) => spawnSync("ffmpeg", ["-hide_banner", "-v", "error", "-y", ...a], { encoding: "utf8" });
const rows = [];
const full = renderProject(project("win_energetic_video", LAYERS, { seconds: VIDEO_LEN }), OUT, { name: "win_energetic_video" });
rows.push({ file: "win_energetic_video", seconds: VIDEO_LEN, truePeak: full.metrics.truePeakDbfs, warnings: full.warnings.length });
if (full.warnings.length) console.log(full.warnings);
const G = full.masterGainDb, START = BLOB - 0.06;
for (const [name, g, shift, seconds] of [["win_energetic", null, START, VIDEO_LEN - START], ["stem_build", "build", START, HIT - START + 0.1], ["stem_hit", "hit", HIT - 0.03, 1.3], ["stem_rewards", "rewards", 3.85 - 0.04, 1.2], ["stem_button", "button", 4.70 - 0.03, 0.8]]) {
  const r = renderProject(project(name, g ? LAYERS.filter((l) => l.g === g) : LAYERS, { shift, seconds, gainDb: G }), OUT, { name });
  rows.push({ file: name, seconds: +seconds.toFixed(2), truePeak: r.metrics.truePeakDbfs, warnings: r.warnings.length });
}
for (const f of readdirSync(OUT)) if (f.endsWith(".report.json")) rmSync(join(OUT, f));
console.table(rows);
if (VIDEO && existsSync(VIDEO)) {
  const mp4 = join(OUT, "win_animation_energetic.mp4");
  const r = ff(["-i", VIDEO, "-i", join(OUT, "win_energetic_video.wav"), "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", mp4]);
  console.log(r.status === 0 ? `video with sound: ${mp4}` : r.stderr);
}
