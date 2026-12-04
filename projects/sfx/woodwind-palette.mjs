// Shared casual-mobile woodwind palette (style measured from Royal Match track 6): recorded instruments only.
// Roots are measured real pitches. `lag` (ms) starts slow-speaking instruments early by about half their measured
// onset-to-loudest time, so a chord's body lands with the instant percussion instead of 50-150 ms after it:
//   flute 75-105 ms -> -40, clarinet 40-50 -> -22, oboe 105-160 -> -60, bassoon 85-155 -> -55, piccolo 55 -> -25,
//   pizzicato 50 -> -20, cello pizz 50 -> -20, glockenspiel / tambourine / triangle ~5 -> 0.
// Notes are placed in seconds; T0 shifts every sound so the earliest (most compensated) note starts near 0.
import { newProject } from "../../engine/score.mjs";

const S = (file, root, cents = 0) => ({ file, root, cents });
export const T0 = 0.06;

export const INS = {
  flute: { type: "sampler", lag: -40, send: 0.28, rel: 0.12, samples: { A4: S("LDFlute_stac_A3_v2_rr1", "A4", 1), C5: S("LDFlute_stac_C4_v2_rr1", "C5", -5), E5: S("LDFlute_stac_E4_v2_rr1", "E5", -5), A5: S("LDFlute_stac_A4_v2_rr1", "A5", 17), C6: S("LDFlute_stac_C5_v2_rr1", "C6", -5) } },
  clarinet: { type: "sampler", lag: -22, send: 0.25, rel: 0.1, samples: { F4: S("DCClar_stac_F3_v3_rr1_sum", "F4", -32), "A#4": S("DCClar_stac_A#3_v3_rr1_sum", "A#4", -17), D5: S("DCClar_stac_D4_v3_rr1_sum", "D5", -27), F5: S("DCClar_stac_F4_v3_rr1_sum", "F5", -7) } },
  oboe: { type: "sampler", lag: -60, send: 0.25, rel: 0.1, samples: { D4: S("Oboe_Stacc_D3_v2_rr1_Main", "D4", 2), F4: S("Oboe_Stacc_F3_v2_rr1_Main", "F4", -1), "A#4": S("Oboe_Stacc_A#3_v2_rr1_Main", "A#4", 7), D5: S("Oboe_Stacc_D4_v2_rr1_Main", "D5", -6), F5: S("Oboe_Stacc_F4_v2_rr1_Main", "F5", 1), "A#5": S("Oboe_Stacc_A#4_v2_rr1_Main", "A#5", -1) } },
  bassoon: { type: "sampler", lag: -55, send: 0.2, rel: 0.1, samples: { C3: S("PSBassoon_C2_v2_rr1", "C3", 0), "D#3": S("PSBassoon_D#2_v2_rr1", "D#3", 3), E3: S("PSBassoon_E2_v2_rr1", "E3", -5), G3: S("PSBassoon_G2_v2_rr1", "G3", -1), A3: S("PSBassoon_A2_v2_rr1", "A3", 1), C4: S("PSBassoon_C3_v2_rr1", "C4", -5), E4: S("PSBassoon_E3_v2_rr1", "E4", -5), G4: S("PSBassoon_G3_v2_rr1", "G4", 6) } },
  piccolo: { type: "sampler", lag: -25, send: 0.3, rel: 0.1, samples: { "A#5": S("piccolo_A#4_staccato1", "A#5", 16), G6: S("piccolo_G5_staccato1", "G6", -22), "A#6": S("piccolo_A#5_staccato1", "A#6", -17) } },
  glock: { type: "sampler", send: 0.3, rel: 0.5, samples: { G5: S("glock_medium_G4", "G5", 9), C6: S("glock_medium_C5", "C6", 12), G6: S("glock_medium_G5", "G6", 12), C7: S("glock_medium_C6", "C7", 16), G7: S("glock_medium_G6", "G7", 15), C8: S("glock_medium_C7", "C8", 24) } },
  horn: { type: "sampler", lag: -30, send: 0.3, rel: 0.2, samples: { "A#2": S("MOHorn_stac_A#1_v3_rr1", "A#2", -1), A3: S("MOHorn_stac_A2_v3_rr1", "A3", -6), C4: S("MOHorn_stac_C3_v3_rr1", "C4", 4) } },
  pizz: { type: "sampler", lag: -20, send: 0.25, rel: 0.2, samples: { A4: S("VlnEns_Pizz_A3_v2_rr1", "A4", 1), C5: S("VlnEns_Pizz_C4_v2_rr1", "C5", -5), E5: S("VlnEns_Pizz_E4_v2_rr1", "E5", -5), G5: S("VlnEns_Pizz_G4_v2_rr1", "G5", 6), D6: S("VlnEns_Pizz_D5_v2_rr1", "D6", -6) } },
  cello: { type: "sampler", lag: -20, send: 0.2, rel: 0.2, samples: { G2: S("pizzT_G1_v2_RR1", "G2", -8), D3: S("pizzT_D2_v2_RR1", "D3", -27), F3: S("pizzT_F2_v2_RR1", "F3", 11), A3: S("pizzT_A2_v2_RR1", "A3", 16), C4: S("pizzT_C3_v2_RR1", "C4", 2), G4: S("pizzT_G3_v2_RR1", "G4", -22) } },
  piano: { type: "sampler", send: 0.2, rel: 0.5, samples: { A2: S("GPiano_sus_A1_v3_rr1_Player", "A2", 1), C3: S("GPiano_sus_C2_v3_rr1_Player", "C3", 9), "A#3": S("GPiano_sus_A#2_v3_rr1_Player", "A#3", -1) } },
  perc: { type: "kit", send: 0.15, sounds: { tambHit: { file: "Tamb1_Hit_v2_rr1_Mid" }, tambShake: { file: "Tamb1_Shake_rr1_Mid" }, tambRoll: { file: "Tamb1_Roll_v2_rr1_Mid" }, tri: { file: "triangle1_hit_mp" },
    crash: { file: "crash_hit_ff_tight" }, fing: { file: "Fing_Cymb" }, chimes: { file: "windchimes_fastAsc1" }, shake: { file: "Mid_ShakerHighFaster_Up_rr1" }, shakeD: { file: "Mid_ShakerHighFaster_Down_rr1" }, bdrum: { file: "bdrum_fff_1" } } },
};

// a short sound as a project: layers of { ins, notes, pan?, depth?, gain? }; target = loudest-moment loudness
export function sting(name, { seconds = 2.4, target = -13, layers, notes, bpm = 114 }) {
  const p = newProject({ name, bpm, loop: false });
  Object.assign(p, { seconds, fade: 0.6, loopTail: 0, notes, feel: { ms: 0, db: 0 }, glue: null, delay: null,
    reverb: { rt60: 0.9, wet: 0.24, bright: 5500, dark: 1600, darkTime: 0.3, predelay: 0.012, hp: 180 },
    master: { norm: "momentary", target, ceiling: -1, highpass: 45, treble: 0, ogg: 6 } });
  const used = new Set(layers.map((l) => l.ins));
  p.instruments = Object.fromEntries(Object.entries(INS).filter(([k]) => used.has(k)));
  p.tracks = layers.map((l, i) => ({ id: `${l.ins}${i}`, name: l.ins, instrument: l.ins, gain: l.gain ?? 0, pan: l.pan ?? 0, depth: l.depth ?? 0, fx: l.fx ?? {}, notes: l.notes }));
  return p;
}
// note at time t (+T0), with level db and extras (pan, dur, rel, send...)
export const N = (t, note, db = 0, extra = {}) => ({ t: t + T0, note, db, ...extra });
