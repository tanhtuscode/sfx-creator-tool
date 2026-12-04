#!/usr/bin/env node
// Game SFX pack: every sound is a small project (notes placed in seconds), layered from real CC0 mallets/percussion and the
// engine's arcade `blip` voice, rendered to WAV + OGG and matched by loudest-moment loudness per category.
//   node projects/sfx/build-sfx-pack.mjs [outDir]        (default deliverables/sfx)
import { mkdirSync, rmSync, readdirSync, writeFileSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { newProject } from "../../engine/score.mjs";
import { renderProject } from "../../engine/render.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", ".."), OUT = resolve(process.argv[2] ?? join(ROOT, "deliverables", "sfx"));
mkdirSync(OUT, { recursive: true });
const S = (file, root, cents = 0) => ({ file, root, cents });

// instruments (roots are measured real pitches: VSCO glock/xylo and marimba names sit an octave low)
const INS = {
  glock: { type: "sampler", send: 0.25, rel: 0.5, samples: { G5: S("glock_medium_G4", "G5", 9), C6: S("glock_medium_C5", "C6", 12), G6: S("glock_medium_G5", "G6", 12), C7: S("glock_medium_C6", "C7", 16), G7: S("glock_medium_G6", "G7", 15), C8: S("glock_medium_C7", "C8", 24) } },
  marimba: { type: "sampler", send: 0.2, rel: 0.3, samples: { G3: S("Marimba_hit_Outrigger_G2_loud_01", "G3", 0), B3: S("Marimba_hit_Outrigger_B2_loud_01", "B3", 3), F4: S("Marimba_hit_Outrigger_F3_loud_01", "F4", 6), C5: S("Marimba_hit_Outrigger_C4_loud_01", "C5", 14), G5: S("Marimba_hit_Outrigger_G4_loud_01", "G5", 6), B5: S("Marimba_hit_Outrigger_B4_loud_01", "B5", -14), F6: S("Marimba_hit_Outrigger_F5_loud_01", "F6", 18) } },
  claves: { type: "sampler", send: 0.08, maxShift: 12, samples: { C5: S("Claves1_Hit_v2_rr1_Mid", "C5", 0) } }, // pseudo-root: lets clicks vary by a semitone
  kit: { type: "kit", send: 0.15, sounds: { wood: { file: "wood_click_mp" }, cajon1: { file: "Cajon_hit1_f_rr1" }, cajon3: { file: "Cajon_hit3_f_rr1" }, tri: { file: "triangle1_hit_mp" },
    crash: { file: "crash_hit_ff_tight" }, bdrum: { file: "bdrum_fff_1" }, chimes: { file: "windchimes_fastAsc1" }, fing: { file: "Fing_Cymb" }, shake: { file: "Mid_ShakerHighFaster_Up_rr1" } } },
  blip: { type: "blip", send: 0.1 },
  bubble: { type: "bubble", send: 0.3, glide: 0.045, decay: 0.07 },
  thumpHit: { type: "kick", hz: 110, decay: 0.07, drop: 1.6, drive: 1.6, send: 0 },
  thumpBoom: { type: "kick", hz: 48, decay: 0.38, drop: 3, drive: 2.2, send: 0 },
  thumpLift: { type: "kick", hz: 65, decay: 0.16, drop: 2, drive: 1.5, send: 0 },
};

// one sound = layers of { ins, notes, gain?, pan?, fx? }; target = loudest-moment loudness (LUFS momentary)
function sound(name, { seconds, target, reverb = { rt60: 0.45, wet: 0.18, bright: 6000, dark: 2000, predelay: 0.006 }, layers, notes = "" }) {
  const p = newProject({ name, bpm: 120, loop: false });
  Object.assign(p, { seconds, fade: Math.min(0.12, seconds * 0.2), loopTail: 0, notes, reverb, feel: { ms: 0, db: 0 }, glue: null, delay: null,
    master: { norm: "momentary", target, ceiling: -1, highpass: 40, treble: 0, ogg: 6 } });
  const used = new Set(layers.map((l) => l.ins));
  p.instruments = Object.fromEntries(Object.entries(INS).filter(([k]) => used.has(k)));
  p.tracks = layers.map((l, i) => ({ id: `${l.ins}${i}`, name: l.ins, instrument: l.ins, gain: l.gain ?? 0, pan: l.pan ?? 0, fx: l.fx ?? {}, notes: l.notes }));
  return p;
}
const B = (o) => ({ ins: "blip", notes: [{ t: 0, ...o }] }); // single blip layer helper

