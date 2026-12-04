#!/usr/bin/env node
// Player-win stings for a casual mobile game - recorded instruments only (no synthesis layers).
// Shape: quick run-up (~0.3 s) -> one landing hit (the loudest moment) -> bouncy tag -> ringing tail, ~2.3 s.
//   A mallet party  (C major): marimba + xylophone run, chimes sweep cut at the hit, mallets + claps + cajon + piano/pizz low end, bouncing xylo tag
//   B pizz cartoon  (C major): string pizzicato run, tambourine roll cut at the hit, trumpet stab, pickup, bigger final stab, glock sparkle
//   C toy box       (B major): kalimba + vibraphone run (the Kenya kalimba is tuned to B pentatonic), glock + kalimba + vibes hit, glock wink
//   node projects/sfx/build-win.mjs [outDir]
import { mkdirSync, rmSync, readdirSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { newProject } from "../../engine/score.mjs";
import { renderProject } from "../../engine/render.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", ".."), OUT = resolve(process.argv[2] ?? join(ROOT, "deliverables", "sfx"));
mkdirSync(OUT, { recursive: true });
const S = (file, root, cents = 0) => ({ file, root, cents });

// every root below is a measured real pitch (VSCO/VCSL names mostly sit an octave low)
const INS = {
  marimba: { type: "sampler", send: 0.22, rel: 0.3, samples: { G3: S("Marimba_hit_Outrigger_G2_loud_01", "G3", 0), B3: S("Marimba_hit_Outrigger_B2_loud_01", "B3", 3), F4: S("Marimba_hit_Outrigger_F3_loud_01", "F4", 6), C5: S("Marimba_hit_Outrigger_C4_loud_01", "C5", 14), G5: S("Marimba_hit_Outrigger_G4_loud_01", "G5", 6), B5: S("Marimba_hit_Outrigger_B4_loud_01", "B5", -14), F6: S("Marimba_hit_Outrigger_F5_loud_01", "F6", 18) } },
  xylo: { type: "sampler", send: 0.22, rel: 0.25, samples: { C6: S("Xylo_Medium_C5_ff_01_far", "C6", -5), G6: S("Xylo_Medium_G5_ff_01_far", "G6", 17), C7: S("Xylo_Medium_C6_ff_01_far", "C7", -5), G7: S("Xylo_Medium_G6_ff_01_far", "G7", 20) } },
  glock: { type: "sampler", send: 0.28, rel: 0.5, samples: { G5: S("glock_medium_G4", "G5", 9), C6: S("glock_medium_C5", "C6", 12), G6: S("glock_medium_G5", "G6", 12), C7: S("glock_medium_C6", "C7", 16), G7: S("glock_medium_G6", "G7", 15), C8: S("glock_medium_C7", "C8", 24) } },
  piano: { type: "sampler", send: 0.2, rel: 0.5, samples: { A2: S("GPiano_sus_A1_v3_rr1_Player", "A2", 1), C3: S("GPiano_sus_C2_v3_rr1_Player", "C3", 9), "A#3": S("GPiano_sus_A#2_v3_rr1_Player", "A#3", -1), C4: S("GPiano_sus_C3_v3_rr1_Player", "C4", 4), E4: S("GPiano_sus_E3_v3_rr1_Player", "E4", -5) } },
  cello: { type: "sampler", send: 0.2, rel: 0.2, samples: { G2: S("pizzT_G1_v2_RR1", "G2", -8), D3: S("pizzT_D2_v2_RR1", "D3", -27), F3: S("pizzT_F2_v2_RR1", "F3", 11), A3: S("pizzT_A2_v2_RR1", "A3", 16), C4: S("pizzT_C3_v2_RR1", "C4", 2), G4: S("pizzT_G3_v2_RR1", "G4", -22) } },
  pizz: { type: "sampler", send: 0.25, rel: 0.2, samples: { A4: S("VlnEns_Pizz_A3_v2_rr1", "A4", 1), C5: S("VlnEns_Pizz_C4_v2_rr1", "C5", -5), E5: S("VlnEns_Pizz_E4_v2_rr1", "E5", -5), G5: S("VlnEns_Pizz_G4_v2_rr1", "G5", 6), D6: S("VlnEns_Pizz_D5_v2_rr1", "D6", -6) } },
  trumpet: { type: "sampler", send: 0.25, rel: 0.15, samples: { G4: S("Sum_SHTrumpet_stac_G3_v3_rr1", "G4", 6), "A#4": S("Sum_SHTrumpet_stac_A#3_v3_rr1", "A#4", -1), D5: S("Sum_SHTrumpet_stac_D4_v3_rr1", "D5", -6), F5: S("Sum_SHTrumpet_stac_F4_v3_rr1", "F5", -7), A5: S("Sum_SHTrumpet_stac_A4_v3_rr1", "A5", -14), C6: S("Sum_SHTrumpet_stac_C5_v3_rr1", "C6", -5) } },
  kalimba: { type: "sampler", send: 0.25, rel: 0.4, samples: { B3: S("Mbira6_Normal_MainSpirit_B2_k8_vl3_rr2", "B3", -7), "C#4": S("Mbira6_Normal_MainSpirit_C#3_k7_vl3_rr2", "C#4", 18), "D#4": S("Mbira6_Normal_MainSpirit_D#3_k9_vl3_rr2", "D#4", -12),
    "F#4": S("Mbira6_Normal_MainSpirit_F#3_k10_vl3_rr2", "F#4", 5), "G#4": S("Mbira6_Normal_MainSpirit_G#3_k4_vl3_rr2", "G#4", 24), B4: S("Mbira6_Normal_MainSpirit_B3_k12_vl3_rr2", "B4", 18), "C#5": S("Mbira6_Normal_MainSpirit_C#4_k2_vl3_rr2", "C#5", 21),
    "D#5": S("Mbira6_Normal_MainSpirit_D#4_k13_vl3_rr2", "D#5", 27), "F#5": S("Mbira6_Normal_MainSpirit_F#4_k14_vl3_rr2", "F#5", 35) } },
  vibes: { type: "sampler", send: 0.3, rel: 0.6, samples: { B4: S("Vibes_soft_B3_v1_rr1_Main", "B4", 3), D5: S("Vibes_soft_D4_v1_rr1_Main", "D5", -6), F5: S("Vibes_soft_F4_v1_rr1_Main", "F5", -7), A5: S("Vibes_soft_A4_v1_rr1_Main", "A5", -14), C6: S("Vibes_soft_C5_v1_rr1_Main", "C6", -5), E6: S("Vibes_soft_E5_v1_rr1_Main", "E6", 19) } },
  perc: { type: "kit", send: 0.15, sounds: { clap2: { file: "Clap_rr2" }, clap3: { file: "Clap_rr3" }, cajon: { file: "Cajon_hit1_f_rr1" }, tri: { file: "triangle1_hit_mp" }, tambHit: { file: "Tamb1_Hit_v2_rr1_Mid" },
    tambShake: { file: "Tamb1_Shake_rr1_Mid" }, tambRoll: { file: "Tamb1_Roll_v2_rr1_Mid" }, chimes: { file: "windchimes_fastAsc1" }, fing: { file: "Fing_Cymb" }, shakeUp: { file: "Mid_ShakerHighFaster_Up_rr1" }, shakeDown: { file: "Mid_ShakerHighFaster_Down_rr1" } } },
};

