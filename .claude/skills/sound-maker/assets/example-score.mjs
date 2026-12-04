// Example score: "Leaf Pop", a 1.5 s studio logo sting (warm, organic, quick and punchy, Supercell-short).
// Copy this file next to the project, rename it, and edit. Render with:
//   node ~/.claude/skills/sound-maker/scripts/render.mjs <this file> <outDir>
//
// Shape: lightning kalimba run-up (0-0.3 s) with a wind-chime sweep cut exactly at the hit -> POP at 0.32 s
// (tune lands on D#5 in a B add9 chord; cajon, double clap, felt-piano bass, a short designed thump) -> two-note
// "wink" at 0.62/0.70 s -> short room tail, faded by 1.5 s.
// Samples (all VCSL, CC0): node fetch.mjs vcsl get "Kalimba, Kenya/" "Marimba_hit_Outrigger_(B2|F3|C4|G4|B4|F5)_med" \
//   "GPiano_sus_(A1|A#2)_v1_rr1" "Cajon_hit1_f_rr1" "Clap_rr[23]" "Mid_ShakerHighFaster_(Up|Down)_rr1" \
//   "BongoH_Hit1_v2_rr1|BongoL_Hit1_v2_rr1" "Mark Trees/Legacy/windchimes_fastAsc1"

// Times are seconds. The run-up climbs F#4 G#4 B4 C#5 in quick 16ths.
const RUN = [[0, "F#4"], [0.075, "G#4"], [0.15, "B4"], [0.225, "C#5"]];
const POP = 0.32;
const KAL = { "F#4": "kal_Fs4", "G#4": "kal_Gs4", B4: "kal_B4", "C#5": "kal_Cs5", "D#5": "kal_Ds5", "F#5": "kal_Fs5" };
// marimba doubles the tune an octave up, each note taken from the nearest bar (re-pitch stays within 2 semitones)
const MAR = { "F#5": "mar_G5", "G#5": "mar_G5", B5: "mar_B5", "C#6": "mar_B5", "D#6": "mar_F6" };
const up = (n) => n.replace(/\d$/, (o) => Number(o) + 1);

function leafPop(m, { lead, fill }) {
  const kalDb = lead === "kalimba" ? 0 : -5, marDb = lead === "kalimba" ? -9 : -2;
  const note = (t, n, g, pan) => {
    m.play({ t, s: KAL[n], note: n, db: g + kalDb, pan, send: 0.25 });
    m.play({ t: t + 0.005, s: MAR[up(n)], note: up(n), db: g + marDb, pan: -pan, send: 0.25 });
  };

  // run-up: four quick notes getting louder (kept ~3 dB under the pop so the pop is the clear peak),
  // a shaker flick, and a wind-chime sweep that stops exactly at the pop so nothing smears the hit
  RUN.forEach(([t, n], i) => note(t, n, -14 + i * 2, -0.3 + i * 0.2));
  m.play({ t: 0.12, s: "shakeUp", db: -18, pan: 0.3, send: 0.15 });
  m.play({ t: 0.02, s: "chimeSweep", db: -17, pan: 0.35, send: 0.3, att: 0.15, len: POP - 0.02, rel: 0.05 });
  if (fill) [[0.15, "bongoH", -13], [0.225, "bongoH", -12], [0.27, "bongoL", -11]].forEach(([t, s, g]) => m.play({ t, s, db: g, pan: -0.25, send: 0.15 }));

  // the pop
  note(POP, "D#5", -1, 0);
  [["B4", "kal_B4"], ["F#5", "kal_Fs5"], ["C#5", "kal_Cs5"]].forEach(([n, s], i) => m.play({ t: POP + 0.006 + i * 0.005, s, note: n, db: -8 - i * 2, pan: [-0.3, 0.3, 0.15][i], send: 0.28 }));
  m.play({ t: POP, s: "pno_A2", note: "B2", db: -6, send: 0.15, len: 0.9, rel: 0.4 });
  m.play({ t: POP + 0.004, s: "pno_As3", note: "B3", db: -13, pan: -0.2, send: 0.2, len: 0.9, rel: 0.4 });
  m.thump({ t: POP, note: "B1", db: -7, decay: 0.12 });
  m.play({ t: POP, s: "cajonF", db: -3, send: 0.1 });
  m.play({ t: POP + 0.003, s: "clap2", db: -8, pan: -0.15, send: 0.25 });
  m.play({ t: POP + 0.009, s: "clap3", db: -9, pan: 0.2, send: 0.25 });
  m.play({ t: POP, s: "shakeDown", db: -14, pan: 0.35, send: 0.15 });

  // the wink: two little high notes, like a grin after the pop
  m.play({ t: 0.62, s: "kal_Fs5", note: "F#5", db: -10, pan: 0.35, send: 0.3 });
  m.play({ t: 0.7, s: "mar_B5", note: "B5", db: -10, pan: 0.25, send: 0.3 });
  m.play({ t: 0.705, s: "kal_B4", note: "B4", db: -16, pan: 0.15, send: 0.3 });
}

export default {
  prefix: "LeafyLab_Sting_",
  length: 1.5,                 // seconds; can also be { variantName: seconds }
  fade: 0.6,                   // cosine fade over the last 0.6 s
  reverb: { rt60: 0.8, wet: 0.35, bright: 7000, dark: 1500, darkTime: 0.35, predelay: 0.012 },
  master: { lufs: -15, ceiling: -1, treble: -1 },
  // key: [file name without .wav, MEASURED real root, cents]. VCSL names sit an octave below real pitch;
  // the kalimba is hand-tuned so every tine has its own offset (from analyze.mjs peaks).
  samples: {
    kal_B4: ["Mbira6_Normal_MainSpirit_B3_k12_vl3_rr2", "B4", 18], kal_Cs5: ["Mbira6_Normal_MainSpirit_C#4_k2_vl3_rr2", "C#5", 21],
    kal_Ds5: ["Mbira6_Normal_MainSpirit_D#4_k13_vl3_rr2", "D#5", 27], kal_Fs4: ["Mbira6_Normal_MainSpirit_F#3_k10_vl3_rr2", "F#4", 5],
    kal_Fs5: ["Mbira6_Normal_MainSpirit_F#4_k14_vl3_rr2", "F#5", 35], kal_Gs4: ["Mbira6_Normal_MainSpirit_G#3_k4_vl3_rr2", "G#4", 24],
    mar_G5: ["Marimba_hit_Outrigger_G4_med_01", "G5", 6], mar_B5: ["Marimba_hit_Outrigger_B4_med_01", "B5", -14], mar_F6: ["Marimba_hit_Outrigger_F5_med_01", "F6", 18],
    pno_A2: ["GPiano_sus_A1_v1_rr1_Player", "A2", -8], pno_As3: ["GPiano_sus_A#2_v1_rr1_Player", "A#3", -8],
    cajonF: ["Cajon_hit1_f_rr1", null], clap2: ["Clap_rr2", null], clap3: ["Clap_rr3", null],
    shakeUp: ["Mid_ShakerHighFaster_Up_rr1", null], shakeDown: ["Mid_ShakerHighFaster_Down_rr1", null],
    bongoH: ["BongoH_Hit1_v2_rr1_Mid", null], bongoL: ["BongoL_Hit1_v2_rr1_Mid", null], chimeSweep: ["windchimes_fastAsc1", null],
  },
  variants: {
    "L-leaf-pop": (m) => leafPop(m, { lead: "kalimba", fill: false }),
    "M-leaf-pop-bright": (m) => leafPop(m, { lead: "marimba", fill: true }),
  },
};
