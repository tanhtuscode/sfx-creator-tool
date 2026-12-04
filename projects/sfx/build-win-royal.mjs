#!/usr/bin/env node
// Player-win stings in the casual-mobile woodwind style measured from Royal Match track 6 (G major, woodwind "oom-pah",
// glockenspiel doubling, pizzicato bass, light percussion). Recorded instruments only; no synthesis, no xylophone,
// no vibraphone, no tenor sax.
//   W1 woodwind fanfare : flute+clarinet arpeggio run (glock doubling) -> full woodwind G major hit -> bassoon "bum-bum" -> piccolo wink
//   W2 oom-pah finish   : one quick oom-pah bar (bassoon/pizz on the beat, woodwind chords off the beat, flute tune) -> hit -> tag
//   node projects/sfx/build-win-royal.mjs [outDir]
import { mkdirSync, rmSync, readdirSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { newProject } from "../../engine/score.mjs";
import { renderProject } from "../../engine/render.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", ".."), OUT = resolve(process.argv[2] ?? join(ROOT, "deliverables", "sfx"));
mkdirSync(OUT, { recursive: true });
const S = (file, root, cents = 0) => ({ file, root, cents });

// measured real pitches (VSCO woodwind names sit one octave low)
const INS = {
  flute: { type: "sampler", send: 0.28, rel: 0.12, samples: { A4: S("LDFlute_stac_A3_v2_rr1", "A4", 1), C5: S("LDFlute_stac_C4_v2_rr1", "C5", -5), E5: S("LDFlute_stac_E4_v2_rr1", "E5", -5), A5: S("LDFlute_stac_A4_v2_rr1", "A5", 17), C6: S("LDFlute_stac_C5_v2_rr1", "C6", -5) } },
  clarinet: { type: "sampler", send: 0.25, rel: 0.1, samples: { F4: S("DCClar_stac_F3_v3_rr1_sum", "F4", -32), "A#4": S("DCClar_stac_A#3_v3_rr1_sum", "A#4", -17), D5: S("DCClar_stac_D4_v3_rr1_sum", "D5", -27), F5: S("DCClar_stac_F4_v3_rr1_sum", "F5", -7) } },
  oboe: { type: "sampler", send: 0.25, rel: 0.1, samples: { D4: S("Oboe_Stacc_D3_v2_rr1_Main", "D4", 2), F4: S("Oboe_Stacc_F3_v2_rr1_Main", "F4", -1), "A#4": S("Oboe_Stacc_A#3_v2_rr1_Main", "A#4", 7), D5: S("Oboe_Stacc_D4_v2_rr1_Main", "D5", -6), F5: S("Oboe_Stacc_F4_v2_rr1_Main", "F5", 1), "A#5": S("Oboe_Stacc_A#4_v2_rr1_Main", "A#5", -1) } },
  bassoon: { type: "sampler", send: 0.2, rel: 0.1, samples: { C3: S("PSBassoon_C2_v2_rr1", "C3", 0), "D#3": S("PSBassoon_D#2_v2_rr1", "D#3", 3), E3: S("PSBassoon_E2_v2_rr1", "E3", -5), G3: S("PSBassoon_G2_v2_rr1", "G3", -1), A3: S("PSBassoon_A2_v2_rr1", "A3", 1), C4: S("PSBassoon_C3_v2_rr1", "C4", -5), E4: S("PSBassoon_E3_v2_rr1", "E4", -5), G4: S("PSBassoon_G3_v2_rr1", "G4", 6) } },
  piccolo: { type: "sampler", send: 0.3, rel: 0.1, samples: { "A#5": S("piccolo_A#4_staccato1", "A#5", 16), G6: S("piccolo_G5_staccato1", "G6", -22), "A#6": S("piccolo_A#5_staccato1", "A#6", -17) } },
  glock: { type: "sampler", send: 0.3, rel: 0.5, samples: { G5: S("glock_medium_G4", "G5", 9), C6: S("glock_medium_C5", "C6", 12), G6: S("glock_medium_G5", "G6", 12), C7: S("glock_medium_C6", "C7", 16), G7: S("glock_medium_G6", "G7", 15), C8: S("glock_medium_C7", "C8", 24) } },
  horn: { type: "sampler", send: 0.3, rel: 0.2, samples: { "A#2": S("MOHorn_stac_A#1_v3_rr1", "A#2", -1), A3: S("MOHorn_stac_A2_v3_rr1", "A3", -6), C4: S("MOHorn_stac_C3_v3_rr1", "C4", 4) } },
  pizz: { type: "sampler", send: 0.25, rel: 0.2, samples: { A4: S("VlnEns_Pizz_A3_v2_rr1", "A4", 1), C5: S("VlnEns_Pizz_C4_v2_rr1", "C5", -5), E5: S("VlnEns_Pizz_E4_v2_rr1", "E5", -5), G5: S("VlnEns_Pizz_G4_v2_rr1", "G5", 6), D6: S("VlnEns_Pizz_D5_v2_rr1", "D6", -6) } },
  cello: { type: "sampler", send: 0.2, rel: 0.2, samples: { G2: S("pizzT_G1_v2_RR1", "G2", -8), D3: S("pizzT_D2_v2_RR1", "D3", -27), F3: S("pizzT_F2_v2_RR1", "F3", 11), A3: S("pizzT_A2_v2_RR1", "A3", 16), C4: S("pizzT_C3_v2_RR1", "C4", 2), G4: S("pizzT_G3_v2_RR1", "G4", -22) } },
  piano: { type: "sampler", send: 0.2, rel: 0.5, samples: { A2: S("GPiano_sus_A1_v3_rr1_Player", "A2", 1), C3: S("GPiano_sus_C2_v3_rr1_Player", "C3", 9), "A#3": S("GPiano_sus_A#2_v3_rr1_Player", "A#3", -1) } },
  perc: { type: "kit", send: 0.15, sounds: { tambHit: { file: "Tamb1_Hit_v2_rr1_Mid" }, tambShake: { file: "Tamb1_Shake_rr1_Mid" }, tambRoll: { file: "Tamb1_Roll_v2_rr1_Mid" }, tri: { file: "triangle1_hit_mp" },
    crash: { file: "crash_hit_ff_tight" }, fing: { file: "Fing_Cymb" }, chimes: { file: "windchimes_fastAsc1" }, shake: { file: "Mid_ShakerHighFaster_Up_rr1" }, shakeD: { file: "Mid_ShakerHighFaster_Down_rr1" } } },
};