function sting(name, { seconds = 2.3, target = -13, layers, notes }) {
  const p = newProject({ name, bpm: 120, loop: false });
  Object.assign(p, { seconds, fade: 0.6, loopTail: 0, notes, feel: { ms: 0, db: 0 }, glue: null, delay: null,
    reverb: { rt60: 0.75, wet: 0.24, bright: 6500, dark: 1800, darkTime: 0.3, predelay: 0.01, hp: 160 },
    master: { norm: "momentary", target, ceiling: -1, highpass: 45, treble: 0.5, trebleHz: 8000, ogg: 6 } });
  const used = new Set(layers.map((l) => l.ins));
  p.instruments = Object.fromEntries(Object.entries(INS).filter(([k]) => used.has(k)));
  p.tracks = layers.map((l, i) => ({ id: `${l.ins}${i}`, name: l.ins, instrument: l.ins, gain: l.gain ?? 0, pan: l.pan ?? 0, fx: l.fx ?? {}, notes: l.notes }));
  return p;
}
const N = (t, note, db = 0, extra = {}) => ({ t, note, db, ...extra });

// ---------- A: mallet party (C major) ----------
const HIT_A = 0.32;
const A = sting("win_A_mallet_party", { notes: "marimba+xylo run C5 E5 G5 B5 -> C major hit on 0.32 s -> xylo bounce -> glock wink", layers: [
  // run-up: four 75 ms steps, each a little louder, xylophone an octave above
  { ins: "marimba", notes: [N(0, "C5", -12, { pan: -0.2 }), N(0.075, "E5", -10, { pan: -0.1 }), N(0.15, "G5", -8), N(0.225, "B5", -6, { pan: 0.1 })] },
  { ins: "xylo", notes: [N(0.004, "C6", -16, { pan: 0.25 }), N(0.079, "E6", -14, { pan: 0.2 }), N(0.154, "G6", -12, { pan: 0.15 }), N(0.229, "B6", -10, { pan: 0.1 })] },
  // chimes sweep peaks ~0.3 s in: start just after 0 and cut exactly at the hit
  { ins: "perc", notes: [N(0.02, "chimes", -15, { pan: 0.35, dur: HIT_A - 0.02, rel: 0.04 }), N(0.15, "shakeUp", -17, { pan: -0.3 })] },
  // the hit: everything lands together, chord rolled a few ms, low parts a touch late for weight
  { ins: "marimba", notes: [N(HIT_A, "C5", -2, { pan: -0.2 }), N(HIT_A + 0.004, "G5", -3), N(HIT_A + 0.008, "C6", -4, { pan: 0.2 })] },
  { ins: "xylo", notes: [N(HIT_A + 0.002, "G6", -6, { pan: 0.25 }), N(HIT_A + 0.006, "C7", -4, { pan: -0.1 })] },
  { ins: "glock", notes: [N(HIT_A + 0.003, "C7", -7, { pan: -0.25 }), N(HIT_A + 0.007, "E7", -8, { pan: 0.25 }), N(HIT_A + 0.011, "G7", -6)] },
  { ins: "piano", notes: [N(HIT_A + 0.006, "C3", -6, { dur: 1.2, rel: 0.5 }), N(HIT_A + 0.01, "C4", -10, { dur: 1.2, rel: 0.5 })] },
  { ins: "cello", notes: [N(HIT_A + 0.008, "C4", -8)] },
  { ins: "perc", notes: [N(HIT_A, "cajon", -4), N(HIT_A + 0.003, "clap2", -7, { pan: -0.15 }), N(HIT_A + 0.011, "clap3", -8, { pan: 0.2 }), N(HIT_A, "tambHit", -11, { pan: 0.3 }), N(HIT_A + 0.002, "tri", -12), N(HIT_A, "shakeDown", -15, { pan: 0.35 })] },
  // bouncing-ball tag: repeats arrive sooner and softer
  { ins: "xylo", notes: [N(0.62, "C7", -9, { pan: 0.3 }), N(0.81, "C7", -12, { pan: 0.3 }), N(0.95, "C7", -15, { pan: 0.3 }), N(1.05, "C7", -18, { pan: 0.3 })] },
  // wink: two little glock notes like a grin
  { ins: "glock", notes: [N(1.22, "E7", -10, { pan: -0.2 }), N(1.29, "G7", -9, { pan: -0.15 })] } ] });