const SOUNDS = [];
const add = (name, def) => SOUNDS.push([name, def]);

// ---------------- UI ----------------
add("ui_hover", sound("ui_hover", { seconds: 0.18, target: -24, notes: "soft rising sine tick", layers: [
  B({ wave: "sine", f0: 1750, f1: 1980, attack: 0.001, hold: 0.004, decay: 0.05 }),
  { ins: "blip", notes: [{ t: 0, wave: "white", hp: 5000, attack: 0.0005, hold: 0.001, decay: 0.008, db: -16 }] } ] }));
[["C5", 900, 0.05], ["C#5", 980, -0.05], ["B4", 840, 0.1]].forEach(([n, f, pan], i) => add(`ui_click_${i + 1}`, sound(`ui_click_${i + 1}`, { seconds: 0.2, target: -21, notes: "claves + wood click + tiny triangle blip; three pitches for variation", layers: [
  { ins: "claves", pan, notes: [{ t: 0, note: n, db: -2 }] },
  { ins: "kit", notes: [{ t: 0.002, note: "wood", db: -9 }] },
  B({ wave: "triangle", f0: f, f1: f * 0.8, attack: 0.001, hold: 0.002, decay: 0.025, db: -7 }) ] })));
add("ui_confirm", sound("ui_confirm", { seconds: 0.7, target: -18, notes: "marimba C5 -> G5 rising fifth + glock sparkle", layers: [
  { ins: "marimba", notes: [{ t: 0, note: "C5", db: -2, pan: -0.1 }, { t: 0.075, note: "G5", db: 0, pan: 0.1 }] },
  { ins: "glock", notes: [{ t: 0.075, note: "C7", db: -10, pan: 0.2 }] } ] }));
add("ui_cancel", sound("ui_cancel", { seconds: 0.55, target: -19, notes: "marimba G5 -> C5 falling", layers: [
  { ins: "marimba", notes: [{ t: 0, note: "G5", db: -3, pan: 0.1 }, { t: 0.08, note: "C5", db: -1, pan: -0.1 }] } ] }));
add("ui_error", sound("ui_error", { seconds: 0.45, target: -18, notes: "two filtered square buzzes, second lower, with a low marimba body", layers: [
  { ins: "blip", notes: [{ t: 0, wave: "square", f0: 220, duty: 0.3, attack: 0.002, hold: 0.07, decay: 0.04, filter: { mode: "low", from: 2400 } },
    { t: 0.12, wave: "square", f0: 196, duty: 0.3, attack: 0.002, hold: 0.08, decay: 0.05, filter: { mode: "low", from: 2200 } }] },
  { ins: "marimba", notes: [{ t: 0, note: "G3", db: -10 }] } ] }));

// ---------------- pickups ----------------
[["C7", "G7", 988, 0, "B6", "E7"], ["C7", "G7", 1046.5, 0, "C7", "F7"], ["C7", "C7", 932.3, 0, "A#6", "D#7"]].forEach(([, , f, , n1, n2], i) => add(`coin_${i + 1}`, sound(`coin_${i + 1}`, { seconds: 0.7, target: -16,
  notes: "two glock notes 75 ms apart (a fourth up) over a square blip doing the same jump; three pitches for variation", layers: [
  { ins: "glock", notes: [{ t: 0, note: n1, db: -2, pan: -0.05 }, { t: 0.075, note: n2, db: 0, pan: 0.05 }] },
  B({ wave: "square", f0: f, arp: [[0.075, 1.335]], attack: 0.001, hold: 0.1, decay: 0.2, duty: 0.5, dutyEnd: 0.25, db: -12 }) ] })));
add("collect_star", sound("collect_star", { seconds: 1.3, target: -16, notes: "rising glock arpeggio G6-C7-E7-G7-C8 with wind-chime shimmer and a triangle on the top note", layers: [
  { ins: "glock", notes: [["G6", 0, -6], ["C7", 0.045, -5], ["E7", 0.09, -4], ["G7", 0.135, -2], ["C8", 0.18, 0]].map(([note, t, db], k) => ({ t, note, db, pan: -0.3 + k * 0.15 })) },
  { ins: "kit", notes: [{ t: 0, note: "chimes", db: -11, pan: 0.3 }, { t: 0.18, note: "tri", db: -13 }] },
  B({ wave: "sine", f0: 2093, attack: 0.002, hold: 0.03, decay: 0.3, db: -17 }) ] }));