function sting(name, { seconds = 2.4, target = -13, layers, notes }) {
  const p = newProject({ name, bpm: 114, loop: false });
  Object.assign(p, { seconds, fade: 0.6, loopTail: 0, notes, feel: { ms: 0, db: 0 }, glue: null, delay: null,
    reverb: { rt60: 0.9, wet: 0.24, bright: 5500, dark: 1600, darkTime: 0.3, predelay: 0.012, hp: 180 },
    master: { norm: "momentary", target, ceiling: -1, highpass: 45, treble: 0, ogg: 6 } });
  const used = new Set(layers.map((l) => l.ins));
  p.instruments = Object.fromEntries(Object.entries(INS).filter(([k]) => used.has(k)));
  p.tracks = layers.map((l, i) => ({ id: `${l.ins}${i}`, name: l.ins, instrument: l.ins, gain: l.gain ?? 0, pan: l.pan ?? 0, depth: l.depth ?? 0, fx: l.fx ?? {}, notes: l.notes }));
  return p;
}
const N = (t, note, db = 0, extra = {}) => ({ t, note, db, ...extra });

// ---------- W1: woodwind fanfare (G major) ----------
const H1 = 0.3;
const W1 = sting("win_W1_woodwind_fanfare", { notes: "flute+clarinet G4-B4-D5-F#5 run with glock two octaves up -> G major woodwind hit 0.30 s -> bassoon G-D 'bum-bum' -> piccolo + glock wink", layers: [
  // run-up: arpeggio climbing in 70 ms steps, each a little louder, flute and clarinet in unison, glock doubling 2 octaves up
  { ins: "flute", pan: 0.1, notes: [N(0, "G4", -12), N(0.07, "B4", -10), N(0.14, "D5", -8), N(0.21, "F#5", -6)] },
  { ins: "clarinet", pan: -0.1, notes: [N(0.004, "G4", -14), N(0.074, "B4", -12), N(0.144, "D5", -10), N(0.214, "F#5", -8)] },
  { ins: "glock", depth: 0.2, notes: [N(0.006, "G6", -18), N(0.076, "B6", -16), N(0.146, "D7", -14), N(0.216, "F#7", -12)] },
  { ins: "perc", notes: [N(0, "tambRoll", -20, { pan: 0.3, dur: H1, rel: 0.03 })] },
  // the hit: full woodwind section on a G major chord, rolled a few ms, low parts slightly late for weight
  { ins: "flute", pan: 0.15, notes: [N(H1, "D6", -2), N(H1 + 0.004, "B5", -5)] },
  { ins: "oboe", pan: 0.25, notes: [N(H1 + 0.003, "G5", -6)] },
  { ins: "clarinet", pan: -0.15, notes: [N(H1 + 0.005, "D5", -5), N(H1 + 0.008, "B4", -7)] },
  { ins: "bassoon", notes: [N(H1 + 0.008, "G3", -3), N(H1 + 0.012, "D4", -7)] },
  { ins: "horn", depth: 0.3, notes: [N(H1 + 0.01, "G3", -11, { pan: -0.2 }), N(H1 + 0.014, "B3", -12, { pan: 0.2 })] },
  { ins: "cello", notes: [N(H1 + 0.01, "G2", -5)] },
  { ins: "piano", depth: 0.2, notes: [N(H1 + 0.008, "G2", -10, { dur: 1.1, rel: 0.5 })] },
  { ins: "glock", depth: 0.15, notes: [N(H1 + 0.004, "G6", -7, { pan: -0.2 }), N(H1 + 0.008, "B6", -8, { pan: 0.2 }), N(H1 + 0.012, "D7", -7)] },
  { ins: "perc", notes: [N(H1, "crash", -15, { pan: 0.15 }), N(H1, "tambHit", -11, { pan: 0.3 }), N(H1 + 0.002, "tri", -13), N(H1, "fing", -16, { pan: -0.3 })] },
  // tag: bassoon "bum-bum" (the oom-pah bass), answered by a woodwind afterbeat chord
  { ins: "bassoon", notes: [N(0.66, "G3", -6), N(0.8, "D3", -7)] },
  { ins: "clarinet", pan: -0.1, notes: [N(0.73, "B4", -11), N(0.87, "D5", -11)] },
  { ins: "flute", pan: 0.1, notes: [N(0.733, "D5", -12), N(0.873, "G5", -12)] },
  // wink: piccolo + glock two little high notes
  { ins: "piccolo", pan: 0.3, notes: [N(1.02, "G6", -10), N(1.09, "B6", -9)] },
  { ins: "glock", depth: 0.2, notes: [N(1.022, "G7", -13, { pan: 0.35 }), N(1.092, "B6", -14, { note: "B6", pan: 0.35 })] } ] });