// ---------- B: pizzicato cartoon (C major) ----------
const HIT_B = 0.3, FINAL_B = 0.8;
const B = sting("win_B_pizz_cartoon", { seconds: 2.4, notes: "pizz run C5 E5 G5 with tambourine roll -> trumpet stab 0.30 -> pizz pickup -> bigger final stab 0.80 -> glock sparkle", layers: [
  { ins: "pizz", notes: [N(0, "C5", -9, { pan: -0.2 }), N(0.09, "E5", -8), N(0.18, "G5", -7, { pan: 0.2 })] },
  { ins: "cello", notes: [N(0.01, "C4", -14), N(0.19, "G4", -13)] },
  // tambourine roll swells to ~0.35 s: cut at the first stab
  { ins: "perc", notes: [N(0, "tambRoll", -17, { pan: 0.3, dur: HIT_B, rel: 0.03 })] },
  // first stab, ~3 dB under the final one
  { ins: "trumpet", notes: [N(HIT_B, "C5", -7, { pan: -0.15 }), N(HIT_B + 0.004, "E5", -8), N(HIT_B + 0.008, "G5", -7, { pan: 0.15 })] },
  { ins: "pizz", notes: [N(HIT_B + 0.003, "C5", -6, { pan: -0.25 }), N(HIT_B + 0.006, "G5", -6, { pan: 0.25 })] },
  { ins: "cello", notes: [N(HIT_B + 0.01, "C3", -6)] },
  { ins: "perc", notes: [N(HIT_B, "clap2", -9, { pan: -0.15 }), N(HIT_B + 0.008, "clap3", -10, { pan: 0.2 }), N(HIT_B, "tri", -14)] },
  // pickup into the final stab
  { ins: "pizz", notes: [N(0.6, "G5", -10, { pan: 0.2 }), N(0.665, "A5", -11, { pan: 0.1 }), N(0.73, "B5", -10)] },
  // final stab: the loudest moment
  { ins: "trumpet", notes: [N(FINAL_B, "E5", -4, { pan: -0.2 }), N(FINAL_B + 0.004, "G5", -4), N(FINAL_B + 0.008, "C6", -3, { pan: 0.2 })] },
  { ins: "pizz", notes: [N(FINAL_B + 0.003, "E5", -4, { pan: -0.3 }), N(FINAL_B + 0.006, "C5", -5), N(FINAL_B + 0.009, "C6", -6, { pan: 0.3 })] },
  { ins: "cello", notes: [N(FINAL_B + 0.01, "C3", -3), N(FINAL_B + 0.014, "G3", -9)] },
  { ins: "piano", notes: [N(FINAL_B + 0.008, "C3", -8, { dur: 1.0, rel: 0.5 })] },
  { ins: "glock", notes: [N(FINAL_B + 0.004, "C7", -6, { pan: 0.25 }), N(FINAL_B + 0.008, "G7", -7, { pan: -0.2 }), N(FINAL_B + 0.012, "C8", -11)] },
  { ins: "perc", notes: [N(FINAL_B, "cajon", -5), N(FINAL_B + 0.003, "clap2", -7, { pan: -0.15 }), N(FINAL_B + 0.011, "clap3", -8, { pan: 0.2 }), N(FINAL_B, "tambHit", -9, { pan: 0.3 }), N(FINAL_B + 0.002, "tri", -11), N(FINAL_B, "fing", -14, { pan: -0.3 })] },
  // sparkle
  { ins: "glock", notes: [N(1.15, "E7", -11, { pan: 0.3 }), N(1.22, "G7", -11, { pan: 0.35 }), N(1.29, "C8", -13, { pan: 0.4 })] } ] });