add("power_up", sound("power_up", { seconds: 1.1, target: -15, notes: "square sweep 220 -> 1320 Hz with vibrato and a duty sweep, glock arpeggio climbing with it, chimes", layers: [
  B({ wave: "square", f0: 220, f1: 1320, attack: 0.005, hold: 0.45, decay: 0.25, vibDepth: 0.5, vibRate: 16, duty: 0.5, dutyEnd: 0.2, filter: { mode: "low", from: 2500, to: 7000 }, db: -4 }),
  { ins: "glock", notes: [["C6", 0.08], ["E6", 0.15], ["G6", 0.22], ["C7", 0.29], ["E7", 0.36], ["G7", 0.43]].map(([note, t], k) => ({ t, note, db: -11 + k * 1.4 })) },
  { ins: "kit", notes: [{ t: 0.3, note: "chimes", db: -13 }] } ] }));
add("level_up", sound("level_up", { seconds: 1.8, target: -14, reverb: { rt60: 0.8, wet: 0.25, bright: 6000, dark: 1800, predelay: 0.01 },
  notes: "glock run-up into a big C major hit (marimba + glock + triangle + finger cymbal + cajon + low thump) and a two-note wink", layers: [
  { ins: "glock", notes: [{ t: 0, note: "G6", db: -9 }, { t: 0.09, note: "C7", db: -8 }, { t: 0.18, note: "E7", db: -7 }, { t: 0.3, note: "C7", db: -3 }, { t: 0.305, note: "G7", db: -2 }, { t: 0.31, note: "C8", db: -7 },
    { t: 0.85, note: "E7", db: -9, pan: 0.3 }, { t: 0.93, note: "G7", db: -9, pan: 0.35 }] },
  { ins: "marimba", notes: [{ t: 0.3, note: "C5", db: -2, pan: -0.2 }, { t: 0.304, note: "G5", db: -3 }, { t: 0.308, note: "C6", db: -4, pan: 0.2 }] },
  { ins: "kit", notes: [{ t: 0.3, note: "tri", db: -11 }, { t: 0.3, note: "fing", db: -13, pan: 0.25 }, { t: 0.3, note: "cajon1", db: -8 }, { t: 0.3, note: "chimes", db: -15, pan: -0.3 }] },
  { ins: "thumpLift", notes: [{ t: 0.3, note: "x", db: -4 }] } ] }));

// ---------------- movement and combat ----------------
[[150, 560, 0.3], [165, 600, 0.25], [140, 520, 0.35]].forEach(([a, b, d], i) => add(`jump_${i + 1}`, sound(`jump_${i + 1}`, { seconds: 0.32, target: -17, notes: "square pitch sweep up with a sine body; three shapes for variation", layers: [
  B({ wave: "square", f0: a, f1: b, attack: 0.001, hold: 0.02, decay: 0.16, duty: 0.5, dutyEnd: d }),
  B({ wave: "sine", f0: a * 2, f1: b * 1.2, attack: 0.001, hold: 0.01, decay: 0.1, db: -8 }) ] })));
[["cajon1", 110, 3], ["cajon3", 100, 5], ["cajon1", 122, 8]].forEach(([c, h, seed], i) => add(`hit_${i + 1}`, sound(`hit_${i + 1}`, { seconds: 0.4, target: -16, notes: "cajon slap + filtered noise burst + pitched-down thump + a retro square 'ouch'; three versions", layers: [
  { ins: "kit", notes: [{ t: 0, note: c, db: -2 }] },
  B({ wave: "white", filter: { mode: "low", from: 4000, to: 500 }, attack: 0.0005, hold: 0.005, decay: 0.09, seed, db: -6 }),
  { ins: "thumpHit", notes: [{ t: 0, note: "x", hz: h, db: -3 }] },
  B({ wave: "square", f0: 420 + i * 30, f1: 110, attack: 0.001, hold: 0.01, decay: 0.1, duty: 0.4, db: -12 }) ] })));