// ---------- W2: oom-pah finish (G major) ----------
// a quick oom-pah bar at double feel (8th = 0.13 s): bass on the beat, chord off the beat, flute tune on top, landing on a hit
const E8 = 0.13, H2 = E8 * 4; // hit on the 5th eighth (0.52 s)
const W2 = sting("win_W2_oompah_finish", { seconds: 2.6, notes: "oom-pah pickup (bassoon+cello pizz on beats, clarinet/oboe chords off beats, flute climbing D5-E5-F#5) -> hit 0.52 s -> pizz bounce -> glock wink", layers: [
  // oom (bass on the beat) and pah (chord off the beat), two beats
  { ins: "bassoon", notes: [N(0, "G3", -7), N(E8 * 2, "D3", -7)] },
  { ins: "cello", notes: [N(0.004, "G2", -10), N(E8 * 2 + 0.004, "D3", -10)] },
  { ins: "clarinet", pan: -0.15, notes: [N(E8, "B4", -13), N(E8 * 3, "C5", -12)] },
  { ins: "oboe", pan: 0.2, notes: [N(E8 + 0.004, "D5", -15), N(E8 * 3 + 0.004, "F#4", -14, { note: "F#4" })] },
  // flute pickup climbing into the hit
  { ins: "flute", pan: 0.1, notes: [N(E8 * 1.5, "D5", -10), N(E8 * 2.5, "E5", -8), N(E8 * 3.5, "F#5", -6)] },
  { ins: "perc", notes: [N(E8, "shake", -19, { pan: -0.3 }), N(E8 * 3, "shake", -18, { pan: -0.3 }), N(E8 * 3.2, "tambRoll", -22, { pan: 0.3, dur: H2 - E8 * 3.2, rel: 0.02 })] },
  // the hit: G major, flute on top, glock doubling, low pizz + bassoon + piano for phones
  { ins: "flute", pan: 0.15, notes: [N(H2, "G5", -2), N(H2 + 0.004, "D6", -6)] },
  { ins: "oboe", pan: 0.25, notes: [N(H2 + 0.004, "B5", -7, { note: "B5" })] },
  { ins: "clarinet", pan: -0.15, notes: [N(H2 + 0.006, "D5", -5), N(H2 + 0.009, "G4", -8)] },
  { ins: "bassoon", notes: [N(H2 + 0.008, "G3", -3), N(H2 + 0.012, "B3", -8, { note: "B3" })] },
  { ins: "pizz", pan: -0.25, notes: [N(H2 + 0.005, "G5", -6), N(H2 + 0.009, "D6", -8)] },
  { ins: "cello", notes: [N(H2 + 0.01, "G2", -4)] },
  { ins: "piano", depth: 0.2, notes: [N(H2 + 0.008, "G2", -10, { dur: 1.1, rel: 0.5 })] },
  { ins: "glock", depth: 0.15, notes: [N(H2 + 0.004, "G6", -7, { pan: -0.2 }), N(H2 + 0.008, "D7", -8, { pan: 0.2 }), N(H2 + 0.012, "G7", -9)] },
  { ins: "perc", notes: [N(H2, "crash", -15), N(H2, "tambHit", -11, { pan: 0.3 }), N(H2 + 0.002, "tri", -13)] },
  // tag: pizzicato bounce on D6, arriving sooner and softer
  { ins: "pizz", pan: 0.3, notes: [N(0.86, "D6", -10), N(1.03, "D6", -13), N(1.16, "D6", -16), N(1.25, "D6", -19)] },
  { ins: "glock", depth: 0.2, notes: [N(1.4, "B6", -11, { pan: -0.25 }), N(1.47, "D7", -10, { pan: -0.2 })] } ] });

const rows = [];
for (const p of [W1, W2]) {
  const r = renderProject(p, OUT, { name: p.name });
  rows.push({ sting: p.name, seconds: p.seconds, truePeak: r.metrics.truePeakDbfs, warnings: r.warnings.length });
  if (r.warnings.length) console.log(p.name, r.warnings);
}
for (const f of readdirSync(OUT)) if (f.endsWith(".report.json")) rmSync(join(OUT, f));
console.table(rows);