// ---------- C: toy box (B major) ----------
const HIT_C = 0.32;
const C = sting("win_C_toy_box", { notes: "kalimba + vibes run F#4 G#4 B4 C#5 -> B major hit on 0.32 s -> kalimba answer -> glock wink", layers: [
  { ins: "kalimba", notes: [N(0, "F#4", -12, { pan: -0.3 }), N(0.075, "G#4", -10, { pan: -0.1 }), N(0.15, "B4", -8, { pan: 0.1 }), N(0.225, "C#5", -6, { pan: 0.3 })] },
  { ins: "vibes", notes: [N(0.005, "F#5", -16, { pan: 0.3 }), N(0.08, "G#5", -14, { pan: 0.1 }), N(0.155, "B5", -12, { pan: -0.1 }), N(0.23, "C#6", -10, { pan: -0.3 })] },
  { ins: "perc", notes: [N(0.02, "chimes", -15, { pan: -0.35, dur: HIT_C - 0.02, rel: 0.04 }), N(0.12, "shakeUp", -17, { pan: 0.3 })] },
  // hit: D#5 on top of a B add9 chord
  { ins: "kalimba", notes: [N(HIT_C, "D#5", -1), N(HIT_C + 0.006, "B4", -7, { pan: -0.3 }), N(HIT_C + 0.011, "F#5", -8, { pan: 0.3 }), N(HIT_C + 0.016, "C#5", -10, { pan: 0.15 })] },
  { ins: "glock", notes: [N(HIT_C + 0.003, "B6", -6, { pan: -0.2 }), N(HIT_C + 0.007, "D#7", -8, { pan: 0.2 }), N(HIT_C + 0.011, "F#7", -7)] },
  { ins: "vibes", notes: [N(HIT_C + 0.004, "B5", -8, { pan: -0.25 }), N(HIT_C + 0.008, "D#6", -9, { pan: 0.25 })] },
  { ins: "piano", notes: [N(HIT_C + 0.006, "B2", -6, { dur: 1.2, rel: 0.5 }), N(HIT_C + 0.01, "B3", -10, { dur: 1.2, rel: 0.5 })] },
  { ins: "perc", notes: [N(HIT_C, "cajon", -4), N(HIT_C + 0.003, "clap2", -8, { pan: -0.15 }), N(HIT_C + 0.009, "clap3", -9, { pan: 0.2 }), N(HIT_C, "tambHit", -12, { pan: 0.3 }), N(HIT_C + 0.002, "tri", -13), N(HIT_C, "shakeDown", -15, { pan: -0.35 })] },
  // answer: the run turned upside down, softer
  { ins: "kalimba", notes: [N(0.66, "F#5", -10, { pan: 0.35 }), N(0.735, "D#5", -12, { pan: 0.25 }), N(0.81, "B4", -13, { pan: 0.15 })] },
  { ins: "glock", notes: [N(1.0, "F#7", -10, { pan: -0.2 }), N(1.07, "B7", -9, { pan: -0.15 })] } ] });

const rows = [];
for (const p of [A, B, C]) {
  const r = renderProject(p, OUT, { name: p.name });
  rows.push({ sting: p.name, seconds: p.seconds, truePeak: r.metrics.truePeakDbfs, warnings: r.warnings.length });
  if (r.warnings.length) console.log(p.name, r.warnings);
}
for (const f of readdirSync(OUT)) if (f.endsWith(".report.json")) rmSync(join(OUT, f));
console.table(rows);