add("explosion", sound("explosion", { seconds: 2.4, target: -12.5, reverb: { rt60: 1.4, wet: 0.25, bright: 4000, dark: 1200, predelay: 0.015 },
  notes: "low-passed noise falling 5 kHz -> 250 Hz, crunchy retro noise layer, bass drum, deep thump, crash for debris", layers: [
  B({ wave: "white", filter: { mode: "low", from: 5000, to: 250, res: 0.2 }, attack: 0.002, hold: 0.05, decay: 1.6, seed: 11 }),
  B({ wave: "noise", f0: 1800, f1: 60, attack: 0.002, hold: 0.05, decay: 1.2, bits: 8, decimate: 2, seed: 12, db: -7 }),
  { ins: "kit", notes: [{ t: 0, note: "bdrum", db: -2 }, { t: 0.01, note: "crash", db: -15, send: 0.35 }] },
  { ins: "thumpBoom", notes: [{ t: 0, note: "x", db: 0 }] } ] }));
add("whoosh", sound("whoosh", { seconds: 0.6, target: -18, notes: "band-passed noise sweeping 350 Hz -> 3.8 kHz with a shaker flick", layers: [
  B({ wave: "white", filter: { mode: "band", from: 350, to: 3800, res: 0.55 }, attack: 0.16, hold: 0.03, decay: 0.22, seed: 21 }),
  { ins: "kit", notes: [{ t: 0.1, note: "shake", db: -15 }] } ] }));
[[1700, 210], [1300, 170]].forEach(([a, b], i) => add(`laser_${i + 1}`, sound(`laser_${i + 1}`, { seconds: 0.35, target: -16, notes: "square falling sweep with a sine undertone and a noise click", layers: [
  B({ wave: "square", f0: a, f1: b, attack: 0.001, hold: 0.015, decay: 0.17, duty: 0.25, dutyEnd: 0.5 }),
  B({ wave: "sine", f0: a / 2, f1: b * 0.6, attack: 0.001, hold: 0.01, decay: 0.12, db: -10 }),
  B({ wave: "white", hp: 5000, attack: 0.0005, hold: 0.002, decay: 0.01, db: -12 }) ] })));
[["C6", 0], ["D6", 0.1]].forEach(([n, pan], i) => add(`pop_${i + 1}`, sound(`pop_${i + 1}`, { seconds: 0.3, target: -18, notes: "bubble bloop + rising sine flick + a quiet wood tick", layers: [
  { ins: "bubble", pan, notes: [{ t: 0, note: n }] },
  B({ wave: "sine", f0: 600, f1: 1800, attack: 0.001, hold: 0.005, decay: 0.04, db: -10 }),
  { ins: "kit", notes: [{ t: 0.03, note: "wood", db: -17 }] } ] })));

// ---------------- render ----------------
const rows = [];
for (const [name, p] of SOUNDS) {
  const r = renderProject(p, OUT, { name });
  rows.push({ sound: name, seconds: p.seconds, truePeak: r.metrics.truePeakDbfs, warnings: r.warnings.length });
  if (r.warnings.length) console.log(name, r.warnings);
}
for (const f of readdirSync(OUT)) if (f.endsWith(".report.json")) rmSync(join(OUT, f));
console.table(rows);

// preview reel: every sound in order with 0.45 s gaps, for one-pass listening
const ff = (a) => spawnSync("ffmpeg", ["-hide_banner", "-v", "error", "-y", ...a], { encoding: "utf8" });
const tmp = join(OUT, "_reel"); mkdirSync(tmp, { recursive: true });
ff(["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-t", "0.45", "-c:a", "pcm_s16le", join(tmp, "gap.wav")]);
writeFileSync(join(tmp, "list.txt"), SOUNDS.flatMap(([n]) => [`file '${join(OUT, `${n}.wav`).replace(/\\/g, "/")}'`, `file '${join(tmp, "gap.wav").replace(/\\/g, "/")}'`]).join("\n"));
const r = ff(["-f", "concat", "-safe", "0", "-i", join(tmp, "list.txt"), "-c:a", "pcm_s16le", join(OUT, "_preview_reel.wav")]);
if (r.status !== 0) console.error(r.stderr);
rmSync(tmp, { recursive: true, force: true });
console.log(`\n${SOUNDS.length} sounds in ${OUT}\nreel: ${join(OUT, "_preview_reel.wav")}`);
